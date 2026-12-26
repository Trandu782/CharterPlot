# 2027 CFA Level I — Volume 1: Quantitative Methods — Formula & Visualizer Manifest

- **Source PDF:** `Curriculum 2027 LV1/2027_CFA_L1V1_Quant.pdf` (631 pages, 12 Learning Modules)
- **Target `topicSlug`:** `v1-quantitative-methods` *(Note: `src/curriculum/taxonomy-2027.ts` currently registers Volume 1 under `slug: 'quantitative-methods'` with 0 `live` modules and LM 7 `queued`; reconcile slug if needed when wiring registry entries.)*
- **Live Visualizer Audit (`src/curriculum/registry.ts`):**
  - **Volume 1 (`quantitative-methods`):** **0 `live` modules** — all 12 Learning Modules scanned.
  - **Cross-Volume Overlaps Explicitly Skipped to Avoid Duplication:**
    - `fi-bond-convexity` (V6 LM 6/11/12): already covers coupon/discount bond PV & YTM solving from V1 LM 4.
    - `eq-two-stage-dcf` (V5 LM 6): already covers constant dividend perpetuity, Gordon growth model, and two-stage DDM from V1 LM 4.
    - `pm-two-asset-cal` (V9 LM 1): already covers two-asset portfolio variance, MVP, efficient frontier, tangency portfolio, CAL, Sharpe ratio, and risk-averse utility indifference curves from V1 LM 8.

---

## Build Batch Summary Table

The **13 cohesive visualizers** below cover every visualizable quantitative framework in Volume 1, grouped into **4 build batches** of 3–4 visualizers each.

| Batch | # | Proposed `id` | Proposed `slug` | Learning Module(s) | Recommended `supportedViews` | Complexity |
| :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| **Batch 1** | 1 | `qm-return-compounding-erosion` | `return-compounding-erosion` | LM 1 (+ LM 2 FX) | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 1** | 2 | `qm-twr-vs-mwr` | `twr-vs-mwr-cashflow-timing` | LM 3 | `primary-2d` | `complex` |
| **Batch 1** | 3 | `qm-index-weighting` | `index-weighting-rebalancing` | LM 3 | `primary-2d` | `standard` |
| **Batch 2** | 4 | `qm-tvm-amortization-pe` | `tvm-amortization-justified-pe` | LM 4 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 5 | `qm-cashflow-additivity-arb` | `cash-flow-additivity-no-arbitrage` | LM 4 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 6 | `qm-return-moments-dispersion` | `return-moments-downside-dispersion` | LM 5 | `primary-2d` | `standard` |
| **Batch 3** | 7 | `qm-finance-distributions` | `finance-probability-distributions` | LM 6 | `primary-2d` | `standard` |
| **Batch 3** | 8 | `qm-conditional-bayes-tree` | `conditional-expectation-bayes-tree` | LM 6 | `primary-2d` | `standard` |
| **Batch 3** | 9 | `qm-clt-ci-var` | `clt-confidence-intervals-var` | LM 7 | `primary-2d` | `standard` |
| **Batch 3** | 10 | `qm-hypothesis-testing-power` | `hypothesis-testing-power-suite` | LM 7 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 4** | 11 | `qm-diversification-capm-sml` | `n-asset-diversification-capm-sml` | LM 8 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 4** | 12 | `qm-simulation-lab` | `historical-bootstrap-monte-carlo-lab` | LM 9 | `primary-2d`, `surface-3d` | `complex` |
| **Batch 4** | 13 | `qm-simple-linear-regression` | `simple-linear-regression-capm` | LM 10 | `primary-2d`, `heatmap-2d` | `complex` |

**Modules with No Standalone Visualizer:**
- **LM 2 (`Types of Financial Returns`):** Primarily qualitative/empirical asset-class survey; its single non-trivial formula (foreign-currency compounded return) is folded into Visualizer #1 (`qm-return-compounding-erosion`).
- **LM 11 (`Introduction to Financial Data Science`):** Purely conceptual/qualitative (Big Data, ML taxonomy, NLP/LLMs); no numerical quantitative formulas.
- **LM 12 (`Appendices A-E`):** Static statistical distribution tables ($Z$, $t$, $\chi^2$, $F$, Durbin–Watson); serves as the mathematical reference engine for Visualizers #7, #9, #10, and #13.

---

## Learning Module 1: Returns of Financial Assets and Instruments

- **PDF Pages:** 13–56
- **Status:** Net-new (no live visualizer).

### Visualizer 1: Return Decomposition, Compounding Limit, Erosion & Leverage

- **Proposed `id`:** `qm-return-compounding-erosion`
- **Proposed `slug`:** `return-compounding-erosion`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for Leveraged Return $r_{LP}$ across Debt-to-Equity $V_D/V_E$ vs. Unleveraged Return $r_p$, or Real After-Tax Return across Inflation vs. Tax Rate; `surface-3d` not needed).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Price, Distribution & Total Return** (Eqs. 1–3, PDF pp. 16–17):
  $$r_{\text{price}} = \frac{P_1 - P_0}{P_0}, \qquad r_{\text{distribution}} = \frac{\text{Inc}}{P_0}, \qquad r = r_{\text{price}} + r_{\text{distribution}} = \frac{P_1 - P_0 + \text{Inc}}{P_0}$$
- **Arithmetic vs. Geometric Mean Return** (Eqs. 4–5, PDF p. 22):
  $$\bar{r}_i = \frac{1}{T} \sum_{t=1}^{T} r_{it}, \qquad \bar{r}_{Gi} = \left[(1 + r_{i1}) \times (1 + r_{i2}) \times \dots \times (1 + r_{iT})\right]^{\frac{1}{T}} - 1 = \sqrt[T]{\prod_{t=1}^{T}(1 + r_t)} - 1$$
- **Annualized Return & Continuous Compounding** (Eqs. 6–9, PDF pp. 25, 28):
  $$r_{\text{annualized}} = (1 + r_{\text{period}})^c - 1, \qquad FV = PV \cdot e^{r \times t}$$
  $$\tilde{r}_{t, t+1} = \ln\frac{P_{t+1}}{P_t} = \ln(1 + r_{t, t+1}), \qquad \tilde{r}_{0, T} = \sum_{t=0}^{T} \tilde{r}_t$$
- **Fisher Real Risk-Free Rate, Excess Return & Real Return** (Eqs. 10–15, PDF pp. 31–35):
  $$r_{rf} = \frac{1 + r_f}{1 + \text{infl}} - 1 \approx r_f - \text{infl}, \qquad \dot{r}_{r,t} = \frac{1 + r_{i,t}}{1 + rf_t} - 1 \approx r_{i,t} - rf_t, \qquad r_{\text{real}} = \frac{1 + r_i}{1 + \text{infl}} - 1$$
- **Fee & Tax Erosion Waterfall** (Eqs. 16–20, PDF pp. 37, 39):
  $$\text{Gross return} = \text{Total return} - \text{Transaction costs}, \qquad \text{Net return} = \text{Gross return} - \text{Management fees} - \text{Administrative expenses}$$
  $$r_{\text{net}-\text{tax}} = r_{\text{price}} \times (1 - \text{tax}_{\text{capital gains}}) + r_{\text{capital}} \times (1 - \text{tax}_{\text{capital distribution}})$$
- **Leveraged Portfolio Return** (Eq. 21, PDF p. 42):
  $$r_{LP} = \frac{r_P \times (V_E + V_D) - V_D \times r_d}{V_E} = r_p + \frac{V_D}{V_E}(r_p - r_d)$$
- **Foreign-Currency Compounded Return** *(folded from LM 2, PDF p. 65)*:
  $$r_{\text{Invest, USD}} = (1 + r_{\text{Invest, EUR}})(1 + r_{1\text{ EUR, USD}}) - 1$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Initial Price | $P_0$ | `10` | `2000` | `1` | `689` | $P_0 > 0$ |
| Ending Price | $P_1$ | `0` | `3000` | `1` | `1243.5` | $P_1 \ge 0$ |
| Income / Distribution | $\text{Inc}$ | `0` | `200` | `0.5` | `10.5` | $\text{Inc} \ge 0$ |
| Nominal Annual Rate | $r$ | `-0.05` | `0.30` | `0.005` | `0.10` | $r > -1$ |
| Compounding Frequency | $m$ | `1` | `365` | discrete | `12` | Discrete options: `1, 2, 4, 12, 52, 365, ∞` |
| Inflation Rate | $\text{infl}$ | `-0.03` | `0.20` | `0.0025` | `0.077` | $\text{infl} > -1$ |
| Capital Gains Tax Rate | $\text{tax}_{\text{cg}}$ | `0` | `0.60` | `0.01` | `0.42` | $[0, 1)$ |
| Distribution Tax Rate | $\text{tax}_{\text{dist}}$ | `0` | `0.60` | `0.01` | `0.27` | $[0, 1)$ |
| Debt-to-Equity Ratio | $V_D / V_E$ | `0` | `5.0` | `0.1` | `1.0` | $V_E > 0,\; V_D \ge 0$ |
| Cost of Debt | $r_d$ | `0` | `0.20` | `0.0025` | `0.07` | $r_d \ge 0$ |
| FX Return | $r_{\text{FX}}$ | `-0.40` | `0.40` | `0.005` | `0` | $r_{\text{FX}} > -1$ |

#### Key Visual Intuition
- **Waterfall Bar Chart:** Decomposes gross nominal total return ($r_{\text{price}} + r_{\text{distribution}}$) step-by-step through transaction costs, fees, differential capital gains vs. dividend taxes, and Fisher inflation drag down to real net-of-tax return.
- **Compounding Asymptote Curve:** Plots $FV(m) = PV(1 + r/m)^{mt}$ vs. compounding frequency $m$, showing rapid diminishing marginal gains approaching the horizontal continuous-compounding asymptote $PV e^{rt}$.
- **Leverage Fan:** Plots $r_{LP}$ vs. unleveraged return $r_p$ across leverage multiples, highlighting the exact pivot/breakeven point at $r_p = r_d$ where leverage switches from amplifying gains to magnifying losses (and optionality kink for call leverage).

#### Worked Examples (Vitest Ground Truth)
1. **Ørsted A/S Pre-Tax & After-Tax Total Return (PDF pp. 18, 20, 39–41):**
   - *Inputs:* $P_0 = 689.00$, $P_1 = 1243.50$, $\text{Inc} = 10.50$ (DKK), $\text{tax}_{\text{cg}} = 42\%$, $\text{tax}_{\text{dist}} = 27\%$.
   - *Expected Outputs:* $r_{\text{price}} = 80.48\%$, $r_{\text{distribution}} = 1.52\%$, $r = 82.00\%$, $r_{\text{net}-\text{tax}} = 47.79\%$.
2. **Ørsted A/S 7-Year Arithmetic vs. Geometric Mean (Exhibit 7, PDF pp. 23–24):**
   - *Inputs:* $r = [28.81\%, 31.30\%, 60.37\%, 82.00\%, -31.91\%, -22.92\%, -38.57\%]$.
   - *Expected Outputs:* $\bar{r}_i = 15.58\%$, $\bar{r}_{Gi} = 6.86\%$.
3. **Compounding Frequency Convergence (Exhibit 10, PDF pp. 27–28):**
   - *Inputs:* $PV = 1000$, $r = 10\%$, $t = 1$.
   - *Expected Outputs:* Annual `1100.00`, Semiannual `1102.50`, Quarterly `1103.81`, Monthly `1104.71`, Daily `1105.16`, Continuous `1105.17`.
4. **Ørsted A/S Leveraged Return (PDF pp. 42–43):**
   - *Inputs:* $P_0 = 835.20$, $P_1 = 631.30$, $\text{Inc} = 12.50$, $V_D / V_E = 1.0$, $r_d = 7.00\%$.
   - *Expected Outputs:* $r_P = -22.92\%$, $r_{LP} = -52.84\%$.
5. **LM 2 FX Compounded Return — Ørsted EUR Bond in USD (Exhibit 3, PDF pp. 64–65):**
   - *Inputs:* $r_{\text{EUR}} = -2.91\%$, $r_{\text{FX}} = 1.1373/1.2216 - 1 = -6.90\%$ (text uses $-6.91\%$).
   - *Expected Output:* $r_{\text{USD}} = (1 - 0.0291)(1 - 0.0691) - 1 = -9.61\%$.

---

## Learning Module 2: Types of Financial Returns

- **PDF Pages:** 57–82
- **Visualizable Quantitative Formulas:** **No standalone visualizer justified.** LM 2 is primarily a qualitative and historical-data survey of asset classes (cash, equities, bonds, hybrids), instruments (cash vs. derivatives), financial indicators, and systematic vs. unsystematic risk. Its only three lightweight unnumbered formulas are:
  1. Foreign-currency compounded return $r_{\text{Invest, USD}} = (1 + r_{\text{Invest, EUR}})(1 + r_{1\text{ EUR, USD}}) - 1$ (PDF p. 65) — **folded into Visualizer #1 (`qm-return-compounding-erosion`)**.
  2. Relative outperformance $\frac{1 + r_A}{1 + r_B} - 1$ (PDF pp. 70–71, 78) — mathematically identical to LM 1's Fisher/excess return ratio.
  3. Portfolio weighted return $r_{\text{portfolio}} = \sum_{i=1}^N w_i r_i$ (PDF p. 75) — covered in LM 8 / Visualizer #11 and live `pm-two-asset-cal`.

---

## Learning Module 3: Benchmarking Returns

- **PDF Pages:** 83–130
- **Status:** Net-new (no live visualizer). Contains two distinct quantitative engines: (1) TWR vs. MWR (IRR), and (2) Security Market Index Weighting & Split Divisor Mechanics.

### Visualizer 2: Time-Weighted vs. Money-Weighted Rate of Return (IRR)

- **Proposed `id`:** `qm-twr-vs-mwr`
- **Proposed `slug`:** `twr-vs-mwr-cashflow-timing`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `complex` *(requires numerical root-finding / Newton–Raphson + Brent bisection for IRR $r_{MW}$ with multiple cash-flow sign-change guards).*
- **Recommended `supportedViews`:** `primary-2d` *(heatmap/3D not justified; side-by-side timeline + NPV($r$) curve is clearest in 2D).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Time-Weighted Rate of Return (Subperiod Linking & Multi-Year Annualized)** (Eq. 1, PDF pp. 86, 95):
  $$r_{TW} = \prod_{t=1}^{T}(1 + r_t) - 1, \qquad r_{TW,\text{annual}} = \left[(1 + r_1) \times (1 + r_2) \times \dots \times (1 + r_T)\right]^{1/T} - 1$$
- **Money-Weighted Rate of Return (IRR)** (Eq. 2, PDF p. 87):
  $$0 = \sum_{t=0}^{T} \frac{CF_t}{(1 + r_{MW})^t}, \qquad r_{MW,\text{annual}} = (1 + r_{MW})^m - 1$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Period 1–3 Subperiod Returns | $r_1, r_2, r_3$ | `-0.80` | `1.50` | `0.01` | `-0.50, 0.10, 0.10` | $r_t > -1$ |
| Contributions at $t=0, 1, 2$ | $C_0, C_1, C_2$ | `0` | `50000` | `500` | `1000, 10000, 1000` | $C_0 > 0$; net cash flows $CF_t = -C_t$ (withdrawals $> 0$) |
| Subperiods per Year | $m$ | `1` | `12` | discrete | `1` | `1` (annual), `3` (4-month), `4` (quarterly), `12` (monthly) |

#### Key Visual Intuition
- **Dual-Panel 2D View:**
  1. *Portfolio Value & Cash-Flow Timeline:* Shows AUM bars before/after each contribution alongside subperiod returns, visually illustrating why timing large inflows before positive vs. negative periods pulls $r_{MW}$ dramatically above or below $r_{TW}$ while $r_{TW}$ remains invariant.
  2. *NPV($r$) Root-Finding Curve:* Plots $\text{NPV}(r) = \sum CF_t (1+r)^{-t}$ crossing zero at $r = r_{MW}$, with vertical reference markers comparing $r_{MW}$, $r_{TW}$, and arithmetic mean $\bar{r}$.

#### Worked Examples (Vitest Ground Truth)
1. **Exhibit 1, Examples 1 & 2 (PDF pp. 86–88):**
   - *Inputs:* $r = [-50\%, +10\%, +10\%]$, $m = 1$.
     - Panel A: Contributions $[10000, 1000, 1000] \implies CF = [-10000, -1000, -1000, +8360]$.
     - Panel B: Contributions $[1000, 10000, 1000] \implies CF = [-1000, -10000, -1000, +13805]$.
   - *Expected Outputs:* Both panels: Gross TWR $= -39.50\%$, Annualized $r_{TW} = -15.42\%$, Arithmetic mean $= -10.00\%$. Panel A: $r_{MW} = -12.42\%$. Panel B: $r_{MW} = +7.24\%$.
2. **Albright Fund (Exhibits 2–4, PDF pp. 88–94):**
   - *Inputs:* $m = 3$ (four-month periods), subperiod returns $[+15.00\%, -3.70\%, +7.69\%]$, $CF = [-100, -30, 0, +140]$.
   - *Expected Outputs:* $r_{TW} = 19.26\%$; 4-month $r_{MW} = 2.71\%$; Annualized $r_{MW} = 8.35\%$.

---

### Visualizer 3: Security Market Index Weighting, Rebalancing & Split Divisor Lab

- **Proposed `id`:** `qm-index-weighting`
- **Proposed `slug`:** `index-weighting-rebalancing`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(grouped bar / stacked weight drift + index return comparison).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **General Index Value & Price/Total Return** (Eq. 3, PDF pp. 99–100):
  $$\text{Index value}_t = \sum_{i=1}^{N} w_{i,t} \times P_{i,t}, \qquad \text{Price return} = \frac{P_{t+1}}{P_t} - 1, \qquad \text{Total return} = \frac{P_{t+1} + Div_{t+1}}{P_t} - 1$$
- **Market-Cap & Float-Adjusted Market-Cap Weighting** (Eqs. 4–6, PDF pp. 101, 104):
  $$w_i^M = \frac{Q_i P_i}{\sum_{i=1}^{N} Q_i P_i}, \qquad V_{MCI} = \frac{\sum_{i=1}^{N} Q_i P_i}{D}, \qquad w_i^{M,\text{Float}} = \frac{f_i Q_i P_i}{\sum_{i=1}^{N} f_i Q_i P_i}$$
- **Fundamental, Price & Equal Weighting** (Eqs. 7–11, PDF pp. 109, 111):
  $$w_i^F = \frac{F_i}{\sum_{j=1}^{N} F_j}, \qquad w_i^P = \frac{P_i}{\sum_{i=1}^{N} P_i}, \qquad V_{PRI,t} = \frac{\sum_{i=1}^{N} P_{i,t}}{D}, \qquad w_i^E = \frac{1}{N}, \qquad V_{EQI,t} = \frac{\sum_{i=1}^{N} n_i \times P_{i,t}}{D}$$
- **Stock-Split Divisor Adjustment** (PDF p. 118):
  $$D_{\text{new}} = \frac{\sum_{i=1}^{N} P_{i,\text{post-split}}}{V_{PRI,\text{pre-split}}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| 5-Stock Beginning Prices | $P_{i,0}$ | `1` | `500` | `1` | `[50, 40, 30, 25, 5]` | $P_{i,0} > 0$ |
| 5-Stock Ending Prices | $P_{i,1}$ | `1` | `500` | `1` | `[55, 50, 35, 15, 10]` | $P_{i,1} > 0$ |
| Shares Outstanding | $Q_i$ | `1000` | `100000` | `1000` | `[15k, 10k, 20k, 20k, 50k]` | $Q_i > 0$ |
| Float Factors | $f_i$ | `0.05` | `1.00` | `0.05` | `[1.0, 0.9, 0.8, 0.2, 0.75]` | $f_i \in (0, 1]$ |
| Dividends | $Div_{i,1}$ | `0` | `20` | `0.5` | `[2, 3, 0, 1, 0.5]` | $Div_{i,1} \ge 0$ |
| Stock A Split Ratio | $k_{\text{split}}$ | `1` | `5` | `1` | `1` (preset `2` for 2-for-1) | $k_{\text{split}} \ge 1$ |

#### Key Visual Intuition
- **Side-by-Side Weight & Performance Bars:** Displays how the exact same 5-stock universe produces starkly different constituent weights and index returns across Float-Cap, Price-Weighted, Equal-Weighted, and Fundamental schemes.
- **Stock-Split Toggle:** Clicking a 2-for-1 split on Stock A instantaneously recalculates the price-weighted divisor $D \to D_{\text{new}}$ to keep $V_{PRI} = 100$ while visibly shrinking Stock A's weight and inflating every other constituent's weight (contrasted against Market-Cap invariance).

#### Worked Examples (Vitest Ground Truth)
- **5-Security Unified Comparison (Exhibits 9–14, 16–18, 20–21; PDF pp. 103–118, 121):**
  - *Inputs:* Default table above, all initialized to $V_0 = 100$.
  - *Expected Outputs:*
    - Float-Adjusted Market-Cap ($D = 18775$): $t=0$ weights `[39.9%, 19.2%, 25.6%, 5.3%, 10.0%]`, Price Return $= 20.91\%$ ($V_1 = 120.91$), Total Return $= 25.15\%$ ($V_1 = 125.15$).
    - Price-Weighted ($D = 1.5$): $t=0$ weights `[33.3%, 26.7%, 20.0%, 16.7%, 3.3%]`, Price Return $= 10.00\%$ ($V_1 = 110.00$), Total Return $= 14.33\%$ ($V_1 = 114.33$).
    - Equal-Weighted ($D = 150$): $t=0$ weights `20%` each, Price Return $= 22.33\%$ ($V_1 = 122.33$), Total Return $= 27.43\%$ ($V_1 = 127.43$).
    - 2-for-1 Split on Security A ($P_A: 50 \to 25$): $D_{\text{new}} = 125/100 = 1.25$, $V_{PRI} = 100$, A's weight drops $33.3\% \to 20.0\%$, B's rises $26.7\% \to 32.0\%$.

---

## Learning Module 4: The Time Value of Money in Finance

- **PDF Pages:** 131–196
- **Cross-Volume Overlap Notice:**
  - Coupon bond PV (Eq. 6, p. 143) & YTM solving are **already `live`** in `fi-bond-convexity`.
  - Constant dividend perpetuity (Eq. 10, p. 152), Gordon Growth Model (Eqs. 13–14, p. 153), and Two-Stage DDM (Eqs. 15–18, p. 154) are **already `live`** in `eq-two-stage-dcf`.
  - The two net-new visualizers below cover all remaining LM 4 formulas without duplicating live modules.

### Visualizer 4: Loan Amortization, Perpetuity, Zero-Coupon Accretion & Justified P/E

- **Proposed `id`:** `qm-tvm-amortization-pe`
- **Proposed `slug`:** `tvm-amortization-justified-pe`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for Forward Justified P/E across Required Return $r$ vs. Growth $g$ with the $r \le g$ forbidden region masked, or Monthly Payment across Rate vs. Term).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Discrete & Continuous TVM** (Eqs. 1–4, PDF pp. 137–138):
  $$FV_t = PV_0(1 + r)^t, \qquad FV_t = PV_0 e^{r \times t}, \qquad PV_0 = FV_t(1 + r)^{-t}, \qquad PV_0 = FV_t e^{-r \times t}$$
- **Discount (Zero-Coupon) Bond PV & Implied Return (incl. Negative Rates)** (Eq. 5, p. 140; Eq. 19, p. 160):
  $$PV_{\text{Discount bond}} = \frac{FV_t}{(1 + r)^t}, \qquad r = \left(\frac{FV_t}{PV_0}\right)^{\frac{1}{t}} - 1$$
- **Perpetual Bond PV** (Eq. 7, PDF p. 147):
  $$PV_{\text{Perpetual bond}} = \frac{PMT}{r}$$
- **Fully Amortizing Loan Level Payment** (Eq. 8, PDF p. 148):
  $$PMT = \frac{r \times PV_0}{1 - (1 + r)^{-t}}$$
- **Implied Required Return & Implied Growth Rate** (Eqs. 20–22, PDF p. 156):
  $$r = \frac{Div_t (1 + g)}{PV_t} + g = \frac{Div_{t+1}}{PV_t} + g, \qquad g = r - \frac{Div_{t+1}}{PV_t}$$
- **Trailing & Forward Justified P/E Ratio** (Eqs. 23–24, PDF p. 168):
  $$\frac{PV_t}{E_t} = \frac{\frac{Div_t}{E_t} \times (1 + g)}{r - g}, \qquad \frac{PV_t}{E_{t+1}} = \frac{\frac{Div_{t+1}}{E_{t+1}}}{r - g}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Loan Principal | $PV_0$ | `50000` | `2000000` | `10000` | `800000` | $PV_0 > 0$ |
| Annual Interest Rate | $r_{\text{ann}}$ | `0.005` | `0.15` | `0.0025` | `0.0525` | $r > 0$ for amortization/perpetuity; $r > -0.05$ for zero-coupon |
| Term (Years) | $T$ | `5` | `40` | `1` | `30` | $t = 12T \in \mathbb{Z}^+$ |
| Payout Ratio | $Div_{t+1}/E_{t+1}$ | `0.10` | `1.00` | `0.05` | `0.70` | $[0, 1]$ |
| Required Return (Equity) | $r$ | `0.04` | `0.18` | `0.0025` | `0.09` | Must satisfy $r > g$ |
| Sustainable Growth Rate | $g$ | `0.00` | `0.12` | `0.0025` | `0.045` | Must satisfy $g < r$ |
| Market Forward P/E | $(P/E)_{\text{mkt}}$ | `5` | `50` | `0.5` | `28` | $> 0$; compared to justified P/E |

#### Key Visual Intuition
- **Amortization Stacked Area / Bar Chart:** Plots the constant $PMT$ line split into shrinking interest payments and growing principal repayment over $t = 1\dots 360$, paired with the concave remaining-balance decay curve.
- **Justified P/E Hyperbola & Valuation Signal:** Plots Justified Forward P/E vs. $r - g$, marking the market P/E horizontal line to shade overvalued vs. undervalued regions and read off implied $r$ or implied $g$.

#### Worked Examples (Vitest Ground Truth)
1. **30-Year Monthly Mortgage (PDF pp. 148–149):**
   - *Inputs:* $PV_0 = 800000$, $r_{\text{ann}} = 5.25\%$ ($r = 0.4375\%/\text{mo}$), $t = 360$.
   - *Expected Outputs:* $PMT = 4417.63$; Month 1 Interest $= 3500.00$, Principal $= 917.63$, Balance $= 799082.37$; Month 360 Interest $= 19.24$, Principal $= 4398.39$, Balance $= 0.00$.
2. **KB Financial Perpetual Bond (PDF p. 147):**
   - *Inputs:* Quarterly $PMT = 8.25$, quarterly $r = 0.85\%$. *Expected Output:* $PV_0 = 970.59$.
3. **Germany 10-Yr Negative-Yield Zero (PDF pp. 141–142, 161–162):**
   - *Inputs:* $FV_{10} = 100$, $r = -0.05\%$, $t = 10$. *Expected Output:* $PV_0 = 100.50$.
4. **Coca-Cola Forward P/E & Implied Return/Growth (PDF pp. 167–170):**
   - *Inputs:* Forward P/E $= 28$, payout $= 70\%$, $g = 4\%$. *Expected Output:* Implied $r = 6.50\%$.
   - *Valuation Check:* Analyst $r = 9\%, g = 4.5\% \implies$ Justified Forward P/E $= 15.56 < 28$ (overvalued).

---

### Visualizer 5: Cash Flow Additivity & No-Arbitrage Lab (Forward Rates, FX Parity & Binomial Options)

- **Proposed `id`:** `qm-cashflow-additivity-arb`
- **Proposed `slug`:** `cash-flow-additivity-no-arbitrage`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for 1-period binomial call/put price or hedge ratio $h$ across Spot $S_0$ vs. Strike $X$, or FX forward premium across $r_f - r_d$ vs. $T$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Implied Forward Interest Rate** (Eqs. 25–26, PDF pp. 175–176):
  $$FV_2 = PV_0 \times (1 + r_2)^2 = PV_0 \times (1 + r_1) \times (1 + F_{1,2}) \implies F_{1,2} = \frac{(1 + r_2)^2}{1 + r_1} - 1$$
- **No-Arbitrage FX Forward Rate (Continuous Compounding)** (Exhibit 17, PDF pp. 177–178):
  $$F_{0, f/d} = S_{0, f/d} \cdot e^{(r_f - r_d) T}$$
- **One-Period Binomial Option Pricing via Hedge Ratio & Replicating Portfolio** (Exhibits 18–20, PDF pp. 180–184):
  $$c_1^u = \max(0, S_1^u - X), \quad c_1^d = \max(0, S_1^d - X), \qquad h_{\text{call}} = \frac{c_1^u - c_1^d}{S_1^u - S_1^d}, \qquad c_0 = h S_0 - \frac{h S_1^u - c_1^u}{1 + r}$$
  $$p_1^u = \max(0, X - S_1^u), \quad p_1^d = \max(0, X - S_1^d), \qquad h_{\text{put}} = \frac{p_1^d - p_1^u}{S_1^u - S_1^d}, \qquad p_0 = \frac{h S_1^u + p_1^u}{1 + r} - h S_0$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| 1-Yr & 2-Yr Spot Rates | $r_1, r_2$ | `-0.02` | `0.15` | `0.001` | `0.025, 0.035` | $r_1, r_2 > -1$ |
| FX Spot Rate ($f/d$) | $S_{0, f/d}$ | `0.50` | `200` | `0.01` | `134.40` | $S_0 > 0$ |
| Foreign & Domestic Rates | $r_f, r_d$ | `-0.02` | `0.15` | `0.001` | `0.0005, 0.02` | Continuous compounding; $T \in [0.25, 5]$ |
| Stock Spot, Up, Down | $S_0, S_1^u, S_1^d$ | `10` | `200` | `1` | `40, 56, 32` | No-arbitrage: $S_1^d < S_0(1 + r) < S_1^u$ |
| Option Strike & Risk-Free Rate | $X, r$ | `10 / 0` | `200 / 0.15` | `1 / 0.005` | `50 / 0.05` | $X > 0$, $r > -1$ |

#### Key Visual Intuition
- **Three-Mode No-Arbitrage Workspace:**
  1. *Forward Rate Bridge:* Two-path timeline comparing 2-year spot compounding vs. 1-year rollover; entering a misquoted forward highlights the exact riskless arbitrage profit.
  2. *FX Parity Curve:* Plots $F_{0, f/d}$ vs. rate differential $(r_f - r_d)$, showing forward premium/discount symmetry and arbitrage flow arrows when market quote deviates.
  3. *Binomial Tree & Replicating Portfolio:* Interactive 1-period tree displaying stock nodes ($S_0 \to S_1^u, S_1^d$), option payoffs, hedge ratio $h$, and the risk-free hedged portfolio payoff $V_1^u = V_1^d$ discounted at $1 + r$.

#### Worked Examples (Vitest Ground Truth)
1. **Implied 1-Year Forward Rate (PDF p. 175):**
   - *Inputs:* $r_1 = 2.50\%$, $r_2 = 3.50\%$, $PV_0 = 100$. *Expected Outputs:* $FV_2 = 107.12$, $F_{1,2} = 4.51\%$.
2. **USD/JPY 6-Month FX Forward (Exhibit 17, PDF pp. 177–178):**
   - *Inputs:* $S_{0, \text{JPY/USD}} = 134.40$, $r_{\text{USD}} = 2.00\%$, $r_{\text{JPY}} = 0.05\%$, $T = 0.5$.
   - *Expected Output:* $F_{0, \text{JPY/USD}} = 133.096$.
3. **One-Period Binomial Call & Put (Exhibits 18–20, PDF pp. 180–184):**
   - *Inputs:* $S_0 = 40$, $S_1^u = 56$, $S_1^d = 32$, $X = 50$, $r = 5\%$.
   - *Expected Outputs:* Call: $c_1^u = 6, c_1^d = 0, h = 0.25, V_1 = 8, c_0 = 2.38$. Put: $p_1^u = 0, p_1^d = 18, h = 0.75, V_1 = 42, p_0 = 10.00$.

---

## Learning Module 5: Statistical Characteristics of Asset Returns

- **PDF Pages:** 197–258
- **Status:** Net-new (no live visualizer).

### Visualizer 6: Return Moments, Outliers, Dispersion & Downside Semi-Deviation

- **Proposed `id`:** `qm-return-moments-dispersion`
- **Proposed `slug`:** `return-moments-downside-dispersion`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(histogram + box-and-whisker + skewed/leptokurtic density overlay + downside tail shading).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Arithmetic Mean & Tukey Outlier Fences** (Eq. 1, p. 202; Exhibit 12, pp. 211–213):
  $$\bar{X} = \sum_{i=1}^{n} \frac{x_i}{n}, \qquad \text{IQR} = Q_3 - Q_1, \qquad \text{Fences} = \left[Q_1 - 1.5\times\text{IQR},\; Q_3 + 1.5\times\text{IQR}\right]$$
- **Range, Mean Absolute Deviation & Median Absolute Deviation** (Eqs. 4–6, PDF pp. 213–214):
  $$\text{Range} = \text{Maximum value} - \text{Minimum value}, \qquad \text{MAD} = \sum_{i=1}^{n}\frac{|X_i - \bar{X}|}{n}, \qquad \text{Median AD} = \text{Median}\bigl(|X_i - \text{Median}(X)|\bigr)$$
- **Population & Sample Variance / Standard Deviation & Root-of-Time Scaling** (Eqs. 7–10, p. 218; p. 222):
  $$\sigma^2 = \sum_{i=1}^{n}\frac{(X_i - \mu)^2}{n}, \qquad s^2 = \sum_{i=1}^{n}\frac{(X_i - \bar{X})^2}{n - 1}, \qquad \sigma_{\text{Monthly}} \approx \sqrt{T}\,\sigma_{\text{Daily}}$$
- **Sample Skewness & Excess Kurtosis** (Eqs. 11–12, PDF pp. 228, 230):
  $$\text{Skew}(X) = \frac{1}{n}\sum_{i=1}^{n}\left(\frac{X_i - \bar{X}}{s}\right)^3, \qquad \text{Kurt}_E(X) = \frac{1}{n}\sum_{i=1}^{n}\left(\frac{X_i - \bar{X}}{s}\right)^4 - 3$$
- **Covariance, Correlation, Target Downside Deviation & Coefficient of Variation** (Eqs. 13–17, PDF pp. 235–247):
  $$\sigma_{X,Y} = \sum_{i=1}^{n}\frac{(X_i - \mu_X)(Y_i - \mu_Y)}{n}, \qquad \rho_{X,Y} = \frac{\sigma_{XY}}{\sigma_X \sigma_Y}$$
  $$\sigma_{\text{Semi}}^2 = \sum_{i:\, x_i < \bar{X}}^{n}\frac{(X_i - \bar{X})^2}{n}, \qquad s_{\text{Target}} = \sqrt{\sum_{\text{for all } X_i \le B}^{n}\frac{(X_i - B)^2}{n - 1}}, \qquad \text{CV} = \frac{s}{\bar{X}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Target Return Threshold | $B$ | `-0.10` | `0.15` | `0.005` | `0.03` | Used for $s_{\text{Target}}$; denominator is always $n - 1$ |
| Outlier Shock (Draggable Point) | $X_{\text{shock}}$ | `-0.40` | `0.40` | `0.01` | `-0.04` | Demonstrates mean vs. median & MAD vs. $s$ sensitivity |
| Skewness / Tail Shape Control | $\text{Skew}, \text{Kurt}_E$ | `-2.0 / -1.0` | `2.0 / 6.0` | `0.1` | `-0.66 / 4.49` | Parametric density overlay vs. Normal baseline |
| Scaling Horizon (Days) | $T$ | `1` | `252` | `1` | `22` | $T > 0$ ($\sqrt{T}$ volatility scaling) |
| Sample Size | $n$ | `5` | `500` | `1` | `12` | $n \ge 2$ for sample $s^2$ and $s_{\text{Target}}$ |

#### Key Visual Intuition
- **Interactive Distribution & Boxplot Strip:** Shows Mean, Median, and Mode markers separating dynamically as skewness moves away from 0, with Tukey outlier fences ($Q_1 - 1.5\text{IQR}, Q_3 + 1.5\text{IQR}$) highlighted.
- **Downside Target Shading:** Vertical slider for target $B$ shades all observations $X_i \le B$, updating $s_{\text{Target}}$ alongside full sample $s$ so candidates immediately see why $s_{\text{Target}}$ divides by $n - 1$ (all observations), not just the count below $B$.
- **Leptokurtic vs. Normal Overlay:** Overlays a normal curve ($\text{Kurt}_E = 0$) against fat-tailed return distributions ($\text{Kurt}_E > 0$), highlighting taller peak and heavier tails.

#### Worked Examples (Vitest Ground Truth)
1. **Target Downside Deviation (Case Study, PDF pp. 246–247):**
   - *Inputs:* $n = 12$ monthly returns `[5, 3, -1, -4, 4, 2, 0, 4, 3, 0, 6, 5]` (%), $B = 3\%$.
   - *Expected Output:* Deviations below $3\%$ are `[-4, -7, -1, -3, -3]`, sum of squares $= 84$, $s_{\text{Target}} = \sqrt{84/11} = 2.7634\%$.
2. **Sample vs. Population Std Dev & Target Downside Deviation (Practice Problems 6–8, PDF pp. 252, 256–257):**
   - *Inputs:* $n = 10$ returns `[4.5, 6.0, 1.5, -2.0, 0.0, 4.5, 3.5, 2.5, 5.5, 4.0]` (%), $B = 2.0\%$.
   - *Expected Outputs:* $\bar{X} = 3.00\%$, Median $= 3.75\%$, Sample $s = 2.53\%$ ($2.5276\%$), Population $\sigma = 2.40\%$, $s_{\text{Target}} = 1.50\%$.
3. **Coefficient of Variation (Question Set 4 Q4, PDF pp. 248–249):**
   - *Inputs:* Utilities ($\bar{X}=2.10\%, s=1.23\%$), Materials ($\bar{X}=1.25\%, s=1.35\%$), Industrials ($\bar{X}=3.01\%, s=1.52\%$).
   - *Expected Outputs:* $\text{CV} = 0.59,\; 1.08,\; 0.51$.

---

## Learning Module 6: Statistical Distributions for Financial Asset Prices and Returns

- **PDF Pages:** 259–318
- **Status:** Net-new (no live visualizer). Naturally splits into two cohesive visualizers: (1) Finance Distributions Explorer (PMF/PDF/CDF + Binomial Tree + Poisson Hazard + Log-Normal GBM), and (2) Conditional Expectations & Bayesian Updating Tree.

### Visualizer 7: Finance Probability Distributions Explorer (7 Distributions + Binomial Tree & Default Hazard)

- **Proposed `id`:** `qm-finance-distributions`
- **Proposed `slug`:** `finance-probability-distributions`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(PMF/PDF + CDF dual-plot with shaded interval $P(a \le X \le b)$ and moment readouts).*

#### Exact LaTeX Formulas (Verbatim CFA Notation — Exhibits 18–19, PDF pp. 289–290)
- **Discrete Uniform** ($n = b - a + 1$):
  $$p_X(x) = \frac{1}{b - a + 1}, \quad \mu = \frac{a + b}{2}, \quad \sigma^2 = \frac{(b - a + 1)^2 - 1}{12}, \quad \text{Kurt}_E = -\frac{6(n^2 + 1)}{5(n^2 - 1)}$$
- **Binomial & Stock Price Tree** ($B(n, p)$, $i + j = n$):
  $$p_X(x) = \binom{n}{x} p^x (1 - p)^{n-x}, \quad \mu = np, \quad \sigma^2 = np(1 - p), \quad \text{Skew} = \frac{1 - 2p}{\sqrt{np(1-p)}}, \quad S_{i,j} = S_0 u^i d^j$$
- **Poisson & Default Hazard Intensity** ($\lambda > 0, t > 0$):
  $$P[k \text{ events in } t] = \frac{(\lambda t)^k}{k!} e^{-\lambda t}, \quad P(\text{No default}) = e^{-\lambda t}, \quad P(\text{Default}) = 1 - e^{-\lambda t}, \quad E[t_d] = \frac{1}{\lambda}$$
- **Continuous Uniform** ($a < b$):
  $$f_X(x) = \frac{1}{b - a}, \quad F_X(x) = \frac{x - a}{b - a}, \quad \mu = \frac{a + b}{2}, \quad \sigma^2 = \frac{(b - a)^2}{12}, \quad \text{Kurt}_E = -\frac{6}{5}$$
- **Normal** ($\sigma > 0$):
  $$f_X(x) = \frac{1}{\sigma\sqrt{2\pi}} e^{-\frac{1}{2}\left(\frac{x - \mu}{\sigma}\right)^2}, \qquad F_X(x) = \Phi\!\left(\frac{x - \mu}{\sigma}\right)$$
- **Log-Normal & GBM Price Drift** ($x > 0, \sigma > 0$):
  $$f_Y(x) = \frac{1}{x\sigma\sqrt{2\pi}} e^{-\frac{(\ln x - \mu)^2}{2\sigma^2}}, \qquad \mu_Y = e^{\mu_X + \frac{\sigma_X^2}{2}}, \qquad \sigma_Y^2 = \left(e^{\sigma_X^2} - 1\right) e^{2\mu_X + \sigma_X^2}$$
  $$\ln(S_T) = \ln(S_0) + \left(\mu - \frac{\sigma^2}{2}\right)T, \qquad \sigma_T = \sigma\sqrt{T}$$
- **Logistic** (scale $s > 0$, denoted $\beta$ in Exhibit 19):
  $$f_X(x) = \frac{e^{-(x - \mu)/s}}{s\left(e^{-(x - \mu)/s} + 1\right)^2}, \qquad F_X(x) = \frac{1}{e^{-(x - \mu)/s} + 1}, \qquad \sigma^2 = \frac{s^2 \pi^2}{3}, \quad \text{Kurt}_E = 1.2$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Distribution Family | — | discrete | discrete | — | `lognormal` | `discrete-uniform`, `binomial`, `poisson`, `continuous-uniform`, `normal`, `lognormal`, `logistic` |
| Location / Drift | $\mu$ | `-0.20` | `0.30` | `0.01` | `0.08` | Real-valued |
| Scale / Volatility | $\sigma$ or $s$ | `0.02` | `0.80` | `0.01` | `0.20` | Strictly $> 0$ |
| Binomial Trials & Prob | $n, p$ | `1 / 0.05` | `50 / 0.95` | `1 / 0.05` | `10 / 0.50` | $n \in \mathbb{Z}^+, p \in (0, 1)$ |
| Poisson Hazard Rate & Horizon | $\lambda, t$ | `0.005 / 0.5` | `0.25 / 20` | `0.005 / 0.5` | `0.02 / 1` | $\lambda > 0, t > 0$ |
| Interval Bounds | $[a, b]$ | dynamic | dynamic | `0.01` | `[-1σ, +1σ]` | $a < b$; shades exact area $F(b) - F(a)$ |

#### Key Visual Intuition
- **Linked PMF/PDF & CDF View:** Dragging interval handles $[a, b]$ shades the exact area under $f_X(x)$ and highlights the matching vertical jump $F(b) - F(a)$ on the CDF.
- **Normal vs. Logistic Tail Comparison:** Toggleable Normal reference overlay shows why the Logistic distribution ($\text{Kurt}_E = 1.2$) has heavier tails for the same variance.
- **Log-Normal Right-Skew & Price Floor:** Shows the hard zero-price floor ($S_T > 0$) and the separation between median $S_0 e^{(\mu - \sigma^2/2)T}$ and mean $S_0 e^{\mu T}$ as $\sigma$ grows.

#### Worked Examples (Vitest Ground Truth)
1. **Binomial Stock Price Tree (Exhibit 10, PDF pp. 276–277):**
   - *Inputs:* $S_0 = 100$, $u = 1.1$, $d = 0.9$, $n = 3$.
   - *Expected Terminal Nodes:* $133.10,\; 108.90,\; 89.10,\; 72.90$.
2. **Poisson Corporate Default Hazard (PDF pp. 278–279 & Practice Problem 5, p. 315):**
   - *Inputs:* $\lambda = 0.02, t = 1 \implies P(\text{Default}) = 1 - e^{-0.02} = 1.98\%$, $P(\text{No default}) = 98.02\%$, $E[t_d] = 50\text{ yrs}$.
   - *Inputs:* $\lambda = 0.03, t = 5 \implies P(\text{Default}) = 1 - e^{-0.15} = 13.93\%$.
3. **Log-Normal Asset Price (Case Study, PDF p. 286 & KC Q3, p. 288):**
   - *Inputs:* $S_0 = 100, \mu = 8\%, \sigma = 20\%, T = 1 \implies \ln(S_1) = 4.6652$, $S_1 = 106.19$, $\sigma_T = 0.20$.
   - *Inputs:* $S_0 = 50, \mu = 10\%, \sigma = 15\%, T = 2 \implies \ln(S_2) = 4.0895$, $S_2 = 59.71$.

---

### Visualizer 8: Conditional Expectations Probability Tree & Bayesian Updating

- **Proposed `id`:** `qm-conditional-bayes-tree`
- **Proposed `slug`:** `conditional-expectation-bayes-tree`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(interactive multi-period node tree + Prior-to-Posterior probability bar shift).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Unconditional & Conditional Expectation and Variance** (Eqs. 5–8, 27–33, PDF pp. 268, 295–299):
  $$E[X \mid Y = y] = \sum_x x \times P(X = x \mid Y = y), \qquad \text{Var}(X \mid Y = y) = E[X^2 \mid Y = y] - (E[X \mid Y = y])^2$$
  $$E[X] = \sum_{i=1}^{n} E[X \mid S_i] \times P(S_i)$$
- **Bayes' Theorem & Total Probability Rule** (Eqs. 34–35, PDF pp. 304–305):
  $$P(A \mid B) = \frac{P(B \mid A)\,P(A)}{P(B)}, \qquad P(B) = \sum_{i=1}^{n} P(B \mid A_i)\,P(A_i)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Prior Probabilities (3 States) | $P(A_1), P(A_2), P(A_3)$ | `0.01` | `0.98` | `0.01` | `0.45, 0.30, 0.25` | Auto-normalized so $\sum P(A_i) = 1$ |
| Conditional Likelihoods | $P(B \mid A_i)$ | `0.01` | `0.99` | `0.01` | `0.75, 0.20, 0.05` | Each in $[0, 1]$; $P(B) > 0$ |
| Tree Initial Price & Step | $P_0, \Delta P$ | `50 / 1` | `200 / 30` | `5 / 1` | `100 / 10` | Additive 3-period binomial tree |
| Up-Move Probability | $p$ | `0.05` | `0.95` | `0.05` | `0.60` | $p \in (0, 1)$ |

#### Key Visual Intuition
- **Interactive Bayesian Probability Flow (Sankey / Stacked Bars):** Displays Priors $P(A_i)$ flowing through likelihood gates $P(B \mid A_i)$ into joint probabilities $P(A_i \cap B)$, then renormalizing by $P(B)$ into Posteriors $P(A_i \mid B)$ — visually demonstrating base-rate effects.
- **Clickable 3-Period Tree:** Clicking any intermediate node ($t=1$ or $t=2$) dims unreachable branches and immediately updates $E[P_3 \mid \text{node}]$ and $\text{Var}(P_3 \mid \text{node})$, illustrating how conditioning shrinks remaining variance.

#### Worked Examples (Vitest Ground Truth)
1. **EcoMed A/S Bayesian Updating (Case Study, PDF pp. 306–309):**
   - *Inputs:* Priors $[0.45, 0.30, 0.25]$, Likelihoods $[0.75, 0.20, 0.05]$.
   - *Expected Outputs:* $P(S) = 0.41$; Posteriors $P(\text{Exceed} \mid S) = 82.32\%$, $P(\text{Meet} \mid S) = 14.63\%$, $P(\text{Fall short} \mid S) = 3.05\%$.
2. **Three-Period Additive Binomial Tree Conditional Variance (Exhibits 25–27, PDF pp. 299–302):**
   - *Inputs:* $P_0 = 100$, step $\pm 10$, $p = 0.60$, $n = 3$.
   - *Expected Outputs:* Unconditional $E[P_3] = 106, \text{Var}(P_3) = 288$; Given $P_1 = 110$: $E = 114, \text{Var} = 192$; Given $P_2 = 100$: $E = 102, \text{Var} = 96$.

---

## Learning Module 7: Estimation and Hypothesis Testing

- **PDF Pages:** 319–390
- **Status:** Listed as `queued` in `src/curriculum/taxonomy-2027.ts` (not `live`). Splits cleanly into (1) CLT, Confidence Intervals & Parametric VaR, and (2) Parametric & Non-Parametric Hypothesis Testing + Power Suite.

### Visualizer 9: Central Limit Theorem, Confidence Intervals & Parametric VaR

- **Proposed `id`:** `qm-clt-ci-var`
- **Proposed `slug`:** `clt-confidence-intervals-var`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(sampling distribution narrowing as $n$ rises + CI bracket + left-tail VaR shaded region).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **CLT Sampling Distribution & Standard Error** (Eqs. 1–2, PDF pp. 323, 325):
  $$E[\bar{x}] = \mu_{\bar{x}} = \mu, \qquad \sigma_{\bar{x}}^2 = \frac{\sigma^2}{n}, \qquad \text{SE} = \frac{\sigma}{\sqrt{n}}, \qquad Z = \frac{\bar{x} - \mu}{\sigma / \sqrt{n}}$$
- **Confidence Interval for Population Mean** (Eqs. 3–4, PDF p. 325):
  $$\bar{x} \pm Z_{\frac{\alpha}{2}} \times \frac{\sigma}{\sqrt{n}}$$
- **Parametric Value at Risk (Zero-Mean Normal)** (Eq. 5, PDF p. 330):
  $$\text{VaR} = Z \times \sigma \times P$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Sample Mean Return | $\bar{x}$ | `-0.05` | `0.10` | `0.0005` | `0.0049` | Monthly or annual decimal |
| Sample / Pop Std Dev | $\sigma$ or $s$ | `0.005` | `0.30` | `0.001` | `0.0438` | Strictly $> 0$ |
| Sample Size | $n$ | `5` | `1000` | `1` | `408` | $n \ge 2$ ($n \ge 30$ for CLT normality) |
| Confidence Level | $1 - \alpha$ | `0.90` | `0.99` | discrete | `0.95` | `90%`, `95%`, `99%` |
| Portfolio Value (for VaR) | $P$ | `100000` | `100000000` | `100000` | `10000000` | $P > 0$ |

#### Key Visual Intuition
- **Narrowing Bell Curve:** Overlays the wide population distribution $N(\mu, \sigma^2)$ against the sharp sampling distribution $N(\mu, \sigma^2/n)$, visually showing the $1/\sqrt{n}$ diminishing returns of larger samples on Margin of Error.
- **One-Tailed VaR Cut:** Shades the left $\alpha$ tail (e.g., 1% at $Z = 2.33$ or 5% at $Z = 1.645$) of the portfolio P/L curve, displaying the exact currency loss threshold.

#### Worked Examples (Vitest Ground Truth)
1. **Gold Monthly Return Confidence Intervals (Exhibit 3, PDF pp. 327–328):**
   - *Inputs:* $n = 408$, $\bar{x} = 0.49\%$, $s = 4.38\%$.
   - *Expected Outputs:* $\text{SE} = 0.2168\%$ ($\approx 0.22\%$); 95% CI ($Z = 1.96$) $= [0.06\%, 0.92\%]$; 99% CI ($Z = 2.576$) $= [-0.08\%, 1.06\%]$.
2. **Gold Monthly 99% Parametric VaR (PDF pp. 330–331):**
   - *Inputs:* $P = 10000000$ GBP, $\sigma = 5.02\%$, $Z = 2.33$.
   - *Expected Output:* $\text{VaR}_{99\%} = \text{GBP } 1169660$.

---

### Visualizer 10: Parametric & Non-Parametric Hypothesis Testing & Power Suite

- **Proposed `id`:** `qm-hypothesis-testing-power`
- **Proposed `slug`:** `hypothesis-testing-power-suite`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `complex` *(requires exact $t$, $\chi^2$, and $F$ PDF/CDF/inverse-CDF solvers, non-central power computation $1 - \beta$, and contingency-table standardized residual matrix).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for Statistical Power $1 - \beta$ across Effect Size $|\mu_1 - \mu_0|$ vs. Sample Size $n$, or Contingency Table Standardized Residuals $(O_{ij} - E_{ij})/\sqrt{E_{ij}}$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation — Exhibit 11, p. 341 & Eqs. 6–15, pp. 346–377)
- **Single Mean ($t$, $\text{df} = n - 1$)** & **Single Variance ($\chi^2$, $\text{df} = n - 1$)**:
  $$t = \frac{\bar{x} - \mu_0}{s / \sqrt{n}}, \qquad \chi^2 = \frac{(n - 1) s^2}{\sigma_0^2}$$
- **Two Independent Means ($t$, pooled & unpooled)** & **Two Variances ($F$, $\text{df}_1 = n_1 - 1, \text{df}_2 = n_2 - 1$)**:
  $$t = \frac{(\bar{X}_1 - \bar{X}_2) - (\mu_1 - \mu_2)}{\sqrt{\frac{s_p^2}{n_1} + \frac{s_p^2}{n_2}}}, \qquad t_{\text{unpooled}} = \frac{(\bar{x}_1 - \bar{x}_2) - \Delta_0}{\sqrt{\frac{s_1^2}{n_1} + \frac{s_2^2}{n_2}}}, \qquad F = \frac{s_1^2}{s_2^2}$$
- **Paired Differences ($t$, $\text{df} = n - 1$)** & **Pearson / Spearman Correlation ($t$, $\text{df} = n - 2$)**:
  $$t = \frac{\bar{d} - \mu_0}{s_d / \sqrt{n}}, \qquad t = \frac{r_{XY}\sqrt{n - 2}}{\sqrt{1 - r_{XY}^2}}, \qquad r_s = 1 - \frac{6\sum d_i^2}{n(n^2 - 1)}$$
- **Chi-Square Test of Independence & Standardized Residuals ($\text{df} = (r-1)(c-1)$)**:
  $$E_{ij} = \frac{(\text{Total row } i) \times (\text{Total column } j)}{N}, \qquad \chi^2 = \sum_{i=1}^{r}\sum_{j=1}^{c} \frac{(O_{ij} - E_{ij})^2}{E_{ij}}, \qquad \text{Std. residual} = \frac{O_{ij} - E_{ij}}{\sqrt{E_{ij}}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Test Family | — | discrete | discrete | — | `single-mean-t` | `single-mean-t`, `single-var-chi2`, `two-mean-t`, `two-var-f`, `paired-t`, `correlation-t`, `chi2-independence` |
| Tail Type | — | discrete | discrete | — | `right-tail` | `two-tail`, `right-tail`, `left-tail` |
| Significance Level | $\alpha$ | `0.005` | `0.10` | `0.005` | `0.05` | $\alpha \in (0, 0.25)$ |
| Sample Mean / Hypothesized Mean | $\bar{x}, \mu_0$ | `-0.20` | `0.30` | `0.001` | `0.0717, 0` | Real-valued |
| Sample Std Dev & Size | $s, n$ | `0.01 / 3` | `0.50 / 300` | `0.001 / 1` | `0.1902 / 44` | $s > 0,\; n \ge 3$ |
| True Alternative Mean (Power) | $\mu_1$ | `-0.20` | `0.30` | `0.001` | `0.08` | Drives $H_A$ curve & Power $1 - \beta$ |

#### Key Visual Intuition
- **Dual-Density Power & Rejection-Region Plot:** Renders $H_0$ and $H_A$ curves simultaneously with distinct shaded regions for Type I error ($\alpha$), Type II error ($\beta$), Power ($1 - \beta$), critical cutoff(s), observed test statistic pin, and exact $p$-value tail shading.
- **Distribution Shape Morphing:** Switching between $t$ (symmetric, heavy-tailed at low $\text{df}$), $\chi^2$ (right-skewed), and $F$ (right-skewed ratio) makes asymmetric rejection regions immediately intuitive.

#### Worked Examples (Vitest Ground Truth)
1. **MSCI World Value Single-Mean $t$-Test (Exhibit 15, PDF pp. 346–350, 365):**
   - *Inputs:* $\bar{x} = 7.17\%$, $\mu_0 = 0$, $s = 19.02\%$, $n = 44$ ($\text{df} = 43$), right-tailed.
   - *Expected Outputs:* $t = 2.5001$, critical values $+1.6811$ ($\alpha = 5\%$) and $+2.4163$ ($\alpha = 1\%$), $p \approx 0.0081 \implies$ Reject $H_0$.
2. **MSCI Growth vs. Value $F$-Test & Paired $t$-Test (PDF pp. 357–361):**
   - *Inputs:* $s_1^2 = 0.0456, s_2^2 = 0.0362, n_1 = n_2 = 44$ ($\text{df} = 43, 43$); paired $\bar{d} = 1.64\%, s_d = 10.62\%$.
   - *Expected Outputs:* $F = 1.2595$ (crit $1.6607$ at 5%, fail to reject); paired $t = 1.0243$ (crit $\pm 2.0167$, fail to reject).
3. **European Funds Pearson Correlation $t$-Test (PDF pp. 363–364):**
   - *Inputs:* $n = 36$ ($\text{df} = 34$), $r = 0.3102$ vs. $r = 0.9231$.
   - *Expected Outputs:* $t = 1.903$ (fail to reject at $\pm 2.032$) vs. $t = 13.997$ (reject).
4. **ETF Size vs. Investment Style $\chi^2$ Independence (Exhibits 33–36, PDF pp. 377–380):**
   - *Inputs:* $3 \times 3$ table ($N = 1594, \text{df} = 4$): Value `[50, 110, 343]`, Growth `[42, 122, 202]`, Blend `[56, 149, 520]`.
   - *Expected Outputs:* $\chi^2 = 32.07 > 9.49$ (5%) and $13.28$ (1%) $\implies$ Reject $H_0$; Standardized residuals: Medium Growth $= +3.69$, Large Growth $= -2.72$.

---

## Learning Module 8: The Return and Risk of a Financial Portfolio

- **PDF Pages:** 391–462
- **Cross-Volume Overlap Notice:** Two-asset portfolio variance, MVP, efficient frontier, tangency portfolio, CAL, Sharpe ratio, and risk-averse utility indifference curves (Groups 8B/8C) are **already `live`** in `pm-two-asset-cal` (V9 LM 1). The net-new visualizer below covers the **non-overlapping** LM 8 frameworks: $N$-Asset Diversification Decay, Multi-Period Portfolio Drift, and CAPM / Beta / SML vs. CML.

### Visualizer 11: $N$-Asset Diversification Decay, Portfolio Drift & CAPM / SML vs. CML

- **Proposed `id`:** `qm-diversification-capm-sml`
- **Proposed `slug`:** `n-asset-diversification-capm-sml`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for $N$-asset portfolio volatility $\sigma_P(N, \bar{\rho})$ across number of assets $N$ vs. average correlation $\bar{\rho}$, or Beta $\beta_i$ across $\rho_{i,m}$ vs. $\sigma_i/\sigma_m$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Multi-Period Portfolio Drift** (Eqs. 6–10, PDF pp. 398–399):
  $$r_{P,t} = \sum_{i=1}^{N} w_{i,t-1} r_{i,t}, \qquad w_{i,t} = \frac{w_{i,t-1}(1 + r_{i,t})}{\sum_{j=1}^N w_{j,t-1}(1 + r_{j,t})}, \qquad \bar{r}_P^g = \left[\prod_{t=1}^{T}(1 + r_{P,t})\right]^{1/T} - 1$$
- **Equally-Weighted $N$-Asset Diversification Limit** (Eqs. 20–21, PDF pp. 415–416):
  $$\sigma_P^2 = \frac{\sigma^2}{N} + \left(1 - \frac{1}{N}\right)\bar{\rho}\,\sigma^2, \qquad \lim_{N \to \infty} \sigma_P^2 = \bar{\rho}\,\sigma^2$$
- **Capital Market Line (CML), Beta & Security Market Line (CAPM)** (Eqs. 32–37, PDF pp. 446–450):
  $$E[r] = r_f + \frac{E[r_m] - r_f}{\sigma_m}\sigma_p, \qquad \beta_i = \frac{\sigma_{i,m}}{\sigma_m^2} = \frac{\rho_{i,m} \times \sigma_i}{\sigma_m}, \qquad E[r_i] = r_f + \beta_i\bigl(E[r_m] - r_f\bigr)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Number of Assets | $N$ | `1` | `100` | `1` | `50` | $N \in \mathbb{Z}^+$ |
| Individual Asset Volatility | $\sigma$ | `0.05` | `0.50` | `0.01` | `0.20` | $\sigma > 0$ |
| Average Pairwise Correlation | $\bar{\rho}$ | `0.00` | `1.00` | `0.02` | `0.30` | Domain: $\bar{\rho} \ge -\frac{1}{N-1}$ (clamped $\ge 0$ for large $N$) |
| Risk-Free Rate & Market Return | $r_f, E[r_m]$ | `0 / 0.03` | `0.10 / 0.20` | `0.0025` | `0.02 / 0.08` | $E[r_m] > r_f$ |
| Market & Asset Volatility | $\sigma_m, \sigma_i$ | `0.05` | `0.50` | `0.005` | `0.15, 0.25` | Strictly $> 0$ |
| Asset–Market Correlation | $\rho_{i,m}$ | `-1.0` | `1.0` | `0.05` | `0.60` | $-1 \le \rho_{i,m} \le 1$ |
| Forecasted Asset Return (Alpha) | $\hat{E}[r_i]$ | `0.00` | `0.25` | `0.0025` | `0.095` | Plots $\alpha_i = \hat{E}[r_i] - E_{\text{CAPM}}[r_i]$ vs. SML |

#### Key Visual Intuition
- **$N$-Asset Risk Decay Curve:** Plots total portfolio volatility $\sigma_P(N)$ hyperbolically decaying from $\sigma$ at $N=1$ down to the horizontal systematic-risk floor $\sqrt{\bar{\rho}}\,\sigma$, shading the vanishing unsystematic risk band above the asymptote.
- **SML vs. CML Dual View:** Plots the Security Market Line ($E[r]$ vs. $\beta$) with a live security marker showing positive $\alpha$ (undervalued, above SML) or negative $\alpha$ (overvalued, below SML), paired with the CML ($E[r]$ vs. $\sigma$) showing why only diversified portfolios with $\rho_{p,m} = 1$ lie on the CML.

#### Worked Examples (Vitest Ground Truth)
1. **Example 9: $N$-Asset Diversification (PDF pp. 416–417):**
   - *Inputs:* $\sigma^2 = 0.04$ ($\sigma = 20\%$), $\bar{\rho} = 0.30$, $N = 50$.
   - *Expected Outputs:* Exact $\sigma_P^2 = 0.01256$ ($\sigma_P = 11.21\%$); Asymptotic systematic floor $\sigma_{\infty}^2 = 0.0120$ ($\sigma_{\infty} = 10.95\%$).
2. **Example 2: Multi-Period Portfolio Drift (PDF pp. 399–401):**
   - *Inputs:* Initial $w = [0.5, 0.5]$; 3-period returns $A = [20\%, -10\%, 25\%]$, $B = [5\%, 15\%, -5\%]$.
   - *Expected Outputs:* Drifted ending weights $w_{A,3} = 54.06\%, w_{B,3} = 45.94\%$; Cumulative $r_{P,T} = 24.86\%$; Geometric mean $\bar{r}_P^g = 7.68\%$; Arithmetic mean $= 7.78\%$.
3. **Knowledge Check: CML, Beta & CAPM (PDF pp. 449–450) & Example 17 LVMH (pp. 450–452):**
   - *Inputs:* $r_f = 2\%, E[r_m] = 8\%, \sigma_m = 15\%, \sigma_p = 10\%$. *Expected Outputs:* CML $E[r_p] = 6\%$, $\beta = 0.6667$, CAPM $E[r_p] = 6\%$, Market Sharpe $= 0.40$.
   - *LVMH Inputs:* $r_f = 2.560\%, E[r_m] = 9.577\%, \beta = 0.939 \implies E[r_i] = 9.149\%$.

---

## Learning Module 9: Simulation of Financial Asset Prices and Returns

- **PDF Pages:** 463–518
- **Status:** Net-new (no live visualizer).

### Visualizer 12: Historical Simulation, Bootstrap & Monte Carlo Simulation Lab

- **Proposed `id`:** `qm-simulation-lab`
- **Proposed `slug`:** `historical-bootstrap-monte-carlo-lab`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `complex` *(seeded PRNG Box–Muller normal draws, multi-step GBM path engine for European & path-dependent Asian options, bootstrap resampling with replacement, and Cholesky bivariate scatter).*
- **Recommended `supportedViews`:** `primary-2d`, `surface-3d` *(3D surface justified for Monte Carlo European/Asian option price $V_0$ across Spot Price $P_0$ vs. Volatility $\sigma$ or Time $T$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Log Return, Position P/L & Empirical Quantile Interpolation** (Eqs. 1–2, 4, PDF pp. 470–471, 475):
  $$r_t = \ln\left(\frac{P_t}{P_{t-1}}\right), \qquad \text{P/L} = \text{Position value} \times \left(e^{\text{log return}} - 1\right), \qquad x = x_1 + \frac{\text{Percentile} - p_1}{p_2 - p_1}(x_2 - x_1)$$
- **Two-Asset Portfolio Currency Variance & Parametric VaR** (Eq. 3, PDF p. 473):
  $$\sigma_p^2 = D_{HS}^2 \sigma_{HS}^2 + D_{SS}^2 \sigma_{SS}^2 + 2 D_{HS} D_{SS} \rho \sigma_{HS} \sigma_{SS}, \qquad \text{VaR}_{95\%} = z_{95\%} \times \sigma_p$$
- **Bootstrap Additive Log-Return Path & Option Payoffs** (Eqs. 5, 7, PDF pp. 481, 484, 495):
  $$P_T = P_0 \times e^{\sum_{i=1}^{n} r_i}, \qquad V_{\text{Call}} = \max[P_T - K,\; 0], \qquad V_{\text{Asian}} = \max[P_T - \bar{P},\; 0]$$
- **Monte Carlo Risk-Neutral GBM & Discounted Option Value** (Eq. 6, p. 494; Eq. 14, p. 509; p. 499):
  $$r_t = \left(r_f - \frac{\sigma^2}{2}\right) \times s + \sigma\sqrt{s}\,X, \qquad P_{t+\Delta t} = P_t \times e^{(r - 0.5\sigma^2)\Delta t + \sigma\sqrt{\Delta t}\,Z}, \qquad V_0 = E[\text{Payoff}] \times e^{-rT}$$
- **Bivariate Correlated Normal Generation (Cholesky)** (Eqs. 8–9, PDF p. 501):
  $$X_1 = \sigma_1 Z_1, \qquad X_2 = \sigma_2 \left(\rho Z_1 + \sqrt{1 - \rho^2}\,Z_2\right)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Simulation Mode | — | discrete | discrete | — | `mc-option` | `historical-var`, `bootstrap-call`, `mc-option` (European/Asian), `bivariate-cholesky` |
| Initial Price & Strike | $P_0, K$ | `10` | `250` | `1` | `85, 90` | $P_0 > 0, K > 0$ |
| Risk-Free Rate & Volatility | $r_f, \sigma$ | `0 / 0.05` | `0.15 / 0.80` | `0.005 / 0.01` | `0.05 / 0.25` | $\sigma > 0$ |
| Horizon & Steps | $T, n_{\text{steps}}$ | `0.08 / 1` | `3.0 / 252` | `0.08 / 1` | `1.0 / 21` | $\Delta t = T / n_{\text{steps}} > 0$ |
| Number of Simulated Paths | $N_{\text{sim}}$ | `100` | `5000` | `100` | `1000` | Seeded PRNG for deterministic replay |
| Bivariate Vols & Correlation | $\sigma_1, \sigma_2, \rho$ | `0.005 / -0.95` | `0.10 / 0.95` | `0.0025 / 0.05` | `0.015, 0.02, 0.30` | $-1 \le \rho \le 1$ |

#### Key Visual Intuition
- **Spaghetti Path Fan + Terminal Payoff Histogram:** Plots 50 sample GBM/bootstrap price trajectories alongside the full $N_{\text{sim}}$ terminal price & payoff histogram, marking $K$, mean $P_T$, and Monte Carlo $V_0$ vs. closed-form BSM convergence as $N_{\text{sim}}$ increases.
- **Historical vs. Parametric VaR Comparison:** Overlays empirical P/L histogram (showing fat tails & interpolated 5th percentile) against the smooth normal curve.
- **Cholesky Correlation Cloud:** Live 2D scatter of $(X_1, X_2)$ tilting from a circle ($\rho = 0$) into a sharp diagonal ellipse ($\rho \to \pm 1$).

#### Worked Examples (Vitest Ground Truth)
1. **Historical vs. Parametric 95% VaR — HSI & CSI 300 (Exhibits 8–9, PDF pp. 471–473):**
   - *Inputs:* $D_{HS} = 55\text{M}$, $D_{SS} = 40\text{M}$, $\sigma_{HS} = 1.3948\%$, $\sigma_{SS} = 0.9741\%$, $\rho = 0.6609$; Rank 12 $= -1624801$, Rank 13 $= -1607739$ ($N = 246$).
   - *Expected Outputs:* Historical 95% VaR (rank 12.3) $= \text{HKD } 1619682$; Parametric $\sigma_p = \text{HKD } 1.0656\text{M}$; Parametric VaR (using curriculum's $z = 1.96$) $= \text{HKD } 2.0885\text{M}$.
2. **Monte Carlo European Call Option (Exhibits 23–24, PDF pp. 492–495):**
   - *Inputs:* $P_0 = 85$, $K = 90$, $T = 1$, $\sigma = 25\%$, $r_f = 5\%$.
   - *Expected Outputs:* Risk-neutral drift $= 0.01875$; Closed-form BSM $= 8.18$ (curriculum 5,000-run MC $= 8.19$, mean $P_T = 89.46$).
3. **Bivariate Cholesky Draws (Knowledge Check 1, PDF pp. 501–502):**
   - *Inputs:* $\sigma_1 = 1.5\%$, $\sigma_2 = 2.0\%$, $\rho = 0.30$, $Z_1 = 0.4$, $Z_2 = -1.2$.
   - *Expected Outputs:* $x_1 = 0.60\%$, $x_2 = -2.05\%$.

---

## Learning Module 10: Applications of Simple Linear Regression in Finance

- **PDF Pages:** 519–582
- **Status:** Net-new (no live visualizer).

### Visualizer 13: Simple Linear Regression, ANOVA, Prediction Intervals & CAPM Beta

- **Proposed `id`:** `qm-simple-linear-regression`
- **Proposed `slug`:** `simple-linear-regression-capm`
- **Proposed `topicSlug`:** `v1-quantitative-methods`
- **Complexity:** `complex` *(interactive OLS solver, residual diagnostics, ANOVA $F$-test & $t$-tests, hyperbolic prediction interval band, log-lin / lin-log / log-log transformations, and CAPM excess-return regression).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for SSE($b_0, b_1$) loss bowl showing the exact OLS global minimum at $(\hat{b}_0, \hat{b}_1)$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Population Model, OLS Estimators & SSE** (Eqs. 1–7, PDF pp. 525–528):
  $$Y_i = b_0 + b_1 X_i + \epsilon_i, \qquad \hat{Y}_i = \hat{b}_0 + \hat{b}_1 X_i, \qquad e_i = Y_i - \hat{Y}_i, \qquad \text{SSE} = \sum_{i=1}^{n}(Y_i - \hat{Y}_i)^2$$
  $$\hat{b}_1 = \frac{\sum_{i=1}^{n}(Y_i - \bar{Y})(X_i - \bar{X})}{\sum_{i=1}^{n}(X_i - \bar{X})^2}, \qquad \hat{b}_0 = \bar{Y} - \hat{b}_1 \bar{X}$$
- **ANOVA Decomposition, $R^2$, $F$-Statistic & Standard Error of Estimate** (Eqs. 9–15, PDF pp. 540–545):
  $$\text{SST} = \text{SSR} + \text{SSE}, \qquad R^2 = \frac{\text{SSR}}{\text{SST}} = r^2, \qquad \text{MSR} = \frac{\text{SSR}}{1}, \qquad \text{MSE} = \frac{\text{SSE}}{n - 2}$$
  $$F = \frac{\text{MSR}}{\text{MSE}}, \qquad s_e = \sqrt{\text{MSE}} = \sqrt{\frac{\sum_{i=1}^{n}(Y_i - \hat{Y}_i)^2}{n - 2}}$$
- **Slope & Intercept $t$-Tests** (Eqs. 16–19, PDF p. 546):
  $$t = \frac{\hat{b}_1 - B_1}{s_{\hat{b}_1}}, \quad s_{\hat{b}_1} = \frac{s_e}{\sqrt{\sum_{i=1}^{n}(X_i - \bar{X})^2}}; \qquad t = \frac{\hat{b}_0 - B_0}{s_{\hat{b}_0}}, \quad s_{\hat{b}_0} = s_e \sqrt{\frac{1}{n} + \frac{\bar{X}^2}{\sum_{i=1}^{n}(X_i - \bar{X})^2}}$$
- **Forecast Standard Error & Prediction Interval** (Eqs. 20–23, PDF pp. 550–551):
  $$\hat{Y}_f = \hat{b}_0 + \hat{b}_1 X_f, \qquad s_f = s_e \sqrt{1 + \frac{1}{n} + \frac{(X_f - \bar{X})^2}{\sum_{i=1}^{n}(X_i - \bar{X})^2}}, \qquad \text{PI} = \hat{Y}_f \pm t_{\text{critical for }\alpha/2}\,s_f$$
- **Log Functional Forms** (Eqs. 24–26, PDF pp. 554–556):
  $$\text{Log-Lin: } \ln Y_i = b_0 + b_1 X_i + \varepsilon_i \;(Y_i > 0), \quad \text{Lin-Log: } Y_i = b_0 + b_1 \ln X_i + \varepsilon_i \;(X_i > 0), \quad \text{Log-Log: } \ln Y_i = b_0 + b_1 \ln X_i + \varepsilon_i$$
- **Empirical CAPM Regression** (Eqs. 27–29, PDF pp. 566–567):
  $$Z_{i,t} = r_{i,t} - r_{f,t}, \qquad Z_{m,t} = r_{m,t} - r_{f,t}, \qquad Z_{i,t} = b_0 + b_1 Z_{m,t} + \epsilon_i$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Dataset Preset | — | discrete | discrete | — | `gdp-inflation` | `gdp-inflation` (Ex. 2), `swiss-log-lin` (Ex. 26), `lvmh-capm` (Ex. 29), `synthetic-noise` |
| Functional Form | — | discrete | discrete | — | `linear` | `linear`, `log-lin`, `lin-log`, `log-log` (enforces $X > 0$ / $Y > 0$) |
| Forecast Input | $X_f$ | `-5` | `10` | `0.1` | `4.0` | Shows prediction interval widening away from $\bar{X}$ |
| Significance Level | $\alpha$ | `0.01` | `0.10` | `0.01` | `0.05` | Controls $t_{\text{crit}}$ for PI and coefficient CIs |
| Hypothesized Slope | $B_1$ | `-2.0` | `2.0` | `0.1` | `0.0` | Set to `1.0` for CAPM defensive/aggressive beta test |
| Residual Noise / Outlier Shift | $\sigma_\epsilon, \Delta Y_{\text{out}}$ | `0 / -10` | `5 / 10` | `0.1` | `0 / 0` | Live leverage/outlier perturbation |

#### Key Visual Intuition
- **Interactive Scatter + OLS Line + Hyperbolic Prediction Fan:** Shows data points, vertical residual stems $e_i$ (toggleable squared-error boxes), centroid $(\bar{X}, \bar{Y})$, and the hourglass-shaped prediction interval $\hat{Y}_f \pm t_{\text{crit}} s_f$ that is narrowest at $X_f = \bar{X}$ and flares outward for extrapolation.
- **ANOVA Decomposition Bar & Residual Panel:** Stacked horizontal bar splitting $\text{SST} = \text{SSR} + \text{SSE}$ (visualizing $R^2$ directly), paired with a residual plot $e_i$ vs. $X_i$ to diagnose non-linearity or heteroskedasticity.
- **2D Heatmap (SSE Surface):** Plots $\text{SSE}(b_0, b_1)$ contours with crosshair at the exact OLS minimum $(\hat{b}_0, \hat{b}_1)$.

#### Worked Examples (Vitest Ground Truth)
1. **Real GDP Growth vs. Inflation OLS & ANOVA (Exhibits 2, 11, 13; PDF pp. 528–530, 541–545):**
   - *Inputs:* $n = 20$, $\bar{X} = 2.63$, $\bar{Y} = 4.92$, $\sum(Y_i - \bar{Y})(X_i - \bar{X}) = 62.13$, $\sum(X_i - \bar{X})^2 = 49.10$, $\text{SST} = 122.37$.
   - *Expected Outputs:* $\hat{b}_1 = 1.27$, $\hat{b}_0 = 1.59$; $\text{SSR} = 78.62$, $\text{SSE} = 43.75$; $R^2 = 0.6425$ (`64%`), $\text{MSE} = 2.43$, $F = 32.35$, $s_e = 1.56$.
2. **Swedish Inflation Forecast Unbiasedness Test (Exhibit 14, PDF pp. 547–548):**
   - *Inputs:* $n = 60$ ($\text{df} = 58$), $\hat{b}_0 = 0.0001$ ($s_{\hat{b}_0} = 0.0002$), $\hat{b}_1 = 0.9830$ ($s_{\hat{b}_1} = 0.0155$), $t_{\text{crit}} = \pm 2.0017$.
   - *Expected Outputs:* $t(b_1 = 1) = -1.0968$, $t(b_0 = 0) = 0.5000$ (fail to reject both $\implies$ unbiased).
3. **Swiss Companies Log-Lin Prediction (Exhibit 26, PDF pp. 563–566):**
   - *Inputs:* $n = 34$ ($\text{df} = 32$), $\ln(\text{Mkt Cap}) = 0.5987 + 0.2951 \times X$, $\text{SSR} = 102.9152, \text{SSE} = 2.2152, \text{SST} = 105.1303$, $X_f = 2$.
   - *Expected Outputs:* $R^2 = 0.9789$, $s_e = 0.2631$, predicted Mkt Cap $= e^{1.1889} = \text{CHF } 3.2835\text{B}$.
4. **LVMH CAPM Beta Regression (Exhibits 27 & 29, PDF pp. 568–571):**
   - *Inputs:* $n = 104$ ($\text{df} = 102$), $\text{SSR} = 0.108622, \text{SSE} = 0.041994, \text{SST} = 0.150616$, $\hat{\beta}_1 = 1.3684$ ($\text{SE} = 0.084$).
   - *Expected Outputs:* $R^2 = 0.721$, $t = 16.243$, 95% CI for $\beta = (1.2038,\; 1.5330)$.

---

## Learning Module 11: Introduction to Financial Data Science

- **PDF Pages:** 583–612
- **Visualizable Quantitative Formulas:** **None — purely qualitative / conceptual.**
- **Coverage Summary:** Big Data (4 Vs: Volume, Velocity, Variety, Veracity), structured vs. unstructured/alternative data, Fintech & data lakes, Machine Learning workflow (train/validation/test splits, overfitting vs. underfitting, supervised/unsupervised/reinforcement/deep learning), neural networks, NLP/LLMs, and data visualization best practices. No numerical calculations or worked quantitative examples appear in the module.

---

## Learning Module 12: Appendices A-E

- **PDF Pages:** 613–622
- **Visualizable Quantitative Formulas:** **None — static statistical reference tables only.**
- **Coverage Summary:**
  - **Appendix A (pp. 614–615):** Standard Normal CDF $P(Z \le x) = N(x)$ for $x \in [-4.00, 4.00]$.
  - **Appendix B (p. 616):** Student's $t$-Distribution critical values ($\text{df} = 1\dots 200, \infty$).
  - **Appendix C (p. 617):** Chi-Square ($\chi^2$) right-tail critical values ($\text{df} = 1\dots 100$).
  - **Appendix D (pp. 618–621):** $F$-Distribution right-tail critical values ($\alpha \in \{0.05, 0.025, 0.01, 0.005\}$).
  - **Appendix E (p. 622):** Durbin–Watson critical values ($\alpha = 0.05$, $K = 1\dots 5$, $n = 15\dots 100$).
- **Role in CharterPlot:** Implemented programmatically as pure TypeScript statistical math helpers backing Visualizers #7, #9, #10, and #13.
