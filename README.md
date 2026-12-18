# Diel — Daily Health Tracker

Diel is a responsive, multi-user health tracker built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Drizzle ORM**, **PostgreSQL**, and **Better Auth**. It tracks four interconnected areas of daily health:

- **Water Intake**: Quick-add presets, beverage hydration multipliers, metric/imperial units, and dynamic exercise-adjusted hydration goals.
- **Food & Nutrition**: Meal logging (Breakfast, Lunch, Dinner, Snack), calorie & macro tracking (Protein, Carbs, Fat), and saved favorites for 1-tap re-logging.
- **Exercise & Workouts**: Cardio/activity logging plus structured strength sets (exercise, reps, weight, RPE).
- **Sleep & Recovery**: Bedtime & wake time (auto duration & wake-date attribution), naps, 1–5 quality rating, factor tags, and optional sleep stages.

For the full system architecture and 5-phase roadmap (Nutrition DB search, Offline-first IndexedDB + Web Push, Pluggable AI Health Coach, and Wearable imports/Strava sync), see [docs/DESIGN.md](./docs/DESIGN.md).

---

## Getting Started

### 1. Environment Variables
Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and auth secret:

```bash
cp .env.example .env
```

Generate a secure `BETTER_AUTH_SECRET`:

```bash
openssl rand -base64 32
```

Optional OAuth providers (`GOOGLE_CLIENT_ID`/`SECRET`, `GITHUB_CLIENT_ID`/`SECRET`) can be added to `.env` to enable social sign-in buttons automatically.

### 2. Start PostgreSQL
You can connect to any PostgreSQL database (Neon, Supabase, local Postgres) via `DATABASE_URL`, or start one locally with Docker Compose:

```bash
docker compose up -d
```

### 3. Push Database Schema
```bash
npm run db:push
```

### 4. Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and create your account.

---

## Available Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Build production bundle
- `npm run start` — Start production server
- `npm run test` — Run Vitest unit tests
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run lint` — Run ESLint
- `npm run db:generate` — Generate Drizzle SQL migrations
- `npm run db:migrate` — Apply Drizzle migrations
- `npm run db:push` — Push Drizzle schema directly to PostgreSQL
- `npm run db:studio` — Open Drizzle Studio
