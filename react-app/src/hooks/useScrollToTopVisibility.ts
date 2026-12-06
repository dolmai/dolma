import { useEffect, type Dispatch, type SetStateAction } from "react";

export function useScrollToTopVisibility(setVisible: Dispatch<SetStateAction<boolean>>) {
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 480);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [setVisible]);
}
