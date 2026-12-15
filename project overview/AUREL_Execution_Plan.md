# AUREL — EXECUTION PLAN (v2.2.3)
### *Phase-by-Phase with Verifiable Milestones*

> **Source of Truth:** [`AUREL_Master_Final_Plan_v2.2.3.md`](./AUREL_Master_Final_Plan_v2.2.3.md) *(FROZEN — Do not modify without an explicit change request)*  
> **Execution Discipline:** Execute strictly one milestone at a time. Each milestone must pass its verification gate (`npm run build`, type-check, lint, and functional/security checks) and receive explicit user approval before advancing to the next milestone.

---

## MILESTONE OVERVIEW (4 PHASES · 8 MILESTONES)

| Phase | Milestone | Status | Primary Deliverable & Gate |
|---|---|---|---|
| **Phase 1**<br>*AUREL Brand & Shell* | **M1.1** — Design System & Dependencies | `READY` | `shadcn/ui` (Tailwind v3), `zustand`, `zod`, `react-hook-form`, `@hookform/resolvers`, Dark Espresso & Light Sandstone tokens, `Playfair Display` + `Inter` + `tabular-nums`. |
| | **M1.2** — Responsive App Shell & Rebrand | `PENDING` | Desktop Left Sidebar + Mobile Bottom Dock (4 primary destinations + Avatar → The Dossier), retire `PetCompanionCard.tsx`, rebrand copy & Onboarding with Account Timezone. |
| **Phase 2**<br>*The Black Card Economy* | **M2.1** — Supabase Economy Migration & RPCs | `PENDING` | `profiles.timezone` + guard trigger, `user_wallets`, `credit_ledger` + immutability trigger, `workout_sessions` + field guard, `_internal_issue_prestige_credits`, `rpc_start/settle_workout_session`, `rpc_issue_prestige_credits`, `rpc_erase_account_data`. |
| | **M2.2** — Auth, Black Card & Settlement Flows | `PENDING` | `@supabase/ssr` + TanStack Query, The Black Card hero, Transaction Ledger, server-timed Regimen settlement, sustainable Dining Ledger adherence, Account Erasure in The Dossier. |
| **Phase 3**<br>*The Gallery (Unified)* | **M3.1** — Gallery Schema, Seed & Admin CRUD | `PENDING` | `product_categories`, `products` (Limited Edition counter + trigger), `user_collections` (Edition No. + Showcase index), `rpc_acquire_product`, `rpc_set_collection_showcase`, 7-category seed, `/admin/gallery`. |
| | **M3.2** — Unified Discover & My Collection UI | `PENDING` | Unified The Gallery (`Discover` \| `My Collection`), 7-category nav, product details, accessible `Acquire Piece` + `Swipe to Acquire`, settlement receipt with Edition No., 6-piece Showcase Shelf. |
| **Phase 4**<br>*Integration & QA* | **M4.1** — Automated DB Security Suite | `PENDING` | Vitest suite verifying RLS isolation, RPC permission boundaries, idempotency conflicts, timezone 7-day cooldown, workout field guards, showcase concurrency, Limited Edition final-unit race conditions. |
| | **M4.2** — Observability & Final Polish | `PENDING` | Sentry + PostHog integration, Desktop/Mobile & keyboard accessibility QA, full verification of `AC-01`–`AC-24`. |

---

# M1.1 — AUREL Design System & Dependencies

We are beginning implementation of AUREL based on the frozen specification:

**Source of Truth:** `AUREL_Master_Final_Plan_v2.2.3.md`

## Objective

Implement M1.1 only: establish the AUREL design foundation, install the approved dependencies, and configure the design tokens and typography.

## Step 1 — Inspect Before Editing

Before making changes:

1. Inspect the existing project structure, `package.json`, lockfile, Tailwind configuration, global CSS, fonts, and existing UI components.
2. Identify the current Tailwind version and verify compatibility with the planned `shadcn/ui` Tailwind v3 setup.
3. Identify existing dependencies that can be reused.
4. Check for potential version conflicts.
5. Present a concise implementation plan before editing.

Do not assume the existing project matches the Master Plan.

## Step 2 — Implement M1.1

Follow the frozen specification:

- Install and configure `shadcn/ui` with Tailwind v3 compatibility.
- Install `zustand`, `zod`, `react-hook-form`, and `@hookform/resolvers`.
- Configure AUREL Dark Espresso design tokens.
- Configure Light Sandstone as the optional theme.
- Establish the approved typography:
  - `Playfair Display` for editorial headings and balances.
  - `Inter` for interface text and data.
- Configure consistent typography, spacing, border, radius, and color tokens.
- Ensure tabular numbers are available for financial balances and metrics.

Do not redesign existing pages or navigation in this milestone.

## Step 3 — Verification

Run:

- Dependency installation and lockfile verification.
- TypeScript checks.
- ESLint, if configured.
- `npm run build`.

Resolve any errors introduced by this milestone.

Inspect the actual rendered typography and design tokens where possible.

## Strict Scope Boundaries

- Do not begin M1.2.
- Do not modify database schema or Supabase migrations.
- Do not implement The Black Card.
- Do not implement The Gallery.
- Do not remove existing functionality.
- Do not introduce unapproved dependencies or architectural changes.
- Do not modify the frozen Master Plan.

## Final Report

Provide:

1. Files created or modified.
2. Dependencies installed and versions.
3. Design tokens and typography configured.
4. Commands executed and their results.
5. Build/type-check/lint status.
6. Remaining issues or risks.
7. Confirmation that M1.1 is complete or a list of blockers.

**Stop after M1.1. Wait for explicit approval before starting M1.2.**
