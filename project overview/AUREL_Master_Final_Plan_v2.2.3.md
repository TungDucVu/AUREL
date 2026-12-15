# AUREL — MASTER FINAL PLAN (v2.2.3)
### *Discipline, beautifully rewarded.*

> **Document Status:** FROZEN — FINAL SPECIFICATION (`v2.2.3`)  
> **Lock Rule:** Scope, branding, 4-destination architecture, Black Card economy, unified Gallery (Discover + My Collection), schema, and security rules are frozen. Changes require an explicit change request.  
> **Brand:** **AUREL**  
> **Core Philosophy:** *Earn through discipline. Spend on your taste. Build your collection.*  
> **Platform Target:** Responsive Web Application (Desktop Editorial Workspace + Mobile PWA)  
> **Immediate Implementation Priority:** AUREL Brand Transformation → **The Black Card** Economy → **The Gallery** (Unified Discover + My Collection)

---

## 1. EXECUTIVE VISION & BINDING PRODUCT DECISIONS

**AUREL** is a quiet-luxury lifestyle platform where fitness and nutrition discipline generates virtual purchasing power (**Prestige Credits**), stored on a personal digital **Black Card** and spent inside **The Gallery** to acquire curated virtual luxury objects and build a personal collection.

AUREL synthesizes four distinct experiences into one cohesive web product:
1. **A Private Membership Club** — understated exclusivity, personal dossier, elevated standards.
2. **A Premium Digital Bank** — The Black Card, real-time Prestige Credit balance, audited Transaction Ledger.
3. **An Exclusive Luxury Boutique** — editorial product curation across seven distinct luxury galleries.
4. **A Personal Luxury Collection** — a unified ownership archive reflecting the member's taste and long-term consistency.

### Binding Architectural Decisions (Preserved Unchanged)

| # | Decision | Binding Rule |
|---|---|---|
| **D1** | **AUREL Brand Identity** | `AUREL` across all user-facing copy, metadata, navigation, onboarding, empty states, notifications, and terminology. Quiet Luxury aesthetic: Gold, Beige, Espresso Brown, Champagne accents, Serif + Sans-serif typography. |
| **D2** | **The Black Card Is the Core Economy** | Virtual financial instrument holding **Prestige Credits (PC)** earned from eligible discipline, with server-validated atomic transactions, append-only active-account `credit_ledger` entries, and membership tiering. |
| **D3** | **The Gallery & My Collection Are ONE Unified Feature** | Single main navigation destination with two internal views: **Discover** and **My Collection**. No 5th main navigation tab, no separate development phase, and one unified ownership model. |
| **D4** | **The Maison Is Future Scope Only** | Documented strictly in **Section 11 (Future Concepts)**. Zero database tables, zero UI implementation, zero roadmap allocation in v2.2.3. |

---

## 2. AUREL BRAND IDENTITY, VOICE & TERMINOLOGY

### 2.1 Brand Identity
- **Brand Name:** `AUREL`
- **Primary Tagline:** `Discipline, beautifully rewarded.`
- **Approved Supporting Copy:**
  - *Earn through discipline.*
  - *Spend on your taste.*
  - *Build your collection.*
  - *A reflection of your taste.*
  - *Your discipline has value.*

### 2.2 Brand Voice & Editorial Guidelines
- **Tone:** Sophisticated, understated, confident, editorial, premium, concise.
- **Strict Prohibitions:**
  - No childish gaming terminology (`XP`, `HP`, `Level Up`, `Boss`, `Loot`, `Pet`, `Dragon`, `Quest`).
  - No arcade-style celebration spam (no neon confetti explosions).
  - No excessive emojis in UI labels, notifications, or headers.
  - No generic fitness-bro copy (*"Crush your workout!"*, *"Beast mode"*).
  - No ostentatious wealth bragging or shaming/punitive diet language.

### 2.3 Canonical Terminology Matrix

| Legacy (FORMA) | Canonical (AUREL) | Usage Context |
|---|---|---|
| FORMA | **AUREL** | Brand wordmark, metadata, emails, PWA manifest |
| Today | **The Lounge** | Destination 1 — Home dashboard & Black Card |
| Workout | **The Regimen** | Destination 2 — Training schedule, library, execution |
| Macro / Nutrition | **The Dining Ledger** | Destination 3 — Sustainable nutrition logging & balance |
| Shop / Collection | **The Gallery** | Destination 4 — Unified Discover + My Collection |
| Profile | **The Dossier** | Secondary destination (accessible via member avatar/header) |
| Credits / XP | **Prestige Credits (PC)** | Virtual currency earned via discipline |
| Tasks | **Daily Obligations** | Daily training & nutrition objectives on The Lounge |
| Completed Tasks | **Settled** | Status label for completed obligations |
| Streak | **Discipline Streak** | Consecutive days of settled obligations |
| Rewards | **Privileges** | Tier perks, milestones, exclusive access |
| Collection | **My Collection** | Internal view inside The Gallery |
| Purchase / Buy | **Acquire** | Primary CTA in The Gallery (`Acquire Piece` / `Swipe to Acquire`) |
| Transaction History | **Transaction Ledger** | Audited credit earning & spending history |
| AI Food Scan | **Dining Concierge** | AI Vision meal analysis modal/flow |
| Body Progress | **The Body Ledger** | Private body check-in & comparison archive |
| Pet Card / Avatar | **The Black Card** | Hero financial instrument on The Lounge |

### 2.4 Microcopy Standards
- **Empty Collection State:** *"Your collection awaits its first piece. Explore Discover to acquire an object that reflects your discipline."*
- **Insufficient Balance State:** *"Insufficient Prestige Credits. Settle upcoming Daily Obligations to build your balance."*
- **Sold-Out Limited Edition:** *"Edition Complete. All numbered pieces have been acquired."*
- **Purchase Confirmation:** *"Acquisition settled. Added to My Collection."*
- **Workout Settled Notification:** *"Regimen settled. +120 PC credited to your Black Card."*
- **Nutrition Adherence Settled:** *"Dining Ledger logged with consistency. +80 PC credited to your Black Card."*

---

## 3. INFORMATION ARCHITECTURE & RESPONSIVE NAVIGATION

### 3.1 Four-Destination Primary Navigation
AUREL strictly maintains **four primary navigation destinations**. Do **not** add a 5th main tab for My Collection or The Dossier.

1. **The Lounge** (`/lounge` or default `/`) — The Black Card, available Prestige Credits, Daily Obligations, Discipline Streak, and Regimen/Dining summaries.
2. **The Regimen** (`/regimen`) — Weekly training schedule, exercise library, multi-session daily logging, server-timed session execution, Rest Timer, and settlement.
3. **The Dining Ledger** (`/dining`) — Sustainable nutrition logging, informational macro/calorie overview, chronological meal entries, curated suggestions, and **Dining Concierge** (AI Food Vision).
4. **The Gallery** (`/gallery`) — Unified **Discover** (7 categories, editorial catalog, product details, acquisition) & **My Collection** (owned archive, category filters, showcase shelf) + Transaction Ledger access.

### 3.2 Secondary Navigation Entries
- **The Dossier** (Profile, Biometrics, Health Metrics, Injuries/Dietary Notes, Account Timezone & Preferences, Account Erasure, **The Body Ledger**, and Membership Tier): Accessible via the **Member Avatar / Monogram button** in the top header (Mobile) and bottom of the left sidebar (Desktop).
- **Dining Concierge (Quick Capture):** Accessible inside *The Dining Ledger* and as a contextual quick action on *The Lounge* without creating a 5th main tab.
- **Gallery Admin (`/admin/gallery`):** Strictly hidden and server-gated to `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'`; never visible in standard member navigation.

### 3.3 Responsive Layout Specification (Desktop vs. Mobile)

| Dimension | Mobile (`< 768px` — PWA First) | Desktop (`≥ 1024px` — Editorial Workspace) |
|---|---|---|
| **App Shell** | Top minimal header (`AUREL` wordmark + Member Avatar) + Fixed Bottom Navigation Bar (4 destinations, safe-area inset aware). | Fixed Left Sidebar Rail (`240px`, Espresso Brown `#1F1713`, hairline gold border) with `AUREL` wordmark, 4 nav items, compact Black Card balance readout, and Member Avatar footer. |
| **The Lounge** | Single-column editorial flow: Discipline Streak strip → The Black Card → Daily Obligations → Regimen & Dining summaries. | 12-column Bento layout: Left 5 cols (The Black Card + Transaction Ledger preview + Discipline Streak); Right 7 cols (Daily Obligations + Regimen & Dining Ledger panels side-by-side). |
| **The Regimen** | Schedule list → Tap day to start/log session(s) with sticky Rest Timer bar. | Split layout: Left schedule & daily session list; Right active exercise detail, form tips, set tracker & Rest Timer. |
| **The Dining Ledger** | Nutrition overview + `Logged` / `Curated` switcher + Dining Concierge camera capture. | Two-column layout: Left nutrition overview & Dining Concierge drag-and-drop / paste zone; Right chronological Dining Ledger. |
| **The Gallery (Discover)** | Horizontal scrollable 7-category pill bar + **2-column** editorial product grid; product details open in a **full-screen sheet / drawer** with both `Swipe to Acquire` and an accessible `Acquire Piece` button. | Spacious editorial header + 7-category filter bar + **3- or 4-column** product grid; product details open in a **premium split-screen modal/page** with accessible `Acquire Piece` button (+ optional swipe/confirm); live Black Card balance pinned in top bar. |
| **The Gallery (My Collection)** | Category filter chips + collection stats header + Showcase Shelf + 2-column owned gallery. | Curated archive header (Total Pieces, Categories, Collection Value, Showcase Count) + Showcase Shelf + category filters + 3/4-column museum-style grid. |

---

## 4. THE BLACK CARD — PRESTIGE CREDIT ECONOMY

### 4.1 Financial Instrument Philosophy
The Black Card is the single source of truth for a member's earned purchasing power. Prestige Credits (PC) are earned exclusively through eligible discipline activities and spent exclusively in The Gallery.

### 4.2 Account Timezone Integrity & Server-Computed Reward Periods
All daily, weekly, streak, and monthly reward periods are computed **exclusively inside PostgreSQL database functions** using `profiles.timezone` (`NOW() AT TIME ZONE profiles.timezone`). Callers **never** supply `p_local_date`, `p_iso_week`, or `p_year_month`.

**Database-Enforced Anti-Manipulation Controls:**
1. **Valid IANA Timezone:** `BEFORE UPDATE` trigger on `profiles` validates `NEW.timezone` against `pg_timezone_names`.
2. **DB-Enforced 7-Day Cooldown:** The same `BEFORE UPDATE` trigger rejects timezone changes if `OLD.timezone_updated_at > NOW() - INTERVAL '7 days'` and rejects any direct client attempt to modify `timezone_updated_at` (only the trigger sets `NEW.timezone_updated_at := NOW()`).
3. **Period-Level Monotonic Guards on `user_wallets`:**
   - Daily workout: `last_workout_reward_date` (`DATE`) — rejects if `v_local_date <= last_workout_reward_date`.
   - Daily nutrition: `last_nutrition_reward_date` (`DATE`) — rejects if `v_local_date <= last_nutrition_reward_date`.
   - Daily discipline bonus: `last_discipline_bonus_date` (`DATE`) — rejects if `v_local_date <= last_discipline_bonus_date`.
   - Discipline streak: `last_streak_activity_date` (`DATE`) — increments `current_streak` only when `v_local_date > last_streak_activity_date` (contiguous if `v_local_date = last_streak_activity_date + 1`, resets to `1` if gap `> 1`).
   - Weekly objective: `last_weekly_objective_iso` (`TEXT`, `IYYY-"W"IW`) — rejects if `v_iso_week <= last_weekly_objective_iso`.
   - Monthly Body Ledger: `last_monthly_body_ym` (`TEXT`, `YYYY-MM`) — rejects if `v_year_month <= last_monthly_body_ym`.

### 4.3 Sustainable Earning Schedule & Exact Economy Math

All earning events are evaluated server-side and credited via internal DB issuance logic (`_internal_issue_prestige_credits` or `rpc_issue_prestige_credits`).

| Eligible Activity | Base Reward | Eligibility Criteria & Server-Generated Idempotency Key | Period Cap |
|---|---|---|---|
| **Regimen Session Settled** | **+120 PC** | Requires a **`verified_timer`** session started via `rpc_start_workout_session` and settled via `rpc_settle_workout_session` (Section 4.4). Multiple sessions may be logged per day; reward issues at most once per local day: `workout_settled:{user_id}:{v_local_date}`. | Max 1 reward / local day |
| **Dining Ledger Adherence** *(Non-Medical, Non-Restrictive)* | **+80 PC** | Rewards **consistent, responsible logging** — never a universal calorie floor or rigid restriction. Earned when the member logs **≥ 2 distinct, substantive meal entries** in their local day (across distinct meal slots or spaced ≥ 2 hours apart, non-empty valid food entries) and confirms daily check-in. Zero-calorie/empty placeholder logs are rejected; eating above informational estimates is never penalized. Key: `nutrition_adherence:{user_id}:{v_local_date}`. | Max 1 reward / local day |
| **Daily Discipline Bonus** | **+40 PC** | Awarded once per local day when both an eligible `verified_timer` Regimen session + Dining Ledger are settled on a training day, OR Dining Ledger is settled on a scheduled rest day. Key: `daily_discipline:{user_id}:{v_local_date}`. | Max 1 / local day |
| **7-Day Discipline Streak Milestone** | **+250 PC** | Awarded upon reaching each consecutive 7-day block (`current_streak % 7 = 0`, `streak_cycle = current_streak / 7` anchored to `streak_started_date`). Key: `streak_milestone:{user_id}:{streak_started_date}:{streak_cycle}`. | Max 1 / 7-day cycle |
| **Weekly Regimen Objective** | **+300 PC** | Awarded once per ISO week when **`COUNT(DISTINCT session_date)`** of **scheduled, `verified_timer`, settled** workout sessions in that ISO week ≥ active plan's `days_per_week` (Section 4.5). Key: `weekly_objective:{user_id}:{v_iso_week}`. | Max 1 / ISO week |
| **Body Ledger Monthly Check-in** | **+150 PC** | Requires a check-in row in `body_checkins` created in the current local month. Key: `body_ledger:{user_id}:{v_year_month}`. | Max 1 / local month |

#### Exact Economy Math & Labeled Assumptions
*Assumptions: Active plan with **4 scheduled workouts/week**, 1 Body Ledger check-in/month, indivisible weekly & 7-day streak milestones counted strictly as integer occurrences (never fractionalized by `4.33×`).*

| Member Profile (4-Day Scheduled Plan) | Exact Weekly Breakdown | Weekly PC | 28-Day (4 Exact Weeks) + Body Ledger | 30-Day Calendar Month *(+2 extra days: 0–1 workout, 2 dining, 2 discipline; 0 extra weekly/streak)* |
|---|---|---|---|---|
| **100% Consistent** (4 scheduled workouts, 7/7 dining, 7/7 discipline, 7d streak, weekly objective) | `4×120` (480) + `7×80` (560) + `7×40` (280) + `250` + `300` | **1,870 PC** | **7,630 PC** (`4×1,870 + 150`) | **7,870 – 7,990 PC** |
| **High Consistency (~80%)** (4 scheduled workouts, 6/7 dining, 5/7 discipline, weekly objective, 0 streak milestone) | `4×120` (480) + `6×80` (480) + `5×40` (200) + `300` | **1,460 PC** | **5,990 PC** (`4×1,460 + 150`) | **6,150 – 6,350 PC** |
| **Moderate Consistency (~60%)** (3 scheduled workouts, 5/7 dining, 4/7 discipline, 0 weekly, 0 streak) | `3×120` (360) + `5×80` (400) + `4×40` (160) | **920 PC** | **3,830 PC** (`4×920 + 150`) | **3,950 – 4,070 PC** |

#### Product Price Anchoring (Unchanged & Aligned)
- **`Standard`:** **800 – 1,800 PC** (~3–7 days of consistent discipline)
- **`Rare`:** **2,500 – 5,000 PC** (~2–3 weeks)
- **`Exclusive`:** **6,000 – 12,000 PC** (~1–1.5 months)
- **`Limited Edition`:** **14,000 – 28,000 PC** (~2–3.5 months of sustained discipline)

### 4.4 Workout Verification & Activity Trust Model
AUREL v2.2.3 is a web application with **no wearable or hardware integration** (strictly out of scope). AUREL explicitly does **not** claim that manual workout entries are independently verified for physical exertion.

1. **Two Distinct Session Classifications (`workout_sessions.verification_status`):**
   - **`verified_timer`:** A session initiated server-side via **`rpc_start_workout_session`** (`is_timer_session = TRUE`), where duration is computed **exclusively from server timestamps** (`FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60)`) inside `rpc_settle_workout_session` — client-supplied durations are never accepted. Assigned `verified_timer` only when:
     - Server-computed elapsed time is between **10 and 240 minutes** (prevents instant farming and abandoned-tab exploits), **AND**
     - Either `total_sets > 0 AND completed_sets >= CEIL(total_sets * 0.75)` **OR** (`total_sets = 0` for non-set sessions like mobility/cardio AND server-computed elapsed time `>= 20 minutes`).
     - *Honest Scope Note:* `verified_timer` proves server-side session elapsed time and structured completion, not biometric exertion.
   - **`self_reported`:** Quick-logged or manual sessions created without the server timer (`is_timer_session = FALSE`), or sessions settled with `< 10` server-elapsed minutes.
2. **What Each Session Type Qualifies For:**
   - **`verified_timer` sessions** qualify for: Training history (*The Regimen*), Daily Workout Reward (`+120 PC`, capped 1/local day), Daily Discipline Bonus (`+40 PC`), Discipline Streak, and Weekly Regimen Objective (when linked to an active scheduled `workout_day_id`).
   - **`self_reported` sessions** qualify for: Personal training history and volume tracking in *The Regimen* **only**. They do **not** earn Prestige Credits, do **not** advance Discipline Streaks, and do **not** satisfy the Weekly Regimen Objective.
3. **Server-Controlled Fields:** Clients can never set or modify `session_date`, `started_at`, `settled_at`, `duration_minutes`, `is_timer_session`, `verification_status`, or `reward_ledger_id`. While `settled_at IS NULL`, clients may only update `session_label`, `completed_sets`, and `total_sets`.

### 4.5 Weekly Regimen Objective Rules
To prevent multi-session farming or unscheduled ad-hoc logs from satisfying the Weekly Regimen Objective (`+300 PC`):
1. **Distinct Eligible Days Only:** Counted strictly as **`COUNT(DISTINCT session_date)`**, never total session rows. Logging 2 or 3 sessions on Monday counts as **1 workout day**.
2. **Scheduled Session Requirement:** Only sessions meeting ALL of the following qualify:
   - `settled_at IS NOT NULL`
   - `verification_status = 'verified_timer'`
   - `workout_day_id IS NOT NULL` AND `workout_day_id` belongs to the member's currently active `workout_plans` (`is_active = TRUE`)
   - `TO_CHAR(session_date, 'IYYY-"W"IW') = v_iso_week`
3. **Unscheduled Sessions Excluded:** Ad-hoc sessions (`workout_day_id IS NULL`) can still earn the daily `+120 PC` workout reward (if `verified_timer`), but **never** count toward the scheduled Weekly Regimen Objective.
4. **Threshold:** Awarded once per ISO week when `distinct_eligible_days >= active_plan.days_per_week`.

### 4.6 Ledger Immutability vs. Privileged Account Erasure
1. **Normal Active-Account Operation (Strict Append-Only):**
   - `credit_ledger` has **zero** client `INSERT`, `UPDATE`, or `DELETE` RLS policies.
   - A `BEFORE UPDATE OR DELETE ON public.credit_ledger` trigger (`trg_protect_credit_ledger_immutability`) **unconditionally blocks all `UPDATE` operations** (even from `service_role`) and **blocks all `DELETE` operations** unless the transaction-local flag `current_setting('aurel.allow_account_erasure', true) = 'true'` is set inside the dedicated erasure RPC. Ordinary Server Actions can never alter or delete ledger records.
2. **Privileged Account Erasure Workflow (Identity-Verified & Cascade-Safe):**
   - Initiated only by the authenticated member in *The Dossier* (with explicit confirmation).
   - Server Action verifies `session.user.id === requestedUserId` via `@supabase/ssr` (rejects any mismatch or unauthenticated call).
   - **Step A (Storage Cleanup First):** Server-side `service_role` purges the member's private objects in `meal-photos/{user_id}/*` and `body-vault/{user_id}/*`. If storage listing/purge fails with a hard error, abort before deleting DB records (preventing orphaned PII files); log any transient cleanup warnings to Sentry.
   - **Step B (Privileged DB Erasure RPC — `rpc_erase_account_data(p_user_id)`):** Granted to `service_role` ONLY. Executes `SET LOCAL aurel.allow_account_erasure = 'true'`, then deletes user-private rows cleanly (`user_collections` → `credit_ledger` → `workout_sessions` → `user_wallets` → `profiles`, cascading plans/nutrition/check-ins) without FK cascade conflict. **Never** decrements `products.editions_issued` or restores `products.stock_remaining` — retired Limited Edition numbers remain permanently retired.
   - **Step C (Auth User Removal):** Server Action calls `supabase.auth.admin.deleteUser(session.user.id)` to remove the `auth.users` identity (public dependent rows are already cleanly purged, preventing any cascade trigger block).

### 4.7 Membership Tiers & Black Card UI
- **Tiers (Lifetime PC):** `Initiate` (0–4,999) · `Patron` (5,000–19,999) · `Connoisseur` (20,000–49,999) · `Noir Reserve` (50,000+).
- **Card UI (The Lounge):** 1.586:1 metallic dark-espresso card with 1px hairline gold border (`rgba(201, 162, 77, 0.35)`), `AUREL` serif wordmark, Membership Tier, large serif **Available Balance (`PC`)**, engraved Cardholder Name, `MEMBER SINCE`, and Member ID (`AUR • 0042`). Clicking opens the **Transaction Ledger** (`All` | `Earned` | `Acquisitions`).

---

## 5. THE GALLERY — UNIFIED FEATURE SPECIFICATION

**The Gallery** is a single destination uniting **Discover** (luxury boutique) and **My Collection** (personal ownership archive), sharing one `products` catalog and one `user_collections` ownership table.

### 5.1 The Seven Luxury Categories (Exact Taxonomy)

| Code | Category Name | Slug | Representative Items |
|---|---|---|---|
| **01** | **The Leather Gallery** | `leather-gallery` | Handbags, backpacks, wallets, travel weekender bags, small leather goods |
| **02** | **The Footwear Gallery** | `footwear-gallery` | Minimalist sneakers, suede loafers, Chelsea boots, tailored dress shoes |
| **03** | **The Wardrobe** | `wardrobe` | Cashmere knitwear, structured jackets, polos, tailored shirts, outerwear |
| **04** | **The Beauty Cabinet** | `beauty-cabinet` | Botanical skincare, niche fragrances, cosmetics, luxury grooming sets |
| **05** | **Horology & Jewelry** | `horology-jewelry` | Mechanical watches, dress chronographs, signet rings, bracelets, fine jewelry |
| **06** | **The Accessories Atelier** | `accessories-atelier` | Acetate sunglasses, calfskin belts, titanium eyewear, silk scarves |
| **07** | **Objects & Technology** | `objects-technology` | Reference headphones, rangefinder cameras, desk instruments, lifestyle objects |

### 5.2 Limited Edition Issuance Counter & Strict Finite-Stock Scope
- **Limited Edition Only Scope:** In v2.2.3, **only `rarity = 'limited_edition'`** products have finite stock and sequential edition numbering (`stock_total > 0`, `stock_remaining = stock_total - editions_issued`, `editions_issued >= 0`).
- **Unlimited Rarities (`standard`, `rare`, `exclusive`):** Strictly enforce `stock_total IS NULL`, `stock_remaining IS NULL`, and `editions_issued = 0`. Acquiring an unlimited product **never** increments `editions_issued` and sets `user_collections.edition_number = NULL`.
- **Exact `+1` Issuance Guard (`trg_protect_limited_edition_counter`):**
  - Blocks **all** direct admin or client modifications to `editions_issued` and `stock_remaining` unless transaction-local `current_setting('aurel.in_acquire_rpc', true) = 'true'` (set exclusively inside `rpc_acquire_product`).
  - Even inside `rpc_acquire_product`, enforces `NEW.editions_issued = OLD.editions_issued + 1` and `NEW.stock_remaining = OLD.stock_total - NEW.editions_issued`.
  - Once `OLD.editions_issued > 0`, prohibits any change to `stock_total` or `rarity` (even by admins), permanently preserving the edition cap and all issued edition numbers.
  - When `stock_remaining = 0`, `rpc_acquire_product` sets `is_available = FALSE` (`Edition Complete`).

### 5.3 Explicit Ownership Rules, Accessible UX & Catalog Management
- **Ownership Rules:** Strictly 1 copy per product per user (`UNIQUE (user_id, product_id)`), permanent active-account ownership (no returns/refunds/deletions), no resale or trading in v2.2.3.
- **Accessible Acquisition:** Both an accessible keyboard/screen-reader **`Acquire Piece`** button (with confirmation dialog) on all devices AND optional **`Swipe to Acquire`** on touch devices.
- **Showcase Rules:** Up to 6 featured pieces (`is_showcased = TRUE`, unique `showcase_order` 1–6) serialized via `user_wallets FOR UPDATE` inside `rpc_set_collection_showcase`.
- **Image Licensing & Admin CRUD:** Commercially cleared or original AUREL-owned studio photography hosted in `gallery-media` (zero unlicensed third-party luxury brand logos/photos). Idempotent seed script (`supabase/seed/gallery_seed.sql`) + admin-only `/admin/gallery` CRUD gated by `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'`.

---

## 6. QUIET LUXURY DESIGN SYSTEM

- **Dark Espresso (Default):** Background `#140E0B` · Surface `#1F1713` · Elevated `#281E19` · Primary Text `#E8DCC8` · Secondary Text `#A89885` · Gold `#C9A24D` · Highlight Gold `#E5C77B` · Hairline Border `rgba(201, 162, 77, 0.18)`.
- **Light Sandstone (Optional):** Background `#F5EFE6` · Surface `#FBF8F3` · Text `#2A1D15` · Accent `#B88E3B`.
- **Typography:** `Playfair Display` / `Cormorant Garamond` (Headings & Balance) + `Inter` / `Plus Jakarta Sans` (`tabular-nums` for data).
- **Motion:** Weighted luxury easing (`cubic-bezier(0.22, 1, 0.36, 1)`, 250–400ms); respects `prefers-reduced-motion`.

---

## 7. ADOPTED TECHNOLOGY STACK & ARCHITECTURE PRINCIPLES

- **Installed & Retained:** Next.js App Router (`14.2.15`), React (`18.3.1`), TypeScript (`5.5.4`, `strict: true`), Tailwind CSS (`3.4.14`, `clsx`, `tailwind-merge`), Framer Motion (`11.3.19`), `lucide-react`, Supabase PostgreSQL (`supabase/schema.sql`), Vercel.
- **Phased Installs:**
  - *Phase 1:* `shadcn/ui` (Tailwind v3 mode + Radix UI), `zustand` (client UI state only), `zod`, `react-hook-form`, `@hookform/resolvers`.
  - *Phase 2:* `@supabase/supabase-js`, `@supabase/ssr`, `@tanstack/react-query` (server-state caching & sync), `@google/genai` (server-side only).
  - *Phase 4:* `@sentry/nextjs`, `posthog-js`, `vitest` (automated DB security & concurrency tests).
- **Strict Scope Rule:** Next.js App Router + Supabase only. Zero FastAPI, Redis, external CMS, wearables, or microservices.

---

## 8. DATABASE & SECURITY ARCHITECTURE (SUPABASE POSTGRESQL)

### 8.1 Existing Table Extension (`profiles`)
- `timezone TEXT NOT NULL DEFAULT 'UTC'`
- `timezone_updated_at TIMESTAMPTZ`
- **Trigger `trg_enforce_profile_timezone_guard` (`BEFORE UPDATE`):** Rejects direct edits to `timezone_updated_at`, validates `NEW.timezone` against `pg_timezone_names`, enforces 7-day cooldown, and stamps `NEW.timezone_updated_at := NOW()`.

### 8.2 Six Minimal New Tables (Zero Maison Tables)

```mermaid
erDiagram
    profiles ||--|| user_wallets : "has 1 Black Card"
    profiles ||--o{ credit_ledger : "earns & spends"
    profiles ||--o{ user_collections : "owns"
    profiles ||--o{ workout_sessions : "logs 1..N per day"
    product_categories ||--o{ products : "contains"
    products ||--o{ user_collections : "acquired as"
    credit_ledger ||--o| user_collections : "proves purchase"
```

1. **`user_wallets`** — `user_id (UUID PK FK → profiles)`, `member_code (TEXT UNIQUE NOT NULL)`, `balance_pc (INT >= 0)`, `lifetime_earned_pc (INT >= 0)`, `membership_tier`, `current_streak`, `best_streak`, `streak_started_date`, `last_streak_activity_date`, `last_workout_reward_date`, `last_nutrition_reward_date`, `last_discipline_bonus_date`, `last_weekly_objective_iso`, `last_monthly_body_ym`, `updated_at`.
2. **`product_categories`** — `id`, `code ('01'..'07' UNIQUE)`, `slug (UNIQUE)`, `name`, `description`, `sort_order`.
3. **`products`** — `id`, `category_id (FK)`, `slug (UNIQUE)`, `name`, `brand`, `description`, `image_url`, `price_pc (> 0)`, `rarity ('standard' | 'rare' | 'exclusive' | 'limited_edition')`, `is_available`, `stock_total`, `editions_issued (INT NOT NULL DEFAULT 0)`, `stock_remaining`, `created_at`, `updated_at`.
   - **`chk_finite_stock_limited_only`:** `(rarity = 'limited_edition' AND stock_total IS NOT NULL AND stock_remaining IS NOT NULL AND stock_total > 0 AND editions_issued >= 0 AND editions_issued <= stock_total AND stock_remaining = stock_total - editions_issued) OR (rarity <> 'limited_edition' AND stock_total IS NULL AND stock_remaining IS NULL AND editions_issued = 0)`
   - **`chk_sold_out_unavailable`:** `(stock_remaining IS NULL OR stock_remaining > 0 OR is_available = FALSE)`
   - **Trigger `trg_protect_limited_edition_counter` (`BEFORE UPDATE`):** Enforces exact `+1` increments to `editions_issued` exclusively when `current_setting('aurel.in_acquire_rpc', true) = 'true'`, blocks direct admin/client counter edits, and locks `stock_total` & `rarity` permanently once `editions_issued > 0`.
4. **`credit_ledger`** — `id`, `user_id (FK → profiles ON DELETE CASCADE)`, `entry_type ('earn' | 'spend')`, `amount_pc (> 0)`, `balance_after_pc (>= 0)`, `source_type`, `reference_id`, `idempotency_key (NOT NULL)`, `description`, `created_at`.
   - `CONSTRAINT unique_user_idempotency UNIQUE (user_id, idempotency_key)`
   - **Trigger `trg_protect_credit_ledger_immutability` (`BEFORE UPDATE OR DELETE`):** Unconditionally blocks all `UPDATE`s; blocks all `DELETE`s unless `current_setting('aurel.allow_account_erasure', true) = 'true'`.
5. **`user_collections`** — `id`, `user_id (FK → profiles ON DELETE CASCADE)`, `product_id (FK → products ON DELETE RESTRICT)`, `ledger_id (UUID UNIQUE FK → credit_ledger ON DELETE CASCADE)`, `acquired_price_pc (> 0)`, `edition_number (INT > 0 OR NULL)`, `is_showcased`, `showcase_order`, `acquired_at`.
   - `UNIQUE (user_id, product_id)` · `UNIQUE (product_id, edition_number)` · `chk_showcase_order` · Partial unique index `idx_unique_user_showcase_order (user_id, showcase_order) WHERE is_showcased = TRUE`.
6. **`workout_sessions`** — `id`, `user_id (FK → profiles ON DELETE CASCADE)`, `workout_day_id (FK → workout_days ON DELETE SET NULL)`, `session_date (DATE NOT NULL)`, `session_label`, `completed_sets (>= 0)`, `total_sets (>= 0)`, `duration_minutes (INT >= 0, server-computed only)`, `is_timer_session (BOOLEAN NOT NULL DEFAULT FALSE)`, `started_at (TIMESTAMPTZ NOT NULL DEFAULT NOW())`, `settled_at (TIMESTAMPTZ)`, `verification_status ('self_reported' | 'verified_timer')`, `reward_ledger_id (FK → credit_ledger ON DELETE SET NULL)`.
   - **Trigger `trg_guard_workout_session_fields` (`BEFORE INSERT OR UPDATE`):**
     - On client `INSERT` (self-reported quick log): stamps `session_date := (NOW() AT TIME ZONE profile_tz)::DATE`, `started_at := NOW()`, `is_timer_session := FALSE`, `verification_status := 'self_reported'`, `duration_minutes := NULL`, `settled_at := NULL`, `reward_ledger_id := NULL`.
     - On client `UPDATE`: rejects if `OLD.settled_at IS NOT NULL`; rejects any change to `session_date`, `started_at`, `settled_at`, `duration_minutes`, `is_timer_session`, `verification_status`, `workout_day_id`, or `reward_ledger_id`.

### 8.3 Hardened `SECURITY DEFINER` RPC Permission Matrix

Every `SECURITY DEFINER` function declares `SET search_path = pg_catalog, public` and executes `REVOKE ALL ON FUNCTION ... FROM PUBLIC;`. **No user-facing `auth.uid()` RPC is granted to `service_role`.**

| Function | Explicit Grant | Caller Identity & Behavior |
|---|---|---|
| **`_internal_issue_prestige_credits`** `(p_user_id, p_amount, p_source_type, p_reference_id, p_description)` | **Internal ONLY** (`REVOKE ALL FROM PUBLIC, anon, authenticated, service_role;`) | Internal helper invoked only by `rpc_settle_workout_session` and `rpc_issue_prestige_credits`. Reads `profiles.timezone`, computes `v_local_date`, `v_iso_week`, `v_year_month`, builds deterministic `v_idempotency_key`, locks `user_wallets FOR UPDATE`, validates idempotency context (raises `idempotency_key_conflict` on mismatch), enforces monotonic period guards, updates wallet/tier/streak, and inserts `credit_ledger`. |
| **`rpc_issue_prestige_credits`** `(p_user_id, p_amount, p_source_type, p_reference_id, p_description)` | **`service_role` ONLY** (`REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`) | Trusted server-side wrapper for non-workout rewards (Dining Ledger adherence, Body Ledger monthly check-in) invoked by Next.js Server Actions / Route Handlers after verifying user session and eligibility; delegates to `_internal_issue_prestige_credits`. |
| **`rpc_start_workout_session`** `(p_workout_day_id, p_session_label, p_total_sets)` | **`authenticated` ONLY** (`REVOKE ALL FROM PUBLIC, anon, service_role; GRANT EXECUTE TO authenticated;`) | Derives `v_user_id := auth.uid()` (rejects `NULL` with `42501`). If `p_workout_day_id IS NOT NULL`, validates it belongs to an active `workout_plans` row owned by `v_user_id`. Inserts a `workout_sessions` row with `is_timer_session = TRUE`, `started_at = NOW()`, and DB-computed `session_date`. |
| **`rpc_settle_workout_session`** `(p_session_id)` | **`authenticated` ONLY** (`REVOKE ALL FROM PUBLIC, anon, service_role; GRANT EXECUTE TO authenticated;`) | Derives `v_user_id := auth.uid()` (rejects `NULL` with `42501`). Locks `workout_sessions` row (`FOR UPDATE`), verifies ownership and `settled_at IS NULL`. Computes `v_elapsed_minutes := FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60)`. Sets `duration_minutes := v_elapsed_minutes` and `settled_at := NOW()`. Assigns `verification_status := 'verified_timer'` **only** if `is_timer_session = TRUE` AND `v_elapsed_minutes BETWEEN 10 AND 240` AND (`(total_sets > 0 AND completed_sets >= CEIL(total_sets * 0.75))` OR `(total_sets = 0 AND v_elapsed_minutes >= 20)`); otherwise keeps `'self_reported'`. If `'verified_timer'`, calls `_internal_issue_prestige_credits` for `workout_settled` (capped 1/local day), checks Daily Discipline Bonus, and checks Weekly Regimen Objective using `COUNT(DISTINCT session_date)` of scheduled active-plan `verified_timer` sessions in `v_iso_week`. |
| **`rpc_acquire_product`** `(p_product_id, p_idempotency_key)` | **`authenticated` ONLY** (`REVOKE ALL FROM PUBLIC, anon, service_role; GRANT EXECUTE TO authenticated;`) | Derives `v_user_id := auth.uid()` (rejects `NULL` with `42501`). Validates non-empty `p_idempotency_key`. Locks `user_wallets` (`FOR UPDATE`) then `products` (`FOR UPDATE`). Checks `(v_user_id, p_idempotency_key)`: validates `entry_type = 'spend'`, `source_type = 'gallery_acquisition'`, `reference_id = p_product_id` (else raises `409 / idempotency_key_conflict`). Verifies availability, non-ownership, balance `>= price_pc`. For `rarity = 'limited_edition'`, executes `SET LOCAL aurel.in_acquire_rpc = 'true'`, verifies `stock_remaining > 0`, increments `editions_issued` by exact `+1`, updates `stock_remaining` & `is_available`, and records `edition_number := editions_issued`; for non-limited rarities, leaves `editions_issued = 0` and `edition_number = NULL`. Deducts `price_pc`, inserts `credit_ledger` (`spend`) and `user_collections`. |
| **`rpc_set_collection_showcase`** `(p_collection_id, p_is_showcased, p_showcase_order)` | **`authenticated` ONLY** (`REVOKE ALL FROM PUBLIC, anon, service_role; GRANT EXECUTE TO authenticated;`) | Derives `v_user_id := auth.uid()`. Locks `user_wallets` (`FOR UPDATE`) first to serialize concurrent showcase toggles. Verifies ownership, enforces max 6 showcased items and unique `showcase_order` 1–6. |
| **`rpc_erase_account_data`** `(p_user_id)` | **`service_role` ONLY** (`REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`) | Invoked only by the identity-verified Account Erasure Server Action after purging private Storage. Sets `SET LOCAL aurel.allow_account_erasure = 'true'`, deletes `user_collections`, `credit_ledger`, `workout_sessions`, `user_wallets`, and `profiles` cleanly without touching `products.editions_issued` or `products.stock_remaining`. |

### 8.4 Row Level Security (RLS), Storage & Indexes
- **`product_categories` & `products`:** `SELECT` for `authenticated`; writes restricted to `service_role` / admin Server Actions (counter columns guarded by `trg_protect_limited_edition_counter`).
- **`user_wallets`, `credit_ledger`, `user_collections`:** `SELECT` where `auth.uid() = user_id`; zero direct client `INSERT/UPDATE/DELETE` policies.
- **`workout_sessions`:** `SELECT/INSERT` where `auth.uid() = user_id`; `UPDATE` where `auth.uid() = user_id AND settled_at IS NULL` (protected by `trg_guard_workout_session_fields`).
- **Storage Buckets:** `meal-photos` (private, owner RLS), `body-vault` (private, owner RLS), `gallery-media` (public `SELECT`, admin/service-role write only).
- **Indexes:** `credit_ledger(user_id, created_at DESC)`, `user_collections(user_id, acquired_at DESC)`, `idx_unique_user_showcase_order`, `products(category_id, is_available, rarity)`, `workout_sessions(user_id, session_date DESC)`.

---

## 9. IMPLEMENTATION ROADMAP & DEPENDENCIES (4 PHASES)

- **PHASE 1 — AUREL BRAND TRANSFORMATION:** Install `shadcn/ui` (Tailwind v3 + Radix UI), `zustand`, `zod`, `react-hook-form`, `@hookform/resolvers`. Rebrand to AUREL, apply Quiet Luxury tokens & Serif/Sans fonts, build Responsive Shell (Desktop Sidebar + Mobile Bottom Dock, 4 main destinations + Avatar → The Dossier), retire `PetCompanionCard.tsx`, update Onboarding with Account Timezone.
- **PHASE 2 — THE BLACK CARD FOUNDATION:** Install `@supabase/supabase-js`, `@supabase/ssr`, `@tanstack/react-query`, `@google/genai`. Apply migrations for `profiles.timezone` + guard trigger, `user_wallets`, `credit_ledger` + immutability trigger, `workout_sessions` + field-guard trigger, `_internal_issue_prestige_credits`, `rpc_issue_prestige_credits`, `rpc_start_workout_session`, `rpc_settle_workout_session`, and `rpc_erase_account_data`. Build The Black Card hero, Daily Obligations, Discipline Streak, sustainable Dining Ledger adherence, Account Erasure flow in *The Dossier*, and Transaction Ledger.
- **PHASE 3 — THE GALLERY (UNIFIED DISCOVER + MY COLLECTION + ADMIN CATALOG):** Apply migrations for `product_categories`, `products` (`chk_finite_stock_limited_only` + `trg_protect_limited_edition_counter`), `user_collections` (`edition_number` + `idx_unique_user_showcase_order`), `gallery-media` bucket, `rpc_acquire_product`, and `rpc_set_collection_showcase`. Seed 7 categories + 21–35 licensed products. Build `/admin/gallery` CRUD, unified Discover + My Collection UI, accessible `Acquire Piece` button + optional `Swipe to Acquire`, Limited Edition numbering, and 6-piece Showcase Shelf.
- **PHASE 4 — INTEGRATION, OBSERVABILITY & AUTOMATED SECURITY QA:** Install `@sentry/nextjs`, `posthog-js`, `vitest`. Wire Sentry & PostHog, execute full automated DB security & concurrency test suite (Section 10), and complete Desktop/Mobile + keyboard accessibility QA.

---

## 10. ACCEPTANCE CRITERIA & AUTOMATED SECURITY TEST SUITE

Implementation is complete only when all 24 criteria pass verification:

- [ ] **AC-01 (Brand Consistency):** Zero user-facing occurrences of `FORMA`, Pet/Pokémon terminology, or emerald-green styling; `AUREL` branding and canonical terminology applied consistently.
- [ ] **AC-02 (Server-Timed Workout Verification):** `rpc_start_workout_session` stamps `started_at` and `session_date` server-side; `rpc_settle_workout_session` computes `duration_minutes` strictly from server timestamps; `verified_timer` is assigned only when elapsed time is `10–240 mins` and completion criteria are met; `self_reported` sessions save to history without earning Prestige Credits or advancing streaks.
- [ ] **AC-03 (Multi-Session Logging, Single Daily Reward):** Members can log multiple `workout_sessions` on one day; workout Prestige Credits issue at most once per DB-computed local day.
- [ ] **AC-04 (Weekly Regimen Distinct Days):** Multiple `verified_timer` sessions on the same `session_date` count as 1 day; unscheduled sessions (`workout_day_id IS NULL`) do not satisfy the Weekly Regimen Objective; reward triggers only when `COUNT(DISTINCT session_date)` of scheduled active-plan `verified_timer` sessions ≥ `active_plan.days_per_week`.
- [ ] **AC-05 (Workout Field Immutability):** Direct client attempts to set/alter `session_date`, `started_at`, `settled_at`, `duration_minutes`, `is_timer_session`, `verification_status`, `workout_day_id`, or `reward_ledger_id` are rejected by DB trigger.
- [ ] **AC-06 (DB-Enforced Timezone Integrity):** Invalid IANA timezones, direct edits to `timezone_updated_at`, and changes within 7 days are rejected by DB trigger; backward timezone shifts cannot duplicate daily, streak, weekly, or monthly rewards.
- [ ] **AC-07 (Server-Computed Reward Periods):** Credit issuance accepts zero date parameters and derives local date, ISO week, and calendar month strictly from `NOW() AT TIME ZONE profiles.timezone`.
- [ ] **AC-08 (Safe Nutrition Reward):** Dining Ledger rewards ≥ 2 distinct substantive meal logs + daily check-in without universal calorie minimums or penalties for intake above estimates; empty/zero-calorie placeholder logs are rejected.
- [ ] **AC-09 (Exact Economy Math):** Weekly/28-day/30-day earning calculations match the labeled exact table (`1,870 PC/wk`, `7,630 PC/28d`, `7,870–7,990 PC/30d` at 100% 4-day adherence).
- [ ] **AC-10 (Idempotency Security):** Replaying the same `idempotency_key` for the same user & product/source returns the original result; reusing a key for a different product/source raises `idempotency_key_conflict`; cross-user key collisions are prevented by `UNIQUE (user_id, idempotency_key)`.
- [ ] **AC-11 (Strict RPC Permission Separation):** User-facing RPCs (`rpc_start_workout_session`, `rpc_settle_workout_session`, `rpc_acquire_product`, `rpc_set_collection_showcase`) are granted to `authenticated` ONLY and validate `auth.uid()`; privileged RPCs (`rpc_issue_prestige_credits`, `rpc_erase_account_data`) are granted to `service_role` ONLY; `_internal_issue_prestige_credits` is uncallable by any external role.
- [ ] **AC-12 (Ledger Immutability & Account Erasure):** Direct `UPDATE` or `DELETE` on `credit_ledger` (including from ordinary `service_role` Server Actions) is blocked by `trg_protect_credit_ledger_immutability`; identity-verified account erasure purges private Storage, runs `rpc_erase_account_data`, deletes `auth.users`, and preserves `products.editions_issued` / `stock_remaining`.
- [ ] **AC-13 (Black Card Reflection):** Earned and spent Prestige Credits immediately update **The Black Card** balance and membership tier across the app.
- [ ] **AC-14 (Unified Gallery Navigation):** **The Gallery** is Destination 4 in primary navigation and switches cleanly between **Discover** and **My Collection** with no 5th main tab.
- [ ] **AC-15 (Seven Categories & Licensed Catalog):** All 7 categories are seeded with commercially cleared / AUREL-owned studio imagery.
- [ ] **AC-16 (Admin Catalog Management):** `/admin/gallery` is strictly gated to `app_metadata.role = 'admin'` and supports product CRUD, `gallery-media` uploads, pricing, rarity, availability, and stock controls.
- [ ] **AC-17 (Accessible Acquisition UX):** Users can acquire products via an accessible keyboard/screen-reader `Acquire Piece` button on all devices alongside optional `Swipe to Acquire` on touch devices.
- [ ] **AC-18 (Insufficient Balance & Ownership Rules):** Insufficient balance prevents acquisition; max 1 permanent active-account copy per product per user (no duplicates, no resale/trading in v2.2.3).
- [ ] **AC-19 (Limited Edition Counter & Unlimited Isolation):** Unlimited rarities keep `editions_issued = 0` and `edition_number = NULL`; Limited Editions increment `editions_issued` by exact `+1` strictly inside `rpc_acquire_product`; direct admin/client counter edits and post-first-acquisition `stock_total`/`rarity` changes are blocked; concurrent final-unit purchases succeed once and flip `is_available = FALSE` (`Edition Complete`).
- [ ] **AC-20 (Race-Safe Showcase):** `rpc_set_collection_showcase` serializes via `user_wallets FOR UPDATE`; concurrent toggles cannot exceed 6 showcased pieces, and `idx_unique_user_showcase_order` enforces unique slots 1–6.
- [ ] **AC-21 (Transaction Ledger Accuracy):** Every credit earn and gallery acquisition appears accurately in the **Transaction Ledger** with timestamp, amount, and post-transaction balance.
- [ ] **AC-22 (Automated DB Security Test Suite):** Vitest tests pass covering all modified behaviors: timer vs. self-reported qualification, weekly distinct-day counting & unscheduled exclusion, RPC permission boundaries, ledger immutability vs. erasure, Limited Edition exact `+1` counter & admin-bypass blocking, idempotency conflicts, timezone cooldown, and showcase concurrency.
- [ ] **AC-23 (Responsive Desktop/Mobile & Observability):** All 4 destinations, The Dossier, and Gallery flows work on Mobile (`< 768px`) and Desktop (`≥ 1024px`) with Sentry & PostHog active and secrets isolated server-side.
- [ ] **AC-24 (Scope Discipline):** **The Maison** exists solely in Section 11 as a future concept; zero FastAPI, Redis, wearables, or microservices introduced.

---

## 11. FUTURE CONCEPTS (OUT OF SCOPE FOR v2.2.3)

### The Maison *(Future Concept Only — Do Not Implement in v2.2.3)*
A long-term virtual residence evolving alongside sustained discipline and lifetime Prestige Credits (`The Suite` → `The Residence` → `The Penthouse` → `The Estate` → `The Grand Maison`), eventually allowing members to display pieces acquired from **The Gallery** inside bespoke architectural interiors.

> **Constraint:** Zero database tables, API endpoints, navigation links, or UI components for The Maison during v2.2.3 implementation.
