import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import GoogleSignInButton from "./GoogleSignInButton";
import { ArrowLeft, Heart, House, MapPin, ReceiptText, ShieldCheck, SlidersHorizontal } from "lucide-react";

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
        <div className={tw("auth-story")}>
          <div className={tw("auth-story-brand")}>
            <span className={tw("auth-story-brand-icon")}><House size={21} /></span>
            <span>دولمة ست البيت</span>
          </div>
          <h1>حسابك وطلباتك وكل تفضيلاتك بمكان واحد</h1>
          <p>مساحة خاصة تحفظ معلوماتك وتسهّل عليك متابعة طلباتك من لحظة الإرسال لحد التوصيل.</p>
          <div className={tw("auth-feature-grid")}>
            <div className={tw("auth-feature")}><span><ReceiptText size={23} /></span><b>متابعة الطلبات</b><small>اعرف حالة طلبك</small></div>
            <div className={tw("auth-feature")}><span><MapPin size={23} /></span><b>عناوينك المحفوظة</b><small>اطلب بسهولة أكبر</small></div>
            <div className={tw("auth-feature")}><span><Heart size={23} /></span><b>أصنافك المفضلة</b><small>كل اختياراتك بمكان</small></div>
            <div className={tw("auth-feature")}><span><SlidersHorizontal size={23} /></span><b>تفضيلات التحضير</b><small>حسب ذوقك</small></div>
          </div>
          <div className={tw("auth-story-security")}><ShieldCheck size={19} /><span>دخول آمن عبر Google أو رمز تحقق على بريدك الإلكتروني</span></div>
        </div>
        <div className={tw("auth-card")}>
          <span className={tw("account-kicker")}>أهلاً بيك</span>
          <h2>{step === "entry" ? (mode === "signup" ? "أنشئ حسابك" : "سجّل دخولك") : "تأكيد البريد الإلكتروني"}</h2>
          <p>{step === "entry" ? "استخدم بريدك الإلكتروني حتى تدخل إلى حسابك." : "أدخل رمز التحقق المكوّن من 6 أرقام."}</p>
          {step === "entry" ? (
            <>
              <div className={tw("auth-switch")}>
                <button className={tw(mode === "login" ? "active" : "")} onClick={() => setMode("login")}>تسجيل الدخول</button>
                <button className={tw(mode === "signup" ? "active" : "")} onClick={() => setMode("signup")}>حساب جديد</button>
              </div>
              <form onSubmit={onEntry}>
                {mode === "signup" && <label>الاسم الكامل<input required minLength={2} value={name} onChange={event => setName(event.target.value)} /></label>}
                <label>البريد الإلكتروني<input required type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" value={email} onChange={event => setEmail(event.target.value)} /></label>
                <button className={tw("account-primary")} disabled={busy}>{busy ? "جارٍ الإرسال..." : mode === "signup" ? "إنشاء الحساب والمتابعة" : "المتابعة بالبريد الإلكتروني"}</button>
              </form>
              <div style={{display:"flex",alignItems:"center",justifyContent:"center",margin:"20px 0 14px",paddingTop:14,borderTop:"1px solid #e5e9e3",color:"#788278",fontSize:13}}>
                أو سجّل بواسطة Google
              </div>
              <div style={{display:"flex",alignItems:"center",justifyContent:"center",margin:"0 0 12px",color:"#788278",fontSize:13}}>
                الدخول يتم برمز تحقق مؤقت، بدون كلمة مرور.
              </div>
              <GoogleSignInButton disabled={busy} onCredential={onGoogleSignIn} />
            </>
          ) : (
            <form onSubmit={onVerify}>
              <p className={tw("otp-target")}>{email}</p>
              <label>رمز التحقق<input required inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} /></label>
              <button className={tw("account-primary")} disabled={busy || code.length !== 6}>{busy ? "جارٍ التحقق..." : "تأكيد وفتح الحساب"}</button>
              <div className={tw("auth-actions")}>
                <button type="button" onClick={() => setStep("entry")}>تغيير البريد</button>
                <button type="button" disabled={busy || resendIn > 0} onClick={onResend}>{resendIn > 0 ? "إعادة الإرسال بعد " + resendIn + " ثانية" : "إعادة إرسال الرمز"}</button>
              </div>
            </form>
          )}
          {message && <p className={tw(success ? "account-feedback success" : "account-feedback")}>{message}</p>}
          <p className={tw("auth-terms")}>الدخول يتم برمز تحقق مؤقت، بدون كلمة مرور.</p>
        </div>
      </section>
    </main>
  );
}
