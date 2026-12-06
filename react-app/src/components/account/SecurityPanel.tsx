import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";

type Props = {
  deleteCode: string;
  setDeleteCode: Dispatch<SetStateAction<string>>;
  deleteOpen: boolean;
  onRequestDelete: () => void;
  onDelete: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
};

export default function SecurityPanel({
  deleteCode,
  setDeleteCode,
  deleteOpen,
  onRequestDelete,
  onDelete,
}: Props) {
  return (
    <div className={tw("account-panel-card")}>
      <h2>أمان الحساب</h2>
      <p>الدخول محمي برمز تحقق يُرسل إلى بريدك الإلكتروني.</p>
      <button className={tw("account-secondary")} onClick={onRequestDelete}>طلب حذف الحساب</button>
      {deleteOpen && (
        <form onSubmit={onDelete}>
          <label>
            رمز تأكيد الحذف
            <input
              required
              inputMode="numeric"
              maxLength={6}
              value={deleteCode}
              onChange={event => setDeleteCode(event.target.value.replace(/\D/g, ""))}
            />
          </label>
          <button className={tw("account-primary danger-button")}>حذف الحساب نهائياً</button>
        </form>
      )}
    </div>
  );
}
