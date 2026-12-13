# Verification

This document records commands run, test results, and smoke-test evidence for the Escrow backend.

## Test suite

4 test files, 20 tests total:

| File | Tests | Description |
| --- | --- | --- |
| `api.test.ts` | 3 | API edge behavior (401, 404, request IDs) |
| `lib.test.ts` | 10 | Bearer tokens, CSV, pagination |
| `security.test.ts` | 7 | EdDSA token verification security |
| `authorization.test.ts` | 3 | Cross-user and role authorization |

Run with:

```bash
pnpm backend:test
```

### Security tests (7)

1. Accepts a valid EdDSA token and returns identity claims
2. Rejects a token with a tampered signature
3. Rejects an expired token
4. Rejects a token from the wrong issuer or audience
5. Rejects an HS256 token even if it uses public key material
6. Rejects a valid token whose email is not verified (403 EMAIL_NOT_VERIFIED)

### Authorization tests (3)

1. Returns 404 when the caller is not a member of the escrow
2. Returns 404 for a malformed escrow id without querying the database
3. Blocks a creator from releasing funds that only the buyer may release (403 FORBIDDEN)

## Lint

```bash
pnpm backend:lint
```

TypeScript strict type-check passes with no errors.

## Build

```bash
pnpm backend:build
```

TypeScript compiles cleanly to `backend/dist/`.

## Migration

```bash
pnpm backend:db:migrate
```

Result:

```
skip    001_init.sql
applied 002_neon_auth.sql
migrations up to date
```

## Seed

```bash
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

Result:

```
seed complete
demo login: julian@vance-creative.com / EscrowDemo!2026
auth seed complete
demo login: julian@vance-creative.com / EscrowDemo!2026
```

## Neon Auth provisioning

Provisioned via Neon MCP:

```
provision_neon_auth:
  auth_provider: better_auth
  database_name: neondb

Auth base URL: https://ep-hidden-band-av2zg5mr.neonauth.c-11.us-east-1.aws.neon.tech/neondb/auth
JWKS URL: .../auth/.well-known/jwks.json

Config:
  email_and_password.enabled: true
  email_verification_method: otp
  require_email_verification: true
  auto_sign_in_after_verification: true
  send_verification_email_on_sign_up: true
  send_verification_email_on_sign_in: true
  revoke_sessions_on_password_reset: true

Trusted origins:
  http://localhost:3000
  http://localhost:4000
  http://127.0.0.1:3000
```

## Auth flow verification (curl)

### Sign up

```
POST /sign-up/email
{"name":"Auth Probe","email":"auth-probe-...@example.com","password":"..."}
→ 200, emailVerified: false
```

### Mark verified (dev only)

```sql
UPDATE neon_auth."user" SET "emailVerified" = true WHERE lower(email) = lower(...)
```

### Sign in

```
POST /sign-in/email
{"email":"...","password":"..."}
→ 200, set-cookie: __Secure-neon-auth.session_token=...
```

### Get session

```
GET /get-session
→ 200, set-auth-jwt: <EdDSA JWT>
```

### Get token

```
GET /token
→ 200, {"token":"<EdDSA JWT>"}
```

### Request password reset

```
POST /request-password-reset
{"email":"...","redirectTo":"http://localhost:3000/reset-password"}
→ 200
```

### Send verification OTP

```
POST /email-otp/send-verification-otp
{"email":"...","type":"email-verification"}
→ 200, {"success":true}
```

## API smoke test (via Express proxy)

All tested against `http://localhost:4000`:

| Endpoint | Method | Auth | Status |
| --- | --- | --- | --- |
| `/api/health` | GET | none | 200 `{"status":"ok","db":"up"}` |
| `/api/auth/sign-in/email` | POST | none | 200 |
| `/api/auth/token` | GET | cookie | 200 JWT |
| `/api/auth/me` | GET | bearer JWT | 200 user profile |
| `/api/escrows?limit=2` | GET | bearer JWT | 200 escrow list |
| `/api/overview` | GET | bearer JWT | 200 overview data |

## Production smoke test

Built and ran in production mode:

```bash
pnpm build:all
NODE_ENV=production SERVE_STATIC=true node backend/dist/index.js
```

Results:

- `GET /` → 200 (SPA served, 1382 bytes)
- `GET /api/health` → 200 `{"status":"ok","db":"up"}`
- `POST /api/auth/sign-in/email` → 200 (demo credentials)
- `GET /api/auth/token` → 200 (EdDSA JWT)
- `GET /api/auth/me` → 200 (bearer JWT)
- `GET /api/escrows?limit=3` → 200 (bearer JWT)

## Cleanup

Removed temporary auth-probe user:

```sql
DELETE FROM neon_auth."user" WHERE lower(email) = lower('auth-probe-...@example.com')
```

## Notes

- Backend `.env` contains real Neon credentials and is git-ignored
- Demo accounts should be removed or rotated before public deployment
- The shared Neon mailer sends verification codes (not links); custom SMTP is the production path to verification links
