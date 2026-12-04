---
name: unslop-ui
description: >-
  Remove formulaic AI-generated UI tells ("AI slop") and humanize web interfaces
  with deliberate craft, natural copy, restrained color, and purposeful layout
  while preserving brand tokens, behavior, and WCAG 2.2 AA accessibility.
  Use when designing, building, reviewing, or polishing any UI screen or component.
---

# Unslop UI — Humanized Product Design Skill

Synthesizes the craft principles of open-source UI unslop skills (`heydamir/unslop`, `felipebasurto/unslop-ui`, `Microck/ui-unslop`) adapted to NutriFit's **Vitality Core** design system.

## Core Philosophy

1. **Subtractive by default**: Deleting visual noise, filler subtitles, and redundant badges beats rewriting them.
2. **Product-first, never template-first**: Every block must earn its space through real user utility, real data, or clear action — never stock SaaS card grids or empty hype banners.
3. **Human microcopy**: Write calm, direct French as a real product designer would — zero "botsplaining", zero technical implementation leaks, zero hype adjectives.
4. **Preserve brand & accessibility**: Never strip `aria-label`, form labels, focus rings, keyboard navigation, contrast, or the Vitality Core tokens (emerald primary, Plus Jakarta Sans, light/dark surfaces).

## Audit & Polish Workflow

Before delivering or refactoring any screen, run this two-stage pass:

### Stage 1 — Audit the Surface (Light Polish vs Heavy Unslop)
- **Light Polish** (screen already follows Stitch/Figma & Vitality Core): fix only detected AI tells (copy bloat, redundant badges, uneven spacing, noisy borders/shadows) without breaking the layout.
- **Heavy Unslop** (screen feels generic, templated, or noisy): run all 6 ordered craft passes below.

### Stage 2 — Ordered Craft Passes
1. **Copy & Microcopy (highest impact)**
   - Remove eyebrow pills/tags floating above `<h1>` headings unless they convey genuine live state (`En cours`, `Brouillon`).
   - Remove the "subtitle reflex": delete subtitles that merely restate the heading (e.g. *"Gérez vos repas quotidiens"* right under *"Journal des repas"*).
   - Remove "botsplaining" (*"Cliquez sur le bouton ci-dessous pour commencer"*) and leaked engineering notes (*"Moteur déterministe actif"*, *"Journal connecté Prisma"*, *"calculé côté serveur"* inside user-facing UI chrome).
   - Remove fake or static status dots (`● Actif`, `● Live`) that are not wired to a real live connection.
2. **Typography & Hierarchy**
   - Rely on clear size, weight, and tabular numerals (`metric-numeral`) rather than wrapping everything in colored pills or uppercase micro-labels.
   - Keep one dominant focal number or action per section so the eye lands naturally.
3. **Spacing & Rhythm**
   - Keep spacing on a consistent scale (`4 / 8 / 12 / 16 / 24 / 32px`), avoiding cramped stacked cards or arbitrary one-off paddings.
   - Use whitespace and subtle dividers instead of nesting cards inside bordered cards inside shadowed cards.
4. **Color & Surface Restraint**
   - Never introduce unprompted purple/indigo gradients, neon glows, glossy blobs, or glassmorphism over busy content.
   - Reserve the emerald primary (`bg-primary`) for the single primary CTA or key active state — not every badge, icon tile, and header.
5. **Icons & Data Visualization**
   - Never use emojis as UI icons; do not jam a decorative icon box onto every label or metric when typography alone is cleaner.
   - Strip chart clutter: drop redundant legends, heavy gridlines, and decorative tooltips that repeat axis values.
6. **Layout Authenticity**
   - Avoid defaulting to symmetrical 3-column bento cards with identical icon+title+description templates.
   - Let real data density drive the layout (compact lists, direct inline controls, asymmetric primary/secondary columns).

For the full rule-by-rule checklist (`U1`–`U12`), read [references/checklist.md](./references/checklist.md).

## Safety Guardrails

- Never remove or weaken `data-testid`, `aria-*`, `role`, form `<label>`s, or real error/empty/loading states.
- Never alter business logic, server calculations, or authentication/security boundaries during an unslop pass.
- After any UI polish pass, re-run `npm run lint`, `npm run typecheck`, and affected E2E tests to verify zero regressions.
