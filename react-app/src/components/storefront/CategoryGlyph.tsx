import type { ReactNode } from "react";
import { Soup, Cake, Cookie, Leaf, Pizza } from "lucide-react";

export function CategoryGlyph({ id }: { id: string }) {
  const icons = {
    dolma: <Soup className="dx-cat-icon" size={22} />,
    lahanah: <Soup className="dx-cat-icon" size={22} />,
    grape: <Leaf className="dx-cat-icon" size={22} />,
    pastries: <Pizza className="dx-cat-icon" size={22} />,
    cakes: <Cake className="dx-cat-icon" size={22} />,
    basbousa: <Cookie className="dx-cat-icon" size={22} />,
  } satisfies Record<string, ReactNode>;

  return icons[id as keyof typeof icons] ?? <Soup className="dx-cat-icon" size={22} />;
}
