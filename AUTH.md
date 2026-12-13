# Authentication

This document explains how authentication works in the Escrow app, how to set it up, and what to change for production.

## Provider

Authentication is managed by Neon Managed Better Auth (email + password). Neon Auth owns users, password hashes, sessions, and verification tokens. The Escrow API verifies EdDSA JWTs issued by Neon Auth and links Better Auth identities to local user rows.

## Provisioned state

| Setting | Value |
| --- | --- |
| Provider | Better Auth |
| Application name | Escrow |
| Database | neondb |
| Auth base URL | https://ep-hidden-band-av2zg5mr.neonauth.c-11.us-east-1.aws.neon.tech/neondb/auth |
| JWKS URL | .../auth/.well-known/jwks.json |
| Email/password | enabled |
| Email verification method | otp (6-digit code) |
| Require email verification | true |
| Auto sign in after verification | true |
| Send verification email on sign up | true |
| Send verification email on sign in | true |
| Revoke sessions on password reset | true |
| Trusted origins | http://localhost:3000, http://localhost:4000, http://127.0.0.1:3000 |

## Auth flows

All auth endpoints are proxied through Express at `/api/auth/*` so the Neon Auth session cookie stays first-party. The API itself accepts `Authorization: Bearer <JWT>`.

### Sign up

1. Client POSTs to `/api/auth/sign-up/email` with `name`, `email`, `password`.
2. Neon Auth creates the user and account, then sends a verification OTP by email.
3. The user receives a 6-digit code.
4. Client POSTs to `/api/auth/email-otp/verify-email` with `email` and `otp`.
5. On success, the user is signed in automatically and the session cookie is set.

### Sign in

1. Client POSTs to `/api/auth/sign-in/email` with `email` and `password`.
2. Neon Auth verifies the password and sets the session cookie.
3. Client GETs `/api/auth/token` to obtain the EdDSA JWT.
4. Client sends `Authorization: Bearer <JWT>` on API requests.

### Email verification (resend)

If the user has not yet verified, client POSTs to `/api/auth/email-otp/send-verification-otp` with `email` and `type: "email-verification"`, then enters the code at `/api/auth/email-otp/verify-email`.

### Password reset

1. Client POSTs to `/api/auth/request-password-reset` with `email` and `redirectTo`.
2. Neon Auth sends a reset link to the email.
3. User opens the link and client POSTs to `/api/auth/reset-password` with `token` and `newPassword`.
4. Neon Auth revokes all sessions for the user and saves the new password.

### Sign out

Client POSTs to `/api/auth/sign-out`. Neon Auth clears the session cookie. The client also clears its JWT cache and local state.

## How the API trusts Neon Auth

1. `backend/src/lib/neon-auth.ts` creates a JWKS-backed verifier using `jose`.
2. Only `EdDSA` is accepted. Symmetric algorithms (HS256) are explicitly rejected, preventing a public key from being used as an HMAC secret.
3. The verifier checks issuer and audience against the Neon Auth origin.
4. `backend/src/middleware/auth.ts` extracts the bearer token, verifies it, and requires `emailVerified: true`.
5. `backend/src/modules/auth/identity.service.ts` links the JWT `sub` to a local `users` row by `auth_user_id`, or by email for existing seeded users.
6. `req.auth.user` is attached to the request for downstream route handlers.

## Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NEON_AUTH_BASE_URL` | Yes | - | Neon Auth base URL ending with `/<db>/auth` |
| `NEON_AUTH_JWKS_URL` | No | `<base>/.well-known/jwks.json` | JWKS endpoint |
| `NEON_AUTH_ISSUER` | No | origin of base URL | JWT issuer |
| `NEON_AUTH_AUDIENCE` | No | origin of base URL | JWT audience |
| `AUTH_PROXY_TIMEOUT_MS` | No | `15000` | Upstream proxy timeout |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Allowed browser origins |

## Demo accounts

The auth seed creates four verified demo accounts. All share the same demo password.

```
email:                   julian@vance-creative.com
email:                   marcus@northstar.studio
email:                   amara@lagosforge.co
email:                   daniel@kineticlabs.io
password (all accounts): EscrowDemo!2026
```

Change or remove these accounts before any public deployment. Never run the auth seed against production.

## Production considerations

### Custom SMTP

The shared Neon mailer supports verification codes and password reset links. It does not support verification links. To use verification links instead of codes, or to send email from your own domain, configure a custom SMTP provider (Resend, Postmark, SendGrid, etc.) in Neon Console. Document the SMTP host, port, user, and password as deployment inputs.

### Trusted domains

Add your production domain to Neon Auth trusted origins and to `CORS_ORIGIN` in the backend environment. Do not allow wildcard origins.

### Cookie behavior

The Neon Auth session cookie is `Secure`, `SameSite=None`, and `Partitioned`. It works cross-origin when the SPA and API are on different domains. When served from one origin in production, the cookie is first-party by default.

### JWT rotation

Neon Auth rotates signing keys. The API verifies against the JWKS endpoint, which always returns the current keys. No key management is required on the API side.

### Rate limiting

Auth routes are rate limited (`AUTH_RATE_LIMIT_MAX`, default 20 per 15-minute window) in addition to the general rate limit (`RATE_LIMIT_MAX`, default 300).

## Local development

```bash
pnpm backend:db:migrate
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

The auth seed signs up each demo user in Neon Auth and marks them `emailVerified`. It links the Neon Auth identity to the local user row by email.

If you need to re-seed auth after the users already exist, the seed handles `409` / `422` responses as "already exists" and continues.
