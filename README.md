# Diel: Daily Health Tracker

Diel is a responsive, multi-user health tracker built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Drizzle ORM**, **PostgreSQL**, and **Better Auth**. It tracks four interconnected areas of daily health:

- **Water Intake**: Quick-add presets, beverage hydration multipliers, metric/imperial units, and dynamic exercise-adjusted hydration goals.
- **Food & Nutrition**: Meal logging (Breakfast, Lunch, Dinner, Snack), calorie & macro tracking (Protein, Carbs, Fat), saved favorites for 1-tap re-logging, and Open Food Facts / USDA nutrition search with barcode lookup and camera scanning.
- **Exercise & Workouts**: Cardio/activity logging, structured strength sets (exercise, reps, weight, RPE), seeded and custom exercise library, reusable workout templates, rest timer, automatic PR tracking, and interactive 3D form guides.
- **Sleep & Recovery**: Bedtime & wake time (auto duration & wake-date attribution), naps, 1-5 quality rating, factor tags, and optional sleep stages.
- **Trends & Analytics**: 7/30/90-day charts per domain and cross-domain correlation visualizations (`/trends`).
- **Offline-First PWA & Reminders**: IndexedDB (`dexie`) mirror and outbox queue, `/api/sync`, Serwist service worker, and Web Push reminders.
- **AI Logging & Health Coach**: Bring your own Gemini, OpenAI, or Anthropic API key (stored encrypted), natural-language and photo meal estimation, and saved weekly reviews on `/trends`.
- **Imports**: Apple Health, Strava account exports, Health Connect JSON, GPX, TCX, and CSV files from Settings. Files are read in the browser and never uploaded.

Phases 1-4 and Phase 5 file imports are implemented. Strava live sync is planned. For the full system architecture, see [docs/DESIGN.md](./docs/DESIGN.md). The production instance runs at [dielhealth.duckdns.org](https://dielhealth.duckdns.org) and deploys on every push to `main` (see [Deployment](#deployment)).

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

In production (`NODE_ENV=production`), the server refuses to start auth unless `BETTER_AUTH_SECRET` is at least 32 characters and is not the placeholder from `.env.example`. Set `BETTER_AUTH_URL` to the public URL of the app. To accept sign-ins from other origins as well, list them comma-separated in `BETTER_AUTH_TRUSTED_ORIGINS`.

Optional OAuth providers (`GOOGLE_CLIENT_ID`/`SECRET`, `GITHUB_CLIENT_ID`/`SECRET`) can be added to `.env` to enable social sign-in buttons automatically. `USDA_API_KEY` is also optional for food search (falls back to Open Food Facts and USDA `DEMO_KEY`). AI meal estimation and Health Coach are bring your own key: each user adds a Gemini, OpenAI, or Anthropic key in Settings, and there is no server-wide key. Set `AI_KEY_ENCRYPTION_SECRET` to encrypt those keys separately from `BETTER_AUTH_SECRET` (used as the fallback). Changing the secret in use makes saved keys unreadable, so users must enter them again. Optional S3/R2 variables (`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`) keep uploaded meal photos.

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

### 5. Reminders (optional)
Reminders use Web Push. Generate keys and add them to `.env` with a contact address:

```bash
npx web-push generate-vapid-keys
```

Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` (a `mailto:` or `https:` URL). The server checks for due reminders every minute. On serverless hosts, set `REMINDER_SCHEDULER="off"` and `CRON_SECRET`, then call `GET /api/cron/reminders` with `Authorization: Bearer <CRON_SECRET>` at least every 10 minutes.

### Offline use
Entries are saved on the device first and synced in the background. Opening pages offline and receiving reminders need the service worker, which only runs in a production build (`npm run build && npm run start`) over HTTPS or on `localhost`. On iPhone and iPad, notifications also require adding Diel to the Home Screen.

---

## Deployment

### Docker
The `Dockerfile` builds a standalone Next.js server (`output: "standalone"`) on `node:22-bookworm-slim`. It runs as a non-root user and listens on port 3000. The build needs no environment variables. Pass them when the container starts:

```bash
docker build -t diel --build-arg APP_VERSION=$(git rev-parse HEAD) .
docker run -p 3000:3000 --env-file .env diel
```

The container does not change the database schema. Run `npm run db:push` (or `npm run db:migrate`) against the production `DATABASE_URL` before deploying a release that changes `src/db/schema/`.

`GET /api/health` needs no session and returns `status`, `database` (`connected`, `unconfigured`, or `error`), and `version` (the `APP_VERSION` commit the image was built from). It returns `503` when the database is unreachable.

### Continuous deployment
`.github/workflows/publish-image.yml` runs on every push to `main` (and on manual dispatch):

1. Builds the image for `linux/amd64` and pushes it to GitHub Container Registry as `ghcr.io/<owner>/diel`, tagged `latest` and `sha-<commit>`.
2. Updates the Azure Container App `diel-web` in resource group `diel-rg` to the new image digest, signing in to Azure with OpenID Connect.
3. Polls `https://dielhealth.duckdns.org/api/health` for up to 5 minutes until it reports the new commit as `version` with `status: "ok"`, and fails the run otherwise.

The workflow needs the repository secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, and `AZURE_SUBSCRIPTION_ID`, with a federated credential for the `main` branch. Runtime variables (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, VAPID keys, and so on) are set on the Container App, not in the repository. The workflow does not run tests, so run the checks below before pushing to `main`.

---

## Available Scripts

- `npm run dev`: Start Next.js development server
- `npm run build`: Build production bundle
- `npm run start`: Start production server
- `npm run test`: Run Vitest unit tests
- `npm run typecheck`: Run TypeScript type checking (`tsc --noEmit`)
- `npm run lint`: Run ESLint
- `npm run db:generate`: Generate Drizzle SQL migrations
- `npm run db:migrate`: Apply Drizzle migrations
- `npm run db:push`: Push Drizzle schema directly to PostgreSQL
- `npm run db:studio`: Open Drizzle Studio
