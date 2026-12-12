import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  CheckCircle,
  Clock,
  CookingPot,
  Package,
  Truck,
  XCircle,
} from "lucide-react";
import type { CustomerOrder } from "./accountUtils";

const orderStatusDetails: Record<string, { label: string; icon: ReactNode }> = {
  new: { label: "تم استلام الطلب", icon: <Clock size={19} /> },
  accepted: { label: "تم قبول الطلب", icon: <CheckCircle size={19} /> },
  rejected: { label: "تم رفض الطلب", icon: <XCircle size={19} /> },
  preparing: { label: "جاري التحضير", icon: <CookingPot size={19} /> },
  ready: { label: "جاهز للتوصيل", icon: <Package size={19} /> },
  delivered: { label: "تم التوصيل", icon: <Truck size={19} /> },
};

export default function AccountOrderCard({ order, onReorder, reorderDisabled=false }: { order: CustomerOrder; onReorder?:(order:CustomerOrder)=>void; reorderDisabled?:boolean }) {
  const status = orderStatusDetails[order.status] || {
    label: "قيد المتابعة",
    icon: <Clock size={19} />,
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
      {onReorder && ["delivered","rejected"].includes(order.status) && (
        <button type="button" className={tw("account-secondary account-reorder-button")} disabled={reorderDisabled} onClick={()=>onReorder(order)} aria-label={"إعادة طلب رقم "+order.id}>↻ إعادة الطلب</button>
      )}
    </article>
  );
}
