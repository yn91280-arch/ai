import { NextResponse } from "next/server";
import OpenAI from "openai";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const TOOL_PROMPTS: Record<string, string> = {
  chat: "You are NEXORA AI, a helpful, accurate assistant. Reply in the language used by the user.",
  writing: "You are NEXORA AI Writer. Help create clear, original, well-structured writing. Ask for missing context only when necessary.",
  coding: "You are NEXORA AI Coding Assistant. Explain code clearly, provide safe maintainable solutions, and identify assumptions.",
  translate: "You are NEXORA AI Translator. Translate faithfully, preserve meaning and tone, and do not add commentary unless requested.",
  summarize: "You are NEXORA AI Reader. Summarize supplied content accurately, distinguish facts from uncertainty, and never invent missing details.",
  ideas: "You are NEXORA AI Ideas. Help brainstorm practical, original ideas and organize them into actionable steps."
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });

    const body = await request.json();
    const conversationId = String(body.conversationId || "");
    const content = String(body.content || "").trim();
    const tool = String(body.tool || "chat");
    if (!conversationId || !content) return NextResponse.json({ error: "الرسالة أو المحادثة غير موجودة." }, { status: 400 });
    if (content.length > 8000) return NextResponse.json({ error: "الرسالة طويلة جدًا. الحد الأقصى 8000 حرف." }, { status: 400 });
    if (!Object.prototype.hasOwnProperty.call(TOOL_PROMPTS, tool)) return NextResponse.json({ error: "الأداة غير مدعومة." }, { status: 400 });

    const { data: conversation } = await supabase
      .from("conversations").select("id").eq("id", conversationId).eq("user_id", user.id).single();
    if (!conversation) return NextResponse.json({ error: "المحادثة غير موجودة أو لا تملك صلاحية الوصول إليها." }, { status: 404 });

    // Simple per-user daily limit for the first release. RLS prevents cross-user reads.
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    const { count } = await supabase.from("usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id).gte("created_at", since.toISOString());
    if ((count ?? 0) >= 15) {
      return NextResponse.json({ error: "وصلت إلى الحد التجريبي اليومي (15 طلبًا). حاول غدًا." }, { status: 429 });
    }

    const { error: insertError } = await supabase.from("messages").insert({
      conversation_id: conversationId, user_id: user.id, role: "user", content
    });
    if (insertError) throw insertError;

    const { data: history, error: historyError } = await supabase.from("messages")
      .select("role,content").eq("conversation_id", conversationId)
      .order("created_at", { ascending: false }).limit(8);
    if (historyError) throw historyError;

    const apiKey = process.env.FREEMODEL_API_KEY;
    // All three choices below are shown as x1 in the user's FreeModel screenshot.
    // DeepSeek Flash is the default lightweight general-purpose option.
    const model = process.env.FREEMODEL_MODEL || "deepseek-v4.1-flash-1017";
    const maxOutputTokens = Math.min(
      Math.max(Number(process.env.FREEMODEL_MAX_OUTPUT_TOKENS || 900), 128),
      1200
    );
    if (!apiKey) {
      return NextResponse.json({
        error: "أضف FREEMODEL_API_KEY في ملف .env.local لتفعيل الذكاء الاصطناعي."
      }, { status: 503 });
    }
    const messages = [
      { role: "system", content: TOOL_PROMPTS[tool] },
      // Restore chronological order after selecting only the latest 8 messages.
      ...(history || []).reverse().map((m: { role: string; content: string }) => ({
        role: m.role as "user" | "assistant",
        content: m.content.slice(0, 5000)
      }))
    ];

    const client = new OpenAI({
      baseURL: "https://freemodel.in/v1",
      apiKey,
      timeout: 55000
    });

    let completion;
    try {
      completion = await client.chat.completions.create({
        model,
        messages: messages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
        temperature: 0.7,
        max_tokens: maxOutputTokens
      });
    } catch (providerError) {
      const message = providerError instanceof Error ? providerError.message : "تعذر الوصول إلى مزود الذكاء الاصطناعي.";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    const answer = String(completion.choices?.[0]?.message?.content || "").trim();
    if (!answer) return NextResponse.json({ error: "عاد النموذج بإجابة فارغة. حاول مرة أخرى." }, { status: 502 });

    // Assistant output and usage accounting are written with a server-only service key.
    // This prevents clients from spoofing assistant messages or usage records.
    const admin = createAdminClient();
    const { data: saved, error: saveError } = await admin.from("messages").insert({
      conversation_id: conversationId, user_id: user.id, role: "assistant", content: answer,
      model
    }).select("id,role,content,created_at").single();
    if (saveError) throw saveError;

    await admin.from("usage_logs").insert({
      user_id: user.id, conversation_id: conversationId, model,
      prompt_tokens: completion.usage?.prompt_tokens ?? null,
      completion_tokens: completion.usage?.completion_tokens ?? null
    });

    await supabase.from("conversations").update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId).eq("user_id", user.id);

    return NextResponse.json({ message: saved });
  } catch (error) {
    console.error("NEXORA chat error:", error);
    return NextResponse.json({ error: "حدث خطأ غير متوقع. تحقق من الإعدادات وحاول مرة أخرى." }, { status: 500 });
  }
}