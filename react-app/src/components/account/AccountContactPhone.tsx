import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { PackageIcon, PhoneIcon } from "@phosphor-icons/react";

type Props = {
  phone: string;
  setPhone: Dispatch<SetStateAction<string>>;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
};

export default function AccountContactPhone({ phone, setPhone, saving, onSubmit }: Props) {
  return (
    <div className={tw("account-panel-card contact-phone-card")}>
      <div className={tw("account-card-heading")}>
        <span className={tw("account-card-icon")}><PhoneIcon size={23} weight="regular" /></span>
        <div>
          <h2>رقم التواصل</h2>
          <p className={tw("account-save-note")}>هذا الرقم نستخدمه للتواصل وياك بخصوص التوصيل ومتابعة طلباتك.</p>
        </div>
      </div>
      <div className={tw("phone-order-explainer")}>
        <PackageIcon size={20} weight="regular" />
        <p>إذا كنت طالب قبل إنشاء الحساب، اكتب هنا نفس الرقم اللي استخدمته وقت الطلب. من تحفظه، نبحث عن طلباتك ونربط ظهورها بحسابك.</p>
      </div>
      <form onSubmit={onSubmit}>
        <label htmlFor="account-phone">
          رقم الهاتف للتواصل
          <input
            id="account-phone"
            name="tel"
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="tel"
            maxLength={16}
            value={phone}
            onChange={event => setPhone(event.target.value)}
            placeholder="07xxxxxxxxx"
          />
        </label>
        <button className={tw("account-primary")} disabled={saving}>
          {saving ? "جارٍ حفظ الرقم..." : "حفظ رقم التواصل"}
        </button>
      </form>
    </div>
  );
}
