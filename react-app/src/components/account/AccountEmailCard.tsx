import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { EnvelopeSimpleIcon, PencilSimpleIcon } from "@phosphor-icons/react";

type Props = {
  email: string;
  newEmail: string;
  setNewEmail: Dispatch<SetStateAction<string>>;
  emailCode: string;
  setEmailCode: Dispatch<SetStateAction<string>>;
  emailChangeOpen: boolean;
  onToggleChange: () => void;
  saving: string;
  onRequestEmail: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onConfirmEmail: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
};

export default function AccountEmailCard({
  email,
  newEmail,
  setNewEmail,
  emailCode,
  setEmailCode,
  emailChangeOpen,
  onToggleChange,
  saving,
  onRequestEmail,
  onConfirmEmail,
}: Props) {
  return (
    <div className={tw("account-panel-card account-email-card")}>
      <div className={tw("account-card-heading")}>
        <span className={tw("account-card-icon")}><EnvelopeSimpleIcon size={23} weight="regular" /></span>
        <div>
          <h2>البريد الإلكتروني</h2>
          <p className={tw("account-save-note")}>هذا البريد المرتبط بحسابك ويُستخدم لتسجيل الدخول واستلام رموز التحقق.</p>
        </div>
      </div>
      <div className={tw("current-email-row")}>
        <div className={tw("current-email-value")}>
          <small>البريد الحالي</small>
          <b dir="ltr">{email || "لا يوجد بريد مرتبط"}</b>
        </div>
        <button
          type="button"
          className={tw("account-secondary email-change-toggle")}
          aria-expanded={emailChangeOpen}
          onClick={onToggleChange}
        >
          <PencilSimpleIcon size={17} weight="regular" />{emailChangeOpen ? "إلغاء" : "تغيير البريد"}
        </button>
      </div>
      {emailChangeOpen && (
        <div className={tw("email-change-panel")}>
          <p className={tw("account-save-note")}>أدخل البريد الجديد، ونرسل إلك رمز تحقق عليه. ما يتغير بريدك إلا بعد تأكيد الرمز.</p>
          <form onSubmit={onRequestEmail}>
            <label htmlFor="account-new-email">
              البريد الإلكتروني الجديد
              <input
                id="account-new-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
                maxLength={254}
                required
                value={newEmail}
                onChange={event => setNewEmail(event.target.value)}
                placeholder="name@example.com"
              />
            </label>
            <button className={tw("account-primary")} disabled={saving === "email-request"}>
              {saving === "email-request" ? "جارٍ إرسال الرمز..." : "إرسال رمز التحقق"}
            </button>
          </form>
          <form onSubmit={onConfirmEmail}>
            <label htmlFor="account-email-code">
              رمز التحقق المرسل للبريد الجديد
              <input
                id="account-email-code"
                name="one-time-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                pattern="[0-9]{6}"
                maxLength={6}
                value={emailCode}
                onChange={event => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </label>
            <button className={tw("account-primary")} disabled={saving === "email-confirm" || emailCode.length !== 6}>
              {saving === "email-confirm" ? "جارٍ التأكيد..." : "تأكيد البريد الجديد"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
