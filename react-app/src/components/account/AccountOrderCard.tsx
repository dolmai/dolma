import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  RotateCcw,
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

export default function AccountOrderCard({ order, onReorder, reordering = false }: { order: CustomerOrder; onReorder?: () => void; reordering?: boolean }) {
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
      {onReorder && (order.status === "delivered" || order.status === "rejected") && (
        <button type="button" className={tw("account-secondary")} disabled={reordering} onClick={onReorder}>
          <RotateCcw size={16} aria-hidden="true" /> {reordering ? "جارٍ تجهيز الطلب..." : "إعادة الطلب"}
        </button>
      )}
    </article>
  );
}
