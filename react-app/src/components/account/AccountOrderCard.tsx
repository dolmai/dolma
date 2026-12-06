import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  CheckCircleIcon,
  ClockIcon,
  CookingPotIcon,
  PackageIcon,
  TruckIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { CustomerOrder } from "./accountUtils";

const orderStatusDetails: Record<string, { label: string; icon: ReactNode }> = {
  new: { label: "تم استلام الطلب", icon: <ClockIcon size={19} weight="regular" /> },
  accepted: { label: "تم قبول الطلب", icon: <CheckCircleIcon size={19} weight="regular" /> },
  rejected: { label: "تم رفض الطلب", icon: <XCircleIcon size={19} weight="regular" /> },
  preparing: { label: "جاري التحضير", icon: <CookingPotIcon size={19} weight="regular" /> },
  ready: { label: "جاهز للتوصيل", icon: <PackageIcon size={19} weight="regular" /> },
  delivered: { label: "تم التوصيل", icon: <TruckIcon size={19} weight="regular" /> },
};

export default function AccountOrderCard({ order }: { order: CustomerOrder }) {
  const status = orderStatusDetails[order.status] || {
    label: "قيد المتابعة",
    icon: <ClockIcon size={19} weight="regular" />,
  };

  return (
    <article className={tw("account-order-card")}>
      <div className={tw("account-order-top")}>
        <div>
          <small>رقم الطلب</small>
          <b>#{order.id}</b>
        </div>
        <span className={tw("account-order-status status-" + order.status)}>
          {status.icon}
          <strong>{status.label}</strong>
        </span>
      </div>
      {order.items?.length ? (
        <ul>{order.items.map((item, index) => <li key={index}>{item}</li>)}</ul>
      ) : null}
      <div className={tw("account-order-bottom")}>
        <span>الإجمالي شامل التوصيل</span>
        <b>{Number(order.total || 0).toLocaleString("en-US")} د.ع</b>
      </div>
      {order.createdAt && (
        <small className={tw("account-order-date")}>تاريخ الطلب: {order.createdAt.slice(0, 10)}</small>
      )}
    </article>
  );
}
