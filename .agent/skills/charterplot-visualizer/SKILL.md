---
name: charterplot-visualizer
description: Use when building, modifying, or reviewing a CFA Level I interactive visualizer, its pure math engine, Vitest curriculum tests, Visx/Heatmap/3D chart component, or 2027 curriculum registry entry in CharterPlot.
---

# CharterPlot CFA Level I Visualizer Guide

Build every CharterPlot visualizer as a pure TypeScript math module + a declarative `VisualizerDefinition` + a thin Editorial Academic chart component, verified against the 2027 CFA® Program Curriculum Level I PDFs.

## 1. Per-Visualizer File Layout

Every visualizer touches exactly 4 new files and 2 registry files:

```text
src/
├── math/<topic-dir>/
│   ├── <name>.ts                         # Pure TS math (zero React/DOM imports)
│   └── <name>.test.ts                    # Vitest suite (2027 PDF example + invariants)
├── visualizers/<prefix>-<slug>/
│   ├── definition.ts                     # VisualizerDefinition<TParams, TComputed>
│   └── <ComponentName>Chart.tsx          # 'use client' chart component
└── curriculum/
    ├── registry.ts                       # Add entry to VISUALIZER_REGISTRY
    └── taxonomy-2027.ts                  # Set status: 'live' + matching visualizerSlug
```

### 2027 Level I Topic Mapping

| Vol | `topicSlug` (`taxonomy-2027.ts`) | `src/math/<topic-dir>` | Folder `<prefix>` | Reference PDF (`Curriculum 2027 LV1/`) |
|---|---|---|---|---|
| 1 | `quantitative-methods` | `quant` | `qm-` | `2027_CFA_L1V1_Quant.pdf` |
| 2 | `economics` | `economics` | `ec-` | `2027_CFA_L1V2_Econ.pdf` |
| 3 | `corporate-finance` | `corporate-finance` | `cf-` | `2027_CFA_L1V3_CorpFin.pdf` |
| 4 | `financial-statement-analysis` | `fsa` | `fsa-` | `2027_CFA_L1V4_FSA.pdf` |
| 5 | `equities` | `equities` | `eq-` | `2027_CFA_L1V5_Equities.pdf` |
| 6 | `fixed-income` | `fixed-income` | `fi-` | `2027_CFA_L1V6_FI.pdf` |
| 7 | `derivatives` | `derivatives` | `dv-` | `2027_CFA_L1V7_Derivs.pdf` |
| 8 | `alternative-investments` | `alternatives` | `ai-` | `2027_CFA_L1V8_Alts.pdf` |
| 9 | `portfolio-construction` | `portfolio` | `pm-` | `2027_CFA_L1V9_PortConstr.pdf` |
| 10 | `ethical-and-professional-standards` | `ethics` | `et-` | `2027_CFA_L1V10_Ethics.pdf` |

### Pure Math Module Contract (`src/math/<topic-dir>/<name>.ts`)

- **Zero React, DOM, `window`, or Next.js imports.** Must run cleanly in Node (Vitest) and Web Workers.
- **Deterministic outputs:** Same inputs always produce identical numbers and curve/grid arrays; no `Math.random()` or `Date.now()`.
- **Params typing:** Include `[key: string]: number;` on `TParams` so it satisfies `VisualizerDefinition<TParams, TComputed>`. Export `DEFAULT_<NAME>_PARAMS`.
- **Explicit edge-case guards:**
  - Guard denominators and singularities (e.g., `Math.max(0.01, 1 + ytm / m)`, `DCF_MIN_SPREAD = 0.0025`).
  - Guard floating-point domain drift (e.g., `Math.sqrt(Math.max(0, variance))`).
  - Sanitize discrete or non-finite inputs with `Number.isFinite(...)` fallbacks.
  - Any field on `TParams` not listed in `definition.parameters` is stripped by `canonicalizeParams()` in `src/engine/url-codec.ts`; either expose it in `parameters` or apply a safe default inside `compute` (as `bond-pricing.ts` does for `parValue`).

### Registration (`registry.ts` & `taxonomy-2027.ts`)

1. **`src/curriculum/registry.ts`**: Import `<name>Definition` and `<ComponentName>Chart`, then append `{ definition, ChartComponent }` to `VISUALIZER_REGISTRY`.
2. **`src/curriculum/taxonomy-2027.ts`**: Under the matching topic in `LEVEL_1_TOPICS_2027`, add or update the `modules` entry with:
   - `status: 'live'`
   - `visualizerSlug` **strictly equal** to `definition.slug` (e.g., `'bond-price-yield-convexity'`, while `definition.id` is the folder name `'fi-bond-convexity'`).

---

## 2. `VisualizerDefinition` Completeness Contract

Every `definition.ts` must strictly conform to `VisualizerDefinition<TParams, TComputed>` in `src/engine/schema.ts` and populate every section below:

| Field | Required Standard |
|---|---|
| **Identity** | `id: '<prefix>-<slug>'`, `slug: '<url-slug>'`, `schemaVersion: 1`, sentence-case `title` (no trailing period), 1-sentence concrete `subtitle`. |
| **`curriculum`** | `level: 'level-1'`, `curriculumYear: 2027`, exact `volumeNumber`, `topicSlug`, `topicTitle`, `learningModules` (`number` + official 2027 `title`), `losKeywords`, `accessTier: 'free'`. |
| **`supportedViews`** | `['primary-2d']` by default. Add `'heatmap-2d'` / `'surface-3d'` only when two interacting continuous inputs justify a sensitivity surface (see Section 3). |
| **`parameters`** | All interactive controls with `id`, sentence-case `label`, `symbolLatex`, `varKey`, `colorRole` (`'accent' \| 'series-a' \| 'series-b' \| 'neutral'`), `format` (`'percent' \| 'bps' \| 'currency' \| 'decimal' \| 'years' \| 'ratio'`), `precision`, realistic CFA `min`/`max`/`step`, `defaultValue`, `group`. Store percentages as decimals (`0.06` for `6%`; `displayScale` defaults to `100` for `'percent'`). Use `options` (<= 4 choices) for discrete segmented toggles. Use `dynamicBounds(current)` with a clear `reason` whenever one parameter bounds another (e.g., `g_l <= r_e - 0.0025`). |
| **`formulas`** | 1–2 `FormulaSpec` items with valid KaTeX `symbolicLatex`, pure `substitutedLatex(params, computed)` (never outputs `NaN`/`Infinity`, escapes currency as `\\$`), and `linkedVars` (`{ varKey, label, meaning, colorRole }`). Wrap linked symbols in `\htmlData{var=<varKey>}{...}` (only `\htmlData` and `\htmlClass` are trusted by `LinkedFormula.tsx`). Put the primary interactive legend entries in `formulas[0].linkedVars` so the legend bar renders them. |
| **`kpis`** | 3–4 `KpiSpec` items with consistent `format`/`precision`, `getValue(computed)`, and optional `getDeltaLabel(computed)` (`tone: 'positive' \| 'negative' \| 'neutral'`). Tabular figures only — no sparklines. |
| **`presets`** | **3+ pedagogical presets** (`id`, `label`, quiet mono `tag`, partial `params`, 1-sentence original `intuitionNote`). Include a realistic base case plus exam-relevant boundary/stress regimes. |
| **`storySteps`** | **3–5 guided intuition steps** with sequential 1-based `stepIndex`, plain `title` (no trailing period), 2–3 concise sentences of original `body` prose, optional `params` / `activeOverlays`, and `highlightVarKey` matching a parameter/formula `varKey`. |
| **`compute`** | Delegates directly to the pure math module (`(params) => compute<Name>(params)`). |

> **CFA Institute IP Rule:** Use the PDFs in `Curriculum 2027 LV1/` strictly to verify 2027 notation, formulas, LOS alignment, and worked-example accuracy. Author 100% original prose, preset values, intuition notes, and story copy.

---

## 3. Charting & Design Conventions

Chart components (`<ComponentName>Chart.tsx`) must be `'use client'` and accept `VisualizerChartProps<TParams, TComputed>` (`params`, `computed`, `viewMode`, `activeOverlays`, `onChangeParams`, `height = 400`).

### Primary 2D Charts (Visx + `PlotFrame`)

- Always wrap SVG charts in `<PlotFrame title="..." height={height} margin={...}>` (`src/components/charts/PlotFrame.tsx`). It manages `ResizeObserver`, `isCompact` (`< 460px`), and `data-export-chart="true"` for PNG/SVG export.
- Reuse `@visx/scale` (or `d3-scale`), `@visx/shape`, `@visx/axis`, `@visx/grid`, `@visx/group`, and `@visx/curve`.
- Use `ChartCallout` + `resolveCalloutLayout` / `resolveCalloutPair` (`src/components/charts/ChartCallout.tsx`) for collision-free SVG callout pills; hide dense callouts when `isCompact` is true and reduce `numTicks` to `4` on compact viewports.
- Include a quiet inline legend beneath `<PlotFrame>` matching the exact stroke/fill styles on the plot.

### 2D Heatmaps & 3D Surfaces (Opt-In Only)

- Include `'heatmap-2d'` and/or `'surface-3d'` in `supportedViews` **only** when two interacting continuous inputs produce meaningful nonlinear curvature, thresholds, or asymptotes (e.g., `(r_e, g_l)` in `eq-two-stage-dcf`). Do **not** add 2D/3D surface tabs to single-variable curves.
- Reuse `Heatmap2D` (`src/components/charts/Heatmap2D.tsx`) and lazy-load `Surface3DCanvas` (`src/components/charts/Surface3DCanvas.tsx`) with `next/dynamic(() => import('@/components/charts/Surface3DCanvas'), { ssr: false })` so Three.js never enters the initial bundle.
- Note: `Heatmap2D` and `Surface3DCanvas` are currently typed to `DcfSensitivityGrid`. When adding a new surface visualizer with different axes, generalize their grid/axis props in place rather than duplicating Canvas/WebGL renderers.
- For dense grids, compute off the main thread in `src/math/workers/` with a synchronous `useMemo` initial fallback (see `src/engine/use-surface-grid.ts`).

### Editorial Academic ("Unslop") Tokens

Use CSS custom properties from `src/styles/tokens.css` — never hardcode hex colors or rainbow ramps in charts:

| Visual Role | CSS Variable | `colorRole` |
|---|---|---|
| Primary curve / bars / active marker | `var(--accent-primary)` | `'accent'` |
| Secondary curve / tangent / terminal bar | `var(--series-secondary)` | `'series-b'` |
| Positive gain / convexity / diversification | `var(--semantic-positive)` | `'series-a'` |
| Negative delta / domain warning | `var(--semantic-negative)` | — |
| Gridlines / axes / callout surface | `var(--border-hairline)`, `var(--border-strong)`, `var(--bg-surface)` | `'neutral'` |
| Text hierarchy | `var(--text-primary)`, `var(--text-secondary)`, `var(--text-muted)` | `'neutral'` |

- SVG fonts: `var(--font-mono)` (`11px`) for ticks and callouts; `var(--font-sans)` (`12px`) for axis labels.
- No emojis, no glows, no gradient fills/text, no uppercase tracked labels, no exclamation marks in UI copy.

---

## 4. Mandatory Verification Before Completion

Do not mark a visualizer done until **all** checks below pass:

1. **Curriculum Worked Example Test (Vitest):**
   - Inspect the relevant PDF in `Curriculum 2027 LV1/` and include **at least 1 Vitest test case** verifying your math engine against a worked example from the 2027 curriculum (cite volume + Learning Module in the test name/comment and assert accuracy within CFA rounding tolerance, typically 4–6 decimals).
   - Include **boundary/edge-case tests** (zero/negative inputs where valid, dynamic-bound clamp/asymptote guards, invalid/NaN sanitization) and **monotonicity/invariant tests** (e.g., derivative vs. finite-difference agreement, sign of sensitivities, regime collapse).
2. **All Repo Gates Must Pass Cleanly:**
   ```bash
   npm run test
   npm run typecheck
   npm run lint
   ```
3. **Wiring & Link Audit:**
   - `definition.slug` matches `LEVEL_1_TOPICS_2027[].modules[].visualizerSlug` with `status: 'live'`.
   - `VISUALIZER_REGISTRY` registers `{ definition, ChartComponent }`.
   - Every `varKey` in `parameters` and `formulas[0].linkedVars` matches `\htmlData{var=...}` in `symbolicLatex`.

---

## Common Mistakes

| Mistake | Fix |
|---|---|
| Missing `[key: string]: number;` on `TParams` | Add index signature so `VisualizerDefinition<TParams, TComputed>` typechecks. |
| Hidden param dropped on URL reload or slider edit | `canonicalizeParams` keeps only keys in `parameters`; expose the param or guard its default in `compute`. |
| Formula legend pills missing | Populate `linkedVars` (including `label`) on `formulas[0]`; `LinkedFormula` renders legend pills from `formulas[0]`. |
| Broken KaTeX or unhighlighted variable | Use only `\htmlData{var=<varKey>}{...}` (and `\htmlClass`), match `varKey` exactly, and escape `$` as `\\$`. |
| PNG/SVG export captures blank chart | Keep `PlotFrame`, `Heatmap2D`, or `Surface3DCanvas` (each sets `data-export-chart="true"`). |
| Eager Three.js import bloating initial bundle | Always load `Surface3DCanvas` via `next/dynamic(..., { ssr: false })`. |
| Reference files to imitate | See `src/math/fixed-income/bond-pricing.ts`, `src/visualizers/fi-bond-convexity/`, and `src/visualizers/eq-two-stage-dcf/`. |
