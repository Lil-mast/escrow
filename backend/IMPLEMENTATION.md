# Implementation

This document describes what was built, the file map, and key design decisions.

## What was built

### Backend (Express + TypeScript + Neon Postgres)

- **App factory** (`src/app.ts`) - middleware composition, route mounting, static SPA serving, health check
- **Configuration** (`src/config.ts`) - Zod-validated, frozen, typed env config
- **Database** (`src/db/pool.ts`) - pg Pool with transactions, Neon Postgres
- **Migrations** (`src/db/migrations/`) - `001_init.sql`, `002_neon_auth.sql`
- **Seeds** (`src/db/seed.ts`, `src/db/seed-auth.ts`) - domain seed + Neon Auth identities
- **JWT verification** (`src/lib/neon-auth.ts`) - EdDSA-only via JWKS, bearer extraction
- **Auth routes** (`src/modules/auth/auth.routes.ts`) - local `/me` plus Neon Auth proxy
- **Identity service** (`src/modules/auth/identity.service.ts`) - links Neon identities to local users
- **Auth proxy** (`src/middleware/auth-proxy.ts`) - reverse proxy to Neon Auth
- **Auth middleware** (`src/middleware/auth.ts`) - bearer auth, escrow access, role checks
- **Escrows** (`src/modules/escrows/`) - routes and service for vault lifecycle
- **Account** (`src/modules/account/`) - profile, payout methods, security activity
- **Overview** (`src/modules/overview/`) - portfolio totals and activity
- **Activity** (`src/modules/activity/`) - activity ledger
- **Alerts** (`src/modules/alerts/`) - notifications
- **HTTP helpers** (`src/lib/http.ts`) - ApiError, response helpers, pagination
- **Serializers** (`src/lib/serializers.ts`) - DB row to DTO mapping

### Frontend (React + Vite + Tailwind)

- **App shell** (`src/App.tsx`) - screen routing, session reveal
- **Auth context** (`src/context/TrustVaultContext.tsx`) - API-backed state and actions
- **Auth client** (`src/lib/auth.ts`) - Neon Auth endpoint wrapper with JWT caching
- **API client** (`src/lib/api.ts`) - typed client with bearer JWT and auto-retry
- **Mappers** (`src/lib/mappers.ts`) - API DTO to UI domain mapping
- **Screens** (`src/screens/`) - landing, sign-in, reset-password, escrows, overview, escrow-details, fund-deposit, activity, account
- **Components** (`src/components/`) - app bar, sidebar, modal, toast, masthead reveal
- **Types** (`src/types.ts`) - UI domain types
- **Format utils** (`src/utils/format.ts`) - currency and formatting helpers

## Key design decisions

### Authentication: Neon Managed Better Auth

- Email + password, OTP verification required before sign in
- API verifies EdDSA JWTs via JWKS; symmetric algorithms rejected
- First-party session cookie via Express auth proxy (`/api/auth/*`)
- Local users linked to Neon identities by `auth_user_id` or email

### Deployment: single Node service

- Express serves the built Vite SPA and the API on one origin
- Simplest cookies, CORS, and environment handling
- Works on Render, Railway, Fly, a VM, or Docker

### Database: pg Pool (not serverless driver)

- Long-running Node process benefits from connection reuse
- Only depends on connection string; driver can be swapped later

### Authorization: membership-based

- `requireEscrowAccess` returns 404 for non-members (avoids leaking escrow existence)
- `requireEscrowRole` enforces buyer/creator-specific actions
- Release funds requires buyer role

### File map

```
backend/src/app.ts              # Express app factory
backend/src/config.ts           # Typed env config
backend/src/lib/neon-auth.ts    # EdDSA JWT verification
backend/src/middleware/auth.ts  # Bearer auth, escrow access
backend/src/middleware/auth-proxy.ts  # Neon Auth reverse proxy
backend/src/modules/auth/auth.routes.ts   # Local /me + auth proxy
backend/src/modules/auth/identity.service.ts  # Neon-to-local user linking
backend/src/modules/escrows/escrows.routes.ts # Escrow endpoints
backend/src/modules/escrows/escrows.service.ts # Escrow domain logic
backend/src/modules/account/account.service.ts # Profile, payouts, security
backend/src/modules/overview/overview.service.ts # Portfolio overview
backend/src/modules/activity/activity.service.ts # Activity ledger
backend/src/modules/alerts/alerts.service.ts # Notifications
backend/src/db/pool.ts  # pg Pool and transactions
backend/src/db/seed.ts  # Domain seed
backend/src/db/seed-auth.ts  # Neon Auth demo identities

src/App.tsx  # Shell and screen routing
src/context/TrustVaultContext.tsx  # API-backed client state
src/lib/auth.ts  # Neon Auth client wrapper
src/lib/api.ts  # API client with DTOs
src/lib/mappers.ts  # API DTO to UI mapping
src/types.ts  # UI domain types
```

## What was removed

- Custom auth service (password hashing, session helpers)
- Local `sessions` table (Neon Auth owns sessions)
- `password_hash` column from `users` (Neon Auth owns passwords)
- `localStorage` as source of truth for auth (replaced by API)

## What remains simulated

- Real money movement and custody
- KYC/AML checks
- Custom SMTP (shared mailer sends verification codes)
- File uploads for deliverables
