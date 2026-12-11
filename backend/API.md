# API Reference

Base URL: `/api`

All responses are JSON unless a download endpoint is called. Authentication uses the `escrow_session` httpOnly cookie, so browser clients must send `credentials: 'include'`.

- [Conventions](#conventions)
- [Health](#health)
- [Auth](#auth)
- [Overview](#overview)
- [Escrows](#escrows)
- [Activity](#activity)
- [Account](#account)
- [Alerts](#alerts)
- [Downloads](#downloads)
- [Error model](#error-model)

---

## Conventions

### Success envelope

Single resources:

```json
{ "data": { "id": "..." } }
```

Collections:

```json
{
  "data": [],
  "pagination": {
    "limit": 20,
    "offset": 0,
    "total": 12,
    "hasMore": false
  }
}
```

### Money

- All monetary values are integer **cents** in the `amountCents` field.
- `currency` is an ISO-style code, currently `KES`.
- The service fee is stored as basis points in `feeBps` (`100` = 1%).
- The client formats cents; the API never uses floats for money.

### Timestamps

ISO 8601 UTC strings, for example `2026-12-11T09:30:00.000Z`.

### Authentication

Protected routes require a valid session cookie. A missing or expired session returns:

```json
{
  "error": { "code": "UNAUTHENTICATED", "message": "Authentication required" },
  "requestId": "..."
}
```

### Validation

Invalid input returns `400 VALIDATION_ERROR` with field-level details:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "path": "password", "message": "Password must be at least 10 characters" }
    ]
  },
  "requestId": "..."
}
```

### Pagination

- `limit`: 1-100, default 20.
- `offset`: 0-10000, default 0.
- Ordering is newest first for MVP.
- Cursor pagination is a planned upgrade.

---

## Health

### `GET /api/health`

Public. No auth.

```json
{
  "data": {
    "status": "ok",
    "db": "up",
    "uptimeSeconds": 123.4,
    "version": "0.1.0"
  }
}
```

Returns `503` with `db: "down"` if Postgres is unreachable.

---

## Auth

### `POST /api/auth/register`

Public. Rate limited.

Request:

```json
{
  "email": "julian@vance-creative.com",
  "password": "a-long-password",
  "name": "Julian Vance"
}
```

Rules:

- `email`: valid email, normalized to lowercase.
- `password`: 10-128 characters.
- `name`: 1-120 characters.

Response `201`:

```json
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "julian@vance-creative.com",
      "name": "Julian Vance",
      "roleTitle": "Verified Escrow Member",
      "accountId": "TV-AB12CD34",
      "avatarUrl": null,
      "trustLevel": "Level 1 Verified Identity",
      "createdAt": "2026-12-11T09:30:00.000Z"
    }
  }
}
```

Sets the session cookie. A duplicate email returns `409 CONFLICT` without revealing whether the account exists beyond the conflict itself. (Registration inherently reveals it; login does not.)

### `POST /api/auth/login`

Public. Rate limited.

Request:

```json
{
  "email": "julian@vance-creative.com",
  "password": "a-long-password"
}
```

Response `200`: `{ "data": { "user": { ... } } }` and sets the session cookie.

Invalid credentials always return `401 INVALID_CREDENTIALS` with the same message.

### `POST /api/auth/logout`

Requires auth.

Response `204` and clears the cookie. The session row is deleted.

### `GET /api/auth/me`

Requires auth.

```json
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "julian@vance-creative.com",
      "name": "Julian Vance",
      "roleTitle": "Verified Creator & Escrow Member",
      "accountId": "TV-99482-JV",
      "avatarUrl": "/src/assets/images/avatar_julian_1796637066246.jpg",
      "trustLevel": "Level 3 Verified Identity",
      "createdAt": "2026-12-01T10:00:00.000Z"
    },
    "session": {
      "expiresAt": "2026-12-18T09:30:00.000Z"
    }
  }
}
```

---

## Overview

### `GET /api/overview`

Requires auth.

```json
{
  "data": {
    "activeVaults": 3,
    "activeTotalCents": 1425000,
    "completedVaults": 4,
    "settledTotalCents": 4800000,
    "monthly": [
      { "month": "Jul", "settledCents": 480000, "lockedCents": 0 },
      { "month": "Dec", "settledCents": 745000, "lockedCents": 1425000 }
    ],
    "recentActivity": [
      {
        "id": "uuid",
        "message": "TechCorp Inc. verified Milestone 2 for Mobile App UI Design System",
        "createdAt": "2026-12-11T07:30:00.000Z",
        "escrowId": "uuid"
      }
    ],
    "recentCompleted": []
  }
}
```

Monthly values are derived from `escrows.created_at` / `settlement_events`; exact aggregation may evolve without changing the outer shape.

---

## Escrows

### `GET /api/escrows`

Requires auth. Returns escrows where the caller is a buyer or creator.

Query parameters:

| Name | Type | Default | Notes |
| --- | --- | --- | --- |
| `status` | `all` \| `locked` \| `completed` \| `disputed` | `all` | Case-insensitive |
| `q` | string | - | Title, transaction code, or buyer name |
| `limit` | integer | `20` | 1-100 |
| `offset` | integer | `0` | 0-10000 |

Response:

```json
{
  "data": [
    {
      "id": "uuid",
      "transactionCode": "TV-8842",
      "title": "Custom Brand Identity Package",
      "detailTitle": "Custom Brand Identity & Design System",
      "buyerName": "Marcus Chen",
      "creatorName": "Julian Vance",
      "amountCents": 450000,
      "currency": "KES",
      "feeBps": 100,
      "status": "locked",
      "subStatusLabel": "Funded",
      "progressPercent": 75,
      "milestonesCount": 3,
      "depositType": "Encrypted Ksh Escrow",
      "inspectionWindowDays": 14,
      "settlementRail": "Verified Banking Partner",
      "deliveryLabel": "1% fee included",
      "heroImageUrl": "/src/assets/images/...",
      "createdAt": "2026-12-05T10:00:00.000Z",
      "updatedAt": "2026-12-11T09:00:00.000Z"
    }
  ],
  "pagination": { "limit": 20, "offset": 0, "total": 1, "hasMore": false }
}
```

### `POST /api/escrows`

Requires auth. Creates a funded (`locked`) vault for the caller as **creator**.

Request:

```json
{
  "title": "Custom Brand Identity Package",
  "buyerName": "Marcus Chen",
  "buyerEmail": "marcus@example.com",
  "fundingSource": "bank:chase:4821",
  "deliveryWindowDays": 14,
  "notes": "Two revision rounds included.",
  "items": [
    {
      "title": "Custom Brand Identity Package",
      "subtitle": "Vector source files included",
      "amountCents": 350000
    },
    {
      "title": "Animated Social Media Kit",
      "subtitle": "10 motion templates",
      "amountCents": 100000
    }
  ]
}
```

Rules:

- `items`: 1-20 line items, each `title` 1-200 chars and `amountCents` > 0.
- `deliveryWindowDays`: 7, 14, or 30.
- `buyerEmail` is optional. If a user exists, they become a buyer member. Otherwise the name is stored for display.
- Server computes `amountCents = sum(items)`, `feeBps = 100`, and a unique `transactionCode` (`TV-####`).
- Creates the creator membership, one milestone per item, and an initial `escrow_locked` event.

Response `201`: `{ "data": { ...escrow detail... } }`.

### `GET /api/escrows/:id`

Requires auth + membership.

```json
{
  "data": {
    "id": "uuid",
    "transactionCode": "TV-8842",
    "title": "Custom Brand Identity Package",
    "detailTitle": "Custom Brand Identity & Design System",
    "buyerName": "Marcus Chen",
    "creatorName": "Julian Vance",
    "amountCents": 450000,
    "currency": "KES",
    "feeBps": 100,
    "feeCents": 4500,
    "status": "locked",
    "subStatusLabel": "Funded",
    "progressPercent": 75,
    "milestonesCount": 3,
    "depositType": "Encrypted Ksh Escrow",
    "inspectionWindowDays": 14,
    "settlementRail": "Verified Banking Partner",
    "deliveryLabel": "1% fee included",
    "heroImageUrl": null,
    "notes": null,
    "createdAt": "2026-12-05T10:00:00.000Z",
    "updatedAt": "2026-12-11T09:00:00.000Z",
    "membership": { "role": "creator" },
    "milestones": [
      {
        "id": "uuid",
        "position": 1,
        "title": "Custom Brand Identity Package",
        "amountCents": 350000,
        "status": "verified",
        "dueAt": "2026-12-14T00:00:00.000Z",
        "verifiedAt": "2026-12-10T12:00:00.000Z"
      }
    ],
    "timeline": [
      {
        "id": "uuid",
        "type": "delivery_verified",
        "actorLabel": "Marcus Chen verified",
        "description": "Mutual delivery milestone inspection confirmed",
        "tone": "success",
        "createdAt": "2026-12-11T09:00:00.000Z"
      }
    ]
  }
}
```

### `POST /api/escrows/:id/verify-delivery`

Requires auth + membership. Vault must be `locked`.

Request (optional):

```json
{ "milestoneId": "uuid", "note": "All source files received." }
```

Response `200`: updated escrow detail. Appends an `escrow_events` row and advances `progressPercent` by 15, capped at 100.

### `POST /api/escrows/:id/release`

Requires auth + **buyer** membership. Vault must be `locked`.

Request:

```json
{ "confirmation": "RELEASE" }
```

The exact string `RELEASE` is required to prevent accidental settlement.

Response `200`: updated escrow detail. Sets `status = completed`, `subStatusLabel = Settled`, `progressPercent = 100`, appends a settlement event, and writes activity.

### `POST /api/escrows/:id/dispute`

Requires auth + membership. Vault must be `locked`.

Request:

```json
{ "reason": "Deliverables do not match the agreed scope." }
```

`reason`: 3-1000 characters.

Response `200`: updated escrow detail. Sets `status = disputed`, `subStatusLabel = Under Review`, appends a danger event, and writes activity.

### `GET /api/escrows/:id/audit`

Requires auth + membership.

Returns the audit payload. Add `?download=1` to send it as an attachment.

```json
{
  "data": {
    "exportedAt": "2026-12-11T09:30:00.000Z",
    "transactionCode": "TV-8842",
    "title": "Custom Brand Identity Package",
    "status": "locked",
    "buyerName": "Marcus Chen",
    "creatorName": "Julian Vance",
    "amountCents": 450000,
    "currency": "KES",
    "feeBps": 100,
    "feeCents": 4500,
    "depositType": "Encrypted Ksh Escrow",
    "inspectionWindowDays": 14,
    "settlementRail": "Verified Banking Partner",
    "timeline": []
  }
}
```

---

## Activity

### `GET /api/activity`

Requires auth. Returns activity for escrows the caller belongs to.

Query parameters:

| Name | Type | Default |
| --- | --- | --- |
| `status` | `all` \| `locked` \| `completed` \| `disputed` | `all` |
| `q` | string | - |
| `mineOnly` | boolean | `false` |
| `limit` | integer | `20` |
| `offset` | integer | `0` |

```json
{
  "data": [
    {
      "id": "uuid",
      "message": "Marcus Chen locked Ksh 4,500.00 in encrypted deposit",
      "createdAt": "2026-12-05T10:00:00.000Z",
      "escrowId": "uuid",
      "transactionCode": "TV-8842",
      "status": "locked"
    }
  ],
  "pagination": { "limit": 20, "offset": 0, "total": 1, "hasMore": false }
}
```

### `GET /api/activity/export.csv`

Requires auth. Same filters as `/api/activity`. Returns `text/csv` with a download filename.

Columns: transaction ID, title, buyer, creator, amount, fee, status, delivery info.

---

## Account

### `GET /api/account`

Requires auth.

```json
{
  "data": {
    "user": { "...": "..." },
    "stats": {
      "activeVaults": 3,
      "activeTotalCents": 1425000,
      "completedVaults": 4,
      "settledTotalCents": 4800000,
      "disputeRate": 0,
      "avgReleaseDays": 1.2,
      "rating": 99
    },
    "payoutMethods": [],
    "counterparties": [],
    "securityActivity": []
  }
}
```

### `PATCH /api/account`

Requires auth.

Request (all fields optional, at least one required):

```json
{
  "name": "Julian Vance",
  "roleTitle": "Creative Director",
  "avatarUrl": "https://example.com/avatar.jpg"
}
```

Email changes are intentionally excluded until a verification flow exists.

Response `200`: `{ "data": { "user": { ... } } }`.

### `GET /api/account/payout-methods`

Requires auth.

### `POST /api/account/payout-methods`

Requires auth.

```json
{
  "type": "bank",
  "label": "Chase Bank Checking",
  "details": "Ending in ••4821"
}
```

Allowed `type`: `bank`, `crypto`, `paypal`, `wise`, `other`.

Response `201`: `{ "data": { "payoutMethod": { ... } } }`.

### `DELETE /api/account/payout-methods/:id`

Requires auth and ownership. Returns `204`.

### `GET /api/account/security-activity`

Requires auth. Returns the caller's security activity feed.

---

## Alerts

### `GET /api/alerts`

Requires auth.

Query: `unreadOnly=true|false` (default `false`).

```json
{
  "data": [
    {
      "id": "uuid",
      "title": "Delivery verification due",
      "description": "3 active escrow vaults require mutual confirmation.",
      "targetScreen": "activity",
      "escrowId": null,
      "readAt": null,
      "createdAt": "2026-12-11T07:00:00.000Z"
    }
  ]
}
```

### `POST /api/alerts/:id/read`

Requires auth and ownership. Returns `204`.

### `POST /api/alerts/read-all`

Requires auth. Returns `{ "data": { "updated": 3 } }`.

---

## Downloads

| Endpoint | Content type | Notes |
| --- | --- | --- |
| `GET /api/escrows/export.csv` | `text/csv` | Same filters as `/api/escrows` |
| `GET /api/activity/export.csv` | `text/csv` | Same filters as `/api/activity` |
| `GET /api/escrows/:id/audit?download=1` | `application/json` | Attachment filename `escrow-audit-tv-8842.json` |

CSV escaping follows RFC 4180: fields containing commas, quotes, or newlines are quoted, and quotes are doubled.

---

## Error model

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "Escrow is already settled",
    "details": null
  },
  "requestId": "0f3c2a6e-..."
}
```

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Invalid body, params, or query |
| 401 | `UNAUTHENTICATED` | No valid session |
| 401 | `INVALID_CREDENTIALS` | Login failed |
| 403 | `FORBIDDEN` | Not allowed for this role |
| 404 | `NOT_FOUND` | Route or resource not found |
| 409 | `CONFLICT` | Duplicate or invalid state transition |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected failure |
| 503 | `DATABASE_UNAVAILABLE` | Health check failed |

Rate-limit responses include `Retry-After` and standard `RateLimit-*` headers.
