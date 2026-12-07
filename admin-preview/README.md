# Dolma Super Admin Preview v2

Independent React + TypeScript + Vite preview for the second administration-console iteration.

## Included UI
- Customer account list, search, status filtering, profile details, ban/unban confirmation.
- OTP delivery history with masked destinations and no raw OTP display.
- Simulated secure account-recovery request flow; no OTP is generated or sent.
- Device/session inventory with simulated single-session and all-session revocation.
- Store-originated customer support inbox with local-only mock replies.
- Daily registrations and active-user definitions (24 hours, 7 days, 30 days).
- Administrative audit-log view and proposed owner/support/analyst roles.
- Responsive Arabic RTL layout.

## Safety boundary
- All displayed people, accounts, messages, timestamps, counters, and session details are fictional demo fixtures.
- No D1 database, Worker API, authentication provider, email service, WhatsApp provider, production credentials, or storefront data is connected.
- Buttons only modify in-memory demo state in the browser. No message is sent and no real account or session can be changed.
- OTP values and session secrets are never displayed.
- This is a public preview URL unless Cloudflare Access is configured separately. Do not enter real customer information.

Build command: `npm run build`
Output directory: `dist`
Root directory: `admin-preview`
