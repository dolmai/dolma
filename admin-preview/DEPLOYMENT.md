# Admin Pages production deployment

- Production branch: `admin/owner-control-center-live`
- Root directory: `admin-preview`
- Build command: `npm run typecheck && npm run build`
- Output directory: `dist`
- Production D1 bindings: `AUTH_DB` and `ORDERS_DB`
- Production secret: `ADMIN_PASSWORD` (Cloudflare Pages Secret; never store its value in Git)
- Preview deployments remain disabled to keep production data isolated.

- Production deployment trigger: verified after Cloudflare watch-path filter was broadened for the release branch.
