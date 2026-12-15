import { Delete } from "lucide-react";
import type { Product } from "../../types";
import { Glyph } from "./StorefrontPrimitives";
import "./storefront-redesign.css";

type SearchResult = Product & { categoryLabel: string };
type Props = {
  value: string;
  results: SearchResult[];
  onChange: (value: string) => void;
  onSearchProduct: (product: SearchResult) => void;
};

export default function HomeSearchSection({ value, results, onChange, onSearchProduct }: Props) {
  return (
    <section className="dx-home-search" aria-label="البحث عن الأصناف">
      <label className="dx-search-field-wrapper">
        <Glyph kind="search" />
        <input
          type="search"
          id="home-product-search"
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder="ابحث عن صنف..."
          autoComplete="off"
        />
        <button
          type="button"
          className="dx-search-clear"
          id="home-search-clear"
          hidden={!value}
          onClick={() => onChange("")}
          aria-label="مسح نص البحث"
          title="مسح البحث"
        >
          <Delete size={19} aria-hidden="true" />
        </button>
      </label>
      <div className="dx-search-results" id="home-search-results" aria-live="polite">
        {value && (
          <>
            {results.map(product => (
              <button
                type="button"
                key={product.id}
                className="dx-search-result"
                onClick={() => onSearchProduct(product)}
              >
                {product.name}<small>{product.categoryLabel}</small>
              </button>
            ))}
            {!results.length && <p className="dx-search-empty">ما لكينا صنف بهذا الاسم.</p>}
          </>
        )}
      </div>
    </section>
  );
}
