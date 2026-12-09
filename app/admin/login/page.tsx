"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, UserRound, Sparkles, Loader2 } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل تسجيل الدخول.");
      router.replace("/admin"); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ.");
    } finally { setBusy(false); }
  }

  return <main className="auth-page">
    <section className="auth-card admin-auth-card">
      <img src="/nexora-logo.png" alt="NEXORA AI" className="auth-logo" />
      <p className="eyebrow">SECURE ADMIN ACCESS</p>
      <h1>دخول الإدارة</h1>
      <p className="muted">هذه المنطقة مخصصة لمسؤول المنصة.</p>
      <form onSubmit={submit} className="auth-form">
        <label>اسم المستخدم</label>
        <div className="input-wrap"><UserRound size={17}/><input value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required /></div>
        <label>كلمة المرور</label>
        <div className="input-wrap"><LockKeyhole size={17}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required /></div>
        <button className="primary-btn full" disabled={busy}>{busy ? <Loader2 className="spin" size={18}/> : <><Sparkles size={16}/> دخول لوحة الإدارة</>}</button>
      </form>
      {error && <p className="notice">{error}</p>}
      <a className="back-home" href="/">العودة للمنصة</a>
    </section>
  </main>;
}
