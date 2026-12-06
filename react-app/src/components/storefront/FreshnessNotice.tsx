import { tw } from "../../tailwind";
import { Leaf } from "lucide-react";

export default function FreshnessNotice() {
  return (
    <section className={tw("freshness-notice")} aria-label="ملاحظة حول تحضير الطلبات">
      <div className={tw("freshness-notice-mark")} aria-hidden="true">
        <Leaf size={25} aria-hidden="true" />
      </div>
      <div className={tw("freshness-notice-copy")}>
        <span className={tw("freshness-notice-kicker")}>من مطبخنا إلى مائدتكم</span>
        <h2>نحضّر كل طلب طازجاً.. على موعدكم</h2>
        <p>يرجى تقديم الطلب قبل يوم واحد على الأقل. جميع أكلاتنا تُحضّر داخل مطبخنا طازجة، ولا نقدّم أي أطعمة مجمّدة.</p>
      </div>
      <span className={tw("freshness-notice-side")} aria-hidden="true">طازج دائماً</span>
    </section>
  );
}
