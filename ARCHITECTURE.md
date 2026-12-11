# Architecture

This document describes how the Escrow application is structured, how state moves through it, and where to extend it. It reflects the code as it exists today: a client-only React single-page app with local persistence.

- [1. Goals and scope](#1-goals-and-scope)
- [2. Technology choices](#2-technology-choices)
- [3. System context](#3-system-context)
- [4. Application layers](#4-application-layers)
- [5. Routing and render flow](#5-routing-and-render-flow)
- [6. State management](#6-state-management)
- [7. Domain model](#7-domain-model)
- [8. Data flow walkthroughs](#8-data-flow-walkthroughs)
- [9. Persistence](#9-persistence)
- [10. Styling and design tokens](#10-styling-and-design-tokens)
- [11. Assets and build pipeline](#11-assets-and-build-pipeline)
- [12. Accessibility](#12-accessibility)
- [13. Security and production readiness](#13-security-and-production-readiness)
- [14. Extension guide](#14-extension-guide)
- [15. File reference](#15-file-reference)
- [16. Verification](#16-verification)

---

## 1. Goals and scope

The app demonstrates an escrow product experience:

1. A buyer funds a vault and the money is "locked."
2. The creator and buyer track milestones and delivery evidence.
3. Delivery is verified, then funds are released, or a dispute freezes the vault.
4. Every action appends to a timeline and activity ledger that can be exported.

The implementation is intentionally front-end only:

- No server, database, or network calls are made by the application.
- Authentication is a boolean flag plus an email field.
- Payments, encryption, and settlement are represented by UI state and copy.
- All data is seeded in the bundle and persisted in `localStorage`.

The architecture keeps that boundary sharp: screens are presentational, the context owns mutations, and utilities handle formatting and file exports.

## 2. Technology choices

| Concern | Choice | Notes |
| --- | --- | --- |
| UI runtime | React 19 | Function components and hooks only |
| Language | TypeScript | Strict domain types in `src/types.ts` |
| Build/dev server | Vite 8 | React plugin plus Tailwind plugin |
| Styling | Tailwind CSS v4 | Token-driven `@theme` in `src/index.css` |
| Icons | Material Symbols Outlined | Loaded as a webfont in `index.html` |
| Typeface | Figtree | Loaded from Google Fonts |
| Package manager | pnpm 12 | Pinned in `package.json`; lockfile committed |
| State | React Context + `useState` | One provider, one reducer-like action surface |
| Persistence | `localStorage` | Single versioned key |
| Routing | In-memory `ScreenId` | No URL router |
| Exports | Blob + object URLs | CSV and JSON downloads |

There is no state library, CSS-in-JS runtime, router, or server framework. Unused scaffold dependencies remain in `package.json` but are not imported anywhere in `src/`.

## 3. System context

```text
┌──────────────────────────────────────────────────────────────┐
│ Browser                                                      │
│                                                              │
│  index.html                                                  │
│    ├─ Google Fonts (Figtree, Material Symbols)               │
│    └─ #root ──> src/main.tsx                                 │
│                     │                                        │
│                     ▼                                        │
│              <App />                                         │
│                     │                                        │
│              TrustVaultProvider                              │
│                ├─ useState(PersistedState)                   │
│                ├─ localStorage  escrow_app_state_v1          │
│                └─ actions (navigate, verify, release, ...)   │
│                     │                                        │
│                     ▼                                        │
│              TrustVaultShell                                 │
│                ├─ Landing / SignIn / FundDeposit              │
│                └─ Sidebar + screen + Toast                   │
│                                                              │
└──────────────────────────────────────────────────────────────┘

No external API, database, or payment provider is contacted.
```

## 4. Application layers

```text
src/
├── main.tsx                     Entry: mount React into #root
├── App.tsx                      Shell: chooses layout and active screen
├── context/
│   └── TrustVaultContext.tsx    State container + action API + persistence
├── screens/                     Screen-level composition
│   ├── LandingScreen.tsx
│   ├── SignInScreen.tsx
│   ├── EscrowsScreen.tsx
│   ├── OverviewScreen.tsx
│   ├── EscrowDetailsScreen.tsx
│   ├── FundDepositScreen.tsx
│   ├── ActivityScreen.tsx
│   └── AccountScreen.tsx
├── components/                  Reusable UI primitives
│   ├── AppBar.tsx               Title, mobile menu, search, notifications
│   ├── Sidebar.tsx              Desktop nav + mobile drawer
│   ├── Modal.tsx                Dialog shell with Escape handling
│   └── Toast.tsx                Global status message
├── data/
│   └── seedData.ts              Demo entities and chart data
├── utils/
│   └── format.ts                Currency formatting + downloads
├── types.ts                     Shared domain types
└── index.css                    Tailwind import and theme tokens
```

Dependency direction is one-way:

```text
screens / components
        │
        ▼
context (TrustVaultProvider)
        │
        ├──> data/seedData
        ├──> types
        └──> (screens also use) utils/format
```

Screens never mutate state directly. They call actions from `useTrustVault()`, and the provider produces a new state object.

## 5. Routing and render flow

Navigation is a state machine over `ScreenId`:

```ts
type ScreenId =
  | 'landing'
  | 'escrows'
  | 'overview'
  | 'escrow-details'
  | 'fund-deposit'
  | 'activity'
  | 'account'
  | 'sign-in';
```

`App.tsx` selects a layout in this order:

```text
activeScreen === 'landing'          -> LandingScreen + Toast
!isAuthenticated || 'sign-in'       -> SignInScreen + Toast
activeScreen === 'fund-deposit'     -> FundDepositScreen + Toast
otherwise                           -> Sidebar + main screen + Toast
```

The in-app screens (`escrows`, `overview`, `escrow-details`, `activity`, `account`) share the sidebar layout and receive an `onOpenMobileMenu` callback. `escrow-details` also depends on `selectedEscrowId` from context.

`navigate(screen, escrowId?)` updates both fields and scrolls to the top. There is no browser history integration, so back/forward and deep links are not supported yet.

### Screen responsibilities

| Screen | Reads | Mutates through |
| --- | --- | --- |
| `LandingScreen` | auth flag, navigate, toast | `navigate`, `showToast`; local component state for demos |
| `SignInScreen` | escrows, user | `signIn`, `navigate`, `showToast`; local form state |
| `EscrowsScreen` | escrows | `navigate`, `showToast` |
| `OverviewScreen` | escrows, overview activity | `navigate` |
| `EscrowDetailsScreen` | escrows, selected ID | `verifyDelivery`, `releaseFunds`, `raiseDispute`, `navigate` |
| `FundDepositScreen` | deposit draft | `saveDepositDraft`, `createDepositEscrow`, `navigate` |
| `ActivityScreen` | escrows | `navigate`, `showToast` |
| `AccountScreen` | user, escrows, payout methods, counterparties, security activity | `updateUserProfile`, `addPayoutMethod`, `signOut` |

## 6. State management

`TrustVaultProvider` owns a single `PersistedState` object and a transient toast object.

```ts
interface PersistedState {
  activeScreen: ScreenId;
  selectedEscrowId: string;
  isAuthenticated: boolean;
  user: UserProfile;
  escrows: EscrowVault[];
  payoutMethods: PayoutMethod[];
  counterparties: Counterparty[];
  overviewActivity: ActivityLogItem[];
  securityActivity: ActivityLogItem[];
  depositDraft: DepositDraft;
  alerts: AlertItem[];
}
```

State is initialized **lazily** with `useState(loadInitialState)`. The loader:

1. Reads `localStorage['escrow_app_state_v1']`.
2. Validates that parsed data contains an `escrows` array and a `user`.
3. Merges optional collections with seed defaults.
4. Falls back to the full seed state if storage is missing, invalid, or unavailable.

Every mutation uses the functional form `setState(prev => next)`, so actions compose safely even when several updates are queued.

### Action surface

| Action | Effect |
| --- | --- |
| `navigate(screen, escrowId?)` | Changes active screen, optionally selects a vault, scrolls to top |
| `signIn(email)` | Sets authenticated, routes to `escrows`, updates email, shows toast |
| `signOut()` | Clears auth and routes to `sign-in` |
| `verifyDelivery(id)` | Adds 15% progress (capped at 100), prepends a success timeline event and activity item |
| `releaseFunds(id)` | Marks vault `Completed`, progress 100, adds settlement event and activity item |
| `raiseDispute(id, reason)` | Marks vault `Disputed`, adds a danger timeline event and activity item |
| `saveDepositDraft(draft)` | Persists the draft without creating a vault |
| `createDepositEscrow(draft)` | Computes totals, generates a vault ID/code, prepends a new vault, selects it, routes to `escrows` |
| `updateUserProfile(updates)` | Merges profile fields and logs a security activity item |
| `addPayoutMethod(method)` | Appends a payout method and logs a security activity item |
| `markAllAlertsRead()` | Clears unread flags |
| `showToast(message, tone)` | Sets a transient toast |
| `dismissToast()` | Clears the toast |

### Toast lifecycle

`showToast` stores `{ id, message, tone }`. An effect sets a 3.6 second timeout to clear it, and the timeout is cleaned up when the toast changes. Rendering is handled by the shared `<Toast />`, which uses `role="status"` and `aria-live="polite"`.

### Context API

```ts
const {
  activeScreen, selectedEscrowId, isAuthenticated,
  user, escrows, payoutMethods, counterparties,
  overviewActivity, securityActivity, depositDraft, alerts, toast,
  navigate, signIn, signOut, verifyDelivery, releaseFunds, raiseDispute,
  saveDepositDraft, createDepositEscrow, updateUserProfile,
  addPayoutMethod, markAllAlertsRead, showToast, dismissToast,
} = useTrustVault();
```

`useTrustVault()` throws if used outside the provider, which keeps provider wiring mistakes loud during development.

## 7. Domain model

Defined in `src/types.ts`:

```text
EscrowVault
├─ identity: id, transactionCode, title, detailTitle, initials
├─ media: thumbnail, heroImage, iconName
├─ parties: buyer, creator
├─ money: amount, feePercent, depositType
├─ lifecycle: status, subStatusLabel, progressPercent, milestonesCount
├─ terms: deliveryLabel, inspectionWindow, settlementRail, notes
├─ activity projection: showInActivity, activityTitle, activityBuyer,
│   activityAmount, activityDelivery, activityThumb
└─ timeline: TimelineEvent[]

TimelineEvent
├─ id, actor, description, timestamp
└─ tone: primary | success | warning | danger | tertiary

UserProfile
├─ name, email, roleTitle, accountId, avatar
├─ defaultCurrency, feeModel, twoFactor, trustLevel
└─ vaultRef, disputeRate, avgRelease, rating

DepositDraft
├─ buyerName, creatorId, fundingSource, deliveryWindow
├─ notes, agreedToTerms
└─ items[] { id, title, subtitle, amount }

PayoutMethod
├─ id, name, badgeLabel, badgeTone
├─ details, statusLabel, statusTone
└─ iconName

Counterparty
├─ id, initials, name, badgeLabel, badgeTone
├─ details, statusLabel

ActivityLogItem
├─ id, message, timestamp
└─ escrowId?

AlertItem
├─ id, title, description, time, unread
└─ targetScreen?, escrowId?

EscrowStatus = 'Locked' | 'Completed' | 'Disputed'
```

The duplicated `activity*` fields on `EscrowVault` are a display projection used by the Activity screen so seeded rows can show different titles and buyers than the vault list. New deposits copy their real values into those fields.

### Seeded data

`src/data/seedData.ts` exports:

- `IMAGES` - root-relative paths under `src/assets/images/`.
- `INITIAL_USER` - Julian Vance, a verified creator.
- `INITIAL_ESCROWS` - ten vaults across Locked and Completed states, with timelines.
- `INITIAL_PAYOUT_METHODS` - bank, USDC, PayPal, Mercury, and Wise entries.
- `INITIAL_COUNTERPARTIES` - five verified buyers/creators.
- `INITIAL_OVERVIEW_ACTIVITY` and `INITIAL_SECURITY_ACTIVITY` - activity feeds.
- `INITIAL_DEPOSIT_DRAFT` - two line items totaling Ksh 4,500.
- `INITIAL_ALERTS` - three notifications with navigation targets.
- `MONTHLY_CHART_DATA` - six months of settled/locked volume for the Overview chart.

## 8. Data flow walkthroughs

### Create and fund a vault

```text
FundDepositScreen
  └─ user edits local `form` (copy of depositDraft)
      └─ handleLockFunds()
          ├─ validates buyerName, creatorId, subtotal > 0, terms accepted
          └─ createDepositEscrow(form)
              ├─ subtotal = sum(items.amount)
              ├─ newId/newCode generated: tv-8850..tv-8989 / TV-8850..TV-8989
              ├─ settlementRail inferred from funding source
              ├─ new EscrowVault with two timeline events
              ├─ prepends vault, selects it, routes to 'escrows'
              ├─ prepends overview activity
              └─ showToast("Ksh ... locked in vault TV-...")
```

Note: `createDepositEscrow` generates a random 3-digit code between 8850 and 8989, so collisions are possible in a long-lived session. A real backend would allocate IDs atomically.

### Verify delivery

```text
EscrowDetailsScreen -> verifyDelivery(id)
  ├─ progressPercent = min(100, progress + 15)
  ├─ prepend timeline event (success tone)
  ├─ prepend overview activity entry
  └─ toast: "Delivery verification recorded in audit trail"
```

### Release funds

```text
EscrowDetailsScreen -> confirm release modal -> releaseFunds(id)
  ├─ status = 'Completed', subStatus = 'Settled'
  ├─ progressPercent = 100
  ├─ deliveryLabel = "Released Just now"
  ├─ prepend settlement timeline event
  └─ prepend overview activity entry
```

### Raise a dispute

```text
EscrowDetailsScreen -> dispute modal -> raiseDispute(id, reason)
  ├─ status = 'Disputed', subStatus = 'Under Review'
  ├─ prepend danger timeline event with reason or default text
  ├─ prepend overview activity entry
  └─ toast: "Dispute filed - escrow funds remain frozen in vault"
```

### Export

```text
Activity / Escrows -> downloadEscrowsCsv(rows)
  └─ builds header + escaped CSV -> Blob -> temporary <a download> -> click

Escrow details -> downloadAuditTrailJson(escrow)
  └─ serializes summary + fee + timeline -> Blob -> download
```

Both exports run entirely in the browser and revoke their object URLs after download.

## 9. Persistence

- **Key:** `escrow_app_state_v1`
- **Timing:** a `useEffect` writes the full state on every change.
- **Failure mode:** quota or privacy-mode errors are swallowed so the UI remains usable.
- **Hydration guard:** persisted data is only accepted if it has an `escrows` array and a `user`.
- **Versioning:** the `_v1` suffix is the migration hook. If the schema changes, bump the key or add a migration step before assigning parsed values.

Current limitations:

- No partial hydration or schema validation beyond the two fields above.
- No cross-tab synchronization (`storage` events are not observed).
- Landing and sign-in screen state is not persisted (it is local component state).
- Auth is a boolean, not a token or session.

## 10. Styling and design tokens

`src/index.css` has three responsibilities:

1. `@import "tailwindcss"` enables Tailwind v4.
2. `@theme { ... }` defines the design system as CSS variables that Tailwind turns into utilities.
3. Global rules style Material Symbols and reduced motion.

Token groups:

- **Colors:** `primary`, `on-primary`, `primary-soft`, `background`, `surface`, `surface-2`, `ink`, `ink-2`, `line`, `inverse`, `success`, `warning`, `danger`, plus soft/on-soft variants.
- **Radii:** `sm` 6px, `md` 12px, `lg` 16px, `xl` 20px.
- **Spacing:** `gutter-xs` 4px through `gutter-xl` 32px, plus `section` and `page-margin`.
- **Typography:** Figtree across display/headline/title/body/label, with explicit size, line-height, letter-spacing, and weight variables (`text-headline-lg`, `text-body-md`, etc.).
- **Motion:** `duration-state-change` 120ms, surface enter/exit durations, and easing curves.

Utility naming follows the tokens directly, for example `bg-surface-2`, `text-ink-2`, `border-line`, `p-gutter-lg`, `font-headline`, `text-headline-lg`.

Layout patterns:

- `App.tsx` uses a flex shell with a fixed-width sidebar and a `min-w-0` content area.
- Screens use `max-w-5xl mx-auto` with gutter padding.
- Landing sections use `max-w-6xl` and alternating `background` / `surface` bands.
- Mobile navigation is a fixed overlay drawer; desktop navigation is always visible from `md` up.

## 11. Assets and build pipeline

Images live in `src/assets/images/` and are referenced by root-relative URL strings in `IMAGES`, for example:

```ts
brandIdentityHero: '/src/assets/images/escrow_brand_identity_1796637067244.jpg'
```

Vite bundles imported assets, but these strings are not imports. To keep them working in production, `vite.config.ts` includes a build-only plugin, `copy-unbundled-src-assets`, which copies `src/assets` to `dist/src/assets` in `closeBundle`. This preserves the `/src/assets/...` paths used by the seed data and generated images.

Other build behavior:

- `@` resolves to the repository root.
- `DISABLE_HMR=true` disables HMR and file watching (used by the AI Studio environment).
- `server.host=0.0.0.0` and port `3000` are set by the `dev` script.

## 12. Accessibility

Implemented patterns:

- Semantic landmarks: `header`, `nav`, `main`, `aside`, `section`, `article`, `blockquote`.
- `aria-label` on icon-only buttons and navigation.
- `aria-current="page"` on the active sidebar item.
- `aria-expanded` on menus, search, and FAQ items.
- `aria-modal="true"` and `aria-labelledby` on the shared modal; Escape closes it.
- `role="status"` and `aria-live="polite"` on toasts.
- Visible `focus-visible` rings on interactive elements.
- `aria-hidden` on decorative Material Symbols.
- Global reduced-motion rule that collapses animation and transition durations.
- Color choices pair foreground/background tokens (`on-*`) for contrast.

Known gaps for future work:

- Modal focus is not trapped, and focus is not restored to the trigger.
- The mobile drawer does not lock background scroll.
- The monthly chart is visual only; it has no table or text alternative.
- Some clickable cards are `<button>` elements, which is good, but nested interactive patterns should be watched as the UI grows.

## 13. Security and production readiness

This project is a UI prototype, not a payment system.

What is **not** implemented:

- Real authentication, sessions, password hashing, or OAuth.
- Real encryption. "256-bit" and "encrypted Ksh" are product copy.
- Real custody, bank rails, USDC transfers, or payment webhooks.
- Server-side validation or authorization.
- Tamper-evident audit logs.
- Rate limiting, fraud checks, KYC/AML, or dispute arbitration.
- CSRF/XSS hardening beyond React's default escaping.
- Secure secrets handling. No API keys are used, and `.env*` files are ignored by git except `.env.example`.

Because all state is in `localStorage`, any user can edit balances, statuses, and timelines with browser tools. Treat every value as untrusted demo data.

To productionize, the mutation surface in `TrustVaultContext` is the natural boundary to replace with API calls. Recommended direction:

```text
UI action -> context action -> API client -> backend
                                  ├─ auth + session
                                  ├─ escrow ledger (Postgres)
                                  ├─ payment/custody provider
                                  ├─ immutable event log
                                  └─ file storage for deliverables
```

Money movement and status transitions must be authorized and validated server-side, with idempotency keys and an append-only audit trail.

## 14. Extension guide

### Add a screen

1. Add the ID to `ScreenId` in `src/types.ts`.
2. Create `src/screens/YourScreen.tsx` accepting `onOpenMobileMenu` if it uses the sidebar shell.
3. Import it in `src/App.tsx` and render it in the sidebar branch.
4. Add a nav item in `src/components/Sidebar.tsx` if it should appear in navigation.
5. Call `navigate('your-screen')` from anywhere.

### Add a state action

1. Extend `PersistedState` if new data must survive reloads.
2. Add the method to `TrustVaultContextValue`.
3. Implement it with `setState(prev => ...)`, appending timeline/activity entries where relevant.
4. Add it to the `useMemo` value and dependency list.
5. Call it from the screen through `useTrustVault()`.

Keep state updates immutable. Prefer prepending timeline events so the newest appears first.

### Replace seed data with an API

1. Keep the types in `src/types.ts` as the contract.
2. Move `loadInitialState` from synchronous storage to an async bootstrap with a loading state.
3. Replace each context action with a request plus optimistic or re-fetched state.
4. Keep `localStorage` for drafts and UI preferences only, never as the source of truth for money.
5. Add error states and retries to the action surface.

### Add URL routing

The state-based router can be swapped for React Router without touching screens, because screens already interact through `navigate`. Map each `ScreenId` to a path and derive the active screen from the location.

## 15. File reference

| File | Responsibility |
| --- | --- |
| `index.html` | Document shell, meta tags, fonts, root node |
| `src/main.tsx` | Creates the React root |
| `src/App.tsx` | Layout selection and screen rendering |
| `src/types.ts` | Domain types and `ScreenId` union |
| `src/index.css` | Tailwind import, theme tokens, global rules |
| `src/context/TrustVaultContext.tsx` | Persisted state, actions, toast lifecycle |
| `src/data/seedData.ts` | Demo entities, images, alerts, chart data |
| `src/utils/format.ts` | `formatKsh`, `formatKshCompact`, CSV and JSON export |
| `src/components/AppBar.tsx` | Page title, mobile menu, search modal, notifications |
| `src/components/Sidebar.tsx` | Desktop nav and mobile drawer |
| `src/components/Modal.tsx` | Dialog shell with backdrop and Escape handling |
| `src/components/Toast.tsx` | Global toast renderer |
| `src/screens/LandingScreen.tsx` | Marketing page and interactive product tour |
| `src/screens/SignInScreen.tsx` | Sign-in, sign-up, password reset |
| `src/screens/EscrowsScreen.tsx` | Vault portfolio, tabs, search, CSV export |
| `src/screens/OverviewScreen.tsx` | Totals, monthly chart, counterparties, activity |
| `src/screens/EscrowDetailsScreen.tsx` | Vault detail, verify, release, dispute, audit export |
| `src/screens/FundDepositScreen.tsx` | Deposit builder and vault creation |
| `src/screens/ActivityScreen.tsx` | Filterable ledger and CSV export |
| `src/screens/AccountScreen.tsx` | Profile, payout methods, counterparties, sign out |
| `vite.config.ts` | React, Tailwind, `@` alias, asset copy plugin, HMR flags |
| `metadata.json` | AI Studio app metadata |
| `pnpm-lock.yaml` | Locked dependency graph |
| `pnpm-workspace.yaml` | pnpm build-script approvals (`allowBuilds`) |
| `.env.example` | Unused `APP_URL` scaffold placeholder |
| `design/` | Original HTML mockups and design prompt |

## 16. Verification

There is no automated test suite. Use these checks:

```bash
pnpm lint     # TypeScript type check
pnpm build    # production build
pnpm preview  # smoke-test the built app
```

Manual smoke test:

1. Open the landing page and click through stages, settings, and FAQ.
2. Sign in and confirm routing to the escrow list.
3. Open a vault, verify delivery, then release funds; confirm timeline and toast.
4. Raise a dispute on another vault and confirm it moves to the Disputed tab.
5. Fund a new deposit and confirm the new vault appears and is selected.
6. Export CSV from Activity and JSON from a vault detail.
7. Reload the page and confirm state persisted.
8. Clear `escrow_app_state_v1` and confirm seed data returns.
