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

<!-- impeccable:design-map -->
Name: Diel
Colors: primary: water #006bb0; primary: food #007850; primary: exercise #c23b00; primary: sleep #4f46e5
Radius: group 1rem, card 1.625rem, sheet 1.75rem, pill 9999px
North Star: "The thing itself"
Rules:
- The Two Values Rule. Text uses the token (`text-water`).
- The Small Units Rule. In large figures, units are set at 0.58em through `withSmallUnits`.
Elevation:
- Floating: 0 8px 28px -6px rgba(0,0,0,0.18)
- Thumb: 0 2px 8px rgba(0,0,0,0.12)
Don't:
- Don't put borders on cards or nest a card in a card.
- Don't use outline icons for domains.
- Don't add a hero figure in any other color than its domain, label, or white on a solid field.
- Don't animate layout `width`/`height` directly (prefer `transform`, `opacity`, `.bar-clip`, `stroke-dashoffset`, or `Collapsible`), shift a hovered element's own pointer target, or add elastic bounce or infinite decorative loops.
Do:
- Do open every form in a sheet.
- Do keep water blue, food green, exercise orange, and sleep indigo everywhere.
- Do offer Undo after logging.
- Do use `src/components/ui/motion.tsx` and the motion tokens in `src/app/globals.css` for every route, disclosure, tab switch, list entry, and state transition.
Components (17): Motion primitives, Buttons, Sheet, Grouped rows, Rings, Calendar, Time wheel, Select row, Entry list, Toast, Tank, Night sky, Primary button, Quiet button, Chip, Form row, Card
Map: src/app/globals.css
Map: src/components/ui/motion.tsx
Map: src/components/ui/button.tsx
Map: src/components/ui/sheet.tsx
Map: src/components/ui/form.tsx
Map: src/components/ui/rings.tsx
Map: src/components/day/
Map: src/components/ui/calendar.tsx
Map: src/components/ui/time-wheel.tsx
Map: src/components/ui/select.tsx
Full: .impeccable/design-full.md (read a section when you need its detail)
