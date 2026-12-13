# Escrow Backend

Express API for the Escrow front end, backed by Neon Lakebase Postgres.

This service replaces the browser-only data layer with real authentication, authorization, persistence, and audit history. It is intentionally scoped to the escrow domain already modeled in `src/types.ts`.

Authentication is handled by Neon Managed Better Auth (email + password). The API verifies EdDSA JWTs issued by Neon Auth and links Better Auth identities to local user rows.

> **Status:** MVP. Money movement, KYC, and real settlement rails are simulated. Do not use this service to custody real funds. See [Security](#security).

## What it provides

- **Neon Managed Better Auth** (email + password) with OTP email verification required before sign in
- **EdDSA JWT verification** via JWKS, issued by `GET /api/auth/token`
- **Authorization** scoped to escrow membership (`buyer` or `creator`)
- **Middleware pipeline** for request IDs, structured logging, security headers, CORS, JSON limits, origin checks, rate limiting, validation, auth, and centralized errors
- **Auth proxy** at `/api/auth/*` so the Neon Auth session cookie stays first-party
- **Escrow lifecycle** endpoints: create/fund, verify delivery, release funds, open a dispute, and export an audit trail
- **Account** endpoints for profile and payout methods
- **Activity, notifications, and overview** endpoints matching the front-end screens
- **SQL migrations and seed data** for Neon Postgres
- **Graceful shutdown** and health checks

## Stack

| Concern | Choice |
| --- | --- |
| Runtime | Node.js 20+ |
| HTTP | Express 5 |
| Language | TypeScript (ESM) |
| Database | Neon Postgres via `pg` |
| Authentication | Neon Managed Better Auth (email + password) |
| Token verification | jose (EdDSA via JWKS) |
| Validation | Zod |
| Security | Helmet, CORS allowlist, rate limiting, trusted-origin checks |
| Logging | Pino + pino-http |
| Testing | Vitest + Supertest |
| Package manager | pnpm 12 workspace |

```mermaid
flowchart LR
  SPA["React SPA<br/>Vite :3000"] -->|"HTTPS + first-party cookie"| API["Express API<br/>Node :4000"]
  API --> AUTH["Auth proxy /api/auth/*<br/>Neon Auth reverse proxy"]
  API --> ROUTES["REST routes<br/>escrows, account, activity, alerts"]
  ROUTES --> SERVICES["Service layer<br/>transactions and domain rules"]
  SERVICES --> DB[("Neon Lakebase Postgres")]
  AUTH -->|"session cookie"| NAUTH[("Neon Auth<br/>Better Auth")]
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
│   │   ├── seed-auth.ts       # Neon Auth demo identities
│   │   └── migrations/
│   │       ├── 001_init.sql
│   │       └── 002_neon_auth.sql
│   ├── lib/
│   │   ├── http.ts            # ApiError, async handler, response helpers
│   │   ├── neon-auth.ts       # EdDSA JWT verification, bearer extraction
│   │   └── serializers.ts     # DB row to DTO mappers
│   ├── middleware/
│   │   ├── auth.ts            # Bearer auth, escrow access, role checks
│   │   ├── auth-proxy.ts      # Neon Auth reverse proxy
│   │   ├── error-handler.ts   # Error translation + logging
│   │   ├── request-id.ts
│   │   ├── rate-limit.ts
│   │   ├── trusted-origin.ts
│   │   └── validate.ts
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts   # Local /me plus Neon Auth proxy
│   │   │   └── identity.service.ts  # Links Neon identities to local users
│   │   ├── account/
│   │   ├── escrows/
│   │   ├── activity/
│   │   ├── alerts/
│   │   └── overview/
│   ├── types/
│   │   └── express.d.ts       # Request augmentation
│   └── tests/
├── .env.example
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

## Prerequisites

- Node.js 20 or newer
- pnpm 12 or newer
- A Neon project with Managed Better Auth enabled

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

Enable Managed Better Auth on the branch and configure email + password.

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
```

Set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, and `CORS_ORIGIN` in `backend/.env`.

### 3. Install dependencies

From the repository root:

```bash
pnpm install
```

### 4. Run migrations and seed

```bash
pnpm backend:db:migrate
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

The seed is idempotent. Demo login:

```
email:    julian@vance-creative.com
password: EscrowDemo!2026
```

Change or remove this account before any public deployment.

### 5. Start the API

```bash
pnpm backend:dev
```

The API listens on `http://localhost:4000` by default.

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
| `pnpm backend:db:seed:auth` | Create Neon Auth demo identities |

Or run inside `backend/` with `pnpm dev`, `pnpm build`, and so on.

## Environment

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `4000` | HTTP port |
| `DATABASE_URL` | Yes | - | Pooled Neon connection string |
| `DATABASE_URL_UNPOOLED` | No | `DATABASE_URL` | Direct string for migrations |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Comma-separated allowed origins |
| `NEON_AUTH_BASE_URL` | Yes | - | Neon Auth base URL ending with `/<db>/auth` |
| `NEON_AUTH_JWKS_URL` | No | `<base>/.well-known/jwks.json` | JWKS endpoint |
| `NEON_AUTH_ISSUER` | No | origin of base URL | JWT issuer |
| `NEON_AUTH_AUDIENCE` | No | origin of base URL | JWT audience |
| `AUTH_PROXY_TIMEOUT_MS` | No | `15000` | Neon Auth proxy timeout (ms) |
| `SERVE_STATIC` | No | `true` in production | Serve built SPA from Express |
| `STATIC_DIR` | No | `../dist` | Directory containing the built SPA |
| `TRUST_PROXY` | No | `false` | Trust `X-Forwarded-*` headers |
| `LOG_LEVEL` | No | `info` | Pino log level |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Rate-limit window (15 minutes) |
| `RATE_LIMIT_MAX` | No | `300` | Requests per window per IP |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Auth attempts per window per IP |

`.env` files are ignored by git. Never commit a real `DATABASE_URL`.

## API overview

All routes are under `/api`. API requests use `Authorization: Bearer <JWT>`. The JWT is obtained from `GET /api/auth/token`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness + database check |
| `POST` | `/api/auth/sign-up/email` | Create account |
| `POST` | `/api/auth/sign-in/email` | Sign in |
| `POST` | `/api/auth/sign-out` | Sign out |
| `GET` | `/api/auth/get-session` | Get current session |
| `GET` | `/api/auth/token` | Get EdDSA JWT |
| `POST` | `/api/auth/email-otp/send-verification-otp` | Send verification code |
| `POST` | `/api/auth/email-otp/verify-email` | Verify email |
| `POST` | `/api/auth/request-password-reset` | Request reset link |
| `POST` | `/api/auth/reset-password` | Reset password |
| `GET` | `/api/auth/me` | Current local user profile |
| `GET` | `/api/overview` | Portfolio totals, chart, recent activity |
| `GET` | `/api/escrows` | List/filter escrows |
| `POST` | `/api/escrows` | Create and fund a vault |
| `GET` | `/api/escrows/:id` | Vault detail |
| `POST` | `/api/escrows/:id/verify-delivery` | Record delivery verification |
| `POST` | `/api/escrows/:id/release` | Release funds |
| `POST` | `/api/escrows/:id/dispute` | Open a dispute |
| `GET` | `/api/escrows/:id/audit` | Download audit JSON |
| `GET` | `/api/escrows/export.csv` | Download escrow CSV |
| `GET` | `/api/account` | Profile, stats, payout methods |
| `PATCH` | `/api/account` | Update profile |
| `GET` | `/api/account/payout-methods` | List payout methods |
| `POST` | `/api/account/payout-methods` | Add payout method |
| `DELETE` | `/api/account/payout-methods/:id` | Remove payout method |
| `GET` | `/api/account/security-activity` | Session history |
| `GET` | `/api/alerts` | Notifications |
| `POST` | `/api/alerts/read-all` | Mark all read |
| `POST` | `/api/alerts/:id/read` | Mark one read |

Full request/response shapes are in [API.md](../API.md).

## Security

Implemented:

- Neon Auth owns passwords, sessions, and verification tokens
- EdDSA JWT verification via JWKS with issuer, audience, and algorithm constraints
- `emailVerified: true` required for all API access
- First-party session cookie via Express auth proxy
- CORS with credentials and explicit origin allowlist
- Rate limiting on all routes, stricter on auth endpoints
- Trusted-origin checks on state-changing requests
- Helmet security headers
- Zod validation at the edge
- Parameterized SQL only
- Membership-based authorization for every escrow action
- Generic auth errors to avoid account enumeration

Not implemented yet:

- Custom SMTP (verification codes via shared mailer; custom SMTP is the production path)
- MFA/passkeys
- KYC/AML checks
- Real payment custody or settlement rails
- Idempotency keys on money-moving endpoints
- Distributed rate limiting (memory store is per process)
- Email change and account deletion flows

## License

MIT. See the repository root [LICENSE](../LICENSE).
