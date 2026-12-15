import { ChevronDown } from "lucide-react";
import { InstagramLogo, WhatsappLogo } from "@phosphor-icons/react";
import "./storefront-redesign.css";

export default function StoreFooter() {
  return (
    <footer id="site-footer" className="dx-store-footer" dir="rtl" aria-label="تذييل دولمة ست البيت">
      <div className="dx-footer-inner">
        <div className="dx-footer-brand">
          <div>
            <h2 className="dx-footer-name">دولمة ست البيت</h2>
            <p className="dx-footer-tagline">نكهة البيت العراقي، محضّرة بعناية وحب.</p>
          </div>
          <button
            className="dx-footer-help shimmer"
            type="button"
            onClick={() => window.dispatchEvent(new Event("dolma:open-assistant"))}
          >
            اسأل مساعد المتجر
          </button>
        </div>

        <div className="dx-footer-groups">
          <details className="dx-footer-group">
            <summary><span>خدمة الزبائن</span><ChevronDown className="dx-footer-summary-icon" size={18} aria-hidden="true" /></summary>
            <div className="dx-footer-links">
              <a href="/account/" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>حسابي</a>
              <a href="#faq" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>الأسئلة الشائعة</a>
              <a href="#delivery" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>الطلب والتوصيل</a>
            </div>
          </details>
          <details className="dx-footer-group">
            <summary><span>معلومات المتجر</span><ChevronDown className="dx-footer-summary-icon" size={18} aria-hidden="true" /></summary>
            <div className="dx-footer-links">
              <a href="#home" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>الرئيسية</a>
              <a href="#categories" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>جميع الأصناف</a>
              <a href="#about" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>من نحن</a>
            </div>
          </details>
        </div>

        <div className="dx-footer-bottom">
          <p>© 2026 دولمة ست البيت — جميع الحقوق محفوظة.</p>
          <p>الطلب والتوصيل داخل محافظة الديوانية</p>
        </div>

        <div className="dx-footer-social" aria-label="روابط التواصل الاجتماعي">
          <a href="https://wa.me/9647845004048" target="_blank" rel="noopener noreferrer" aria-label="واتساب دولمة ست البيت" title="واتساب">
            <WhatsappLogo weight="regular" aria-hidden="true" />
          </a>
          <a href="https://www.instagram.com/dolma.cc/" target="_blank" rel="noopener noreferrer" aria-label="إنستغرام دولمة ست البيت" title="إنستغرام">
            <InstagramLogo weight="regular" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
