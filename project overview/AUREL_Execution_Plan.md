# **AUREL — Overall Development TODO**

Master Plan v2.2.3 · Project progress tracker

> **Next Session Reminder:** Evaluate **M2.2.4 — Dining Ledger & Body Ledger Flows** (`docs/ongoing/M2.2.4_Implementation_Report.md`) before approving M2.2.5.

## **Phase 1 — AUREL Brand & Shell**

- [x] ~~**M1.1 — Design System & Dependencies**~~
  - [x] shadcn/ui, Zustand, Zod, React Hook Form
  - [x] Dark Espresso / Light Sandstone tokens
  - [x] Playfair Display + Inter typography
  - [x] TypeScript và production build PASS

- [x] ~~**M1.2 — Responsive App Shell & Rebrand**~~
  - [x] AUREL branding
  - [x] Desktop Sidebar
  - [x] Mobile Bottom Navigation
  - [x] Tablet navigation
  - [x] 4 primary destinations
  - [x] The Dossier
  - [x] Retire Pet Companion
  - [x] Preserve existing workout and nutrition functionality
  - [x] Browser verification Desktop / Mobile

## **Phase 2 — The Black Card Economy**

- [x] ~~**M2.1-A — Database Audit & Migration Planning**~~
  - [x] Audit existing Supabase schema
  - [x] Audit existing tables, triggers, functions and RLS
  - [x] Audit workout, nutrition and body check-in data
  - [x] Identify schema conflicts
  - [x] Design migration and backfill strategy
  - [x] Design RPC permission matrix
  - [x] Design account erasure workflow
  - [x] Create `docs/M2.1_Database_Audit_and_Migration_Plan.md`

  **MANUAL CHECK REQUIRED**
  - [x] Review audit report and approve migration architecture
  - [x] Verify existing user data will not be lost *(Fresh Supabase project — 0 legacy data risk)*
  - [x] Verify backup and rollback/recovery plan

- [x] ~~**M2.1-B — Supabase Economy Migration & RPCs**~~ *(Dev ref `duhbgmmdtfujwvtgagrp` · 5 migrations `0000`–`0004` deployed · 14/14 SQL security tests PASS · 0-row rollback verified)*
  - [x] Add `profiles.timezone` and timezone guard
  - [x] Create `user_wallets`
  - [x] Create `credit_ledger`
  - [x] Create `workout_sessions`
  - [x] Implement ledger immutability trigger
  - [x] Implement workout field guard
  - [x] Implement timezone integrity trigger
  - [x] Implement `_internal_issue_prestige_credits`
  - [x] Implement `rpc_issue_prestige_credits`
  - [x] Implement `rpc_start_workout_session`
  - [x] Implement `rpc_settle_workout_session`
  - [x] Implement `rpc_erase_account_data`
  - [x] Configure RLS, grants and indexes
  - [x] Test migrations on dev Supabase (`duhbgmmdtfujwvtgagrp`)

  **MANUAL CHECK REQUIRED**
  - [x] Verify database schema against Master Plan *(11 tables, 26 indexes, `db lint` 0 errors)*
  - [x] Verify RLS isolation using two separate user accounts *(T09 PASS)*
  - [x] Verify RPC permissions and unauthorized access rejection *(T03–T05, T11, T13 PASS)*
  - [x] Verify wallet balance matches ledger *(T10, T12 PASS)*
  - [x] Verify workout timer cannot be manipulated through client requests *(T03, T07, T08, T10 PASS)*
  - [x] Verify account deletion and storage cleanup *(T14 PASS + 0-row post-rollback check)*
  - [x] Approved for dev deployment *(Production deployment remains gated until Phase 4)*

- [ ] **M2.2 — Auth, Black Card & Settlement Flows** *(M2.2.1–M2.2.3 & Stage 0 DONE · M2.2.4 COMPLETE — awaiting review before M2.2.5)*
  - [x] Integrate Supabase Auth *(M2.2.1)*
  - [x] Configure `@supabase/ssr` *(M2.2.1)*
  - [x] Integrate TanStack Query *(M2.2.1)*
  - [x] Connect The Black Card to real wallet balance *(M2.2.2)*
  - [x] Build membership tiers *(M2.2.2)*
  - [x] Build Transaction Ledger *(M2.2.2)*
  - [x] Connect workout settlement to Prestige Credits *(M2.2.3)*
  - [x] Implement Dining Ledger adherence rewards *(M2.2.4)*
  - [x] Implement Daily Discipline Bonus *(M2.2.4)*
  - [x] Implement 7-Day Discipline Streak *(DB-owned in `_internal_issue_prestige_credits`)*
  - [x] Implement Weekly Regimen Objective *(DB-enforced via `rpc_settle_workout_session` in M2.2.3)*
  - [x] Implement monthly Body Ledger reward *(M2.2.4)*
  - [ ] Implement Account Erasure flow

  **MANUAL CHECK REQUIRED**
  - [ ] Create/test separate member accounts
  - [ ] Complete a workout and verify +120 PC
  - [ ] Test nutrition reward eligibility
  - [ ] Verify duplicate rewards are rejected
  - [ ] Verify Black Card balance updates immediately
  - [ ] Verify transaction history accuracy
  - [ ] Test timezone changes and daily reward boundaries
  - [ ] Test account deletion flow

## **Phase 3 — The Gallery**

- [ ] **M3.1 — Gallery Schema, Seed & Admin CRUD**
  - [ ] Create `product_categories`
  - [ ] Create `products`
  - [ ] Create `user_collections`
  - [ ] Implement Limited Edition stock constraints
  - [ ] Implement exact `+1` edition counter trigger
  - [ ] Implement `rpc_acquire_product`
  - [ ] Implement `rpc_set_collection_showcase`
  - [ ] Configure `gallery-media` storage bucket
  - [ ] Seed 7 categories
  - [ ] Prepare 21–35 commercially cleared products
  - [ ] Build `/admin/gallery`
  - [ ] Implement admin-only access control

  **MANUAL CHECK REQUIRED**
  - [ ] Verify product images and licensing
  - [ ] Test admin vs. normal member permissions
  - [ ] Test Limited Edition stock limits
  - [ ] Test two users acquiring the final unit simultaneously
  - [ ] Verify edition numbering and ownership records

- [ ] **M3.2 — Unified Discover & My Collection**
  - [ ] Build Gallery Discover
  - [ ] Build 7-category navigation
  - [ ] Build product cards and detail views
  - [ ] Build accessible `Acquire Piece` button
  - [ ] Implement optional `Swipe to Acquire`
  - [ ] Build acquisition confirmation and receipt
  - [ ] Display Limited Edition numbers
  - [ ] Build My Collection
  - [ ] Build collection category filters
  - [ ] Build 6-piece Showcase Shelf
  - [ ] Connect Transaction Ledger
  - [ ] Connect live Black Card balance

  **MANUAL CHECK REQUIRED**
  - [ ] Test complete Earn PC → Acquire → My Collection flow
  - [ ] Verify insufficient balance handling
  - [ ] Verify duplicate acquisition prevention
  - [ ] Verify showcase limit of 6
  - [ ] Test keyboard and screen-reader acquisition
  - [ ] Review Gallery visual quality on Desktop and Mobile

## **Phase 4 — Integration, Observability & QA**

- [ ] **M4.1 — Automated DB Security Suite**
  - [ ] Configure Vitest
  - [ ] Test RLS isolation
  - [ ] Test RPC permissions
  - [ ] Test idempotency conflicts
  - [ ] Test timezone cooldown
  - [ ] Test workout verification
  - [ ] Test weekly distinct-day counting
  - [ ] Test ledger immutability
  - [ ] Test account erasure
  - [ ] Test Limited Edition concurrency
  - [ ] Test showcase concurrency
  - [ ] Run regression tests for existing features

  **MANUAL CHECK REQUIRED**
  - [ ] Review test coverage and failed test cases
  - [ ] Verify critical security tests actually exercise database permissions
  - [ ] Confirm no existing FORMA functionality has regressed

- [ ] **M4.2 — Observability & Final Polish**
  - [ ] Integrate Sentry
  - [ ] Integrate PostHog
  - [ ] Verify server-side secrets isolation
  - [ ] Configure ESLint and lint scripts
  - [ ] Desktop responsive QA
  - [ ] Mobile responsive QA
  - [ ] Tablet responsive QA
  - [ ] Keyboard accessibility QA
  - [ ] Reduced-motion QA
  - [ ] Verify all 24 Acceptance Criteria (AC-01–AC-24)
  - [ ] Final production build
  - [ ] Production deployment preparation

  **MANUAL CHECK REQUIRED**
  - [ ] Personally review all four destinations
  - [ ] Test complete user journey from onboarding to Gallery acquisition
  - [ ] Check mobile UI on an actual phone
  - [ ] Review error monitoring and analytics events
  - [ ] Verify production environment variables and database configuration
  - [ ] Approve final release

## **Progress Tracker**

### **4 / 9 milestones** *(Completed milestones · 44% overall)*
- **Phase 1 — Brand & Shell:** `2 / 2`
- **Phase 2 — Black Card:** `2 / 3` *(M2.1-A & M2.1-B complete; M2.2 planning ready)*
- **Phase 3 — Gallery:** `0 / 2`
- **Phase 4 — QA & Launch:** `0 / 2`

> **Manual verification rule:** Bất cứ mục nào có nhãn `MANUAL CHECK REQUIRED` thì bạn phải tự review hoặc trực tiếp chứng kiến kết quả trước khi đánh dấu hoàn thành. Build PASS không thay thế được security testing hay visual QA.

---

# AUREL — EXECUTION PLAN (v2.2.3)
### *Phase-by-Phase with Verifiable Milestones*

> **Source of Truth:** [`AUREL_Master_Final_Plan_v2.2.3.md`](./AUREL_Master_Final_Plan_v2.2.3.md) *(FROZEN — Do not modify without an explicit change request)*  
> **Execution Discipline:** Execute strictly one milestone at a time. Each milestone must pass its verification gate (`npm run build`, type-check, lint, and functional/security checks) and receive explicit user approval before advancing to the next milestone.

---

## MILESTONE OVERVIEW (4 PHASES · 8 MILESTONES)

| Phase | Milestone | Status | Primary Deliverable & Gate |
|---|---|---|---|
| **Phase 1**<br>*AUREL Brand & Shell* | **M1.1** — Design System & Dependencies | `COMPLETE` | `shadcn/ui` (Tailwind v3), `zustand`, `zod`, `react-hook-form`, `@hookform/resolvers`, Dark Espresso & Light Sandstone tokens, `Playfair Display` + `Inter` + `tabular-nums`. |
| | **M1.2** — Responsive App Shell & Rebrand | `COMPLETE` | Desktop Left Sidebar + Tablet Top Nav + Mobile Bottom Dock (4 primary destinations + Avatar → The Dossier), retire `PetCompanionCard.tsx`, rebrand copy & Onboarding. |
| **Phase 2**<br>*The Black Card Economy* | **M2.1-A** — Database Audit & Migration Design | `COMPLETE` | Read-only audit of `supabase/schema.sql` + full migration, RLS, trigger, RPC & backfill blueprint (`docs/M2.1_Database_Audit_and_Migration_Plan.md`). |
| | **M2.1-B** — Supabase Economy Migration & RPCs | `COMPLETE` | 5 migrations (`0000`–`0004`) deployed to dev `duhbgmmdtfujwvtgagrp`; 14/14 SQL security tests PASS; 0-row rollback verified. |
| | **M2.2** — Auth, Black Card & Settlement Flows | `IN PROGRESS (M2.2.1)` | M2.2 architecture approved (Rev 3 + Proposal 0005). Executing M2.2.1: Auth, SSR & Cache Isolation. |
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


---

# M1.2 — Responsive App Shell & AUREL Rebrand

**Project:** AUREL  
**Source of Truth:** `project overview/AUREL_Master_Final_Plan_v2.2.3.md`  
**Previous Milestone:** M1.1 — COMPLETE  
**Current Milestone:** M1.2 — Responsive App Shell & Rebrand

## Objective
Transform the existing FORMA application into AUREL by implementing the responsive application shell (Desktop fixed 240px left sidebar, Tablet intermediate top bar, Mobile header + fixed bottom dock), exact four-destination primary navigation (**The Lounge**, **The Regimen**, **The Dining Ledger**, **The Gallery**), secondary **The Dossier** access via Member Avatar, consistent AUREL Quiet Luxury branding, and retirement of `PetCompanionCard.tsx`, while preserving all existing workout, nutrition, profile, and onboarding functionality.

## Strict Scope Boundaries
- No Supabase schema/migration changes.
- No Black Card economy, Prestige Credit issuance, or fake balances/products.
- No server-timed workout verification, Gallery acquisition logic, or Limited Edition inventory.
- No The Maison, no unapproved dependencies, no Master Plan edits.

## Verification & Report Gate
- `npm ls --depth=0`, `npx tsc --noEmit`, `npm run build`.
- Actual browser verification + Desktop & Mobile screenshots.
- Save 10-point Final Report to `docs/M1.2_Report.md`.
- **STOP after M1.2. Do not begin M2.1 without explicit approval.**


---

# M2.1-A — Supabase Economy Migration & RPCs (Audit & Migration Design)

**Project:** AUREL  
**Source of Truth:** `project overview/AUREL_Master_Final_Plan_v2.2.3.md`  
**Previous Milestones:** M1.1 & M1.2 — COMPLETE  
**Current Milestone:** M2.1-A — Read-Only Database Audit & Migration Planning

## Objective
Audit the actual existing Supabase configuration (`supabase/schema.sql`), identify all schema/security conflicts and gaps, and produce a complete, production-safe migration blueprint in `docs/M2.1_Database_Audit_and_Migration_Plan.md` covering `profiles.timezone`, `user_wallets`, `credit_ledger`, `workout_sessions`, triggers, RLS, hardened RPCs, backfill strategy, and rollback plan.

## Strict Scope Boundaries
- Read-only audit only.
- Zero application code edits, zero SQL edits, zero migration file creation, zero Supabase execution.
- No Gallery tables or Gallery RPCs in M2.1.
- **STOP after `docs/M2.1_Database_Audit_and_Migration_Plan.md`. Wait for explicit approval before M2.1-B.**
