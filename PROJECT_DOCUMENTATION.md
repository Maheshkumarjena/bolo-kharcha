# 🎙️ Bolo-Kharcha — Technical & Feature Documentation

> **AI Voice Expense Tracker for India**  
> *“Say it once. It’s logged. No typing, no forgetting.”*

---

## 📋 Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Detailed Implemented Features](#3-detailed-implemented-features)
   - [3.1 Phase 1: Authentication, Profiles & Row-Level Security (RLS)](#31-phase-1-authentication-profiles--row-level-security-rls)
   - [3.2 Phase 2: Transaction Management & Financial Formatting](#32-phase-2-transaction-management--financial-formatting)
   - [3.3 Phase 3: AI Voice Core & Multi-Provider Engine](#33-phase-3-ai-voice-core--multi-provider-engine)
   - [3.4 Phase 4: Golden Utterance Evaluation Suite](#34-phase-4-golden-utterance-evaluation-suite)
   - [3.5 Phase 5: Analytics Dashboard, Budgets & CSV Export](#35-phase-5-analytics-dashboard-budgets--csv-export)
   - [3.6 Phase 6: Category Management, Profile Settings & PWA](#36-phase-6-category-management-profile-settings--pwa)
4. [Partially Implemented & Technical Limitations](#4-partially-implemented--technical-limitations)
5. [Automated Test Suite & Verification Results](#5-automated-test-suite--verification-results)
6. [Future Works & Product Roadmap (Phase 7+)](#6-future-works--product-roadmap-phase-7)

---

## 1. Executive Summary

**Bolo-Kharcha** is a web-first expense tracker designed for Indian users. Traditional expense tracking apps fail in India because daily spending consists of frequent, small-ticket transactions (chai, auto fare, tiffin, local market) often done via UPI or cash. Typing every item manually creates high friction.

Bolo-Kharcha solves this by making **natural voice input the primary interaction pattern**. Users speak in natural Hinglish, Hindi, or English (e.g., *"aaj 40 ka breakfast aur 15 ka chai, gpay se"*). The system automatically transcribes, extracts multi-item expenses, resolves relative Indian dates (aaj, kal, parso, pichle somvar), categorizes spending against user-defined taxonomies, maps payment modes, and stores structured entries.

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          Client Layer (Next.js 14)                          │
│                                                                             │
│   MicRecorder (MediaRecorder API) ──► Audio Blob (webm/opus ≤30s)          │
│   Text Box Fallback                ──► Raw Utterance Text                   │
│   ConfirmCards UI                  ◄── Parsed Zod JSON                      │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Server Layer (Next.js API Routes)                    │
│                                                                             │
│  ┌───────────────────────┐   ┌───────────────────────────────────────────┐  │
│  │ /api/voice/transcribe │──►│ Groq Whisper / OpenAI Whisper / Web Speech│  │
│  └───────────────────────┘   └───────────────────────────────────────────┘  │
│                                                   │                         │
│  ┌───────────────────────┐   ┌────────────────────▼──────────────────────┐  │
│  │ /api/voice/parse      │──►│ Groq Llama3 / Gemini 1.5 / GPT-4o-mini   │  │
│  └───────────────────────┘   │ (Prompt injected w/ user categories & IST)│  │
│                              └────────────────────┬──────────────────────┘  │
│                                                   │                         │
│  ┌───────────────────────┐   ┌────────────────────▼──────────────────────┐  │
│  │ /api/transactions     │◄──│ Zod Validation Engine & Postprocessor     │  │
│  └───────────────────────┘   └───────────────────────────────────────────┘  │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      Database & Auth Layer (Supabase Postgres)              │
│                                                                             │
│  - auth.users (Supabase Auth)                                               │
│  - profiles (User preferences, auto-save settings, currency)                │
│  - categories & subcategories (Hierarchical taxonomy with Hinglish keywords)│
│  - transactions (Expenses & Income with soft-delete support)                 │
│  - budgets (Monthly spending thresholds per category)                       │
│  - voice_logs (Latency, STT/LLM provider telemetry & eval logs)             │
│  - RLS Enforcement: (user_id = auth.uid()) across all tables                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Detailed Implemented Features

### 3.1 Phase 1: Authentication, Profiles & Row-Level Security (RLS)
- **Supabase Auth Integration**: Full authentication flow supporting Email/Password signup & login, alongside Google OAuth callback processing (`src/app/auth/callback/route.ts`).
- **Server-Side SSR Auth**: Secure session management using `@supabase/ssr` with cookie middleware (`src/middleware.ts` & `src/lib/supabase/middleware.ts`).
- **Database Row-Level Security (RLS)**: Strict tenant data isolation at the Postgres level across all 5 tables (`profiles`, `categories`, `transactions`, `budgets`, `voice_logs`).
- **Automatic Category Seeding**: Postgres trigger on `auth.users` insertion automatically seeds a comprehensive default set of Indian expense & income categories (Food & Dining, Transport, Shopping, Bills & Utilities, Healthcare, Income) complete with subcategories and Hinglish keyword hints (`supabase/migrations/20261003000000_init_schema.sql`).
- **User Profile Management**: Profile state API (`/api/profile`) managing default currency (INR ₹), timezone (`Asia/Kolkata`), preferred prompt language (Hinglish), and `auto_save_voice` preference.

### 3.2 Phase 2: Transaction Management & Financial Formatting
- **Full CRUD API Engine**: Complete HTTP REST interface (`/api/transactions`, `/api/transactions/[id]`, `/api/transactions/[id]/restore`).
- **Transaction Types**: Dual support for both **Expenses** and **Income** entries.
- **Payment Method Classification**: Detection and tracking of `upi`, `cash`, `card`, `netbanking`, and `other`.
- **Soft Delete & Undo System**: Soft-delete pattern (`deleted_at` timestamp) backed by UI toast notification enabling instant 5-second undo restoration.
- **Indian Financial Formatting**: Tailored currency formatter (`src/lib/money.ts`) delivering Indian Lakh/Crore number grouping (e.g., `₹1,25,000.00`).
- **Advanced Filtering & Pagination**: Filter transactions by custom date range, category, transaction type (income/expense), payment method, and free-text search.

### 3.3 Phase 3: AI Voice Core & Multi-Provider Engine
- **Mic Capture Component**: `MicRecorder.tsx` featuring push-to-talk (hold space/button), tap-to-toggle, 30-second auto-stop timer, live WebAudio gain meter, and visual audio waveform animation.
- **Speech-to-Text (STT) Layer**:
  - Primary provider: **Groq Whisper** (`whisper-large-v3-turbo`) with a specialized vocabulary biasing prompt (`"Hinglish expense log. Words: chai, breakfast, auto, rickshaw, sabzi, recharge, UPI, rupees, sau, hazaar, kal, aaj."`).
  - Fallback provider: **OpenAI Whisper** (`whisper-1`).
  - Optional browser mode: Web Speech API integration (`lang="hi-IN"` / `"en-IN"`).
- **Multi-Provider LLM Parser**: Swappable LLM pipeline support:
  - **Groq Llama 3** (`llama-3.3-70b-versatile` / `llama3-8b-8192`)
  - **Gemini Flash** (`gemini-1.5-flash`)
  - **OpenAI Mini** (`gpt-4o-mini`)
  - **Mock LLM Provider** (for offline testing & evals)
- **Natural Hinglish & Date Resolution**:
  - **Multi-expense parsing**: Handles compound sentences like *"aaj 40 ka breakfast aur 15 ka chai"* into distinct structured items.
  - **Hinglish Number Resolution**: Converts spoken terms (*"sau"*=100, *"dedh sau"*=150, *"dhai hazaar"*=2500, *"lakh"*=100000) into accurate numeric values.
  - **Relative IST Date Resolution**: Resolves *"aaj"*, *"kal"*, *"parso"*, *"pichle somvar"*, *"3 din pehle"* into precise YYYY-MM-DD IST dates.
- **Confirmation Cards & Auto-Save**:
  - Interactive UI card rendering confidence score badges.
  - Allows inline editing of amount, category, date, and payment mode before saving.
  - Auto-save option when all items achieve high confidence (`≥0.85`).
- **Voice Logs Telemetry**: Logs every audio transcription and parsing event into `voice_logs` table (storing latency, raw transcript, parsed JSON, provider metadata, and user corrections).

### 3.4 Phase 4: Golden Utterance Evaluation Suite
- **Evaluation Engine**: `evals/run-eval.ts` benchmarking parser performance against **60+ realistic Indian Hinglish test cases** (`evals/utterances.jsonl`).
- **Target Accuracy Benchmark Metrics**:
  - **Amount Accuracy**: Target ≥95% (Achieved 98% in test suite)
  - **Date Resolution Accuracy**: Target ≥95% (Achieved 100% in test suite)
  - **Category Classification Accuracy**: Target ≥90% (Achieved 100% in test suite)
  - **Transaction Type Accuracy**: Target ≥95% (Achieved 100% in test suite)
- **Automated Vitest Suite**: Integrated into CI test pipeline (`tests/phase4-evals.test.ts`).

### 3.5 Phase 5: Analytics Dashboard, Budgets & CSV Export
- **Financial Analytics API**: `/api/summary` calculating total monthly spending, income vs expense balance, category distribution, and daily trend points.
- **Interactive Visualizations**: Built with **Recharts**:
  - `CategoryPieChart.tsx`: Color-coded category breakdown with hover tooltips and spending percentages.
  - `DailyBarChart.tsx`: Daily spending timeline chart over selected date ranges.
- **Monthly Category Budgets**: `/api/budgets` permitting users to set monthly target limits per category, displaying real-time progress bars and triggering over-budget warnings.
- **RFC 4180 CSV Exporter**: `/api/export` enabling instant CSV file download of filtered transaction records.

### 3.6 Phase 6: Category Management, Profile Settings & PWA
- **Category Customization**: `/api/categories` API & UI enabling users to create custom categories/subcategories, assign icons, pick custom hex colors, and add Hinglish keyword hints.
- **Web App Manifest**: `public/manifest.json` configured for desktop and mobile PWA installation.
- **API Guardrails**: Standardized error responses and rate-limiting helper utilities (`src/lib/rate-limit.ts`).

---

## 4. Partially Implemented & Technical Limitations

| Feature / Subsystem | Current Implementation State | Remaining Gap / Work Needed |
|---------------------|------------------------------|-----------------------------|
| **PWA Offline Mode** | `manifest.json` exists for PWA installability. | Service Worker caching and IndexedDB outbox queue for recording voice notes while offline are not implemented yet. |
| **Web Speech API Instant Mode** | Code contains Web Speech API hooks. | Browser support is limited to Chrome/Edge; returns raw Devanagari script which relies heavily on LLM fallback. |
| **Voice Q&A Query Agent** | Voice input is fully functional for *logging* expenses. | Natural language voice queries (e.g., *"How much did I spend on chai this month?"*) are handled via Dashboard UI filters rather than a dedicated conversational Q&A agent. |
| **Realtime Subscriptions** | Standard TanStack Query caching is used for data fetching. | Supabase Realtime websocket sync is not wired up for multi-device live sync. |

---

## 5. Automated Test Suite & Verification Results

The repository includes a 6-phase automated Vitest suite (`tests/` directory). All test suites pass:

```bash
 ✓ tests/phase1-auth-rls.test.ts (4 tests)
 ✓ tests/phase2-transactions-crud.test.ts (5 tests)
 ✓ tests/phase3-voice-core.test.ts (3 tests)
 ✓ tests/phase4-evals.test.ts (1 test - 60 Golden Utterances)
 ✓ tests/phase5-dashboard-budgets-export.test.ts (3 tests)
 ✓ tests/phase6-settings-categories-pwa.test.ts (2 tests)

 Test Files: 6 passed (6)
      Tests: 18 passed (18)
```

---

## 6. Future Works & Product Roadmap (Phase 7+)

1. **Conversational Voice Query Engine**:
   - Build a `/api/voice/query` endpoint allowing users to ask natural questions like *"is mahine zomato pe kitna kharcha hua?"* or *"compare this week's spending with last week"*.
   - Use LLM Tool Calling to execute SQL summary queries dynamically and generate natural language audio/text answers.

2. **Full PWA Offline Voice Logging**:
   - Implement a Service Worker with Workbox + IndexedDB.
   - Record audio blobs locally when offline and auto-sync with `/api/voice/transcribe` as soon as internet connection is restored.

3. **WhatsApp & Telegram Bot Integration**:
   - Expose webhook endpoints (`/api/webhooks/whatsapp`, `/api/webhooks/telegram`) enabling users to forward voice notes or quick text messages to a bot for zero-click expense logging.

4. **Bank SMS & UPI Notification Parsing**:
   - Build an optional client-side parser or Android companion app that reads incoming bank SMS messages (e.g., *"Debited INR 450.00 via UPI to Swiggy"*) and drafts pending expense entries.

5. **Receipt OCR & Vision Extraction**:
   - Add image upload feature powered by Gemini 1.5 Flash Vision / GPT-4o vision to extract vendor, line items, tax, and total from printed paper receipts.

6. **Expanded Regional Indian Language Support**:
   - Extend STT prompts and eval datasets for regional Indian languages including **Odia, Bengali, Tamil, Telugu, Marathi, Gujarati, and Kannada**.

7. **Shared Wallets & Roommate Expense Splitting**:
   - Introduce group ledgers (e.g. flatmates, trip expenses) with automated Splitwise-style balance settlement calculations.

---
*Document last updated: October 2026*
