import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import GoogleSignInButton from "./GoogleSignInButton";
import { ArrowLeft, CookingPot, ShieldCheck, Mail, Sparkles, Heart, ReceiptText, MapPin, ChevronLeft } from "lucide-react";

type Props = {
  step: "entry" | "verify";
  setStep: Dispatch<SetStateAction<"entry" | "verify">>;
  mode: "login" | "signup";
  setMode: Dispatch<SetStateAction<"login" | "signup">>;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  code: string;
  setCode: Dispatch<SetStateAction<string>>;
  busy: boolean;
  resendIn: number;
  message: string;
  success: boolean;
  onEntry: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onVerify: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onResend: () => void | Promise<void>;
  onGoogleSignIn: (payload: { credential: string; nonceId: string; nonce: string }) => void | Promise<void>;
};

export default function AccountAuthScreen({
  step, setStep, mode, setMode, name, setName, email, setEmail, code, setCode,
  busy, resendIn, message, success, onEntry, onVerify, onResend, onGoogleSignIn,
}: Props) {
  return (
    <main className="dolma-auth-page" dir="rtl">
      <header className="dolma-auth-header">
        <a href="/" className="dolma-auth-brand">
          <span className="dolma-auth-brand-mark"><CookingPot size={23} strokeWidth={1.8} /></span>
          <span><b>دولمة ست البيت</b><small>نكهة البيت، بكل تفاصيلها</small></span>
        </a>
        <a href="/" className="dolma-auth-back">العودة للمتجر <ArrowLeft size={15} /></a>
      </header>

      <section className="dolma-auth-shell">
        <aside className="dolma-auth-visual">
          <div className="dolma-auth-orbit dolma-auth-orbit-one" />
          <div className="dolma-auth-orbit dolma-auth-orbit-two" />
          <div className="dolma-auth-visual-content">
            <span className="dolma-auth-overline"><Sparkles size={14} /> مساحتك الخاصة</span>
            <div className="dolma-auth-emblem"><CookingPot size={55} strokeWidth={1.35} /></div>
            <h1>كل طلب إله حكاية،<br /><span>وخلي تفاصيلك يمّك.</span></h1>
            <p>تابع طلباتك، احفظ عناوينك، وارجع لأصنافك المفضلة بأي وقت.</p>
            <div className="dolma-auth-benefits">
              <span><ReceiptText size={17} /> متابعة الطلبات</span>
              <span><MapPin size={17} /> عناوينك المحفوظة</span>
              <span><Heart size={17} /> أصنافك المفضلة</span>
            </div>
          </div>
          <div className="dolma-auth-visual-foot"><ShieldCheck size={17} /> تسجيل آمن يحافظ على خصوصية حسابك</div>
        </aside>

        <section className="dolma-auth-panel">
          <div className="dolma-auth-panel-heading">
            <span className="dolma-auth-panel-kicker">{step === "verify" ? "التحقق من البريد" : mode === "signup" ? "بداية جديدة" : "أهلاً بعودتك"}</span>
            <h2>{step === "verify" ? "تأكد من بريدك" : mode === "signup" ? "أنشئ حسابك" : "سجّل دخولك"}</h2>
            <p>{step === "verify" ? "أدخل الرمز المكوّن من 6 أرقام اللي وصل لبريدك." : "دخول بسيط حتى تبقى طلباتك وتفاصيلك محفوظة."}</p>
          </div>

          {step === "entry" ? (
            <>
              <div className="dolma-auth-tabs" role="tablist" aria-label="نوع الحساب">
                <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "is-active" : ""} onClick={() => setMode("login")}>تسجيل الدخول</button>
                <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "is-active" : ""} onClick={() => setMode("signup")}>حساب جديد</button>
              </div>
              <form className="dolma-auth-form" onSubmit={onEntry}>
                {mode === "signup" && (
                  <label><span>الاسم الكامل</span><input required minLength={2} maxLength={70} value={name} onChange={event => setName(event.target.value)} autoComplete="name" placeholder="اكتب اسمك" /></label>
                )}
                <label><span>البريد الإلكتروني</span><div className="dolma-auth-input"><Mail size={17} /><input required type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" /></div></label>
                <button className="dolma-auth-submit" disabled={busy}>
                  <span>{busy ? "جارٍ الإرسال..." : mode === "signup" ? "إنشاء الحساب" : "المتابعة بالبريد"}</span><ChevronLeft size={18} />
                </button>
                <p className="dolma-auth-note"><ShieldCheck size={14} /> ما تحتاج كلمة مرور؛ نرسل رمز تحقق مؤقت لبريدك.</p>
              </form>
              <div className="dolma-auth-separator"><span>أو تابع باستخدام</span></div>
              <div className="dolma-auth-google"><GoogleSignInButton disabled={busy} onCredential={onGoogleSignIn} /></div>
            </>
          ) : (
            <form className="dolma-auth-form" onSubmit={onVerify}>
              <div className="dolma-auth-email-chip"><Mail size={16} /><span dir="ltr">{email}</span></div>
              <label><span>رمز التحقق</span><input className="dolma-auth-code" required inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="••••••" /></label>
              <button className="dolma-auth-submit" disabled={busy || code.length !== 6}><span>{busy ? "جارٍ التحقق..." : "تأكيد وفتح الحساب"}</span><ChevronLeft size={18} /></button>
              <div className="dolma-auth-verify-actions">
                <button type="button" onClick={() => setStep("entry")}>تغيير البريد</button>
                <button type="button" disabled={busy || resendIn > 0} onClick={onResend}>{resendIn > 0 ? `إعادة الإرسال بعد ${resendIn} ثانية` : "إعادة إرسال الرمز"}</button>
              </div>
            </form>
          )}
          {message && <p className={`dolma-auth-feedback ${success ? "is-success" : ""}`} role="status">{message}</p>}
          <footer className="dolma-auth-footer"><span>دولمة ست البيت</span><i /> خصوصيتك محفوظة</footer>
        </section>
      </section>
      <p className="dolma-auth-copyright">© دولمة ست البيت</p>
    </main>
  );
}
