import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import GoogleSignInButton from "./GoogleSignInButton";
import { ArrowLeft, CookingPot, Handshake, Heart, Mail, MapPin, ReceiptText, SlidersHorizontal, Sparkles } from "lucide-react";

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
    <main className={tw("account-auth")} dir="rtl">
      <a className={tw("account-home")} href="/">
        <ArrowLeft className={tw("inline-interface-icon")} size={15} aria-hidden="true" /> العودة للمتجر
      </a>
      <section className={tw("auth-layout")}>
        <div className={tw("auth-card")}>
          <div className={tw("account-kicker-row")}>
            <span className={tw("account-kicker")}>أهلاً بيك</span>
            <Handshake size={25} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <h2>{step === "entry" ? (mode === "signup" ? "خلّينا نتعرّف عليك" : "سجّل دخولك") : "باقي خطوة وحدة"}</h2>
          <p className={tw("auth-card-intro")}>{step === "entry" ? "ادخل لحسابك وتابع كل شي يخص طلباتك." : "أرسلنا رمز التحقق إلى بريدك الإلكتروني."}</p>
          {step === "entry" ? (
            <>
              <div className={tw("auth-switch")}>
                <button type="button" className={tw(mode === "login" ? "active" : "")} onClick={() => setMode("login")}>تسجيل الدخول</button>
                <button type="button" className={tw(mode === "signup" ? "active" : "")} onClick={() => setMode("signup")}>حساب جديد</button>
              </div>
              <div className={tw("auth-mode-panel")} key={mode}>
              <form onSubmit={onEntry}>
                {mode === "signup" && <label><span className={tw("auth-field-label")}><span>الاسم الكامل</span><Sparkles size={14} /></span><input required minLength={2} value={name} onChange={event => setName(event.target.value)} autoComplete="name" /></label>}
                <label>
                  <span className={tw("auth-field-label")}><span>البريد الإلكتروني</span><Mail size={15} /></span>
                  <input required type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" />
                </label>
                <button className={tw("account-primary")} disabled={busy}>
                  <span>{busy ? "جارٍ الإرسال..." : mode === "signup" ? "إنشاء الحساب والمتابعة" : "المتابعة بالبريد الإلكتروني"}</span>
                  <ArrowLeft size={17} aria-hidden="true" />
                </button>
                <p className={tw("auth-otp-hint")}>رمز تحقق مؤقت، بدون كلمة مرور.</p>
              </form>
              </div>
              <div className={tw("auth-divider")}><span>أو</span></div>
              <GoogleSignInButton disabled={busy} onCredential={onGoogleSignIn} />
            </>
          ) : (
            <form onSubmit={onVerify}>
              <p className={tw("otp-target")}>{email}</p>
              <label><span className={tw("auth-field-label")}><span>رمز التحقق</span><Mail size={15} /></span><input required inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} /></label>
              <button className={tw("account-primary")} disabled={busy || code.length !== 6}>
                <span>{busy ? "جارٍ التحقق..." : "تأكيد وفتح الحساب"}</span>
                <ArrowLeft size={17} aria-hidden="true" />
              </button>
              <div className={tw("auth-actions")}>
                <button type="button" onClick={() => setStep("entry")}>تغيير البريد</button>
                <button type="button" disabled={busy || resendIn > 0} onClick={onResend}>{resendIn > 0 ? "إعادة الإرسال بعد " + resendIn + " ثانية" : "إعادة إرسال الرمز"}</button>
              </div>
            </form>
          )}
          {message && <p className={tw(success ? "account-feedback success" : "account-feedback")}>{message}</p>}
          <div className={tw("auth-card-footer")}>
            <span className={tw("auth-card-footer-mark")}><CookingPot size={16} /></span>
            <span>دولمة ست البيت</span>
            <span className={tw("auth-card-footer-dot")}>•</span>
            <span>دخول آمن وبسيط</span>
          </div>
        </div>
        <aside className={tw("auth-story")}>
          <div className={tw("auth-story-topline")}>
            <div className={tw("auth-story-brand")}>
              <span className={tw("auth-story-brand-icon")}><CookingPot size={20} /></span>
              <span>دولمة ست البيت</span>
            </div>
            <span className={tw("auth-story-tag")}><Sparkles size={13} /> حسابك الخاص</span>
          </div>
          <div className={tw("auth-story-copy")}>
            <span className={tw("auth-story-eyebrow")}>كل شي بمكانه</span>
            <h1>طلباتك، محفوظاتك، وتفاصيلك.</h1>
            <p>تجربة مرتّبة تبدأ من أول طلب.</p>
          </div>
          <div className={tw("auth-feature-grid")}>
            <div className={tw("auth-feature")}><span><ReceiptText size={20} /></span><b>متابعة الطلبات</b></div>
            <div className={tw("auth-feature")}><span><MapPin size={20} /></span><b>عناوينك المحفوظة</b></div>
            <div className={tw("auth-feature")}><span><Heart size={20} /></span><b>أصنافك المفضلة</b></div>
            <div className={tw("auth-feature")}><span><SlidersHorizontal size={20} /></span><b>تفضيلات التحضير</b></div>
          </div>
          <div className={tw("auth-story-bottom")}>
            <span className={tw("auth-story-bottom-icon")}><Handshake size={19} /></span>
            <span>أهلاً بيك ببيتك الثاني</span>
          </div>
        </aside>
      </section>
    </main>
  );
}
