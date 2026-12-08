# React preview orders Worker

This Worker is dedicated to the public React preview only.

- Allowed browser origin: `https://dolma-react-preview.pages.dev`
- Auth service: `https://dolma-customer-auth-preview.bblaock.workers.dev`
- D1 binding: `DB` -> `dolma-orders-audit-test`
- Required plain-text variable: `PREVIEW_ONLY=true`
- No Telegram, WhatsApp, AI service, or production DB bindings.
- It stores preview orders in the isolated audit/test database so the checkout and order-lookup screens can be exercised end-to-end.
- The Worker has an IP daily limit and duplicate-request protection.

Never attach the production `dolma-orders` database or production messaging secrets to this Worker.
