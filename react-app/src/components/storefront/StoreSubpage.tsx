import { tw } from "../../tailwind";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import type { Category, Product } from "../../types";
import { Glyph } from "./StorefrontPrimitives";
import CategoryProductList from "./CategoryProductList";
import AboutSection from "./AboutSection";
import FeaturedSection from "./FeaturedSection";
import DeliverySection from "./DeliverySection";
import FaqSection from "./FaqSection";

type Props = {
  currentHash: string;
  category: Category | null;
  pageTitle: Record<string, string>;
  featured: Product[];
  search: string;
  onSearchChange: (value: string) => void;
  products: Product[];
  quantityFor: (id: string) => number;
  favorites: string[];
  onSetQuantity: (id: string, quantity: number) => void;
  onToggleFavorite: (id: string) => void | Promise<void>;
  onHome: () => void;
  onChoose: (id: string) => void;
};

export default function StoreSubpage({
  currentHash,
  category,
  pageTitle,
  featured,
  search,
  onSearchChange,
  products,
  quantityFor,
  favorites,
  onSetQuantity,
  onToggleFavorite,
  onHome,
  onChoose,
}: Props) {
  return (
    <section key={currentHash} className={tw("subpage active")} id="subpage">
      <a className={tw("back")} href="#home" onClick={event => { event.preventDefault(); onHome(); }}>
        <ArrowLeftIcon className={tw("inline-interface-icon")} size={16} aria-hidden="true" weight="regular" /> العودة للأقسام الرئيسية
      </a>
      <h1 id="title">{category?.title || pageTitle[currentHash] || "دولمة ست البيت"}</h1>
      {category && (
        <p className={tw("order-guide")} style={{ display: category.id === "lahanah" ? "none" : undefined }}>
          اضغط «أضف للسلة» وحدد الكمية، وراح ينضاف الصنف تلقائياً إلى سلتك.
        </p>
      )}
      {category && category.id !== "lahanah" && (
        <section className={tw("search-section subpage-search")} aria-label="البحث عن الأصناف">
          <label className={tw("search-field")}>
            <Glyph kind="search" />
            <input type="search" value={search} onChange={event => onSearchChange(event.target.value)} placeholder="ابحث عن صنف..." autoComplete="off" />
          </label>
          <div className={tw("search-results")} id="subpage-search-results" aria-live="polite" />
        </section>
      )}
      <div className={tw(["featured", "delivery", "faq"].includes(currentHash) ? "items utility-items" : "items")} id="items">
        <CategoryProductList
          category={category}
          products={products}
          quantityFor={quantityFor}
          favorites={favorites}
          onSetQuantity={onSetQuantity}
          onToggleFavorite={onToggleFavorite}
        />
        {currentHash === "about" && <AboutSection />}
        {currentHash === "featured" && <FeaturedSection items={featured} onChoose={onChoose} />}
        {currentHash === "delivery" && <DeliverySection />}
        {currentHash === "faq" && <FaqSection />}
      </div>
    </section>
  );
}
