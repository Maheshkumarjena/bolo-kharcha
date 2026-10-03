# 🎙️ Bolo-Kharcha — AI Voice Expense Tracker for India

> Say it once. It's logged. No typing, no forgetting.
>
> *"aaj 40 ka breakfast liya aur 15 ka chai"* → two expenses, right categories, today's date, saved to your account.

(Working name: **Bolo-Kharcha**. Rename freely.)

---

## 0. How to use this file

1. Put this README in an empty repo root.
2. Open it in Claude Code / Cursor / Antigravity / Codex.
3. Paste the **Master Prompt (Section 14)** into the agent. It tells the agent to read this file and build **phase by phase**, stopping after each phase for you to verify.
4. Copy `.env.example` (Section 12) to `.env.local` and fill in keys.

> ⚠️ Model names for Groq / Gemini / OpenAI change often. All model names live in env vars. Before coding, the agent must check each provider's current docs for model names, free-tier limits and SDK usage — do **not** trust the names in this file blindly.

---

## 1. Product vision

**Problem:** Indians spend in small, frequent, mostly cash/UPI amounts (chai, auto, tiffin). Typing each one into an app is tedious, so people stop tracking.

**Solution:** An expense tracker where **voice is the primary input**. Speak naturally in Hindi / English / Hinglish, even several expenses in one sentence. The AI extracts amount, category, date, payment mode and note, shows a quick confirmation, and stores it under the logged-in user.

**USP:** Fastest possible logging — hold a button, speak, release. Under ~5 seconds end to end.

### Target user
Students, young professionals, freelancers, households tracking daily spending in ₹.

### Non-goals for v1
Bank/SMS/UPI auto-import, multi-currency, shared/family accounts, native mobile apps, receipts OCR. (See Roadmap.)

---

## 2. Feature list

### MVP (must have)
| # | Feature | Notes |
|---|---------|-------|
| 1 | **Auth** | Email + password and Google login. Every row of data belongs to a user. |
| 2 | **Voice logging** | Push-to-talk mic button → transcript → parsed expenses. |
| 3 | **Multi-expense utterances** | "40 ka breakfast aur 15 ka chai" → 2 items. |
| 4 | **Hinglish/Hindi understanding** | Roman Hindi, Devanagari, English, mixed. |
| 5 | **Smart dates** | aaj, kal, parso, "pichle somvar", "3 din pehle", "1 october". |
| 6 | **Confirm-before-save card** | Editable amount/category/date. Setting: "auto-save when confident". |
| 7 | **Text fallback** | Type the same sentence if mic isn't available. |
| 8 | **Manual add / edit / delete** | Full CRUD. Soft delete with undo toast. |
| 9 | **Categories + subcategories** | Seeded defaults, user can add custom. |
| 10 | **Income entries** | "salary aaya 25000", "dost ne 500 wapas kiye". |
| 11 | **Payment mode** | UPI / Cash / Card / Other (detected from speech, e.g. "gpay se"). |
| 12 | **Dashboard** | Today / week / month totals, category pie, daily bar chart. |
| 13 | **List with filters** | Date range, category, payment mode, search, pagination. |
| 14 | **Monthly budgets** | Per category budget + progress bar + over-budget warning. |
| 15 | **CSV export** | Respecting current filters. |
| 16 | **Indian formatting** | ₹ symbol, lakh/crore grouping (₹1,25,000), IST dates. |
| 17 | **Voice query (stretch)** | "is mahine chai pe kitna gaya?" → answer. |

### Post-MVP
Recurring expenses, PWA install + offline queue, WhatsApp/Telegram bot, Odia/Bengali/Tamil/Telugu/Marathi, UPI SMS import, receipt scan, weekly AI insights, shared wallets.

---

## 3. Tech stack (and why)

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | **Next.js (App Router) + TypeScript** | Frontend and API routes in one repo; API keys stay server-side. |
| UI | **Tailwind CSS + shadcn/ui + lucide-react** | Fast, clean, mobile-first. |
| Charts | **Recharts** | Simple pie/bar. |
| Auth + DB | **Supabase** (Postgres + Auth + Row Level Security) | Free tier, real Postgres, auth built in, **RLS enforces per-user data isolation at the database level**. |
| Validation | **Zod** | One schema validates LLM output, API input and forms. |
| Data fetching | **TanStack Query** | Caching, optimistic updates. |
| Speech-to-text | **Groq Whisper** (primary, free tier) → **OpenAI transcription** (fallback) → **Web Speech API** (optional instant mode) | See Section 6. |
| Parsing LLM | **Provider-agnostic**: Groq (Llama) / Gemini Flash / OpenAI mini | Switch by one env var. |
| Hosting | **Vercel** (app) + **Supabase** (db/auth) | Free to start. |
| Tests | **Vitest** + a golden-utterance eval script | Parser quality is the product. |

---

## 4. Architecture

```
┌──────────────────────────── Browser (Next.js client) ─────────────────────────────┐
│  Mic button (MediaRecorder) ──► audio blob (webm/opus, ≤ 30s)                      │
│  Text box fallback ─────────────────────────────────┐                              │
│  Confirm card (editable) ◄── parsed expenses ◄──────┼──────────────┐               │
└──────────────┬──────────────────────────────────────┼──────────────┼───────────────┘
               │ multipart/form-data                  │ JSON         │
               ▼                                      ▼              │
┌──────────────────────────── Next.js Route Handlers (server) ───────┼───────────────┐
│ POST /api/voice/transcribe  ──► STT provider (Groq/OpenAI) ─► text │               │
│ POST /api/voice/parse       ──► LLM provider  (Groq/Gemini/OpenAI) ┘               │
│        │  inputs: transcript, user's categories, today's date (IST)                │
│        │  output: Zod-validated { expenses[], clarification? }                     │
│ POST /api/expenses (batch)  ──► Supabase (user JWT → RLS)                          │
│ GET/PATCH/DELETE /api/expenses, /api/categories, /api/budgets, /api/export, ...    │
│ All routes: verify session → rate limit → validate (Zod) → act                     │
└───────────────────────────────────────────┬───────────────────────────────────────┘
                                            ▼
                    ┌────────────── Supabase ──────────────┐
                    │ Auth (users)                         │
                    │ Postgres: profiles, categories,      │
                    │ transactions, budgets, voice_logs    │
                    │ RLS: user_id = auth.uid() everywhere │
                    └──────────────────────────────────────┘
```

### Request flow (happy path)
1. User holds mic → `MediaRecorder` records → release → blob uploaded to `/api/voice/transcribe`.
2. Server sends audio to Whisper with `language=hi` hint + a Roman-script biasing prompt → returns transcript.
3. Client sends transcript to `/api/voice/parse`. Server loads the user's categories, computes today's date in `Asia/Kolkata`, calls the LLM with a JSON schema, validates with Zod.
4. Client shows confirm cards (or auto-saves if every item has `confidence ≥ 0.85` and the user enabled auto-save).
5. Client posts confirmed items to `/api/expenses` → inserted with `user_id` → dashboard refreshes.
6. A `voice_logs` row stores transcript + parsed JSON + provider + latency for debugging and evals.

### Key design decisions
- **Server-side keys only.** Never expose any API key to the browser.
- **Today's date is passed to the LLM** (never let the model guess). Timezone fixed to IST for v1; stored as a `date`.
- **Two-step (STT then LLM) instead of audio-native LLM** so each part is swappable, cheap and debuggable.
- **LLM only extracts; code validates.** Zod rejects bad output; one automatic retry; then fall back to "couldn't understand, please edit manually".
- **Category list is injected per request**, so custom user categories work without retraining/prompt edits.
- **RLS is the security boundary**, not just API checks.

---

## 5. Data model (Postgres / Supabase)

```sql
-- Extensions
create extension if not exists "pgcrypto";

-- Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  currency text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  auto_save_voice boolean not null default false,
  preferred_language text not null default 'hinglish',
  created_at timestamptz not null default now()
);

-- Categories (two-level: parent_id null = category, else subcategory)
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.categories(id) on delete cascade,
  name text not null,
  slug text not null,
  icon text,
  color text,
  kind text not null default 'expense' check (kind in ('expense','income')),
  keywords text[] not null default '{}',   -- Hinglish hints: {'chai','chaay','tea'}
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

-- Transactions (expenses AND income)
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'expense' check (type in ('expense','income')),
  amount numeric(12,2) not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  subcategory_id uuid references public.categories(id) on delete set null,
  description text,                         -- "breakfast", "chai"
  merchant text,
  payment_method text check (payment_method in ('upi','cash','card','netbanking','other')),
  occurred_on date not null,                -- the date spent (IST)
  source text not null default 'voice' check (source in ('voice','text','manual')),
  raw_transcript text,
  confidence numeric(3,2),
  voice_log_id uuid,
  deleted_at timestamptz,                   -- soft delete
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.transactions (user_id, occurred_on desc) where deleted_at is null;
create index on public.transactions (user_id, category_id);

-- Budgets (monthly, per category; category_id null = overall budget)
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  month date not null,                      -- first day of month
  amount numeric(12,2) not null check (amount > 0),
  unique (user_id, category_id, month)
);

-- Voice logs (debugging + evals)
create table public.voice_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transcript text not null,
  parsed jsonb,
  stt_provider text, llm_provider text, llm_model text,
  stt_ms int, llm_ms int,
  status text not null default 'ok' check (status in ('ok','invalid_output','error','needs_clarification')),
  user_corrected boolean not null default false,
  created_at timestamptz not null default now()
);

-- Row Level Security: every table, same pattern
alter table public.profiles     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;
alter table public.voice_logs   enable row level security;

create policy "own profile"      on public.profiles     for all using (id = auth.uid())      with check (id = auth.uid());
create policy "own categories"   on public.categories   for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own transactions" on public.transactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own budgets"      on public.budgets      for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own voice logs"   on public.voice_logs   for all using (user_id = auth.uid()) with check (user_id = auth.uid());
```

---

## 6. Voice pipeline details

### 6.1 Capture (client)
- `MediaRecorder` with `audio/webm;codecs=opus` (fallback `audio/mp4` for Safari).
- **Push-to-talk** (hold) and **tap-to-toggle** modes. Show live waveform/timer, auto-stop at 30s.
- Handle: mic permission denied, no mic, HTTPS requirement (works on `localhost` and Vercel).
- Keyboard shortcut: hold `Space` on desktop.

### 6.2 Speech-to-text (server)
Provider interface:
```ts
interface SttProvider { transcribe(audio: Blob, opts: { languageHint?: string; prompt?: string }): Promise<{ text: string; ms: number }> }
```
- **Primary: Groq Whisper** (OpenAI-compatible audio endpoint, generous free tier — verify current limits).
- **Fallback: OpenAI transcription model** if Groq errors / rate-limits.
- **Optional instant mode: browser Web Speech API** (`SpeechRecognition`, `lang="hi-IN"` or `en-IN`). Free and live, but Chrome/Edge only and inconsistent on Hinglish; it often returns Devanagari. Offer as a toggle "Fast mode (Chrome)", not the default.
- Whisper `prompt` param to bias vocabulary and **Roman script**, e.g.:
  `"Hinglish expense log. Words: chai, breakfast, auto, rickshaw, sabzi, recharge, UPI, rupees, sau, hazaar, kal, aaj."`
- Always pass the transcript to the LLM as-is; the LLM must handle Roman Hindi, Devanagari and English.

### 6.3 Parsing (server)
- Provider interface: `parseExpenses({ transcript, categories, todayIST, weekdayIST }) → ParsedResult`.
- Use **structured output / JSON mode** where supported, **and** validate with Zod regardless.
- Temperature `0`–`0.1`. One retry with the validation error appended.
- Target: parse latency < 1.5s on Groq.

### 6.4 Output schema (Zod, source of truth)
```ts
const ParsedItem = z.object({
  type: z.enum(["expense", "income"]),
  amount: z.number().positive(),                 // in INR, plain number
  category_slug: z.string(),                     // MUST be one of the provided slugs
  subcategory_slug: z.string().nullable(),       // MUST be a provided subcategory slug or null
  description: z.string().max(80),               // short, Title Case: "Breakfast", "Chai"
  merchant: z.string().nullable(),
  payment_method: z.enum(["upi","cash","card","netbanking","other"]).nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // resolved absolute date
  confidence: z.number().min(0).max(1),
});
const ParsedResult = z.object({
  items: z.array(ParsedItem),
  needs_clarification: z.string().nullable(),    // a question to ask the user, in the user's language
});
```

### 6.5 The parser system prompt (store in `src/lib/ai/parser-prompt.ts`)

```text
You are the parsing engine of an Indian expense-tracking app. The user speaks in Hindi,
English or Hinglish (Roman or Devanagari script, often mixed). You receive a speech
transcript that may contain recognition errors. Extract every money transaction mentioned.

CONTEXT (injected per request)
- Today's date (IST): {{TODAY}} ({{WEEKDAY}})
- Currency: INR (₹)
- Allowed categories (slug: name [subcategories: slug, ...] [keywords]):
{{CATEGORY_LIST}}

RULES
1. Output ONLY valid JSON matching the schema. No prose, no markdown.
2. One item per transaction. "40 ka breakfast aur 15 ka chai" => two items.
3. Default type is "expense". Use "income" for: salary aaya, mila, received, wapas aaye,
   kamaya, credited, bonus, pocket money mila.
4. Amounts: convert spoken numbers to plain numbers.
   - "sau"=100, "do sau"=200, "dedh sau"=150, "dhai/adhai sau"=250, "hazaar"=1000,
     "dedh hazaar"=1500, "dhai hazaar"=2500, "lakh"=100000, "k"=1000, "pachas"=50, "bees"=20.
   - Handle "40 rupay", "₹40", "40 rs", "forty", "chalis" etc.
   - If a number is clearly a quantity, not money ("2 chai 30 ka"), amount is the money value (30),
     and mention quantity in description ("Chai x2").
5. Category: choose the best matching slug from the allowed list ONLY. Use keywords as hints.
   Prefer the most specific subcategory. If nothing fits, use "other". Never invent slugs.
6. description: short, clean, English Title Case ("Breakfast", "Chai", "Auto Fare").
7. Dates: resolve to absolute YYYY-MM-DD using today's date.
   aaj=today, kal=yesterday (past context: "kal liya/kharcha kiya"), parso=day before yesterday,
   "X din pehle"=today-X, "pichle somvar"=most recent past Monday, "is hafte" with no day = today.
   Ambiguity: "kal" with a future verb ("kal jaunga") is not a past expense — ignore such items.
   If no date is spoken, use today. If different items have different dates, set each one.
   Never output a future date.
8. payment_method: "gpay/phonepe/paytm/upi se" => upi; "cash/naqad" => cash; "card" => card;
   otherwise null.
9. merchant: only if explicitly named (Zomato, Swiggy, Uber, DMart ...). Otherwise null.
10. confidence: 0.9+ clear; 0.6-0.85 guessed category or noisy transcript; <0.6 very unsure.
11. If the transcript has no financial transaction, return items: [] and needs_clarification
    with a short friendly question in the user's language.
12. If an amount is missing for a mentioned purchase, still return needs_clarification asking
    for the amount; do not guess amounts.
```

---

## 11. Build phases

### Phase 1 — Foundation & Auth
- Scaffold Next.js + TS + Tailwind + shadcn/ui; ESLint/Prettier; folder structure.
- Supabase project wiring, migrations folder (`supabase/migrations/*.sql`) with Section 5 schema + RLS + signup trigger seeding categories.
- Email + Google login, protected routes via middleware, logout, profile row.
- **Done when:** two test users sign up, each sees only their own seeded categories.

### Phase 2 — Manual expense CRUD + list
- Transactions API + UI: add/edit/soft-delete/undo, list with filters/search/pagination, INR formatting.
- **Done when:** full CRUD works; RLS test passes.

### Phase 3 — Voice core ⭐
- Mic recorder component, `/api/voice/transcribe`, `/api/voice/parse`, provider abstraction (Groq default), Zod validation, retry/fallback, `voice_logs`.
- Confirm cards, save-all, undo, text fallback.
- **Done when:** *"aaj 40 ka breakfast lia or 15 ka chai"* produces two correct cards dated today and saves them.

### Phase 4 — Eval harness & prompt hardening
- `evals/` set, `npm run eval`, deterministic post-processor. Compare providers; pick defaults.
- **Done when:** targets in Section 10 are met or documented gaps are listed.

### Phase 5 — Dashboard, budgets, export
- `/api/summary`, charts, KPI cards, budgets with progress/warnings, CSV export.

### Phase 6 — Polish & ship
- Settings (auto-save toggle), categories manager, empty/error/loading states, a11y pass, rate limiting, README setup docs, deploy to Vercel + Supabase, PWA manifest (installable).

### Phase 7 (stretch)
- Voice queries, recurring expenses, offline queue, more Indian languages (Odia, Bengali, Tamil, Telugu, Marathi — Whisper supports many), WhatsApp/Telegram bot.
