import { tw } from "../../tailwind";
type Props = { onHome: () => void };

export default function StoreHeader({ onHome }: Props) {
  return (
    <header className={tw("site-header")}>
      <a className={tw("logo")} href="#home" onClick={event => { event.preventDefault(); onHome(); }} aria-label="دولمة ست البيت - الرئيسية">
        <img className={tw("brand-logo-image")} src="https://ik.imagekit.io/fxkqibl4l/IMG_6539.png" alt="شعار دولمة ست البيت" />
      </a>
      <nav id="site-navigation" className={tw("site-navigation")} aria-label="التنقل الرئيسي">
        <a href="#home" onClick={event => { event.preventDefault(); onHome(); }}>الرئيسية</a>
        <a href="/account/">حسابي</a>
        <a href="/faq/">الأسئلة</a>
        <a href="/about/">عنّا</a>
      </nav>
    </header>
  );
}
