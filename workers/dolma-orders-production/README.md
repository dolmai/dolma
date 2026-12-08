# Production Orders Worker — source-controlled release candidate

This directory contains the source snapshot retrieved from the live Cloudflare Worker and the proposed shared-catalog changes. It is not deployed automatically.

## What is included

- `worker.js`: version-controlled snapshot of the live `dolma-orders` Worker, updated only in this repository to add `GET /catalog` and move checkout price/product validation from the hard-coded `PRODUCTS` object to the same D1 catalog tables used by Admin.
- `wrangler.toml`: reviewed non-secret deployment configuration for the existing production Worker identity and bindings.
- `test/catalog.test.mjs`: route-level tests for catalog response, CORS rejection, and method validation.

The existing Telegram order delivery, admin Telegram webhook, customer Telegram webhook, customer order lookup, AI service binding, and scheduled webhook synchronization code are retained in the source snapshot.

## Production bindings observed from Cloudflare

- D1 binding `DB` → `dolma-orders` (`22eeaf29-a8b2-4d31-81ff-511c67278de0`)
- Service binding `CUSTOMER_AI` → `dolma-customer-ai-dev`, environment `production`
- Plain text binding `TELEGRAM_CUSTOMER_BOT_USERNAME` → `customersbdolmabot`
- Existing scheduled trigger: `*/1 * * * *`

Secret bindings are intentionally not written into source control:
- `CUSTOMER_AI_INTERNAL_KEY`
- `TELEGRAM_ADMIN_IDS`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `TELEGRAM_CUSTOMER_BOT_TOKEN`
- `TELEGRAM_CUSTOMER_WEBHOOK_SECRET`
- `TELEGRAM_WEBHOOK_SECRET`

A release must preserve all existing secret bindings. Never print or copy their values into GitHub.

## Release prerequisites

1. Review and apply the two catalog D1 drafts to the production `dolma-orders` database only after backup and explicit approval.
2. Reconcile the product list against the owner's approved catalog; the seed draft excludes the obsolete duplicate `grape-5` / 55-piece row.
3. Run `node --check worker.js` and `node --test test/catalog.test.mjs`.
4. Confirm the React storefront's production build is still preview-gated for database catalog reads until this Worker is deployed and smoke-tested.
5. Deploy this candidate only after confirming the binding manifest and preserving every existing secret.
6. Smoke-test `GET /catalog`, valid and inactive product checkout, invalid product rejection, Telegram delivery, order persistence, and customer order lookup.
7. Only then remove the storefront preview-only catalog gate and deploy the storefront.

No production Worker code has been uploaded or deployed by creating these files.
