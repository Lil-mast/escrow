# Database

This document describes the Escrow database schema, migrations, seed data, and Neon-specific notes.

## Schema overview

```mermaid
erDiagram
    users ||--o{ escrow_members : "has"
    users ||--o{ payout_methods : "has"
    users ||--o{ activity_log : "creates"
    users ||--o{ alerts : "receives"
    users }o--|| neon_auth.user : "linked via auth_user_id"
    escrows ||--o{ escrow_members : "has"
    escrows ||--o{ milestones : "contains"
    escrows ||--o{ escrow_events : "log"
    escrows ||--o{ activity_log : "references"
    escrow_members }o--|| users : "member"
    milestones }o--|| escrows : "belongs to"
    escrow_events }o--|| escrows : "belongs to"
    payout_methods }o--|| users : "belongs to"
    activity_log }o--|| users : "created by"
    alerts }o--|| users : "belongs to"

    neon_auth.user ||--o{ neon_auth.session : "has"
    neon_auth.user ||--o{ neon_auth.account : "has"
    neon_auth.user ||--o{ neon_auth.verification : "has"
```

## Tables

### users

Local escrow profile table. Authentication is owned by Neon Auth; this table links to a Better Auth identity via `auth_user_id`.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `auth_user_id` | uuid | Links to `neon_auth.user.id` |
| `email` | text | Unique, lowercased |
| `name` | text | Display name |
| `role_title` | text | User's role |
| `account_id` | text | Unique account reference (e.g. TV-99482-JV) |
| `avatar_url` | text | Profile image URL |
| `trust_level` | text | Trust level label |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### escrow_members

Join table linking users to escrows with a role.

| Column | Type | Notes |
| --- | --- | --- |
| `escrow_id` | uuid | References `escrows.id` |
| `user_id` | uuid | References `users.id` |
| `role` | text | `buyer` or `creator` |
| `created_at` | timestamptz | |

Primary key: `(escrow_id, user_id)`.

### escrows

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `transaction_code` | text | Unique (e.g. TV-8842) |
| `title` | text | |
| `detail_title` | text | |
| `buyer_id` | uuid | References `users.id`, nullable |
| `buyer_name` | text | |
| `creator_id` | uuid | References `users.id` |
| `amount_cents` | bigint | |
| `currency` | text | Default `KES` |
| `fee_bps` | integer | Default 100 (1%) |
| `status` | text | `locked`, `completed`, `disputed` |
| `sub_status_label` | text | |
| `progress_percent` | integer | 0-100 |
| `milestones_count` | integer | |
| `deposit_type` | text | |
| `inspection_window_days` | integer | 7, 14, or 30 |
| `settlement_rail` | text | |
| `delivery_label` | text | |
| `hero_image_url` | text | |
| `notes` | text | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### milestones

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `escrow_id` | uuid | References `escrows.id` |
| `position` | integer | |
| `title` | text | |
| `subtitle` | text | |
| `amount_cents` | bigint | |
| `status` | text | `pending`, `submitted`, `verified`, `released` |
| `due_at` | timestamptz | |
| `verified_at` | timestamptz | |
| `created_at` | timestamptz | |

### escrow_events

Audit timeline entries.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `escrow_id` | uuid | References `escrows.id` |
| `actor_user_id` | uuid | References `users.id`, nullable |
| `type` | text | `escrow_locked`, `delivery_verified`, `funds_released`, `dispute_opened`, `terms_accepted` |
| `actor_label` | text | |
| `description` | text | |
| `tone` | text | `primary`, `success`, `warning`, `danger`, `tertiary` |
| `created_at` | timestamptz | |

### payout_methods

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `user_id` | uuid | References `users.id` |
| `type` | text | `bank`, `crypto`, `paypal`, `wise`, `other` |
| `label` | text | |
| `details` | text | |
| `status` | text | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### activity_log

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `user_id` | uuid | References `users.id` |
| `escrow_id` | uuid | References `escrows.id`, nullable |
| `message` | text | |
| `created_at` | timestamptz | |

### alerts

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `user_id` | uuid | References `users.id` |
| `title` | text | |
| `description` | text | |
| `target_screen` | text | |
| `escrow_id` | uuid | References `escrows.id`, nullable |
| `read_at` | timestamptz | Nullable |
| `created_at` | timestamptz | |

### neon_auth schema

Owned by Neon Managed Better Auth. Tables include `user`, `session`, `account`, `verification`, `jwks`. The API reads `neon_auth.session` for security activity and verifies JWTs against `neon_auth.jwks`.

## Migrations

Migration runner: `src/db/migrate.ts`.

- `001_init.sql` - initial schema
- `002_neon_auth.sql` - adds `auth_user_id` to `users`, drops `sessions` table, removes `password_hash`

Migrations apply in filename order inside a transaction with an advisory lock. Forward-only; corrections are new migration files.

```bash
pnpm backend:db:migrate
```

## Seeds

- `db/seed.ts` - idempotent domain seed (users, escrows, milestones, events, activity, payout methods, alerts)
- `db/seed-auth.ts` - creates Neon Auth identities for demo users and marks them verified

```bash
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

## Neon notes

- Application traffic uses the pooled connection string (`-pooler` host).
- Migrations and seeds use the direct connection string (`DATABASE_URL_UNPOOLED`).
- The `neon_auth` schema is managed by Neon Auth; do not modify its tables directly.
- `neon_auth.session` column names are camelCase and must be quoted in SQL (e.g. `"emailVerified"`, `"userId"`).
