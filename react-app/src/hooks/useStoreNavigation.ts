import { useCallback, useEffect, useState } from "react";
import { categories } from "../data/catalog";

export function useStoreNavigation() {
  const [active, setActive] = useState<string | null>(null);
  const [currentHash, setCurrentHash] = useState(() => location.hash.slice(1) || "home");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const sync = () => {
      const hash = location.hash.slice(1) || "home";
      if (hash === "orders") {
        window.location.replace("/account/");
        return;
      }
      setCurrentHash(hash);
      setActive(categories.some(category => category.id === hash) ? hash : null);
    };

    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const home = useCallback(() => {
    setActive(null);
    setCurrentHash("home");
    setSearch("");
    location.hash = "home";
  }, []);

  const choose = useCallback((id: string) => {
    setActive(id);
    setCurrentHash(id);
    setSearch("");
    location.hash = id;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return { active, currentHash, search, setSearch, home, choose };
}
