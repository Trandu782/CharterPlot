# CFA Interactive Visualizers — Architecture & Design Blueprint

> [!NOTE]
> **Status:** Draft for approval (Phase 2). No application code or workspace files have been created. All formulas, volume titles, and learning module mappings are verified against the local **2027 CFA® Program Curriculum Level I** volumes (`Curriculum 2027 LV1`) with structural headroom for **Level II** (`Curriculum 2027 LV2`) and **Level III**.

---

## 0. Executive Synthesis & Architectural Reality Checks

### Locked Decisions from Discovery
| Area | Decision |
|---|---|
| **Product Mode** | **Curated Interactive Library (1A)** — high pedagogical rigor, curriculum-mapped. |
| **Audience & Scope** | **Public free resource / portfolio showcase (2B)** starting with **Level I (2027)**, engineered with clean ports for future **Accounts, Monetization, and Levels II–III**. |
| **Learning Mechanics** | Live-linked LaTeX formulas (`3a`), exam-style presets (`3b`), guided intuition callouts (`3c`), PNG/SVG export & shareable URLs/embeds (`3e`). |
| **Frontend Stack** | **Next.js (App Router) + React + TypeScript (4A)**; **Hybrid Visx/D3 2D + lazy-loaded 2D Heatmap / WebGL 3D (5C)**; **KaTeX** for 60fps math. |
| **Computation** | **100% Client-Side TypeScript Math + Web Workers (6A)** — zero server compute latency or cost. |
| **Infrastructure** | **Vercel Free Hobby Tier + Supabase Free Tier (Postgres + Auth + RLS) + Cloudflare R2 Free Tier (Object Storage / Zero-Egress CDN)**. |
| **Design System** | **Editorial Academic (9A)** built strictly under **Unslop** craft discipline (quiet chrome, warm paper neutrals, single vivid chart moment, zero AI-UI tropes). |
| **Layout & Devices** | **Combined Split-Pane Studio + Interactive Scrollytelling (10)** — desktop-first, responsive for tablet/mobile, with explicit **dual-screen / foldable ("iPhone Duo")** optimization. |
| **MVP Pilots (Level I)** | 1. **Fixed Income** (Vol. 6, LM 6/11/12) · 2. **Portfolio Construction** (Vol. 9, LM 1) · 3. **Equities** (Vol. 5, LM 6) — with **Economics** (Vol. 2, LM 1) queued as #4. |

### Four Principal-Level Reality Checks
1. **Why Supabase + Cloudflare R2 Is the Optimal Free-Tier Split:**
   - **Supabase (Free Tier: 500 MB Postgres + Auth + RLS)** handles all **relational state, identity, share metadata, bookmarks, study progress, and future entitlements**—without burning Supabase's tight 1 GB storage / 5 GB egress cap on image exports.
   - **Cloudflare R2 (Free Tier: 10 GB storage, 1M Class A writes, 10M Class B reads/month, \$0 egress)** handles **all binary assets**: 2× Retina PNG/SVG chart exports, 1200×630 OG social cards, and versioned curriculum asset manifests.
   - **Guest-First UX + Progressive Auth:** Level I remains **100% open without a login wall** (URL-encoded state + local fallback + public `/share/[hash]` links), while optional Supabase Auth unlocks cloud-saved scenarios, cross-device study progress, and seamless v2 monetization/L2–L3 gating.
   - *Free-tier operational note:* Supabase Free Tier pauses projects after 7 days of database inactivity; plan for either lightweight health/traffic activity or upgrading Supabase when public launch traffic ramps up.
2. **CFA Institute IP & Copyright Boundaries:**
   - The 2027 PDFs in `Curriculum 2027 LV1` and `LV2` are marked `© CFA Institute. For candidate use only. Not for distribution.`
   - Because this app is a **public web resource**, we use those PDFs strictly to verify **exact 2027 notation** (e.g., `AnnModDur`, `PVFull`, `IV_t`, `g_s`/`g_l`, and 2027 volume names like *Portfolio Construction* and *Equities*), edge cases (like negative yields), and LOS structure. **All prose, numerical presets, intuition callouts, and visual exhibits will be 100% original**, accompanied by the standard CFA Institute trademark disclaimer in the footer.
3. **Why Equities (Vol. 5, LM 6) Beats Economics (Vol. 2, LM 1) for MVP Pilot #3:**
   - Choosing **Equities LM 6 (Constant & Two-Stage DCF Valuation + $r_e$–$g_l$ Sensitivity)** immediately validates your **5C Hybrid Charting** choice (2D PV cash-flow bar breakdown + interactive 2D sensitivity heatmap + lazy-loaded optional 3D WebGL surface showing the hyperbolic $g_l \to r_e$ blow-up).
   - That gives the MVP three genuinely distinct chart paradigms: **(a)** continuous calculus + tangent shading (FI), **(b)** parametric frontier + ray tangency + utility contours (Portfolio Construction), and **(c)** discrete cash-flow bars + 2D/3D sensitivity surface (Equities). **Economics LM 1 (Firm Cost Curves, Breakeven & Shutdown)** becomes Visualizer #4 immediately after MVP.
4. **Optimizing for "iPhone Duo" & Dual-Screen / Foldable Viewports:**
   - Rather than hardcoding fragile device user-agents, we combine **CSS Container Queries (`@container`)**, the **CSS Viewport Segments API (`@media (horizontal-viewport-segments: 2)`)** with hinge-safe gutters (`env(viewport-segment-left 1 0)`), and a **sticky pinned chart + collapsible bottom-sheet** layout for narrow single-screen phones. Whether used on a dual-screen foldable phone, iPad Split View, or a standard iPhone, the user never loses sight of the chart while dragging sliders.

---

## 1. Product & User Flow Map

### Route Architecture (Next.js App Router)

| Route | Rendering | Purpose & SEO |
|---|---|---|
| `/` | SSG / ISR | Editorial landing page with live interactive mini-preview (Bond Convexity) + Level I–III roadmap strip. |
| `/cfa/[level]` | SSG | Level hub (`/cfa/level-1` live in v1; `/cfa/level-2` & `/cfa/level-3` show clean 2027 syllabus roadmap + waitlist hook). |
| `/cfa/[level]/[topic]` | SSG | Topic index (e.g., `/cfa/level-1/fixed-income`) mapped to 2027 CFA volumes & Learning Modules. |
| `/cfa/[level]/[topic]/[slug]` | SSG + Client Studio | **Primary Visualizer Page** — combined Split-Pane Studio + Guided Scrollytelling rail, with URL-hydrated parameters (`?p=...`). |
| `/share/[hash]` | Dynamic SSR | Canonical share permalink resolving metadata from **Supabase (`shared_snapshots`)** + R2 OG image URL, hydrating exact visualizer state. |
| `/embed/[slug]` | Client-light | Chromeless iframe embed view (`?p=...&theme=light`) for Notion, Anki, or study blogs (`3e`). |
| `/auth/callback` | Route Handler | Supabase Auth OAuth / Magic Link PKCE code exchange (`@supabase/ssr`). |
| `/api/export` | Route Handler | Deduplicates against Supabase `shared_snapshots`, validates & uploads PNG/SVG/OG card to **Cloudflare R2**, and persists metadata row. |
| `/library` | Dynamic SSR | Optional signed-in candidate workspace: saved custom scenarios, bookmarked modules, and Level I progress tracker. |
| *Reserved v2 Routes* | — | `/pricing` (Pro tiers / Stripe Checkout), `/api/webhooks/stripe`. Feature-flagged until monetization launches. |

### Core User Journey

```mermaid
flowchart LR
    Landing["Landing / SEO Topic Entry"] --> Hub["Level 1 Topic Index (2027 Taxonomy)"]
    Hub --> Studio["Visualizer Page (Studio + Scrollytelling)"]
    Studio --> Interact["Drag Sliders / Click Presets"]
    Interact --> Latex["Live-Linked LaTeX Highlight & Value Swap"]
    Studio --> Story["Scroll Guided Intuition Steps"]
    Story --> SyncChart["Auto-Sync Parameters & Overlays on Chart"]
    Studio --> Export["Export PNG / SVG or Copy Share Link"]
    Export --> API["Next.js API (/api/export)"]
    API --> SB["Supabase Postgres (Share Index, Bookmarks, Progress)"]
    API --> R2["Cloudflare R2 CDN (Zero-Egress PNG/SVG & OG Card)"]
    Studio -. "Optional Auth / v2 Pro" .-> Account["Supabase Auth + Entitlements"]
```

### How Split-Pane Studio + Scrollytelling Combine (Without Mode Clutter)
Instead of splitting the page into two disconnected tabs ("Explore" vs. "Read"), every visualizer page uses a **two-band editorial study layout**:
- **Above the Fold — The Study Studio (Desktop 65% / 35% split):**
  - **Left/Primary Stage (65%):** Quiet header breadcrumb (`Level I · Fixed Income · LM 12`), compact **KPI readout strip** (3–4 tabular figures, numbers only—no sparklines), and the **dominant interactive chart canvas** with subtle view toggles (e.g., `2D Curve` / `Heatmap` / `3D Surface` where applicable) and an `Export / Share` popover.
  - **Right/Inspector Rail (35%):**
    1. **Live-Linked Formula Card** (KaTeX) with a `Symbols | Live values` segmented toggle.
    2. **Exam-Style Presets** (3–4 quiet buttons, e.g., *Par 5Y*, *Zero-Coupon 20Y*, *Negative Yield Bund*).
    3. **Parameter Controls** (grouped sliders + direct numeric stepper inputs + reset button).
- **Below the Fold — Guided Intuition Scrollytelling:**
  - As the candidate scrolls down through 4–6 concise **Intuition Steps** (e.g., *"1. Why the tangent line always sits below an option-free bond's price curve"*), the **Studio Chart pins smoothly into a sticky half-pane** on desktop while the active narrative card updates overlays/highlights—or lets the user click `"Load this scenario"` (preventing jarring hijacks if they already customized sliders!).
  - A quiet `"Pin studio"` toggle lets power users lock the full-screen Split-Pane Studio without scrolling.

---

## 2. Frontend Architecture

### Technology Stack

| Layer | Choice | Rationale |
|---|---|---|
| **Framework** | **Next.js 15 (App Router)** + React 19 + TypeScript (`strict: true`) | Static SEO pages per CFA concept, dynamic OG metadata for shared charts, tiny edge/node route handler for R2 uploads. |
| **Styling** | **Tailwind CSS v4** + CSS Custom Properties (`tokens.css`) | Zero-runtime tokens, native `@container` queries, and `@media (horizontal-viewport-segments: 2)` rules. |
| **2D Visualization** | **Custom React + `@visx/scale`, `@visx/shape`, `@visx/axis`, `@visx/responsive` + `d3-array`/`d3-contour`** | Pixel-exact control over mathematical tangents, shaded convexity gaps, indifference curve contours, SVG export fidelity, and 60fps pointer drags. |
| **3D / Heavy Surfaces (5C)** | **Lazy-loaded 2D Contour Heatmap (Canvas/Visx) + optional dynamic-import Three.js / WebGL surface** | Zero impact on initial JS bundle (`next/dynamic({ ssr: false })`); 2D heatmap is default for exam legibility, 3D surface is opt-in for spatial intuition. |
| **Math Rendering** | **KaTeX** (`katex` + custom `<LinkedFormula />`) | Synchronous DOM rendering, zero layout shift during 60fps slider drags. |
| **State & URL Sync** | **Zustand** (per-visualizer ephemeral UI state: hover var, active step, live/symbolic toggle) + **URL Search Params Codec** (`?p=...` debounced via `history.replaceState`) | Instant shareability with zero server round-trips; back-button friendly. |
| **Heavy Compute** | **Pure TypeScript Math Engine (`src/math/`) + Web Workers** | Synchronous for <1ms closed-form math (bonds, 2-asset frontier, DCF); offloaded to Web Worker for dense contour/3D surface grids or future Monte Carlo / $N$-asset optimization. |
| **Icons** | **Lucide React** (`16px`/`18px`, `strokeWidth={1.5}`) | Strictly one icon set, muted/secondary text color only, zero emojis. |
| **Testing** | **Vitest** (math unit tests verified against 2027 CFA worked examples) + **Playwright** (visual & responsive regression). | Guarantees academic accuracy and prevents layout regressions across desktop/mobile/foldable. |

### Live-Linked LaTeX Architecture (`3a`)
To highlight the exact symbol in an equation when hovering or dragging a slider—without risking XSS or re-parsing slow DOM trees:
1. Every curated `FormulaSpec` uses KaTeX with `trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass'` (strictly locked down—never accepts arbitrary user strings).
2. Variables are wrapped in `\htmlData{var=ytm}{\text{YTM}}` (or `\htmlData{var=rho}{\rho_{1,2}}`).
3. A lightweight Zustand store holds `activeVarId: string | null` (set on slider `onPointerEnter`, `onFocus`, or `onPointerDown`, and bidirectionally when hovering a variable span inside the formula!).
4. Pure CSS attribute selectors (`[data-active-var="ytm"] [data-var="ytm"]`) apply an instant crisp underline + subtle tinted highlight pill—**zero React re-renders of KaTeX during hover**.
5. Switching the formula pill from `Symbolic` to `Values` swaps to a fast memoized substituted KaTeX string with `tabular-nums` formatted to match the exact KPI precision.

### Numerical Precision & Financial Math Guardrails
- **Exact 2027 CFA Conventions:**
  - Bond pricing supports both **integer periods and fractional settlement periods** (and **negative yields**, as explicitly tested in 2027 Vol. 6 LM 12!).
  - Exact analytical Macaulay Duration, Modified Duration (`AnnModDur`), and Annualized Convexity (`AnnConvexity`), plus finite-difference `ApproxModDur` and `ApproxCon` ($\Delta y = 5\text{ bps}$ default, configurable) so students can compare closed-form vs. approximation.
  - Portfolio Construction enforces $\rho_{12} \in [-1, +1]$ cleanly, guarding against floating-point `-1e-16` inside `Math.sqrt(...)` via `Math.sqrt(Math.max(0, variance))` so $\rho = -1$ cleanly reaches $\sigma_p = 0$.
  - Equities DCF enforces domain constraints reactively (`g_l <= r_e - 0.0025`, i.e., 25 bps floor spread) with an explicit academic callout explaining *why* $g_l \ge r_e$ breaks the infinite geometric series rather than silently crashing or plotting `Infinity`.
- **Golden Test Suite:** Every formula module in `src/math/` ships with Vitest golden assertions cross-checked to **4–6 decimal places** against worked calculations from the 2027 curriculum (using synthetic test inputs + edge-case invariants like zero-coupon duration $= T$, $\rho = +1 \implies \sigma_p = w_1\sigma_1 + w_2\sigma_2$, and `IV_t` sensitivity monotonicity).

### Project Folder Structure

```text
src/
├── app/
│   ├── layout.tsx                        # Fonts (Newsreader, Instrument Sans, IBM Plex Mono) + ThemeProvider
│   ├── page.tsx                          # Editorial landing + interactive Bond Convexity preview
│   ├── cfa/
│   │   └── [level]/
│   │       ├── page.tsx                  # Level hub (L1 active; L2/L3 roadmap)
│   │       └── [topic]/
│   │           ├── page.tsx              # Topic syllabus index
│   │           └── [slug]/page.tsx       # Main Studio + Scrollytelling visualizer page
│   ├── embed/[slug]/page.tsx             # Chromeless embed view
│   ├── share/[hash]/page.tsx             # Supabase lookup + R2 OG preview + hydrated visualizer
│   ├── library/page.tsx                  # Signed-in saved scenarios & Level I progress
│   ├── auth/callback/route.ts            # Supabase SSR PKCE auth callback
│   └── api/
│       ├── export/route.ts               # Validated PNG/SVG/OG upload to R2 + Supabase index
│       └── scenarios/route.ts            # Authenticated scenario CRUD (or direct RLS client)
├── curriculum/
│   ├── taxonomy-2027.ts                  # L1/L2/L3 volume & Learning Module registry
│   └── registry.ts                       # Maps slug -> VisualizerDefinition
├── math/                                 # Pure TS, zero React/DOM, 100% Vitest-covered
│   ├── fixed-income/
│   │   ├── bond-pricing.ts               # PVFull, MacDur, AnnModDur, AnnConvexity, Approx*
│   │   └── bond-pricing.test.ts
│   ├── portfolio/
│   │   ├── two-asset-frontier.ts         # Frontier, MVP, Tangency, CAL, Utility U(E,σ)
│   │   └── two-asset-frontier.test.ts
│   ├── equities/
│   │   ├── dcf-growth.ts                 # Constant & Two-Stage DCF, TV share, g_implied, r-g grid
│   │   └── dcf-growth.test.ts
│   └── workers/
│       └── surface-grid.worker.ts        # Off-main-thread 2D contour / 3D surface tessellation
├── engine/
│   ├── schema.ts                         # Declarative VisualizerDefinition TS contract
│   ├── url-codec.ts                      # Versioned param <-> query string serializer
│   ├── export-svg-png.ts                 # Deterministic client SVG -> high-DPI PNG serializer
│   └── store.ts                          # Zustand store (hover var, active step, formula mode)
├── components/
│   ├── studio/
│   │   ├── VisualizerWorkspace.tsx       # Adaptive Desktop / Tablet / Duo / Mobile shell
│   │   ├── LinkedFormula.tsx             # KaTeX renderer with bidirectional var highlight
│   │   ├── ParameterControls.tsx         # Accessible sliders + numeric steppers + presets
│   │   ├── KpiStrip.tsx                  # Quiet tabular-nums readout bar
│   │   ├── ScrollytellingRail.tsx        # Guided intuition steps + IntersectionObserver sync
│   │   └── ExportPopover.tsx             # Copy URL, download SVG/PNG, R2 share link, iframe code
│   └── charts/
│       ├── PlotFrame.tsx                 # Reusable Visx responsive SVG frame, axes, gridlines
│       ├── Heatmap2D.tsx                 # Canvas/Visx contour + tooltip sensitivity heatmap
│       └── Surface3DCanvas.tsx           # Lazy-loaded WebGL 3D surface (5C)
├── visualizers/                          # Declarative definitions + thin custom chart renderers
│   ├── fi-bond-convexity/
│   ├── pm-two-asset-cal/
│   └── eq-two-stage-dcf/
├── lib/
│   ├── supabase/
│   │   ├── client.ts                     # Browser Supabase client (@supabase/ssr, publishable key)
│   │   ├── server.ts                     # Server Component / Route Handler client (cookies)
│   │   └── middleware.ts                 # Session refresh helper (getUser/getClaims)
│   └── r2/
│       └── client.ts                     # Server-only S3-compatible Cloudflare R2 client
├── ports/                                # Clean boundaries separating engine from infra
│   ├── storage.port.ts                   # CloudflareR2StorageAdapter
│   ├── user-state.port.ts                # SupabaseUserStateAdapter (with guest localStorage fallback)
│   ├── auth.port.ts                      # SupabaseAuthAdapter
│   └── entitlement.port.ts               # SupabaseEntitlementAdapter (v1 free L1 -> v2 Stripe sync)
└── styles/
    ├── tokens.css                        # Unslop Editorial Academic light/dark CSS variables
    └── duo-segments.css                  # Foldable / dual-screen viewport-segment layout rules
```

---

## 3. Reusable CFA Visualizer Schema

Every CFA concept—across Level I today and Levels II–III tomorrow—implements a single declarative contract (`src/engine/schema.ts`). Adding a new topic means writing a pure math module + a typed definition object, automatically gaining live-linked LaTeX, URL sharing, presets, scrollytelling, PNG/SVG export, and future tier gating.

```ts
export type CFALevel = 'level-1' | 'level-2' | 'level-3';
export type AccessTier = 'free' | 'pro';
export type ChartViewMode = 'primary-2d' | 'heatmap-2d' | 'surface-3d';

export interface CurriculumRef {
  level: CFALevel;
  curriculumYear: 2027;
  volumeNumber: number;           // e.g., 6 for Fixed Income
  topicSlug: string;              // e.g., 'fixed-income'
  topicTitle: string;             // e.g., 'Fixed Income'
  learningModules: Array<{
    number: number;               // e.g., 12
    title: string;                // e.g., 'Yield-Based Bond Convexity and Portfolio Properties'
  }>;
  losKeywords: string[];          // e.g., ['calculate convexity', 'interpret convexity adjustment']
  accessTier: AccessTier;         // 'free' for L1 core; 'pro' hook for v2 L2/L3 deep dives
}

export type NumberFormatKind = 'percent' | 'bps' | 'currency' | 'decimal' | 'years' | 'ratio';

export interface ParameterSpec<TParams extends Record<string, number>> {
  id: keyof TParams & string;
  label: string;                  // Sentence case, e.g., 'Yield-to-maturity'
  symbolLatex: string;            // e.g., 'r' or '\\text{YTM}'
  varKey: string;                 // Matches \htmlData{var=...} in FormulaSpec
  unit?: string;                  // '%', 'yrs', 'bps'
  format: NumberFormatKind;
  precision: number;              // Strict consistent decimals across screen
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  /** Dynamic domain guardrail, e.g. g_l must remain at least 25 bps below r_e */
  dynamicBounds?: (current: TParams) => { min?: number; max?: number; reason?: string };
  group: string;                  // e.g., 'Bond terms' | 'Yield shock'
}

export interface FormulaSpec<TParams extends Record<string, number>, TComputed> {
  id: string;
  title: string;                  // Sentence case, e.g., 'Duration and convexity price estimate'
  /** Static curated KaTeX using \htmlData{var=<varKey>}{...} */
  symbolicLatex: string;
  /** Pure function returning substituted numeric KaTeX for 'Live values' mode */
  substitutedLatex: (params: TParams, computed: TComputed) => string;
  linkedVars: Array<{
    varKey: string;
    meaning: string;
    colorRole?: 'accent' | 'series-a' | 'series-b' | 'neutral';
  }>;
}

export interface KpiSpec<TComputed> {
  id: string;
  label: string;                  // e.g., 'Modified duration'
  format: NumberFormatKind;
  precision: number;
  getValue: (computed: TComputed) => number;
  /** Optional contextual comparison, e.g., '+14.9 bps vs duration alone' */
  getDeltaLabel?: (computed: TComputed) => { text: string; tone: 'positive' | 'negative' | 'neutral' } | null;
}

export interface PresetSpec<TParams extends Record<string, number>> {
  id: string;
  label: string;                  // Short label, e.g., 'Zero-coupon 20Y'
  tag: string;                    // Quiet mono meta, e.g., 'High convexity'
  params: Partial<TParams>;
  intuitionNote: string;          // One crisp sentence explaining what to observe
}

export interface StoryStepSpec<TParams extends Record<string, number>> {
  id: string;
  stepIndex: number;
  title: string;                  // Plain, specific heading (no trailing period)
  body: string;                   // 2–3 concise sentences of original CFA intuition
  params?: Partial<TParams>;      // Optional scenario loaded when step activates
  activeOverlays?: string[];      // e.g., ['tangent-line', 'convexity-gap']
  highlightVarKey?: string;       // Highlights the relevant variable in the formula
}

export interface DynamicAnnotation {
  id: string;
  x: number;
  y: number;
  label: string;
  detail?: string;
  tone: 'accent' | 'positive' | 'negative' | 'neutral';
}

export interface VisualizerDefinition<
  TParams extends Record<string, number>,
  TComputed
> {
  id: string;                     // Stable ID for R2 export hashing & URL codec
  slug: string;                   // URL slug
  schemaVersion: number;          // Incremented if param encoding changes
  title: string;                  // e.g., 'Bond price–yield convexity'
  subtitle: string;               // One concrete sentence explaining the intuition
  curriculum: CurriculumRef;
  supportedViews: ChartViewMode[];
  parameters: Array<ParameterSpec<TParams>>;
  formulas: Array<FormulaSpec<TParams, TComputed>>;
  kpis: Array<KpiSpec<TComputed>>;
  presets: Array<PresetSpec<TParams>>;
  storySteps: Array<StoryStepSpec<TParams>>;
  /** Pure deterministic computation (runs synchronously or in Worker) */
  compute: (params: TParams) => TComputed;
  /** Optional dynamic chart callouts derived from current math state */
  getAnnotations?: (params: TParams, computed: TComputed) => DynamicAnnotation[];
}
```

---

## 4. Backend Architecture: Supabase + Cloudflare R2 + Vercel

### Hybrid Split-Responsibility Architecture

```mermaid
flowchart TB
    Browser["Browser (Next.js Client Studio)"]
    URL["URL State (?p=base64url) + Guest localStorage"]
    Worker["Client Web Worker (Math & Grid)"]
    NextServer["Vercel Next.js Server / Route Handlers"]
    Supabase["Supabase (Postgres + Auth + RLS)"]
    R2["Cloudflare R2 (Zero-Egress Object Storage + CDN)"]

    Browser <--> URL
    Browser <--> Worker
    Browser <-- "Auth, Bookmarks, Progress (RLS via @supabase/ssr)" --> Supabase
    Browser -- "Client-rendered PNG/SVG + param hash (/api/export)" --> NextServer
    NextServer -- "1. Check/Insert shared_snapshots index" --> Supabase
    NextServer -- "2. Upload binary asset on cache miss" --> R2
    R2 -- "3. Immutable CDN URL (assets.domain.com)" --> Browser
```

#### Clear Boundary Between Supabase and Cloudflare R2
| Responsibility | Service | Why |
|---|---|---|
| **Auth & Sessions** | **Supabase Auth (`@supabase/ssr`)** | Built-in Email Magic Link & Google OAuth, PKCE cookie flow, zero custom auth boilerplate. Optional in v1—no login wall for exploring Level I. |
| **Structured Data & Entitlements** | **Supabase Postgres (500 MB free)** | Relational tables with strict Row-Level Security (`profiles`, `entitlements`, `shared_snapshots`, `saved_scenarios`, `study_progress`, `waitlist_leads`). |
| **Binary Chart Exports & OG Cards** | **Cloudflare R2 (10 GB free, \$0 egress)** | Offloads high-bandwidth PNG/SVG/OG image reads from Supabase Storage (which caps free egress at 5 GB) onto Cloudflare's zero-egress CDN. |
| **Interactive Compute & Direct Downloads** | **Browser + Web Workers** | 60fps math and direct `Download PNG/SVG` happen 100% client-side—consuming zero Vercel function invocations, zero Postgres queries, and zero R2 writes. |

#### Share & Export Flow (`/api/export` → Supabase + R2)
Why client-side rendering beats headless Puppeteer on Vercel Hobby: Vercel Free Hobby has tight function timeouts and bundle limits. Our charts are crisp SVG/Canvas, so `src/engine/export-svg-png.ts` renders a 2× Retina PNG (1200×630 OG card) in <80ms in the browser:
1. Client computes a deterministic 12-char URL-safe SHA-256 `share_hash` from `{ visualizerId, schemaVersion, canonicalParams }`.
2. `POST /api/export` queries `shared_snapshots` in Supabase by `share_hash`. **If a row already exists**, it returns the existing `/share/{hash}` link + R2 CDN URL immediately (zero R2 write, instant deduplication).
3. On cache miss, the Route Handler validates MIME (`image/png` or `image/svg+xml`, max 1.5 MB), checks origin + rate limit, uploads to Cloudflare R2 via `@aws-sdk/client-s3` (`exports/{visualizerId}/{hash}.png`, `Cache-Control: public, max-age=31536000, immutable`), and inserts the index row into `shared_snapshots`.
4. `/share/[hash]` performs a single fast Postgres primary-key/unique lookup in `shared_snapshots`, emits rich OpenGraph `<meta>` tags pointing to the R2 CDN PNG, and hydrates the interactive visualizer with the exact `params_json`.

#### Cloudflare R2 Bucket Key Layout
- `exports/{visualizerId}/{hash}.png` — Cached 1200×630 OG & shareable snapshot
- `exports/{visualizerId}/{hash}.svg` — Optional vector export snapshot
- `manifests/2027/catalog.json` — Optional static curriculum asset index

---

### Supabase Postgres Schema & Security Model (Production-Hardened)

Designed following **Supabase & Postgres best practices**:
- **RLS enabled on every `public` table** with explicit `TO authenticated` / `TO anon` clauses (never deprecated `auth.role()`).
- **`(select auth.uid())` wrapped in subqueries** inside RLS policies (Postgres initPlan caching — evaluated once per query instead of per row).
- **`UPDATE` policies include BOTH `USING` and `WITH CHECK`** (plus a paired `SELECT` policy) to prevent BOLA / `user_id` reassignment.
- **No authorization via `user_metadata`** — `entitlements` is read-only for authenticated users and written strictly by server-side service-role webhooks in v2.
- **Publishable key only in client (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)**; `SUPABASE_SECRET_KEY` and R2 credentials stay strictly server-side; server routes validate sessions with `supabase.auth.getUser()` / `getClaims()` (never trusting `getSession()` alone).
- **Explicit indexes on every foreign key & lookup column**; `SECURITY INVOKER` on any views; `TIMESTAMPTZ` everywhere.

```sql
-- 1. User profiles (1:1 with auth.users, auto-provisioned via trigger or upsert on first sign-in)
CREATE TABLE public.profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name    TEXT,
  target_level    TEXT NOT NULL DEFAULT 'level-1'
                    CHECK (target_level IN ('level-1', 'level-2', 'level-3')),
  exam_window     TEXT,                              -- e.g. '2027-05'
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Entitlements (server-managed; ready for v2 Stripe monetization & L2/L3 Pro gating)
CREATE TABLE public.entitlements (
  user_id                 UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan                    TEXT NOT NULL DEFAULT 'free'
                            CHECK (plan IN ('free', 'candidate_pro', 'charter_all_levels')),
  status                  TEXT NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'trialing', 'past_due', 'canceled')),
  stripe_customer_id      TEXT UNIQUE,
  stripe_subscription_id  TEXT UNIQUE,
  current_period_end      TIMESTAMPTZ,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Public content-addressed share index (links /share/[hash] -> Cloudflare R2 binary asset)
CREATE TABLE public.shared_snapshots (
  share_hash      TEXT PRIMARY KEY,                  -- 12-char URL-safe SHA-256 prefix
  visualizer_id   TEXT NOT NULL,
  schema_version  SMALLINT NOT NULL DEFAULT 1,
  params_json     JSONB NOT NULL,
  r2_png_key      TEXT NOT NULL,                     -- e.g. 'exports/fi-bond-convexity/a1b2c3d4e5f6.png'
  r2_svg_key      TEXT,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_shared_snapshots_visualizer ON public.shared_snapshots (visualizer_id);
CREATE INDEX idx_shared_snapshots_created_by ON public.shared_snapshots (created_by) WHERE created_by IS NOT NULL;

-- 4. User-saved custom scenarios & bookmarks
CREATE TABLE public.saved_scenarios (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visualizer_id   TEXT NOT NULL,
  schema_version  SMALLINT NOT NULL DEFAULT 1,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  notes           TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  params_json     JSONB NOT NULL,
  share_hash      TEXT REFERENCES public.shared_snapshots(share_hash) ON DELETE SET NULL,
  is_public       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_saved_scenarios_user_viz ON public.saved_scenarios (user_id, visualizer_id, created_at DESC);

-- 5. Per-module CFA study progress tracking
CREATE TABLE public.study_progress (
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_key      TEXT NOT NULL,                     -- e.g. '2027:L1:V6:LM12'
  status          TEXT NOT NULL DEFAULT 'explored'
                    CHECK (status IN ('explored', 'confident')),
  last_visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, module_key)
);

-- 6. Level II / Level III & Pro waitlist capture (public insert-only)
CREATE TABLE public.waitlist_leads (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  interested_in   TEXT NOT NULL CHECK (interested_in IN ('level-2', 'level-3', 'pro')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entitlements     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_scenarios  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_progress   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist_leads   ENABLE ROW LEVEL SECURITY;

-- profiles: owner read/insert/update
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- entitlements: owner read-only (writes strictly via server service-role webhook)
CREATE POLICY "entitlements_select_own" ON public.entitlements FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- shared_snapshots: public read for /share/[hash]; writes strictly via /api/export (server-validated R2 + DB write)
CREATE POLICY "shared_snapshots_public_read" ON public.shared_snapshots FOR SELECT TO anon, authenticated
  USING (TRUE);

-- saved_scenarios: owner full CRUD + public read when is_public = true
CREATE POLICY "saved_scenarios_select" ON public.saved_scenarios FOR SELECT TO anon, authenticated
  USING (is_public = TRUE OR (SELECT auth.uid()) = user_id);
CREATE POLICY "saved_scenarios_insert_own" ON public.saved_scenarios FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "saved_scenarios_update_own" ON public.saved_scenarios FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "saved_scenarios_delete_own" ON public.saved_scenarios FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- study_progress: owner full CRUD
CREATE POLICY "study_progress_select_own" ON public.study_progress FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "study_progress_insert_own" ON public.study_progress FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "study_progress_update_own" ON public.study_progress FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "study_progress_delete_own" ON public.study_progress FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- waitlist_leads: anon/authenticated insert-only (no public SELECT to protect emails)
CREATE POLICY "waitlist_insert_only" ON public.waitlist_leads FOR INSERT TO anon, authenticated
  WITH CHECK (TRUE);
```

### Clean Port Interfaces (`src/ports/`)
All UI components talk to typed ports (`AuthPort`, `UserStatePort`, `EntitlementPort`, `StoragePort`) rather than raw SDK calls directly:
- **Guest Mode (no login wall):** `UserStatePort` transparently falls back to `localStorage` for recents/bookmarks, and prompts to sync to Supabase only if the candidate chooses to sign in.
- **Signed-In Mode:** `UserStatePort` reads/writes directly to Supabase Postgres under RLS (`saved_scenarios`, `study_progress`).
- **v2 Monetization:** `EntitlementPort` already reads `public.entitlements` (defaulting to `'free'` for all Level I modules), so activating Stripe subscriptions in Milestone 4 requires adding only the Stripe Checkout route + webhook handler—zero visualizer rewrites.

---

## 5. Design System Spec (Editorial Academic + Unslop Discipline)

Built directly on the **Unslop** nine-pass craft discipline (credit: *unslop by @heydamir, CC BY 4.0*)—meaning **quiet chrome, warm paper neutrals, zero AI-UI slop**, and putting all visual richness into the mathematical plot itself.

### Five-Line Product Direction
- **Product:** Interactive financial math visualizers that turn abstract 2027 CFA curriculum formulas into direct visual intuition for candidates.
- **Character:** Calm, exact, scholarly.
- **World:** Financial broadsheet and university lecture notebook—warm cotton paper, fountain ink, ruled graph paper, and a single crisp drafting accent.
- **Moments:** The mathematical plot canvas itself (smooth precision curves, shaded convexity/diversification geometry, and contour heatmaps) and the live-linked KaTeX equation where hovering a slider lights up its exact symbol.
- **Signature Detail:** **Color-coded variable underlines** linking each parameter control directly to its matching symbol inside the KaTeX formula (a quiet 2px solid rule in the series ink—never a glowing pill or animated badge).

### Color Tokens

#### Light Mode (Default — Warm Paper Editorial)
| Token Role | Hex | Usage |
|---|---|---|
| `--bg-page` | `#f7f4ee` | Warm editorial paper page canvas |
| `--bg-surface` | `#fdfbf7` | Chart card, formula card, inspector panels |
| `--bg-raised` | `#efe9df` | Active nav row, numeric input fill, segmented control track |
| `--border-hairline` | `rgba(31, 27, 22, 0.09)` | Quiet 1px structural dividers & grid axes |
| `--text-primary` | `#1f1b16` | Headlines, primary labels, active figures |
| `--text-secondary` | `#5e554a` | Body prose, axis labels, formula annotations |
| `--text-muted` | `#7b7266` | Captions, LOS codes, unit suffixes, Lucide icons |
| `--accent-primary` | `#1d4e68` | Deep Prussian Ink (≥ 7.2:1 contrast on `#fdfbf7`) — primary curve, active slider fill, primary action |
| `--series-secondary` | `#b45309` | Editorial Ochre — tangent line, CAL, terminal value bar |
| `--semantic-positive` | `#16794c` | Muted emerald — convexity gain / diversification benefit |
| `--semantic-negative` | `#b91c1c` | Muted crimson — yield loss / invalid domain guard |

#### Dark Mode (Optional Toggle — Quiet Warm Graphite)
| Token Role | Hex | Usage |
|---|---|---|
| `--bg-sidebar` | `#12110f` | Deepest chrome rail |
| `--bg-page` | `#161513` | Main study canvas |
| `--bg-surface` | `#1c1a18` | Chart & formula cards (depth via surface step + hairline, no shadows) |
| `--bg-raised` | `#262421` | Inputs, active rows (`inset 0 1px 0 rgba(255,255,255,0.08)`) |
| `--border-hairline` | `rgba(239, 233, 222, 0.09)` | Quiet 1px hairlines |
| `--text-primary` | `#efe9de` | Primary text & figures |
| `--text-secondary` | `#aaa398` | Prose & secondary labels |
| `--text-muted` | `#8a847a` | Meta & icons |
| `--accent-primary` | `#5ba4c9` | Desaturated Prussian sky (≥ 6.5:1 on `#1c1a18`) |
| `--series-secondary` | `#e09132` | Warm amber secondary series |

### Typography Pairing & Scale
- **Display / Page Title only:** `Newsreader` (optical size, weights `400` and `500` only — never used on buttons, tabs, or small labels).
- **UI & Editorial Prose:** `Instrument Sans` (weights `400`, `500`, rare `600`).
- **Figures, Axis Ticks, LOS Codes & Presets:** `IBM Plex Mono` (`font-variant-numeric: tabular-nums` enforced globally on all KPIs, slider readouts, and tick labels).
- **Equations:** `KaTeX_Main` / `KaTeX_Math` seamlessly balanced to body x-height.

| Role | Size / Line-Height | Weight | Rules |
|---|---|---|---|
| Hero headline | `56px / 1.05` desktop (`36px` mobile) | `400` | `Newsreader`, `-0.025em` tracking |
| Visualizer page title | `32px / 1.15` | `400` | `Newsreader`, sentence case, no period |
| KPI figure | `28px / 1.0` | `500` | `IBM Plex Mono`, `tabular-nums`, uniform precision |
| Body / scrollytelling prose | `15px / 24px` | `400` | `Instrument Sans`, `max-width: 58ch` |
| Control labels / nav items | `14px / 20px` | `400`–`500` | Sentence case — **never uppercase tracked labels** |
| Meta / LOS tag / axis ticks | `12px / 16px` | `400` | `IBM Plex Mono`, muted color |

### Strict Unslop Guardrails
- **Spacing:** Strictly on the **4px scale** (`4, 8, 12, 16, 20, 24, 32, 48, 64`). Sidebar `256px` wide; nav rows `36px` tall; main content capped at `1480px`.
- **Nested Radii:** Panel `16px`, card `12px`, control/input/button `8px`, keycap/tag `4px` (`inner = outer - padding`).
- **Zero Slop:** No hue gradients, no gradient text, no glows or colored shadows, no emojis in labels, no `"New ✨"` or `"AI-powered"` badges, no italic emphasis, no exclamation marks in UI copy, no sparklines inside stat cards, no looping pulse animations.
- **Motion:** Single easing curve `cubic-bezier(0.22, 1, 0.36, 1)` — `140ms` for hover/toggle color transitions, `200ms` for popovers, `360ms` for sheet/drawer transitions. Never use `transition-all`.

### Multi-Device & Dual-Screen ("iPhone Duo") Layout Matrix

| Breakpoint / Mode | Layout Geometry | Slider & Chart Ergonomics |
|---|---|---|
| **Desktop (`≥ 1200px`)** | `256px` quiet curriculum sidebar + fluid workspace (`65%` chart + KPI strip / `35%` formula + controls), Scrollytelling rail below with sticky chart option. | Full precision sliders + editable numeric stepper fields + keyboard arrow nudges (`Shift+Arrow` for 10× step). |
| **Tablet / iPad Split View (`768px – 1199px`)** | Collapsible sidebar drawer; chart spans full width (`360px` tall); formula card and slider panel sit side-by-side in a 2-column grid beneath. | `40px` touch target rows; zero horizontal overflow. |
| **Dual-Screen / Foldable ("iPhone Duo")** `@media (horizontal-viewport-segments: 2)` | **Left pane (`env(viewport-segment-width 0 0)`):** Pinned interactive chart canvas + compact KPI row.<br>**Hinge gutter:** Explicit dead-zone gap (`env(viewport-segment-left 1 0) - env(viewport-segment-right 0 0)`).<br>**Right pane (`env(viewport-segment-width 1 0)`):** Live-linked LaTeX formula + sliders + scrollable intuition steps. | Zero chart or slider element ever straddles the fold crease; simultaneous manipulation and curve observation in book posture. |
| **Single-Screen Mobile (`< 768px`)** | **Sticky top stage (`42vh`):** Simplified chart (fewer ticks, `≥ 11px` labels) + 2-column compact KPI bar.<br>**Lower scrollable sheet:** Segmented `Controls | Formula | Guide` tabs with `44px` thumb-friendly slider tracks. | Chart stays continuously visible at the top while dragging sliders below—no blind scrolling. |

---

## 6. Phased Build Plan

### Flagship MVP Pilot Visualizers (2027 CFA Level I)

| # | 2027 CFA Volume & LM | Visualizer | Chart Paradigm & Pedagogical Payoff |
|---|---|---|---|
| **1** | **Vol. 6: Fixed Income**<br>LM 6, LM 11, LM 12 | **Bond Price–Yield Convexity & Duration Tangent** | **Continuous curve + calculus tangent + shaded gap.** Plots exact $PV_{\text{Full}}(y)$, linear `AnnModDur` tangent at $y_0$, and quadratic `AnnModDur + AnnConvexity` estimate across $\Delta y$. Highlights the shaded convexity gain on both rate hikes and cuts, supports **negative yields**, and compares `ApproxModDur`/`ApproxCon` vs. analytical values. |
| **2** | **Vol. 9: Portfolio Construction**<br>LM 1 (*Portfolio Risk and Return: Part I*) | **Two-Risky-Asset Opportunity Set, CAL & Indifference Curves** | **Parametric frontier + ray tangency + utility contours.** Morphs the two-asset curve live as $\rho_{12}$ moves from `+1` (straight line) to `-1` (zero-risk kink), marks the **Minimum-Variance Portfolio** and **Optimal Risky Portfolio**, plots the **Capital Allocation Line** from $R_f$, and overlays the investor's utility indifference curve $U = E(r) - \frac{1}{2}A\sigma^2$ as risk aversion $A$ changes. |
| **3** | **Vol. 5: Equities**<br>LM 6 (*DCF & Growth Models*) | **Constant & Two-Stage DCF Valuation + $r_e$–$g_l$ Sensitivity** | **Discrete PV bar timeline + 2D Contour Heatmap + lazy 3D WebGL surface (proves `5C`).** Primary view decomposes $IV_t$ into Stage-1 discounted cash flows ($g_s$ for $n$ years) vs. discounted Terminal Value ($g_l$), plus live implied growth $g_{\text{implied}}$. Secondary view maps $IV_t(r_e, g_l)$ across a sensitivity heatmap & optional rotatable 3D surface showing why valuations explode as $g_l \to r_e$. |

### Implementation Milestones

#### Milestone 1 — Foundation, Design System, Supabase Schema & Core Visualizer Engine
- Scaffold Next.js 15 App Router + TypeScript strict + Tailwind v4 + Vitest + Playwright + `@supabase/ssr` + `@aws-sdk/client-s3`.
- Provision Supabase Postgres schema (all 6 tables + RLS policies + indexes above) and verify security/performance via Supabase advisors (`get_advisors`).
- Implement `tokens.css` (Editorial Academic Light/Dark), `duo-segments.css` (dual-screen/foldable viewport segments), font setup (`Newsreader`, `Instrument Sans`, `IBM Plex Mono`), and Lucide icon wrapper.
- Build the reusable core engine: `VisualizerDefinition` schema, `<VisualizerWorkspace />` (Split-Pane + Scrollytelling + Mobile/Duo adaptation), `<LinkedFormula />` (KaTeX bidirectional highlight + live values toggle), `<ParameterControls />`, `<KpiStrip />`, `<PlotFrame />` (Visx responsive SVG), URL state codec (`url-codec.ts`), and Supabase/R2 ports (`src/ports/`).
- **Exit Criteria:** Zero Supabase security/performance advisor warnings; Unslop checklist clean; responsive Playwright checks pass on Desktop (1440px), Tablet (820px), Mobile (390px), and emulated dual-pane widths.

#### Milestone 2 — 3 Flagship Level I Visualizers + Supabase/R2 Export, Share & Optional Auth
- Implement pure math modules (`bond-pricing.ts`, `two-asset-frontier.ts`, `dcf-growth.ts`) with Vitest golden accuracy suites verified against 2027 Level I curriculum math.
- Build the 3 pilot visualizers including the lazy-loaded `<Heatmap2D />` + optional `<Surface3DCanvas />` on Pilot #3 (with Web Worker grid computation).
- Wire client-side SVG/PNG export, `/embed/[slug]` chromeless iframe mode, and `/api/export` + `/share/[hash]` combining **Supabase `shared_snapshots`** (deduped metadata index) with **Cloudflare R2** (zero-egress PNG/SVG & OG social cards).
- Wire optional **Supabase Auth** (quiet `Sign in` text link in nav — zero login wall for L1) + `/library` for saving custom scenarios (`saved_scenarios`) and marking modules explored/confident (`study_progress`), plus L2/L3 waitlist capture (`waitlist_leads`).
- Build landing page `/` with a real interactive Bond Convexity preview and the 2027 Level I topic directory (plus clean L2/L3 roadmap stubs).
- **Exit Criteria:** All 3 visualizers hit 60fps during slider drags, zero console errors, all math tests green, RLS policies verified for both `anon` and `authenticated` roles, and Supabase + R2 share/OG pipeline verified end-to-end.

#### Milestone 3 — Level I Breadth Expansion
- **Visualizer #4 — Economics (Vol. 2, LM 1):** *The Firm & Market Structures* (MC, ATC, AVC, MR/Demand curves, dynamic profit/loss rectangle, Breakeven & Shutdown points across Perfect Competition vs. Monopoly).
- **Visualizer #5 — Quantitative Methods (Vol. 1):** *Hypothesis Testing, Rejection Regions & Type I/II Power Curves*.
- **Visualizer #6 — Fixed Income (Vol. 6, LM 7–8):** *Spot Curve, Par Curve & Implied Forward Rate Bootstrapping*.
- Add optional **Pin & Compare (Ghost Curve)** across all visualizers (zero schema breaking changes).

#### Milestone 4 — Level II/III Rollout & Stripe Monetization (v2)
- Connect Stripe Checkout + `/api/webhooks/stripe` to update the existing `public.entitlements` table (zero schema migration needed).
- Launch **Level II (`Curriculum 2027 LV2`)** flagship visualizers (e.g., Binomial Interest Rate Trees & Callable/Putable Bond Negative Convexity, Black-Scholes & Greeks 3D Surfaces, Residual Income & Multistage FCFF/FCFE).
- Activate Pro tier gating seamlessly via `CurriculumRef.accessTier` + `EntitlementPort`.

---

## Approval Checklist Before Implementation

Please review the updated blueprint and confirm:
1. **Supabase + Cloudflare R2 Backend Split:** Confirm the hybrid architecture — **Supabase** (Postgres + Auth + RLS for `profiles`, `entitlements`, `shared_snapshots`, `saved_scenarios`, `study_progress`, `waitlist_leads`) paired with **Cloudflare R2** (zero-egress binary PNG/SVG exports & OG cards), with **zero login wall** for Level I exploration.
2. **Pilot #3 Choice:** Confirm **Equities LM 6 (Two-Stage DCF + $r_e$–$g_l$ Heatmap/3D)** as MVP Pilot #3 (with **Economics LM 1 Firm Cost/Breakeven/Shutdown** as #4 in Milestone 3), or let me know if you prefer swapping them.
3. **"iPhone Duo" Clarification:** Confirm whether the dual-screen/foldable viewport-segment strategy (`horizontal-viewport-segments: 2` + hinge-safe split pane) matches what you had in mind for *iPhone Duo*.
4. **Editorial Academic Unslop Direction:** Confirm the Warm Paper (`#f7f4ee`) + Deep Prussian Ink (`#1d4e68`) + `Newsreader` / `Instrument Sans` / `IBM Plex Mono` palette and typography direction.
