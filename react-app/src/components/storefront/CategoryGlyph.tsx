import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import { BowlFoodIcon, CakeIcon, CookieIcon, LeafIcon, PizzaIcon } from "@phosphor-icons/react";

export function CategoryGlyph({ id }: { id: string }) {
  const icons = {
    dolma: <BowlFoodIcon className={tw("tile-icon")} size={22} weight="regular" />,
    lahanah: <BowlFoodIcon className={tw("tile-icon")} size={22} weight="regular" />,
    grape: <LeafIcon className={tw("tile-icon")} size={22} weight="regular" />,
    pastries: <PizzaIcon className={tw("tile-icon")} size={22} weight="regular" />,
    cakes: <CakeIcon className={tw("tile-icon")} size={22} weight="regular" />,
    basbousa: <CookieIcon className={tw("tile-icon")} size={22} weight="regular" />,
  } satisfies Record<string, ReactNode>;

  return icons[id as keyof typeof icons] ?? <BowlFoodIcon className={tw("tile-icon")} size={22} weight="regular" />;
}
