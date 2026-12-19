# AGENTS.md

Authoritative guide for AI coding agents working in **Diel** (`diel`).

---

## 1. Project Overview & Roadmap

**Diel** is a multi-user, offline-first responsive web application (PWA) for tracking four daily health pillars:
- **Water Intake** (`sky-500`): Quick presets, beverage hydration multipliers, dynamic exercise-adjusted goals.
- **Food & Nutrition** (`emerald-500`): Meal logging, calorie & macro targets, saved favorite meals.
- **Exercise & Workouts** (`orange-500`): Cardio/activity logging plus structured strength sets.
- **Sleep & Recovery** (`indigo-500`): Bedtime/wake-time tracking, naps, quality ratings, tags, and sleep stages.

Phases 1-4 (Core Logging, Nutrition Search & Analytics, Offline IndexedDB + Web Push, Pluggable AI Logging & Health Coach) and Phase 5 file imports are implemented. Strava live sync is planned. For the full 5-phase architecture, always consult [`docs/DESIGN.md`](./docs/DESIGN.md) before designing new features.

---

## 2. Tech Stack & Repository Layout

- **Framework**: Next.js 16 (App Router, React 19, TypeScript strict mode)
- **Styling & Theme**: Tailwind CSS v4 + `next-themes` (Light/Dark/System)
- **Database & ORM**: PostgreSQL + Drizzle ORM (`drizzle-orm`, `pg`, `drizzle-kit`)
- **Authentication**: Better Auth (`better-auth`) backed by PostgreSQL
- **Validation**: Zod
- **Offline & Push**: Dexie (IndexedDB), Serwist service worker, `web-push`
- **Testing**: Vitest
- **Deployment**: Standalone Docker image (`Dockerfile`), published to GHCR and deployed to Azure Container Apps (`diel-web`, https://dielhealth.duckdns.org) by GitHub Actions on every push to `main`

### Directory Map
- `docs/DESIGN.md`: System architecture, DB conventions, domain math, and 5-phase roadmap.
- `src/db/schema/`: Modular Drizzle schema (`auth.ts`, `preferences.ts`, `water.ts`, `food.ts`, `exercise.ts`, `sleep.ts`, `reminders.ts`, `future.ts`, `index.ts`).
- `src/db/index.ts`: Lazy-safe PostgreSQL connection & `isDatabaseConfigured()`.
- `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/session.ts`: Better Auth server/client setup and session helpers.
- `src/lib/health/`: Pure domain logic (`units.ts`, `hydration.ts`, `sleep.ts`, `streaks.ts`, `dates.ts`, `export.ts`, `analytics.ts`, `coach.ts`, `dashboard.ts`, `exercises.ts`, `exercise-guides/`, `exercise-3d.ts`, `exercise-kinematics.ts`, `log-values.ts`, `nutrition.ts`, `reminders.ts`, `sync.ts`, `workouts.ts`, `clock.ts`, `timezones.ts`) + `__tests__/`.
- `src/lib/ai/`: Pluggable Vercel AI SDK adapter (`provider.ts`), AES-256-GCM encryption for user API keys (`crypto.ts`), meal estimation (`meal-service.ts`), and Health Coach (`coach-service.ts`).
- `src/lib/import/`: In-browser import file parsers (Apple Health, Strava, Health Connect, GPX, TCX, CSV) + `__tests__/`. No React, `window`, or server imports.
- `src/lib/import-service.ts`: Import jobs, duplicate and overlap checks behind `/api/imports`.
- `src/lib/storage.ts`: Optional S3/Cloudflare R2 meal photo uploads with SigV4 signing and magic-byte image validation.
- `src/lib/barcode-scanner.ts`: Camera barcode decoding (native `BarcodeDetector`, ZXing fallback).
- `src/lib/validators/`: Zod schemas shared by API routes and client forms.
- `src/lib/offline/`: IndexedDB copy, change queue, sync client, and service worker helpers. Runs in the browser and the service worker, so no React or `window` in `db.ts`, `entries.ts`, or `sync.ts`.
- `src/lib/sync-service.ts`: Delta pull and last-write-wins push behind `/api/sync`.
- `src/lib/analytics-service.ts`, `src/lib/exercise-service.ts`, `src/lib/nutrition-service.ts`: Server services for trends/correlations, exercise library/templates/PRs, and nutrition search/cache.
- `src/lib/reminder-service.ts`, `src/lib/reminder-scheduler.ts`, `src/lib/push.ts`, `src/instrumentation.ts`: Reminder schedules, Web Push delivery, and the once-a-minute check.
- `src/app/sw.ts` & `src/app/offline/page.tsx`: Service worker source (served at `/serwist/sw.js`) and offline fallback page.
- `src/lib/dashboard-service.ts`: Unified daily aggregation, streak calculation, and timeline builder.
- `src/app/api/`: Authenticated REST API routes (`/api/water*`, `/api/food*`, `/api/exercise*`, `/api/sleep*`, `/api/ai/*`, `/api/dashboard`, `/api/analytics`, `/api/preferences`, `/api/sync`, `/api/reminders`, `/api/push`, `/api/cron/reminders`, `/api/export`, `/api/imports*`, `/api/account`, `/api/health`, `/api/auth/[...all]`).
- `src/app/(auth)/`: Public `/login` and `/register` pages.
- `src/app/(app)/`: Authenticated app shell and pages (`/`, `/water`, `/food`, `/exercise`, `/sleep`, `/trends`, `/settings`).
- `src/components/`: UI primitives (`ui/`, including `ui/motion.tsx` for transitions and disclosures), layout (`layout/`), theme provider (`providers/`), and domain client views.
- `Dockerfile`, `.dockerignore`: Multi-stage build of the standalone Next.js server. The `APP_VERSION` build arg is reported by `/api/health`.
- `.github/workflows/publish-image.yml`: Builds and pushes the image to GHCR, updates the Azure Container App, and waits until `/api/health` reports the new commit.
- `docker-compose.yml`: Local PostgreSQL 16 for development only.

---

## 3. Critical Architectural Invariants & Guardrails

1. **Canonical Metric Storage**:
   - Store all measurements in canonical metric units in PostgreSQL: `ml`, `kg`, `meters`, `grams`, `kcal`, `minutes`.
   - Convert to/from `imperial` (`fl oz`, `lb`, `mi`) only at UI and export boundaries using `src/lib/health/units.ts`.
2. **Sync-Ready Schema & Soft Deletes**:
   - Better Auth's `user.id` is `text`. Every domain table's `userId` foreign key MUST be `text("user_id").notNull().references(() => user.id, { onDelete: "cascade" })`.
   - Domain table primary keys use client-generatable `uuid("id").primaryKey().defaultRandom()`.
   - Never hard-delete domain logs (`water_logs`, `water_presets`, `food_logs`, `favorite_meals`, `exercise_library`, `workout_templates`, `workout_template_exercises`, `exercise_logs`, `workout_sets`, `sleep_logs`). Always set `deletedAt = new Date()` and `updatedAt = new Date()`, and always filter queries with `isNull(table.deletedAt)`.
   - Preserve `source` and `externalId` columns for idempotent imports. Editing an imported entry must not change them. Deleted imported entries stay deleted when the file is imported again.
3. **Authentication & Tenant Isolation**:
   - Every `/api/*` route (except `/api/health`, `/api/auth/[...all]`, and `/api/cron/reminders`, which checks `CRON_SECRET`) MUST call `requireApiSession()` from `src/lib/session.ts`.
   - Every database query, update, and soft-delete MUST filter by `eq(table.userId, session.user.id)`.
   - Authenticated pages under `src/app/(app)/` rely on `requirePageSession()` in `src/app/(app)/layout.tsx`.
   - Entry and secondary writes in the UI go through `useDay()` (`createLog`, `updateLog`, `deleteLog`, `savePreferences`, `savePreset`, `deletePreset`, `deleteFavorite`, `saveTemplate`, `deleteTemplate`), which save on the device and queue the change. Do not call `/api/water`, `/api/food`, `/api/exercise`, `/api/sleep`, or `/api/preferences` directly. File imports are the one exception: they call `/api/imports*` and then `refresh()`.
   - `updatedAt` is server time and drives delta pulls. `editedAt` decides conflicts. Every write to a synced table must set `updatedAt`, and changes to child rows (sets, template exercises) must also update the parent's `updatedAt`.
   - Compute stored columns in `src/lib/health/log-values.ts` and day totals in `src/lib/health/dashboard.ts`, so the server and the offline copy agree.
4. **Build-Safe Lazy Database & Auth Initialization**:
   - `src/db/index.ts` and `src/lib/auth.ts` MUST NOT throw at module evaluation time when `DATABASE_URL` or `BETTER_AUTH_SECRET` is unset (so `next build` succeeds in CI/environments without a live DB).
   - Mark dynamic API routes and authenticated layouts/pages with `export const dynamic = "force-dynamic"`.
   - The production `BETTER_AUTH_SECRET` check (32+ characters, not a placeholder) runs inside the lazy auth factory, never at import time, because the Docker image is built without any secrets.
   - Keep `output: "standalone"` in `next.config.ts` (the `Dockerfile` copies `.next/standalone`). Keep `/api/health` public and returning `version`, because the deploy workflow waits on it to confirm a release.
5. **Next.js 16 Async Request APIs**:
   - Always `await params`, `await searchParams`, `await headers()`, and `await cookies()`.
6. **Tailwind CSS v4 Dark Mode**:
   - Preserve `@custom-variant dark (&:where(.dark, .dark *));` in `src/app/globals.css` so `next-themes` (`attribute="class"`) toggles dark mode reliably.
   - Do not use `next/font/google` in `src/app/layout.tsx` unless offline build fallback is verified; Inter is self-hosted from `src/app/fonts/` with `next/font/local`, so offline builds succeed.
7. **Domain Math & Security**:
   - AI is bring your own key. Never add a server-wide provider key or fallback. Read keys only through `src/lib/ai/provider.ts`, and return preferences only through `toPublicPreferences`, which strips `encryptedAiApiKey`.
   - A saved key belongs to one provider. Changing `aiProvider` must clear it.
   - Hydration: use `computeEffectiveMl` and `computeDynamicWaterGoal` from `src/lib/health/hydration.ts`.
   - Sleep: attribute sessions to the wake-up local date (`sleepDate`) via `getSleepAttributionDate`, and distinguish naps (`isNap: true`). `qualityRating` is null when not rated: leave those nights out of averages.
   - CSV Export: always use `toCsv` / `sanitizeCsvCell` from `src/lib/health/export.ts` to prevent CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
8. **UI Design Language**:
   - Keep the Apple Health / Oura aesthetic: crisp cards, `Rings` (`src/components/ui/rings.tsx`) visualizations, light/dark parity, and consistent domain color accents (`sky-500` Water, `emerald-500` Food, `orange-500` Exercise, `indigo-500` Sleep).
   - Never show native browser pickers, menus, or validation bubbles. Use `SelectRow` (`ui/select.tsx`) for a few options, a `ValueRow` that opens a search sheet for long lists (see `settings/timezone-row.tsx`), `TimeWheel` (`ui/time-wheel.tsx`) for times, and `Calendar` for dates.
   - Forms set `noValidate` and show the message from `reportInvalid` (`src/lib/form-validation.ts`). `SheetForm` already does this.
9. **UI Copy & Tone (No AI Slop)**:
   - Write plain, direct, concise UI copy. Never use generic AI filler, marketing hype, or motivational fluff.
   - Never use em dashes (`—`) in UI copy, headings, empty states, placeholders, docs, or AI Coach output. Use plain punctuation (periods, commas, colons, parentheses, or hyphens `-`).
   - Avoid cliché filler words and phrases in UI text, headings, placeholders, empty states, and errors (e.g., *"elevate"*, *"unlock"*, *"empower"*, *"holistic"*, *"journey"*, *"seamless"*, *"supercharge"*, *"curated"*, *"at a glance"*, *"in one flow"*, *"effortlessly"*, *"delve"*, *"pillars of health"*, *"personal health workspace"*, *"dive in"*, *"thrive"*).
   - Avoid over-explaining obvious UI: omit redundant subtitles under self-explanatory headings, avoid exclamation-mark cheerleading, and do not scatter decorative emojis in labels or buttons.
   - Prefer crisp, factual, human copy with short nouns/verbs and clear numbers (e.g., `"Today"`, `"Log meal"`, `"No drinks logged"`, `"2,100 / 2,500 ml"`, `"Wake time must be after bedtime"`).
   - Apply this rule equally to Phase 4 AI Health Coach prompts and output formatting: keep insights concrete and data-backed, never fluffy.
10. **Motion & Transitions (Mandatory for All UI Work)**:
   - Every new or updated UI screen, interactive control, sheet/dialog, disclosure, tab switch, list lifecycle, toast/alert, and data visualization MUST include purposeful motion using `src/components/ui/motion.tsx` and the motion tokens in `src/app/globals.css`.
   - Use the shared primitives consistently:
     - `PageTransition`: wrap root page views (`Screen`, `TrendsScreen`, `SettingsScreen`, `AuthForm`) so route changes crossfade cleanly while `app-sidebar`, `app-tabbar`, and `app-toast` remain anchored.
     - `VesselTransition`: pair Today summary vessels (`vessel-water`, `vessel-food`, `vessel-exercise`, `vessel-sleep`) with their domain hero vessels on detail pages using matching `name` props (never duplicate a `viewTransitionName` on the same rendered route).
     - `Collapsible`: wrap every conditional panel, error banner, inline picker, timer, and expandable list section so vertical openings and closings interpolate smoothly via CSS Grid (`grid-template-rows`) instead of popping in/out. Retain the last non-null value during exit when clearing conditional content inside `Collapsible`.
     - `ViewSwap`: wrap keyed multi-step flows, tab bodies, and calendar month/year views (`direction`: `"forward"`, `"back"`, or `"none"`).
     - `SlidingIndicator`: drive selection thumbs across equal-sized horizontal or vertical navigation and segmented tracks (`Sidebar`, `TabBar`, `WeekStrip`, compact toggles).
     - `Reveal`, `FlowItem`, and `Figure` (`src/components/ui/figure.tsx`): transition skeleton-to-content handoffs (`Reveal`), apply staggered cross-browser section entrances (`FlowItem` / `.flow-item`, capped at index 6), and count headline metrics smoothly (`Figure` / `AnimatedNumber`).
   - Timing and easing vocabulary:
     - `var(--ease-ios)` (`cubic-bezier(0.32, 0.72, 0, 1)`) for sheets, thumbs, disclosures, rings, and route/view motion; `var(--ease-out-expo)` (`cubic-bezier(0.16, 1, 0.3, 1)`) for celebratory emphasis (`animate-pop`, `animate-star-in`, `animate-goal-sheen`).
     - 150ms for immediate tactile press (`active:scale-[var(--motion-scale-press)]` or `active:scale-90` on icon buttons) and hover transitions; 220ms for routine state swaps; 300-380ms for sheets, disclosures, and shared-element morphs; 500-900ms for vessel/ring data updates. Exits must always be faster than entrances.
   - Performance, Tailwind v4, hover, and reduced-motion guardrails:
     - Keep Operate-mode restraint: no slow page-load choreography, no elastic/bounce physics, and no continuous decorative loops.
     - Tailwind CSS v4 compiles `scale-*`, `translate-*`, and `rotate-*` to standalone CSS properties (`scale`, `translate`, `rotate`), NOT `transform`. Never write `transition-[...,transform]` when pairing with `scale-*` or `translate-*` utilities (it skips animating them); use `transition`, `transition-transform`, or name `scale`/`translate`/`rotate` explicitly.
     - For self-animating entrances that also use CSS transitions on subsequent updates (such as `.tank-fill` and `.bar-clip`), use `animation-fill-mode: backwards` instead of relying only on `@starting-style`.
     - Animate GPU-friendly properties (`transform`, `scale`, `translate`, `opacity`, `clip-path` via `.bar-clip`, `stroke-dashoffset`, and CSS Grid `grid-template-rows`); avoid animating layout `width`, `height`, `top`, `left`, or margins directly.
     - Never translate a hovered button or card itself under the cursor; use `.card-interactive` for subtle surface elevation and animate child glyphs/icons (`group-hover:scale-105`, `group-hover:translate-x-0.5`) or opacity instead so pointer targets never jitter.
     - Always reference the `:root` motion CSS custom properties (`--motion-distance`, `--motion-slide-x`, `--motion-scale-in`, `--motion-scale-press`, `--motion-stagger`, `--duration-*`) so `prefers-reduced-motion: reduce` automatically collapses spatial travel while keeping opacity and color state feedback legible.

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

Every push to `main` deploys to production, and the workflow runs no checks. Schema changes are not applied by the deploy: run `npm run db:generate` and commit the migration, and apply it to the production database before the release goes out.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
