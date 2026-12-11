import { tw } from "../../tailwind";
import { Plus } from "lucide-react";
import type { Address } from "./accountUtils";

type Props = {
  addresses: Address[];
  saving: boolean;
  onAdd: () => void;
  onEdit: (address: Address) => void;
  onUpdate: (action: "default" | "delete", id: string) => void | Promise<void>;
};

export default function AccountAddressList({ addresses, saving, onAdd, onEdit, onUpdate }: Props) {
  return (
    <div className={tw("account-panel-card")}>
      <div className={tw("panel-title-row")}>
        <h2>عناوين التوصيل</h2>
        <button type="button" className={tw("account-secondary address-add-button")} disabled={saving} onClick={onAdd}>
          <Plus className={tw("address-add-icon")} size={18} strokeWidth={2} aria-hidden="true" /> إضافة عنوان
        </button>
      </div>
      <p className={tw("account-save-note")}>العناوين تنحفظ بحسابك وتكدر تختار الافتراضي حتى ينعبي تلقائياً وقت الطلب.</p>
      {addresses.length === 0
        ? <p className={tw("empty-account")}>ما عندك عناوين محفوظة بعد.</p>
        : addresses.map(address => (
          <article className={tw("saved-address")} key={address.id}>
            <div>
              <b>{address.label} {Number(address.isDefault) === 1 && <small className={tw("default-tag")}>افتراضي</small>}</b>
              <p>{address.recipientName} · {address.phone}</p>
              <p>{address.areaFee === 5000 ? "الأقضية والنواحي" : "مركز الديوانية"} · {address.address}</p>
            </div>
            <div className={tw("address-buttons")}>
              <button type="button" disabled={saving} onClick={() => onEdit(address)}>تعديل</button>
              {Number(address.isDefault) !== 1 && (
                <button type="button" disabled={saving} onClick={() => void onUpdate("default", address.id)}>افتراضي</button>
              )}
              <button type="button" className={tw("danger-text")} disabled={saving} onClick={() => void onUpdate("delete", address.id)}>حذف</button>
            </div>
          </article>
        ))}
    </div>
  );
}
