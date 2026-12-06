import { tw } from "../../tailwind";
export default function DeliverySection() {
  return (
    <section className={tw("delivery utility-page-content")} id="delivery" aria-labelledby="delivery-title"><h2 id="delivery-title">الطلب والتوصيل</h2><p className={tw("delivery-intro")}>الطلب والتوصيل حصراً داخل محافظة الديوانية</p><div className={tw("delivery-rates")}><div className={tw("delivery-rate")}><b>داخل مركز المحافظة</b><strong>3,000 دينار</strong></div><div className={tw("delivery-rate")}><b>الأقضية والنواحي</b><strong>5,000 دينار</strong></div></div><p className={tw("delivery-note")}>نعتذر، لا يتوفر التوصيل خارج محافظة الديوانية</p></section>
  );
}
