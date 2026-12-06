import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import { Soup, Cake, Cookie, Leaf, Pizza } from "lucide-react";

export function CategoryGlyph({ id }: { id: string }) {
  const icons = {
    dolma: <Soup className={tw("tile-icon")} size={22} />,
    lahanah: <Soup className={tw("tile-icon")} size={22} />,
    grape: <Leaf className={tw("tile-icon")} size={22} />,
    pastries: <Pizza className={tw("tile-icon")} size={22} />,
    cakes: <Cake className={tw("tile-icon")} size={22} />,
    basbousa: <Cookie className={tw("tile-icon")} size={22} />,
  } satisfies Record<string, ReactNode>;

  return icons[id as keyof typeof icons] ?? <Soup className={tw("tile-icon")} size={22} />;
}
