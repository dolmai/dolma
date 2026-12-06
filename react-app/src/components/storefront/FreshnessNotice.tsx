import { LeafIcon } from "@phosphor-icons/react";

export default function FreshnessNotice() {
  return (
    <section className="freshness-notice" aria-label="ملاحظة حول تحضير الطلبات">
      <div className="freshness-notice-mark" aria-hidden="true">
        <LeafIcon size={25} aria-hidden="true" weight="regular" />
      </div>
      <div className="freshness-notice-copy">
        <span className="freshness-notice-kicker">من مطبخنا إلى مائدتكم</span>
        <h2>نحضّر كل طلب طازجاً.. على موعدكم</h2>
        <p>يرجى تقديم الطلب قبل يوم واحد على الأقل. جميع أكلاتنا تُحضّر داخل مطبخنا طازجة، ولا نقدّم أي أطعمة مجمّدة.</p>
      </div>
      <span className="freshness-notice-side" aria-hidden="true">طازج دائماً</span>
    </section>
  );
}
