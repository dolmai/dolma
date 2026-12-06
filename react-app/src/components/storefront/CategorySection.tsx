import { ArrowLeftIcon } from "@phosphor-icons/react";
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
    <section className="section" id="categories">
      <div className="section-intro">
        <span />
        <h2 className="heading">المنيو</h2>
        <a
          className="show-all-categories"
          href="#dolma"
          onClick={(event) => {
            event.preventDefault();
            onChoose("dolma");
          }}
        >
          عرض الكل <ArrowLeftIcon className="inline-interface-icon" size={15} aria-hidden="true" weight="regular" />
        </a>
      </div>
      <div className="cards">
        {ordered.map((category) => (
          <a
            className="card"
            key={category.id}
            href={"#" + category.id}
            onClick={(event) => {
              event.preventDefault();
              onChoose(category.id);
            }}
          >
            <img
              className="category-thumb"
              src={category.image}
              alt={category.imageAlt}
              width="1024"
              height="1024"
              loading="lazy"
              decoding="async"
            />
            <div>
              <h2><CategoryGlyph id={category.id} />{category.label}</h2>
              <p>
                {category.description}{" "}
                <ArrowLeftIcon className="inline-interface-icon" size={13} aria-hidden="true" weight="regular" />
              </p>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
