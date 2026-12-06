import type { Dispatch, SetStateAction } from "react";
import { AUTH_API } from "../config/endpoints";
import { normalizeIraqiPhone } from "../utils/phone";
import type { CustomerDetails } from "../types";

type SavedAddress = {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  address: string;
  areaFee: number;
  isDefault: number;
};

type Options = {
  customer: CustomerDetails;
  delivery: number;
  addresses: SavedAddress[];
  addressLabel: string;
  setAddressFeedback: Dispatch<SetStateAction<string>>;
  setAddresses: Dispatch<SetStateAction<SavedAddress[]>>;
  setSelectedAddressId: Dispatch<SetStateAction<string>>;
  setCustomer: Dispatch<SetStateAction<CustomerDetails>>;
  setDelivery: Dispatch<SetStateAction<number>>;
};

export function useSaveAddress({
  customer,
  delivery,
  addresses,
  addressLabel,
  setAddressFeedback,
  setAddresses,
  setSelectedAddressId,
  setCustomer,
  setDelivery,
}: Options) {
  return async function saveAddress(): Promise<void> {
    let token = "";
    try {
      token = localStorage.getItem("dolma_customer_token")
        || sessionStorage.getItem("dolma_customer_token")
        || "";
    } catch {}

    if (!token) {
      setAddressFeedback("سجّل دخولك حتى تحفظ عنوانك بحسابك.");
      return;
    }

    if (
      customer.name.trim().length < 2
      || customer.address.trim().length < 8
      || !/^07[0-9]{9}$/.test(normalizeIraqiPhone(customer.phone))
    ) {
      setAddressFeedback("أكمل الاسم ورقم الهاتف العراقي والعنوان أولاً.");
      return;
    }

    setAddressFeedback("جارٍ حفظ العنوان...");
    try {
      const response = await fetch(AUTH_API + "/api/customer/addresses", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          action: "save",
          label: addressLabel.trim() || "البيت",
          recipientName: customer.name.trim(),
          phone: normalizeIraqiPhone(customer.phone),
          areaFee: delivery,
          address: customer.address.trim(),
          isDefault: addresses.length === 0,
        }),
        cache: "no-store",
      });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error || "تعذر حفظ العنوان");

      const accountResponse = await fetch(AUTH_API + "/api/customer/account", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: "{}",
        cache: "no-store",
      });
      const account = await accountResponse.json();
      if (!accountResponse.ok) throw new Error(account.error || "تعذر تحديث العناوين المحفوظة");

      const list = Array.isArray(account.addresses) ? account.addresses as SavedAddress[] : [];
      setAddresses(list);
      const selected = list.find(item => item.id === saved.id)
        || list.find(item => Number(item.isDefault) === 1);
      if (selected) {
        setSelectedAddressId(selected.id);
        setCustomer(current => ({
          ...current,
          name: selected.recipientName,
          phone: selected.phone,
          address: selected.address,
        }));
        setDelivery(selected.areaFee === 5000 ? 5000 : 3000);
      }
      setAddressFeedback("تم حفظ العنوان بحسابك واختياره للطلب.");
    } catch (error) {
      setAddressFeedback(error instanceof Error ? error.message : "تعذر حفظ العنوان.");
    }
  };
}
