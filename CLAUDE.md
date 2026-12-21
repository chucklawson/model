# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev              # Vite dev server (port 5173)
npm run lint             # ESLint (must pass before commit)
npm run test:unit        # Vitest single run (unit tests only)
npm run test:lambda      # Test Lambda functions
npm run test:coverage    # Coverage report (thresholds: 70% lines/functions/statements, 65% branches)
npm run test:integration # Integration tests — requires VITEST_INTEGRATION=1 env var
npm run build            # lint + tsc + vite build (runs test:ci internally)
npx ampx sandbox         # Push Amplify schema changes to AWS and regenerate types
```

**Run a single test file:**
```bash
npx vitest run src/Lib/AmortizationSchedule.test.ts
```

**Pre-commit hook** runs automatically: `lint + test:unit + test:lambda`. Fix lint errors before committing — warnings are tolerated, errors block the commit.

Coverage is only measured for `src/Lib/**/*.ts` and `src/utils/**/*.ts`. Build fails if thresholds are not met.

## Architecture

### Stack
React 19 + TypeScript + Vite + Tailwind CSS v4. Backend is **AWS Amplify Gen 2** (Cognito auth, DynamoDB via AppSync, Lambda functions). All data is user-scoped via Cognito owner-based authorization.

### Routing (`src/App.tsx`)
React Router v7 inside an Amplify `<Authenticator>` wrapper. All routes share a `RootLayout` (nav + snapshot banner + `<Outlet>`). The `SnapshotProvider` context wraps everything above the router.

### Data Layer (`amplify/data/resource.ts`)
Six DynamoDB models, all owner-scoped:
- **TickerLot** — individual purchase lots; each lot holds a `portfolios: string[]` array (many-to-many with Portfolio)
- **Portfolio** — named groupings; lots can belong to multiple portfolios simultaneously
- **Ticker** — per-symbol metadata (yield, growth) separate from lot data
- **CashPosition** — treasuries and money market; also portfolio-scoped
- **FmpApiKey** — user's FMP API key stored in DDB, never in frontend
- **PortfolioSnapshot** — point-in-time JSON blobs (`lotsJson`, `cashPositionsJson`, `portfoliosJson`) for retrospective analysis

After any schema change, run `npx ampx sandbox` to regenerate the TypeScript `Schema` type used by `generateClient<Schema>()`.

### Data Access Pattern
Pages subscribe to live data via `observeQuery`:
```typescript
const sub = client.models.TickerLot.observeQuery().subscribe({
  next: ({ items }) => { /* map and setState */ },
  error: (err) => { /* handle */ },
});
return () => sub.unsubscribe();
```
The `useHoldings` hook (`src/hooks/useHoldings.ts`) abstracts this for the two main display pages (Tickers, FlexiblePortfolio). It automatically switches between live DynamoDB subscriptions and snapshot data depending on `SnapshotContext`.

### FMP API
Stock price and historical data come from the Financial Modeling Prep API. Calls go through a Lambda proxy (`amplify/functions/fmp-proxy/handler.ts`) that retrieves the user's key from DynamoDB — the key is never exposed to the browser. All FMP calls go through `src/utils/fmpApiClient.ts → callFmpApi()`.

### Engines / Simulators (`src/Pages/Simulators/`)
12 simulator cards: 6 single-ticker strategy simulators and 6 batch portfolio optimizers. Each has a corresponding modal in `src/Components/SimulatorModal/`. Batch modals subscribe to lots/portfolios locally (not via `useHoldings`) but respect snapshot mode via `useSnapshot()`.

### Snapshot Mode (`src/contexts/SnapshotContext.tsx`)
When a snapshot is loaded, `isSnapshotMode = true` and the app operates on frozen JSON data instead of live DynamoDB. `useHoldings` returns snapshot arrays; batch simulators seed from `snapshotLots`/`snapshotPortfolios`. The amber banner in `RootLayout` signals active snapshot mode with a "Return to Live" button. Lot mutations in snapshot mode write back to `PortfolioSnapshot.lotsJson` via `updateSnapshotLots()` — live holdings are never touched.

## Key Constraints

**`erasableSyntaxOnly: true`** in `tsconfig.app.json` — use explicit property declarations, not constructor parameter shorthand. No TypeScript features that require runtime type information.

**Multi-portfolio lots** — a `TickerLot` has `portfolios: string[]`, not a single portfolio. Filtering always uses `.some(p => selectedPortfolios.includes(p))`.

**Long vs. short positions** — `isShort: boolean` on each lot. Calculations treat them differently (short P&L is inverted). `calculateTickerSummaries()` groups by ticker + position type.

**localStorage versioning** — `useLocalStorage<T>(key, version, default, autoSave)`. Bump the version in `src/utils/localStorage.ts` (STORAGE_VERSIONS) when changing a stored data shape to avoid stale reads.

**Coverage scope** — only `src/Lib/` and `src/utils/` are measured. New business logic belongs there if it needs test coverage.

**Context file lint rule** — files that export both a Provider component and a `use*` hook need `/* eslint-disable react-refresh/only-export-components */` at the top (see `SnapshotContext.tsx`).
