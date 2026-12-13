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

## 1. Goals

The backend exists to move the escrow product from a local demo to a real multi-user service:

1. Users authenticate with email and password via Neon Managed Better Auth.
2. Every escrow action is authorized against membership.
3. Escrow state, timelines, and account data persist in Postgres.
4. The API mirrors the domain already used by the React front end.
5. Security defaults are safe enough to deploy behind HTTPS.

Non-goals for this phase:

- Real money movement or custody.
- KYC/AML, sanctions screening, or dispute arbitration staff tooling.
- File uploads for deliverables.
- Custom SMTP (verification codes via shared mailer; custom SMTP is the production path).

## 2. System context

```mermaid
flowchart LR
  subgraph Client["Browser"]
    SPA["React SPA<br/>Vite dev :3000<br/>built SPA served by Express"]
  end

  subgraph Service["Express API<br/>Node :4000"]
    AUTH["Auth proxy /api/auth/*<br/>Neon Auth reverse proxy"]
    API["REST API<br/>escrows, overview, account, activity, alerts"]
    JWT["JWT verification<br/>EdDSA via JWKS"]
  end

  subgraph Neon["Neon Platform"]
    DB[("Lakebase Postgres<br/>neondb database<br/>neon_auth schema")]
    NAUTH[("Neon Auth<br/>Better Auth<br/>users, sessions, accounts")]
  end

  SPA -->|"/api proxy<br/>first-party cookie"| AUTH
  AUTH -->|"session cookie"| NAUTH
  API -->|"Bearer JWT"| JWT
  JWT -->|"JWKS"| NAUTH
  API -->|"TLS"| DB
  DB <--> NAUTH
```

The SPA and API share one origin in production. In development the SPA runs on :3000 and proxies `/api` to the Express backend on :4000, keeping the Neon Auth session cookie first-party.

## 3. Layers

```mermaid
flowchart TD
  HTTP["HTTP request"] --> APP["app.ts<br/>global middleware and route mounting"]
  APP --> ROUTES["modules/auth/auth.routes.ts<br/>local /me plus Neon Auth proxy"]
  APP --> ROUTES2["modules/*/*.routes.ts<br/>validate, requireAuth, handler"]
  ROUTES --> SERVICES["*.service.ts<br/>transactions and domain rules"]
  ROUTES2 --> SERVICES
  SERVICES --> POOL["db/pool.ts<br/>pg Pool"]
  POOL --> PG[("Neon Postgres")]
  ROUTES -.-> NAUTH["Neon Auth upstream<br/>/sign-in, /sign-up, /token, etc."]
  APP -.-> MW["middleware/*<br/>request id, auth, validation, errors"]
  AUTH -.-> PROXY["auth-proxy.ts<br/>reverse proxy to Neon Auth"]
```

| Layer | Responsibility | Must not |
| --- | --- | --- |
| `app.ts` | Compose middleware and mount routers | Contain business rules |
| `auth.routes.ts` | Expose local `/me`, proxy everything else to Neon Auth | Duplicate Neon Auth logic |
| `*.routes.ts` | Parse validated input, call services, shape responses | Build SQL strings by hand |
| `*.service.ts` | Transactions, state transitions, authorization-aware queries | Read `req` directly |
| `db/` | Pool, migrations, seed | Know about HTTP |
| `lib/` | JWT, error, and response helpers | Import Express routers |
| `middleware/` | Cross-cutting request concerns | Own domain state |

## 4. Request lifecycle

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant A as app.ts
  participant M as Middleware
  participant R as Route
  participant S as Service
  participant D as Postgres

  C->>A: HTTP request
  A->>M: requestId, pino-http, helmet, cors
  M->>M: body parsers, cookie parser, trustedOrigin, rate limiter
  M->>R: optionalAuth plus validated input
  alt Auth route
    R->>AUTH: proxy to Neon Auth
    AUTH-->>R: upstream response with cookie
    R-->>C: proxied response
  else API route
    R->>S: service call
    S->>D: parameterized SQL or transaction
    D-->>S: rows
    S-->>R: domain result
    R-->>C: JSON response
  end
  Note over A,M: notFound and errorHandler run last
```

The exact order matters: origin checks run before body parsing, rate limiting runs before handlers, and authentication runs only on routes that need it.

## 5. Configuration

`src/config.ts` loads `.env` with `dotenv`, validates with Zod, and exports a frozen typed object. The process exits on invalid configuration rather than failing later.

Key configuration groups:

- **Neon Auth**: `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_ISSUER`, `NEON_AUTH_AUDIENCE`, `AUTH_PROXY_TIMEOUT_MS`
- **Static serving**: `SERVE_STATIC`, `STATIC_DIR`
- **Database**: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`
- **CORS**: `CORS_ORIGIN`
- **Rate limiting**: `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`
- **Security**: `TRUST_PROXY`, `LOG_LEVEL`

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

Migrations are forward-only. Corrections are new migration files.

- `001_init.sql` - initial schema (users, escrows, members, milestones, events, payout methods, activity log, alerts)
- `002_neon_auth.sql` - adds `auth_user_id` to `users`, drops the local `sessions` table, removes `password_hash`

### Seeds

- `db/seed.ts` - idempotent domain seed
- `db/seed-auth.ts` - creates Neon Auth identities for demo users and marks them verified

```bash
pnpm backend:db:migrate
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

## 7. Authentication

Authentication is delegated to Neon Managed Better Auth. The API does not store passwords or manage sessions. It verifies EdDSA JWTs issued by Neon Auth and links the authenticated identity to a local user row.

```mermaid
flowchart TD
  subgraph SignUp["Sign up"]
    U1["POST /api/auth/sign-up/email"] --> U2["Neon Auth creates user + account"]
    U2 --> U3["Neon mailer sends verification OTP"]
    U3 --> U4["User enters OTP at /api/auth/email-otp/verify-email"]
  end

  subgraph SignIn["Sign in"]
    L1["POST /api/auth/sign-in/email"] --> L2["Neon Auth verifies password"]
    L2 --> L3["Session cookie set (first-party via proxy)"]
    L3 --> L4["GET /api/auth/token returns EdDSA JWT"]
  end

  subgraph APICall["Authenticated API call"]
    A1["Client sends Bearer JWT"] --> A2["Express verifies JWT via JWKS"]
    A2 --> A3["Require emailVerified == true"]
    A3 --> A4["Link auth_user_id to local users row"]
    A4 --> A5["Attach req.auth.user"]
  end

  subgraph Reset["Password reset"]
    P1["POST /api/auth/request-password-reset"] --> P2["Neon mailer sends reset link"]
    P2 --> P3["User opens reset link"]
    P3 --> P4["POST /api/auth/reset-password with token + new password"]
  end
```

### How the API trusts Neon Auth

1. The client signs in through the Express auth proxy at `/api/auth/sign-in/email`.
2. Neon Auth sets a first-party session cookie (`__Secure-neon-auth.session_token`).
3. To call the API, the client GETs `/api/auth/token`, which returns an EdDSA JWT from Neon Auth.
4. The client sends `Authorization: Bearer <JWT>` on API requests.
5. The API verifies the JWT signature against the Neon Auth JWKS, checks issuer/audience, requires `emailVerified: true`, and links `sub` to a local user via `auth_user_id`.

### Token verification

`backend/src/lib/neon-auth.ts` creates a JWKS-backed verifier using `jose`. Only `EdDSA` is accepted. Symmetric algorithms (HS256) are explicitly rejected, preventing a public key from being used as an HMAC secret.

### Local user linking

`backend/src/modules/auth/identity.service.ts` links the JWT `sub` to a local `users` row by `auth_user_id`, or by email for existing seeded users. `req.auth.user` is attached to the request for downstream route handlers.

## 8. Authorization model

Every escrow action is authorized against membership. A user must be a member (`buyer` or `creator`) of an escrow to read or modify it.

```mermaid
flowchart TD
  A["API request with JWT"] --> B["Verify JWT + emailVerified"]
  B --> C["Resolve local user by auth_user_id or email"]
  C --> D["requireEscrowAccess: check escrow_members"]
  D -->|"not a member"| E["404 NOT_FOUND"]
  D -->|"member"| F["requireEscrowRole: check buyer or creator"]
  F -->|"wrong role"| G["403 FORBIDDEN"]
  F -->|"correct role"| H["Service action"]
```

- `requireAuth` - rejects unauthenticated requests with `401 UNAUTHENTICATED`
- `requireEscrowAccess` - checks membership, returns `404 NOT_FOUND` for non-members (avoids leaking escrow existence)
- `requireEscrowRole(role)` - checks the caller's role on the escrow, returns `403 FORBIDDEN` for wrong roles
- Release funds requires the `buyer` role. Verify delivery and open dispute accept either role.

## 9. Middleware pipeline

| Middleware | Purpose |
| --- | --- |
| `request-id` | Assigns a unique ID to each request |
| `pino-http` | Structured request logging |
| `helmet` | Security headers (CSP, frame-ancestors, etc.) |
| `cors` | Credentials-enabled CORS with origin allowlist |
| `express.json` / `express.urlencoded` | Body parsing with size limits |
| `cookie-parser` | Parses Cookie header |
| `trusted-origin` | Validates Origin header against allowlist |
| `generalLimiter` / `authLimiter` | Rate limiting |
| `optionalAuth` | Verifies bearer JWT, attaches `req.auth` |
| `notFound` / `errorHandler` | Centralized 404 and error handling |

## 10. Error model

All errors use this shape:

```json
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Human readable message"
  },
  "requestId": "uuid"
}
```

Common codes:

| Code | HTTP | Meaning |
| --- | --- | --- |
| `UNAUTHENTICATED` | 401 | No valid session |
| `EMAIL_NOT_VERIFIED` | 403 | Email not verified |
| `FORBIDDEN` | 403 | Not authorized for this action |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 400 | Invalid input |
| `CONFLICT` | 409 | Conflict |
| `AUTH_UPSTREAM_ERROR` | 502 | Neon Auth unavailable |
| `REQUEST_FAILED` | 500 | Unexpected server error |

## 11. Logging and observability

Pino structured logs are written to stdout. Each request includes a `requestId`. The `/api/health` endpoint is excluded from request logging to reduce noise.

## 12. Testing

Backend tests use Vitest + Supertest. There are 4 test files covering:

- API edge behavior (unauthenticated access, 404s, request IDs)
- Library utilities (bearer token extraction, CSV, pagination)
- Token security (EdDSA verification, tampering, expiry, issuer/audience, HS256 rejection, email verification)
- Authorization (cross-user escrow access, role-based access)

```bash
pnpm backend:test
```

## 13. Deployment

Single Node service. Express serves the built Vite SPA and the API on one origin.

```bash
pnpm build:all
pnpm start
```

See [OPERATIONS.md](../OPERATIONS.md) for deployment details, Docker configuration, and the production checklist.

## 14. Frontend integration

The React client proxies `/api` to `http://localhost:4000` via Vite dev server. In production, Express serves the built SPA. The client obtains a JWT from `GET /api/auth/token` and sends it as `Authorization: Bearer <JWT>` on API requests.

See [API.md](../API.md) for endpoint contracts.

## 15. Future work

- Custom SMTP for verification links
- MFA/passkeys
- KYC/AML checks
- Real payment custody
- Idempotency keys on money-moving endpoints
- Distributed rate limiting
- Email change and account deletion flows
