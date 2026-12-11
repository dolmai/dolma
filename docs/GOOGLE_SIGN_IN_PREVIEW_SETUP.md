# Google sign-in — preview setup

This change adds Google Identity Services to the existing customer authentication flow. It does not create a second customer-auth system.

## Required public configuration

Use the same **Web application OAuth client ID** created for the Firebase project's Google provider:

- Cloudflare Pages preview build variable: `VITE_GOOGLE_CLIENT_ID`
- Preview Worker variable: `GOOGLE_CLIENT_ID`

Both values must be the exact same Web Client ID. The client ID is public configuration; do not put the OAuth client secret in the frontend, repository, or chat. This implementation verifies Google ID tokens directly in the Worker and does not require the client secret.

Configure the OAuth client's authorized JavaScript origins to include the exact preview origin:
`https://dolma-react-preview.pages.dev`

Add any deployment-specific preview origin only if it is actually used. Add `https://dolma.cc` only when production rollout is separately approved.

## Database prerequisite

Before deploying the updated preview Worker, apply `auth/migrations/0005_customer_google_signin.sql` to the isolated preview auth database only, after confirming the database identity and taking the appropriate backup. This migration is intentionally not applied by this PR.

## Account-linking rules

- A verified existing email account is reused and linked to the Google `sub` identity.
- An existing account whose email is not verified must complete the existing email OTP flow first.
- A new verified Google email creates a new customer account.
- A Google identity already linked to another account, or an account already linked to another Google identity, is not silently merged.
- Google ID token signature, issuer, audience, expiry, verified email, and server-issued one-time nonce are checked by the Worker.
- Existing email OTP login remains available.

## Rollout boundary

This PR is source-only. Do not deploy a Worker, set environment variables, or apply the migration until the preview review and explicit rollout approval are complete.
