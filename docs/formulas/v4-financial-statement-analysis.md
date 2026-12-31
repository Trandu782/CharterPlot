# 2027 CFA Level I — Volume 4: Financial Statement Analysis — Formula & Visualizer Manifest

- **Source PDF:** `Curriculum 2027 LV1/2027_CFA_L1V4_FSA.pdf` (518 pages, 12 Learning Modules; verified page offset: `PDF page = Curriculum page + 12`)
- **Target `topicSlug`:** `v4-financial-statement-analysis` *(Note: `src/curriculum/taxonomy-2027.ts` currently registers Volume 4 under `slug: 'financial-statement-analysis'` with `modules: []`; reconcile slug when wiring registry entries.)*
- **Live Visualizer Audit (`src/curriculum/registry.ts` & `src/curriculum/taxonomy-2027.ts`):**
  - **Volume 4 (`financial-statement-analysis`):** **0 `live` modules**, **0 `queued` modules**. All 12 Learning Modules scanned from cover to glossary.
  - **Cross-Volume Complementarity (Not Duplicates):**
    - `cf-cash-conversion-trade-credit` (V3 LM 4) covers the standalone CCC timeline and trade-credit supplier financing EAR; Visualizer #10 (`fsa-ratio-profile-ccc-solvency`) focuses on **full multi-year FSA ratio profiles** (Activity, Liquidity incl. Defensive Interval Ratio, Solvency incl. Fixed Charge Coverage & Debt/EBITDA, Profitability incl. Operating ROA & ROCE) and common-size trends.
    - `cf-liquidity-ratios-working-capital` (V3 LM 4) covers the nested liquidity ladder and crisis asset liquidation waterfall; Visualizer #10 integrates liquidity with solvency and activity trends (e.g., Current rising while Quick falls due to inventory buildup, LM 11 Ex. 13).
    - `cf-roic-margin-turnover-tree` (V3 LM 5) covers **ROIC** = after-tax operating margin × capital turnover; Visualizer #9 (`fsa-dupont-roe-decomposition`) covers **ROE** via CFA's 2-step, 3-step, and 5-step extended DuPont decomposition (Tax Burden × Interest Burden × EBIT Margin × Asset Turnover × Financial Leverage).
    - `cf-debt-equity-payoff-leverage` (V3 LM 2) covers stakeholder payoff hockey-sticks and pre-tax ROE revenue shocks; Volume 4 visualizers focus on **accounting-choice distortions** (capitalize vs. expense, leases, DTLs, LIFO/FIFO, depreciation, impairment).
    - `qm-simple-linear-regression-capm` (V1 LM 10) covers general OLS estimation and CAPM beta; Visualizer #11 (`fsa-proforma-model-fcff`) applies linear trend regression specifically to **mid-cycle normalized revenue** inside a 3-statement driver-based forecast.
    - `eq-two-stage-dcf-sensitivity` (V5 LM 6) covers intrinsic equity DCF valuation from projected cash flows; Visualizer #4 (`fsa-cash-flow-bridge-fcf`) and #11 (`fsa-proforma-model-fcff`) focus on **deriving FCFF/FCFE from accounting statements** (direct/indirect CFO, net CapEx, WC days).
  - **ID & Path Convention:** Follows the `fsa-` prefix from `.agent/skills/charterplot-visualizer/SKILL.md` (`src/math/fsa/`, `src/visualizers/fsa-<slug>/`).

---

## Build Batch Summary Table

The **12 cohesive visualizers** below cover every visualizable quantitative framework across all **12 Learning Modules** of Volume 4, grouped into **4 build batches** of 3 visualizers each.

| Batch | # | Proposed `id` | Proposed `slug` | Learning Module(s) | Recommended `supportedViews` | Complexity |
| :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| **Batch 1** | 1 | `fsa-cap-vs-expense-rev-rec` | `cap-vs-expense-rev-rec` | LM 2, LM 3 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 1** | 2 | `fsa-basic-diluted-eps-lab` | `basic-diluted-eps-lab` | LM 2 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 1** | 3 | `fsa-depreciation-asset-life` | `depreciation-asset-life` | LM 2, LM 7, LM 10 | `primary-2d` | `standard` |
| **Batch 2** | 4 | `fsa-cash-flow-bridge-fcf` | `cash-flow-bridge-fcf` | LM 4, LM 5 | `primary-2d` | `standard` |
| **Batch 2** | 5 | `fsa-inventory-lifo-fifo-inflation` | `inventory-lifo-fifo-inflation` | LM 6, LM 10 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 6 | `fsa-asset-impairment-comparator` | `asset-impairment-comparator` | LM 3, LM 7, LM 10 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 3** | 7 | `fsa-lease-accounting-ifrs-gaap` | `lease-accounting-ifrs-gaap` | LM 8 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 3** | 8 | `fsa-deferred-tax-rate-bridge` | `deferred-tax-rate-bridge` | LM 9, LM 10 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 3** | 9 | `fsa-dupont-roe-decomposition` | `dupont-roe-decomposition` | LM 11 | `primary-2d`, `heatmap-2d`, `surface-3d` | `standard` |
| **Batch 4** | 10 | `fsa-ratio-profile-ccc-solvency` | `ratio-profile-ccc-solvency` | LM 3, LM 11 | `primary-2d` | `standard` |
| **Batch 4** | 11 | `fsa-proforma-model-fcff` | `proforma-model-fcff` | LM 12 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 4** | 12 | `fsa-inflation-elasticity-margins` | `inflation-elasticity-margins` | LM 12 | `primary-2d`, `heatmap-2d`, `surface-3d` | `standard` |

**Modules with No Standalone Visualizer (2 modules):**
- **LM 1 (`Introduction to Financial Statement Analysis`):** Purely qualitative overview of the FSA framework, regulatory bodies, filing types, segment/MD&A/audit disclosures, and IFRS vs. US GAAP overview; **zero equations or worked numerical examples**. (Operating segment materiality thresholds `≥ 10%` / `≥ 75%` and major customer threshold `≥ 10%` are noted inline under LM 1.)
- **LM 10 (`Financial Reporting Quality`):** Predominantly qualitative/conceptual framework with **zero standalone displayed formula blocks** and 100% conceptual Practice Problems (Q1–Q27). Its quantitative illustrations (SL/DDB/UoP depreciation, FIFO vs. weighted-average inventory, DTA valuation allowance, covenant `IC = EBIT/Int`, EPS threshold manipulation, and `CFO/NI` warning signs) are integrated directly into Visualizers **#3, #4, #5, #6, and #8**, and noted inline under LM 10.

---

## Learning Module 1: Introduction to Financial Statement Analysis

- **PDF Pages:** 15–48 (Curriculum pp. 3–36)
- **Status:** **No visualizable formulas / no standalone visualizer.** Purely qualitative introduction covering the 6-step FSA framework, scope of financial statement analysis, IOSCO/SEC/ESMA regulated sources, financial notes, MD&A, auditor opinions, and high-level IFRS vs. US GAAP differences. **0 worked `EXAMPLE` boxes**; Knowledge Check Q1 and all 16 Practice Problems are qualitative.
- **Descriptive Thresholds Noted (Not Visualizers):**
  - Operating segment reporting thresholds (PDF p. 31 / Curr. p. 19): reportable if `≥ 10%` of combined segment revenue, assets, or absolute profit/loss (`|segment P/L| / max(combined profits, |combined losses|)`); combined external revenue of reportable segments must cover `≥ 75%` of total company revenue.
  - Major customer reliance disclosure (PDF p. 33 / Curr. p. 21): single customer generating `≥ 10%` of total revenues.

---

## Learning Module 2: Analyzing Income Statements

- **PDF Pages:** 49–102 (Curriculum pp. 37–90)
- **Status:** Net-new (`0` live). Richly quantitative: principal vs. agent gross/net margins, percentage-of-completion revenue recognition, capitalization vs. expensing (single purchase & ongoing purchases convergence), capitalized interest adjustments, software development cost capitalization adjustments & market multiples, Basic & Diluted EPS (If-Converted preferred, If-Converted debt with tax shield, Treasury Stock / IFRS inferred shares, antidilution test), common-size income statements, and IS margins. *(Note: Remaining useful life from LM 2 KC Q6 is grouped with LM 7 in Visualizer #3; Gross/Operating/Pretax/Net margins are integrated into Visualizers #1 and #10.)*

### Visualizer 1: Capitalizing vs. Expensing, Capitalized Interest & Revenue Recognition Timing

- **Proposed `id`:** `fsa-cap-vs-expense-rev-rec`
- **Proposed `slug`:** `cap-vs-expense-rev-rec`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D multi-year panel comparing NI, CFO, CFI, Equity, ROE, and Net Profit Margin curves under Capitalize vs. Expense and % of Completion vs. Completed Contract; `heatmap-2d` is justified for the `(Tax Rate, Useful Life)` or `(Growth Rate, Cap. Dev %)` delta in Year 1 ROE/NI and P/E distortion; `surface-3d` is not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts / Reconstructed from LM 2 Examples 1–6 & KC Q2)
- **Percentage-of-Completion Revenue Recognition (Input Method)** *(LM 2 Ex. 1, PDF pp. 55–56 / Curr. pp. 43–44)*:
  $$\text{Percent Complete}_t = \frac{\text{Cumulative Costs Incurred}_t}{\text{Total Estimated Costs}}$$
  $$\text{Cumulative Revenue}_t = \text{Percent Complete}_t \times \text{Total Contract Price}$$
  $$\text{Period Revenue}_t = \text{Cumulative Revenue}_t - \text{Cumulative Revenue}_{t-1}, \qquad \text{Period Profit}_t = \text{Period Revenue}_t - \text{Period Costs}_t$$
- **Principal vs. Agent Margins** *(LM 2 Ex. 1, PDF pp. 53–54 / Curr. pp. 41–42)*:
  $$\text{Principal: } \text{GP} = P_{\text{sell}} - C_{\text{buy}}, \quad \text{GPM} = \frac{P_{\text{sell}} - C_{\text{buy}}}{P_{\text{sell}}}; \qquad \text{Agent: } \text{Revenue} = \text{Fee}, \quad \text{COGS} = 0, \quad \text{GPM} = 100\%$$
- **Capitalize vs. Expense — Single & Ongoing Purchases** *(LM 2 Ex. 3–4 & KC Q2, PDF pp. 59–64 / Curr. pp. 47–52)*:
  $$\text{Annual Depreciation} = \frac{\text{Cost} - \text{Salvage Value}}{\text{Useful Life}}$$
  $$\Delta \text{Net Income}_t = \Delta \text{Shareholders' Equity}_t = (\text{CapEx}_t - \text{Depr}_t)(1 - t)$$
  $$\text{Ending Shareholders' Equity} = \text{Beg. Equity} + \text{NI} + \text{OCI} - \text{Dividends} + \text{Net Capital Contributions}$$
  $$\text{ROE} = \frac{\text{Net Income}}{\text{Average Shareholders' Equity}}, \qquad \text{Net Profit Margin} = \frac{\text{Net Income}}{\text{Revenue}}$$
  $$\text{CFO}_{\text{Cap}} - \text{CFO}_{\text{Exp}} = \text{CapEx}_t \cdot (1 - t) \quad (\text{first year; } \text{CFI}_{\text{Cap}} = -\text{CapEx}_t,\; \text{CFI}_{\text{Exp}} = 0)$$
- **Capitalized Interest Coverage & CFO Adjustments** *(LM 2 Ex. 5, PDF pp. 68–70 / Curr. pp. 56–58)*:
  $$\text{Unadjusted Interest Coverage} = \frac{\text{EBIT}}{\text{Interest Expense}}, \qquad \text{Adjusted Interest Coverage} = \frac{\text{EBIT} + \text{Amort. of Cap. Interest}}{\text{Interest Expense} + \text{Capitalized Interest}}$$
  $$\text{Adjusted CFO} = \text{Reported CFO} - \text{Capitalized Interest}$$
- **Software Development Capitalization Adjustment (Capitalize → Expense)** *(LM 2 Ex. 6, PDF pp. 71–73 / Curr. pp. 59–61)*:
  $$\text{Adj. Operating Income} = \text{Reported OI} - \text{Current Cap. Dev. Cost} + \text{Amort. of Prior Cap. Dev.}$$
  $$\text{Adj. NI} = \text{Adj. OI} \times (1 - \text{ETR}), \qquad \text{Adj. CFO} = \text{Reported CFO} - \text{Current Cap. Dev. Cost}$$
  $$\text{P/E} = \frac{P}{\text{EPS}}, \qquad \text{P/CFO} = \frac{P}{\text{CFO}/\text{Shares}}, \qquad \text{EV/EBITDA} = \frac{\text{MV}_{\text{Equity}} + \text{MV}_{\text{Debt}}}{\text{EBITDA}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'cap-vs-exp-single'` | `'cap-vs-exp-single'`, `'ongoing-capex'`, `'software-dev-adj'`, `'pct-of-completion'` |
| Initial Cash / Equity | $E_0$ | `200` | `5000` | `100` | `1000` | $E_0 > 0$ |
| Annual Cash Revenue | $\text{Rev}$ | `500` | `5000` | `100` | `1500` | $\text{Rev} > 0$ |
| Annual Cash OpEx | $\text{OpEx}$ | `100` | `3000` | `50` | `500` | Excludes CapEx / depreciation |
| Asset Cost / Annual CapEx | $C$ | `100` | `2000` | `50` | `900` | $C > 0$; salvage $S = 0$ default |
| Useful Life (Years) | $L$ | `2` | `10` | `1` | `3` | Integer $\ge 2$ |
| Marginal Tax Rate | $t$ | `0.00` | `0.50` | `0.01` | `0.30` | Decimal (`0.30` = 30%) |
| Ongoing CapEx Growth Rate | $g_C$ | `-0.10` | `0.30` | `0.02` | `0.00` | Ongoing mode: $g_C = 0$ converges at Year $L$ |
| Contract Price / Est. Cost | $P_K,\, C_{\text{est}}$ | `1` | `50` | `0.5` | `10,\, 7` | PoC mode: $C_{\text{est}} > 0$ |

#### Key Visual Intuition
- **Single-Purchase Mode:** Plots paired **NI**, **ROE**, **CFO**, and **Ending Cash** bars/lines across Years 1–$L$. Highlights the exact Year 1 earnings spike for CAP, the **reversal crossover** in Years 2–$L$ (where NOW reports higher NI/ROE on a smaller equity base), the **identical cumulative NI & total cash** over the asset's life (ignoring TVM), and the permanent **CFO vs. CFI** classification gap.
- **Ongoing-Purchases Mode (Ex. 4):** Demonstrates that with constant annual CapEx ($g_C = 0$), the pre-tax profit inflation **vanishes identically at Year $L$** ($\text{Depr}_t = L \cdot (C/L) = C$), whereas positive CapEx growth ($g_C > 0$) keeps the capitalization boost *permanently* positive!
- **Software Dev Mode (Ex. 6):** Side-by-side **As Reported vs. Expensed** multiple bars (`P/E`, `P/CFO`, `EV/EBITDA`), showing how capitalizing development makes a stock look deceptively cheaper.
- **% of Completion Mode (Ex. 1):** Contrasts the smooth cumulative revenue/profit ramp against the step-function jump of completed-contract recognition, plus cost-overrun drag in the final year.

#### Worked Examples (Vitest Ground Truth)
1. **LM 2 Example 3 — CAP Inc. vs. NOW Inc. (PDF pp. 59–61 / Curr. pp. 47–49):**
   - *Inputs:* Initial Cash & Equity `€1,000`, Rev `€1,500/yr`, Cash OpEx `€500/yr`, Equipment `€900` (`t=0`), SL `3 yrs`, salvage `0`, tax `30%`, no dividends.
   - *Expected Outputs:*
     - **CAP (Y1/Y2/Y3):** NI `€490 / €490 / €490` (sum `€1,470`); CFO `€790 / €790 / €790`; CFI `(€900) / €0 / €0`; ROE (avg equity) `39% / 28% / 22%`; NPM `33% / 33% / 33%`.
     - **NOW (Y1/Y2/Y3):** NI `€70 / €700 / €700` (sum `€1,470`); CFO `€70 / €700 / €700`; CFI `€0`; ROE (avg equity) `7% / 49% / 33%`; NPM `5% / 47% / 47%`.
2. **LM 2 Example 4 — Ongoing Computer Purchases (PDF pp. 62–63 / Curr. pp. 50–51):**
   - *Inputs:* `£300/yr`, 3-yr SL, £0 salvage. *Expected:* Y1 pre-tax diff `+£200`, Y2 `+£100`, Y3 & Y4 `£0`.
3. **LM 2 Example 5 — Melco Resorts Capitalized Interest (PDF pp. 68–69 / Curr. pp. 56–57):**
   - *Inputs (2017):* EBIT `$544,865k`, Int Exp `$229,582k`, Cap. Int `$37,483k`, Amort. def. fin. costs `$26,182k`, CFO `$1,162,500k` (2016 CFO `$1,158,128k`, Cap. Int `$29,033k`).
   - *Expected Outputs:* 2017 IC unadj. **`2.37`** vs. adj. **`2.14`**; CFO growth unadj. **`+0.4%`** vs. adj. **`−0.4%`**.
4. **LM 2 Example 6 — JHH Software 2018 Adjustment (PDF pp. 71–73 / Curr. pp. 59–61):**
   - *Inputs:* OI `$13,317k`, Tax `$3,825k` (ETR `28.72%`), NI `$9,492k`, EPS `$1.40`, Shares `6,780k`, Price `$42`, MV Debt `$0`, CFO `$15,007k`, Cap. Dev `$6,000k`, Amort `$2,000k`, Depr `$2,200k`.
   - *Expected Outputs (As Reported → Adj.):* OI `$13,317k → $9,317k`; NI `$9,492k → $6,641k`; EPS `$1.40 → $0.98`; CFO `$15,007k → $9,007k`; EBITDA `$17,517k → $11,517k`; **P/E `30.0 → 42.9`**; **P/CFO `19.0 → 31.6`**; **EV/EBITDA `16.3 → 24.7`**.
5. **LM 2 Example 1 — AVI % of Completion & MegaDigital Principal vs. Agent (PDF pp. 53–56 / Curr. pp. 41–44):**
   - *AVI:* Contract `$10M`, est. cost `$7M`; Y1 costs `$4.2M` → `60%`, Rev `$6M`, Profit `$1.8M`; Y2 actual cum. cost `$7.5M` (Y2 `$3.3M`) → Y2 Rev `$4M`, Profit `$0.7M`, Cum. Profit `$2.5M`.
   - *MegaDigital:* Principal Net Margin `20%` (`$20/$100`) vs. Agent Net Margin `67%` (`$20/$30`).

---

### Visualizer 2: Basic & Diluted EPS — If-Converted, Treasury Stock & Antidilution Lab

- **Proposed `id`:** `fsa-basic-diluted-eps-lab`
- **Proposed `slug`:** `basic-diluted-eps-lab`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D curve plotting Basic vs. Tentative If-Converted vs. Reported Diluted EPS against Average Market Price $P_{\text{avg}}$ or Conversion Ratio $k$, highlighting the exact antidilution kink! `heatmap-2d` is justified for `(Average Market Price, Tax Rate)` or `(Options, Exercise Price)` dilution drag in bps).*

#### Exact LaTeX Formulas (Verbatim CFA Notation — LM 2 Displayed Equations, PDF pp. 82, 84, 85, 87)
- **Basic EPS** *(PDF p. 82 / Curr. p. 70)*:
  $$\text{Basic EPS} = \frac{\text{Net income} - \text{Preferred dividends}}{\text{Weighted average number of shares outstanding}}$$
- **Diluted EPS — If-Converted Method (Convertible Preferred Stock)** *(PDF p. 84 / Curr. p. 72)*:
  $$\text{Diluted EPS} = \frac{\text{Net income}}{\text{Weighted average number of shares outstanding} + \text{New common shares that would have been issued at conversion}}$$
- **Diluted EPS — If-Converted Method (Convertible Debt)** *(PDF p. 85 / Curr. p. 73)*:
  $$\text{Diluted EPS} = \frac{\text{Net income} + \text{After-tax interest on convertible debt} - \text{Preferred dividends}}{\text{Weighted average number of shares outstanding} + \text{Additional common shares that would have been issued at conversion}}$$
  where $\text{After-tax interest on convertible debt} = \text{Interest expense} \times (1 - \text{Tax rate})$.
- **Diluted EPS — Treasury Stock Method (US GAAP) / Inferred Shares (IFRS) for Options** *(PDF p. 87 / Curr. p. 75)*:
  $$\text{Diluted EPS} = \frac{\text{Net income} - \text{Preferred dividends}}{\left[\text{Weighted average number of shares outstanding} + \left(\text{New shares that would have been issued at option exercise} - \text{Shares that could have been purchased with cash received upon exercise}\right) \times \text{Proportion of year during which the financial instruments were outstanding}\right]}$$
- **Antidilution Rule** *(PDF p. 89 / Curr. p. 77)*:
  $$\text{Reported Diluted EPS} = \min(\text{Basic EPS},\; \text{Tentative Diluted EPS}) \quad \text{(exclude any instrument whose incremental EPS exceeds Basic EPS)}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Security Mode | — | discrete | discrete | discrete | `'options'` | `'options'`, `'conv-preferred'`, `'conv-debt'`, `'combined'` |
| Net Income | $\text{NI}$ | `100000` | `5000000` | `50000` | `2300000` | $\text{NI} > 0$ (or loss mode clamps all potential securities antidilutive) |
| Preferred Dividends | $D_p$ | `0` | `1000000` | `10000` | `0` | $D_p \ge 0$ |
| Weighted Avg Common Shares | $N_w$ | `100000` | `2000000` | `10000` | `800000` | $N_w > 0$ (supports retroactive stock split factor $s \in \{1, 2, 3\}$) |
| Options / Warrants Count | $N_{\text{opt}}$ | `0` | `200000` | `5000` | `30000` | $N_{\text{opt}} \ge 0$ |
| Option Exercise Price | $X$ | `5` | `150` | `1` | `35` | $X > 0$ |
| Average Market Price | $P_{\text{avg}}$ | `5` | `200` | `1` | `55` | $P_{\text{avg}} > 0$; out-of-the-money if $P_{\text{avg}} \le X$ (0 incremental shares) |
| Fraction of Year Outstanding | $f_y$ | `0.10` | `1.00` | `0.05` | `1.00` | $0 < f_y \le 1$ |
| Convertible Preferred Shares / Ratio | $N_{cp},\, k_p$ | `0,\, 1` | `100000,\, 10` | `1000,\, 0.5` | `20000,\, 5` | Per-share dividend $d_p$ |
| Convertible Debt Par / Coupon / Tax / Ratio | $F_d,\, c,\, t,\, N_{\text{new}}$ | `0,\, 0,\, 0,\, 0` | `500000,\, 0.15,\, 0.50,\, 100000` | `10000,\, 0.005,\, 0.01,\, 1000` | `50000,\, 0.06,\, 0.30,\, 10000` | Incremental EPS $= c F_d (1-t)/N_{\text{new}}$ |

#### Key Visual Intuition
- **Options (Treasury Stock) Curve:** Plots **Diluted EPS vs. Average Market Price $P_{\text{avg}}$**, showing the **flat ceiling at Basic EPS for $P_{\text{avg}} \le X$** (out-of-the-money, 0 dilution), followed by the **concave downward drop** approaching the asymptote $\text{NI} / (N_w + N_{\text{opt}} f_y)$ as $P_{\text{avg}} \to \infty$ (because buyback shares $N_{\text{opt}} X / P_{\text{avg}} \to 0$).
- **Convertibles Antidilution Boundary:** Plots **Tentative Diluted EPS vs. Conversion Shares**, clearly intersecting the horizontal **Basic EPS line** at the exact breakeven conversion ratio ($k^* = \text{Added Numerator} / \text{Basic EPS}$). Shades the **Dilutive** zone vs. **Antidilutive (Excluded — capped at Basic EPS)** zone!
- **Numerator/Denominator Waterfall (Combined Mode):** Ranks each instrument by incremental EPS (lowest first) to show sequential addition into Diluted EPS until the next security exceeds running EPS.

#### Worked Examples (Vitest Ground Truth)
1. **LM 2 Example 9 & 10 — Angler Products Basic EPS + 2-for-1 Split (PDF p. 83 / Curr. p. 71):**
   - *Inputs:* NI `$2,500,000`, Pref Div `$200,000`, Shares: `1M` (Jan 1), `+200k` (Apr 1), `−100k` (Oct 1).
   - *Expected:* Wtd avg shares **`1,125,000`**, Basic EPS **`$2.04`**. With 2-for-1 split (Dec 1): **`2,250,000`** shares, Basic EPS **`$1.02`**.
2. **LM 2 Example 11 & 15 — Bright-Warm / Dim-Cool Convertible Preferred (PDF pp. 84–85, 89–90 / Curr. pp. 72–73, 77–78):**
   - *Inputs:* NI `$1,750,000`, Common `500,000`, `20,000` conv. preferred (`$10`/sh = `$200,000` div).
   - *Expected:* Basic EPS **`$3.10`**. At 5:1 (`100k` new shares, Ex. 11): Diluted **`$2.92`** (`$1.75M / 600k`). At 3:1 (`60k` new shares, Ex. 15): Tentative `$3.13 > $3.10` → **antidilutive**, reported Diluted EPS **`$3.10`**.
3. **LM 2 Example 12 — Oppnox Convertible Debt (PDF p. 86 / Curr. p. 74):**
   - *Inputs:* NI `$750,000`, `690,000` common, `$50,000` of `6%` conv. bonds (`$3,000` int.), `10,000` shares, tax `30%`.
   - *Expected:* After-tax interest **`$2,100`**, Basic **`$1.09`**, Diluted **`$1.07`** (`$752,100 / 700,000`).
4. **LM 2 Example 13 & 14 — Hihotech Treasury Stock / IFRS Options (PDF pp. 87–88 / Curr. pp. 75–76):**
   - *Inputs:* NI `$2,300,000`, `800,000` common, `30,000` options @ `$35`, avg market `$55`.
   - *Expected:* Proceeds **`$1,050,000`**, Repurchased **`19,091`**, Incremental **`10,909`**, Basic **`$2.88`**, Diluted **`$2.84`** (`$2.3M / 810,909`).
5. **LM 2 Practice Problem Q10 — Calvan Water (PDF p. 98 / Curr. p. 86):**
   - *Expected:* `(12M − 0.8M) / (2M + 100k − 80k)` = **`$5.54`**.

---

## Learning Module 3: Analyzing Balance Sheets

- **PDF Pages:** 103–134 (Curriculum pp. 91–122)
- **Status:** Net-new (`0` live). Covers identifiable intangibles (IFRS vs. US GAAP development costs), goodwill computation & impairment significance, financial instrument measurement (Amortized Cost vs. FVOCI vs. FVPL — Exhibit 5), bond discount amortization, vertical common-size balance sheet, and liquidity/solvency ratios (Exhibit 13).
- **Grouping Strategy:**
  - IFRS vs. US GAAP internal R&D capitalization (Alpha Inc.) → integrated into **Visualizer #1** & **#6**.
  - Goodwill computation & impairment magnitude (Safeway, SAP/Apple) → integrated into **Visualizer #6**.
  - Common-size balance sheet & liquidity/solvency ratios (Exhibit 13, SAP, PP 12–15) → integrated into **Visualizer #10**.
  - **Marketable Securities Classification Matrix (Exhibit 5, PDF pp. 113–114):** Simple accounting-bucket difference (`Amortized Cost` vs. `FVOCI` → AOCI vs. `FVPL` → P&L on €100M bond with €2M unrealized gain); noted below as an optional lightweight toggle/reference card rather than a standalone page.
    - *Reference Ground Truth (Exhibit 5):* €100M bond, 5% semiannual coupon (€2.5M), +€2M unrealized gain (ignoring taxes): Amortized Cost (`P&L €2.5M, Assets €102.5M, RE €2.5M, AOCI €0`); FVOCI (`P&L €2.5M, Assets €104.5M, RE €2.5M, AOCI €2.0M`); FVPL (`P&L €4.5M, Assets €104.5M, RE €4.5M, AOCI €0`).
    - *Alpha Inc. R&D (PDF pp. 106–107):* Project 1 Research → `€0` both; Project 2 Development → IFRS `€1,410k` (`620 + 320 + 470`, excl. `€36k` admin), US GAAP `€0`.

---

## Learning Module 4: Analyzing Statements of Cash Flows I

- **PDF Pages:** 135–166 (Curriculum pp. 123–154)
- **Status:** Net-new (`0` live). Rich set of balance-sheet-to-cash-flow T-account bridges, Direct-method CFO equations, Indirect-method reconciliation, Indirect-to-Direct 3-step conversion, CFI PP&E roll-forward / gain-loss on sale, and CFF financing/dividends bridges. Grouped cohesively with LM 5 into **Visualizer #4**.

## Learning Module 5: Analyzing Statements of Cash Flows II

- **PDF Pages:** 167–184 (Curriculum pp. 155–172)
- **Status:** Net-new (`0` live). Covers two Common-Size Cash Flow methods (% of Total Inflows/Outflows & % of Net Revenue), **FCFF** (from NI and from CFO), **FCFE** (from CFO), and 11 Cash Flow Ratios (5 Performance + 6 Coverage). Grouped with LM 4 into **Visualizer #4**.

### Visualizer 3: Depreciation Methods, Asset Age Decomposition & Derecognition Lab

*(Placed in Batch 1 alongside LM 2 & LM 7/10 because LM 2 KC Q6, LM 7 Ex. 4 & 6, and LM 10 Ex. 19–23 form one cohesive fixed-asset lifecycle framework.)*

- **Proposed `id`:** `fsa-depreciation-asset-life`
- **Proposed `slug`:** `depreciation-asset-life`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(paired 2D curves over asset age $t = 1 \dots L$: Annual Depreciation & Operating Profit Margin across SL/DDB/UoP, Net Book Value decay vs. salvage floor, plus horizontal stacked Age + Remaining Life = Total Useful Life peer bars; heatmap/3D not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts — LM 2 p. 67, LM 7 pp. 230, 239–242, LM 10 pp. 366–369)
- **Depreciation Schedules** *(LM 10 Exhibits 19–23, PDF pp. 366–370 / Curr. pp. 354–358)*:
  $$\text{SL: } D_t = \frac{C - S}{L}$$
  $$\text{DDB: } D_t = \min\!\left(\text{BV}_{t-1} \cdot \frac{2}{L},\; \max(0,\; \text{BV}_{t-1} - S)\right), \qquad \text{BV}_0 = C$$
  $$\text{UoP: } D_t = U_t \cdot \frac{C - S}{U_{\text{total}}}$$
- **Derecognition (Gain/Loss on Sale)** *(LM 7 Ex. 4, PDF p. 230 / Curr. p. 218)*:
  $$\text{Carrying Amount} = C - \text{Accum. Depr.}, \qquad \text{Gain (Loss)} = \text{Sale Proceeds} - \text{Carrying Amount}$$
- **Asset Life / Age Decomposition** *(assumes SL, 0 salvage, cost model; LM 2 KC Q6 PDF p. 67, LM 7 Ex. 6 PDF pp. 239–242 / Curr. pp. 227–230)*:
  $$\text{Total Useful Life} = \frac{\text{Historical Cost (ex-Land)}}{\text{Annual Depr. Exp.}} = \underbrace{\frac{\text{Accum. Depr.}}{\text{Annual Depr. Exp.}}}_{\text{Estimated Age}} + \underbrace{\frac{\text{Net PP\&E}}{\text{Annual Depr. Exp.}}}_{\text{Remaining Useful Life}}$$
  $$\text{\% Useful Life Passed} = \frac{\text{Accum. Depr.}}{\text{Historical Cost (ex-Land)}}, \qquad \text{Fixed Asset Turnover} = \frac{\text{Total Revenues}}{\text{Average Net PP\&E}}, \qquad \text{Reinvestment} = \frac{\text{CapEx}}{\text{Annual Depr. Exp.}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Historical Cost (Asset) | $C$ | `100` | `5000` | `50` | `1000` | Thousands (`$1,000k = $1M`) |
| Salvage Value (% of Cost) | $s\%$ | `0.00` | `0.30` | `0.05` | `0.00` | $S = s\% \cdot C < C$ |
| Estimated Useful Life (Yrs) | $L$ | `3` | `15` | `1` | `10` | Integer $\ge 3$ |
| Annual Revenue / Cash OpEx | $\text{Rev},\, \text{OpEx}$ | `100,\, 0` | `2000,\, 1500` | `50,\, 50` | `500,\, 200` | Gives EBITDA $= \text{Rev} - \text{OpEx}$ |
| Sale Year & Proceeds | $t_{\text{sale}},\, P_{\text{sale}}$ | `1,\, 0` | `L,\, C` | `1,\, 25` | `3,\, 650` | Computes live Gain/Loss vs. BV under each method |
| Life Estimate Override (Manipulation) | $L_{\text{alt}}$ | `3` | `20` | `1` | `10` | Shows LM 10 earnings-management delta vs. baseline $L$ |

#### Key Visual Intuition
- Overlays **SL**, **DDB**, and **UoP** annual depreciation curves and resulting **Operating Profit Margin (%)** trajectories, spotlighting the **crossover year** where accelerated DDB drops below SL (causing late-life margin inflation!).
- Shows the **salvage-value floor** clamping DDB in the final year(s) (contrasting Ex. 19 `$0` salvage vs. Ex. 22 `$100k` salvage).
- Peer **Asset-Age Stacked Bar** view (Orange vs. BCE vs. Verizon, LM 7 Ex. 6) visualizes `Age` + `Remaining Life` = `Total Useful Life` alongside `CapEx / Depr` reinvestment flags (`< 100%` warns of aging/underinvestment).

#### Worked Examples (Vitest Ground Truth)
1. **LM 10 Exhibits 19–21 & 22–23 — SL vs. DDB vs. UoP (PDF pp. 366–370 / Curr. pp. 354–358):**
   - *Ex. 22 (5 yrs, `$1M` cost, 10% salvage `$100k`, 400k total units: 100k/90k/80k/70k/60k):* SL **`$180k/yr`**; DDB (40%) **`$400k, $240k, $144k, $86.4k, $29.6k`** (sum `$900k`); UoP (`$2.25/unit`) **`$225k, $202.5k, $180k, $157.5k, $135k`** (sum `$900k`).
   - *Ex. 19 (10 yrs, `$1M` cost, `$0` salvage, `$500k` rev, `$200k` opex):* SL depr `$100k/yr`, OPM **`40.0%`**; DDB Yr 1 `$200k` (OPM **`20.0%`**), Yr 9 `$33,554` (OPM **`53.3%`**).
2. **LM 7 Example 6 — Orange, BCE, Verizon 2017 (PDF pp. 240–242 / Curr. pp. 228–230):**
   - *Verizon (USD M, Gross PP&E `246,498`, Land `806` → ex-land `245,692`, Accum. Depr. `157,930`, End Net `88,568`, Beg Net `84,751`, Rev `126,034`, Depr `14,741`, CapEx `17,247`):* Total life **`16.7 yrs`**, Age **`10.7 yrs`**, Remaining **`6.0 yrs`**, % passed **`64%`**, CapEx/Depr **`120%`**, FAT **`1.5`**.
3. **LM 7 Example 4 — Moussilauke Diners Derecognition (PDF pp. 230–231 / Curr. pp. 218–219):**
   - *Inputs:* Cost `$5.1M`, Accum. Depr. `$3.2M`, Proceeds `$3.1M` → BV `$1.9M`, **Gain = `$1.2M`**.
4. **LM 2 KC Q6 & LM 7 PP 7 — AMRC Remaining Useful Life (PDF pp. 67, 250 / Curr. pp. 55, 238):**
   - *Inputs:* Gross P&E ex-land `€6,000M`, Accum. Depr. `€1,850M`, Depr. Exp. `€200M` → **`20.75 years`**.

---

### Visualizer 4: Direct/Indirect Cash Flow Bridge, Free Cash Flow (FCFF/FCFE) & Coverage Lab

- **Proposed `id`:** `fsa-cash-flow-bridge-fcf`
- **Proposed `slug`:** `cash-flow-bridge-fcf`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(waterfall bridge from NI → Indirect CFO ↔ Direct CFO receipts/payments → FCFF & FCFE, plus horizontal common-size % bars and cash flow ratio bullet gauges; neither heatmap nor 3D surface is justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation — LM 4 pp. 138–157, LM 5 pp. 173–181)
- **Statement Linkages & Retained Earnings** *(LM 4, PDF pp. 138–139, 157 / Curr. pp. 126–127, 145)*:
  $$\text{Ending Cash} = \text{Beginning Cash} + \text{CFO} + \text{CFI} + \text{CFF}, \qquad \text{Dividends Paid} = \text{Beg. RE} + \text{NI} - \text{End. RE}$$
- **Direct-Method CFO Components** *(LM 4, PDF pp. 144–149 / Curr. pp. 132–137)*:
  $$\text{Cash from Customers} = \text{Revenue} - \Delta\text{AR} \; (+ \Delta\text{Deferred Revenue})$$
  $$\text{Cash Paid to Suppliers} = \text{COGS} + \Delta\text{Inventory} - \Delta\text{AP}$$
  $$\text{Cash Paid to Employees} = \text{Salary \& Wage Exp.} - \Delta\text{Salary \& Wage Payable}$$
  $$\text{Cash Paid for Other OpEx} = \text{Other OpEx} + \Delta\text{Prepaid Exp.} - \Delta\text{Other Accrued Liab.}$$
  $$\text{Cash Paid for Interest} = \text{Interest Exp.} - \Delta\text{Interest Payable}, \qquad \text{Cash Paid for Taxes} = \text{Tax Exp.} - \Delta\text{Tax Payable}$$
- **Indirect-Method CFO** *(LM 4, PDF pp. 150–152 / Curr. pp. 138–140)*:
  $$\text{CFO} = \text{NI} + \text{NCC} - \text{Non-op. Gains} + \text{Non-op. Losses} - \Delta\text{Curr. Op. Assets} + \Delta\text{Curr. Op. Liab.}$$
- **CFI PP&E Roll-Forward & Equipment Sale Proceeds** *(LM 4, PDF pp. 154–155 / Curr. pp. 142–143)*:
  $$\text{Cost Sold} = \text{Beg. Equip.} + \text{CapEx} - \text{End. Equip.}, \qquad \text{AD Sold} = \text{Beg. AD} + \text{Depr. Exp.} - \text{End. AD}$$
  $$\text{Cash Received on Sale} = (\text{Cost Sold} - \text{AD Sold}) + \text{Gain (or } - \text{Loss)}$$
- **Free Cash Flow Measures** *(LM 5, PDF pp. 178–179 / Curr. pp. 166–167)*:
  $$\text{FCFF} = \text{NI} + \text{NCC} + \text{Int}(1 - \text{Tax rate}) - \text{FCInv} - \text{WCInv}$$
  $$\text{FCFF} = \text{CFO} + \text{Int}(1 - \text{Tax rate}) - \text{FCInv}$$
  $$\text{FCFE} = \text{CFO} - \text{FCInv} + \text{Net borrowing}$$
  *(IFRS note: if interest paid is classified in CFF, do NOT add back $\text{Int}(1-\text{Tax rate})$ to CFO; LM 5 Ex. 7 uses **cash interest paid** and **net CapEx**.)*
- **Cash Flow Performance & Coverage Ratios** *(LM 5 Exhibit 9, PDF pp. 180–181 / Curr. pp. 168–169)*:
  $$\text{CF-to-Rev} = \frac{\text{CFO}}{\text{Net revenue}}, \quad \text{Cash ROA} = \frac{\text{CFO}}{\text{Avg. TA}}, \quad \text{Cash ROE} = \frac{\text{CFO}}{\text{Avg. SE}}, \quad \text{Cash-to-Income} = \frac{\text{CFO}}{\text{Op. Inc.}}$$
  $$\text{Debt Cov.} = \frac{\text{CFO}}{\text{Total debt}}, \quad \text{Int. Cov.} = \frac{\text{CFO} + \text{Int. paid} + \text{Taxes paid}}{\text{Int. paid}}, \quad \text{Reinv.} = \frac{\text{CFO}}{\text{CapEx}}, \quad \text{Div. Pmt.} = \frac{\text{CFO}}{\text{Div. paid}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| View Mode | — | discrete | discrete | discrete | `'indirect-to-fcf'` | `'indirect-to-fcf'`, `'direct-cfo'`, `'common-size-ratios'` |
| Revenue / COGS / NI | $\text{Rev}, \text{COGS}, \text{NI}$ | `1000` | `50000` | `100` | `23598, 11456, 2210` | Default = Acme Corp. (LM 4/5) |
| Depr. Exp. / Gain on Sale | $D, G$ | `0, -1000` | `5000, 1000` | `10, 5` | `1052, 205` | Non-cash add-back & non-op. deduction |
| $\Delta\text{AR}, \Delta\text{Inv}, \Delta\text{AP}$ | — | `-3000` | `3000` | `10` | `+55, +707, +263` | Working capital cash adjustments (incl. AP stretching!) |
| Net CapEx ($\text{FCInv}$) | $\text{FCInv}$ | `0` | `5000` | `10` | `538` | Gross CapEx `1,300` − Sale Proceeds `762` = `538` |
| Cash Interest Paid & Tax Rate | $\text{Int}, t$ | `0, 0.0` | `2000, 0.50` | `5, 0.01` | `258, 0.34` | Used in $\text{Int}(1-t)$ add-back |
| Net Borrowing (Repayment) | $\Delta D$ | `-3000` | `3000` | `10` | `-500` | Negative = net debt repayment |
| IFRS Classification Toggle | — | discrete | discrete | discrete | `'us-gaap'` | Reclassifies Interest Paid CFO ↔ CFF (shows CFO/NI jump!) |

#### Key Visual Intuition
- **Waterfall Bridge:** Steps visually from `NI` → `+Depr` → `−Gain` → `±ΔWC` → **`CFO`** → `+Int(1−t)` → `−FCInv` → **`FCFF`** → `−Int(1−t)` → `+Net Borrowing` → **`FCFE`**, with color-coded inflow/outflow bars.
- **Direct vs. Indirect Equivalence:** Side-by-side totals prove both methods hit the exact same `CFO` dollar amount down to the penny.
- **Quality & Manipulation Warning (LM 10 integration):** Includes a live `CFO / NI` quality gauge (`< 1.0` flags accrual-heavy earnings) and an IFRS vs. US GAAP interest-paid toggle mirroring Norse Energy (LM 10 Ex. 25, CFO flips `+5.30` vs. `−8.40`) and AP stretching (LM 10 Ex. 24).

#### Worked Examples (Vitest Ground Truth)
1. **LM 4 & LM 5 Running Case — Acme Corporation 2018 (PDF pp. 143–157, 174–180 / Curr. pp. 131–145, 162–168):**
   - *Direct CFO (Ex. 11–23):* Customers `23,543`, Suppliers `(11,900)`, Employees `(4,113)`, Other OpEx `(3,532)`, Interest `(258)`, Taxes `(1,134)` → **CFO = `USD2,606`**.
   - *Indirect CFO (Ex. 25):* `2,210 + 1,052 − 205 − 55 − 707 + 23 + 263 + 10 − 12 + 5 + 22` = **`USD2,606`**.
   - *CFI (Ex. 27–29):* Cost sold `1,057`, AD sold `500`, BV sold `557`, Sale proceeds `762`, CapEx `(1,300)` → **CFI = `(USD538)`**.
   - *CFF (Ex. 32):* Debt `(500)`, Stock `(600)`, Dividends `2,876 + 2,210 − 3,966 = (1,120)` → **CFF = `(USD2,220)`** *(Note: PDF p. 173 prints typo `(2,120)` — use `(2,220)`)*.
   - *FCFF (LM 5 Ex. 7):* Tax rate `1,139 / 3,349 = 0.34`; `2,606 + 258×(1 − 0.34) − 538` = **`USD2,238`**.
   - *FCFE (LM 5 Ex. 8):* `2,606 − 538 − 500` = **`USD1,568`**.
   - *Common-Size % Net Revenue (`23,598`, Ex. 5):* CFO **`11.04%`**, CFI **`(2.28)%`**, CFF **`(9.41)%`**, Net ΔCash **`(0.64)%`**.
2. **LM 4 CFI Q1 & Q2 — Copper Inc. / Silverago Inc. (PDF pp. 155–156 / Curr. pp. 143–144):**
   - *Copper:* Gain `12M`, Depr `8M`, CapEx `15M`, Eq `100→109`, AD `30→36` → Proceeds **`USD16M`**.
   - *Silverago:* Loss `2M`, Depr `8M`, CapEx `10M`, Eq `100→105`, AD `40→46` → Proceeds **`USD1M`**.

---

## Learning Module 6: Analysis of Inventories

- **PDF Pages:** 185–220 (Curriculum pp. 173–208)
- **Status:** Net-new (`0` live). Covers lower of cost and NRV (IFRS) vs. lower of cost and market (US GAAP LIFO/retail), write-downs & reversals, multi-year inflation/deflation LIFO vs. FIFO compounding (Ex. 3), inventory ratios (turnover, DOH, GPM), and **LIFO reserve / LIFO-to-FIFO analyst conversion** (in Practice Problems & Solutions, PDF pp. 218–219).

### Visualizer 5: Inventory Valuation — LIFO vs. FIFO, Inflation Divergence & NRV Write-Downs

- **Proposed `id`:** `fsa-inventory-lifo-fifo-inflation`
- **Proposed `slug`:** `inventory-lifo-fifo-inflation`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D multi-year divergence curves for Ending Inventory, Cumulative Gross Profit, Inventory Turnover & LIFO Reserve under inflation/deflation + NRV ceiling/corridor/floor bar diagram; `heatmap-2d` is justified for `(Inflation Rate π, Unit Growth g)` 5-year Inventory Turnover gap or LIFO Reserve growth; `surface-3d` not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts — LM 6 pp. 187–202, 218–219; LM 10 Ex. 6)
- **IFRS Lower of Cost and NRV** *(LM 6, PDF pp. 187–188 / Curr. pp. 175–176)*:
  $$\text{Carrying Amount}_{\text{IFRS}} = \min(\text{Cost},\; \text{NRV}), \qquad \text{NRV} = \text{Est. Selling Price} - \text{Est. Costs to Complete \& Sell}$$
  *(Reversals allowed up to original write-down; reduces COGS.)*
- **US GAAP Lower of Cost and Market (LIFO / Retail)** *(LM 6, PDF p. 187 / Curr. p. 175)*:
  $$\text{Market} = \text{median}\!\left(\text{Replacement Cost},\; \text{NRV},\; \text{NRV} - \text{Normal Profit Margin}\right)$$
  $$\text{Carrying Amount}_{\text{US GAAP LIFO}} = \min(\text{Cost},\; \text{Market}) \qquad \text{(no reversals permitted)}$$
- **Write-Down / Allowance Adjustment** *(LM 6 Ex. 2, PDF pp. 191–192 / Curr. pp. 179–180)*:
  $$\text{Inv}_{\text{w/o allow.}} = \text{Inv}_{\text{net}} + \text{Allow.}, \quad \text{COGS}_{\text{w/o allow.}} = \text{COGS}_{\text{rep.}} - \Delta\text{Allow.}, \quad \text{NI}_{\text{w/o allow.}} = \text{NI}_{\text{rep.}} + \Delta\text{Allow.}\,(1 - t)$$
- **Inflation Growth Model (Multi-Year, Constant Base Units)** *(LM 6 Ex. 3, PDF p. 195 / Curr. p. 183)*:
  $$\text{Sales}_X = (Q_1 P_1)(1+g)^{X-1}(1+\pi)^{X-1}, \qquad \text{COGS}_X = \text{Inv}_{X-1} + \text{Purchases}_X - \text{Inv}_X$$
  $$\text{LIFO: } \text{End Inv}_X = Q_{\text{base}} c_1; \qquad \text{FIFO: } \text{End Inv}_X = Q_{\text{base}} c_1 (1+\pi)^{X-1}$$
- **LIFO-to-FIFO Conversion Equations** *(LM 6 PP 22, 29, 30 Sol., PDF pp. 218–219 / Curr. pp. 206–207)*:
  $$\text{Ending Inventory}_{\text{FIFO}} = \text{Ending Inventory}_{\text{LIFO}} + \text{LIFO Reserve}$$
  $$\text{COGS}_{\text{FIFO}} = \text{COGS}_{\text{LIFO}} - \Delta(\text{LIFO Reserve})$$
  $$\text{COGS}_{\text{adj}} = \text{COGS}_{\text{LIFO}} - \text{Write-down charges} - \Delta(\text{LIFO Reserve})$$
- **Inventory Ratios** *(LM 6 Ex. 2–4, PDF pp. 192–193, 201–202)*:
  $$\text{Inventory Turnover} = \frac{\text{Cost of Sales}}{\text{Average Inventory}}, \qquad \text{DOH} = \frac{365}{\text{Inventory Turnover}}, \qquad \text{GPM} = \frac{\text{Gross Profit}}{\text{Net Sales}}$$
- **Weighted-Average Cost Flow** *(LM 10 Ex. 6, PDF pp. 360–361 / Curr. pp. 348–349)*:
  $$\text{WAC per Unit} = \frac{\text{Cost of Goods Available for Sale}}{\text{Total Units Available}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'lifo-fifo-inflation'` | `'lifo-fifo-inflation'`, `'lifo-reserve-conv'`, `'nrv-lcm-corridor'`, `'fifo-vs-wac'` |
| Base Units Sold & Base Inv | $Q_1,\, Q_{\text{base}}$ | `1000,\, 200` | `50000,\, 20000` | `500,\, 100` | `20000,\, 2000` | Default = LM 6 Ex. 3 |
| Unit Price & Unit Cost (Yr 1) | $P_1,\, c_1$ | `5,\, 1` | `100,\, 80` | `1,\, 0.5` | `15,\, 8` | $P_1 > c_1$ |
| Annual Unit Growth Rate | $g$ | `-0.15` | `0.30` | `0.01` | `0.10` | Decimal (`0.10` = +10%) |
| Annual Price/Cost Inflation | $\pi$ | `-0.10` | `0.20` | `0.01` | `0.04` | **Negative $\pi$ flips LIFO vs. FIFO ranking (deflation!)** |
| LIFO Liquidation Shock (Units) | $\Delta Q_{\text{liq}}$ | `0` | $Q_{\text{base}}$ | `100` | `0` | Consumes base layer → artificially spikes GP & drops Reserve |
| NRV / Normal Profit / Repl. Cost | — | `1` | `10` | `0.05` | `4.9, 0.5, 4.7` | Corridor mode: compares IFRS vs. US GAAP LIFO carrying value & reversal |

#### Key Visual Intuition
- **Inflation vs. Deflation Flip:** As $\pi$ crosses `0%`, the **Ending Inventory**, **COGS**, **Inventory Turnover**, and **GPM** curves invert cleanly — visually locking in the classic CFA exam table (`LIFO` gives higher COGS, lower tax/NI, higher Turnover under inflation; exact opposite under deflation).
- **LIFO Liquidation Spike:** Triggering $\Delta Q_{\text{liq}} > 0$ visibly releases the stale $c_1$ base layer into COGS, spiking Gross Profit and shrinking the LIFO Reserve.
- **US GAAP LCM Corridor Diagram:** Horizontal caliper showing `Ceiling = NRV`, `Floor = NRV − Normal Profit Margin`, and `Replacement Cost` clamped between them, then `min(Cost, Market)` vs. IFRS `min(Cost, NRV)` — including the asymmetric **reversal cap** on rebound.

#### Worked Examples (Vitest Ground Truth)
1. **LM 6 Example 3 — Company L (LIFO) vs. Company F (FIFO), 5 Years (PDF pp. 194–196 / Curr. pp. 182–184):**
   - *Inputs:* Yr 1 `20,000` units @ `$15`, cost `$8`, base inv `2,000` units, `g = 10%`, `π = 4%`.
   - *Expected (Yr 5, using **ending** inventory for turnover as in Ex. 3):*
     - **LIFO:** End Inv **`$16,000`**, Sales `$513,837`, COGS `$274,046`, GP `$239,791`, Inv Turnover **`17.1`**, GPM **`46.7%`**.
     - **FIFO:** End Inv **`$18,718`**, COGS `$273,326`, GP `$240,511`, Inv Turnover **`14.6`**, GPM **`46.8%`**.
2. **LM 6 Example 1 — Hatsumei Write-Down & Reversal (PDF p. 188 / Curr. p. 176):**
   - *Inputs:* 2017 Cost `€5.2M`, NRV `€4.9M`, Repl. Cost `€4.7M` (above floor); 2018 NRV rebounds `+€0.5M`.
   - *Expected:* IFRS: 2017 write-down **`€0.3M`** (`→ €4.9M`), 2018 reversal capped **`€0.3M`**. US GAAP LIFO: 2017 write-down **`€0.5M`** (`→ €4.7M`), 2018 **`€0` reversal**.
3. **LM 6 PP 22 — Crux Corp. LIFO→FIFO & Allowance Removal (PDF p. 218 / Curr. p. 206):**
   - *Inputs:* COGS `3,120`, write-down `13`, LIFO reserve `72 (2017) → 55 (2018)`, gross inv `465 → 480`.
   - *Expected:* Adjusted COGS **`3,124`**, Avg FIFO inv **`536`**, Adjusted Inv Turnover **`5.83`**.
4. **LM 6 PP 29–30 — ZP Corp. (PDF p. 219 / Curr. p. 207):**
   - *Expected:* 2017 FIFO Inv `608,572 + 10,120` = **`JPY618,692M`**; 2018 Inv Turnover reported **`10.63`** vs. FIFO **`10.34`**.
5. **LM 10 Example 6 — FIFO vs. Weighted-Average (PDF pp. 360–361 / Curr. pp. 348–349):**
   - *Inputs:* 5 lots × 5 units (`$100, $150, $180, $200, $240`; COGAS `$4,350`), sell 20 @ `$250` (`$5,000`).
   - *Expected:* FIFO End Inv `$1,200`, COGS `$3,150`, GP **`$1,850` (`37.0%`)**; WAC (`$174/unit`) End Inv `$870`, COGS `$3,480`, GP **`$1,520` (`30.4%`)**.

---

## Learning Module 7: Analysis of Long-Term Assets

- **PDF Pages:** 221–252 (Curriculum pp. 209–240)
- **Status:** Net-new (`0` live). Covers intangible asset acquisition (incl. goodwill in business combinations), **IFRS single-step vs. US GAAP two-step impairment tests**, reversals, derecognition gain/loss, goodwill sensitivity disclosures (Orange SA Note 7.4), and asset-age/turnover/reinvestment ratios. *(Asset-age decomposition & derecognition are in **Visualizer #3**; impairment tests & goodwill sensitivity are in **Visualizer #6** below.)*

### Visualizer 6: IFRS vs. US GAAP Asset Impairment Cliff & Goodwill Sensitivity Comparator

- **Proposed `id`:** `fsa-asset-impairment-comparator`
- **Proposed `slug`:** `asset-impairment-comparator`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D curve plotting Impairment Loss & New Carrying Amount vs. Carrying Value or Cash Flow Factor, dramatically exposing the **US GAAP step-function cliff** vs. IFRS smooth kink! `heatmap-2d` is justified for `(Fair Value, Undiscounted CF)` or `(Discount Rate r, Perpetuity Growth g)` goodwill impairment sensitivity mirroring Orange SA Note 7.4; `surface-3d` not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts — LM 3 p. 110, LM 7 pp. 225–230, 238–239)
- **Goodwill (Acquisition Method)** *(LM 3 PDF p. 110, LM 7 Ex. 1 PDF pp. 225–226)*:
  $$\text{Goodwill} = \text{Purchase Consideration} - (\text{FV}_{\text{Identifiable Assets}} - \text{FV}_{\text{Liabilities}}) - \text{NCI}$$
  *(Negative goodwill → immediate bargain purchase gain in P&L.)*
- **IFRS Single-Step Impairment Test (IAS 36)** *(LM 7, PDF p. 227 / Curr. p. 215)*:
  $$\text{Recoverable Amount} = \max(\text{Fair Value} - \text{Costs to Sell},\; \text{Value in Use})$$
  $$\text{Impairment Loss}_{\text{IFRS}} = \max(0,\; \text{Carrying Amount} - \text{Recoverable Amount})$$
- **US GAAP Two-Step Impairment Test (Held-for-Use PP&E / Finite Intangibles)** *(LM 7, PDF pp. 227–229 / Curr. pp. 215–217)*:
  $$\text{Impairment Loss}_{\text{US GAAP}} = \begin{cases} 0 & \text{if } \text{Carrying Amount} \le \text{Undiscounted Future CFs} \\ \text{Carrying Amount} - \text{Fair Value} & \text{if } \text{Carrying Amount} > \text{Undiscounted Future CFs} \end{cases}$$
- **Held-for-Sale Impairment** *(LM 7, PDF pp. 229–230 / Curr. pp. 217–218)*:
  $$\text{Impairment Loss}_{\text{HFS}} = \max\!\left(0,\; \text{Carrying Amount} - (\text{Fair Value} - \text{Costs to Sell})\right)$$
  *(IFRS allows reversals up to pre-impairment depreciated cost; US GAAP prohibits held-for-use reversals, permits held-for-sale reversals.)*
- **Goodwill Terminal Value Sensitivity (Perpetuity Model)** *(LM 7 Ex. 5 Orange Note 7.4, PDF pp. 237–238 / Curr. pp. 225–226)*:
  $$\text{VIU}_{\text{CGU}} \propto \frac{\text{CF}_1}{r - g} \qquad (r > g)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Carrying Amount | $\text{CA}$ | `5000` | `30000` | `500` | `18000` | Default = LM 7 Ex. 2 (GBP) |
| Undiscounted Future CFs | $\text{CF}_{\text{undisc}}$ | `5000` | `30000` | `500` | `19000` | US GAAP Step-1 trigger threshold |
| Value in Use (PV of CFs) | $\text{VIU}$ | `2000` | `25000` | `500` | `16000` | Guard: $\text{VIU} \le \text{CF}_{\text{undisc}}$ (with `dynamicBounds`) |
| Fair Value | $\text{FV}$ | `2000` | `25000` | `500` | `17000` | $\text{FV} > 0$ |
| Costs to Sell | $\text{CTS}$ | `0` | `5000` | `250` | `2000` | $\text{CTS} \ge 0$, $\text{CTS} < \text{FV}$ |
| Asset Classification | — | discrete | discrete | discrete | `'held-for-use'` | `'held-for-use'`, `'held-for-sale'`, `'reversal-test'`, `'goodwill-sens'` |
| CGU Discount Rate / Growth (Sens. Mode) | $r,\, g$ | `0.04,\, -0.02` | `0.15,\, 0.05` | `0.005,\, 0.005` | `0.08,\, 0.02` | Guard: $r - g \ge 0.01$ |

#### Key Visual Intuition
- **The US GAAP Cliff Discontinuity:** Plotting Impairment Loss against Carrying Amount $\text{CA}$ reveals a **smooth 45° ramp under IFRS** starting at $\text{CA} = \text{Recoverable Amount}$, vs. a **flat `0` line under US GAAP that suddenly jumps straight up** by $\text{CF}_{\text{undisc}} - \text{FV}$ the instant $\text{CA}$ crosses $\text{CF}_{\text{undisc}}$!
- **Three Regime Zones:** Clearly shades (1) *Neither impairs*, (2) *IFRS only impairs* (Ex. 2 Sussex!), and (3) *Both impair — US GAAP loss is typically larger* (Ex. 3 Essex!).
- **Goodwill `(r, g)` Sensitivity Heatmap:** Mirrors real corporate disclosures (Orange SA Note 7.4: `−1% g → −€13.2B`, `+1% r → −€14.6B`) showing nonlinear convexity as $r \to g$.

#### Worked Examples (Vitest Ground Truth)
1. **LM 7 Example 2 — Sussex (IFRS Loss, US GAAP No Loss) (PDF pp. 227–228 / Curr. pp. 215–216):**
   - *Inputs:* $\text{CA} = 18{,}000$, $\text{CF}_{\text{undisc}} = 19{,}000$, $\text{VIU} = 16{,}000$, $\text{FV} = 17{,}000$, $\text{CTS} = 2{,}000$.
   - *Expected:* IFRS Recoverable $= \max(15{,}000, 16{,}000) = 16{,}000 \Rightarrow$ **Loss `GBP 2,000`**, new CA **`16,000`**. US GAAP: $19{,}000 > 18{,}000 \Rightarrow$ **Loss `GBP 0`**, CA **`18,000`**.
2. **LM 7 Example 3 — Essex (Loss Under Both) (PDF pp. 228–229 / Curr. pp. 216–217):**
   - *Inputs:* $\text{CA} = 18{,}000$, $\text{CF}_{\text{undisc}} = 16{,}000$, $\text{VIU} = 14{,}000$, $\text{FV} = 10{,}000$, $\text{CTS} = 2{,}000$.
   - *Expected:* IFRS Recoverable $= \max(8{,}000, 14{,}000) = 14{,}000 \Rightarrow$ **Loss `GBP 4,000`**, new CA **`14,000`**. US GAAP: $16{,}000 < 18{,}000 \Rightarrow$ **Loss `GBP 8,000`**, new CA **`10,000`**.
3. **LM 7 PP 1 — WLP Corp. (IFRS) (PDF p. 250 / Curr. p. 238):**
   - *Inputs:* $\text{CA} = 19.1\text{M}$, $\text{FV} = 16.8\text{M}$, $\text{CTS} = 0.8\text{M}$, $\text{VIU} = 14.5\text{M}$ → **Loss `GBP 3,100,000`**.
4. **LM 7 Exhibit 1 — AB InBev / SABMiller Goodwill Allocation (PDF pp. 225–226 / Curr. pp. 213–214):**
   - *Inputs (USD M):* Assets `63,022`, Liab `27,769`, NCI `6,200`, Purchase consideration `103,136` → Net identifiable `35,253` → **Goodwill = `74,083`**.
5. **LM 10 IFRS vs. US GAAP Impairment Prose Check (PDF p. 341 / Curr. p. 329):**
   - *Inputs:* CA `10M`, FV & Recoverable `6M`, Undiscounted CFs `10M` → IFRS **`4M` loss**, US GAAP **`0`**.

---

## Learning Module 8: Topics in Long-Term Liabilities and Equity

- **PDF Pages:** 253–288 (Curriculum pp. 241–276)
- **Status:** Net-new (`0` live). Richly quantitative for **Lessee & Lessor Lease Accounting** (IFRS finance-only vs. US GAAP finance & operating leases, PV annuity liability, effective-interest amortization, ROU asset divergence, P&L crossover, CFO/CFF split, and EBITDA/asset turnover/CFPS ratio impact).
- **Trivial Arithmetic Identities Noted Inline (Not Separate Visualizers):**
  - **Defined-Benefit Pension Funded Status** *(PDF pp. 266–269, 288)*: $\text{Funded Status} = \text{FV of Plan Assets} - \text{PVDBO}$; IFRS net interest $= \text{Beg. Net Asset/Liab.} \times r_{\text{corp}}$. *(No numeric periodic pension cost worked example in LM 8; Black–Scholes is qualitative only.)*
    - Ground truth: BT Group 2018 (Ex. 5, PDF p. 268): `57,327 − 50,956 = GBP 6,371M` net liability (`29%` of non-current liab.); PP 15 (PDF p. 288): `1.5B − 1.2B = USD 300M` net pension asset.
  - **Share-Based Compensation Straight-Line Vesting** *(PDF pp. 274, 287)*: $\text{Annual Exp.} = \text{Total Unrecognized Cost} \div \text{Remaining Vesting Period}$.
    - Ground truth: Coca-Cola Ex. 6 (`$335M / 1.9 yrs = $176M` in 2022, `$159M` remainder); PP 5 ABC (`18,000 × $20.86 / 3 = $125,160/yr`); PP 6 XYZ (`$630M / 3.2 yrs = $197M/yr`, 2025 remainder `$39M`).

### Visualizer 7: Lease Accounting — IFRS Finance vs. US GAAP Operating Dual-Schedule Lab

- **Proposed `id`:** `fsa-lease-accounting-ifrs-gaap`
- **Proposed `slug`:** `lease-accounting-ifrs-gaap`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `complex` *(effective-interest annuity amortization table + dual IFRS/US GAAP ROU asset tracking + lessor toggle + ratio distortion heatmap)*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D multi-year panel showing (a) Total P&L Expense crossover — front-loaded Finance vs. flat Operating, (b) ROU Asset vs. Lease Liability gap, and (c) CFO vs. CFF cash-outflow split; `heatmap-2d` is justified for `(Discount Rate r, Lease Term n)` Year-1 Expense gap % or Interest/Amortization share; `surface-3d` not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts — LM 8 Examples 2–4, PDF pp. 259–264 / Curr. pp. 247–252)
- **Initial Recognition (PV of Lease Payments, Ordinary Annuity)** *(PDF pp. 259, 286)*:
  $$\text{Lease Liability}_0 = \text{ROU Asset}_0 = \sum_{t=1}^{n} \frac{\text{PMT}}{(1 + r)^t} = \text{PMT} \cdot \frac{1 - (1 + r)^{-n}}{r}$$
- **Finance Lease (IFRS all leases; US GAAP finance lease)** *(PDF pp. 259–260 / Curr. pp. 247–248)*:
  $$\text{Interest Expense}_t = r \cdot \text{Lease Liability}_{t-1}, \qquad \text{Principal}_t = \text{PMT} - \text{Interest Expense}_t$$
  $$\text{ROU Amort.}_t = \frac{\text{ROU Asset}_0}{n}, \qquad \text{Total P\&L Exp.}_t^{\text{Fin}} = \text{Interest Expense}_t + \text{ROU Amort.}_t$$
  $$\text{CFO}_t^{\text{Fin}} = -\text{Interest Expense}_t, \qquad \text{CFF}_t^{\text{Fin}} = -\text{Principal}_t$$
- **US GAAP Operating Lease (Lessee)** *(PDF pp. 260–262 / Curr. pp. 248–250)*:
  $$\text{ROU Amort.}_t^{\text{Op}} = \text{PMT} - \text{Interest Expense}_t = \text{Principal}_t \implies \text{ROU Asset}_t^{\text{Op}} \equiv \text{Lease Liability}_t$$
  $$\text{Total P\&L Exp.}_t^{\text{Op}} = \text{PMT} \text{ (straight-line)}, \qquad \text{CFO}_t^{\text{Op}} = -\text{PMT}, \qquad \text{CFF}_t^{\text{Op}} = 0$$
- **Lessor Accounting (Finance vs. Operating)** *(LM 8 Ex. 4, PDF pp. 263–264 / Curr. pp. 251–252)*:
  $$\text{Fin. Lessor: } \text{Gain}_0 = \text{PV} - \text{Carrying Value}_0, \quad \text{Int. Rev.}_t = r \cdot \text{Lease Rec.}_{t-1}; \qquad \text{Op. Lessor: } \text{Rev.}_t = \text{PMT}, \quad \text{Depr.}_t = \frac{\text{CV}_0}{n}$$
- **Ratio Impacts (Finance vs. Operating)** *(LM 8, PDF p. 263 / Curr. p. 251)*:
  $$\text{EBITDA Margin} = \frac{\text{EBITDA}}{\text{Rev}}, \qquad \text{Asset Turnover} = \frac{\text{Rev}}{\text{Total Assets}}, \qquad \text{CFPS} = \frac{\text{CFO}}{\text{Shares}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Perspective Mode | — | discrete | discrete | discrete | `'lessee'` | `'lessee'` (Ex. 2–3) or `'lessor'` (Ex. 4) |
| Annual Lease Payment (End of Yr) | $\text{PMT}$ | `10000` | `500000` | `5000` | `100000` | Default = Proton Enterprises (EUR) |
| Implicit / Borrowing Rate | $r$ | `0.01` | `0.20` | `0.005` | `0.10` | Decimal (`0.10` = 10%); guard $r > 0$ |
| Lease Term (Years) | $n$ | `2` | `15` | `1` | `5` | Integer $\ge 2$ |
| Lessor Carrying Value Prior to Lease | $\text{CV}_0$ | `50000` | `1000000` | `10000` | `350000` | Lessor mode only; shows upfront gain/loss $\text{PV} - \text{CV}_0$ |
| Lease Classification Probe (`PV / FV`) | $\text{FV}$ | `100000` | `2000000` | `10000` | `400000` | Flags IFRS/US GAAP Finance trigger ($\ge 90\%$ rule of thumb) |

#### Key Visual Intuition
- **Front-Loading Crossover:** Solid **Finance Total P&L Expense** slopes steadily downward from `€113,724` (Y1) to `€84,907` (Y5), crossing *below* the flat dashed **Operating Lease Expense** (`€100,000`) right around mid-lease — proving cumulative expense sums identically to `n × PMT`!
- **ROU Asset vs. Lease Liability Wedge:** Under Finance leases, straight-line ROU declines *faster* than the curved effective-interest Lease Liability, creating a shaded **temporary equity drag** (`ROU < Liability`). Under US GAAP Operating leases, both curves overlap identically!
- **Cash-Flow Reclassification Bars:** Stacked bars show identical total cash outflow `−PMT` every year, split between **CFO (interest)** + **CFF (principal)** for Finance vs. **100% CFO** for Operating — illustrating why Finance leases boost `EBITDA`, `CFO`, and `CFPS`.

#### Worked Examples (Vitest Ground Truth)
1. **LM 8 Examples 2 & 3 — Proton Enterprises Lessee (PDF pp. 259–262 / Curr. pp. 247–250):**
   - *Inputs:* 5-yr lease, `r = 10%`, `PMT = €100,000/yr`.
   - *Expected:* $\text{PV}_0$ = **`€379,079`** (`379,078.68`).
   - *Finance (Y1 / Y2 / Y5):* Int **`€37,908 / €31,699 / €9,091`**; Prin **`€62,092 / €68,301 / €90,909`**; End Liab **`€316,987 / €248,685 / €0`**; Amort **`€75,816/yr`**; End ROU **`€303,263 / €227,447 / €0`**; Total P&L Exp **`€113,724 / €107,515 / €84,907`** *(Note: PDF p. 262 prints typo `(62,902)` in Y1 CFF — correct value is **`(62,092)`**)*.
   - *US GAAP Operating (Y1 / Y2 / Y5):* Lease Exp **`€100,000/yr`**; ROU Amort **`€62,092 / €68,301 / €90,909`**; End ROU `= End Liab`; CFO **`(€100,000)/yr`**, CFF **`€0`**.
2. **LM 8 Example 4 — Proton Enterprises Lessor (PDF pp. 264–265 / Curr. pp. 252–253):**
   - *Inputs:* Prior CV **`€350,000`**, SL 5 yrs (`€70,000/yr`).
   - *Expected:* Upfront Finance Gain = `379,079 − 350,000 =` **`€29,079`**; Finance Int Rev Y1–Y5 = `37,908; 31,699; 24,869; 17,355; 9,091`; Operating Net PP&E Y1 = `280,000`, Rev = `100,000/yr`.
3. **LM 8 PP 13 — Lease Liability PV (PDF p. 286 / Curr. p. 274):** 3 yrs × `€19M`, PV = **`€47,250,188`**.

---

## Learning Module 9: Analysis of Income Taxes

- **PDF Pages:** 289–322 (Curriculum pp. 277–310)
- **Status:** Net-new (`0` live). Covers asset/liability carrying amount vs. tax base matrix (Exhibit 1), DTA/DTL balances, `Income Tax Expense = Taxes Payable + ΔDTL − ΔDTA`, DTA valuation allowance, enacted tax rate change revaluation, effective vs. cash tax rate divergence across growing multi-jurisdiction earnings, and statutory-to-effective tax rate reconciliation waterfalls.

### Visualizer 8: Deferred Tax Assets/Liabilities, Rate-Change Shock & ETR Reconciliation Lab

- **Proposed `id`:** `fsa-deferred-tax-rate-bridge`
- **Proposed `slug`:** `deferred-tax-rate-bridge`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D multi-year curves tracking Book vs. Tax Carrying Amount, the expanding-then-reversing DTL hump, and ETR vs. Cash Tax Rate divergence; plus waterfall chart for Statutory → Effective rate reconciliation; `heatmap-2d` is justified for `(Country B Growth g_B, Deferral %)` or `(Tax Rate Δτ, Temp Diff)` cash-tax vs. ETR gap / net DTL revaluation impact; `surface-3d` not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts — LM 9 pp. 292–309, 317–321)
- **DTA / DTL Creation Matrix** *(LM 9 Exhibit 1, PDF p. 292 / Curr. p. 280)*:
  $$\text{Asset: } \text{CA} > \text{TB} \Rightarrow \text{DTL}, \quad \text{CA} < \text{TB} \Rightarrow \text{DTA}; \qquad \text{Liability: } \text{CA} > \text{TB} \Rightarrow \text{DTA}, \quad \text{CA} < \text{TB} \Rightarrow \text{DTL}$$
- **Deferred Tax Balance & Enacted Rate Revaluation** *(LM 9, PDF pp. 296, 298, 321 / Curr. pp. 284, 286, 309)*:
  $$\text{DTL (or DTA)} = |\text{Carrying Amount} - \text{Tax Base}| \times \tau_{\text{enacted}}$$
  $$\text{Net DTA} = \text{Gross DTA} - \text{Valuation Allowance}$$
- **Income Tax Expense Identity** *(LM 9 QS #2, PDF p. 300 / Curr. p. 288)*:
  $$\text{Income Tax Expense} = \text{Taxes Payable} + \Delta\text{DTL} - \Delta\text{DTA}$$
  $$\text{Taxes Payable} = \text{Taxable Income} \times \tau_{\text{enacted}}$$
- **Effective Tax Rate, Cash Tax Rate & Multi-Jurisdiction Weighted Average** *(LM 9, PDF pp. 302–304, 308 / Curr. pp. 290–292, 296)*:
  $$\text{Effective Tax Rate (ETR)} = \frac{\text{Income Tax Expense}}{\text{Pre-Tax Income}}, \qquad \text{Cash Tax Rate} = \frac{\text{Cash Taxes Paid}}{\text{Pre-Tax Income}}$$
  $$\text{Combined ETR} = \frac{\sum_{i} (\text{PBT}_i \times \tau_i)}{\sum_{i} \text{PBT}_i}$$
- **Implied Pre-Tax Income from Statutory Reconciliation** *(LM 9 QS #6, PDF p. 317 / Curr. p. 305)*:
  $$\text{Pre-Tax Income} = \frac{\text{Expected Tax at Statutory Rate}}{\tau_{\text{statutory}}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'dtl-hump'` | `'dtl-hump'`, `'multi-jurisdiction-etr'`, `'rate-change-va'`, `'jnj-recon'` |
| Asset Cost | $C$ | `5000` | `100000` | `1000` | `20000` | Default = Reston Partners (Ex. 3) |
| Accounting Life / Tax Life (Yrs) | $L_{\text{acct}},\, L_{\text{tax}}$ | `3,\, 2` | `15,\, 15` | `1,\, 1` | `10,\, 7` | $L_{\text{acct}} > L_{\text{tax}} \Rightarrow \text{DTL}$; $L_{\text{acct}} < L_{\text{tax}} \Rightarrow \text{DTA}$ |
| Enacted Tax Rate (Initial / New) | $\tau_0,\, \tau_{\text{new}}$ | `0.05` | `0.50` | `0.01` | `0.30,\, 0.30` | Rate change in Year 3 revalues full temporary diff! |
| DTA Valuation Allowance % | $\text{VA}\%$ | `0.00` | `1.00` | `0.05` | `0.00` | Applies when $\text{DTA} > 0$; raises Income Tax Expense |
| Jurisdiction A & B PBT / Rate / Growth | — | `50, 0.05, -0.05` | `500, 0.50, 0.30` | `10, 0.01, 0.01` | `A:100/40%/0%`, `B:100/10%/15%` | Multi-jurisdiction mode (Ex. 4) |
| Tax Deferral Fraction (Growing B) | $d_B$ | `0.00` | `0.80` | `0.05` | `0.50` | Ongoing deferral keeps Cash Tax Rate *persistently* below ETR |

#### Key Visual Intuition
- **DTL "Hump" Lifecycle:** Plots **Book Carrying Amount** vs. **Tax Base** over $\max(L_{\text{acct}}, L_{\text{tax}})$ years, shading the temporary-difference lens between them. Below it, plots the resulting **DTL balance rising to a peak at Year $L_{\text{tax}}$, then reversing smoothly back to `0` at Year $L_{\text{acct}}$** — immediately illuminating why growing firms never reverse DTLs in aggregate (equity-like treatment!).
- **Enacted Rate Change Shock:** Moving $\tau_{\text{new}} \ne \tau_0$ triggers a sharp **one-time jump in Income Tax Expense** that decouples `ETR` from $\tau_{\text{new}}$ solely in the year of enactment.
- **Growing Multi-Jurisdiction ETR Drift:** Shows `Combined ETR` gliding asymptotically from the simple average (`25%`) toward the lower-tax, faster-growing Country B rate (`10%`), while ongoing deferrals keep `Cash Tax Rate` below `ETR`.

#### Worked Examples (Vitest Ground Truth)
1. **LM 9 Example 3 — Reston Partners 3-Year DTL Schedule (PDF pp. 296–299 / Curr. pp. 284–287):**
   - *Inputs:* Cost `GBP 20,000`, salvage `0`, Acct SL `10 yrs` (`2,000/yr`), Tax SL `7 yrs` (`2,857/yr`), `τ = 30%`, PBT Y1–Y3 = `4,700 / 15,280 / 26,700`.
   - *Expected (Y1 / Y2 / Y3):* Temp diff `857 / 1,714 / 2,571`; DTL **`257 / 514 / 771`** (`ΔDTL = +257/yr`); Taxes Payable **`1,153 / 4,327 / 7,753`**; Tax Expense **`1,410 / 4,584 / 8,010`** (`= 30% × PBT`); PAT **`3,290 / 10,696 / 18,690`**.
2. **LM 9 Example 4 — ABC Multi-Jurisdiction & Deferral (PDF pp. 303–305 / Curr. pp. 291–293):**
   - *Inputs:* Country A `PBT = 100` (`g=0%`, `40%`); Country B `PBT = 100` (`g=15%`, `10%`).
   - *Expected (Y0–Y3):* Total PBT `200, 215, 232, 252`; **ETR = `25%, 24%, 23%, 22%`**; Q2 (one-time 50% deferral in A): Cash tax rate **`15%, 24%, 23%, 22%`**; Q3 (ongoing 50% deferral in B): Cash tax rate **`23%, 24%, 23%, 22%`**.
3. **LM 9 Example 5 — Johnson & Johnson 2021 ETR Reconciliation (PDF p. 306 / Curr. p. 294):**
   - *Expected:* US Statutory `21.0%` + Intl ops `(16.4)%` + US tax on intl `6.7%` + Capital loss `(1.3)%` + SBC `(1.0)%` + TCJA `(0.5)%` + Other `(0.2)%` = **`8.3%`** (`1,898 / 22,776`).
4. **LM 9 QS Walmart FY22 (PDF pp. 307–308):** EBT `18,696M`, Provision `4,756M` (**ETR `25.4%`**), Current tax `5,515M` (**Cash tax rate `29.5%`**).
5. **LM 9 PP 5 — Jamison Corp. (PDF p. 321):** `(2M×0.21 + 0.5M×0.19 + 0.75M×0.30) / 3.25M` = **`22.8%`**.
6. **LM 10 DTA Valuation Allowance Illustration (PDF p. 364):** `€1B NOL × 25% = €250M` Gross DTA; usable `€100M → €25M` Net DTA, **`€225M` Valuation Allowance**.

---

## Learning Module 10: Financial Reporting Quality

- **PDF Pages:** 323–392 (Curriculum pp. 311–380)
- **Status:** **No standalone visualizer / predominantly qualitative module.** Contains **zero displayed equation blocks**, and all 27 Practice Problems (PDF pp. 385–392) are conceptual.
- **Quantitative Illustrations Integrated into Other Volume 4 Visualizers:**
  - **Ex. 6 (FIFO vs. Weighted-Average Cost Flow, PDF pp. 360–361):** integrated into **Visualizer #5** (`fsa-inventory-lifo-fifo-inflation`).
  - **Exhibits 19–23 (SL vs. DDB vs. UoP Depreciation, PDF pp. 366–370):** integrated into **Visualizer #3** (`fsa-depreciation-asset-life`).
  - **Impairment IFRS vs. US GAAP (PDF p. 341):** integrated into **Visualizer #6** (`fsa-asset-impairment-comparator`).
  - **DTA Valuation Allowance (PDF p. 364):** integrated into **Visualizer #8** (`fsa-deferred-tax-rate-bridge`).
  - **AP Stretching & Interest Capitalization / Norse Energy Reclassification (Ex. 24–25, PDF pp. 371–374):** integrated into **Visualizer #4** (`fsa-cash-flow-bridge-fcf`).
- **Additional Minor Arithmetic Illustrations Noted (Not Standalone Visualizers):**
  - **Ex. 4 — Debt Covenant & EPS Threshold Manipulation (PDF pp. 351–352 / Curr. pp. 339–340):**
    - Q1 (ABC Co., min IC = `2.0`): Reported `EBIT 1,200 / Int 600 = 2.00`; after reversing `150` lower depr., Adjusted `1,050 / 600 = 1.75` (breaches covenant).
    - Q2 (DEF Co., consensus EPS = `$2.50`): Reported `NI $3,458,780 / 1,378,000 = $2.51`; removing `+$27,000` premature hardware allocation → Adjusted `$3,431,780 / 1,378,000 = $2.49` (misses consensus).
  - **Ex. 2 (Convatec FY16 Non-GAAP) & Ex. 5 (Groupon 2011 CSOI):** Reconciliation examples demonstrating aggressive add-backs (IFRS EBIT `$154.0M` vs. Adj. EBITDA `$507.6M`; Groupon original CSOI `+$60.6M` vs. revised `−$181.0M`).
  - **Warning-Sign Ratio (`CFO / NI`, PDF p. 380):** consistently `< 1.0` or declining signals poor earnings quality (shown as a live gauge inside **Visualizer #4**).

---

## Learning Module 11: Financial Analysis Techniques

- **PDF Pages:** 393–458 (Curriculum pp. 381–446)
- **Status:** Net-new (`0` live). The quantitative core of Volume 4: Common-size BS/IS (vertical & indexed horizontal), TTM earnings, Activity (9 ratios), Liquidity (5 ratios incl. Defensive Interval & CCC), Solvency (7 ratios incl. Debt/EBITDA & Fixed Charge Coverage), Profitability (9 ratios incl. Operating ROA & ROIC), **2-step / 3-step / 5-step DuPont ROE Decomposition (Equations 1–3)**, and Industry-Specific ratios.

### Visualizer 9: DuPont ROE Decomposition Tree (2-, 3- & 5-Step) & Iso-ROE Leverage Surface

- **Proposed `id`:** `fsa-dupont-roe-decomposition`
- **Proposed `slug`:** `dupont-roe-decomposition`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d`, `surface-3d` *(2D interactive 5-step ROE tree + multi-year/peer variance attribution waterfall; **`heatmap-2d` and `surface-3d` are strongly justified** for the multiplicative nonlinearity of `ROE = (EBIT Margin) × (Asset Turnover) × (Leverage) × (Interest Burden) × (Tax Burden)` across `(EBIT Margin, Financial Leverage)` or `(Net Profit Margin, Total Asset Turnover)` showing iso-ROE hyperbolas and leverage amplification).*

#### Exact LaTeX Formulas (Verbatim CFA Notation — LM 11 Equations 1–3, PDF pp. 439–442 / Curr. pp. 427–430)
- **Equation (1) — 2-Step DuPont Decomposition** *(PDF p. 439 / Curr. p. 427)*:
  $$\text{ROE} = \frac{\text{Net income}}{\text{Average shareholders' equity}} = \frac{\text{Net income}}{\text{Average total assets}} \times \frac{\text{Average total assets}}{\text{Average shareholders' equity}}$$
  $$\text{ROE} = \text{ROA} \times \text{Leverage}$$
- **Equation (2) — 3-Step DuPont Decomposition** *(PDF p. 440 / Curr. p. 428)*:
  $$\text{ROE} = \frac{\text{Net income}}{\text{Revenue}} \times \frac{\text{Revenue}}{\text{Average total assets}} \times \frac{\text{Average total assets}}{\text{Average shareholders' equity}}$$
  $$\text{ROE} = \text{Net profit margin} \times \text{Total asset turnover} \times \text{Leverage}$$
- **Equation (3) — 5-Step Extended DuPont Decomposition** *(PDF p. 441 / Curr. p. 429)*:
  $$\text{ROE} = \frac{\text{Net income}}{\text{EBT}} \times \frac{\text{EBT}}{\text{EBIT}} \times \frac{\text{EBIT}}{\text{Revenue}} \times \frac{\text{Revenue}}{\text{Average total assets}} \times \frac{\text{Average total assets}}{\text{Average shareholders' equity}}$$
  $$\text{ROE} = \text{Tax burden} \times \text{Interest burden} \times \text{EBIT margin} \times \text{Total asset turnover} \times \text{Leverage}$$
  *(Optional 6th split noted on PDF p. 443: $\text{EBIT margin} = \frac{\text{EBIT}}{\text{Operating income}} \times \frac{\text{Operating income}}{\text{Revenue}}$.)*

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Decomposition Depth | — | discrete | discrete | discrete | `'5-step'` | `'2-step'`, `'3-step'`, `'5-step'` |
| Tax Burden ($\text{NI}/\text{EBT}$) | $\text{TB}$ | `0.40` | `1.10` | `0.01` | `0.70` | `TB = 1 − ETR`; default = Anson FY5 |
| Interest Burden ($\text{EBT}/\text{EBIT}$) | $\text{IB}$ | `0.20` | `1.10` | `0.01` | `0.90` | `< 1` for net interest expense |
| EBIT Margin ($\text{EBIT}/\text{Rev}$) | $\text{EM}$ | `-0.10` | `0.40` | `0.005` | `0.0529` | Decimal (`0.0529` = 5.29%) |
| Total Asset Turnover ($\text{Rev}/\text{Avg. TA}$) | $\text{TAT}$ | `0.20` | `4.00` | `0.05` | `1.11` | Strictly $> 0$ |
| Financial Leverage ($\text{Avg. TA}/\text{Avg. SE}$) | $\text{Lev}$ | `1.00` | `6.00` | `0.05` | `1.60` | $\text{Lev} = 1.0 \Rightarrow \text{no liabilities, ROE} = \text{ROA}$ |
| Peer / Baseline Preset Comparison | — | discrete | discrete | discrete | `'anson-vs-clarence'` | `'anson-vs-clarence'`, `'amsterdam-trend'`, `'integra-sa'`, `'co-a-vs-b'` |

#### Key Visual Intuition
- **Interactive DuPont Tree (mirrors Exhibit 34, PDF p. 442):** Live-updating hierarchy linking `Tax Burden × Interest Burden × EBIT Margin → Net Profit Margin`, `NPM × TAT → ROA`, and `ROA × Leverage → ROE`, with color-coded delta chips vs. prior year or peer.
- **Log-Additive Driver Attribution Waterfall:** Since $\ln(\text{ROE}) = \sum \ln(f_i)$, breaks down $\Delta\text{ROE}$ cleanly across the 5 factors to answer the classic CFA question *"Did ROE rise from operations, efficiency, taxes, or leverage?"* (e.g., PP 16 Company A hitting `26.46%` solely by doubling leverage `2 → 4`!).
- **2D/3D Iso-ROE Surface:** Plots `ROE(EBIT Margin, Leverage)` — shows the **tilting plane / fan of rays** crossing `0%` when `EBIT Margin < 0` (leverage magnifies *losses* symmetrically on the negative side!).

#### Worked Examples (Vitest Ground Truth)
1. **LM 11 Exhibits 32–34 & Ex. 14–15 — Anson Industries vs. Clarence Corp. (PDF pp. 439–442 / Curr. pp. 427–430):**
   - *Anson FY5 5-Step (Ex. 34):* `0.70 × 0.90 × 5.29%` (`= NPM 3.33%`) `× 1.11` (`= ROA 3.70%`) `× 1.60` = **`5.92%`**.
   - *Clarence FY5 3-Step:* `4.38% × 1.06` (`= ROA 4.64%`) `× 2.00` = **`9.28%`**.
   - *Anson FY2–FY5 2-Step (Ex. 32):* FY2 `−0.39% × 1.60 = −0.62%`; FY3 `1.05% × 1.54 = 1.62%`; FY4 `1.05% × 1.58 = 1.66%`; FY5 `3.70% × 1.60 = 5.92%`.
2. **LM 11 Ex. 16 — Amsterdam PLC 5-Way Trend (PDF p. 443 / Curr. p. 431):**
   - *2014 → 2017:* `58.96%×97.49%×13.98%×1.44×2.14 =` **`24.72%`** → `60.50%×97.49%×7.56%×0.99×2.15 =` **`9.53%`**.
3. **LM 11 PP 15 — Integra SA (PDF p. 456 / Curr. p. 444):**
   - *FY11:* `0.75 × 0.90 × 10% × 1.40 × 2.00 =` **`18.90%`**. *FY12:* `0.70 × 0.90 × 10% × 1.50 × 2.00 =` **`18.90%`**.
4. **LM 11 PP 16 — Company A vs. B (PDF p. 457 / Curr. p. 445):**
   - *FY15:* A `0.7 × 0.9 × 7% × 1.5 × 4 =` **`26.46%`** vs. B `0.75 × 0.9 × 13% × 1.5 × 2 =` **`26.33%`**.

---

### Visualizer 10: Integrated Financial Ratio Profile — Activity, Liquidity, Solvency & Profitability

- **Proposed `id`:** `fsa-ratio-profile-ccc-solvency`
- **Proposed `slug`:** `ratio-profile-ccc-solvency`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(tabbed 2D diagnostic dashboard: multi-year trend lines + peer comparison dot-plots + CCC timeline + vertical/horizontal common-size stacked bars; heatmap/3D surface not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation — LM 3 Ex. 13, LM 11 Exhibits 17, 22, 25, 27, 36)
- **Common-Size & TTM** *(LM 3 p. 119, LM 11 pp. 406–411)*:
  $$\text{Vert. BS} = \frac{\text{Item}}{\text{Total Assets}}, \quad \text{Vert. IS} = \frac{\text{Item}}{\text{Revenue}}, \quad \text{Indexed} = \frac{\text{Item}_t}{\text{Item}_{\text{base}}}, \quad \text{TTM} = \text{FY}_{t-1} - \text{Interim}_{t-1} + \text{Interim}_t$$
- **Activity Ratios** *(LM 11 Exhibit 17, PDF pp. 417–418 / Curr. pp. 405–406)*:
  $$\text{Inv. TO} = \frac{\text{COGS}}{\text{Avg. Inv.}}, \quad \text{AR TO} = \frac{\text{Rev}}{\text{Avg. AR}}, \quad \text{AP TO} = \frac{\text{COGS}}{\text{Avg. AP}}, \quad \text{DOH/DSO/DPO} = \frac{\text{Days}}{\text{Turnover}}$$
  $$\text{WC TO} = \frac{\text{Rev}}{\text{Avg. WC}}, \quad \text{Fixed Asset TO} = \frac{\text{Rev}}{\text{Avg. Net FA}}, \quad \text{Total Asset TO} = \frac{\text{Rev}}{\text{Avg. TA}}$$
- **Liquidity Ratios** *(LM 11 Exhibit 22, PDF p. 424 / Curr. p. 412)*:
  $$\text{Current} = \frac{\text{CA}}{\text{CL}}, \quad \text{Quick} = \frac{\text{Cash} + \text{ST Mkt. Sec.} + \text{AR}}{\text{CL}}, \quad \text{Cash} = \frac{\text{Cash} + \text{ST Mkt. Sec.}}{\text{CL}}$$
  $$\text{Defensive Interval} = \frac{\text{Cash} + \text{ST Mkt. Sec.} + \text{AR}}{\text{Daily Cash Expenditures}}, \qquad \text{CCC} = \text{DOH} + \text{DSO} - \text{DPO}$$
  where $\text{Daily Cash Expenditures} \approx (\text{COGS} + \text{SG\&A} + \text{R\&D} - \text{Non-cash Exp.}) / \text{Days}$.
- **Solvency Ratios** *(LM 11 Exhibit 25, PDF p. 429 / Curr. p. 417)*:
  $$\text{D/A} = \frac{\text{Total Debt}}{\text{TA}}, \quad \text{D/C} = \frac{\text{Total Debt}}{\text{Total Debt} + \text{SE}}, \quad \text{D/E} = \frac{\text{Total Debt}}{\text{SE}}, \quad \text{Lev} = \frac{\text{Avg. TA}}{\text{Avg. SE}}$$
  $$\text{Debt/EBITDA} = \frac{\text{Total (or Net) Debt}}{\text{EBITDA}}, \quad \text{Int. Cov.} = \frac{\text{EBIT}}{\text{Int. Pmts.}}, \quad \text{Fixed Charge Cov.} = \frac{\text{EBIT} + \text{Lease Pmts.}}{\text{Int. Pmts.} + \text{Lease Pmts.}}$$
- **Profitability Ratios** *(LM 11 Exhibit 27, PDF pp. 432–434 / Curr. pp. 420–422)*:
  $$\text{GPM} = \frac{\text{GP}}{\text{Rev}}, \quad \text{OPM} = \frac{\text{EBIT}}{\text{Rev}}, \quad \text{NPM} = \frac{\text{NI}}{\text{Rev}}, \quad \text{Op. ROA} = \frac{\text{EBIT}}{\text{Avg. TA}}, \quad \text{ROA}_{\text{adj}} = \frac{\text{NI} + \text{Int.}(1 - t)}{\text{Avg. TA}}$$
  $$\text{ROIC} = \frac{\text{EBIT}(1 - \text{ETR})}{\text{Avg. Total ST + LT Debt \& Equity}}, \qquad \text{ROCE} = \frac{\text{NI} - \text{Pref. Div.}}{\text{Avg. Common Equity}}$$
- **Business Risk & Key Industry Ratios** *(LM 11 Ex. 3 & Ex. 36, PDF pp. 404, 444–445)*:
  $$\text{CV} = \frac{\sigma}{\mu}, \qquad \text{Combined Ratio} = \frac{\text{Losses \& Exp.}}{\text{Net Premiums Earned}}, \qquad \text{NIM} = \frac{\text{Net Int. Inc.}}{\text{Interest-Earning Assets}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Ratio Category Tab | — | discrete | discrete | discrete | `'liquidity-ccc'` | `'activity'`, `'liquidity-ccc'`, `'solvency'`, `'profitability'`, `'common-size'` |
| Case Study Preset | — | discrete | discrete | discrete | `'apple-ccc'` | `'apple-ccc'` (Ex. 9), `'eskom-solvency'` (Ex. 11), `'canadian-mfg'` (Ex. 13), `'sap-bs'` (LM 3), `'nat-datacomputer'` (Ex. 10 distress) |
| Inventory / AR / AP Shocks (%) | $\Delta\text{Inv}, \Delta\text{AR}, \Delta\text{AP}$ | `-0.50` | `1.00` | `0.05` | `0.00` | Live stress test on Current vs. Quick, CCC, Turnover |
| Debt / Lease / EBIT Shocks | $\Delta D, L_{\text{pmt}}, \Delta\text{EBIT}$ | `-0.50, 0, -0.50` | `1.00, 500, 0.50` | `0.05, 10, 0.05` | `0, 0, 0` | Live stress test on Fixed Charge Cov., Debt/EBITDA, ROIC |
| Days in Period | — | `360` | `366` | `1` | `365` | Handles 365 vs. 366 leap year convention |

#### Key Visual Intuition
- **Current vs. Quick Divergence (LM 11 Ex. 13):** Visually demonstrates the classic analyst trap where **Current Ratio rises (`1.6 → 2.1`) while Quick Ratio falls (`1.0 → 0.8`)** because obsolete inventory balloons (`DOH: 30 → 55`)!
- **Negative CCC: Efficiency vs. Distress (Apple vs. National Datacomputer):** Contrasts Apple's healthy negative CCC (`−53 → −67 → −76` days from supplier leverage) against National Datacomputer's distress collapse (`+7.88 → −275.54` days as DPO surged to `295` days!).
- **Solvency & Coverage Gauge Ladder:** Highlights how adding lease payments compresses `Fixed Charge Coverage` closer to `1.0x` than plain `Interest Coverage`.

#### Worked Examples (Vitest Ground Truth)
1. **LM 11 Example 9 — Apple CCC FY15–FY17 (PDF pp. 425–426 / Curr. pp. 413–414):**
   - *Expected:* DSO `27 / 28 / 27`, DOH `6 / 6 / 9`, DPO `86 / 101 / 112` → CCC **`(53) / (67) / (76)` days**.
2. **LM 11 Example 6 — Lenovo FY17 Receivables Turnover & DSO (PDF p. 419 / Curr. p. 407):**
   - *Inputs:* Beg AR `4,468,392`, End AR `4,972,722` (Avg `4,720,557`), Rev `45,349,943` → TO **`9.6x` (`9.61`)**, DSO **`38.0 days`**.
3. **LM 11 Example 11 — Eskom Solvency FY15–FY17 (PDF pp. 430–431 / Curr. pp. 418–419):**
   - *Expected (2017 / 2016 / 2015):* D/A **`50.0% / 48.7% / 53.1%`**; D/C **`66.9% / 63.9% / 71.5%`**; D/E **`2.02 / 1.77 / 2.51`**; Fin. Lev. `3.83` (2017), `4.07` (2016).
4. **LM 3 SAP Knowledge Check (PDF pp. 127–128 / Curr. pp. 115–116):**
   - *2017 / 2016:* Current **`1.17 / 1.20`**, Quick **`1.07 / 1.11`**, Cash **`0.49 / 0.50`** *(corrects source prose erratum!)*; LT D/E **`19.7% / 24.6%`**, D/E **`25.8% / 31.4%`**, Fin. Lev. **`1.66 / 1.68`**.
5. **LM 11 PP 4 — Brown Corp. Target AR Change (PDF p. 455):** Old `(300/365)×19 = $15.62M`, New `(390/365)×15 = $16.03M` → **`+$0.41M`**.

---

## Learning Module 12: Introduction to Financial Statement Modeling

- **PDF Pages:** 459–516 (Curriculum pp. 447–504)
- **Status:** Net-new (`0` live). Culminating Volume 4 module combining: (1) a full driver-based **3-statement Pro Forma Forecast & FCFF model** (Rémy Cointreau case, Exhibits 1–14) + **Cyclical Normalized Revenue** OLS trend (Continental AG, Exhibits 33–34) + mid-cycle margins (**Visualizer #11**), and (2) **Competitive Forces, Price Elasticity, Cost Structure & Input Cost Inflation / Pass-Through modeling** (EuroAlco Ex. 7, Carrefour Ex. 8, Sweet B vs. Choco A Ex. 9; **Visualizer #12**).

### Visualizer 11: Driver-Based Pro Forma 3-Statement Model, WC Days & Normalized Revenue

- **Proposed `id`:** `fsa-proforma-model-fcff`
- **Proposed `slug`:** `proforma-model-fcff`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `complex` *(coupled multi-year 3-statement balance-sheet/IS/CF engine ensuring `Assets ≡ Liabilities + Equity` every period + OLS linear trend normalized revenue)*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D scenario fan charting FY22E–FY24E Sales, EBIT, Net Profit, Cash, and FCFF across Base / Alt 1 / Alt 2 + Continental AG bar-vs-OLS-trend chart; `heatmap-2d` is justified for `(Organic Growth, EBIT Margin)` or `(DOH Reduction, EBIT Margin)` cumulative 3-year FCFF sensitivity; `surface-3d` not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts — LM 12 pp. 463–474, 499–500)
- **Organic Revenue Growth** *(PDF p. 463 / Curr. p. 451)*:
  $$g_{\text{organic}} = (1 + g_{\text{volume}})(1 + g_{\text{price/mix}}) - 1$$
- **Pro Forma Capital & Operating Line Items** *(PDF pp. 466–473 / Curr. pp. 454–461)*:
  $$\text{Int. Exp.}_t = r_t \cdot \text{Gross Debt}_{t-1}, \qquad \text{CapEx}_t = c_{\text{capex}} \cdot \text{Sales}_t, \qquad \text{D\&A}_t = d_{\text{fa}} \cdot \text{Net FA}_{t-1}$$
  $$\text{Inv}_t = \frac{\text{DOH}_t}{365}\cdot\text{COGS}_t, \qquad \text{AR}_t = \frac{\text{DSO}_t}{365}\cdot\text{Sales}_t, \qquad \text{AP}_t = \frac{\text{DPO}_t}{365}\cdot\text{COGS}_t$$
  $$\text{NWC}_t = \text{Inv}_t + \text{AR}_t - \text{AP}_t, \qquad \Delta\text{WC}_{\text{CF},t} = \text{NWC}_{t-1} - \text{NWC}_t$$
  $$\text{Equity}_t = \text{Equity}_{t-1} + \text{NI}_t + \text{SBC}_t - \text{Dividends}_t$$
- **Free Cash Flow to the Firm (Pro Forma)** *(LM 12 Ex. 14, PDF p. 474 / Curr. p. 462)*:
  $$\text{FCFF}_t = \text{EBIT}_t (1 - t) + \text{D\&A}_t + \Delta\text{WC}_{\text{CF},t} - \text{CapEx}_t$$
- **Normalized Revenue (OLS Linear Trend)** *(LM 12 Ex. 33–34, PDF pp. 499–500 / Curr. pp. 487–488)*:
  $$\hat{R}_t = \hat{\alpha} + \hat{\beta}\, t, \qquad \text{Deviation \%}_t = \frac{R_t - \hat{R}_t}{\hat{R}_t}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'remy-proforma'` | `'remy-proforma'` (3-stmt + FCFF) or `'normalized-revenue'` (Continental AG OLS) |
| Scenario Preset | — | discrete | discrete | discrete | `'base'` | `'base'`, `'alt-1-slow-growth'`, `'alt-2-flat-margin'` (LM 12 Ex. 1) |
| Volume Growth & Price/Mix | $g_v,\, g_p$ | `-0.10,\, -0.05` | `0.20,\, 0.12` | `0.005,\, 0.005` | `0.06,\, 0.04` | Drives consolidated sales via $(1+g_v)(1+g_p)-1$ |
| Annual Gross Margin Shift (bps) | $\Delta\text{GM}$ | `-200` | `+250` | `25` | `+100` | Starting FY21 GM `67.3%` |
| DOH Annual Change (Days/yr) | $\Delta\text{DOH}$ | `-250` | `+150` | `25` | `-150` | Default: `1,650 → 1,500 → 1,350 → 1,200` (huge cash release!) |
| CapEx % Sales / D&A % Prior FA | $c,\, d$ | `0.01, 0.02` | `0.15, 0.12` | `0.005, 0.002` | `0.05, 0.042` | Rémy FY22E–24E defaults |
| Tax Rate / Dividend / Debt Rate | $t,\, \text{Div},\, r$ | `0.15, 0, 0.005` | `0.40, 100, 0.10` | `0.01, 5, 0.001` | `0.32, 10, 0.017` | Gross debt `515` flat |

#### Key Visual Intuition
- **Working-Capital Cash Release Bridge:** Immediately shows *why* Alt 1 (`4%` growth, lower margin) paradoxically produces **higher Year-1 FCFF (`€318M` vs. `€230M`!)** — slowing growth releases aging inventory cash before depressing Year 2–3 FCFF (`€133M, €129M` vs. `€267M, €300M`).
- **Auto-Balancing Check Indicator:** Displays live `Total Assets − (Liab + Equity) = 0.0` badge confirming model integrity on every slider move.
- **Normalized Revenue Trend (Ex. 34):** Bars vs. dashed OLS trend line with positive/negative cyclical deviation pills (highlighting Continental's 2020 `−15.2%` trough and flagging the source table's 2018 sign erratum!).

#### Worked Examples (Vitest Ground Truth)
1. **LM 12 Exhibits 3–14 & Ex. 1 — Rémy Cointreau Group (EUR M, PDF pp. 464–475 / Curr. pp. 452–463):**
   - *Base Case (FY21 → 22E / 23E / 24E):* Sales `1,010 → 1,095 / 1,181 / 1,275`; EBIT `236 → 272 / 310 / 352` (`24.8% / 26.2% / 27.6%`); NI `144 → 179 / 205 / 234`; NWC `1,065 → 1,000 / 922 / 835` (`ΔWC CF = +64 / +79 / +87`); End Cash `201 → 418 / 671 / 958`; **FCFF `127 → 230 / 267 / 300`**.
   - *Scenario Alt 1 (`4.0%` growth, `23.6%` EBIT, `86%` WC):* **FCFF `318 / 133 / 129`**.
   - *Scenario Alt 2 (Base growth, `25.0%` EBIT, `90%` WC):* **FCFF `240 / 109 / 105`**.
2. **LM 12 Ex. 33 — Continental AG Normalized Revenue (EUR B, PDF p. 499 / Curr. p. 487):**
   - *2011–2020 Actuals:* `30.5, 32.7, 33.3, 34.5, 39.2, 40.6, 44.0, 44.4, 44.5, 37.7`.
   - *OLS Normalized (2011–2024E):* `31.8, 33.2, 34.6, 36.0, 37.4, 38.9, 40.3, 41.7, 43.1, 44.5, 45.9, 47.3, 48.7, 50.1` (2020 = **`−15.2%`**; 2018 true = **`+6.5%`**, correcting source typo `−6.6%`!).

---

### Visualizer 12: Price Elasticity, Operating Cost Structure & Input-Cost Inflation Pass-Through

- **Proposed `id`:** `fsa-inflation-elasticity-margins`
- **Proposed `slug`:** `inflation-elasticity-margins`
- **Proposed `topicSlug`:** `v4-financial-statement-analysis`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d`, `surface-3d` *(2D comparative bars/curves of Gross Profit, GPM, Operating Profit & Pre-Tax ROIC across pass-through % and elasticity; **`heatmap-2d` and `surface-3d` are strongly justified** for `(Price Hike %ΔP, Price Elasticity ε)` or `(Input Cost Inflation π_c, Pass-Through %)` mapping exact iso-Gross-Profit vs. iso-Gross-Margin frontiers!).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts — LM 12 Ex. 7–9, PP 4, PP 12, PDF pp. 484–498, 512–514)
- **Price Elasticity Volume Response** *(LM 12 Ex. 7, PDF p. 486 / Curr. p. 474)*:
  $$\%\Delta Q = -\varepsilon \cdot \%\Delta P, \qquad Q_1 = Q_0 (1 - \varepsilon \cdot \%\Delta P)$$
- **Fixed + Variable Cost Structure & Operating Profit** *(LM 12 Ex. 7, PDF p. 487 / Curr. p. 475)*:
  $$\text{COGS} = \text{COGS}_{\text{fixed}} + Q \cdot c_{\text{var}}, \qquad \text{OP} = \text{Rev} - \text{COGS} - s_{\text{var}}\text{Rev} - \text{Admin}_{\text{fixed}}$$
- **Pre-Tax ROIC Decomposition** *(LM 12 Ex. 7 Q5, PDF p. 489 / Curr. p. 477)*:
  $$\text{ROIC}_{\text{pre-tax}} = \text{Operating Margin} \times \frac{\text{Sales}}{\text{Average Invested Capital}}$$
- **COGS & Gross Margin Under Input Inflation & Volume Growth** *(LM 12 Ex. 8 & PP 4, PDF pp. 495, 512)*:
  $$\text{Rev Growth} = (1 + g_P)(1 + g_V) - 1, \qquad \text{COGS Growth} = (1 + \pi_c)(1 + g_V) - 1$$
- **Single-Input Unpassed Cost Inflation Margin Hit** *(LM 12 Ex. 7 Q3 & PP 12, PDF pp. 488, 514)*:
  $$\Delta\text{GPM} = -\frac{\text{COGS}_0 \cdot w_{\text{input}} \cdot \%\Delta P_{\text{input}}}{\text{Sales}_0}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Case Study Mode | — | discrete | discrete | discrete | `'euroalco-elasticity'` | `'euroalco-elasticity'` (Ex. 7), `'carrefour-passthrough'` (Ex. 8), `'sweet-vs-choco'` (Ex. 9) |
| Price Change (`%ΔP`) | $g_P$ | `-0.10` | `0.20` | `0.005` | `0.10` | Retail/unit price hike |
| Price Elasticity of Demand | $\varepsilon$ | `0.0` | `2.0` | `0.1` | `0.8` | Non-negative convention ($\varepsilon = 0.8 \Rightarrow \%\Delta Q = -0.8\%\Delta P$) |
| Fixed Cost Share of COGS | $f_{\text{COGS}}$ | `0.00` | `0.90` | `0.05` | `0.50` | EuroAlco base = `50%` (`1,595 / 3,190`) |
| Input Cost Inflation (`π_c`) | $\pi_c$ | `-0.25` | `0.25` | `0.01` | `0.04` | Applies to variable/all COGS or single input ($w_{\text{input}}$) |
| Single Input Weight in COGS | $w_{\text{input}}$ | `0.00` | `1.00` | `0.05` | `0.25` | EuroAlco barley = `25%`, Omikroon metal = `4%` |
| Selling Exp. % of Sales | $s_{\text{var}}$ | `0.00` | `0.50` | `0.01` | `0.335` | Fixed admin `145` |

#### Key Visual Intuition
- **The Dollar-GP vs. %-GM Paradox (Carrefour Ex. 8):** On the `(g_P, g_V)` grid, shows **Analyst C (`+3% P, +1% V`) maximizing Dollar Gross Profit (`15,495`)** while **Analyst D (`+4% P, −4% V`) preserves Gross Margin (`21.4%`)** — highlighting the fundamental difference between optimizing *dollars* vs. *percentages*!
- **Elasticity Cliff on Operating Profit (EuroAlco Ex. 7):** High fixed costs (`50%` COGS + fixed admin) amplify volume drops so steeply that a `+10%` price hike at $\varepsilon = 0.8$ slashes Operating Profit by **`−25%`** (`812 → 608`)!
- **Low-Margin Leverage Vulnerability (Sweet B vs. Choco A, Ex. 9):** Side-by-side waterfall shows why a `+10%` unpassed cost spike hits **Sweet B** harder on *relative GM* (`−10%` vs. `−6%`) yet hits **Choco A** harder on *relative EBIT* (`−62%` vs. `−50%`!) because Choco A has a thinner starting EBIT margin (`13%` vs. `16%`) and heavier SG&A (`47%` vs. `31%`).

#### Worked Examples (Vitest Ground Truth)
1. **LM 12 Example 7 — EuroAlco (PDF pp. 484–489 / Curr. pp. 472–477):**
   - *Base (20X2):* Vol `29M hl`, Net Price `€215/hl`, Sales `6,235`, COGS `3,190` (`1,595` fixed + `1,595` var @ `€55/hl`), GP `3,045` (`48.8%`), Selling `2,088` (`33.5%`), Admin `145`, OP **`812` (`13.0%`)**, Avg IC `3,000` (pre-tax ROIC **`27%`**).
   - *Q1 (`+10%` retail price, `ε = 0.8` → vol `−8%` to `26.7M hl`):* Sales `5,736`, COGS `3,062`, OP **`608` (`−25%`)**, OPM **`10.6%`**.
   - *Q2 (`ε = 0.5` → vol `−5%` to `27.6M hl`):* OP **`684` (`−16%`)**, OPM **`11.6%`**.
   - *Q3 (Barley `−20%`, `25%` of COGS):* COGS `3,031`, GPM **`51.4%`** (`+260 bps`).
   - *Q5 (OPM `13% → 8%`, IC `3,000`):* Pre-tax ROIC **`27.1% → 16.6%`**.
2. **LM 12 Example 8 — Carrefour `+4%` COGS Inflation (PDF pp. 494–495 / Curr. pp. 482–483):**
   - *Base:* Rev `72,150`, COGS `56,705`, GP `15,445`, GM `21.4%`.
   - *Expected:* A (`0% P, +5% V`): GP `13,836`, GM `18.3%`; B (`+2% P, +2% V`): GP `14,912`, GM `19.9%`; C (`+3% P, +1% V`): **GP `15,495`**, GM `20.6%`; D (`+4% P, −4% V`): GP `15,420`, **GM `21.4%`**.
3. **LM 12 Example 9 — Sweet B vs. Choco A (`+10%` Unpassed Inflation, PDF pp. 496–498):**
   - *All costs ex-depr `+10%`:* Sweet B GM **`45%` (`−10%` rel)**, EBIT **`8%` (`−50%` rel)**; Choco A GM **`60%` (`−6%` rel)**, EBIT **`5%` (`−62%` rel)**.
   - *Raw materials (`22%`) only `+10%`:* Both drop **`220 bps`**; rel EBIT hit: Sweet B `−13.8%` vs. Choco A `−16.9%`.
4. **LM 12 PP 4 — Archway Tech (PDF p. 512):** Base COGS `30%`, inflation `+8%`, price `+5%`, vol `−3%` → Rev `101.85`, COGS `31.43`, **GM = `69.14%`**.
5. **LM 12 PP 12 — Omikroon (PDF p. 514):** Sales `152.38`, COGS `105.38`, metal `4%` of COGS `+20%` → **ΔGM = `−0.55%`**.

---

## Appendix: Confirmed Source-PDF Errata & Discrepancies (Vitest Guardrails)

Keep these verified curriculum typos in mind when writing unit tests so assertions test mathematically exact equations rather than print errors:

| LM | PDF p. (Curr. p.) | Location | Printed Error in Source PDF | Correct Mathematical Value |
| :-: | :--- | :--- | :--- | :--- |
| 2 | p. 64 (52) | Capitalization KC Q2 | Prints `= 0.61 = 6.1%` | `0.061 = 6.1%` |
| 2 | p. 69 (57) | Example 5 Sol. 1 | Uses `58,533` for 2015 EBIT (Exhibit 5 shows `58,553`) | Ratios `0.49` / `0.38` unchanged at 2 dp |
| 2 | p. 88 (76) | Exhibit 16 | Labels Treasury Stock incremental option row *"If converted"* | Treasury stock method |
| 2 | p. 94 (82) | AB InBev prose | States 2015 net margin from cont. ops was `22.9%` | Exhibit 20 shows **`22.6%`** (`9,867 / 43,604`) |
| 3 | p. 127 (115) | Ratio KC Q2 Sol. | Prose states cash ratio *"is slightly higher in 2017"* | Table & math: **`0.49` (2017) < `0.50` (2016)** |
| 3 | p. 134 (122) | PP 12 Sol. | Uses Total Liabilities for D/E & Total Debt Ratio | Inconsistent with Ex. 13 / KC Q3 (interest-bearing debt) |
| 5 | p. 173 (161) | Exhibit 3 (Acme CFS) | Prints CFF as **`(2,120)`** | **`(2,220)`** (`−500 − 600 − 1,120`) |
| 5 | p. 175 (163) | Exhibit 5 (Acme %) | Prose claims denominator is cash collected **`USD23,543`** | Table divides every line by accrual Revenue **`USD23,598`** |
| 6 | p. 190 (178) | Exhibit 2 (Volvo BS) | 2017 Total L&E prints `412,404` | Total Assets = `412,494` |
| 8 | p. 262 (250) | Example 3 CFS table | Year 1 Finance Lease CFF prints **`(62,902)`** *(visually confirmed)* | **`(62,092)`** (`37,908 + 62,092 = 100,000`) |
| 9 | p. 296 (284) | Realizability prose | Writes *"deferred tax liability"* twice | Context requires *"deferred tax asset"* |
| 9 | p. 318 (306) | PP 4 & PP 6 prompts | Loosely states ΔDTA and ΔDTL are both *"added"* to payable | Exact identity (QS #2, p. 300): **`Payable + ΔDTL − ΔDTA`** |
| 11 | p. 431 (419) | Ex. 11 Q1 (Eskom) | Prints `686,590 / 179,942 = 3.83` | Denominator in table is **`179,147`** (`3.8325`) |
| 12 | p. 468 (456) | Ex. 7 vs. Ex. 8 | Ex. 7 FY21 diluted shares prints `53.1` | Ex. 8 uses **`52.6`** |
| 12 | p. 471 (459) | Prose above Ex. 11 | Calls `1,493` *"Inventory days on hand"* | `€1,493M` is inventory; table DOH = **`1,650` days** |
| 12 | p. 499 (487) | Exhibit 33 (Continental) | 2018 `% above/below trend` prints **`−6.6%`** *(visually confirmed)* | `(44.4 / 41.7) − 1 =` **`+6.5%`** |
