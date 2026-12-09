import { tw } from "../../tailwind";
import { ArrowLeft } from "lucide-react";
import type { Category, Product } from "../../types";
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
  products: Product[];
  quantityFor: (id: string) => number;
  favorites: string[];
  pendingFavorites: string[];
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
  products,
  quantityFor,
  favorites,
  pendingFavorites,
  onSetQuantity,
  onToggleFavorite,
  onHome,
  onChoose,
}: Props) {
  return (
    <section key={currentHash} className={tw("subpage active")} id="subpage">
      <a className={tw("back")} href="#home" onClick={event => { event.preventDefault(); onHome(); }}>
        <ArrowLeft className={tw("inline-interface-icon")} size={16} aria-hidden="true" /> العودة للأقسام الرئيسية
      </a>
      <h1 id="title">{category?.title || pageTitle[currentHash] || "دولمة ست البيت"}</h1>
      <div className={tw(["featured", "delivery", "faq"].includes(currentHash) ? "items utility-items" : "items")} id="items">
        <CategoryProductList
          category={category}
          products={products}
          quantityFor={quantityFor}
          favorites={favorites}
          pendingFavorites={pendingFavorites}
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
