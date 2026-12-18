# AGENTS.md

Authoritative guide for AI coding agents working in **Diel** (`diel`).

---

## 1. Project Overview & Roadmap

**Diel** is a multi-user, offline-first responsive web application (PWA) for tracking four daily health pillars:
- **Water Intake** (`sky-500`): Quick presets, beverage hydration multipliers, dynamic exercise-adjusted goals.
- **Food & Nutrition** (`emerald-500`): Meal logging, calorie & macro targets, saved favorite meals.
- **Exercise & Workouts** (`orange-500`): Cardio/activity logging plus structured strength sets.
- **Sleep & Recovery** (`indigo-500`): Bedtime/wake-time tracking, naps, quality ratings, tags, and sleep stages.

For the full 5-phase architecture (Phase 2 Nutrition Search & Analytics, Phase 3 Offline IndexedDB + Web Push, Phase 4 Pluggable AI Health Coach, Phase 5 Wearable Imports & Strava Sync), always consult [`docs/DESIGN.md`](./docs/DESIGN.md) before designing new features.

---

## 2. Tech Stack & Repository Layout

- **Framework**: Next.js 16 (App Router, React 19, TypeScript strict mode)
- **Styling & Theme**: Tailwind CSS v4 + `next-themes` (Light/Dark/System)
- **Database & ORM**: PostgreSQL + Drizzle ORM (`drizzle-orm`, `pg`, `drizzle-kit`)
- **Authentication**: Better Auth (`better-auth`) backed by PostgreSQL
- **Validation**: Zod
- **Testing**: Vitest

### Directory Map
- `docs/DESIGN.md`: System architecture, DB conventions, domain math, and 5-phase roadmap.
- `src/db/schema/`: Modular Drizzle schema (`auth.ts`, `preferences.ts`, `water.ts`, `food.ts`, `exercise.ts`, `sleep.ts`, `future.ts`, `index.ts`).
- `src/db/index.ts`: Lazy-safe PostgreSQL connection & `isDatabaseConfigured()`.
- `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/session.ts`: Better Auth server/client setup and session helpers.
- `src/lib/health/`: Pure domain logic (`units.ts`, `hydration.ts`, `sleep.ts`, `streaks.ts`, `dates.ts`, `export.ts`) + `__tests__/`.
- `src/lib/validators/`: Zod schemas shared by API routes and client forms.
- `src/lib/dashboard-service.ts`: Unified daily aggregation, streak calculation, and timeline builder.
- `src/app/api/`: Authenticated REST API routes (`/api/water*`, `/api/food*`, `/api/exercise*`, `/api/sleep*`, `/api/dashboard`, `/api/preferences`, `/api/export`, `/api/account`, `/api/health`, `/api/auth/[...all]`).
- `src/app/(auth)/`: Public `/login` and `/register` pages.
- `src/app/(app)/`: Authenticated app shell and pages (`/`, `/water`, `/food`, `/exercise`, `/sleep`, `/settings`).
- `src/components/`: UI primitives (`ui/`), layout (`layout/`), theme provider (`providers/`), and domain client views.

---

## 3. Critical Architectural Invariants & Guardrails

1. **Canonical Metric Storage**:
   - Store all measurements in canonical metric units in PostgreSQL: `ml`, `kg`, `meters`, `grams`, `kcal`, `minutes`.
   - Convert to/from `imperial` (`fl oz`, `lb`, `mi`) only at UI and export boundaries using `src/lib/health/units.ts`.
2. **Sync-Ready Schema & Soft Deletes**:
   - Better Auth's `user.id` is `text`. Every domain table's `userId` foreign key MUST be `text("user_id").notNull().references(() => user.id, { onDelete: "cascade" })`.
   - Domain table primary keys use client-generatable `uuid("id").primaryKey().defaultRandom()`.
   - Never hard-delete domain logs (`water_logs`, `water_presets`, `food_logs`, `favorite_meals`, `exercise_logs`, `workout_sets`, `sleep_logs`). Always set `deletedAt = new Date()` and `updatedAt = new Date()`, and always filter queries with `isNull(table.deletedAt)`.
   - Preserve `source` and `externalId` columns for idempotent wearable imports.
3. **Authentication & Tenant Isolation**:
   - Every `/api/*` route (except `/api/health` and `/api/auth/[...all]`) MUST call `requireApiSession()` from `src/lib/session.ts`.
   - Every database query, update, and soft-delete MUST filter by `eq(table.userId, session.user.id)`.
   - Authenticated pages under `src/app/(app)/` rely on `requirePageSession()` in `src/app/(app)/layout.tsx`.
4. **Build-Safe Lazy Database & Auth Initialization**:
   - `src/db/index.ts` and `src/lib/auth.ts` MUST NOT throw at module evaluation time when `DATABASE_URL` or `BETTER_AUTH_SECRET` is unset (so `next build` succeeds in CI/environments without a live DB).
   - Mark dynamic API routes and authenticated layouts/pages with `export const dynamic = "force-dynamic"`.
5. **Next.js 16 Async Request APIs**:
   - Always `await params`, `await searchParams`, `await headers()`, and `await cookies()`.
6. **Tailwind CSS v4 Dark Mode**:
   - Preserve `@custom-variant dark (&:where(.dark, .dark *));` in `src/app/globals.css` so `next-themes` (`attribute="class"`) toggles dark mode reliably.
   - Do not use `next/font/google` in `src/app/layout.tsx` unless offline build fallback is verified; Inter is self-hosted from `src/app/fonts/` with `next/font/local`, so offline builds succeed.
7. **Domain Math & Security**:
   - Hydration: use `computeEffectiveMl` and `computeDynamicWaterGoal` from `src/lib/health/hydration.ts`.
   - Sleep: attribute sessions to the wake-up local date (`sleepDate`) via `getSleepAttributionDate`, and distinguish naps (`isNap: true`).
   - CSV Export: always use `toCsv` / `sanitizeCsvCell` from `src/lib/health/export.ts` to prevent CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
8. **UI Design Language**:
   - Keep the Apple Health / Oura aesthetic: crisp cards, `ProgressRing` visualizations, light/dark parity, and consistent domain color accents (`sky-500` Water, `emerald-500` Food, `orange-500` Exercise, `indigo-500` Sleep).
9. **UI Copy & Tone (No AI Slop)**:
   - Write plain, direct, concise UI copy. Never use generic AI filler, marketing hype, or motivational fluff.
   - Never use em dashes (`—`) in UI copy, headings, empty states, placeholders, docs, or AI Coach output. Use plain punctuation (periods, commas, colons, parentheses, or hyphens `-`).
   - Avoid cliché filler words and phrases in UI text, headings, placeholders, empty states, and errors (e.g., *"elevate"*, *"unlock"*, *"empower"*, *"holistic"*, *"journey"*, *"seamless"*, *"supercharge"*, *"curated"*, *"at a glance"*, *"in one flow"*, *"effortlessly"*, *"delve"*, *"pillars of health"*, *"personal health workspace"*, *"dive in"*, *"thrive"*).
   - Avoid over-explaining obvious UI: omit redundant subtitles under self-explanatory headings, avoid exclamation-mark cheerleading, and do not scatter decorative emojis in labels or buttons.
   - Prefer crisp, factual, human copy with short nouns/verbs and clear numbers (e.g., `"Today"`, `"Log meal"`, `"No drinks logged"`, `"2,100 / 2,500 ml"`, `"Wake time must be after bedtime"`).
   - Apply this rule equally to Phase 4 AI Health Coach prompts and output formatting: keep insights concrete and data-backed, never fluffy.

---

## 4. Development & Verification Commands

Run these commands before completing any task:

- `npm run test`: Run all Vitest unit tests (`src/**/*.test.ts`)
- `npm run typecheck`: TypeScript check (`tsc --noEmit`)
- `npm run lint`: ESLint check
- `npm run db:generate`: Generate Drizzle SQL migrations into `drizzle/`
- `npm run db:push`: Push schema to PostgreSQL (requires `DATABASE_URL`)
- `npm run build`: Production Next.js build (must succeed without `DATABASE_URL`)
- `npm run dev`: Start local dev server

When adding or modifying pure health math, date helpers, CSV export, or Zod schemas, always add or update unit tests under `src/lib/health/__tests__/`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
