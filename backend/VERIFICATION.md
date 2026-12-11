# Backend Verification Log

Date: 2026-12-11
Environment: Node.js 26.13.0, pnpm 12.4.1, Neon Postgres 18 (`aws-us-east-1`)

This is the record of what was actually run against the implementation, with results. It is not a substitute for CI; it is the evidence for the current "working MVP" status.

## 1. Static checks and build

| Command | Result |
| --- | --- |
| `pnpm backend:lint` (`tsc --noEmit`) | Passed |
| `pnpm backend:build` (`tsc -p tsconfig.json`) | Passed, output in `backend/dist` |
| `pnpm backend:test` (`vitest run`) | Passed: 2 files, 14 tests |

The only console noise is a `pg` warning that `sslmode=require` will change semantics in the next major driver version. It does not affect current behavior.

## 2. Database setup

| Step | Result |
| --- | --- |
| `pnpm backend:db:migrate` | Applied `001_init.sql` |
| Re-run `pnpm backend:db:migrate` | `skip 001_init.sql`, `migrations up to date` |
| `pnpm backend:db:seed` | `seed complete` |
| Seeded rows | 4 users, 5 escrows, memberships, milestones, events, activity, alerts, payout methods |

Demo login:

```text
julian@vance-creative.com / EscrowDemo!2026
```

`backend/.env` was written locally with a generated `PASSWORD_PEPPER`. It is git-ignored and was never printed into the chat or committed.

## 3. Server smoke test

Started the compiled server with `pnpm backend:start` on `http://127.0.0.1:4000`.

| Check | Result |
| --- | --- |
| `GET /api/health` | `200`, `status: ok`, `db: up`, version `0.1.0` |
| `POST /api/auth/login` (demo user) | `200`, public user returned, session cookie set |
| `GET /api/auth/me` | `200` |
| `GET /api/overview` | `200` |
| `GET /api/escrows` | `200`, 5 items, `total: 5` |
| `GET /api/activity` | `200`, 5 items |
| `GET /api/account` | `200`, user + stats + payout methods + counterparties + security activity |
| `GET /api/account/payout-methods` | `200` |
| `GET /api/account/security-activity` | `200` |
| `GET /api/alerts` | `200`, 3 items |
| `GET /api/escrows/:id` | `200`, milestones and timeline present |
| `GET /api/escrows/:id/audit` | `200` |
| `GET /api/escrows/export.csv` | `200`, `text/csv`, correct headers and rows |

Seed-derived totals verified:

- Active vaults: 3
- Active total: 905,000 cents (Ksh 9,050.00)
- Completed vaults: 1
- Settled total: 320,000 cents (Ksh 3,200.00)

## 4. Lifecycle and authorization test

A temporary escrow was created and driven through the full flow, then deleted.

```mermaid
sequenceDiagram
  participant C as Creator (Julian)
  participant B as Buyer (Marcus)
  participant A as Express API
  participant D as Neon Postgres

  C->>A: POST /api/escrows
  A->>D: INSERT escrow, members, milestones, events
  A-->>C: 201 created
  C->>A: POST /verify-delivery
  A->>D: UPDATE milestone and progress, INSERT event
  A-->>C: 200 verified
  C->>A: POST /release
  A-->>C: 403 FORBIDDEN (buyer only)
  B->>A: POST /release
  A->>D: UPDATE escrow completed, milestones released
  A-->>B: 200 completed
```

| Step | Result |
| --- | --- |
| `POST /api/escrows` as creator | `201`, code `TV-4889`, amount `12,345` cents, fee `123` cents, `membership.role = creator` |
| `POST /api/escrows/:id/verify-delivery` with milestone | `200`, milestone `verified`, progress `15` |
| `POST /api/escrows/:id/release` as creator | `403 FORBIDDEN` (buyer-only guard works) |
| `POST /api/auth/login` as buyer | `200` |
| `POST /api/escrows/:id/release` as buyer with `{"confirmation":"RELEASE"}` | `200`, status `completed`, substatus `Settled`, progress `100`, `membership.role = buyer` |
| Cleanup of temporary escrow | Deleted 1 row; `GET /api/escrows` returned `total: 5` again |

This confirms the membership checks, role guard, transaction-safe state transition, event/activity writes, and both sides of the escrow lifecycle.

## 5. Automated test coverage

`backend/tests/lib.test.ts`:

- scrypt hash/verify succeeds and rejects wrong passwords.
- Unique salt per hash; malformed hashes rejected.
- Session tokens are distinct and only their hash is deterministic.
- CSV escaping for commas, quotes, and newlines.
- Cent formatting and pagination math.

`backend/tests/api.test.ts`:

- Unauthenticated `/api/escrows` returns `401 UNAUTHENTICATED` with the shared error shape.
- Unknown routes return `404 NOT_FOUND`.
- `X-Request-Id` is echoed into the response and body.
- Unsafe cross-origin requests return `403 FORBIDDEN`.
- The configured front-end origin receives CORS headers with credentials allowed.

## 6. Not yet verified

- Browser front-end calling the API (`credentials: 'include'`), since the React app still uses localStorage.
- Production TLS/cookie behavior behind a reverse proxy.
- Distributed rate limiting, email flows, MFA, and real settlement are all out of scope for this phase.
- Load and concurrency testing beyond the row-lock design.

## 7. Reproduce

```bash
pnpm install
pnpm backend:db:migrate
pnpm backend:db:seed
pnpm backend:lint
pnpm backend:test
pnpm backend:build
pnpm backend:start
```

Then call `GET http://localhost:4000/api/health`, or log in with the demo account and exercise the endpoints in [API.md](./API.md).
