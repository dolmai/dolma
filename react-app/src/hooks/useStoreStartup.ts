import { useEffect } from "react";

export function useStoreStartup(onCheckoutRequested: () => void) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const params = new URLSearchParams(location.search);
    if (params.get("checkout") === "1") {
      onCheckoutRequested();
      history.replaceState(null, "", location.pathname + location.hash);
    }
  }, []);
}
