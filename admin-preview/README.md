# Admin Preview

This project is an isolated preview only. It is not the production admin domain and must not be connected to the production storefront database before an explicit production cutover.

## Cloudflare Pages

- Project: `dolma-admin-preview`
- Root directory: `admin-preview`
- Build command: `npm run typecheck && npm run build`
- Production deployments: disabled
- Preview branch: `admin/owner-control-center-live`
- Preview domain: `dolma-admin-preview.pages.dev`

## Preview D1 bindings

- `AUTH_DB`: `dolma-owner-auth-preview`
- `ORDERS_DB`: `dolma-orders-audit-test`
- `ORDERS_DB` is the shared preview catalog for both admin and storefront: categories, products, sort order, and ImageKit URLs are read from this same D1 database.

Do not bind `dolma-customer-auth-dev` or `dolma-orders` to this Pages project. Those are separate resources and are not the preview databases.

## Required Pages Preview secret

Set `ADMIN_PASSWORD` as a **Secret** under Pages project Settings → Variables and Secrets → Preview. Use a unique password of at least 14 characters. Do not put it in GitHub, source files, or chat. This is the initial owner credential. After first login, use the staff settings panel to rotate it; subsequent owner authentication uses the salted PBKDF2 hash in `admin_users`.

Do not set this variable in the Production environment.

## Preview customer authentication and orders

- Preview auth Worker: `dolma-customer-auth-preview`
- Preview auth D1: `dolma-owner-auth-preview`
- Preview order Worker: `dolma-orders-react-preview`
- Preview order D1: `dolma-orders-audit-test`
- Order Worker `AUTH_API` points to the preview auth Worker.
- OTP/email verification is intentionally unavailable until preview-only `AUTH_PEPPER` and `RESEND_API_KEY` secrets are configured on `dolma-customer-auth-preview`.

## Migrations

Apply migrations only to their named preview database:
- `0001_admin_core.sql`, `0002_admin_staff_roles.sql`: `dolma-owner-auth-preview`
- `0003_orders_customer_link.sql`: `dolma-orders-audit-test`
- `workers/dolma-orders-react-preview/migrations/0001_categories.sql`, `0002_products_image_url.sql`: `dolma-orders-audit-test`.

The auth worker migration `auth/migrations/0004_customer_access_controls.sql` is separate and must not be applied to `dolma-customer-auth-dev` without a reviewed migration plan.

## Security boundaries

- Customer and order production databases are not bound to this project.
- OTP codes, OTP hashes, and customer session tokens are never returned by the admin API.
- Customer order history uses the stable `customer_id` column, not phone-number matching.
- Staff roles are enforced by the API, not only hidden in the UI.
- Owner-only actions include customer ban/unban, customer session revocation, and staff management.
- Order staff may change order status; support staff are read-only.
- Production domain `admin.dolma.cc` is intentionally not configured here.
NaN

## R2 mailbox storage and deletion controls

- The mailbox preview lists the private preview bucket through its Pages R2 binding to calculate current object count and payload bytes. The scan is capped at 20 pages of 1,000 objects; when the cap is reached, the UI marks the reading as partial.
- The gauges compare the live bucket payload snapshot with the Standard R2 monthly free allowance of 10 GB-month. This is an operational estimate, not the billed GB-month average; metadata overhead and any future buckets outside the mailbox bucket are not included.
- Permanent delete actions exist for a single message and for a whole conversation. They require a confirmation dialog, delete linked objects from the R2 preview bucket first, then remove attachment/message/thread rows from preview D1, and record an owner audit event.
- The destructive controls and R2 monitor are visible only in Pages Preview. The API also explicitly rejects storage and delete actions on production hostnames.
- The R2 Worker binding `MAIL_ATTACHMENTS` remains preview-only. No production R2 binding, mail routing, or production D1 migration was made.

- A single attachment can also be permanently deleted from its message. The API removes its exact private R2 object and then deletes only that attachment row from D1; the email body and other attachments remain.

## Mailbox attachment visibility

- The thread list shows a paperclip and the attachment count only when a conversation contains one or more attachments.
- The count is calculated from attachment rows linked to messages in that conversation.
