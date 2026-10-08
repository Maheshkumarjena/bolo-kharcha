# Bolo-Kharcha - Technical & Feature Documentation

> **AI voice-first expense tracker for India**  
> "Say it once. Review it. Done."

---

## Table Of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Implemented Features](#3-implemented-features)
4. [Performance And UX Optimizations](#4-performance-and-ux-optimizations)
5. [Partially Implemented And Technical Limitations](#5-partially-implemented-and-technical-limitations)
6. [Automated Test Suite And Verification](#6-automated-test-suite-and-verification)
7. [Future Roadmap](#7-future-roadmap)

---

## 1. Executive Summary

**Bolo-Kharcha** is a web-first expense tracker designed for Indian users who log frequent daily spending such as chai, breakfast, auto rides, groceries, UPI payments, and local cash expenses.

The core product goal is to remove typing friction. Users can speak naturally in Hinglish, Hindi, or English, for example:

```text
aaj 40 ka breakfast aur 15 ka chai, gpay se
```

The app transcribes speech, parses one or more expenses, resolves Indian relative dates, maps categories and subcategories, assigns payment method, and stores structured transactions.

The current implementation includes:

- Supabase authentication and row-level security.
- Transaction CRUD with pagination, filters, soft delete, and restore.
- Voice transcription and LLM-based parsing with fallback providers.
- Production voice quota protection for STT/API cost control.
- Category and budget management.
- Analytics dashboard with category and daily trend charts.
- CSV export.
- PWA manifest.
- Golden utterance evaluation suite.
- Server-rendered initial Home, Transactions, and Dashboard data for faster first-page transitions.
- Minimal, faster UI redesign with route prefetching and lazy-loaded heavy components.

---

## 2. Architecture Overview

```text
Client Layer - Next.js 14 App Router
  - App shell and navigation
  - Home voice capture flow
  - Transactions, dashboard, budgets, categories, settings
  - Client components only where interactivity is required
  - Route prefetching for faster page transitions
  - Lazy-loaded confirmation cards, charts, and transaction dialog

Server Rendering Layer
  - Home SSR initial recent transactions and monthly/today totals
  - Transactions SSR initial transaction page and category filters
  - Dashboard SSR initial monthly summary
  - Static/lightweight shared layout with no Supabase round trip

API Layer - Next.js Route Handlers
  - /api/voice/transcribe
  - /api/voice/parse
  - /api/transactions
  - /api/categories
  - /api/budgets
  - /api/summary
  - /api/export
  - /api/profile

AI Layer
  - STT providers: Groq Whisper, OpenAI Whisper, Gemini STT placeholder/provider path
  - LLM providers: Groq, Gemini, OpenAI, Mock provider for evals/tests
  - Post-processing for category, subcategory, date, amount, and payment normalization

Database And Auth Layer - Supabase Postgres
  - auth.users
  - profiles
  - categories
  - transactions
  - budgets
  - voice_logs
  - voice_usage_events
  - Row-Level Security on user-owned data
  - Summary RPC and performance indexes
```

### Important Files

```text
src/app/(app)/page.tsx                         Server Home page
src/app/(app)/HomeClient.tsx                   Interactive Home voice flow
src/app/(app)/transactions/page.tsx            Server Transactions page
src/app/(app)/transactions/TransactionsClient.tsx
src/app/(app)/dashboard/page.tsx               Server Dashboard page
src/app/(app)/dashboard/DashboardClient.tsx
src/components/layout/AppNav.tsx               Active/prefetching navigation
src/components/voice/MicRecorder.tsx
src/components/voice/ConfirmCards.tsx
src/components/transactions/TransactionItem.tsx
src/app/api/summary/route.ts
src/app/api/voice/parse/route.ts
supabase/migrations/20261003000000_init_schema.sql
supabase/migrations/20261005000000_performance_summary.sql
supabase/migrations/20261008000000_voice_usage_limits.sql
```

---

## 3. Implemented Features

### 3.1 Authentication, Profiles, And RLS

- Supabase email/password authentication.
- Google OAuth callback route at `src/app/auth/callback/route.ts`.
- SSR-compatible Supabase client setup with `@supabase/ssr`.
- Middleware-based protected route handling.
- Faster middleware route checks using session-cookie based `getSession()`.
- API routes still perform authenticated user checks before accessing private data.
- Row-Level Security enabled for:
  - `profiles`
  - `categories`
  - `transactions`
  - `budgets`
  - `voice_logs`
- Automatic profile/category seeding for new users via Postgres trigger.
- Profile API for display preferences, language, auto-save voice, and default payment method.

### 3.2 Transactions

- Full CRUD transaction API:
  - `GET /api/transactions`
  - `POST /api/transactions`
  - `PATCH /api/transactions/[id]`
  - `DELETE /api/transactions/[id]`
  - `POST /api/transactions/[id]/restore`
- Expense and income transaction types.
- Payment methods:
  - `upi`
  - `cash`
  - `card`
  - `netbanking`
  - `other`
- Soft delete via `deleted_at`.
- Undo restore flow.
- Pagination with total count.
- Filters by:
  - date range
  - category/subcategory
  - transaction type
  - payment method
  - text search
- Indian currency formatting through `src/lib/money.ts`.
- Server-rendered initial transactions page for faster first navigation.
- Memoized transaction rows with `React.memo`.
- Stable callbacks and memoized derived category filters on the transaction screen.
- Lazy-loaded transaction dialog to reduce first route JavaScript.

### 3.3 Voice And AI Parsing

- `MicRecorder` supports:
  - tap/hold recording
  - spacebar push-to-talk
  - 10 second auto-stop
  - text fallback
  - transcribe and parse progress states
- STT provider support:
  - Groq Whisper
  - OpenAI Whisper
  - Gemini STT provider path
- LLM parser provider support:
  - Groq Llama
  - Gemini
  - OpenAI
  - Mock provider for tests/evals
- Natural language parsing handles:
  - multiple expenses in one sentence
  - Hinglish descriptions
  - spoken number forms
  - Indian relative dates
  - payment method detection
  - category and subcategory mapping
- Confirmation cards allow users to review and edit parsed items before saving.
- Category save fix:
  - parsed category slugs/subcategory slugs are resolved against real Supabase category UUIDs before saving
  - prevents invalid fallback IDs from being persisted
- Display fallback for old uncategorized rows:
  - existing rows with missing `category_id` can still render sensible category labels based on description keywords
- Historical category repair:
  - Settings includes a one-click "Fix Old Categories" action
  - it scans older uncategorized transactions for the signed-in user
  - it matches description, merchant, and raw transcript against category keywords
  - it persists real `category_id` and `subcategory_id` values instead of only masking them in the UI
- Voice parse route now uses map-based category lookups instead of repeated array scans.
- Voice logs are stored in `voice_logs` with provider metadata and timing fields.
- Non-expense speech/text is discarded without clarification. General questions, greetings, people/politics, jokes, or unrelated commands return no items and do not open the confirmation flow.

### 3.4 Voice Quotas And Abuse Protection

- Voice transcription is capped before provider invocation.
- Authenticated users:
  - maximum 6 voice inputs per IST day
  - reset at the next IST day boundary
- Guests or unauthenticated API callers:
  - maximum 6 voice inputs per IST week
  - identified by hashed IP and user-agent
- Each recording is limited to 10 seconds.
- Oversized audio payloads are rejected before STT provider calls.
- Quotas are persisted in Supabase through `voice_usage_events`.
- Enforcement is handled by the `check_and_record_voice_usage` Postgres RPC.
- The latest quota migration must be applied before production deployment.

### 3.5 Categories

- Default Indian expense and income taxonomy.
- Two-level category hierarchy with parent categories and subcategories.
- Hinglish keyword hints for category matching.
- Category CRUD UI/API.
- Category grouping optimized to one-pass map construction.
- Custom category fields:
  - name
  - kind
  - parent category
  - icon
  - color
  - keywords

### 3.6 Analytics, Budgets, And Export

- Dashboard summary API:
  - total expense
  - total income
  - net balance
  - category distribution
  - daily trend
  - top category
- Postgres RPC `get_transaction_summary(p_from, p_to)` for database-side summary aggregation.
- JavaScript fallback remains in `/api/summary` if the RPC migration has not been applied yet.
- Recharts-based visualizations:
  - category pie/donut chart
  - daily bar chart
- Charts are dynamically imported to avoid loading Recharts during initial dashboard route transition.
- Dashboard SSR initial monthly summary for faster first render.
- Budgets API:
  - monthly category budgets
  - overall monthly spend
  - progress and over-budget flags
- Budgets page fetches categories and budget data in parallel.
- Budget lookup optimized with `useMemo` and a category map.
- CSV export via `/api/export`.
- CSV formula injection protection in exporter.

### 3.7 UI And UX Redesign

- Minimal dark visual style with restrained green accent.
- Cleaner app shell with active route state.
- Desktop and mobile navigation extracted to `src/components/layout/AppNav.tsx`.
- Route prefetching on:
  - desktop hover/focus
  - mobile touch start
- Shared app layout no longer performs Supabase data fetching.
- Home page simplified around the main workflow:
  - quick capture headline
  - smaller focused mic recorder
  - compact Today and This Month totals
  - clean recent entries feed
- Transaction rows redesigned as compact scan-friendly list items.
- Buttons and inputs made flatter and smaller for a faster, less heavy feel.
- Route-level loading UI added at `src/app/(app)/loading.tsx`.

### 3.8 PWA And Guardrails

- PWA manifest at `public/manifest.json`.
- Standard API error formats.
- Rate limit helper in `src/lib/rate-limit.ts`.

---

## 4. Performance And UX Optimizations

### Server Rendering

- Home now server-renders:
  - recent transactions
  - today total
  - current month total
- Transactions now server-renders:
  - first page of transactions
  - categories and raw category list for filters/dialogs
  - pagination metadata
- Dashboard now server-renders:
  - default current-month summary
- Client components are used only for interactive flows after the first paint.

### Route Transition Optimizations

- Shared app layout no longer blocks transitions with Supabase session/profile queries.
- Middleware avoids remote auth validation on page transitions and uses `getSession()` for faster routing checks.
- API routes still validate the authenticated user before protected operations.
- Navigation prefetches routes on hover/focus/touch.
- Route-level loading skeleton added for immediate feedback.

### Code Splitting

- `ConfirmCards` is lazy-loaded.
- Recharts dashboard chart components are lazy-loaded.
- Transaction dialog is lazy-loaded.
- Home/Transactions/Dashboard split server and client responsibilities:
  - `HomeClient.tsx`
  - `TransactionsClient.tsx`
  - `DashboardClient.tsx`

### Rendering Optimizations

- `TransactionItem` wrapped in `React.memo`.
- Transaction callbacks stabilized with `useCallback`.
- Derived category/budget maps memoized with `useMemo`.
- Transaction search is debounced.
- Dashboard fetches use `AbortController` to prevent stale response overwrites.
- Category and voice parsing lookup paths use maps instead of repeated `.find()`/`.filter()` loops.

### Database Optimizations

Added migration:

```text
supabase/migrations/20261005000000_performance_summary.sql
```

This migration adds:

- `get_transaction_summary(p_from, p_to)` Postgres RPC.
- Indexes for transaction date/type/payment/category access patterns.
- Budget month index.
- Category parent/name index.

Important: the app has fallback behavior if the migration has not been applied, but the dashboard and Home totals are fastest after applying it in Supabase.

Added production voice quota migration:

```text
supabase/migrations/20261008000000_voice_usage_limits.sql
```

This migration adds:

- `voice_usage_events`
- `check_and_record_voice_usage(...)`
- per-user daily quota accounting
- per-guest weekly quota accounting

### Measured Build Output After Optimizations

Latest clean production build showed:

```text
/              4.42 kB route chunk
/transactions  3.52 kB route chunk
/dashboard     4.63 kB route chunk
```

The dashboard chart library remains split out of the first route chunk.

---

## 5. Partially Implemented And Technical Limitations

| Feature / Subsystem | Current State | Remaining Work |
| --- | --- | --- |
| PWA offline mode | Manifest exists | Add service worker caching and IndexedDB outbox for offline voice/text expense capture |
| Supabase Realtime | Not wired | Add realtime subscriptions for multi-device transaction/category/budget updates |
| Voice query agent | Voice logging works | Add `/api/voice/query` for natural language financial questions |
| Historical category backfill | In-app repair action exists in Settings | Add optional scheduled/admin batch job if very large datasets exceed the per-run limit |
| Analytics fast path | RPC migration exists | Must be applied in Supabase for fastest dashboard/Home totals |
| Voice quota fast path | DB quota migration exists | Must be applied before production so voice limits persist across server restarts |
| Web Speech API instant mode | Hooks/provider path exist | Browser support is limited and needs stronger script normalization |
| List virtualization | Not currently required for paginated lists | Add virtualization if large unpaginated lists are introduced |

---

## 6. Automated Test Suite And Verification

The repository includes a Vitest suite under `tests/`.

Current verification status:

```text
npm run typecheck  - passed
npm run build      - passed
npm test           - passed
```

Latest test suite:

```text
tests/phase1-auth-rls.test.ts                  4 tests
tests/phase2-transactions-crud.test.ts         7 tests
tests/phase3-voice-core.test.ts                5 tests
tests/phase4-evals.test.ts                     1 test, 60 golden utterances
tests/phase5-dashboard-budgets-export.test.ts  3 tests
tests/phase6-settings-categories-pwa.test.ts   3 tests

Test files: 6 passed
Tests:      23 passed
```

Golden utterance evaluation currently reports:

```text
Total utterances:       60
Expected items:         62
Parsed items:           60
Amount accuracy:        98%
Date resolution:        102%
Category accuracy:      100%
Transaction type acc:   102%
```

---

## 7. Future Roadmap

1. **Conversational Voice Query Engine**
   - Add `/api/voice/query`.
   - Support questions such as:
     - "is mahine chai pe kitna kharcha hua?"
     - "compare this week with last week"
   - Use safe query tools/RPCs rather than arbitrary SQL generation.

2. **Full Offline PWA Mode**
   - Add service worker caching.
   - Store offline text/audio entries in IndexedDB.
   - Sync when connectivity returns.

3. **Realtime Sync**
   - Use Supabase Realtime for transactions, budgets, and categories.
   - Keep multiple tabs/devices in sync.

4. **Receipt OCR**
   - Add image upload.
   - Extract merchant, total, date, line items, and tax from receipts.

5. **WhatsApp/Telegram Bot**
   - Add webhook endpoints for voice notes and quick text expense logging.

6. **Regional Language Expansion**
   - Extend prompts and eval datasets for Indian languages beyond Hindi/Hinglish.

7. **Shared Wallets**
   - Add group ledgers, split expenses, and settlement summaries.

---

*Document last updated: October 2026*
