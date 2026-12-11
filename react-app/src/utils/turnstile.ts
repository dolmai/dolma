import { isPreviewDeployment } from "../config/endpoints";

// Cloudflare's public always-pass test key is restricted to the isolated Pages preview.
const SITEKEY = isPreviewDeployment ? "1x00000000000000000000AA" : "0x4AAAAAAGoCUKFmUtVJe03u";
type TurnstileApi = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: string;
    execution: "execute";
    appearance: "execute";
    callback: (token: string) => void;
    "error-callback"?: () => void;
    "expired-callback"?: () => void;
  }) => string;
  execute: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

let scriptPromise: Promise<void> | null = null;
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-dolma-turnstile="true"]');
      const script = existing || document.createElement("script");
      const timeout = window.setTimeout(() => reject(new Error("تعذر تحميل التحقق الأمني. تحقق من الاتصال وحاول مرة ثانية.")), 15000);
      const done = () => { window.clearTimeout(timeout); window.turnstile ? resolve() : reject(new Error("تعذر تهيئة التحقق الأمني.")); };
      script.addEventListener("load", done, { once: true });
      script.addEventListener("error", () => { window.clearTimeout(timeout); reject(new Error("تعذر تحميل التحقق الأمني.")); }, { once: true });
      if (!existing) {
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.dataset.dolmaTurnstile = "true";
        document.head.appendChild(script);
      } else if (window.turnstile) done();
    }).catch(error => { scriptPromise = null; throw error; });
  }
  return scriptPromise;
}

export async function getTurnstileToken(action: "customer_otp" | "checkout"): Promise<string> {
  await loadTurnstile();
  const api = window.turnstile;
  if (!api) throw new Error("خدمة التحقق الأمني غير متاحة حالياً.");
  const container = document.createElement("div");
  container.setAttribute("aria-hidden", "true");
  container.style.cssText = "position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;overflow:hidden";
  document.body.appendChild(container);
  let widgetId = "";
  try {
    return await new Promise<string>((resolve, reject) => {
      const timeout = window.setTimeout(() => finish(new Error("انتهت مهلة التحقق الأمني. حاول مرة ثانية.")), 20000);
      let settled = false;
      const finish = (error?: Error, token?: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        if (widgetId) api.remove(widgetId);
        container.remove();
        if (error) reject(error);
        else resolve(token || "");
      };
      try {
        widgetId = api.render(container, {
          sitekey: SITEKEY, action, execution: "execute", appearance: "execute",
          callback: token => finish(undefined, token),
          "error-callback": () => finish(new Error("فشل التحقق الأمني. حاول مرة ثانية.")),
          "expired-callback": () => finish(new Error("انتهت صلاحية التحقق الأمني. حاول مرة ثانية.")),
        });
        api.execute(widgetId);
      } catch {
        finish(new Error("تعذر بدء التحقق الأمني. حدّث الصفحة وحاول مرة ثانية."));
      }
    });
  } finally {
    if (container.isConnected) container.remove();
  }
}
