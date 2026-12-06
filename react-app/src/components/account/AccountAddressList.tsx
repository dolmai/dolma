import { PlusIcon } from "@phosphor-icons/react";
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
    <div className="account-panel-card">
      <div className="panel-title-row">
        <h2>عناوين التوصيل</h2>
        <button type="button" className="account-secondary" disabled={saving} onClick={onAdd}>
          <PlusIcon size={16} aria-hidden="true" weight="regular" /> إضافة عنوان
        </button>
      </div>
      <p className="account-save-note">العناوين تنحفظ بحسابك وتكدر تختار الافتراضي حتى ينعبي تلقائياً وقت الطلب.</p>
      {addresses.length === 0
        ? <p className="empty-account">ما عندك عناوين محفوظة بعد.</p>
        : addresses.map(address => (
          <article className="saved-address" key={address.id}>
            <div>
              <b>{address.label} {Number(address.isDefault) === 1 && <small className="default-tag">افتراضي</small>}</b>
              <p>{address.recipientName} · {address.phone}</p>
              <p>{address.areaFee === 5000 ? "الأقضية والنواحي" : "مركز الديوانية"} · {address.address}</p>
            </div>
            <div className="address-buttons">
              <button type="button" disabled={saving} onClick={() => onEdit(address)}>تعديل</button>
              {Number(address.isDefault) !== 1 && (
                <button type="button" disabled={saving} onClick={() => void onUpdate("default", address.id)}>افتراضي</button>
              )}
              <button type="button" className="danger-text" disabled={saving} onClick={() => void onUpdate("delete", address.id)}>حذف</button>
            </div>
          </article>
        ))}
    </div>
  );
}
