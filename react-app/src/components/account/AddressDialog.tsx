import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import type { Address, AddressDraft } from "./accountUtils";

type Props = {
  open: boolean;
  editing: Address | null;
  address: AddressDraft;
  setAddress: Dispatch<SetStateAction<AddressDraft>>;
  saving: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
};

export default function AddressDialog({
  open,
  editing,
  address,
  setAddress,
  saving,
  onClose,
  onSubmit,
}: Props) {
  if (!open) return null;

  return (
    <div className={tw("account-modal-backdrop")} onMouseDown={event => {
      if (event.target === event.currentTarget && saving !== "address") onClose();
    }}>
      <form
        className={tw("account-address-modal")}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-address-dialog-title"
        onSubmit={onSubmit}
      >
        <h2 id="account-address-dialog-title">{editing ? "تعديل العنوان" : "إضافة عنوان"}</h2>
        <p className={tw("account-save-note")}>احفظ عنواناً مستقلاً لكل مكان تستلم منه، وتگدر تعيّن واحد افتراضي.</p>
        <label htmlFor="address-label">
          اسم العنوان
          <input
            id="address-label"
            name="label"
            type="text"
            required
            maxLength={30}
            autoComplete="off"
            value={address.label}
            onChange={event => setAddress(current => ({ ...current, label: event.target.value }))}
            placeholder="البيت، العمل..."
          />
        </label>
        <label htmlFor="address-recipient">
          اسم المستلم
          <input
            id="address-recipient"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={70}
            autoComplete="name"
            value={address.recipientName}
            onChange={event => setAddress(current => ({ ...current, recipientName: event.target.value }))}
          />
        </label>
        <label htmlFor="address-phone">
          رقم الهاتف
          <input
            id="address-phone"
            name="tel"
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="tel"
            maxLength={16}
            required
            value={address.phone}
            onChange={event => setAddress(current => ({ ...current, phone: event.target.value }))}
            placeholder="07xxxxxxxxx"
          />
        </label>
        <label htmlFor="address-area">
          منطقة التوصيل
          <select
            id="address-area"
            name="areaFee"
            required
            value={address.areaFee}
            onChange={event => setAddress(current => ({ ...current, areaFee: Number(event.target.value) }))}
          >
            <option value={3000}>مركز الديوانية — 3,000 د.ع</option>
            <option value={5000}>الأقضية والنواحي — 5,000 د.ع</option>
          </select>
        </label>
        <label htmlFor="address-detail">
          العنوان بالتفصيل
          <textarea
            id="address-detail"
            name="street-address"
            required
            minLength={8}
            maxLength={300}
            autoComplete="street-address"
            value={address.address}
            onChange={event => setAddress(current => ({ ...current, address: event.target.value }))}
            placeholder="المحلة، الزقاق، أقرب نقطة دالة..."
          />
        </label>
        <label className={tw("checkbox-label")}>
          <input type="checkbox" checked={address.isDefault} onChange={event => setAddress(current => ({ ...current, isDefault: event.target.checked }))} />
          تعيين كعنوان افتراضي
        </label>
        <div className={tw("modal-actions")}>
          <button type="button" className={tw("account-secondary")} disabled={saving === "address"} onClick={onClose}>إلغاء</button>
          <button className={tw("account-primary")} disabled={saving === "address"}>
            {saving === "address" ? "جارٍ حفظ العنوان..." : "حفظ العنوان"}
          </button>
        </div>
      </form>
    </div>
  );
}
