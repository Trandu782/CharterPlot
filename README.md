<p align="center">
  <img src="./public/logo.png" alt="CharterPlot logo" width="84" height="84" />
</p>

<h1 align="center">CharterPlot</h1>

<p align="center">
  <strong>CFA math, made visible.</strong><br />
  Interactive charts, live-linked KaTeX formulas, exam-style presets, and guided intuition walkthroughs aligned with the 2027 CFA® Program Curriculum (Level I).
</p>

<p align="center">
  <a href="https://charterplot.vercel.app"><strong>Live app → charterplot.vercel.app</strong></a>
</p>

---

## Live Level I Studios

Every Level I visualizer runs 100% client-side with zero login wall.

| Volume | Learning Module(s) | Studio | Chart Paradigm |
| --- | --- | --- | --- |
| **Vol. 6 · Fixed Income** | LM 6, LM 11, LM 12 | [Bond price–yield convexity](https://charterplot.vercel.app/cfa/level-1/fixed-income/bond-price-yield-convexity) | Continuous curve, Modified Duration tangent, shaded convexity gain, negative yields, analytical vs. finite-difference check |
| **Vol. 9 · Portfolio Construction** | LM 1 | [Two-asset frontier, CAL and utility](https://charterplot.vercel.app/cfa/level-1/portfolio-construction/two-asset-frontier-cal) | Opportunity set (`ρ₁₂ ∈ [-1, +1]`), MVP, tangency portfolio `P*`, CAL ray, and indifference curve `U*` |
| **Vol. 5 · Equities** | LM 6 | [Two-stage DCF and rₑ–gₗ sensitivity](https://charterplot.vercel.app/cfa/level-1/equities/two-stage-dcf-sensitivity) | PV cash-flow breakdown bars, Stage-1 vs. Terminal Value share, Web Worker 2D sensitivity heatmap, and lazy-loaded Three.js 3D surface |

## Features

- **Live-linked LaTeX formulas (KaTeX):** Hovering a slider highlights the matching symbol in the equation (and vice versa). Switch between **Symbols** and **Live values**.
- **Exam-style presets & numeric steppers:** Jump straight to classic exam cases (par bond, zero-coupon 20Y, negative-yield bund, `ρ = −1` zero-risk hedge, Gordon Growth `n = 0`, near-asymptote stress).
- **Guided intuition walkthroughs:** Below-the-fold step cards with non-hijacking scenario loaders.
- **Share, export & embed:** URL-encoded state (`?p=...`), 1200×630 PNG export, vector SVG export, chromeless `/embed/[slug]` iframe view, and deduplicated `/share/[hash]` permalinks backed by Supabase + Cloudflare R2.
- **Guest-first study library:** Bookmarked scenarios and `Explored` / `Confident` module progress work locally in `localStorage` and sync via Supabase Auth + Postgres RLS when signed in.
- **Multi-device layout:** Responsive desktop split-pane, tablet 2-column grid, mobile sticky chart with panel tabs, and CSS Viewport Segments support for dual-screen/foldable devices.
- **Editorial Academic theme:** Warm paper light mode and warm graphite dark mode with `Newsreader`, `Instrument Sans`, and `IBM Plex Mono` (`tabular-nums`).

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript (`strict`), Tailwind CSS v4, Zustand
- **Charts & Math:** Visx / D3, Canvas 2D heatmap, lazy-loaded Three.js WebGL 3D surface, KaTeX, pure TypeScript math modules + Web Worker
- **Backend & Hosting:** Vercel, Supabase (Postgres + Auth + RLS), Cloudflare R2 (zero-egress PNG/SVG & OG card storage)
- **Testing:** Vitest golden math & codec tests

## Project Structure

```text
src/
├── app/                 # Next.js App Router pages, embeds, share routes & API handlers
├── components/
│   ├── charts/          # PlotFrame (Visx), Heatmap2D, Surface3DCanvas (Three.js)
│   ├── layout/          # Header, footer, theme provider, auth dialog, library UI
│   └── studio/          # VisualizerWorkspace, LinkedFormula, ParameterControls, ExportPopover
├── curriculum/          # 2027 CFA taxonomy and visualizer registry
├── engine/              # Declarative VisualizerDefinition schema, URL codec, store, export
├── lib/                 # Supabase SSR/admin clients and Cloudflare R2 S3 client
├── math/                # Pure TS financial math + Web Worker + Vitest golden tests
├── ports/               # Auth, UserState (cloud + guest fallback), Entitlement, Storage ports
└── visualizers/         # Bond convexity, two-asset frontier/CAL, and two-stage DCF studios
supabase/migrations/     # Production Postgres schema + RLS policies
```

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

CharterPlot runs cleanly in **Guest Mode** when Supabase and Cloudflare R2 environment variables are left blank.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local development server at `http://localhost:3000` |
| `npm test` | Run Vitest unit & golden math tests |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run build` | Build production bundle |

### Environment Variables

See [.env.example](./.env.example):

```env
NEXT_PUBLIC_SITE_URL=https://charterplot.vercel.app

# Optional — enables accounts, cloud library sync, waitlist DB, and permalink metadata
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=

# Optional — enables cached PNG/SVG snapshot uploads and OG cards
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=charterplot-exports
NEXT_PUBLIC_R2_PUBLIC_URL=https://<your-r2-public-url>
```

> Note: `.npmrc` sets `legacy-peer-deps=true` for `@visx/*` compatibility with React 19.

## Roadmap

- **Milestone 3 (Level I breadth):** Economics LM 1 (firm cost curves, breakeven & shutdown), Quantitative Methods (hypothesis testing & power curves), Fixed Income (spot, par & forward bootstrapping), ghost curve comparison.
- **Milestone 4 (Levels II & III):** Binomial interest rate trees, Black–Scholes–Merton & Greeks 3D surfaces, multistage FCFF/FCFE & Residual Income, immunization, and optional Pro tier entitlements.

## Disclaimer

CFA® and Chartered Financial Analyst® are registered trademarks owned by CFA Institute. CharterPlot is an independent educational project and is not affiliated with, endorsed by, or sponsored by CFA Institute. All explanatory prose, plots, and numerical presets are original.
