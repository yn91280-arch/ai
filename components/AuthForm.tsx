"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Sparkles, Mail, Lock, Chrome, ArrowLeft, Loader2 } from "lucide-react";

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const supabase = createClient();

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setNotice("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session) setNotice("تم إنشاء الحساب. افتح بريدك الإلكتروني لتأكيد التسجيل، ثم سجّل الدخول.");
        else router.push("/");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/");
      }
      router.refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "تعذر إكمال العملية.");
    } finally { setBusy(false); }
  }

  async function google() {
    setBusy(true); setNotice("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` }
    });
    if (error) { setNotice(error.message); setBusy(false); }
  }

  return (
    <main className="auth-page">
      <a className="brand auth-brand" href="/"><img src="/nexora-logo.png" alt="NEXORA AI" className="auth-logo-small"/></a>
      <section className="auth-card">
        <div className="auth-icon"><Sparkles size={25}/></div>
        <p className="eyebrow">YOUR INTELLIGENT WORKSPACE</p>
        <h1>{mode === "signin" ? "مرحبًا بعودتك" : "أنشئ حسابك"}</h1>
        <p className="muted">{mode === "signin" ? "سجّل الدخول لمتابعة مساحة عملك." : "ابدأ رحلتك مع أدوات NEXORA AI."}</p>
        <button className="google-btn" onClick={google} disabled={busy}><Chrome size={18}/> المتابعة باستخدام Google</button>
        <div className="or"><span>أو باستخدام البريد الإلكتروني</span></div>
        <form onSubmit={submit} className="auth-form">
          <label>البريد الإلكتروني</label>
          <div className="input-wrap"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" required /></div>
          <label>كلمة المرور</label>
          <div className="input-wrap"><Lock size={17}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="8 أحرف على الأقل" minLength={8} required /></div>
          <button className="primary-btn full" disabled={busy}>{busy ? <Loader2 className="spin" size={18}/> : mode === "signin" ? "تسجيل الدخول" : "إنشاء الحساب"} <ArrowLeft size={17}/></button>
        </form>
        {notice && <p className="notice">{notice}</p>}
        <p className="switch-auth">{mode === "signin" ? "ليس لديك حساب؟" : "لديك حساب بالفعل؟"} <button onClick={()=>{setMode(mode==="signin"?"signup":"signin");setNotice("");}}>{mode==="signin"?"إنشاء حساب":"تسجيل الدخول"}</button></p>
        <p className="terms">بالمتابعة، أنت توافق على الاستخدام المسؤول للخدمة وشروطها.</p>
      </section>
      <a className="back-home" href="/">العودة إلى الصفحة الرئيسية</a>
    </main>
  );
}