# Unslop UI — Detailed Anti-Pattern Checklist (`U1`–`U12`)

Use this checklist when auditing screens or reviewing new UI PRs/sprints.

| ID | AI Slop Pattern | Humanized Alternative |
| :--- | :--- | :--- |
| **U1** | **Eyebrow pill reflex**: tiny badge above every `<h1>` (`Espace sécurisé`, `Moteur déterministe actif`, `Journal connecté Prisma`) | Delete it. Let the `<h1>` speak on its own; keep badges strictly for dynamic state (`Activée`, `En cours`, `Expiré`). |
| **U2** | **Subtitle reflex**: filler sentence repeating the page heading | Delete it, or replace with concrete live context (e.g. today's date, active goal summary, count). |
| **U3** | **Botsplaining**: instructional chatter (*"Cliquez ici pour enregistrer..."*, *"Utilisez le formulaire ci-dessous..."*) | Use a clear action label on the button itself (`Ajouter un repas`, `Enregistrer la pesée`). |
| **U4** | **Leaked engineering notes**: exposing stack/internal terms in user UI (*"calculé côté serveur"*, *"Prisma"*, *"snapshot"*, *"bcryptjs"*, *"otplib"*) | Speak user language (*"Calcul automatique"*, *"Enregistré"*, *"Application d'authentification"*). Keep technical details in docs/logs. |
| **U5** | **Fake status dots & decorative numbering**: pulsing dots wired to nothing, `01 //`, `02 //` prefixes | Delete decorative dots/numbers unless tied to real live state (e.g. active camera stream or running round timer). |
| **U6** | **Card-in-card nesting**: bordered rounded boxes inside bordered rounded cards | Use spacing, light surface shifts (`bg-surface-low`), or hairline dividers (`divide-y divide-line-subtle`) instead of stacked borders. |
| **U7** | **Icon-tile fatigue**: putting a tinted rounded square icon in front of every heading, stat, and list row | Keep icons where they speed recognition (navigation, actions, status); let numbers and labels breathe without redundant chrome. |
| **U8** | **Gradient / glow abuse**: purple/indigo gradients, neon drop shadows, heavy glassmorphism | Stick to Vitality Core matte surfaces (`bg-surface`, `bg-surface-card`, `bg-surface-low`) with crisp hairline borders and restrained emerald accent. |
| **U9** | **Emoji-as-icon**: `🔥`, `💧`, `💪` used as UI chrome | Use Lucide icons sparingly and consistently, or clean typographic hierarchy. |
| **U10** | **Symmetric 3-card filler**: forcing 3 equal-height KPI cards with padded filler text | Show only meaningful metrics in natural proportions (1 hero focal point + compact supporting rows). |
| **U11** | **Chart clutter**: heavy dashed grids, redundant legends for single-series charts, cramped labels | Keep charts minimal: light horizontal gridlines, direct title/unit, honest empty/single-point states. |
| **U12** | **Shouty SaaS hype copy**: *"Boostez vos performances !"*, *"Révolutionnez votre suivi !"* | Calm, grounded, trustworthy French tone aligned with a personal health & training log. |
