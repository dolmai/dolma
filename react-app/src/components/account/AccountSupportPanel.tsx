import { tw } from "../../tailwind";
export default function AccountSupportPanel() {
  return (
    <div className={tw("account-panel-card")}>
      <h2>المساعدة والدعم</h2>
      <p>تواصل ويانه للاستفسارات المتعلقة بالطلبات أو الحساب.</p>
      <a className={tw("account-primary support-link")} href="https://wa.me/9647880029517" target="_blank" rel="noreferrer">التواصل عبر واتساب</a>
      <p className={tw("support-email")}>البريد الإلكتروني: <a href="mailto:support@dolma.cc">support@dolma.cc</a></p>
    </div>
  );
}
