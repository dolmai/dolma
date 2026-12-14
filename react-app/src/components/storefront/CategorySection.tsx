import { tw } from "../../tailwind";
import { ArrowLeft } from "lucide-react";
import { categories } from "../../data/catalog";
import { CategoryGlyph } from "./StorefrontPrimitives";

type Props = {
  items: typeof categories;
  onChoose: (id: string) => void;
};

const CATEGORY_ORDER = ["dolma", "lahanah", "grape", "pastries", "cakes", "basbousa"];

export default function CategorySection({ items, onChoose }: Props) {
  const ordered = [...items].sort(
    (left, right) => CATEGORY_ORDER.indexOf(left.id) - CATEGORY_ORDER.indexOf(right.id),
  );

  return (
    <section className={tw("section")} id="categories">
      <div className={tw("section-intro")}>
        <span />
        <h2 className={tw("heading")}>المنيو</h2>
        <a
          className={tw("show-all-categories")}
          href="#dolma"
          onClick={(event) => {
            event.preventDefault();
            onChoose("dolma");
          }}
        >
          عرض الكل <ArrowLeft className={tw("inline-interface-icon")} size={15} aria-hidden="true" />
        </a>
      </div>
      <div className={tw("cards")}>
        {ordered.map((category, index) => (
          <a
            className={tw("card")}
            key={category.id}
            href={"#" + category.id}
            onClick={(event) => {
              event.preventDefault();
              onChoose(category.id);
            }}
          >
            <img
              className={tw("category-thumb")}
              src={category.image}
              alt={category.imageAlt}
              width="1024"
              height="1024"
              loading={index < 2 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : "auto"}
              decoding="async"
            />
            <div>
              <h2><CategoryGlyph id={category.id} />{category.label}</h2>
              <p>
                {category.description}{" "}
                <ArrowLeft className={tw("inline-interface-icon")} size={13} aria-hidden="true" />
              </p>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
