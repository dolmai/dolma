# React + Vite — active preview workspace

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

## Working boundary
- All future frontend edits go to the dedicated Cloudflare Pages preview project `dolma-react-preview` through the `migration/react-cleanup-final` branch while this cutover PR is under review.
- Do not edit the production branch or production Pages project during normal development.
- Legacy storefront, account, inbox, PWA shell and static assets are removed from this preview branch. The production branch remains untouched until an explicitly planned cutover.
- Backend services under `auth/` and `workers/`, including D1 integrations and production endpoints, are retained and must not be deleted as legacy frontend files.
- The previous site's parity baseline is retained only as structured test data under `scripts/fixtures/`; it is not served to visitors.

## Preview deployment
The Cloudflare Pages preview project builds this branch from `react-app` using `npm run check:parity && npm run build` and publishes `dist` only. Production remains isolated.

- Storefront styles are organized into shell, catalog, checkout, and assistant modules. Tailwind CSS v4 is enabled through the Vite plugin with shared theme tokens in the global stylesheet.
