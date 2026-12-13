# Operations

This document covers deployment, environment configuration, Docker, and the production checklist for the Escrow app.

## Deployment shape

Single Node service. Express serves the built Vite SPA and the API on one origin. This is the simplest configuration for cookies, CORS, and environment handling. It works on Render, Railway, Fly, a VM, or Docker.

Build once, run everywhere:

```bash
pnpm build:all
pnpm start
```

`pnpm build:all` runs `pnpm build` (Vite SPA to `dist/`) and `pnpm backend:build` (TypeScript to `backend/dist/`). `pnpm start` runs `backend/dist/index.js`.

## Environment variables

Copy `backend/.env.example` to `backend/.env` and fill in real values. Never commit `backend/.env`.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `4000` | HTTP port |
| `DATABASE_URL` | Yes | - | Pooled Neon connection string |
| `DATABASE_URL_UNPOOLED` | No | `DATABASE_URL` | Direct string for migrations |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Comma-separated allowed browser origins |
| `NEON_AUTH_BASE_URL` | Yes | - | Neon Auth base URL ending with `/<db>/auth` |
| `NEON_AUTH_JWKS_URL` | No | `<base>/.well-known/jwks.json` | JWKS endpoint |
| `NEON_AUTH_ISSUER` | No | origin of base URL | JWT issuer |
| `NEON_AUTH_AUDIENCE` | No | origin of base URL | JWT audience |
| `AUTH_PROXY_TIMEOUT_MS` | No | `15000` | Neon Auth proxy timeout (ms) |
| `SERVE_STATIC` | No | `true` in production | Serve built SPA from Express |
| `STATIC_DIR` | No | `../dist` | Directory containing the built SPA |
| `TRUST_PROXY` | No | `false` | Trust `X-Forwarded-*` headers (only behind a reverse proxy) |
| `LOG_LEVEL` | No | `info` | Pino log level |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Rate-limit window (15 minutes) |
| `RATE_LIMIT_MAX` | No | `300` | Requests per window per IP |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Auth attempts per window per IP |

In production:
- Set `NODE_ENV=production`
- Set `CORS_ORIGIN` to your public application origin
- Set `TRUST_PROXY=true` only if behind a trusted reverse proxy
- Add your production domain to Neon Auth trusted origins

## Docker

### Dockerfile

```dockerfile
FROM node:26-alpine

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@12.4.1 --activate

# Copy workspace files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source
COPY . .

# Build frontend and backend
RUN pnpm build:all

# Production environment defaults
ENV NODE_ENV=production
ENV PORT=4000
ENV SERVE_STATIC=true

EXPOSE 4000

CMD ["pnpm", "start"]
```

### .dockerignore

```
node_modules
dist
backend/dist
.env
.env.local
*.log
.git
.github
```

### Build and run

```bash
docker build -t escrow .
docker run -p 4000:4000 \
  -e DATABASE_URL="..." \
  -e DATABASE_URL_UNPOOLED="..." \
  -e NEON_AUTH_BASE_URL="..." \
  -e CORS_ORIGIN="https://your-domain.com" \
  -e NODE_ENV=production \
  escrow
```

### Docker Compose (optional)

```yaml
services:
  escrow:
    build: .
    ports:
      - "4000:4000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${DATABASE_URL}
      - DATABASE_URL_UNPOOLED=${DATABASE_URL_UNPOOLED}
      - NEON_AUTH_BASE_URL=${NEON_AUTH_BASE_URL}
      - CORS_ORIGIN=${CORS_ORIGIN}
      - SERVE_STATIC=true
      - TRUST_PROXY=true
```

## Database setup

### Migrations

```bash
pnpm backend:db:migrate
```

Migrations apply in filename order inside a transaction with an advisory lock. They are forward-only; corrections are new migration files.

### Seeds

```bash
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

The domain seed inserts users, escrows, milestones, events, activity, payout methods, and alerts. The auth seed creates Neon Auth identities for demo users and marks them verified. Both are idempotent.

Do not run the auth seed against production. Remove demo accounts before public deployment.

## Production checklist

- [ ] Provision Neon project and enable Managed Better Auth (Better Auth provider)
- [ ] Configure email + password with `require_email_verification: true` and `email_verification_method: otp`
- [ ] Add production domain to Neon Auth trusted origins
- [ ] Configure custom SMTP if verification links are needed (shared mailer sends codes only)
- [ ] Set `CORS_ORIGIN` to the production application origin
- [ ] Set `NODE_ENV=production` and `SERVE_STATIC=true`
- [ ] Set `TRUST_PROXY=true` only if behind a reverse proxy
- [ ] Build: `pnpm build:all`
- [ ] Run migrations: `pnpm backend:db:migrate`
- [ ] Start: `pnpm start`
- [ ] Smoke test: `GET /api/health` returns `{"status":"ok","db":"up"}`
- [ ] Smoke test: sign in through `/api/auth/sign-in/email`, get JWT from `/api/auth/token`, call `GET /api/auth/me`
- [ ] Remove or rotate demo accounts
- [ ] Set up log aggregation and monitoring
- [ ] Set up database backups (Neon handles this automatically)
- [ ] Set up uptime monitoring on `/api/health`

## Logs

Pino structured logs are written to stdout. Each request includes a `requestId`. The `/api/health` endpoint is excluded from request logging to reduce noise.

## Graceful shutdown

The server listens for `SIGTERM` and `SIGINT`, closes the database pool, and stops accepting new connections. In container orchestration, allow at least 10 seconds for shutdown.

## Health checks

Use `GET /api/health` for load balancer and orchestration health checks. It verifies database connectivity and returns `200` when healthy, `503` otherwise.

## Backwards compatibility

The backend requires `NEON_AUTH_BASE_URL`. Tests set a fake value in `backend/tests/setup-env.ts`. The old custom auth service, password hashing, and session helpers have been removed. Local sessions no longer exist; Neon Auth owns all sessions.
