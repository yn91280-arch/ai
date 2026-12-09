import AdminLogout from "@/components/AdminLogout";

export default function AdminPage() {
  return <main className="admin-page">
    <header className="admin-top"><a href="/" className="brand"><img src="/nexora-logo.png" alt="" className="admin-brand-logo"/> <span>NEXORA <b>AI</b></span></a><AdminLogout/></header>
    <section className="admin-welcome">
      <p className="eyebrow">OWNER CONTROL CENTER</p>
      <h1>مرحبًا بك في لوحة الإدارة</h1>
      <p>تم تأمين مدخل الإدارة. هذه نقطة البداية لإضافة إدارة المستخدمين والنماذج والاستهلاك والإعدادات.</p>
      <div className="admin-grid">
        <article><strong>الحسابات</strong><span>إدارة المستخدمين والصلاحيات — قيد التطوير</span></article>
        <article><strong>نماذج الذكاء الاصطناعي</strong><span>إدارة مزودي الخدمة والنماذج — قيد التطوير</span></article>
        <article><strong>الاستهلاك</strong><span>متابعة الطلبات والتكلفة — قيد التطوير</span></article>
        <article><strong>إعدادات المنصة</strong><span>التحكم في خصائص NEXORA — قيد التطوير</span></article>
      </div>
    </section>
  </main>;
}
