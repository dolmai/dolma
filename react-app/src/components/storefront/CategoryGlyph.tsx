import type { ReactNode } from "react";
import { BowlFoodIcon, CakeIcon, CookieIcon, LeafIcon, PizzaIcon } from "@phosphor-icons/react";

export function CategoryGlyph({ id }: { id: string }) {
  const icons = {
    dolma: <BowlFoodIcon className="tile-icon" size={22} weight="regular" />,
    lahanah: <BowlFoodIcon className="tile-icon" size={22} weight="regular" />,
    grape: <LeafIcon className="tile-icon" size={22} weight="regular" />,
    pastries: <PizzaIcon className="tile-icon" size={22} weight="regular" />,
    cakes: <CakeIcon className="tile-icon" size={22} weight="regular" />,
    basbousa: <CookieIcon className="tile-icon" size={22} weight="regular" />,
  } satisfies Record<string, ReactNode>;

  return icons[id as keyof typeof icons] ?? <BowlFoodIcon className="tile-icon" size={22} weight="regular" />;
}
