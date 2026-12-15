import "./storefront-redesign.css";

type Props = { onHome: () => void };

export default function StoreHeader({ onHome }: Props) {
  return (
    <header className="dx-store-header">
      <a
        className="dx-brand"
        href="#home"
        onClick={event => { event.preventDefault(); onHome(); }}
        aria-label="دولمة ست البيت - الرئيسية"
      >
        <img
          className="dx-brand-image"
          src="https://ik.imagekit.io/fxkqibl4l/IMG_6539.png?tr=w-240,q-80,f-auto"
          alt="شعار دولمة ست البيت"
          width="180"
          height="44"
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />
      </a>
      <nav id="site-navigation" className="dx-nav" aria-label="التنقل الرئيسي">
        <a className="dx-nav-link" href="#home" onClick={event => { event.preventDefault(); onHome(); }}>الرئيسية</a>
        <a className="dx-nav-link" href="/account/">حسابي</a>
        <a className="dx-nav-link" href="#faq">الأسئلة</a>
        <a className="dx-nav-link" href="#about">عنّا</a>
      </nav>
    </header>
  );
}
