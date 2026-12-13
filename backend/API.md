# API reference

This document describes the Express API contracts. All routes are under `/api`. The API returns JSON with a consistent error shape.

## Base URL

Development: `http://localhost:4000/api`
Production: the same origin as the SPA (Express serves both).

## Authentication

API requests use `Authorization: Bearer <JWT>`. The JWT is obtained from `GET /api/auth/token`, which mints an EdDSA JWT from the Neon Auth session cookie. The client caches the JWT until shortly before expiry.

Unauthenticated requests receive `401 UNAUTHENTICATED`. Requests with an unverified email receive `403 EMAIL_NOT_VERIFIED`.

## Error model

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
| `CONFLICT` | 409 | Conflict (e.g. duplicate) |
| `AUTH_UPSTREAM_ERROR` | 502 | Neon Auth unavailable |
| `REQUEST_FAILED` | 500 | Unexpected server error |

## Auth routes (`/api/auth/*`)

These routes are proxied to Neon Auth through Express. Request bodies and responses follow the Neon Auth API.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/sign-up/email` | Create account with email + password |
| `POST` | `/auth/sign-in/email` | Sign in with email + password |
| `POST` | `/auth/sign-out` | Sign out and clear session |
| `GET` | `/auth/get-session` | Get current session |
| `GET` | `/auth/token` | Get EdDSA JWT for API bearer |
| `POST` | `/auth/email-otp/send-verification-otp` | Send verification code |
| `POST` | `/auth/email-otp/verify-email` | Verify email with code |
| `POST` | `/auth/request-password-reset` | Request password reset link |
| `POST` | `/auth/reset-password` | Reset password with token |

### Local `GET /api/auth/me`

Returns the local profile for the authenticated Neon Auth identity:

```json
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "julian@vance-creative.com",
      "name": "Julian Vance",
      "roleTitle": "Verified Creator & Escrow Member",
      "accountId": "TV-99482-JV",
      "avatarUrl": null,
      "trustLevel": "Level 3 Verified Identity",
      "createdAt": "2026-12-11T..."
    },
    "session": {
      "expiresAt": "2026-12-18T..."
    }
  }
}
```

## Health

### GET /api/health

```json
{
  "data": {
    "status": "ok",
    "db": "up",
    "uptimeSeconds": 6.5,
    "version": "0.1.0"
  }
}
```

Returns `503` if the database is unreachable.

## Escrows

### GET /api/escrows

List escrows for the authenticated user.

Query parameters:

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| `status` | `all` \| `locked` \| `completed` \| `disputed` | `all` | Filter by status |
| `q` | string | - | Search title, transaction code, buyer name |
| `limit` | number | 20 | Page size (max 100) |
| `offset` | number | 0 | Page offset |

Response:

```json
{
  "data": [...escrow summaries...],
  "pagination": {
    "limit": 20,
    "offset": 0,
    "total": 45,
    "hasMore": true
  }
}
```

### POST /api/escrows

Create and fund a new escrow vault. Body:

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | string | no | Vault title (defaults to first item title) |
| `buyerName` | string | yes | Buyer full name |
| `buyerEmail` | string | no | Invite a buyer by email |
| `creatorEmail` | string | no | Invite a creator by email (buyer-funded flow) |
| `fundingSource` | string | no | Payment rail description |
| `deliveryWindowDays` | 7 \| 14 \| 30 | yes | Inspection window |
| `notes` | string | no | Transaction notes |
| `items` | array | yes | 1-20 line items |

Each item: `{ title, subtitle?, amountCents }`.

Response: `201` with the escrow detail.

### GET /api/escrows/:id

Get a single escrow with milestones, timeline, and membership. Requires membership.

### POST /api/escrows/:id/verify-delivery

Record delivery verification. Body: `{ milestoneId?, note? }`. Requires membership.

### POST /api/escrows/:id/release

Release funds. Body: `{ confirmation: "RELEASE" }`. Requires buyer role.

### POST /api/escrows/:id/dispute

Open a dispute. Body: `{ reason }` (3-1000 chars). Requires membership.

### GET /api/escrows/:id/audit

Get the audit trail as JSON. Add `?download=1` to receive a file download.

### GET /api/escrows/export.csv

Export all escrows as CSV. Supports the same `status` and `q` query parameters as list.

## Escrow detail shape

```json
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
  "feeCents": 4500,
  "status": "locked",
  "subStatusLabel": "Funded",
  "progressPercent": 75,
  "milestonesCount": 3,
  "depositType": "Encrypted Ksh Escrow",
  "inspectionWindowDays": 14,
  "settlementRail": "Verified Banking Partner",
  "deliveryLabel": "1% fee included · 14 day window",
  "heroImageUrl": null,
  "createdAt": "...",
  "updatedAt": "...",
  "notes": "...",
  "membership": { "role": "creator" },
  "milestones": [
    {
      "id": "uuid",
      "position": 1,
      "title": "Discovery & Brand Strategy",
      "subtitle": "Workshop and positioning",
      "amountCents": 150000,
      "status": "verified",
      "dueAt": "...",
      "verifiedAt": "..."
    }
  ],
  "timeline": [
    {
      "id": "uuid",
      "type": "escrow_locked",
      "actorLabel": "Marcus Chen",
      "description": "...",
      "tone": "primary",
      "createdAt": "..."
    }
  ]
}
```

## Overview

### GET /api/overview

```json
{
  "data": {
    "activeVaults": 3,
    "activeTotalCents": 905000,
    "completedVaults": 1,
    "settledTotalCents": 320000,
    "monthly": [
      { "month": "Jul", "settledCents": 48000, "lockedCents": 0 }
    ],
    "recentActivity": [
      { "id": "...", "message": "...", "createdAt": "...", "escrowId": null }
    ],
    "recentCompleted": [...]
  }
}
```

## Account

### GET /api/account

Returns profile, stats, payout methods, counterparties, and security activity.

### PATCH /api/account

Update profile. Body: `{ name?, roleTitle? }`. Email is managed by Neon Auth and cannot be changed here.

### GET /api/account/payout-methods

List payout methods.

### POST /api/account/payout-methods

Add a payout method. Body: `{ type, label, details }`. Type: `bank`, `crypto`, `paypal`, `wise`, `other`.

### DELETE /api/account/payout-methods/:id

Remove a payout method.

### GET /api/account/security-activity

List Neon Auth sessions for the user as security activity (signed-in events).

## Activity

### GET /api/activity

Activity ledger is derived from escrow data and activity log entries. The frontend filters and searches client-side.

## Alerts

### GET /api/alerts

Query: `?unreadOnly=true` to get only unread alerts.

### POST /api/alerts/read-all

Mark all alerts as read.

### POST /api/alerts/:id/read

Mark one alert as read.

## Rate limits

| Scope | Limit | Window |
| --- | --- | --- |
| General API | 300 | 15 minutes |
| Auth routes | 20 | 15 minutes |

Rate limit headers are returned on every response.
