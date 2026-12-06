# React + Vite migration workspace

This is the isolated React application for the Dolma storefront and customer-facing/support surfaces.

## Routes
- `/` — storefront, catalog, cart, checkout, customer assistant and order lookup.
- `/account/` — customer sign-in, email OTP, profile, saved addresses, favorites, preferences and account security.
- `/admin-inbox/` — Telegram Mini App conversation inbox, reply, photo attachment and conversation status.

## Local development
```sh
cd react-app
npm install
npm run dev
npm run typecheck
npm run build
npm run preview
```

## Cutover safeguards
- This build is not connected to production Cloudflare Pages yet.
- Existing order, customer-auth, and AI Worker APIs remain external and unchanged.
- D1 schema and migrations remain unchanged.
- The legacy root pages remain available as a rollback reference until route parity and browser testing are complete.
- Do not change production Pages settings or merge this branch until the preview has passed desktop, tablet and mobile checks.
