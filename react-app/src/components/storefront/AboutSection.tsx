import { tw } from "../../tailwind";
import { HeartIcon, LeafIcon } from "@phosphor-icons/react";

export default function AboutSection() {
  return (
    <section className={tw("about-page-content")}>
      <p className={tw("about-lead")}>أهلاً بيكم في دولمة ست البيت</p><p>نحب الأكل البيتي اللي يجمع الطعم الأصيل والاهتمام بالتفاصيل. لهذا نقدّم لكم تشكيلة من الأكلات والحلويات المحضّرة بعناية، حتى تكون كل وجبة قريبة من نكهة البيت ولمّته.</p><p>نهتم بأن تكون تفاصيل طلبكم واضحة من البداية؛ من أسماء الأصناف وأسعارها وكمياتها، إلى أجور التوصيل، حتى تختارون براحتكم وتعرفون تفاصيل طلبكم قبل تأكيده.</p>
      <div className={tw("about-page-points")}><div><strong>اهتمام بالتفاصيل</strong><span>نحرص على ترتيب الطلب وتقديمه بعناية.</span></div><div><strong>وضوح وشفافية</strong><span>الأسعار والكميات وأجور التوصيل موضّحة بالموقع.</span></div><div><strong>خدمة محلية</strong><span>نستقبل الطلبات والتوصيل داخل محافظة الديوانية.</span></div></div>
      <p className={tw("about-page-closing")}>ثقتكم تهمّنا، ونسعى دائماً نخلي تجربتكم ويانا سهلة وواضحة، من اختيار الصنف لحد استلام الطلب.</p>
      <div className={tw("about-care")}><h2>من مطبخ البيت… وبكل عناية <LeafIcon className={tw("inline-interface-icon")} size={18} aria-hidden="true" weight="regular"/></h2><p>نؤمن إن طعم الأكل الحلو يبدأ من الاهتمام بأبسط التفاصيل؛ من اختيار المكونات، إلى تحضير كل صنف وترتيبه بعناية، وحتى يوصل طلبكم بالشكل اللي يليق بيكم. نحب نقدّم أكل يشرّف سفرتكم، ويخلّيكم ترجعون تطلبون منّا وأنتم مرتاحين.</p></div>
      <div className={tw("about-support")}><h2>خلّوا طعم البيت يوصل لبابكم <HeartIcon className={tw("inline-interface-icon")} size={18} aria-hidden="true" weight="regular"/></h2><p>مرات كل اللي نحتاجه وجبة طيبة تفرّحنا، وطعم يذكّرنا بلمة البيت.</p><p>ولهذا حضّرنا إلكم أكلات وحلويات بكل حب واهتمام، حتى تختارون اللي تشتهونه وتخلّون الباقي علينا.</p><strong>لا تخلّون نفسكم تحتارون شنو تاكلون اليوم… اختاروا طلبكم، وإحنا نفرح نخدمكم. <LeafIcon className={tw("inline-interface-icon")} size={16} aria-hidden="true" weight="regular"/></strong><a className={tw("btn about-order-btn")} href="#categories">يلا نطلب</a></div>
    </section>
  );
}
