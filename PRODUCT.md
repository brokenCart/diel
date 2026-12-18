# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Multiple user groups across everyday casual users tracking basic daily health habits and fitness-focused users tracking calories, macros, and strength sets.

## Product Purpose

Diel is a multi-user, offline-first daily health tracker covering four interconnected daily health pillars: Water Intake (quick presets, beverage hydration multipliers, dynamic exercise-adjusted goals), Food & Nutrition (meals, calories, macros, saved favorite meals, nutrition search and barcode lookup), Exercise & Workouts (cardio activities, strength sets, templates, PR tracking, interactive 3D form guides), and Sleep & Recovery (bedtime/wake-time attribution, naps, quality ratings, tags, sleep stages), along with Trends analytics, IndexedDB offline sync, Web Push reminders, and AI meal estimation and Health Coach reviews that run on each user's own API key.

## Positioning

Fast 1-tap logging across all four connected health pillars in one calm, no-fluff tracker without subscriptions or social noise.

## Operating Context

Responsive web application and installable PWA used across mobile and desktop browsers (`/`, `/water`, `/food`, `/exercise`, `/sleep`, `/trends`, `/settings`, `/offline`, `/login`, `/register`). Designed for daily check-ins, quick logging on the go, nutrition search and analytics, AI meal estimation and Health Coach reviews, IndexedDB offline sync with Web Push reminders, CSV/JSON data export, file imports (Apple Health, Strava, Health Connect, GPX, TCX, CSV), and planned Strava live sync.

## Capabilities and Constraints

- Maintain all four health pillars (Water, Food, Exercise, Sleep) and unified daily aggregation, streaks, and timeline.
- Preserve fast 1-tap logging (quick presets, favorite meals) alongside structured tracking (macros, strength sets, sleep stages).
- Store all measurements in canonical metric units (`ml`, `kg`, `meters`, `grams`, `kcal`, `minutes`) with `metric` and `imperial` display/export conversion.
- Support Light, Dark, and System themes across all pages.
- Preserve sync-ready schema conventions (client-generatable UUIDs, soft-delete tombstones, `source` and `externalId` columns) supporting live offline-first IndexedDB sync, file imports, and planned Strava live sync.
- Run AI features only on the user's own Gemini, OpenAI, or Anthropic key. All other features work without one.
- Enforce per-user tenant isolation and CSV formula-injection sanitization.

## Brand Commitments

- Name: Diel (`diel`).
- Copy and tone: plain, direct, concise UI copy with crisp numbers and short labels. Never use em dashes, marketing hype, motivational fluff, or decorative emojis in labels or buttons.
- Existing domain color accents: Water (`sky-500`), Food (`emerald-500`), Exercise (`orange-500`), Sleep (`indigo-500`).

## Product Principles

- Keep daily logging fast and low-friction (1-tap presets first, detailed fields when needed).
- Connect all four daily pillars in one view so exercise, hydration, nutrition, and sleep inform each other.
- Stay calm and factual: no subscriptions, no social feeds, and no filler copy.
- Protect data integrity and portability with canonical metric storage, soft deletes, and safe CSV export.
