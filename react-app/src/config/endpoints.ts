const PREVIEW_HOST = "dolma-react-preview.pages.dev";

export const isPreviewDeployment =
  typeof window !== "undefined" && (
    window.location.hostname === PREVIEW_HOST ||
    window.location.hostname.endsWith("." + PREVIEW_HOST) ||
    window.location.hostname.endsWith(".dollma.pages.dev")
  );

export const AUTH_API = isPreviewDeployment
  ? "https://dolma-customer-auth-preview.bblaock.workers.dev"
  : "https://dolma-customer-auth-dev.bblaock.workers.dev";
export const AI_API = "https://dolma-customer-ai-qwen-dev.bblaock.workers.dev";

export const ORDERS_API = isPreviewDeployment
  ? "https://dolma-orders-react-preview.bblaock.workers.dev"
  : "https://dolma-orders.bblaock.workers.dev";
