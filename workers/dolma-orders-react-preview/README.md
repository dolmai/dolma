# React preview orders Worker

This Worker is dedicated to the public React preview only.

- Allowed browser origin: `https://dolma-react-preview.pages.dev`
- Auth service: `https://dolma-customer-auth-preview.bblaock.workers.dev`
- D1 binding: `DB` -> `dolma-orders-audit-test`
- Required plain-text variable: `PREVIEW_ONLY=true`
- No production database or production messaging secrets may be attached to this Worker.
- Preview orders are stored in the isolated audit/test database.
- The Worker calculates item prices from D1 and creates one canonical order message. The same message is returned to the preview storefront for the customer's WhatsApp handoff and, when explicitly enabled, sent to the configured admin Telegram chat.
- Telegram mirroring is disabled unless `TELEGRAM_PREVIEW_ENABLED=true` is set. It additionally requires the preview-only secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
- If Telegram is not configured or delivery fails, the order remains saved; the API reports `telegramStatus` as `disabled`, `not_configured`, or `failed`. A successful Telegram send reports `sent`.
- The WhatsApp link opens a prefilled message only. The customer must press Send in WhatsApp; opening the link is not proof that WhatsApp received the order.

Never attach the production `dolma-orders` database or production messaging secrets to this Worker. Configure Telegram credentials only as secrets on this preview Worker after verifying the destination chat.
