# Diel: Technical Design & Phased Implementation Roadmap

**Diel** is a multi-user, offline-first responsive web application (PWA) for tracking four interconnected pillars of daily health: **Water Intake**, **Food & Nutrition**, **Exercise & Strength**, and **Sleep**. Designed with a clean Apple Health / Oura aesthetic, Diel balances frictionless 1-tap logging with deep domain tracking, AI-assisted insights, and wearable data imports.

---

## 1. Product Vision & Architecture

### 1.1 Tech Stack
- **Framework**: Next.js (App Router, TypeScript, React)
- **Styling & Theme**: Tailwind CSS v4 + `next-themes` (System default, full Light & Dark mode)
- **Database & ORM**: PostgreSQL + Drizzle ORM (`drizzle-orm`, `pg`, `drizzle-kit`)
- **Authentication**: Better Auth (`better-auth`) stored in PostgreSQL (Email + Password, optional Google & GitHub OAuth)
- **Validation**: Zod (shared client/server schemas)
- **PWA & Offline Sync**: Serwist Service Worker + IndexedDB (`dexie`) mirror & outbox + Background Sync + Web Push
- **AI Adapter (Phase 4)**: Pluggable Vercel AI SDK adapter (Google Gemini default, OpenAI/Anthropic swappable, optional encrypted user BYOK key)
- **Wearables (Phase 5)**: File parsers (Apple Health `export.xml`, Google Health Connect JSON, Strava GPX/TCX, CSV) + Strava OAuth2 live sync

### 1.2 System Architecture

```mermaid
flowchart TB
  subgraph Client["Browser / Installable PWA"]
    UI["Next.js App Router UI (React + Tailwind)"]
    IDB["IndexedDB Store + Mutation Queue"]
    SW["Service Worker + Web Push Handler"]
    UI <--> IDB
    IDB <--> SW
  end

  subgraph Server["Next.js Server / API Routes"]
    Auth["Better Auth (/api/auth/*)"]
    API["Domain API Routes (/api/water, food, exercise, sleep, dashboard, analytics, preferences, reminders, push, export, account)"]
    SyncAPI["Delta Sync Endpoint (/api/sync)"]
    AI["Pluggable AI Adapter - Vercel AI SDK (Phase 4)"]
    Import["Wearable Parsers & Strava OAuth (Phase 5)"]
  end

  subgraph Storage["Data & External Services"]
    PG[("PostgreSQL (Drizzle ORM)")]
    Nutrition["Open Food Facts / USDA API"]
    LLM["Gemini / OpenAI / Anthropic (Phase 4)"]
    Strava["Strava API (Phase 5)"]
    Obj["Optional S3 / Cloudflare R2 (Meal Photos, Phase 4)"]
  end

  UI <--> Auth
  UI <--> API
  SW <--> SyncAPI
  Auth <--> PG
  API <--> PG
  SyncAPI <--> PG
  API <--> Nutrition
  AI <--> LLM
  AI <--> Obj
  Import <--> Strava
  Import <--> PG
```

---

## 2. Database Schema & Offline-Sync Conventions

### 2.1 Sync-Ready Table Conventions
Every domain table supports offline-first sync and future wearable deduplication without breaking migrations:
- **Primary Key**: Client-generatable `uuid("id").primaryKey().defaultRandom()`.
- **User Ownership**: `userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" })` (matching Better Auth's `text` `user.id`).
- **Timestamps**: `createdAt`, `updatedAt` (`timestamp with time zone`, default `now()`).
- **Soft-Delete Tombstone**: `deletedAt: timestamp("deleted_at", { withTimezone: true })` (`NULL` = active; non-null = tombstone for delta sync).
- **Origin & Deduplication**: `source` (`'manual' | 'ai' | 'apple_health' | 'health_connect' | 'strava' | 'csv'`) and `externalId` (optional external identifier for idempotent imports).

- **Edit Time**: the four log tables also have `editedAt`, the time of the last edit by the editing device's clock. It decides sync conflicts. `updatedAt` is always server time and drives delta pulls.

### 2.2 Entity Overview

| Area | Table | Purpose |
| --- | --- | --- |
| **Auth (Better Auth)** | `user`, `session`, `account`, `verification` | User accounts, sessions, password hashes, OAuth tokens |
| **Preferences** | `user_preferences` | Unit system (`metric`/`imperial`), timezone, daily targets, dynamic hydration settings, AI provider & encrypted BYOK key |
| **Water** | `water_logs` | Timestamped drink entries (`amount_ml`, `beverage_type`, `hydration_factor`, `effective_ml`) |
| **Water** | `water_presets` | Quick-add 1-tap containers & drink types |
| **Food** | `food_logs` | Meal entries (`meal_type`, `name`, `calories`, `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, servings, AI/nutrition metadata) |
| **Food** | `favorite_meals` | Saved meals for 1-tap re-logging |
| **Food** | `nutrition_cache` | Cached Open Food Facts and USDA search and barcode responses with expiry |
| **Exercise** | `exercise_logs` | Quick activities & structured workouts (`category`, `activity_type`, `duration_minutes`, `intensity`, `calories_burned`, `distance_meters`) |
| **Exercise** | `workout_sets` | Strength sets linked to `exercise_logs` (`exercise_name`, `set_number`, `reps`, `weight_kg`, `rpe`, `is_warmup`, `is_pr`) |
| **Exercise** | `exercise_library`, `workout_templates`, `workout_template_exercises` | Exercise catalog & reusable workout templates |
| **Sleep** | `sleep_logs` | Night sleep & naps (`bedtime`, `wake_time`, `sleep_date`, `duration_minutes`, `is_nap`, `quality_rating`, sleep stages, `tags`) |
| **PWA & Push** | `push_subscriptions`, `reminder_schedules` | Web Push keys & configurable reminder rules |
| **AI Coach (Phase 4, planned)** | `ai_insights` | Weekly summaries, anomaly alerts, habit recommendations (schema defined, runtime planned) |
| **Wearables (Phase 5, planned)** | `wearable_connections`, `import_jobs` | Strava OAuth tokens & file import job tracking (schema defined, runtime planned) |

---

## 3. Domain Rules & Calculations

### 3.1 Canonical Units
All measurements are stored in canonical **metric** units internally and converted at the UI and export boundaries according to `user_preferences.unit_system`:
- **Volume**: `ml` (UI converts to/from `fl oz`, `1 fl oz = 29.5735 ml`)
- **Weight**: `kg` (UI converts to/from `lb`, `1 kg = 2.20462 lb`)
- **Distance**: `meters` (UI displays `km` or `mi`, `1 mi = 1609.344 m`)
- **Energy & Macros**: `kcal`, `grams`
- **Duration**: `minutes`

### 3.2 Hydration Multipliers & Dynamic Daily Goal
Water intake supports beverage hydration multipliers so effective hydration reflects what was consumed:
- `water`: `1.0`
- `electrolytes`: `1.15`
- `milk`: `1.0`
- `tea`: `0.9`
- `juice`: `0.9`
- `coffee`: `0.8`
- `other`: `0.85`

`effective_ml = Math.round(amount_ml * hydration_factor)`

When `dynamic_hydration_enabled` is `true`, the effective daily hydration target adjusts automatically based on logged exercise minutes for that day:

`dynamic_water_goal_ml = base_water_goal_ml + (total_exercise_minutes * hydration_ml_per_exercise_min)` (default `+12 ml` per active minute).

### 3.3 Sleep Date Attribution
- Sleep sessions are attributed to the **local calendar date of `wake_time`** (`sleep_date`, `YYYY-MM-DD`).
- A bedtime of `23:15` on Dec 17 with a wake time of `07:05` on Dec 18 counts toward **Dec 18**.
- Naps (`is_nap = true`) are tracked separately on the wake date so users can distinguish primary overnight sleep from daytime naps while viewing total rest.

### 3.4 Streaks
A domain streak counts consecutive calendar days (ending today or yesterday if today is not yet completed) where the user met their daily target:
- **Water**: `effective_ml >= dynamic_water_goal_ml`
- **Food**: At least 1 food log on the day (or within calorie tracking range)
- **Exercise**: `total_exercise_minutes >= exercise_goal_minutes`
- **Sleep**: `main_sleep_minutes >= sleep_goal_minutes`

---

## 4. API Surface & Security

### 4.1 Authentication & Isolation
- Every domain API route calls `requireApiSession()`, returning `401 Unauthorized` if no valid Better Auth session exists.
- All database reads, updates, and soft-deletes filter by `eq(table.userId, session.user.id)` and `isNull(table.deletedAt)`.
- Request payloads are validated with strict Zod schemas before hitting PostgreSQL.

- `/api/cron/reminders` has no user session. It requires `Authorization: Bearer $CRON_SECRET`.

### 4.2 Data Portability & Account Deletion
- **JSON Export (`GET /api/export?format=json`)**: Returns a JSON archive of preferences, presets, water logs, food logs, favorite meals, exercise logs (with nested sets), workout templates (with exercises), custom exercises, sleep logs, and reminder schedules.
- **CSV Export (`GET /api/export?format=csv`)**: Exports a unified chronological activity CSV with **CSV formula injection sanitization** (any cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with `'`).
- **Account Deletion (`DELETE /api/account`)**: Deletes the `user` row inside PostgreSQL (`ON DELETE CASCADE` removes all domain data and Better Auth sessions/accounts) and clears session cookies.

### 4.3 Secret Handling (Future AI BYOK)
User-provided AI API keys (Phase 4) will be encrypted server-side using AES-256-GCM keyed from a dedicated server secret before storing in `user_preferences.encrypted_ai_api_key` and never returned in plaintext to the client.

### 4.4 Offline Sync
- **Local first**: the UI reads and writes one IndexedDB database per user (`src/lib/offline/`). Browsers that block IndexedDB fall back to the REST API.
- **Shared math**: `src/lib/health/dashboard.ts` and `src/lib/health/log-values.ts` run on both the server and the client, so numbers match before and after a sync.
- **Queue**: water, food, exercise, sleep entries (creates, edits, deletes), water presets, favorite meals, workout templates, and preference patches are queued in `outbox`, one item per entry (preference patches merge under a single id). Reminders and account auth still require a connection.
- **Pull (`GET /api/sync`)**: rows changed since an opaque cursor, 500 per table and page. Once every table is read, the cursor steps back to 30 seconds before the pull began, so rows from slow transactions are not missed.
- **Push (`POST /api/sync`)**: up to 50 changes. Each is applied on its own and returns `applied`, `stale`, `rejected`, or `failed` with the server's record. The newest `editedAt` wins, and clocks running ahead are limited to server time.
- **Accounts**: every request names the account the queue belongs to. A mismatch with the session returns `409`, so one user's entries never reach another account.
- **Sign-out** deletes the local database, cached pages, and push subscription.

### 4.5 Service Worker & Reminders
- `src/app/sw.ts` is built by `@serwist/turbopack` and served at `/serwist/sw.js`. It precaches scripts and styles, caches signed-in pages network-first, and never caches `/api/*`.
- Each user has one `reminder_schedules` row per slot (`water`, `breakfast`, `lunch`, `dinner`, `workout`, `bedtime`). Times are local to `user_preferences.timezone`.
- An occurrence is claimed in the database before it is sent, so overlapping checks never send it twice. Reminders more than 15 minutes late are skipped, as are meals and workouts already logged and water once the goal is met.
- Push endpoints are limited to known push service hosts, because the server sends requests to them.

---

## 5. Five-Phase Implementation Roadmap

### Phase 1: Core Foundation, Auth, Dashboard & Manual Logging (Complete)
- Next.js App Router + TypeScript + Tailwind CSS v4 + Drizzle PostgreSQL schema (all Phase 1-5 tables defined cleanly).
- Better Auth (email/password + optional Google & GitHub OAuth).
- Responsive Apple Health / Oura UI shell (desktop sidebar, mobile bottom nav, Light/Dark mode toggle) + installable PWA manifest.
- Unified Daily Dashboard: date navigation, 4 SVG progress rings, inline quick-add water controls, streaks, and unified chronological timeline.
- Full CRUD for **Water** (presets, beverage multipliers, dynamic exercise goal), **Food** (meals, macros, saved favorites), **Exercise** (quick activity + strength sets builder), and **Sleep** (bedtime/wake auto-duration, naps, quality 1-5, factor tags, optional sleep stages/latency).
- **Settings**: metric/imperial units, daily goals, JSON/CSV data export, self-service account deletion.
- Unit tests for domain math, units, hydration, sleep attribution, streaks, CSV sanitization, and Zod validators.

### Phase 2: Nutrition Search, Workout Routines & Analytics (Complete)
- Nutrition DB search proxy & cache (Open Food Facts + USDA FoodData Central) with manual/camera barcode lookup and serving multiplier support.
- Seeded & custom `exercise_library`, reusable `workout_templates`, live rest timer, automatic Personal Record (PR) detection on `workout_sets`, and interactive 3D rotatable vector form guides for 65 exercises.
- 7/30/90-day trend charts per domain + cross-domain correlation visualizations (`/trends`, e.g., sleep duration/quality vs. next-day workout volume, hydration vs. exercise).

### Phase 3: Offline-First PWA & Web Push Reminders (Complete)
- Service Worker (`serwist` / Workbox) with app shell and `/offline` fallback caching.
- Client-side IndexedDB mirror & outbox queue (`dexie`) enabling offline logging for all 4 domains.
- `/api/sync` delta pull/push endpoint using `updatedAt` and `deletedAt` tombstones with Last-Write-Wins conflict resolution (`editedAt`).
- Web Push subscription management (`push_subscriptions`) and scheduled reminders (`reminder_schedules`) for hydration, meals, workouts, and bedtime.
- Custom non-native controls across forms and settings (`Calendar`, `TimeWheel`, `SelectRow`, searchable timezone sheet, and in-app form validation).

### Phase 4: Pluggable AI Logging & Health Coach (Planned)
- Vercel AI SDK adapter defaulting to Google Gemini, swappable to OpenAI/Anthropic, with optional encrypted user BYOK key in Settings.
- Natural-language meal parser (`"2 scrambled eggs, sourdough toast, and black coffee"`) & ephemeral meal photo estimation (optional S3/R2 storage).
- AI Health Coach generating weekly summaries, anomaly detection, and actionable habit recommendations stored in `ai_insights`.

### Phase 5: Wearable Imports & Strava Live Sync (Planned)
- Streaming/chunked parsers for Apple Health (`export.xml`), Google Health Connect (JSON), Strava (`GPX`/`TCX`), and generic CSV.
- Idempotent ingestion keyed on `(user_id, source, external_id)` with `import_jobs` progress tracking.
- Strava OAuth2 connection (`wearable_connections`) + webhook receiver for automatic workout syncing.
