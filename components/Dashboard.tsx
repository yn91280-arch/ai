"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles, Plus, MessageSquare, Code2, PenLine, Languages, FileText, Lightbulb,
  PanelLeftClose, PanelLeft, Send, LogOut, UserRound, ChevronDown, Menu, X,
  Bot, Command, Loader2, Copy, Check, MoreHorizontal
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Conversation = { id: string; title: string; updated_at: string };
type Message = { id: string; role: "user" | "assistant"; content: string; created_at: string };
const tools = [
  { id: "chat", label: "محادثة ذكية", desc: "اسأل وتعلّم واستكشف", icon: MessageSquare },
  { id: "writing", label: "الكتابة", desc: "مقالات وأفكار ومحتوى", icon: PenLine },
  { id: "coding", label: "مساعد البرمجة", desc: "اكتب وافهم وصحّح الأكواد", icon: Code2 },
  { id: "translate", label: "الترجمة", desc: "ترجمة طبيعية ودقيقة", icon: Languages },
  { id: "summarize", label: "تلخيص المستندات", desc: "استخلاص أهم النقاط", icon: FileText },
  { id: "ideas", label: "توليد الأفكار", desc: "حوّل أفكارك إلى خطط", icon: Lightbulb }
] as const;

export default function Dashboard() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState("");
  const [tool, setTool] = useState<string>("chat");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [sidebar, setSidebar] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");
  const activeTool = tools.find(t => t.id === tool) || tools[0];

  const loadConversations = useCallback(async () => {
    const { data } = await supabase.from("conversations").select("id,title,updated_at").order("updated_at", { ascending: false }).limit(40);
    setConversations((data || []) as Conversation[]);
  }, [supabase]);

  const loadMessages = useCallback(async (id: string) => {
    const { data } = await supabase.from("messages").select("id,role,content,created_at").eq("conversation_id", id).order("created_at", { ascending: true }).limit(100);
    setMessages((data || []) as Message[]);
  }, [supabase]);

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!alive) return;
      if (!data.user) { router.replace("/login"); return; }
      setUser(data.user); setPageLoading(false);
      loadConversations();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) router.replace("/login");
      else setUser(session.user);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase, router, loadConversations]);

  useEffect(() => { if (activeId) loadMessages(activeId); else setMessages([]); }, [activeId, loadMessages]);

  async function newChat() {
    if (!user) return;
    const { data, error } = await supabase.from("conversations").insert({ user_id: user.id, title: "محادثة جديدة" }).select("id,title,updated_at").single();
    if (error || !data) { setNotice("تعذر إنشاء محادثة. تأكد من تشغيل ملف SQL في Supabase."); return; }
    setConversations(prev => [data as Conversation, ...prev]);
    setActiveId(data.id); setTool("chat"); setPrompt(""); setMobileSidebar(false);
  }

  async function sendMessage(e?: React.FormEvent) {
    e?.preventDefault();
    const content = prompt.trim();
    if (!content || loading) return;
    let conversationId = activeId;
    if (!conversationId) {
      const { data, error } = await supabase.from("conversations").insert({ user_id: user.id, title: content.slice(0, 48) }).select("id").single();
      if (error || !data) { setNotice("تعذر إنشاء المحادثة. تحقق من قاعدة البيانات."); return; }
      conversationId = data.id; setActiveId(conversationId);
    } else if ((conversations.find(c => c.id === conversationId)?.title || "محادثة جديدة") === "محادثة جديدة") {
      await supabase.from("conversations").update({ title: content.slice(0, 48) }).eq("id", conversationId);
    }
    setPrompt(""); setNotice(""); setLoading(true);
    const optimistic: Message = { id: `temp-${Date.now()}`, role: "user", content, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, optimistic]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, content, tool })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذر الحصول على رد.");
      await loadMessages(conversationId);
      await loadConversations();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "حدث خطأ أثناء إرسال الرسالة.");
      await loadMessages(conversationId);
    } finally { setLoading(false); }
  }

  async function signOut() {
    await supabase.auth.signOut(); router.replace("/login"); router.refresh();
  }

  async function copyText(text: string, id: string) {
    await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(""), 1400);
  }

  if (pageLoading) return <div className="loading-screen"><span className="brand-mark"><Sparkles/></span><p>جاري تجهيز مساحة العمل...</p></div>;

  return (
    <main className="app-shell">
      {mobileSidebar && <button className="mobile-overlay" aria-label="إغلاق القائمة" onClick={()=>setMobileSidebar(false)} />}
      <aside className={`sidebar ${sidebar ? "" : "sidebar-collapsed"} ${mobileSidebar ? "mobile-open" : ""}`}>
        <div className="sidebar-top">
          <a className="brand" href="/"><img src="/nexora-logo.png" alt="NEXORA AI" className="sidebar-logo"/><span className="sr-brand">NEXORA <b>AI</b></span></a>
          <button className="icon-btn sidebar-toggle" onClick={()=>setSidebar(!sidebar)} title="طي القائمة">{sidebar?<PanelLeftClose size={18}/>:<PanelLeft size={18}/>}</button>
          <button className="icon-btn mobile-close" onClick={()=>setMobileSidebar(false)}><X size={19}/></button>
        </div>
        <button className="new-chat-btn" onClick={newChat}><Plus size={18}/><span>محادثة جديدة</span></button>
        <div className="side-label">مساحة العمل</div>
        <nav className="tool-nav">
          {tools.map(item => {
            const Icon = item.icon;
            return <button key={item.id} className={`nav-item ${tool===item.id?"selected":""}`} onClick={()=>{setTool(item.id);setActiveId("");setMobileSidebar(false);}}>
              <Icon size={18}/><span>{item.label}</span>
            </button>;
          })}
        </nav>
        <div className="side-label history-label">المحادثات الأخيرة</div>
        <div className="history-list">
          {conversations.map(c => <button key={c.id} className={`history-item ${activeId===c.id?"history-active":""}`} onClick={()=>{setActiveId(c.id);setMobileSidebar(false);}}>
            <MessageSquare size={15}/><span>{c.title}</span>
          </button>)}
          {!conversations.length && <p className="empty-history">ستظهر محادثاتك هنا</p>}
        </div>
        <div className="sidebar-bottom">
          <div className="user-card"><div className="avatar"><UserRound size={17}/></div><div className="user-meta"><strong>{user?.user_metadata?.full_name || user?.email?.split("@")[0] || "مستخدم NEXORA"}</strong><small>{user?.email}</small></div><button className="icon-btn" onClick={signOut} title="تسجيل الخروج"><LogOut size={17}/></button></div>
          <div className="free-note"><span className="status-dot"/> النسخة التجريبية · 20 طلبًا يوميًا</div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-menu" onClick={()=>setMobileSidebar(true)}><Menu size={20}/></button>
            <span className="crumb">مساحة العمل</span><span className="crumb-sep">/</span><span className="crumb-current">{activeTool.label}</span>
          </div>
          <div className="topbar-right"><span className="online-pill"><i/> متصل</span><div className="top-avatar">{(user?.email?.[0] || "N").toUpperCase()}</div></div>
        </header>

        <div className="workspace">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-symbol"><Sparkles size={27}/></div>
              <p className="eyebrow">WELCOME TO YOUR WORKSPACE</p>
              <h1>أهلاً بك في <span>NEXORA AI</span></h1>
              <p className="welcome-desc">{activeTool.desc}. اكتب ما يدور في ذهنك ودعنا نبدأ.</p>
              <div className="suggestion-grid">
                {[
                  ["اشرح لي مفهومًا صعبًا بطريقة بسيطة","chat"],
                  ["اكتب وصفًا احترافيًا لمشروعي","writing"],
                  ["ساعدني في بناء موقع ويب","coding"],
                  ["ترجم نصًا مع الحفاظ على أسلوبه","translate"]
                ].map(([label, t])=><button key={label} className="suggestion" onClick={()=>{setTool(t);setPrompt(label);}}><Sparkles size={15}/>{label}</button>)}
              </div>
            </div>
          ) : (
            <div className="messages-area">
              {messages.map(m=><article key={m.id} className={`message-row ${m.role}`}>
                <div className={`message-avatar ${m.role==="assistant"?"ai-avatar":""}`}>{m.role==="assistant"?<Sparkles size={17}/>:<UserRound size={17}/>}</div>
                <div className="message-content"><div className="message-heading">{m.role==="assistant"?"NEXORA AI":"أنت"} <span>{new Date(m.created_at).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"})}</span></div>
                  <div className="message-text">{m.content}</div>
                  {m.role==="assistant" && <button className="copy-btn" onClick={()=>copyText(m.content,m.id)}>{copied===m.id?<Check size={14}/>:<Copy size={14}/>} {copied===m.id?"تم النسخ":"نسخ الرد"}</button>}
                </div>
              </article>)}
              {loading && <div className="thinking"><span className="thinking-dot"/><span className="thinking-dot"/><span className="thinking-dot"/> NEXORA يفكر...</div>}
              <div id="messages-end"/>
            </div>
          )}
        </div>

        <div className="composer-wrap">
          {notice && <div className="notice-bar">{notice}<button onClick={()=>setNotice("")}>إغلاق</button></div>}
          <form className="composer" onSubmit={sendMessage}>
            <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}}} placeholder={`اكتب رسالتك إلى ${activeTool.label}...`} rows={2} />
            <div className="composer-footer"><span><Command size={13}/> Enter للإرسال · Shift + Enter لسطر جديد</span><button className="send-btn" type="submit" disabled={!prompt.trim()||loading}>{loading?<Loader2 className="spin" size={18}/>:<Send size={18}/>}</button></div>
          </form>
          <p className="disclaimer">قد تُنتج نماذج الذكاء الاصطناعي معلومات غير دقيقة. راجع المعلومات المهمة دائمًا.</p>
        </div>
      </section>
    </main>
  );
}