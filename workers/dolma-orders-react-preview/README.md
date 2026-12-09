# React preview orders Worker

This Worker is dedicated to the public React preview only.

- Allowed browser origin: `https://dolma-react-preview.pages.dev`
- Auth service: `https://dolma-customer-auth-preview.bblaock.workers.dev`
- D1 binding: `DB` -> `dolma-orders-audit-test`
- Required plain-text variable: `PREVIEW_ONLY=true`
- No Telegram, WhatsApp, AI service, or production DB bindings.
- It stores authenticated preview orders in the isolated audit/test database and links them to the verified account ID. It does not send to Telegram or WhatsApp and cannot touch production systems.
- The Worker has an IP daily limit and duplicate-request protection.

Never attach the production `dolma-orders` database or production messaging secrets to this Worker.
