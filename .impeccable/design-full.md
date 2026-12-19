---
name: Diel
description: Daily water, food, exercise, and sleep tracker
colors:
  canvas: "#f2f2f7"
  surface: "#ffffff"
  label: "#0a0a0c"
  secondary: "#5f5f67"
  inverse: "#ffffff"
  fill: "rgba(118, 118, 128, 0.12)"
  separator: "rgba(60, 60, 67, 0.14)"
  water: "#006bb0"
  food: "#007850"
  exercise: "#c23b00"
  sleep: "#4f46e5"
  protein: "#e11d48"
  carbs: "#b45f00"
  fat: "#0f766e"
  destructive: "#d70015"
  focus: "#0ea5e9"
  selection: "rgba(14, 165, 233, 0.25)"
  scrim: "rgba(0, 0, 0, 0.4)"
  canvas-dark: "#000000"
typography:
  hero: { fontFamily: "Inter, sans-serif", fontSize: "3.75rem", fontWeight: 700, lineHeight: "3.75rem", letterSpacing: "-0.04em" }
  large: { fontFamily: "Inter, sans-serif", fontSize: "2.125rem", fontWeight: 700, lineHeight: "2.5rem", letterSpacing: "-0.028em" }
  figure: { fontFamily: "Inter, sans-serif", fontSize: "1.75rem", fontWeight: 700, lineHeight: "2rem", letterSpacing: "-0.028em" }
  title: { fontFamily: "Inter, sans-serif", fontSize: "1.375rem", fontWeight: 700, lineHeight: "1.75rem", letterSpacing: "-0.02em" }
  headline: { fontFamily: "Inter, sans-serif", fontSize: "1.0625rem", fontWeight: 600, lineHeight: "1.375rem", letterSpacing: "-0.014em" }
  sub: { fontFamily: "Inter, sans-serif", fontSize: "0.9375rem", fontWeight: 500, lineHeight: "1.25rem", letterSpacing: "-0.008em" }
  foot: { fontFamily: "Inter, sans-serif", fontSize: "0.8125rem", fontWeight: 500, lineHeight: "1.125rem" }
  cap: { fontFamily: "Inter, sans-serif", fontSize: "0.75rem", fontWeight: 600, lineHeight: "1rem" }
rounded:
  group: "1rem"
  card: "1.625rem"
  sheet: "1.75rem"
  pill: "9999px"
components:
  button-primary: { backgroundColor: "{colors.label}", textColor: "{colors.inverse}", rounded: "{rounded.pill}", height: "3.25rem", padding: "0 1.5rem" }
  button-quiet: { backgroundColor: "{colors.fill}", textColor: "{colors.label}", rounded: "{rounded.pill}", height: "2.5rem", padding: "0 1rem" }
  card: { backgroundColor: "{colors.surface}", textColor: "{colors.label}", rounded: "{rounded.card}", padding: "1.25rem" }
---

# Design System: Diel

## Overview

**Creative North Star: "The thing itself"**

Each screen has one subject, drawn as the thing it measures: water is a tank that fills, calories are a ring that closes, sleep is a night sky. The idiom is iOS: a gray ground, borderless surfaces, large bold numbers, filled icons. Logging happens in a sheet, never in a form that sits beside a list.

**Key Characteristics:**

- One large figure per screen, then its week, then its entries.
- Four domain colors that own whole fields, on a neutral ground.
- Black (or white, in dark mode) pills for actions.
- Dark mode is true black with graphite surfaces.

## Colors

Neutral ground, saturated subjects. Tokens live in `src/app/globals.css`, with a light and a dark value for each.

### Primary

- **Water** (#006bb0 text, `sky-500` fills), **Food** (#007850, `emerald-500`), **Exercise** (#c23b00, `orange-500`), **Sleep** (#4f46e5, `indigo-500`).

### Secondary

- **Protein**, **Carbs**, **Fat**: macro rings only.

### Neutral

- **Canvas** for the page, **Surface** for cards, **Fill** for tracks and quiet buttons, **Label** and **Secondary** for text.

**The Two Values Rule.** Text uses the token (`text-water`). Rings, bars, and icon tiles use the brighter Tailwind 500. Never set small text in the 500 value: it fails contrast in light mode.

## Typography

**Font:** Inter variable with optical sizing, self-hosted. Numbers are tabular.

### Hierarchy

- **Hero** (700, 3.75rem): the one number a screen or sheet is about.
- **Large** (700, 2.125rem): screen titles.
- **Figure** (700, 1.75rem): numbers in tiles.
- **Title** (700, 1.375rem): section and sheet titles.
- **Headline** (600, 1.0625rem): row titles, buttons, form rows.
- **Sub** (500, 0.9375rem) and **Foot** (500, 0.8125rem): supporting text.
- **Cap** (600, 0.75rem): weekday letters and macro captions only.

**The Small Units Rule.** In large figures, units are set at 0.58em through `withSmallUnits`.

## Layout

Phones get a single column with an edge-to-edge tab bar that holds the five tabs and a round + button. It fills the bottom safe area, and `--tabbar-height` is the space pages and toasts leave for it. From 768px a 240px sidebar replaces the tab bar. From 1024px heroes sit in two columns and bento tiles use a 12-column grid. From 1280px (`xl`) the week strip moves inline into the header, daily logs and secondary panels dock into a sticky right rail beside the main workspace, settings and trends connections span three columns. From 1536px (`2xl`) padding, rail widths, and tile columns scale up. Content stops at 104rem. Settings lead with the goal cards, then reminders, display and AI, and data and account, in one column on phones and two from 1024px. Gaps are 12px between tiles (16px from 1024px, 20px on wide workspaces) and 24px between sections.

## Elevation & Depth

Flat. Depth comes from surface against canvas.

**Shadow Vocabulary**

- **Floating** (`0 8px 28px -6px rgba(0,0,0,0.18)`): toast.
- **Thumb** (`0 2px 8px rgba(0,0,0,0.12)`): segmented control and switch thumbs.

## Shapes

Cards use 26px corners, grouped rows 16px, sheets 28px. Actions, chips, and segments are full pills. No outlines: rows are split by a hairline inset to the text. The tab bar has a hairline along its top edge.

## Motion

Motion explains continuity and state without slowing daily check-ins. Navigating from Today to a pillar morphs the domain vessel (`Tank`, `Food` card, `Exercise` card, `NightSky`) directly into the detail hero while navigation chrome (`app-sidebar`, `app-tabbar`, `app-toast`) stays anchored.

**Curves & Timing:**
- **iOS curve** (`--ease-ios`, `cubic-bezier(0.32, 0.72, 0, 1)`): sheets, sliding thumbs, disclosures, rings, and route/view transitions.
- **Expo out** (`--ease-out-expo`, `cubic-bezier(0.16, 1, 0.3, 1)`): crisp emphasis (`animate-pop`, `animate-star-in`, `animate-goal-sheen`).
- **Durations:** 150ms tactile press and hover; 220ms state and view swaps (`--duration-state`); 300-380ms sheets, morphs, and disclosures (`--duration-flow`); 500-900ms data vessels, bars, and rings (`--duration-data`). Exits are always faster than entrances (`--duration-exit: 180ms`).

**Spatial Variables & Reduced Motion:**
- CSS variables (`--motion-distance`, `--motion-slide-x`, `--motion-scale-in`, `--motion-scale-press`, `--motion-stagger`) drive all spatial movement in `src/app/globals.css`.
- Under `prefers-reduced-motion: reduce`, spatial travel collapses to `0px` and `scale(1)`, continuous decorative effects (`animate-slosh`, `animate-pulse`, `animate-goal-sheen`) stop, and sheets, collapsibles, and view transitions become calm 120-160ms opacity crossfades so state feedback remains clear.

## Components

- **Motion primitives** (`src/components/ui/motion.tsx`): `PageTransition` (route crossfades), `VesselTransition` (shared domain morphs), `Collapsible` (CSS Grid height disclosures), `ViewSwap` (keyed directional or crossfade swaps), `SlidingIndicator` (nav and pill thumbs), and `Reveal` (skeleton-to-content handoff).

- **Buttons** (`src/components/ui/button.tsx`): pills that scale to 0.97 on press. Disabled is 40% opacity.
- **Sheet** (`src/components/ui/sheet.tsx`): native dialog. Slides from the bottom on phones and drags to dismiss. Centered panel from 640px.
- **Grouped rows** (`src/components/ui/form.tsx`): label left, value right. Also holds switches, segmented controls, chips, and the hero number input.
- **Rings** (`src/components/ui/rings.tsx`): progress for one or several values. Always paired with visible text.
- **Week strip and week bars** (`src/components/day/`): seven days of progress, tap a day to open it.
- **Calendar** (`src/components/ui/calendar.tsx`): month grid in a sheet from the header, or inline under a form row. The selected day is a label-colored circle, today sits on Fill. Never use the browser date picker.
- **Time wheel** (`src/components/ui/time-wheel.tsx`): hour, minute, and AM/PM columns under a form row. Scroll, tap, use the arrow keys, or type "1045p". Never use the browser time picker.
- **Select row** (`src/components/ui/select.tsx`): value with an up-down caret that opens a menu in the top layer. For a few options only. Long lists open a search sheet.
- **Entry list** (`src/components/day/entry-list.tsx`): Edit reveals red minus buttons.
- **Toast** (`src/components/layout/toast.tsx`): confirms a log with Undo, or reports a failed action.
- **Tank** (`src/components/water/tank.tsx`) and **Night sky** (`src/components/sleep/night.tsx`): signature surfaces.

## Do's and Don'ts

### Do:

- **Do** open every form in a sheet.
- **Do** keep water blue, food green, exercise orange, and sleep indigo everywhere.
- **Do** offer Undo after logging.
- **Do** use `src/components/ui/motion.tsx` and the motion tokens in `src/app/globals.css` for every route, disclosure, tab switch, list entry, and state transition.

### Don't:

- **Don't** put borders on cards or nest a card in a card.
- **Don't** use outline icons for domains. Use the filled Phosphor set in `src/components/ui/icons.tsx`.
- **Don't** add a hero figure in any other color than its domain, label, or white on a solid field.
- **Don't** animate layout `width`/`height` directly (prefer `transform`, `opacity`, `.bar-clip`, `stroke-dashoffset`, or `Collapsible`), shift a hovered element's own pointer target, or add elastic bounce or infinite decorative loops.
