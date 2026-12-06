import { useEffect, type Dispatch, type SetStateAction } from "react";

type Options = {
  cartOpen: boolean;
  review: boolean;
  favoriteAuthOpen: boolean;
  checkoutAuthOpen: boolean;
  setCartOpen: Dispatch<SetStateAction<boolean>>;
  setReview: Dispatch<SetStateAction<boolean>>;
  setFavoriteAuthOpen: Dispatch<SetStateAction<boolean>>;
  setCheckoutAuthOpen: Dispatch<SetStateAction<boolean>>;
};

export function useModalBehavior({
  cartOpen,
  review,
  favoriteAuthOpen,
  checkoutAuthOpen,
  setCartOpen,
  setReview,
  setFavoriteAuthOpen,
  setCheckoutAuthOpen,
}: Options) {
  const anyModalOpen = cartOpen || review || favoriteAuthOpen || checkoutAuthOpen;

  useEffect(() => {
    if (!anyModalOpen) return;

    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
    };
    const returnFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    body.style.position = "fixed";
    body.style.top = "-" + scrollY + "px";
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      const dialog = document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");
      const target = dialog?.querySelector<HTMLElement>(
        "button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]",
      );
      target?.focus({ preventScroll: true });
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      body.style.overflow = previous.overflow;
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      window.scrollTo(0, scrollY);
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    };
  }, [anyModalOpen]);

  useEffect(() => {
    if (!anyModalOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setCartOpen(false);
        setReview(false);
        setFavoriteAuthOpen(false);
        setCheckoutAuthOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");
      if (!dialog) return;

      const nodes = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ),
      ).filter(node => !node.hidden && node.offsetParent !== null);

      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anyModalOpen, setCartOpen, setReview, setFavoriteAuthOpen, setCheckoutAuthOpen]);
}
