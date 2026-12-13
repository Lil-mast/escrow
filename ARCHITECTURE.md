# Architecture

This document describes how the Escrow application is structured, how state moves through it, and where to extend it.

- [1. Goals and scope](#1-goals-and-scope)
- [2. Technology choices](#2-technology-choices)
- [3. System context](#3-system-context)
- [4. Application layers](#4-application-layers)
- [5. Request lifecycle](#5-request-lifecycle)
- [6. Authentication model](#6-authentication-model)
- [7. Authorization model](#7-authorization-model)
- [8. Routing and render flow](#8-routing-and-render-flow)
- [9. State management](#9-state-management)
- [10. Domain model](#10-domain-model)
- [11. Data flow walkthroughs](#11-data-flow-walkthroughs)
- [12. Persistence](#12-persistence)
- [13. Styling and design tokens](#13-styling-and-design-tokens)
- [14. Assets and build pipeline](#14-assets-and-build-pipeline)
- [15. Accessibility](#15-accessibility)
- [16. Security and production readiness](#16-security-and-production-readiness)
- [17. Extension guide](#17-extension-guide)
- [18. File reference](#18-file-reference)

## 1. Goals and scope

The app demonstrates an escrow product experience:

1. A buyer funds a vault and the money is locked.
2. The creator and buyer track milestones and delivery evidence.
3. Delivery is verified, then funds are released, or a dispute freezes the vault.
4. Every action appends to a timeline and activity ledger that can be exported.

Authentication is provided by Neon Managed Better Auth with email and password. Email verification is required before sign in. The Express API verifies EdDSA JWTs from Neon Auth and links Better Auth identities to local user rows by `auth_user_id` or email.

Non-goals for this phase:

- Real money movement or custody
- KYC/AML, sanctions screening, or dispute arbitration staff tooling
- File uploads for deliverables
- Custom SMTP (the shared Neon mailer sends verification codes; custom SMTP is the production path to verification links)

## 2. Technology choices

| Concern | Choice | Notes |
| --- | --- | --- |
| UI runtime | React 19 | Function components and hooks only |
| Language | TypeScript | Strict domain types in `src/types.ts` |
| Build/dev server | Vite 8 | React plugin plus Tailwind plugin |
| Styling | Tailwind CSS v4 | Custom `@theme` design token layer |
| API runtime | Node.js 20+ | Express 5, ESM |
| Database | Neon Postgres | Pooled app connection, direct migration connection |
| Authentication | Neon Managed Better Auth | Email + password, OTP verification |
| Token verification | jose | EdDSA-only JWT verification via JWKS |
| Validation | Zod | Request schema validation at the edge |
| Logging | Pino + pino-http | Structured request logs |
| Security | Helmet, CORS, rate limit | Security headers, origin allowlist, rate limiting |
| Testing | Vitest + Supertest | Backend unit and integration tests |
| Package manager | pnpm 12 workspace | Monorepo with root and backend packages |

## 3. System context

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
    NA["Neon Auth<br/>Better Auth<br/>users, sessions, accounts"]
  end

  SPA -->|"/api proxy<br/>first-party cookie"| AUTH
  AUTH -->|"session cookie"| NA
  API -->|"Bearer JWT"| JWT
  JWT -->|"JWKS"| NA
  API -->|"TLS"| DB
  DB <--> NA
```

The SPA and API share one origin in production. In development the SPA runs on :3000 and proxies `/api` to the Express backend on :4000, keeping the Neon Auth session cookie first-party.

## 4. Application layers

```mermaid
flowchart TD
  HTTP["HTTP request"] --> APP["app.ts<br/>global middleware and route mounting"]
  APP --> ROUTES["modules/*/auth.routes.ts<br/>local /me plus Neon Auth proxy"]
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
| `lib/` | Password, session, error, JWT, and response helpers | Import Express routers |
| `middleware/` | Cross-cutting request concerns | Own domain state |

## 5. Request lifecycle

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

## 6. Authentication model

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

### Email verification

- `require_email_verification: true` - users must verify before signing in
- `email_verification_method: otp` - verification codes, not links
- `auto_sign_in_after_verification: true` - verified users are signed in automatically
- The shared Neon mailer sends verification codes. Custom SMTP is documented as the production path to verification links.

## 7. Authorization model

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

## 8. Routing and render flow

The React client uses state-based navigation rather than URL routing. The `TrustVaultProvider` holds the active screen, and `App` renders the matching screen component.

```mermaid
flowchart TD
  A["App mounts"] --> B["TrustVaultProvider"]
  B --> C["restore session from Neon Auth cookie"]
  C -->|"no session"| D["render SignInScreen"]
  C -->|"session valid"| E["refresh workspace from API"]
  E -->|"active screen"| F["render screen component"]
  D -->|"sign in succeeds"| E
  F -->|"navigate(screen)"| B
```

The `isRestoring` state prevents screen flicker while the client reconciles its session with the API. During restoration, the landing screen is shown.

## 9. State management

`TrustVaultContext` is the single source of truth for client state. It hydrates from the API on mount and calls API actions for mutations.

- `activeScreen` - current screen ID
- `selectedEscrowId` - escrow being viewed
- `user` - authenticated user profile from the API
- `escrows` - list of escrow vaults from the API
- `payoutMethods`, `counterparties`, `securityActivity` - from the account endpoint
- `overviewActivity` - recent activity from the overview endpoint
- `alerts` - notifications from the alerts endpoint
- `depositDraft` - persisted in `localStorage` only (not synced to API)

Actions (`signIn`, `signUp`, `verifyEmail`, `verifyDelivery`, `releaseFunds`, `raiseDispute`, `createDepositEscrow`, etc.) call the API and refresh the workspace on success.

## 10. Domain model

### User

Linked to a Neon Auth identity by `auth_user_id`. Fields: `id`, `email`, `name`, `role_title`, `account_id`, `avatar_url`, `trust_level`, `created_at`.

### Escrow

A vault holding funds for a transaction. Fields: `id`, `transaction_code`, `title`, `detail_title`, `buyer_id`, `buyer_name`, `creator_id`, `amount_cents`, `currency`, `fee_bps`, `status` (`locked`, `completed`, `disputed`), `sub_status_label`, `progress_percent`, `milestones_count`, `deposit_type`, `inspection_window_days`, `settlement_rail`, `delivery_label`, `hero_image_url`, `notes`, `created_at`, `updated_at`.

### Escrow membership

Join table `escrow_members(escrow_id, user_id, role)` where `role` is `buyer` or `creator`.

### Milestone

Line items within an escrow. Status: `pending`, `submitted`, `verified`, `released`.

### Escrow event

Audit timeline entries: `escrow_locked`, `delivery_verified`, `funds_released`, `dispute_opened`, `terms_accepted`.

### Account data

Payout methods, counterparties (other users on shared escrows), and security activity (Neon Auth sessions joined to local users).

## 11. Data flow walkthroughs

### Create and fund an escrow

1. Client calls `POST /api/escrows` with buyer name, creator email, items, delivery window, and optional notes.
2. Service resolves the creator by email, creates the escrow row with `status = locked`, inserts milestones, creates membership rows for creator and buyer, and logs an `escrow_locked` event.
3. Client receives the escrow detail and navigates to the escrow-details screen.

### Verify delivery

1. Client calls `POST /api/escrows/:id/verify-delivery` (buyer or creator).
2. Service verifies the escrow is `locked`, updates a milestone if provided, increments progress by 15, and logs a `delivery_verified` event.
3. Client refreshes the workspace and merges the updated detail.

### Release funds

1. Client calls `POST /api/escrows/:id/release` (buyer only, with `confirmation: "RELEASE"`).
2. Service verifies the escrow is `locked`, sets `status = completed`, releases all milestones, and logs a `funds_released` event.
3. Client refreshes and merges the updated detail.

### Open a dispute

1. Client calls `POST /api/escrows/:id/dispute` with a reason (buyer or creator).
2. Service sets `status = disputed` and logs a `dispute_opened` event. Funds remain frozen.
3. Client refreshes and merges the updated detail.

### Password reset

1. Client calls `POST /api/auth/request-password-reset` with an email.
2. Neon Auth sends a reset link to that email (shared mailer; custom SMTP in production).
3. User opens the link and calls `POST /api/auth/reset-password` with the token and new password.
4. Neon Auth revokes all sessions for the user and saves the new password.

## 12. Persistence

### Migrations

`src/db/migrate.ts` applies SQL migrations in filename order inside a transaction with an advisory lock to prevent concurrent migrations.

- `001_init.sql` - initial schema (users, escrows, members, milestones, events, payout methods, activity log, alerts)
- `002_neon_auth.sql` - adds `auth_user_id` to `users`, drops the local `sessions` table, removes `password_hash`

### Seeds

- `db/seed.ts` - idempotent domain seed (users, escrows, milestones, events, activity, payout methods, alerts)
- `db/seed-auth.ts` - creates Neon Auth identities for demo users and marks them verified

```bash
pnpm backend:db:migrate
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

## 13. Styling and design tokens

Tailwind CSS v4 with a custom `@theme` layer in `src/index.css`. Design tokens include `background`, `surface`, `surface-2`, `ink`, `ink-2`, `primary`, `primary-soft`, `success`, `success-soft`, `warning`, `warning-soft`, `danger`, `danger-soft`, `tertiary`, `border-line`, `text-title-*`, `text-body-*`, `text-label-*`, `font-body`, `font-headline`, `font-title`, `font-label`, `gap-gutter-*`, `p-gutter-*`.

## 14. Assets and build pipeline

`vite.config.ts` builds the React app with the Tailwind plugin. A Vite plugin copies `src/assets` into `dist/src/assets` so root-relative image URLs resolve in production.

The root `pnpm build` runs `vite build`. `pnpm backend:build` compiles TypeScript to `backend/dist`. `pnpm build:all` runs both.

## 15. Accessibility

- Visible focus styles on all interactive elements
- ARIA labels on icon buttons and modal controls
- Semantic HTML (buttons, links, headings, lists, regions)
- Color contrast meeting WCAG AA for text on background and surface
- Reduced-motion support via Tailwind prefers-reduced-motion
- Keyboard-navigable tabs and filters

## 16. Security and production readiness

Implemented:

- Neon Auth owns passwords, sessions, and verification tokens
- EdDSA JWT verification via JWKS with issuer, audience, and algorithm constraints
- `emailVerified: true` required for all API access
- First-party session cookie via Express auth proxy (avoids third-party cookie blocking)
- Session cookie is `httpOnly`, `Secure`, `SameSite=None` (partitioned) from Neon Auth
- CORS with credentials and explicit origin allowlist
- Rate limiting on all routes, stricter on auth endpoints
- Trusted-origin checks on state-changing requests
- Helmet security headers (CSP, frame-ancestors, etc.)
- Zod validation at the edge
- Parameterized SQL only
- Membership-based authorization for every escrow action
- Generic auth errors to avoid account enumeration
- Centralized error handling that hides internals in production

Not implemented:

- Custom SMTP (verification links require a production SMTP provider)
- MFA/passkeys
- KYC/AML checks
- Real payment custody or settlement rails
- Idempotency keys on money-moving endpoints
- Distributed rate limiting (memory store is per process)
- Email change and account deletion flows

## 17. Extension guide

### Add a new API endpoint

1. Create a route file in `backend/src/modules/<name>/<name>.routes.ts`
2. Add validation with Zod, call `requireAuth`, and delegate to a service
3. Create a service file with transactional logic
4. Mount the router in `backend/src/app.ts`
5. Add TypeScript DTOs to `src/lib/api.ts` and client functions to the `api` object

### Add a new screen

1. Add the screen ID to `ScreenId` in `src/types.ts`
2. Create the screen component in `src/screens/`
3. Add a render branch in `src/App.tsx`
4. Add a nav item to `src/components/Sidebar.tsx` if needed

### Add a new auth flow

All auth flows are proxied through `/api/auth/*` to Neon Auth. To add a new flow, use the corresponding Neon Auth endpoint (e.g. `/email-otp/check-verification-otp`) and add a client function to `src/lib/auth.ts`.

## 18. File reference

### Frontend

| File | Purpose |
| --- | --- |
| `src/App.tsx` | Shell, screen routing, session reveal |
| `src/context/TrustVaultContext.tsx` | Client state and API actions |
| `src/lib/auth.ts` | Neon Auth client wrapper |
| `src/lib/api.ts` | API client with DTOs and error handling |
| `src/lib/mappers.ts` | API DTO to UI domain mapping |
| `src/types.ts` | UI domain types |
| `src/screens/` | Screen components |
| `src/components/` | Shared UI components |
| `src/data/seedData.ts` | Demo images and fallback draft data |
| `src/utils/format.ts` | Currency and formatting helpers |
| `vite.config.ts` | Vite build and dev proxy config |

### Backend

| File | Purpose |
| --- | --- |
| `backend/src/app.ts` | Express app factory |
| `backend/src/config.ts` | Typed environment configuration |
| `backend/src/lib/neon-auth.ts` | EdDSA JWT verification and bearer extraction |
| `backend/src/middleware/auth.ts` | Bearer auth, escrow access, role checks |
| `backend/src/middleware/auth-proxy.ts` | Neon Auth reverse proxy |
| `backend/src/modules/auth/identity.service.ts` | Links Neon identities to local users |
| `backend/src/modules/auth/auth.routes.ts` | Local `/me` plus auth proxy |
| `backend/src/modules/escrows/escrows.routes.ts` | Escrow endpoints |
| `backend/src/modules/escrows/escrows.service.ts` | Escrow domain logic |
| `backend/src/modules/account/account.service.ts` | Profile, payout methods, security activity |
| `backend/src/modules/overview/overview.service.ts` | Portfolio overview |
| `backend/src/modules/activity/activity.service.ts` | Activity ledger |
| `backend/src/modules/alerts/alerts.service.ts` | Notifications |
| `backend/src/db/pool.ts` | pg Pool and transactions |
| `backend/src/db/migrations/` | SQL migrations |
| `backend/src/db/seed.ts` | Domain seed |
| `backend/src/db/seed-auth.ts` | Neon Auth demo identities |
| `backend/tests/` | Backend tests |
