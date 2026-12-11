# Escrow

A full-stack escrow and milestone settlement platform. Buyers lock funds in a vault, creators submit milestone proof, and either party can verify delivery, release settlement, or freeze the transaction in a dispute.

The interface is a single-page React application with a warm, editorial design system. The API lives in `backend/`, an Express service backed by Neon Postgres. The React app is still local-first and uses `localStorage`; wiring it to the API is the next step.

> **Status:** Working MVP. The backend is implemented, migrated, seeded, and tested. The front end still uses demo data, and money movement, KYC, and settlement rails remain simulated. Do not use this app to move real money. See [ARCHITECTURE.md](./ARCHITECTURE.md) and [backend/README.md](./backend/README.md).

---

## Features

- **Landing page** with hero, interactive escrow lifecycle stages, fee calculator, vault settings simulator, use-case grid, testimonials, FAQ, contact form, and legal modals.
- **Escrow dashboard** with active, completed, and disputed tabs, search, volume summaries, and CSV export.
- **Overview dashboard** with portfolio totals, monthly settled/locked chart, recent completed vaults, counterparties, and activity feed.
- **Escrow details** with milestone progress, verification timeline, delivery verification, fund release, dispute filing, and JSON audit-trail export.
- **Fund deposit flow** with editable line items, buyer/creator assignment, funding source, delivery window, notes, 1% fee calculation, terms acceptance, and a generated vault ID.
- **Activity ledger** with status filters, search, "my escrows only" toggle, and CSV export.
- **Account area** with verified profile editing, payout methods, counterparties, security activity, certificate modal, and sign out.
- **Command-style search** in the app bar across vault IDs, titles, buyers, and creators.
- **Notification center** with unread state and deep links into vaults.
- **Toast notifications** for user actions.
- **Local persistence** of all state through `localStorage`.
- **Responsive layout** with a desktop sidebar and mobile slide-over navigation.
- **Reduced-motion support** and visible focus styles.
- **Backend API** with session authentication, membership authorization, escrow lifecycle endpoints, account and payout methods, activity, alerts, CSV and audit exports, SQL migrations, and demo seed data.

## Screens

| Screen | Route ID | Description |
| --- | --- | --- |
| Landing | `landing` | Public marketing page and product tour |
| Sign in | `sign-in` | Sign-in / sign-up and password reset shell |
| Escrows | `escrows` | Vault portfolio with status tabs and search |
| Overview | `overview` | Portfolio analytics and activity summary |
| Escrow details | `escrow-details` | Single-vault timeline and settlement actions |
| Fund deposit | `fund-deposit` | Create and fund a new escrow vault |
| Activity | `activity` | Full activity ledger and exports |
| Account | `account` | Profile, payout methods, and counterparties |

Navigation is state-based rather than URL-based. The current screen is stored in React context and persisted with the rest of the app state.

## Tech stack

- **React 19** with TypeScript
- **Vite 8** for development and production builds
- **Tailwind CSS v4** with a custom `@theme` design token layer
- **Express 5** with TypeScript ESM in `backend/`
- **Neon Postgres** through `pg`, with SQL migrations and seed data
- **Zod**, **Pino**, **Helmet**, **CORS**, and **express-rate-limit**
- **scrypt** password hashing and database-backed session cookies
- **Vitest** and **Supertest** for backend tests
- **Material Symbols Outlined** and **Figtree** via Google Fonts
- **pnpm 12** workspace with a committed lockfile

The client still uses an in-memory screen router and `localStorage`. The backend is a separate pnpm workspace package and does not assume a specific front-end router.

```mermaid
flowchart LR
  subgraph Client["Browser"]
    SPA["React SPA<br/>Vite :3000<br/>localStorage state"]
  end
  subgraph Server["backend/"]
    API["Express API<br/>Node :4000"]
    AUTH["auth and middleware"]
    MOD["escrows, activity, account, alerts"]
  end
  DB[("Neon Postgres")]
  SPA -.->|"API client not wired yet"| API
  API --> AUTH
  API --> MOD
  MOD --> DB
```

## Getting started

### Prerequisites

- Node.js 20 or newer (Node 22+ recommended)
- pnpm 12 or newer

If you do not have pnpm installed:

```bash
npm install -g pnpm@12
```

The exact package manager version is pinned in `package.json` through the `packageManager` field.

### Install

```bash
pnpm install
```

This uses the committed `pnpm-lock.yaml`. Build scripts are explicitly allowlisted in `pnpm-workspace.yaml` (`esbuild` is allowed; unused Google/protobuf packages are denied).

### Environment variables

The React app does not read environment variables. The backend requires `backend/.env` with `DATABASE_URL` (pooled Neon connection string) and optionally `DATABASE_URL_UNPOOLED` for migrations. Start from `backend/.env.example`:

```bash
cp backend/.env.example backend/.env
```

The root `.env.example` still contains an unused `APP_URL` placeholder from the original scaffold:

| Variable | Purpose | Used at runtime |
| --- | --- | --- |
| `APP_URL` | Placeholder for the hosted app URL | No |

`.env` files are ignored by git. Never commit real database credentials or a password pepper.

### Run locally

```bash
pnpm dev
```

Vite serves the app on [http://localhost:3000](http://localhost:3000) and listens on all network interfaces.

### Run the backend

```bash
pnpm backend:db:migrate
pnpm backend:db:seed
pnpm backend:dev
```

The API listens on [http://localhost:4000](http://localhost:4000). Demo login after seeding:

```text
julian@vance-creative.com
EscrowDemo!2026
```

The API and the React app run as separate processes. The client does not call the API yet.

### Production build

```bash
pnpm build
pnpm preview
```

The static output is written to `dist/`. Any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, S3, Nginx) can serve it.

### Type check

```bash
pnpm lint
```

This runs the TypeScript compiler in no-emit mode.

## Available scripts

| Script | Command | Description |
| --- | --- | --- |
| `dev` | `vite --port=3000 --host=0.0.0.0` | Start the dev server |
| `build` | `vite build` | Build the production bundle into `dist/` |
| `preview` | `vite preview` | Preview the production build |
| `clean` | `rm -rf dist server.js` | Remove build artifacts |
| `lint` | `tsc --noEmit` | Type-check the front end |
| `backend:dev` | `pnpm --filter @escrow/backend dev` | Start the API with file watching |
| `backend:build` | `pnpm --filter @escrow/backend build` | Compile the backend |
| `backend:start` | `pnpm --filter @escrow/backend start` | Run the compiled API |
| `backend:lint` | `pnpm --filter @escrow/backend lint` | Type-check the backend |
| `backend:test` | `pnpm --filter @escrow/backend test` | Run backend tests |
| `backend:db:migrate` | `pnpm --filter @escrow/backend db:migrate` | Apply pending SQL migrations |
| `backend:db:seed` | `pnpm --filter @escrow/backend db:seed` | Insert demo data if missing |

## Project structure

```text
escrow/
├── backend/                 # Express API, migrations, seed, tests, and backend docs
├── design/                  # Original HTML design references and prompt
├── src/
│   ├── assets/images/       # Local imagery used by the UI
│   ├── components/          # Shared UI: AppBar, Sidebar, Modal, Toast
│   ├── context/             # TrustVaultProvider and app state actions
│   ├── data/seedData.ts     # Demo user, escrows, methods, alerts, chart data
│   ├── screens/             # One component per screen
│   ├── utils/format.ts      # Currency formatting and CSV/JSON downloads
│   ├── App.tsx              # Screen shell and top-level routing
│   ├── main.tsx             # React entry point
│   ├── index.css            # Tailwind import and design tokens
│   └── types.ts             # Shared TypeScript domain types
├── index.html               # HTML shell, fonts, and meta tags
├── metadata.json            # AI Studio app metadata
├── vite.config.ts           # React, Tailwind, aliases, asset copy plugin
├── pnpm-workspace.yaml      # pnpm build-script allowlist
├── pnpm-lock.yaml           # Locked dependency graph
├── tsconfig.json
├── package.json
├── README.md
├── ARCHITECTURE.md
└── LICENSE
```

## How data works

All application state lives in `TrustVaultProvider` (`src/context/TrustVaultContext.tsx`) and is persisted to `localStorage` under:

```text
escrow_app_state_v1
```

That includes the current screen, selected vault, auth flag, user profile, escrows, payout methods, counterparties, activity feeds, alerts, and the in-progress deposit draft.

To return to the demo seed data, clear that key in your browser's developer tools and reload. The seed data itself lives in `src/data/seedData.ts`.

The backend is the intended source of truth once the client is wired to it. Until then, `localStorage` remains authoritative for the React app, and the API can be exercised independently with the demo account.

## Data model

Core types are defined in `src/types.ts`:

- `EscrowVault` - transaction code, parties, amount, fee, status, milestones, timeline, and settlement details.
- `UserProfile` - identity, trust level, settlement stats, and preferences.
- `DepositDraft` - line items and funding terms for a new vault.
- `PayoutMethod`, `Counterparty`, `ActivityLogItem`, `AlertItem`, `TimelineEvent`, and `ScreenId`.

## Design system

The visual language is defined in `src/index.css` using Tailwind CSS v4 theme variables:

- **Palette:** warm charcoal, sand, cream, muted olive, plus success/warning/danger soft variants.
- **Type:** Figtree with display, headline, title, body, and label scales.
- **Spacing:** named gutter tokens (`gutter-xs` through `gutter-xl`) and page margins.
- **Radii:** consistent `sm` through `xl`.
- **Motion:** short state-change transitions with a global reduced-motion override.

UI icons come from the Material Symbols Outlined font loaded in `index.html`.

## Deployment notes

1. Run `pnpm build`.
2. Publish the `dist/` directory.
3. Configure the host to serve `index.html` for unknown paths only if you later add URL routing. The current app does not use client-side URL routes.

The Vite config includes a build-only plugin that copies `src/assets` into `dist/src/assets`, so root-relative image URLs used by the seed data continue to resolve in production.

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) - application architecture, state flow, data model, and extension guide.
- [backend/README.md](./backend/README.md) - backend setup, scripts, environment, and security notes.
- [backend/ARCHITECTURE.md](./backend/ARCHITECTURE.md) - backend layers, request lifecycle, auth, and authorization.
- [backend/API.md](./backend/API.md) - endpoint contracts and error model.
- [backend/DATABASE.md](./backend/DATABASE.md) - schema, indexes, state machines, and migrations.
- [backend/IMPLEMENTATION.md](./backend/IMPLEMENTATION.md) - what was built and why.
- [backend/VERIFICATION.md](./backend/VERIFICATION.md) - commands, test results, and smoke-test evidence.
- [LICENSE](./LICENSE) - MIT license.

## License

Released under the [MIT License](./LICENSE).
