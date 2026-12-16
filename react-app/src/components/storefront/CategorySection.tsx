import { useEffect } from "react";\nimport { tw } from "../../tailwind";
import { ArrowLeft } from "lucide-react";
import type { Category } from "../../types";
import { CategoryGlyph } from "./StorefrontPrimitives";

type Props = {
  items: Category[];
  onChoose: (id: string) => void;
};

const CATEGORY_ORDER = ["dolma", "lahanah", "grape", "pastries", "cakes", "basbousa"];

export default function CategorySection({ items, onChoose }: Props) {\n  useEffect(() => {\n    const nodes = Array.from(document.querySelectorAll<HTMLElement>("#categories .motion-reveal"));\n    if (!("IntersectionObserver" in window)) { nodes.forEach(node => node.classList.add("is-visible")); return; }\n    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); } }), { rootMargin: "0px 0px -5% 0px", threshold: 0.06 });\n    nodes.forEach(node => observer.observe(node));\n    return () => observer.disconnect();\n  }, [items]);
  const hasDatabaseOrder = items.some((item) => typeof item.sortOrder === "number");
  const ordered = [...items].sort((left, right) => {
    if (hasDatabaseOrder) {
      return (left.sortOrder ?? Number.MAX_SAFE_INTEGER) - (right.sortOrder ?? Number.MAX_SAFE_INTEGER);
    }
    const leftRank = CATEGORY_ORDER.indexOf(left.id);
    const rightRank = CATEGORY_ORDER.indexOf(right.id);
    if (leftRank < 0 && rightRank < 0) return 0;
    if (leftRank < 0) return 1;
    if (rightRank < 0) return -1;
    return leftRank - rightRank;
  });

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
        {ordered.map((category) => (
          <a
            className={tw("card motion-reveal")}
            key={category.id}
            href={"#" + category.id}
            onClick={(event) => {
              event.preventDefault();
              onChoose(category.id);
            }}
          >
            {category.image ? (
              <img
                className={tw("category-thumb is-loading")}\n                onLoad={event => event.currentTarget.classList.remove("is-loading")}\n                onError={event => event.currentTarget.classList.remove("is-loading")}
                src={category.image}
                alt={category.imageAlt}
                width="1024"
                height="1024"
                loading="lazy"
                decoding="async"
                style={{ backgroundColor: "#fffefa" }}
              />
            ) : (
              <div
                className="category-thumb"
                role="img"
                aria-label={category.imageAlt || category.label}
                style={{
                  width: "clamp(136px, 25vw, 230px)",
                  height: "clamp(136px, 25vw, 230px)",
                  display: "grid",
                  placeItems: "center",
                  background: "linear-gradient(145deg,#f5f9f3,#fff)",
                  border: "1px solid rgba(104,130,101,.15)",
                  borderRadius: "20px",
                  color: "#637b66"
                }}
              >
                <CategoryGlyph id={category.id} />
              </div>
            )}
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
