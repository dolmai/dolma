import { tw } from "../../tailwind";
import { BackspaceIcon } from "@phosphor-icons/react";
import type { Product } from "../../types";
import { Glyph } from "./StorefrontPrimitives";

type SearchResult = Product & { categoryLabel: string };
type Props = {
  value: string;
  results: SearchResult[];
  onChange: (value: string) => void;
  onSearchProduct: (product: SearchResult) => void;
};

export default function HomeSearchSection({ value, results, onChange, onSearchProduct }: Props) {
  return (
    <section className={tw("search-section home-search-section")} aria-label="البحث عن الأصناف">
      <label className={tw("search-field")}>
        <Glyph kind="search" />
        <input type="search" id="home-product-search" value={value} onChange={event => onChange(event.target.value)} placeholder="ابحث عن صنف..." autoComplete="off" />
        <button type="button" className={tw("home-search-clear")} id="home-search-clear" hidden={!value} onClick={() => onChange("")} aria-label="مسح نص البحث" title="مسح البحث">
          <BackspaceIcon size={19} aria-hidden="true" weight="regular" />
        </button>
      </label>
      <div className={tw("search-results")} id="home-search-results" aria-live="polite">
        {value && (
          <>
            {results.map(product => (
              <button type="button" key={product.id} className={tw("search-result")} onClick={() => onSearchProduct(product)}>
                {product.name}<small>{product.categoryLabel}</small>
              </button>
            ))}
            {!results.length && <p className={tw("search-empty")}>ما لكينا صنف بهذا الاسم.</p>}
          </>
        )}
      </div>
    </section>
  );
}
