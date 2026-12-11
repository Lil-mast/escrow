# Backend Architecture

This document explains how the Express API is organized, how a request moves through it, and the decisions behind authentication, authorization, persistence, and operations.

- [1. Goals](#1-goals)
- [2. System context](#2-system-context)
- [3. Layers](#3-layers)
- [4. Request lifecycle](#4-request-lifecycle)
- [5. Configuration](#5-configuration)
- [6. Database access](#6-database-access)
- [7. Authentication](#7-authentication)
- [8. Authorization](#8-authorization)
- [9. Middleware pipeline](#9-middleware-pipeline)
- [10. Error model](#10-error-model)
- [11. Logging and observability](#11-logging-and-observability)
- [12. Testing](#12-testing)
- [13. Deployment](#13-deployment)
- [14. Frontend integration](#14-frontend-integration)
- [15. Future work](#15-future-work)

---

## 1. Goals

The backend exists to move the escrow product from a local demo to a real multi-user service:

1. Users authenticate with email and password.
2. Every escrow action is authorized against membership.
3. Escrow state, timelines, and account data persist in Postgres.
4. The API mirrors the domain already used by the React front end.
5. Security defaults are safe enough to deploy behind HTTPS.

Non-goals for this phase:

- Real money movement or custody.
- KYC/AML, sanctions screening, or dispute arbitration staff tooling.
- File uploads for deliverables.
- Email delivery.
- Horizontal rate limiting.

## 2. System context

```text
┌────────────────────┐        HTTPS + cookies        ┌─────────────────────────┐
│ React SPA          │ ────────────────────────────▶ │ Express API             │
│ Vite :3000         │                               │ Node :4000              │
└────────────────────┘                               │                         │
                                                     │  middleware             │
                                                     │  modules (routes)       │
                                                     │  services               │
                                                     │  pg Pool                │
                                                     └────────────┬────────────┘
                                                                  │ TLS
                                                                  ▼
                                                     ┌─────────────────────────┐
                                                     │ Neon Lakebase Postgres  │
                                                     │ pooled app connection   │
                                                     │ direct migration conn   │
                                                     └─────────────────────────┘
```

The SPA and API are separate processes. In development they run on different ports, so CORS is enabled with credentials and an explicit origin allowlist. In production they can share a domain or sit behind a reverse proxy.

## 3. Layers

```text
HTTP
 │
 ▼
app.ts
 ├─ global middleware
 ├─ /api/health
 └─ /api/*
      │
      ▼
   modules/<area>/*.routes.ts
      ├─ validate(...)
      ├─ requireAuth
      ├─ requireEscrowAccess
      └─ handler
            │
            ▼
         *.service.ts
            ├─ SQL via db/pool.ts
            ├─ password/session helpers
            └─ domain rules
```

| Layer | Responsibility | Must not |
| --- | --- | --- |
| `app.ts` | Compose middleware and mount routers | Contain business rules |
| `*.routes.ts` | Parse validated input, call services, shape responses | Build SQL strings by hand |
| `*.service.ts` | Transactions, state transitions, authorization-aware queries | Read `req` directly |
| `db/` | Pool, migrations, seed | Know about HTTP |
| `lib/` | Password, session, error, and response helpers | Import Express routers |
| `middleware/` | Cross-cutting request concerns | Own domain state |

## 4. Request lifecycle

```text
1. requestId        assign req.id, echo X-Request-Id
2. pino-http        log method, path, status, duration, request id
3. helmet           security headers
4. cors             allowlist + credentials
5. json/urlencoded  body limit 100kb
6. cookieParser     parse escrow_session
7. trustedOrigin    reject unsafe methods from unapproved origins
8. rateLimit        general limiter
9. router
   ├─ validate      Zod parse body/params/query
   ├─ optionalAuth  attach user if a valid session exists
   ├─ requireAuth   401 if not signed in
   ├─ requireEscrow 404 unless the user is a buyer/creator
   └─ handler       service -> JSON
10. notFound        404 ApiError
11. errorHandler    map to { error, requestId }, log, hide internals
```

The exact order matters: origin checks run before body parsing, rate limiting runs before handlers, and authentication runs only on routes that need it.

## 5. Configuration

`src/config.ts` loads `.env` with `dotenv`, validates with Zod, and exports a frozen typed object. The process exits on invalid configuration rather than failing later.

```ts
const env = envSchema.parse(process.env);
export const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  databaseUrlUnpooled: env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL,
  corsOrigins: env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
  sessionTtlDays: env.SESSION_TTL_DAYS,
  cookie: {
    name: env.COOKIE_NAME,
    secure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
  },
  passwordPepper: env.PASSWORD_PEPPER ?? '',
  trustProxy: env.TRUST_PROXY,
  logLevel: env.LOG_LEVEL,
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    authMax: env.AUTH_RATE_LIMIT_MAX,
  },
});
```

`TRUST_PROXY` must only be enabled when the API runs behind a trusted reverse proxy; otherwise IP-based rate limiting can be spoofed with `X-Forwarded-For`.

## 6. Database access

- Driver: `pg` `Pool`, because Express is a long-running Node process and benefits from connection reuse.
- Application traffic uses the pooled Neon connection string (`-pooler` host).
- Migrations use the direct connection string (`DATABASE_URL_UNPOOLED`) to avoid PgBouncer transaction-mode limits.
- All queries are parameterized. No string interpolation of user input.
- Transactions use `BEGIN` / `COMMIT` / `ROLLBACK` with a checked-out client.
- Row-level locking uses `SELECT ... FOR UPDATE` when a state transition must be serialized.

Why `pg` instead of `@neondatabase/serverless`: the API is a long-running server, not an edge function. A normal TCP pool is simpler and avoids WebSocket transaction setup. The code only depends on the connection string, so the driver can be swapped later.

### Migrations

`src/db/migrate.ts`:

1. Opens the direct connection.
2. Takes a Postgres advisory lock so two deploys cannot migrate concurrently.
3. Creates `schema_migrations` if missing.
4. Applies each `migrations/*.sql` file in filename order inside a transaction.
5. Records the filename and checksum.
6. Releases the lock.

Migrations are forward-only. Corrections are new migration files. The runner is intentionally small so the SQL remains readable and portable.

## 7. Authentication

```text
Register / Login
  ├─ normalize email (trim + lowercase)
  ├─ verify password with scrypt
  ├─ create 32-byte random session token
  ├─ store SHA-256(token) in sessions
  ├─ set httpOnly cookie with the raw token
  └─ return the public user shape

Authenticated request
  ├─ read cookie
  ├─ hash token
  ├─ SELECT session JOIN user WHERE token_hash = $1 AND expires_at > now()
  ├─ attach req.auth = { user, sessionId }
  └─ optionally touch last_used_at

Logout
  ├─ delete the session row
  └─ clear the cookie
```

### Password hashing

- Node's built-in `crypto.scrypt` (no native dependency).
- Parameters: `N=16384`, `r=8`, `p=1`, 64-byte key, 16-byte random salt.
- Optional `PASSWORD_PEPPER` is HMAC-SHA256'd into the password before scrypt.
- Stored format: `scrypt$N$r$p$salt$hash` using base64url segments.
- Verification uses `crypto.timingSafeEqual`.

### Sessions

- Opaque random tokens, not JWTs. This allows instant revocation and avoids key management.
- Only the SHA-256 hash is stored. A database leak does not expose usable cookies.
- Absolute lifetime from `SESSION_TTL_DAYS`; no sliding refresh in this phase.
- Expired sessions are rejected and can be cleaned up with a periodic job or the seed/maintenance script.

### Cookies

| Attribute | Value |
| --- | --- |
| Name | `escrow_session` (configurable) |
| `httpOnly` | `true` |
| `sameSite` | `lax` |
| `secure` | `true` in production |
| `path` | `/` |
| `maxAge` | session TTL |

### CSRF

`SameSite=Lax` blocks most cross-site state-changing requests. In addition, `trustedOrigin` rejects `POST`, `PATCH`, `PUT`, and `DELETE` requests whose `Origin` header is present and not in `CORS_ORIGIN`. Clients without an `Origin` header (curl, server-to-server) are allowed, so they must not rely on cookie auth from a browser context.

## 8. Authorization

The authorization model is membership-based.

```text
users ──< escrow_members >── escrows
                  │
                  └─ role: buyer | creator
```

Rules:

| Action | Buyer | Creator | Notes |
| --- | --- | --- | --- |
| View escrow | Yes | Yes | Non-members get 404 to avoid leaking existence |
| Verify delivery | Yes | Yes | Appends a timeline event |
| Release funds | Yes | No | Release is a buyer decision |
| Open dispute | Yes | Yes | Freezes the vault |
| Edit account | Own only | Own only | Scoped by `req.auth.user.id` |
| Manage payout methods | Own only | Own only | Scoped by `req.auth.user.id` |

`requireEscrowAccess` loads the escrow and the caller's membership in one query. It attaches `req.escrow` and `req.membership`, then returns 404 if no membership exists. A separate `requireEscrowRole('buyer')` guard protects release.

State transitions are checked inside a transaction:

- `locked -> completed` on release.
- `locked -> disputed` on dispute.
- `completed` and `disputed` are terminal for release/dispute in this MVP.
- Delivery verification is only allowed while `locked`.

## 9. Middleware pipeline

| Middleware | File | Purpose |
| --- | --- | --- |
| `requestId` | `middleware/request-id.ts` | Correlation ID for logs and error responses |
| `pino-http` | `app.ts` | Structured access logs |
| `helmet` | `app.ts` | CSP, HSTS, no-sniff, frameguard, referrer policy |
| `cors` | `app.ts` | Credentialed CORS for the SPA origin(s) |
| `express.json` | `app.ts` | Parse JSON with a 100kb cap |
| `cookieParser` | `app.ts` | Read the session cookie |
| `trustedOrigin` | `middleware/trusted-origin.ts` | CSRF defense for unsafe methods |
| `generalLimiter` | `modules/...` or `app.ts` | Per-IP request cap |
| `validate` | `middleware/validate.ts` | Zod validation for body/params/query |
| `optionalAuth` | `middleware/auth.ts` | Attach a user when a session exists |
| `requireAuth` | `middleware/auth.ts` | Enforce a valid session |
| `requireEscrowAccess` | `middleware/auth.ts` | Enforce membership |
| `requireEscrowRole` | `middleware/auth.ts` | Enforce buyer/creator-specific actions |
| `notFound` | `middleware/error-handler.ts` | Uniform 404 |
| `errorHandler` | `middleware/error-handler.ts` | Uniform error shape and logging |

Rate limiters use the in-memory store. For multiple API instances, replace them with a shared Redis store. This is called out in [Future work](#15-future-work).

## 10. Error model

Every error response has the same shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "email", "message": "Invalid email" }]
  },
  "requestId": "0f3c2a6e-..."
}
```

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Zod parse failure |
| 401 | `UNAUTHENTICATED` | Missing/expired session |
| 403 | `FORBIDDEN` | Authenticated but not allowed |
| 404 | `NOT_FOUND` | Unknown route or inaccessible escrow |
| 409 | `CONFLICT` | Duplicate email or invalid state transition |
| 429 | `RATE_LIMITED` | Rate limit exceeded |
| 500 | `INTERNAL_ERROR` | Unexpected failure |

Postgres error codes are mapped:

- `23505` unique violation -> `CONFLICT`
- `23503` foreign key violation -> `CONFLICT`
- `23514` check violation -> `VALIDATION_ERROR`
- Everything else -> `INTERNAL_ERROR`

In production, `INTERNAL_ERROR` messages are generic; details stay in logs.

## 11. Logging and observability

- `pino` emits JSON logs in production and pretty output in development.
- Each request gets a request ID, included in logs and error responses.
- Auth events log the user ID, never the password or token.
- `GET /api/health` returns `{ status, db, uptime, version }` and runs `SELECT 1`.
- Recommended production additions: OpenTelemetry traces, error reporting, and slow-query logging.

## 12. Testing

- **Unit:** password hash/verify, session token hashing, cursor/limit parsing, state guards.
- **Integration:** Supertest against the Express app with a dedicated test database (`DATABASE_URL_TEST`), applying migrations once and truncating between tests.
- Tests must never run against production. The test config refuses a `NODE_ENV=production` database by default.

The initial suite focuses on auth and the escrow lifecycle because those are the highest-risk paths.

## 13. Deployment

Recommended shape:

```text
Browser
  │
  ▼
CDN / static host (Vite build)
  │  /api/* proxy
  ▼
Express container / VM / PaaS
  │  pooled TLS
  ▼
Neon Postgres
```

Checklist:

1. Set `NODE_ENV=production`.
2. Set `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct).
3. Set `CORS_ORIGIN` to the exact front-end origin.
4. Set `PASSWORD_PEPPER` to a long random value stored in the platform secret manager.
5. Set `COOKIE_SECURE=true` and terminate TLS at the proxy.
6. Set `TRUST_PROXY=true` only behind a trusted proxy.
7. Run `pnpm backend:db:migrate` as a release step.
8. Run `pnpm backend:build` and start with `pnpm backend:start`.
9. Add a process manager or container restart policy.
10. Point health checks at `/api/health`.

The API handles `SIGTERM` and `SIGINT` by stopping new connections, closing the HTTP server, and ending the pg pool.

## 14. Frontend integration

The current SPA uses `TrustVaultContext` with `localStorage`. The migration path is incremental:

1. Add an API client (`src/lib/api.ts`) using `fetch` with `credentials: 'include'`.
2. Replace `loadInitialState()` with `GET /api/auth/me` + `GET /api/overview`.
3. Replace context actions with API calls:
   - `signIn` -> `POST /api/auth/login`
   - `signOut` -> `POST /api/auth/logout`
   - `createDepositEscrow` -> `POST /api/escrows`
   - `verifyDelivery` -> `POST /api/escrows/:id/verify-delivery`
   - `releaseFunds` -> `POST /api/escrows/:id/release`
   - `raiseDispute` -> `POST /api/escrows/:id/dispute`
   - profile/payout methods -> `/api/account/*`
4. Keep `localStorage` only for UI preferences and deposit drafts.
5. Add loading and error states to the provider.
6. Remove the seed data from the client once the API is the source of truth.

The backend response shapes are designed to map directly onto the existing `EscrowVault`, `UserProfile`, and related types, with money represented in cents and formatted in the client.

## 15. Future work

- Refresh-token rotation and sliding sessions.
- Password reset with a single-use token and email provider.
- Email verification and change-email flow.
- TOTP/passkey MFA.
- Idempotency keys for create/release/dispute.
- Milestone-level release instead of whole-vault release.
- File uploads to object storage with signed URLs.
- Outbox/event bus for notifications and settlement.
- Audit log hash chaining for tamper evidence.
- Redis-backed rate limiting and session cache.
- RBAC for support/arbitration staff.
- OpenAPI generation and contract tests.
- Real settlement integration behind a provider abstraction.
