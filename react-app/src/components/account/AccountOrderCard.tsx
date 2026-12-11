import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  Repeat2,
  LoaderCircle,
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
        <button
          type="button"
          className={tw("account-secondary")}
          disabled={reordering}
          onClick={onReorder}
          aria-label={reordering ? "جارٍ تجهيز طلب جديد" : "إعادة الطلب"}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            minHeight: 54,
            padding: "9px 15px 9px 11px",
            border: "1px solid #dce7d9",
            borderRadius: 17,
            background: "linear-gradient(145deg, #ffffff 0%, #f3f7f0 100%)",
            color: "#405d46",
            boxShadow: "0 5px 16px rgba(54, 82, 59, .07), inset 0 1px 0 #fff",
            fontWeight: 850,
            transition: "transform .18s ease, box-shadow .18s ease, opacity .18s ease",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "grid",
              placeItems: "center",
              width: 34,
              height: 34,
              flex: "0 0 34px",
              borderRadius: 12,
              background: "linear-gradient(145deg, #e8f1e5, #dce9d9)",
              color: "#49694e",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,.9), 0 2px 5px rgba(55,83,62,.08)",
            }}
          >
            {reordering ? <LoaderCircle size={19} strokeWidth={2.2} /> : <Repeat2 size={19} strokeWidth={2.2} />}
          </span>
          <span>{reordering ? "جارٍ تجهيز الطلب..." : "إعادة الطلب"}</span>
        </button>
      )}
    </article>
  );
}
