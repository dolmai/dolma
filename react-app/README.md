# React + Vite migration workspace

This directory is an isolated development workspace. It is deliberately not wired to the production Pages entry point yet.

## Local development

```sh
cd react-app
npm install
npm run dev
npm run build
```

## Migration guardrails

- The production root `index.html` remains the live storefront entry point.
- `account/`, `auth/worker.js`, D1 migrations, `sw.js`, and the current manifest remain untouched in this phase.
- Do not change Cloudflare Pages build settings until the React implementation has parity coverage and a reviewed cutover plan.
- Migrate storefront behavior in small slices, with the legacy implementation retained until each slice is verified.

The current React screen is only a workspace smoke-test shell, not a replacement storefront.
