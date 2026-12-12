import { tw } from "../../tailwind";
import { ChevronDown } from "lucide-react";
import { InstagramLogo, WhatsappLogo } from "@phosphor-icons/react";

export default function StoreFooter() {
  return (
    <footer id="site-footer" dir="rtl" aria-label="تذييل دولمة ست البيت">
      <div className={tw("footer-inner")}>
        <div className={tw("footer-brand")}>
          <div className={tw("footer-brand-copy")}>
            <h2 className={tw("footer-brand-name")}>دولمة ست البيت</h2>
            <p className={tw("footer-tagline")}>نكهة البيت العراقي، محضّرة بعناية وحب.</p>
          </div>
          <button className={tw("footer-help")} type="button" onClick={() => window.dispatchEvent(new Event("dolma:open-assistant"))}>
            اسأل مساعد المتجر
          </button>
        </div>
        <div className={tw("footer-groups")}>
          <details className={tw("footer-group")}>
            <summary><span>خدمة الزبائن</span><ChevronDown className={tw("footer-summary-icon")} size={18} aria-hidden="true"/></summary>
            <div className={tw("footer-links")}>
              <a href="/account/" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>حسابي</a>
              <a href="#faq" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>الأسئلة الشائعة</a>
              <a href="#delivery" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>الطلب والتوصيل</a>
            </div>
          </details>
          <details className={tw("footer-group")}>
            <summary><span>معلومات المتجر</span><ChevronDown className={tw("footer-summary-icon")} size={18} aria-hidden="true"/></summary>
            <div className={tw("footer-links")}>
              <a href="#home" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>الرئيسية</a>
              <a href="#categories" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>جميع الأصناف</a>
              <a href="#about" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>من نحن</a>
            </div>
          </details>
        </div>
        <div className={tw("footer-bottom")}>
          <p>© 2026 دولمة ست البيت — جميع الحقوق محفوظة.</p>
          <p>الطلب والتوصيل داخل محافظة الديوانية</p>
        </div>
        <div
          className={tw(
            "footer-social-links",
            "[display:flex] [align-items:center] [justify-content:center] [gap:22px]",
            "[margin:30px_auto_22px] [width:100%]"
          )}
          aria-label="روابط التواصل الاجتماعي"
        >
          <a
            href="https://wa.me/9647845004048"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="واتساب دولمة ست البيت"
            title="واتساب"
            className={tw(
              "[display:inline-flex] [align-items:center] [justify-content:center] [color:#718574]",
              "[transition:color_.18s_ease,opacity_.18s_ease] [hover:opacity:.72]",
              "[&_svg]:[width:25px] [&_svg]:[height:25px]"
            )}
          >
            <WhatsappLogo weight="regular" aria-hidden="true" />
          </a>
          <a
            href="https://www.instagram.com/dolma.cc/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="إنستغرام دولمة ست البيت"
            title="إنستغرام"
            className={tw(
              "[display:inline-flex] [align-items:center] [justify-content:center] [color:#9a817f]",
              "[transition:color_.18s_ease,opacity_.18s_ease] [hover:opacity:.72]",
              "[&_svg]:[width:25px] [&_svg]:[height:25px]"
            )}
          >
            <InstagramLogo weight="regular" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
