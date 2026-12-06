import { tw } from "../../tailwind";
export default function AccountFaqPanel() {
  return (
    <div className={tw("account-panel-card account-faq")}>
      <h2>أسئلة شائعة</h2>
      <details><summary>وين التوصيل متوفر؟</summary><p>التوصيل حالياً داخل محافظة الديوانية. تظهر أجور المنطقة في السلة قبل تأكيد الطلب.</p></details>
      <details><summary>شلون أحفظ عنواني للمرة الجاية؟</summary><p>افتح قسم «عناويني»، أضف الاسم ورقم الهاتف والعنوان ومنطقة التوصيل، وبعدها عيّنه كافتراضي.</p></details>
      <details><summary>هل لازم أسجل دخول حتى أطلب؟</summary><p>لا. تگدر تكمل الطلب كضيف. الحساب اختياري ويساعدك تحفظ عناوينك ومفضلتك وتفضيلاتك.</p></details>
      <details><summary>شلون أعدل تفاصيل طلبي؟</summary><p>راجع البيانات والسلة قبل الإرسال. بعد الإرسال، تواصل ويانه مباشرة عبر واتساب لتوضيح أي تغيير.</p></details>
    </div>
  );
}
