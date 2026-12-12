import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { AlertTriangle, ShieldCheck, Trash2 } from "lucide-react";

type Props = {
  saving: string;
  deleteCode: string;
  setDeleteCode: Dispatch<SetStateAction<string>>;
  deleteOpen: boolean;
  onRequestDelete: () => void;
  onDelete: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
};

export default function SecurityPanel({
  saving,
  deleteCode,
  setDeleteCode,
  deleteOpen,
  onRequestDelete,
  onDelete,
}: Props) {
  return (
    <section
      className={tw("profile-section profile-section-redesign profile-security-section")}
      aria-labelledby="profile-security-title"
    >
      <header className={tw("profile-section-heading profile-section-heading-redesign")}>
        <span className={tw("profile-section-icon profile-section-icon-redesign profile-security-icon")}>
          <ShieldCheck size={20} aria-hidden="true" />
        </span>
        <div>
          <h2 id="profile-security-title">أمان الحساب</h2>
          <p>إجراء حذف الحساب منفصل عن حفظ بياناتك، ويتطلب تأكيداً إضافياً.</p>
        </div>
      </header>

      <div className={tw("profile-security-warning")}>
        <span className={tw("profile-security-warning-icon")}>
          <AlertTriangle size={19} aria-hidden="true" />
        </span>
        <div className={tw("profile-security-warning-copy")}>
          <b>حذف الحساب نهائي</b>
          <p>قد تفقد الوصول إلى بيانات الحساب والمفضلة والعناوين المحفوظة. لا يمكن التراجع عن الحذف بعد تأكيده.</p>
        </div>
        <button
          type="button"
          className={tw("profile-delete-button")}
          aria-expanded={deleteOpen}
          aria-controls="profile-delete-confirmation"
          disabled={!!saving}
          onClick={onRequestDelete}
        >
          <Trash2 size={17} aria-hidden="true" />
          {saving === "delete-code" ? "جارٍ إرسال رمز التأكيد..." : "طلب حذف الحساب"}
        </button>
      </div>

      {deleteOpen && (
        <form
          id="profile-delete-confirmation"
          className={tw("profile-delete-confirm")}
          onSubmit={onDelete}
        >
          <div>
            <b>تأكيد ملكية الحساب</b>
            <p>أدخل رمز التأكيد المرسل إلى بريدك حتى نكمل طلب الحذف.</p>
          </div>
          <label htmlFor="account-delete-code">
            رمز تأكيد الحذف
            <input
              id="account-delete-code"
              name="deleteCode"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={6}
              value={deleteCode}
              onChange={event => setDeleteCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
            />
          </label>
          <button type="submit" className={tw("profile-delete-button profile-delete-confirm-button")} disabled={deleteCode.length !== 6 || !!saving}>
            <Trash2 size={17} aria-hidden="true" />
            {saving === "delete-account" ? "جارٍ حذف الحساب..." : "حذف الحساب نهائياً"}
          </button>
        </form>
      )}
    </section>
  );
}
