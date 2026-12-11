# Escrow Backend

Express API for the Escrow front end, backed by Neon Lakebase Postgres.

This service replaces the browser-only data layer with real authentication, authorization, persistence, and audit history. It is intentionally scoped to the escrow domain already modeled in `src/types.ts`.

> **Status:** MVP. Money movement, KYC, and real settlement rails are still simulated. Do not use this service to custody real funds. See [Security](#security).

## What it provides

- **Email/password authentication** with scrypt hashing and opaque, database-backed session cookies.
- **Authorization** scoped to escrow membership (`buyer` or `creator`).
- **Middleware pipeline** for request IDs, structured logging, security headers, CORS, JSON limits, origin checks, rate limiting, validation, auth, and centralized errors.
- **Escrow lifecycle** endpoints: create/fund, verify delivery, release funds, open a dispute, and export an audit trail.
- **Account** endpoints for profile and payout methods.
- **Activity, notifications, and overview** endpoints matching the front-end screens.
- **SQL migrations and seed data** for Neon Postgres.
- **Graceful shutdown** and health checks.

## Stack

| Concern | Choice |
| --- | --- |
| Runtime | Node.js 20+ |
| HTTP | Express 5 |
| Language | TypeScript (ESM) |
| Database | Neon Postgres via `pg` |
| Validation | Zod |
| Auth | scrypt + opaque session tokens |
| Security | Helmet, CORS allowlist, rate limiting, trusted-origin checks |
| Logging | Pino + pino-http |
| Testing | Vitest + Supertest |
| Package manager | pnpm 12 workspace |

```mermaid
flowchart LR
  SPA["React SPA<br/>Vite :3000"] -->|"HTTPS + session cookie"| API["Express API<br/>Node :4000"]
  API --> ROUTES["routes and services"]
  ROUTES --> DB[("Neon Postgres")]
```

## Directory layout

```text
backend/
├── src/
│   ├── app.ts                 # Express app factory (middleware + routes)
│   ├── index.ts               # Server bootstrap + graceful shutdown
│   ├── config.ts              # Typed environment configuration
│   ├── db/
│   │   ├── pool.ts            # pg Pool
│   │   ├── migrate.ts         # Migration runner
│   │   ├── seed.ts            # Idempotent demo seed
│   │   └── migrations/
│   │       └── 001_init.sql
│   ├── lib/
│   │   ├── http.ts            # ApiError, async handler, response helpers
│   │   ├── password.ts        # scrypt hash/verify
│   │   └── session.ts         # Token creation/hash and cookie helpers
│   ├── middleware/
│   │   ├── auth.ts            # requireAuth, optionalAuth, escrow access
│   │   ├── error-handler.ts   # Error translation + logging
│   │   ├── request-id.ts
│   │   ├── trusted-origin.ts
│   │   └── validate.ts
│   ├── modules/
│   │   ├── auth/
│   │   ├── account/
│   │   ├── escrows/
│   │   ├── activity/
│   │   ├── alerts/
│   │   └── overview/
│   └── types/
│       └── express.d.ts       # Request augmentation
├── tests/
├── .env.example
├── package.json
├── tsconfig.json
├── README.md
├── ARCHITECTURE.md
├── API.md
└── DATABASE.md
```

## Prerequisites

- Node.js 20 or newer
- pnpm 12 or newer
- A Neon project and its pooled connection string

## Setup

### 1. Create or reuse a Neon project

With the Neon CLI authenticated:

```bash
cd /path/to/escrow
neon projects create --name escrow --org-id <org-id> --region-id aws-us-east-1
neon link --project-id <project-id>
neon env pull --file backend/.env
```

Or create the project in the [Neon console](https://console.neon.tech) and copy the **pooled** connection string manually.

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
```

Set `DATABASE_URL` to the pooled string and `DATABASE_URL_UNPOOLED` to the direct string. Migrations use the direct string when available.

### 3. Install dependencies

From the repository root:

```bash
pnpm install
```

The backend is a pnpm workspace package, so its dependencies are resolved by the root lockfile.

### 4. Run migrations and seed

```bash
pnpm backend:db:migrate
pnpm backend:db:seed
```

The seed is idempotent. Demo login:

```text
email:    julian@vance-creative.com
password: EscrowDemo!2026
```

Change or remove this account before any public deployment.

### 5. Start the API

```bash
pnpm backend:dev
```

The API listens on `http://localhost:4000` by default. The front end runs separately on `http://localhost:3000`.

## Scripts

From the repository root:

| Script | Description |
| --- | --- |
| `pnpm backend:dev` | Start the API with file watching |
| `pnpm backend:build` | Compile TypeScript to `backend/dist` |
| `pnpm backend:start` | Run the compiled server |
| `pnpm backend:lint` | Type-check the backend |
| `pnpm backend:test` | Run backend tests |
| `pnpm backend:db:migrate` | Apply pending SQL migrations |
| `pnpm backend:db:seed` | Insert demo data if missing |

Or run inside `backend/` with `pnpm dev`, `pnpm build`, and so on.

## Environment

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `4000` | HTTP port |
| `DATABASE_URL` | Yes | - | Pooled Neon connection string |
| `DATABASE_URL_UNPOOLED` | No | `DATABASE_URL` | Direct string for migrations |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Comma-separated allowed origins |
| `SESSION_TTL_DAYS` | No | `7` | Session lifetime |
| `COOKIE_NAME` | No | `escrow_session` | Session cookie name |
| `COOKIE_SECURE` | No | `true` in production | Require HTTPS for the cookie |
| `PASSWORD_PEPPER` | No | empty | Extra server-side secret mixed into passwords |
| `TRUST_PROXY` | No | `false` | Trust `X-Forwarded-*` headers |
| `LOG_LEVEL` | No | `info` | Pino log level |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Rate-limit window (15 minutes) |
| `RATE_LIMIT_MAX` | No | `300` | Requests per window per IP |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Auth attempts per window per IP |

`.env` files are ignored by git. Never commit a real `DATABASE_URL` or pepper.

## API overview

All routes are under `/api`. Authentication uses the `escrow_session` httpOnly cookie.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness + database check |
| `POST` | `/api/auth/register` | Create account and session |
| `POST` | `/api/auth/login` | Sign in |
| `POST` | `/api/auth/logout` | Revoke session |
| `GET` | `/api/auth/me` | Current user |
| `GET` | `/api/overview` | Portfolio totals, chart, recent activity |
| `GET` | `/api/escrows` | List/filter escrows |
| `POST` | `/api/escrows` | Create and fund a vault |
| `GET` | `/api/escrows/:id` | Vault detail |
| `POST` | `/api/escrows/:id/verify-delivery` | Record delivery verification |
| `POST` | `/api/escrows/:id/release` | Release funds |
| `POST` | `/api/escrows/:id/dispute` | Open a dispute |
| `GET` | `/api/escrows/:id/audit` | Download audit JSON |
| `GET` | `/api/escrows/export.csv` | Download escrow CSV |
| `GET` | `/api/activity` | Activity ledger |
| `GET` | `/api/activity/export.csv` | Download activity CSV |
| `GET` | `/api/account` | Profile, stats, payout methods |
| `PATCH` | `/api/account` | Update profile |
| `GET` | `/api/account/payout-methods` | List payout methods |
| `POST` | `/api/account/payout-methods` | Add payout method |
| `DELETE` | `/api/account/payout-methods/:id` | Remove payout method |
| `GET` | `/api/alerts` | Notifications |
| `POST` | `/api/alerts/read-all` | Mark all read |
| `POST` | `/api/alerts/:id/read` | Mark one read |

Full request/response shapes are in [API.md](./API.md).

## Security

Implemented:

- Passwords hashed with scrypt (unique salt per password, constant-time comparison).
- Session tokens are random, hashed at rest, and revocable.
- Session cookie is `httpOnly`, `SameSite=Lax`, and `Secure` in production.
- Trusted-origin checks on state-changing requests.
- Rate limiting on all API routes and stricter limits on auth.
- Helmet security headers.
- Zod validation at the edge.
- Parameterized SQL only.
- Membership-based authorization for every escrow action.
- Generic auth errors to avoid account enumeration.
- Centralized error handling that hides internals in production.

Not implemented yet:

- Email delivery for password reset or verification.
- MFA/passkeys.
- KYC/AML checks.
- Real payment custody or bank/stablecoin settlement.
- Idempotency keys on money-moving endpoints.
- Distributed rate limiting (memory store is per process).
- Email change and account deletion flows.
- Refresh-token rotation (sessions are absolute-lifetime cookies).

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) - layers, request lifecycle, auth, middleware, and deployment.
- [API.md](./API.md) - endpoint contracts and error model.
- [DATABASE.md](./DATABASE.md) - schema, indexes, state machines, migrations, and Neon notes.
- [IMPLEMENTATION.md](./IMPLEMENTATION.md) - what was built, file map, and design decisions.
- [VERIFICATION.md](./VERIFICATION.md) - commands run, test results, and smoke-test evidence.

## License

MIT. See the repository root [LICENSE](../LICENSE).
