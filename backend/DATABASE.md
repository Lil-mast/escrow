# Database Design

The API uses Neon Lakebase Postgres. This document defines the schema, relationships, indexes, state machines, and migration workflow.

- [Connection model](#connection-model)
- [Entity relationship](#entity-relationship)
- [Tables](#tables)
- [Indexes](#indexes)
- [State machines](#state-machines)
- [Transactions and locking](#transactions-and-locking)
- [Money representation](#money-representation)
- [Migrations](#migrations)
- [Seeding](#seeding)
- [Neon notes](#neon-notes)

---

## Connection model

| Purpose | Environment variable | Neon connection |
| --- | --- | --- |
| API traffic | `DATABASE_URL` | Pooled (`-pooler` host) |
| Migrations, dumps, admin | `DATABASE_URL_UNPOOLED` | Direct (no `-pooler`) |

The API uses a single `pg.Pool` with:

- `max = 10` by default.
- `idleTimeoutMillis = 30_000`.
- `connectionTimeoutMillis = 5_000`.
- TLS supplied by the Neon connection string (`sslmode=require`).

Pooled connections are PgBouncer transaction-mode. Avoid session state (`SET`, `LISTEN`, advisory locks held across requests) on the pooled connection. The migration runner uses the direct connection and its own client.

## Entity relationship

```mermaid
erDiagram
  users ||--o{ sessions : owns
  users ||--o{ payout_methods : has
  users ||--o{ activity_log : receives
  users ||--o{ alerts : receives
  users ||--o{ escrow_members : joins
  users ||--o{ escrows : creates
  users ||--o{ escrows : buys
  users ||--o{ escrow_events : acts
  escrows ||--o{ escrow_members : includes
  escrows ||--o{ milestones : contains
  escrows ||--o{ escrow_events : records
  escrows ||--o{ activity_log : groups
  escrows ||--o{ alerts : references
```

`escrow_members` is the authorization boundary. `creator_id`/`buyer_id` are convenience columns for display and lookups; access checks use membership.

## Tables

### `schema_migrations`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `text` PK | Migration filename, e.g. `001_init.sql` |
| `checksum` | `text` | SHA-256 of file contents |
| `applied_at` | `timestamptz` | Default `now()` |

### `users`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `email` | `text` | Not null, unique, stored lowercase |
| `password_hash` | `text` | Not null, `scrypt$...` format |
| `name` | `text` | Not null |
| `role_title` | `text` | Not null, default `Verified Escrow Member` |
| `account_id` | `text` | Not null, unique, e.g. `TV-99482-JV` |
| `avatar_url` | `text` | Nullable |
| `trust_level` | `text` | Not null, default `Level 1 Verified Identity` |
| `created_at` | `timestamptz` | Not null, `now()` |
| `updated_at` | `timestamptz` | Not null, `now()` |

### `sessions`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `user_id` | `uuid` | FK `users(id)` on delete cascade |
| `token_hash` | `text` | Not null, unique |
| `user_agent` | `text` | Nullable |
| `ip` | `inet` | Nullable |
| `created_at` | `timestamptz` | Not null, `now()` |
| `last_used_at` | `timestamptz` | Not null, `now()` |
| `expires_at` | `timestamptz` | Not null |

Only the SHA-256 hash of the cookie token is stored.

### `escrows`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `transaction_code` | `text` | Not null, unique, `TV-####` |
| `title` | `text` | Not null |
| `detail_title` | `text` | Nullable |
| `buyer_id` | `uuid` | FK `users(id)`, nullable |
| `buyer_name` | `text` | Not null |
| `creator_id` | `uuid` | FK `users(id)`, not null |
| `amount_cents` | `bigint` | Not null, `>= 0` |
| `currency` | `text` | Not null, default `KES` |
| `fee_bps` | `integer` | Not null, default `100`, `0..10000` |
| `status` | `text` | Not null, `locked | completed | disputed` |
| `sub_status_label` | `text` | Not null, default `Funded` |
| `progress_percent` | `integer` | Not null, default `0`, `0..100` |
| `milestones_count` | `integer` | Not null, default `1` |
| `deposit_type` | `text` | Not null, default `Encrypted Ksh Escrow` |
| `inspection_window_days` | `integer` | Not null, `7 | 14 | 30` |
| `settlement_rail` | `text` | Not null |
| `delivery_label` | `text` | Nullable |
| `hero_image_url` | `text` | Nullable |
| `notes` | `text` | Nullable |
| `created_at` | `timestamptz` | Not null, `now()` |
| `updated_at` | `timestamptz` | Not null, `now()` |

### `escrow_members`

| Column | Type | Constraints |
| --- | --- | --- |
| `escrow_id` | `uuid` | FK `escrows(id)` on delete cascade |
| `user_id` | `uuid` | FK `users(id)` on delete cascade |
| `role` | `text` | `buyer | creator` |
| `created_at` | `timestamptz` | Not null, `now()` |
| PK | `(escrow_id, user_id)` | |

### `milestones`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `escrow_id` | `uuid` | FK on delete cascade |
| `position` | `integer` | Not null, `>= 1` |
| `title` | `text` | Not null |
| `subtitle` | `text` | Nullable |
| `amount_cents` | `bigint` | Not null, `>= 0` |
| `status` | `text` | `pending | submitted | verified | released` |
| `due_at` | `timestamptz` | Nullable |
| `verified_at` | `timestamptz` | Nullable |
| `created_at` | `timestamptz` | Not null, `now()` |
| Unique | `(escrow_id, position)` | |

### `escrow_events`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `escrow_id` | `uuid` | FK on delete cascade |
| `actor_user_id` | `uuid` | FK `users(id)` on delete set null, nullable |
| `type` | `text` | Not null |
| `actor_label` | `text` | Not null |
| `description` | `text` | Not null |
| `tone` | `text` | `primary | success | warning | danger | tertiary` |
| `created_at` | `timestamptz` | Not null, `now()` |

Event types:

- `escrow_locked`
- `terms_accepted`
- `delivery_verified`
- `funds_released`
- `dispute_opened`

### `payout_methods`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `user_id` | `uuid` | FK on delete cascade |
| `type` | `text` | `bank | crypto | paypal | wise | other` |
| `label` | `text` | Not null |
| `details` | `text` | Not null |
| `status` | `text` | Not null, default `Active` |
| `created_at` | `timestamptz` | Not null, `now()` |
| `updated_at` | `timestamptz` | Not null, `now()` |

### `activity_log`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `user_id` | `uuid` | FK on delete cascade |
| `escrow_id` | `uuid` | FK on delete cascade, nullable |
| `message` | `text` | Not null |
| `created_at` | `timestamptz` | Not null, `now()` |

Activity rows are written whenever an escrow is created or changes state. The API joins to `escrows` for status filters and display fields.

### `alerts`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `user_id` | `uuid` | FK on delete cascade |
| `title` | `text` | Not null |
| `description` | `text` | Not null |
| `target_screen` | `text` | Nullable |
| `escrow_id` | `uuid` | FK on delete set null, nullable |
| `read_at` | `timestamptz` | Nullable |
| `created_at` | `timestamptz` | Not null, `now()` |

### `counterparties`

Read-only aggregate for the account screen. It is derived from completed escrows, not stored as a separate entity in the MVP. If a dedicated relationship model is needed later, add a table rather than denormalizing further.

## Indexes

```sql
CREATE UNIQUE INDEX users_email_key ON users (lower(email));
CREATE UNIQUE INDEX users_account_id_key ON users (account_id);
CREATE UNIQUE INDEX sessions_token_hash_key ON sessions (token_hash);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);

CREATE UNIQUE INDEX escrows_transaction_code_key ON escrows (transaction_code);
CREATE INDEX escrows_creator_id_idx ON escrows (creator_id);
CREATE INDEX escrows_buyer_id_idx ON escrows (buyer_id);
CREATE INDEX escrows_status_created_at_idx ON escrows (status, created_at DESC);

CREATE INDEX escrow_members_user_id_idx ON escrow_members (user_id);

CREATE INDEX milestones_escrow_id_idx ON milestones (escrow_id);
CREATE UNIQUE INDEX milestones_escrow_position_key ON milestones (escrow_id, position);

CREATE INDEX escrow_events_escrow_created_idx ON escrow_events (escrow_id, created_at DESC);

CREATE INDEX payout_methods_user_id_idx ON payout_methods (user_id);

CREATE INDEX activity_log_user_created_idx ON activity_log (user_id, created_at DESC);
CREATE INDEX activity_log_escrow_idx ON activity_log (escrow_id);

CREATE INDEX alerts_user_unread_idx ON alerts (user_id, read_at);
CREATE INDEX alerts_created_at_idx ON alerts (created_at DESC);
```

Notes:

- `users.email` is stored lowercase, so a normal unique constraint is sufficient. A functional index is included for defense if a future migration stores mixed case.
- Search uses `ILIKE` on small data sets. Add `pg_trgm` GIN indexes when volume grows.
- No index on every foreign key by default; only the ones used by list/authorization queries.

## State machines

### Escrow

```mermaid
stateDiagram-v2
  [*] --> locked: create and fund
  locked --> completed: release by buyer
  locked --> disputed: dispute by either party
  completed --> [*]
  disputed --> [*]
```

- Release requires the `buyer` role and `confirmation === "RELEASE"`.
- Dispute requires any member and a non-empty reason.
- Verify delivery is allowed only while `locked`.
- `completed` and `disputed` are terminal in this MVP.
- Completion and dispute transitions run in a transaction with `SELECT ... FOR UPDATE`.

### Milestone

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> submitted
  submitted --> verified
  verified --> released
  released --> [*]
```

The MVP records verification at the escrow level and updates milestones best-effort. A later iteration should release individual milestones and tie settlement amounts to them.

## Transactions and locking

Every state-changing escrow action uses:

```mermaid
sequenceDiagram
  participant S as Service
  participant D as Postgres

  S->>D: BEGIN
  S->>D: SELECT escrow WHERE id = $1 FOR UPDATE
  S->>D: Verify membership and current status
  S->>D: UPDATE escrows
  S->>D: INSERT escrow_events
  S->>D: INSERT activity_log
  S->>D: COMMIT
```

This prevents two concurrent release/dispute requests from both succeeding. On error, the client rolls back and the error handler maps the failure.

Account creation also uses a transaction so the user, membership, and initial event are atomic with the new account.

## Money representation

- Store integer cents in `bigint`.
- Store the fee as basis points in `integer` (`100 = 1%`).
- Never use `float`, `real`, or `double precision` for money.
- Compute fees with integer math:

```ts
const feeCents = Math.round((amountCents * feeBps) / 10_000);
```

- Format in the client with `Intl.NumberFormat` or the existing `formatKsh` helper after dividing by 100.

## Migrations

- Location: `backend/src/db/migrations/*.sql`.
- Applied in filename order.
- Each file runs in its own transaction.
- `schema_migrations` stores the filename, checksum, and application time.
- The runner takes `pg_advisory_lock(721_001)` so concurrent deploys serialize.
- Migrations use the direct `DATABASE_URL_UNPOOLED` connection.
- Forward-only. To undo a change, add a new migration.

Command:

```bash
pnpm backend:db:migrate
```

## Seeding

`pnpm backend:db:seed` inserts a demo account and escrows if the demo email is absent. It is safe to rerun.

Seed contents:

- User: `julian@vance-creative.com` / `EscrowDemo!2026`.
- 5 escrows across `locked`, `completed`, and `disputed`.
- Memberships, milestones, timeline events, payout methods, alerts, and activity.
- Monthly overview is computed from these rows.

Do not run the seed in production with the default password.

## Neon notes

- Use the pooled connection for the API and the direct connection for migrations.
- Neon computes autosuspend after idle periods. The first request after suspension may take a few hundred milliseconds.
- Branches are copy-on-write. Create a branch per feature or preview environment:

```bash
neon checkout dev-escrow-api --create
neon env pull --file backend/.env
```

- Test migrations on a branch before applying them to production.
- The `neon` CLI can inspect query performance and table/index sizes without hand-written catalog queries.
