import { tw } from "../../tailwind";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import { money, findProduct } from "../../data/catalog";

type FeaturedProduct = NonNullable<ReturnType<typeof findProduct>>;

type Props = {
  items: FeaturedProduct[];
  onChoose: (categoryId: string) => void;
};

export default function FeaturedSection({ items, onChoose }: Props) {
  return (
    <section className={tw("featured-section utility-page-content")} aria-labelledby="featured-title"><h2 className={tw("heading")} id="featured-title">الأكثر طلباً</h2><p className={tw("featured-note")}>أصناف تحبّوها ويتكرر طلبها من زبائننا</p><div className={tw("featured-grid")} id="featured-products">{items.map(product=>{const key=product.id.split("-")[0];return <a className={tw("featured-card")} key={product.id} href={"#"+key} onClick={event=>{event.preventDefault();onChoose(key);}}><span className={tw("featured-tag")}>اختيار مميز</span><strong>{product.name}</strong><small>{money(product.price)}</small><small>شوف الصنف <ArrowLeftIcon className={tw("inline-interface-icon")} size={13} aria-hidden="true" weight="regular"/></small></a>;})}</div></section>
  );
}
