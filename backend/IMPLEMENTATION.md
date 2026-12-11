# Backend Implementation Record

Status: **working MVP, verified end to end**. The Express API is implemented, migrated, seeded, type-checked, built, unit-tested, and smoke-tested against Neon Postgres.

This document records what was built and the decisions behind it. For usage see [README.md](./README.md); for design detail see [ARCHITECTURE.md](./ARCHITECTURE.md), [API.md](./API.md), and [DATABASE.md](./DATABASE.md).

## 1. What changed

The project moved from a front-end-only React app (localStorage data) to a full-stack app:

- Added a pnpm workspace package at `backend/` named `@escrow/backend`.
- Added root convenience scripts: `backend:dev`, `backend:build`, `backend:start`, `backend:lint`, `backend:test`, `backend:db:migrate`, `backend:db:seed`.
- Added a Neon Postgres project (`escrow`, PG 18, `aws-us-east-1`).
- Added SQL migrations and an idempotent demo seed.
- Added session-cookie authentication, membership-based authorization, validation, rate limiting, structured logging, and centralized errors.
- Kept the existing React front end untouched; it can be migrated to the API next.

## 2. Stack

| Concern | Choice |
| --- | --- |
| Runtime | Node.js 20+ (verified on Node 26) |
| HTTP | Express 5 |
| Language | TypeScript, ESM (`NodeNext`) |
| Database | Neon Lakebase Postgres via `pg` |
| Validation | Zod 4 |
| Auth | scrypt password hashing + opaque DB-backed session tokens |
| Security | Helmet, CORS allowlist, trusted-origin checks, rate limiting |
| Logging | Pino + pino-http |
| Tests | Vitest + Supertest |
| Package manager | pnpm 12 workspace |

### System map

```mermaid
flowchart LR
  SPA["React SPA<br/>Vite :3000"] -->|"fetch + session cookie"| API["Express API<br/>@escrow/backend :4000"]
  API --> MW["middleware<br/>auth, validation, rate limits"]
  API --> MOD["modules<br/>auth, escrows, activity, account"]
  MOD --> LIB["lib<br/>password, session, CSV, serializers"]
  MOD --> DB[("Neon Postgres")]
```

## 3. Files added

### Backend service

```text
backend/src/
├── app.ts                     # Express app factory, middleware, route mounting
├── index.ts                   # HTTP server + graceful shutdown
├── config.ts                  # Zod-validated environment configuration
├── db/
│   ├── pool.ts                # pg Pool, bigint parser, transaction helper
│   ├── migrate.ts             # advisory-locked forward-only migration runner
│   ├── seed.ts                # idempotent demo data
│   └── migrations/001_init.sql
├── lib/
│   ├── auth-types.ts          # AuthContext, EscrowAccess, membership types
│   ├── csv.ts                 # RFC 4180 CSV writer + cent formatting
│   ├── http.ts                # ApiError, pagination, response helpers
│   ├── logger.ts              # Pino logger
│   ├── password.ts            # scrypt hash/verify
│   ├── serializers.ts         # row → API shape mapping, money helpers
│   └── session.ts             # token generation/hash, cookie helpers
├── middleware/
│   ├── auth.ts                # optionalAuth, requireAuth, escrow access/role guards
│   ├── error-handler.ts       # notFound + uniform error translation
│   ├── rate-limit.ts          # general + stricter auth limiters
│   ├── request-id.ts          # correlation IDs
│   ├── trusted-origin.ts      # CSRF defense for unsafe methods
│   └── validate.ts            # Zod body/query/params middleware
├── modules/
│   ├── auth/                  # register, login, logout, me
│   ├── overview/              # portfolio totals, monthly chart, recent activity
│   ├── escrows/               # list, create, detail, verify, release, dispute, audit, CSV
│   ├── activity/              # activity ledger + CSV export
│   ├── account/               # profile, stats, payout methods, security activity
│   └── alerts/                # list, mark one read, mark all read
└── types/express.d.ts         # Express request augmentation
```

### Tests and tooling

- `backend/tests/lib.test.ts`: password, session, CSV, pagination.
- `backend/tests/api.test.ts`: 401/404 shapes, request IDs, CORS, trusted origin.
- `backend/tests/setup-env.ts`: test environment defaults.
- `backend/vitest.config.ts`: test config.
- `backend/package.json`, `backend/tsconfig.json`, `backend/.env.example`.
- `pnpm-workspace.yaml` now includes `backend`.
- Root `package.json` now exposes the `backend:*` scripts.

## 4. Authentication and authorization

### Authentication

- Passwords are hashed with Node `crypto.scrypt` (`N=16384`, `r=8`, `p=1`, 64-byte key, 16-byte salt).
- Optional `PASSWORD_PEPPER` is HMAC-SHA256'd into the password before derivation.
- Stored format: `scrypt$N$r$p$salt$hash` using base64url segments.
- Verification uses `timingSafeEqual`.
- Sessions use 32 random bytes, base64url-encoded.
- Only `SHA-256(token)` is stored in `sessions.token_hash`.
- The raw token lives in the `escrow_session` cookie: `httpOnly`, `SameSite=Lax`, `Secure` in production, absolute TTL from `SESSION_TTL_DAYS`.
- Login errors are identical for unknown email and wrong password (`INVALID_CREDENTIALS`).

### Authorization

Authorization is membership-based through `escrow_members`:

- `buyer` and `creator` are the only roles.
- Every escrow route resolves membership first; non-members receive `404 NOT_FOUND` so existence is not leaked.
- `requireEscrowRole('buyer')` protects fund release.
- Account, payout, alert, and activity routes are scoped to `req.auth.user.id`.

State transitions are serialized with `SELECT ... FOR UPDATE` inside a transaction:

- `locked -> completed` on release (buyer + `{ "confirmation": "RELEASE" }`).
- `locked -> disputed` on dispute.
- Delivery verification only while `locked`.

## 5. Database

- Schema lives in `backend/src/db/migrations/001_init.sql`.
- Tables: `users`, `sessions`, `escrows`, `escrow_members`, `milestones`, `escrow_events`, `payout_methods`, `activity_log`, `alerts`, `schema_migrations`.
- Money is stored as integer cents in `bigint`, fees as basis points in `integer`. No floating point.
- `users.email` is unique on `lower(email)`.
- Indexes cover the list/authorization paths and session cleanup.
- `updated_at` is maintained by triggers.
- Migrations are forward-only, run one file per transaction, and are guarded by `pg_advisory_lock`.
- The migration runner uses `DATABASE_URL_UNPOOLED`; application traffic uses pooled `DATABASE_URL`.

## 6. API surface

All routes sit under `/api`. Full contracts are in [API.md](./API.md).

| Area | Routes |
| --- | --- |
| Health | `GET /health` |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Overview | `GET /overview` |
| Escrows | `GET /escrows`, `POST /escrows`, `GET /escrows/:id`, `POST /escrows/:id/verify-delivery`, `POST /escrows/:id/release`, `POST /escrows/:id/dispute`, `GET /escrows/:id/audit`, `GET /escrows/export.csv` |
| Activity | `GET /activity`, `GET /activity/export.csv` |
| Account | `GET/PATCH /account`, `GET/POST /account/payout-methods`, `DELETE /account/payout-methods/:id`, `GET /account/security-activity` |
| Alerts | `GET /alerts`, `POST /alerts/:id/read`, `POST /alerts/read-all` |

Every response uses `{ "data": ... }`; collections add `pagination`; errors use `{ "error": { code, message, details }, "requestId": "..." }`.

## 7. Middleware pipeline

1. `requestId`: assigns/echoes `X-Request-Id`.
2. `pino-http`: structured access logs (health check excluded).
3. `helmet`: security headers.
4. `cors`: credentialed allowlist from `CORS_ORIGIN`.
5. `express.json` / `urlencoded`: 100 kb body cap.
6. `cookie-parser`: reads the session cookie.
7. `trustedOrigin`: rejects unsafe methods from unapproved browser origins.
8. `generalLimiter`: per-IP cap.
9. `optionalAuth`: loads the session user when present.
10. Routers: `validate`, `requireAuth`, escrow access/role guards.
11. `notFound` + `errorHandler`: uniform error shape, Postgres code mapping, internals hidden in production.

## 8. Configuration

`backend/.env` is generated locally and ignored by git. Required variables and defaults are documented in [README.md](./README.md#environment) and `backend/.env.example`.

Key points:

- `DATABASE_URL` (pooled) is required.
- `DATABASE_URL_UNPOOLED` is used for migrations when present.
- `CORS_ORIGIN` is a comma-separated allowlist.
- `COOKIE_SECURE` defaults to `true` in production.
- `TRUST_PROXY` must only be enabled behind a trusted reverse proxy.

No Google/Gemini API key is used by the backend.

## 9. Deliberate scope limits

Still simulated or missing, by design:

- No real money custody or settlement rails.
- No KYC/AML, sanctions screening, or dispute arbitration tooling.
- No email delivery (verification, password reset).
- No MFA/passkeys.
- No idempotency keys on money-moving endpoints.
- Rate limiting is per process (memory store), not distributed.
- No front-end wiring yet; `TrustVaultContext` still uses localStorage.

The migration path for the React app is documented in [ARCHITECTURE.md](./ARCHITECTURE.md#14-frontend-integration).
