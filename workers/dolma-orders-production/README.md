# Production Orders Worker — release candidate

This source snapshot was retrieved read-only from the deployed `dolma-orders` Worker, then updated on this branch only.

## Included changes
- Resolve an optional customer session through `AUTH_DB`; never trust a client-supplied customer ID.
- Persist the verified `customer_id` during authenticated checkout. Guest checkout remains unlinked.
- Preserve the existing guest-order claim and account order-history endpoints.
- Add reorder draft, confirm, and cancel endpoints.
- Reorder drafts are separate from the constrained `orders` table, use current active catalog prices, and expire after 15 minutes.
- Confirmation is idempotent and distinguishes uncertain Telegram delivery to avoid duplicate admin notifications.

## Database
- The existing production `orders.customer_id` column is used; it was verified to exist.
- `migrations/0001_order_reorder_drafts.sql` adds the new draft table.
- This migration is a source artifact only. It has **not** been applied to production.

## Safety
- No production Worker deployment was performed.
- No production D1 migration or data write was performed.
- Preserve existing Cloudflare bindings and secrets when a future release is explicitly approved.
- Test on the isolated preview Worker and preview D1 first.

The isolated Pages preview branch is enabled for `feature/production-account-orders-safe`; this does not change the production branch or production deployment settings.
