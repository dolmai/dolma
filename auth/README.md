# Customer authentication (isolated development environment)

This service is separate from the production orders Worker and orders D1 database.

## D1
Database: dolma-customer-auth-dev
ID: 87cd609c-e3bd-4469-9be7-10550b90e2e0

Tables:
- customers: verified customer accounts
- otp_challenges: one-time email verification challenges (10-minute expiry, 5 attempts)
- customer_sessions: revocable 30-day bearer sessions
- auth_rate_limits: per-IP and per-email request throttling

## Worker bindings / secrets
- D1 binding: DB -> dolma-customer-auth-dev
- RESEND_API_KEY: add as a Worker secret; never commit it
- AUTH_PEPPER: add as a long random Worker secret; never commit it
- MAIL_FROM: optional plain-text variable, e.g. "Dolma Support <support@dolma.cc>"
- ALLOWED_ORIGIN: optional exact Pages preview origin

## Routes
POST /api/auth/request-code { email, purpose: "signup"|"login", name? }
POST /api/auth/verify-code { email, code }
POST /api/auth/me (Authorization: Bearer ...)
POST /api/auth/logout (Authorization: Bearer ...)

The browser must treat the returned bearer token as sensitive. This is an isolated first implementation; before production, add Turnstile verification, stronger distributed rate limiting, monitoring, and an account recovery / email-change flow.
