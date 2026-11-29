---
name: Vitality Core
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#3c4a42'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#6c7a71'
  outline-variant: '#bbcabf'
  surface-tint: '#006c49'
  primary: '#006c49'
  on-primary: '#ffffff'
  primary-container: '#10b981'
  on-primary-container: '#00422b'
  inverse-primary: '#4edea3'
  secondary: '#00687a'
  on-secondary: '#ffffff'
  secondary-container: '#57dffe'
  on-secondary-container: '#006172'
  tertiary: '#855300'
  on-tertiary: '#ffffff'
  tertiary-container: '#e29100'
  on-tertiary-container: '#523200'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#6ffbbe'
  primary-fixed-dim: '#4edea3'
  on-primary-fixed: '#002113'
  on-primary-fixed-variant: '#005236'
  secondary-fixed: '#acedff'
  secondary-fixed-dim: '#4cd7f6'
  on-secondary-fixed: '#001f26'
  on-secondary-fixed-variant: '#004e5c'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontSize: 3.5rem
    fontWeight: '800'
    lineHeight: '1.1'
    letterSpacing: -0.03em
  display-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 2.5rem
    fontWeight: '800'
    lineHeight: '1.15'
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 2.25rem
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: '1.25'
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: '1.3'
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: '1.35'
    letterSpacing: -0.01em
  metric-numeral:
    fontFamily: Plus Jakarta Sans
    fontSize: 2rem
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: -0.03em
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: '1.6'
    letterSpacing: '0'
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: '1.5'
    letterSpacing: '0'
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: '1.45'
    letterSpacing: '0'
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: '1.25'
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: 0.04em
  caption:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: '500'
    lineHeight: '1.3'
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-tablet: 1.5rem
  gutter-desktop: 2rem
  margin: 1rem
  margin-tablet: 2rem
  margin-desktop: 3rem
  space-2xs: 0.25rem
  space-xs: 0.5rem
  space-sm: 0.75rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
  space-2xl: 3rem
---

## Brand & Style

### Brand Personality & Emotional Intent
The design system positions health and athletic tracking through an empathetic, clear, and encouraging lens. Rather than relying on aggressive, military-style metrics or clinical hospital interfaces, it radiates mindful vitality and structured empowerment. Visuals remain breathable, quiet, and balanced, prioritizing clarity over distraction. The interface inspires user confidence through positive reinforcement, calm layouts, and immediate visual legibility of complex health telemetry.

### Design Aesthetic
The aesthetic balances **Modern Clean Minimalism** with tactile, low-friction digital surfaces. It features:
- Generous micro- and macro-whitespace to prevent metric overload and cognitive fatigue.
- Subtly layered card panels with whisper-thin, translucent borders rather than heavy outlines.
- Strategic color gating: neutral slate foundations with high-clarity chroma splashes reserved for active states, vital energy indicators, and progress benchmarks.
- Clean geometric alignment, soft pill indicators, and subtle diffused ambient glows for completed goals.

## Colors

### Palette Architecture
The palette meets WCAG AA standards across all text pairings in both light and dark display modes.

- **Primary (`#10B981` Emerald / Mint Vitality):** Primary action color, progression rings, workout completion badges, and active state triggers. In light mode, accessible high-contrast variants (`#047857` and `#065F46`) are used for text and essential icons on white/slate-50 surfaces.
- **Secondary (`#06B6D4` Cyan Hydration):** Dedicated to water intake tracking, recovery intervals, breathwork, and resting heart-rate visuals.
- **Tertiary (`#F59E0B` Amber Flame):** Calories burned, active heart-rate zones, metabolic rate spikes, and streak achievements.
- **Neutrals (`Slate / Stone`):** 
  - Light mode: Canvas (`#F8FAFC`), Card Surface (`#FFFFFF`), Muted Slate (`#64748B`), Slate Charcoal (`#0F172A`).
  - Dark mode: Canvas (`#090D16`), Card Surface (`#111827`), Muted Slate (`#94A3B8`), Crisp White (`#F8FAFC`).

### Semantic Color Assignments
- **Surface Layer 0 (Canvas):** `bg-slate-50` (Light) / `bg-slate-950` (Dark)
- **Surface Layer 1 (Cards & Modular Pods):** `bg-white` (Light) / `bg-slate-900/80` (Dark)
- **Border / Hairline Substrates:** `border-slate-200/80` (Light) / `border-slate-800/80` (Dark)
- **Functional States:** Success (`#10B981`), Warning / Energy Burn (`#F59E0B`), Focus / Hydration (`#06B6D4`), Alert (`#EF4444`).

## Typography

### Structural Hierarchy & Typography Choice
The design system exclusively adopts **Plus Jakarta Sans** across all levels. Its balanced geometric construction and subtle organic warmth prevent analytical fatigue during prolonged tracking, while tabular figures (`tabular-nums`) provide clean vertical alignment for running timers, calorie counters, and macro breakdown values.

### Type Scale Rules
- **Large Metrics:** Nutrition counts and daily step tallies use `metric-numeral` set to tabular numbers (`font-variant-numeric: tabular-nums`) with tighter letter tracking (`-0.03em`) for crisp, at-a-glance scanning.
- **Section Headers:** `headline-md` and `headline-sm` establish module anchors without dominating the screen space.
- **Micro-Labels & Metric Subtitles:** Set in `label-sm` with a positive letter-spacing (`0.04em`) and uppercase rendering (`uppercase`) to maintain crisp, legible labels even at small sizes.

## Layout & Spacing

### Layout Architecture
A 12-column responsive fluid grid governs desktop and tablet layouts, scaling down to a single- or dual-column stacked structure for mobile:
- **Mobile (<640px):** 4-column fluid layout with `1rem` outer canvas padding (`margin`) and `1rem` column gutters. Metric summaries use 2-column inline blocks, while detailed logs stretch full width.
- **Tablet (640px–1024px):** 8-column layout with `2rem` margin. Supports 2-column or 3-column macro cards and side-by-side metric charts.
- **Desktop (>1024px):** 12-column fixed-max layout (`max-w-7xl` or `80rem`) centered with `3rem` margins. Three-column layout: persistent navigational rail (2 cols), active dashboard stream (7 cols), daily macro/water/recovery rail (3 cols).

### Spacing Cadence
- **Component Interiors:** Metric cards and data pods use consistent internal padding of `space-md` (mobile) to `space-lg` (desktop).
- **Element Separations:** Compact list rows within cards utilize `space-xs` to `space-sm` gaps, keeping information cohesive without clutter.
- **Section Blocks:** Separate overarching workout sessions and meal categories using `space-xl` to `space-2xl`.

## Elevation & Depth

### Depth Model
The system relies on **layered tonal surfaces and low-contrast borders** rather than stark drop shadows, creating an airy, light-filled, clean athletic finish.

### Elevation Hierarchy
- **Level 0 (Base Canvas):** Flat baseline color. `bg-slate-50` in light mode, `bg-[#0B0F19]` in dark mode. Zero elevation.
- **Level 1 (Cards, Metric Containers, Macro Pods):** 
  - Light mode: Solid `bg-white` bordered with `border border-slate-200/70`, backed by an ambient shadow: `box-shadow: 0 1px 3px 0 rgba(15, 23, 42, 0.03), 0 1px 2px -1px rgba(15, 23, 42, 0.03)`.
  - Dark mode: `bg-slate-900/60` with a subtle surface highlight `border border-slate-800/80` and `backdrop-blur-md`.
- **Level 2 (Popovers, Sticky Bar, Dropdowns):** Elevated with a subtle diffused shadow: `box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.06), 0 8px 10px -6px rgba(15, 23, 42, 0.04)`.
- **Level 3 (Modals & Full-screen Overlays):** Deep ambient wash `backdrop-blur-sm bg-slate-950/40` paired with elevated card styling: `box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.15)`.
- **Active Accent Glow:** Active progress completion or workout logging receives a low-opacity colored halo: `box-shadow: 0 0 20px -4px rgba(16, 185, 129, 0.25)`.

## Shapes

### Shape Architecture
Visual elements balance structural geometric discipline with friendly, ergonomic corners. The system adopts **Roundedness Level 2** (`rounded-lg` as baseline 0.5rem / 8px):
- **Core Cards and Content Pods:** Styled with `rounded-xl` (`1rem` / 16px) to maintain a modern, friendly silhouette without feeling toy-like.
- **Micro UI (Badges, Chips, Quick-actions, Buttons):** Styled with full roundedness (`rounded-full`) to offer clear touch targets and tactile affordance.
- **Input Fields & Form Selectors:** Styled with `rounded-lg` (`0.5rem` / 8px) to harmonize cleanly with card geometry.
- **Progress Trackers & Linear Meters:** Pill-shaped bars (`rounded-full`) with smooth CSS transitions for goal updates.

## Components

### Buttons
- **Primary Action (Log Workout / Add Meal):** Solid Emerald (`bg-emerald-500` hover `bg-emerald-600`), white typography, `rounded-full`, horizontal padding `px-5`, vertical padding `py-2.5`, font `label-md`. Subtle focus ring `ring-2 ring-emerald-500/30 ring-offset-2`.
- **Secondary Action (Filter / Preset):** Neutral slate tint (`bg-slate-100` hover `bg-slate-200` in light; `bg-slate-800` hover `bg-slate-700` in dark), text `slate-700` / `slate-200`, `rounded-full`.
- **Ghost / Tertiary Action:** Transparent background, `text-slate-600` hover `text-emerald-600`, `rounded-lg`.

### Cards & Metric Pods
- **Telemetry Pods (Steps, Calories, Hydration):** Enclosed inside `rounded-xl`, `border border-slate-200/80` (dark: `border-slate-800/80`), padding `space-md` to `space-lg`. Features an icon badge in the top-left, a tabular metric display in `metric-numeral`, and a micro progress pill at the bottom edge.
- **Interactive Workout / Meal Cards:** Light surface with hover transition (`hover:border-slate-300` / `hover:translate-y-[-1px]`) paired with consistent transition curves (`transition-all duration-200 ease-out`).

### Chips & Filter Tags
- **Dietary & Activity Chips:** Height `32px`, `rounded-full`, padding `px-3.5`.
- **Selected State:** Emerald tint background (`bg-emerald-50` text `emerald-700` border `border-emerald-200` in light mode; `bg-emerald-950/40` text `emerald-300` border `border-emerald-800` in dark mode).
- **Default State:** Transparent background, `border border-slate-200`, text `slate-600`.

### Form Fields & Inputs
- **Metric Input (Weight, Grams, Milliliters):** `rounded-lg`, `border border-slate-200` (dark: `border-slate-800`), `bg-slate-50/50` (dark: `bg-slate-900/40`), text `slate-900` (dark: `slate-100`), padding `px-3.5 py-2.5`. 
- **Focus State:** Transitions smoothly to `border-emerald-500` with an outer glow `ring-2 ring-emerald-500/20`.

### Selection Controls (Checkboxes & Radios)
- **Checkboxes (Daily Habit Check):** Width/height `20px`, `rounded-md`, border `border-slate-300`. Checked state: `bg-emerald-500` with white check icon.
- **Radio Buttons:** `rounded-full`, width/height `20px`. Selected: white inner pip nested in solid emerald base.

### Specialized Health Components
- **Macro Split Pill:** Tri-color horizontal segmented progress bar (`rounded-full`, height `8px`) combining Carbs (Amber), Protein (Emerald), and Fat (Cyan) with proportion-based flex grow.
- **Hydration Quick-Tap Counter:** Circle button (`w-11 h-11 rounded-full`) with Cyan tint (`bg-cyan-50 text-cyan-600 border border-cyan-200`), featuring a centered plus icon and active tap scale-down animation (`active:scale-95`).
- **Streak & Motivation Flame:** Amber badge with smooth micro-interaction pulses on milestone achievements.