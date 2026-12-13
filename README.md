# Escrow

A full-stack escrow and milestone settlement platform. Buyers lock funds in a vault, creators submit milestone proof, and either party can verify delivery, release settlement, or freeze the transaction in a dispute.

Authentication is powered by Neon Managed Better Auth (email + password). The React client talks to an Express API on one origin, and Express serves the built SPA in production.

## Status

Working MVP. Money movement, KYC, and real settlement rails are simulated. Do not use this app to move real money. See [ARCHITECTURE.md](./ARCHITECTURE.md), [AUTH.md](./AUTH.md), [API.md](./API.md), and [OPERATIONS.md](./OPERATIONS.md).

## Features

- Landing page with hero, escrow lifecycle stages, fee calculator, use-case grid, testimonials, FAQ, contact form, and legal modals
- Escrow dashboard with active, completed, and disputed tabs, search, volume summaries, and CSV export
- Overview dashboard with portfolio totals, monthly settled/locked chart, recent completed vaults, counterparties, and activity feed
- Escrow details with milestone progress, verification timeline, delivery verification, fund release, dispute filing, and JSON audit-trail export
- Fund deposit flow with editable line items, buyer/creator assignment, funding source, delivery window, notes, 1 percent fee calculation, terms acceptance, and a generated vault ID
- Activity ledger with status filters, search, my-escrows-only toggle, and CSV export
- Account area with verified profile editing, payout methods, counterparties, security activity, certificate modal, and sign out
- Command-style search in the app bar across vault IDs, titles, buyers, and creators
- Notification center with unread state and deep links into vaults
- Toast notifications for user actions
- Responsive layout with desktop sidebar and mobile slide-over navigation
- Reduced-motion support and visible focus styles
- Backend API with Neon Auth authentication, membership authorization, escrow lifecycle endpoints, account and payout methods, activity, alerts, CSV and audit exports, SQL migrations, and demo seed data
- Single Node service serving both the built Vite SPA and the API on one origin

## Screens

| Screen | Route ID | Description |
| --- | --- | --- |
| Landing | landing | Public marketing page and product tour |
| Sign in | sign-in | Sign in, sign up, email verification, and password reset |
| Escrows | escrows | Vault portfolio with status tabs and search |
| Overview | overview | Portfolio analytics and activity summary |
| Escrow details | escrow-details | Single-vault timeline and settlement actions |
| Fund deposit | fund-deposit | Create and fund a new escrow vault |
| Activity | activity | Full activity ledger and exports |
| Account | account | Profile, payout methods, and counterparties |
| Reset password | reset-password | Password reset from an emailed link |

Navigation is state-based rather than URL-based. The current screen is stored in React context.

## Tech stack

- React 19 with TypeScript
- Vite 8 for development and production builds
- Tailwind CSS v4 with a custom design token layer
- Express 5 with TypeScript ESM in `backend/`
- Neon Postgres through `pg`, with SQL migrations and seed data
- Neon Managed Better Auth (email + password) for authentication
- `jose` for EdDSA JWT verification
- Zod, Pino, Helmet, CORS, and express-rate-limit

## Quick start

From the repository root:

```bash
pnpm install
```

### Backend

```bash
cp backend/.env.example backend/.env
```

Fill in `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, and `CORS_ORIGIN` in `backend/.env`.

```bash
pnpm backend:db:migrate
pnpm backend:db:seed
pnpm backend:db:seed:auth
```

The auth seed creates four verified demo accounts. Demo login:

```
email:    julian@vance-creative.com
password: EscrowDemo!2026
```

Change or remove these accounts before any public deployment.

Start the API:

```bash
pnpm backend:dev
```

The API listens on `http://localhost:4000`.

### Frontend

```bash
pnpm dev
```

The SPA runs on `http://localhost:3000` and proxies `/api` to `http://localhost:4000`.

### Production

```bash
pnpm build:all
pnpm start
```

Express serves the built SPA and the API on one origin. See [OPERATIONS.md](./OPERATIONS.md) for deployment details.

## Documentation

- [README.md](./README.md) - overview, features, quick start
- [ARCHITECTURE.md](./ARCHITECTURE.md) - system architecture and request lifecycle
- [AUTH.md](./AUTH.md) - Neon Managed Better Auth setup and flows
- [API.md](./API.md) - endpoint contracts and error model
- [OPERATIONS.md](./OPERATIONS.md) - deployment, environment, Docker, production checklist

## License

MIT. See [LICENSE](./LICENSE).
