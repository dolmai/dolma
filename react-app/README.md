# React + Vite — active frontend

> قبل أي تغيير في المتجر أو الإدارة، راجع المرجع الإلزامي `../PROJECT_STABILITY.md`. بوابة `npm run check:parity` تشمل الآن اختبار عقد الكتالوج والتصميم بين المتجر والإدارة، وليس فقط تكافؤ ترحيل الواجهة.


This directory is the only frontend application to modify for the Dolma project.

## Routes
- `/` — storefront, catalog, cart, checkout, customer assistant and order lookup.
- `/account/` — customer sign-in, email OTP, profile, saved addresses, favorites, preferences and account security.
- `/admin-inbox/` — Telegram Mini App conversation inbox, reply, photo attachment and conversation status.

## Development and validation
```sh
cd react-app
npm install
npm run check:parity
npm run typecheck
npm run build
npm run preview
```

## Tailwind CSS v4
- Storefront, customer account and admin inbox component styles use Tailwind CSS v4 utilities.
- Components call `tw(...)` from `src/tailwind.ts`. It preserves semantic DOM hooks while resolving them to generated Tailwind utility classes, including responsive and interaction variants.
- `src/styles.css` is limited to Tailwind, shared theme tokens, global base rules, and required keyframes.
- The former split CSS files for shell, catalog, checkout, assistant, account, inbox and refinements have been removed. Do not reintroduce component CSS files or style sheets; add new presentation through Tailwind classes.

## Working boundary
- While PR #58 is under review, frontend work goes to the dedicated Cloudflare Pages preview project `dolma-react-preview` through the `migration/tailwind-complete` branch.
- Do not edit the production Pages project or merge the production branch as part of ordinary preview work.
- Backend services under `auth/` and `workers/`, D1 schemas/migrations, secrets and production integrations are separate from frontend migration and must be retained.
- The previous site's parity baseline is retained only as structured test data under `scripts/fixtures/`; it is not served to visitors.

## Preview deployment
The Cloudflare Pages preview project builds this branch from `react-app` using `npm run check:parity && npm run build` and publishes `dist` only. Production remains isolated while this change is reviewed.
