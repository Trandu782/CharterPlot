# 2027 CFA Level I — Volume 7: Derivatives — Formula & Visualizer Manifest

- **Source PDF:** `Curriculum 2027 LV1/2027_CFA_L1V7_Derivs.pdf` (253 pages, 10 Learning Modules; page offset: `PDF page = Curriculum page + 8`)
- **Target `topicSlug`:** `v7-derivatives` *(Note: `src/curriculum/taxonomy-2027.ts` currently registers Volume 7 under `slug: 'derivatives'` with `modules: []`; reconcile slug when wiring new registry entries.)*
- **Live Visualizer Audit (`src/curriculum/registry.ts` & `src/curriculum/taxonomy-2027.ts`):**
  - **Already `live` in Volume 7 (SKIPPED):** **None (`0` modules).** All 10 Learning Modules of Volume 7 are currently unimplemented.
  - **Cross-Volume Complementarity (Not Duplicates):**
    - `qm-cashflow-additivity-arb` (V1 LM 4) introduces basic cash-flow additivity, two-point implied forward rates, continuous FX parity, and a minimal one-period binomial preview. Volume 7 visualizers go deeper into full **Derivatives pricing, MTM lifecycle valuation, FRA vs. STIR futures convexity bias, swap par-rate/MTM dynamics, option no-arbitrage bounds, put–call forward parity + firm value, and full delta-hedge + risk-neutral binomial replication**.
    - `ec-covered-interest-parity-forwards` (V2 LM 8) covers discrete Actual/360 FX covered interest parity and swap points. Visualizer #3 (`dv-cost-of-carry-forward-pricing`) covers continuous-compounding FX parity $F_{0,f/d}(T) = S_{0,f/d} e^{(r_f - r_d)T}$ alongside discrete/continuous equity and commodity cost-of-carry and arbitrage replication; Visualizer #4 (`dv-forward-mtm-valuation-lifecycle`) covers live FX forward MTM $V_t(T)$.
    - `cf-debt-equity-payoff-leverage` (V3 LM 2) covers corporate stakeholder debt/equity payoffs and ROE leverage. Visualizer #8 (`dv-put-call-parity-synthetics-firm`) specifically models **Put–Call Parity** ($S_0 + p_0 = c_0 + X(1+r)^{-T}$), **Put–Call Forward Parity**, synthetic replication legs, and the structural option decomposition of firm value $V_0 = c_0 + PV(D) - p_0$.
    - `fi-spot-par-forward-curves` (V6 LM 9) covers sovereign spot, par, and forward term structures. Visualizer #5 (`dv-fra-stir-futures-convexity`) focuses on **FRA PV cash settlement vs. linear STIR futures BPV convexity bias**, and Visualizer #6 (`dv-interest-rate-swap-pricing-mtm`) focuses on **Interest Rate Swap par-rate solving, FRA strip equivalence, periodic settlements, and MTM sensitivity**.
  - **ID & Path Convention:** Follows the `dv-` prefix (`src/math/derivatives/`, `src/visualizers/dv-<slug>/`).

---

## Build Batch Summary Table

The **9 cohesive visualizers** below cover every visualizable quantitative framework across all **10 Learning Modules** of Volume 7, grouped into **3 build batches** of 3 visualizers each.

| Batch | # | Proposed `id` | Proposed `slug` | Learning Module(s) | Recommended `supportedViews` | Complexity |
| :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| **Batch 1** | 1 | `dv-option-forward-payoff-lab` | `option-forward-payoff-lab` | LM 2, LM 3 | `primary-2d` | `standard` |
| **Batch 1** | 2 | `dv-futures-margin-mtm-simulator` | `futures-margin-mtm-simulator` | LM 2, LM 3, LM 6 | `primary-2d` | `standard` |
| **Batch 1** | 3 | `dv-cost-of-carry-forward-pricing` | `cost-of-carry-forward-pricing` | LM 4, LM 6 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 4 | `dv-forward-mtm-valuation-lifecycle` | `forward-mtm-valuation-lifecycle` | LM 5 | `primary-2d`, `heatmap-2d`, `surface-3d` | `standard` |
| **Batch 2** | 5 | `dv-fra-stir-futures-convexity` | `fra-stir-futures-convexity` | LM 5, LM 6 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 2** | 6 | `dv-interest-rate-swap-pricing-mtm` | `interest-rate-swap-pricing-mtm` | LM 2, LM 7 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 3** | 7 | `dv-option-bounds-moneyness-time-value` | `option-bounds-moneyness-time-value` | LM 8 | `primary-2d`, `heatmap-2d`, `surface-3d` | `complex` |
| **Batch 3** | 8 | `dv-put-call-parity-synthetics-firm` | `put-call-parity-synthetics-firm` | LM 9 | `primary-2d` | `standard` |
| **Batch 3** | 9 | `dv-one-period-binomial-option-pricing` | `one-period-binomial-option-pricing` | LM 10 | `primary-2d`, `heatmap-2d` | `complex` |

**Modules with No Standalone Visualizer (2 modules):**
- **LM 1 (`Derivative Instrument and Derivative Market Features`):** Purely qualitative/institutional introduction to derivative definitions, underlyings, OTC vs. ETD markets, and central clearing (CCP); **0 numbered equations**.
- **LM 3 (`Derivative Benefits, Risks, and Issuer and Investor Uses`):** Predominantly qualitative (price discovery, operational advantages, basis/liquidity/counterparty/systemic risk, and hedge accounting designations). Its two quantitative mechanics — **Covered Call / FX Forward Hedge payoff overlays** (Examples 1, 2, 6) and **Implicit Leverage of Spot vs. Futures Margin** (Examples 4, 5) — are integrated directly into **Visualizer #1** and **Visualizer #2** rather than split into a tiny standalone page.

---

## Learning Module 1: Derivative Instrument and Derivative Market Features

- **PDF Pages:** 11–30 (Curriculum pp. 3–22)
- **Status:** **No visualizable formulas / no standalone visualizer.** Institutional and conceptual overview covering derivative definitions, stand-alone vs. embedded derivatives, common underlyings (equities, fixed income, currencies, commodities, credit), OTC vs. exchange-traded derivative (ETD) markets, and central clearing (CCP). Contains **zero numbered equations** (only an illustrative Airbus forward contract term sheet and €30 vs. €25 settlement diagram in Exhibits 1–2).

---

## Learning Module 2: Forward Commitment and Contingent Claim Features and Instruments

- **PDF Pages:** 31–60 (Curriculum pp. 23–52)
- **Status:** Net-new (`0` live). Introduces payoff/profit equations for forwards, futures, swaps, European calls/puts (Equations 1–6), futures daily mark-to-market margin mechanics (Examples 2–3), swap net settlement (Example 4, grouped into Visualizer #6), CDS credit migration/default diagrams (Exhibit 11, qualitative approximation only), and Forward vs. Option payoff crossovers (Exhibits 12–13).

### Visualizer 1: Forward Commitments, Option Payoffs & Contingent Claim Crossover Lab

- **Proposed `id`:** `dv-option-forward-payoff-lab`
- **Proposed `slug`:** `option-forward-payoff-lab`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(single independent variable $S_T$ across hockey-stick option profiles, linear forward lines, and strategy combinations; neither heatmap nor 3D surface is justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Forward Commitment Payoff / Profit at Maturity** *(LM 2, PDF pp. 35–36 / Curriculum pp. 27–28)*:
  $$\text{Long Forward Payoff / Profit} = S_T - F_0(T), \qquad \text{Short Forward Payoff / Profit} = F_0(T) - S_T$$
- **Long Call Option Payoff & Profit — Equations (1) & (2)** *(LM 2, PDF p. 48 / Curriculum p. 40)*:
  $$c_T = \max(0, S_T - X)$$
  $$\Pi = \max(0, S_T - X) - c_0$$
- **Short Call Option Payoff & Profit** *(LM 2, PDF p. 49 / Curriculum p. 41)*:
  $$-c_T = -\max(0, S_T - X), \qquad \Pi = -\max(0, S_T - X) + c_0$$
- **Long Put Option Payoff & Profit — Equations (3) & (4)** *(LM 2, PDF p. 50 / Curriculum p. 42)*:
  $$p_T = \max(0, X - S_T)$$
  $$\Pi = \max(0, X - S_T) - p_0$$
- **Short Put Option Payoff & Profit — Equations (5) & (6)** *(LM 2, PDF p. 50 / Curriculum p. 42)*:
  $$-p_T = -\max(0, X - S_T)$$
  $$\Pi = -\max(0, X - S_T) + p_0$$
- **Forward vs. Option Crossover Thresholds ($X = F_0(T)$)** *(LM 2, PDF pp. 55–56 / Curriculum pp. 47–48)*:
  - Long Forward vs. Long Call: equal profit when $S_T - F_0(T) = -c_0 \iff S_T = F_0(T) - c_0$.
  - Long Forward vs. Short Put: equal profit when $S_T - F_0(T) = p_0 \iff S_T = F_0(T) + p_0$.
- **Covered Call Profit (LM 3 Integration)** *(LM 3, Example 2, PDF pp. 65–66 / Curriculum pp. 57–58)*:
  $$\Pi_{\text{Covered Call}} = (S_T - S_0) - \max(0, S_T - X) + c_0$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Instrument / Comparison Mode | — | discrete | discrete | discrete | `'call-vs-forward'` | `'long-short-call'`, `'long-short-put'`, `'call-vs-forward'`, `'put-vs-forward'`, `'covered-call'` |
| Exercise / Forward Price | $X = F_0(T)$ | `20` | `2000` | `5` | `1240` | Strictly $> 0$ |
| Option Premium | $c_0$ or $p_0$ | `0` | `200` | `0.5` | `24.85` | $\ge 0$; for put, $p_0 \le X$ |
| Spot Price at Maturity | $S_T$ | `0` | `2500` | `5` | `1280` | $\ge 0$; active probe marker on x-axis |
| Initial Spot Price (Covered Call) | $S_0$ | `20` | `2000` | `5` | `1180.95` | Strictly $> 0$; used in covered call mode |
| Contract Multiplier | $M$ | `1` | `1000` | `1` | `100` | Positive integer contract size (e.g., 100 units) |

#### Key Visual Intuition
- Displays dashed **Payoff** and solid **Profit** curves across $S_T$, clearly marking the **kink at $S_T = X$**, the **breakeven intercepts** ($X + c_0$ for calls, $X - p_0$ for puts), **maximum profit/loss bounds** (unlimited vs. bounded at $X - p_0$ for puts), and shaded **profit vs. loss regions**.
- In **Forward vs. Option** comparison mode (mirroring Exhibits 12–13), overlays the 45° linear forward profit line $[S_T - F_0(T)]$ against Long Call and Short Put profit curves, shading the exact crossover point ($F_0(T) - c_0$ or $F_0(T) + p_0$) where contingent claims outperform or underperform firm commitments.
- In **Covered Call** mode (mirroring LM 3 Example 2), decomposes the long underlying line + short call hockey stick into the capped upside / cushioned downside covered call profit curve.

#### Worked Examples (Vitest Ground Truth)
1. **LM 2 Example 1 — Procam Gold Forward (PDF p. 36 / Curriculum p. 28):**
   - *Inputs:* Long forward, $F_0(T) = \$1,792.13/\text{oz}$, $S_T = \$1,780.50/\text{oz}$, $M = 100\text{ oz}$.
   - *Expected Outputs:* Per-ounce payoff/profit $= -\$11.63$; total settlement $= -\$1,163.00$ (buyer pays seller).
2. **LM 2 Example 5 & Question Set Q1 — Hightest Capital SIXV Call Option (PDF pp. 48–50 / Curriculum pp. 40–42):**
   - *Inputs:* Long call, $X = \$1,240$, $c_0 = \$24.85$, $M = 100$.
   - *Expected Outputs:* Breakeven $S_T = \$1,264.85$; at $S_T = \$1,280 \Rightarrow \text{payoff } \$40, \text{ profit } \$15.15$; at $S_T = \$1,260 \Rightarrow \text{payoff } \$20, \text{ profit } -\$4.85$; at $S_T = \$1,240 \text{ or } \$1,220 \Rightarrow \text{payoff } \$0, \text{ profit } -\$24.85$.
3. **LM 2 Options Question Set Q2 — Short Put Max Profit & Loss (PDF p. 51 / Curriculum p. 43):**
   - *Inputs:* Short put, $X = \$30$, $p_0 = \$5$.
   - *Expected Outputs:* Max profit $= \$5$ (for $S_T \ge \$30$); max loss $= -\$25$ (at $S_T = \$0$).

---

### Visualizer 2: Futures Daily Mark-to-Market Margin Account & Implicit Leverage Simulator

- **Proposed `id`:** `dv-futures-margin-mtm-simulator`
- **Proposed `slug`:** `futures-margin-mtm-simulator`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(multi-day time-series margin balance trajectory with maintenance/initial margin threshold bands and variation margin call bars, plus Spot vs. Futures leverage bar comparison; 2D/3D surface not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Daily Futures Mark-to-Market Change** *(LM 2, Exhibit 2 & Example 3, PDF pp. 39–41 / Curriculum pp. 31–33; LM 6, Example 3, PDF pp. 146–148 / Curriculum pp. 138–140)*:
  $$\text{Daily MTM}_t = \pm \bigl[f_t(T) - f_{t-1}(T)\bigr] \times \text{Contract Size} \times N_{\text{contracts}}$$
  *(Positive sign for long futures; negative sign for short futures.)*
- **Margin Balance & Variation Margin Call Rule** *(LM 2, PDF pp. 38–41 / Curriculum pp. 30–33)*:
  $$\text{Balance}_t^{\text{pre}} = \text{Balance}_{t-1}^{\text{post}} + \text{Daily MTM}_t$$
  $$\text{Margin Call}_t = \begin{cases} \text{Initial Margin} - \text{Balance}_t^{\text{pre}} & \text{if } \text{Balance}_t^{\text{pre}} < \text{Maintenance Margin} \\ 0 & \text{otherwise} \end{cases}$$
  $$\text{Balance}_t^{\text{post}} = \text{Balance}_t^{\text{pre}} + \text{Margin Call}_t$$
- **Cumulative Settlement Reconciliation** *(LM 2, Example 3, PDF p. 41 / Curriculum p. 33)*:
  $$\text{Total Gain (Loss)} = \bigl[f_T(T) - f_0(T)\bigr] \times \text{Contract Size} \times N_{\text{contracts}} = (\text{Balance}_T - \text{Initial Margin}) - \sum_{t=1}^{T} \text{Margin Call}_t$$
- **Implicit Leverage: Spot vs. Futures Outlay & Borrowed Financing** *(LM 3, Examples 4–5, PDF pp. 68–72 / Curriculum pp. 60–64)*:
  $$\text{Spot Return} = \frac{M(S_T - S_0)}{M S_0}, \qquad \text{Futures Return on Initial Margin} = \frac{M\bigl(S_T - f_0(T)\bigr)}{\text{Initial Margin}}$$
  $$\text{Financing Cost} = \text{Cash Outlay} \times r_{\text{borrow}} \times T, \qquad \text{Leverage Ratio} = \frac{M S_0}{\text{Cash Outlay (or Financing Cost)}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Position Side | — | discrete | discrete | discrete | `'long'` | `'long'` or `'short'` |
| View Mode | — | discrete | discrete | discrete | `'margin-path'` | `'margin-path'`, `'forward-vs-futures-mtm'`, or `'implicit-leverage'` |
| Initial Futures Price | $f_0(T)$ | `50` | `3000` | `1` | `1792.13` | Strictly $> 0$ |
| Contract Size | $M$ | `1` | `1000` | `10` | `100` | Ounces / barrels / shares per contract |
| Initial Margin | $\text{IM}$ | `500` | `25000` | `50` | `4950` | Strictly $> \text{MM}$ |
| Maintenance Margin | $\text{MM}$ | `250` | `20000` | `50` | `4500` | Dynamic bound: $0 < \text{MM} \le \text{IM}$ |
| Daily Path Shock Multiplier | $\alpha$ | `0.25` | `2.50` | `0.05` | `1.00` | Scales the 6-day price path around $f_0(T)$ to trigger/avoid margin calls |
| Borrowing Rate (Leverage Mode) | $r_{\text{borrow}}$ | `0.00` | `0.15` | `0.0025` | `0.05` | Annualized borrowing rate for LM 3 Ex. 4–5 |

#### Key Visual Intuition
- **Margin Path Mode (mirrors LM 2 Example 3):** Plots the daily futures margin account balance step-trajectory against horizontal **Initial Margin** and **Maintenance Margin** bands, highlighting each maintenance breach in red and showing vertical **Variation Margin Call** bars that snap the balance back to Initial Margin. Also verifies visually that cumulative futures MTM equals the forward's lump-sum maturity settlement.
- **Forward vs. Futures MTM Reset Mode (mirrors LM 6 Example 3):** Contrasts the futures contract's daily MTM resetting to `0` (with cash transferred via margin) against the forward contract's accumulating unrealized MTM $V_t(T) = S_t - F_0(T)(1+r)^{-(T-t)}$ (representing growing counterparty credit exposure).
- **Implicit Leverage Mode (mirrors LM 3 Examples 4–5):** Side-by-side return magnification chart comparing Spot Cash (`+0.593%`) vs. Futures Margin (`-23.5%`) and Borrowed Spot (`+47.5%`) vs. Borrowed Margin (`-1,879%`).

#### Worked Examples (Vitest Ground Truth)
1. **LM 2 Example 3 — Procam 6-Day Gold Futures Margin Account (PDF pp. 40–41 / Curriculum pp. 32–33):**
   - *Inputs:* Long 1 contract ($M = 100\text{ oz}$), $\text{IM} = \$4,950$, $\text{MM} = \$4,500$, prices `[$1792.13, $1797.13, $1786.25, $1782.19, $1777.45, $1779.50, $1780.50]`.
   - *Expected Outputs:*
     - Day $T-5$: daily gain `+$500`, balance `$5,450`, call `$0`.
     - Day $T-4$: daily loss `-$1,088`, pre-call balance `$4,362 < $4,500`, margin call `$588`, post-call balance `$4,950`.
     - Day $T-3$: daily loss `-$406`, balance `$4,544`, call `$0`.
     - Day $T-2$: daily loss `-$474`, pre-call balance `$4,070 < $4,500`, margin call `$880`, post-call balance `$4,950`.
     - Day $T-1$: daily gain `+$205`, balance `$5,155`, call `$0`.
     - Day $T$: daily gain `+$100`, ending balance `$5,255`; sum of margin calls `$1,468`; net margin return `$305`; cumulative loss `-$1,163`.
2. **LM 3 Examples 4 & 5 — Procam Spot vs. Futures Implicit Leverage (PDF pp. 68–72 / Curriculum pp. 60–64):**
   - *Inputs:* $S_0 = \$1,770$, $f_0(T) = \$1,792.13$, $S_T = \$1,780.50$, $M = 100$, $\text{IM} = \$4,950$, $r_{\text{borrow}} = 5\%$, $T = 0.25$.
   - *Expected Outputs:* Spot financing cost `\$2,212.50`; Futures margin financing cost `\$61.88`; Spot return `+0.593%`; Futures return on IM `-23.5%` (`-23.495%`); Leveraged Spot return `+47.5%`; Leveraged Futures return `-1,879%` (`-1,879.44%`).
3. **LM 6 Example 3 — Procam Forward vs. Futures Day 2 & Day 3 MTM (PDF pp. 147–148 / Curriculum pp. 139–140):**
   - *Inputs:* $F_0(T) = f_0(T) = \$1,778.76$, $r = 2\%$, $T = 91/365$; Day 1 close $f_1(T) = \$1,773.76$, $S_1 = \$1,765.12$ ($T-t = 90/365$).
   - *Expected Outputs:* Futures realized MTM `-\$500` (contract MTM resets to `\$0`, margin call `\$500`); Forward unrealized MTM `-\$4.98/oz` (`-\$498` per 100 oz).

---

## Learning Module 3: Derivative Benefits, Risks, and Issuer and Investor Uses

- **PDF Pages:** 61–84 (Curriculum pp. 53–76)
- **Status:** **No standalone visualizer.** Qualitative discussion of derivative benefits (risk transfer, price discovery, operational advantages, market efficiency), risks (implicit leverage, basis risk, liquidity risk, counterparty credit risk, systemic risk), and corporate hedge accounting (cash flow, fair value, net investment hedges).
- **Quantitative Content Folded Into Visualizers #1 & #2:**
  - *Example 2 (Covered Call, PDF pp. 65–66)* → integrated into **Visualizer #1 (`dv-option-forward-payoff-lab`)**.
  - *Examples 4–5 (Implicit Leverage of Spot vs. Futures, PDF pp. 68–72)* → integrated into **Visualizer #2 (`dv-futures-margin-mtm-simulator`)**.
  - *Example 6 (Montau AG FX Forward Hedge, PDF p. 76)* → trivial arithmetic (`EUR Proceeds = KRW 650M / s_T` vs. hedged `650M / 1,350 = €481,481`, locking in `11%` margin on `€430,000` cost); optionally offered as a preset in Visualizer #1.

---

## Learning Module 4: Arbitrage, Replication, and the Cost of Carry in Pricing Derivatives

- **PDF Pages:** 85–110 (Curriculum pp. 77–102)
- **Status:** Net-new (`0` live). Core pricing foundation of Volume 7 with Equations (1)–(7) and Examples 1–8 covering discrete and continuous compounding, cash-and-carry vs. reverse cash-and-carry arbitrage, replication (long asset + short forward = risk-free return), discrete income/storage cost of carry, continuous dividend/storage/convenience yield carry, and continuous FX forward pricing. Also covers LM 6 Equations (2)–(4) (identical futures pricing at inception).

### Visualizer 3: Cost-of-Carry Forward Pricing, Arbitrage & Carry-Term Structure Lab

- **Proposed `id`:** `dv-cost-of-carry-forward-pricing`
- **Proposed `slug`:** `cost-of-carry-forward-pricing`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for the Forward Basis $F_0(T) - S_0$ or % Premium/Discount across `(Net Carry Rate r + c - i × Time to Maturity T)`, showing the exact contango vs. backwardation zero-contour where $r + c = i$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **No-Carry Forward Price — Discrete & Continuous — Equations (3) & (4)** *(LM 4, PDF p. 96 / Curriculum p. 88; LM 6 Eqs. 2–3, PDF p. 144)*:
  $$F_0(T) = S_0(1 + r)^T, \qquad F_0(T) = S_0 e^{rT}$$
- **Discrete Cost of Carry (Known Cash Income $I$ & Storage Costs $C$) — Equation (5)** *(LM 4, PDF p. 97 / Curriculum p. 89; LM 6 Eq. 4, PDF p. 145)*:
  $$F_0(T) = \bigl[S_0 - PV_0(I) + PV_0(C)\bigr](1 + r)^T$$
- **Continuous Cost of Carry (Index Dividend Yield $i$ & Carry Cost Rate $c$) — Equation (6)** *(LM 4, PDF p. 97 / Curriculum p. 89)*:
  $$F_0(T) = S_0 e^{(r + c - i)T}$$
- **Foreign Exchange Forward Price (Continuous) — Equation (7)** *(LM 4, PDF p. 100 / Curriculum p. 92)*:
  $$F_{0,f/d}(T) = S_{0,f/d} e^{(r_f - r_d)T}$$
- **Cash-and-Carry / Reverse Cash-and-Carry Arbitrage Profit at Maturity** *(LM 4, Example 1 & Question Set Q2, Q4, PDF pp. 89–95)*:
  $$\text{Arbitrage Profit}_T = \bigl|F_0^{\text{mkt}}(T) - F_0^{\text{no-arb}}(T)\bigr|$$
  - If $F_0^{\text{mkt}}(T) > F_0^{\text{no-arb}}(T)$: **Cash-and-Carry** (borrow $S_0$, buy spot, sell forward).
  - If $F_0^{\text{mkt}}(T) < F_0^{\text{no-arb}}(T)$: **Reverse Cash-and-Carry** (short spot, lend $S_0$, buy forward).

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Asset Class / Carry Model | — | discrete | discrete | discrete | `'discrete-carry'` | `'discrete-carry'` (equity/commodity), `'continuous-index'`, or `'fx-continuous'` |
| Spot Price | $S_0$ (or $S_{0,f/d}$) | `0.50` | `20000` | `1` | `50` | Strictly $> 0$ |
| Risk-Free Rate (or Domestic $r_d$) | $r$ (or $r_d$) | `-0.02` | `0.15` | `0.0025` | `0.05` | Allows negative sovereign rates (e.g., EUR `-0.25%` in Ex. 7) |
| Foreign Risk-Free Rate (FX Mode) | $r_f$ | `-0.02` | `0.15` | `0.0025` | `0.0075` | Used in FX mode; differential $r_f - r_d$ drives forward premium/discount |
| PV of Ownership Income / Yield | $PV_0(I)$ or $i$ | `0` | `10` (or `0.12`) | `0.05` (or `0.002`) | `0.5892` | Discrete: $PV_0(I) < S_0$; Continuous: $0 \le i \le 12\%$ |
| PV of Storage Cost / Cost Rate | $PV_0(C)$ or $c$ | `0` | `10` (or `0.12`) | `0.05` (or `0.002`) | `0` | $\ge 0$ |
| Time to Maturity (Years) | $T$ | `0.05` | `5.0` | `0.05` | `0.50` | Strictly $> 0$ |
| Observed Market Forward Price | $F_0^{\text{mkt}}(T)$ | `0.50` | `22000` | `0.5` | `51.50` | Optional mispricing probe to compute arbitrage profit & direction |

#### Key Visual Intuition
- **Term-Structure Fan (mirrors LM 4 Exhibits 2 & 7):** Plots $F_0(T)$ vs. maturity $T$ showing three curves simultaneously: (1) pure risk-free baseline $S_0(1+r)^T$, (2) cost-dominated $F_0^+(T) > S_0$ (storage/financing > income), and (3) benefit-dominated $F_0^-(T) < S_0$ (high dividend/convenience yield or $r_f < r_d$ forward premium).
- **Arbitrage Probe & Cash-Flow Bridge:** Marks the observed market forward $F_0^{\text{mkt}}(T)$ against the no-arbitrage curve $F_0(T)$, displaying the vertical arbitrage gap and the exact $t=0$ / $t=T$ replication legs (Cash-and-Carry vs. Reverse Cash-and-Carry).
- **2D Heatmap:** Maps forward basis $F_0(T) - S_0$ across `(Net Carry Rate × Maturity T)` with a crisp `0` contour separating positive carry (contango / FX discount) from negative carry (backwardation / FX premium).

#### Worked Examples (Vitest Ground Truth)
1. **LM 4 Example 1 — Procam Gold Cash-and-Carry Arbitrage (PDF pp. 89–90 / Curriculum pp. 81–82):**
   - *Inputs:* $S_0 = \$1,770/\text{oz}$, $r = 2\%$, $T = 0.25$, $M = 100\text{ oz}$, observed $F_0^{\text{mkt}}(T) = \$1,792.13/\text{oz}$, $I = C = 0$.
   - *Expected Outputs:* Loan repayment $= \$177,878.44$ (`$1,778.78/oz`); no-arbitrage $F_0(T) = \$1,778.78/\text{oz}$; riskless arbitrage profit $= \$1,334.56$ (`$13.35/oz`).
2. **LM 4 Example 4 — Hightest Unilever Equity Forward with Quarterly Dividends (PDF p. 98 / Curriculum p. 90):**
   - *Inputs:* $S_0 = €50$, $r = 5\%$, $T = 0.5$, dividends of `€0.30` at $t = 0.25$ and $t = 0.50$.
   - *Expected Outputs:* No-dividend $F_0(T) = €51.23$; $PV_0(I) = €0.5891$ (PDF rounded `€0.5892`); dividend-adjusted $F_0(T) = €50.6311$ (PDF `€50.6310`, or `€50,631.00` for 1,000 shares).
3. **LM 4 Example 5 — VFO NIFTY 50 Index Futures (PDF p. 99 / Curriculum p. 91):**
   - *Inputs:* $S_0 = \text{INR } 15,200$, $r = 4\%$, $i = 2.2\%$, $c = 0$, $T = 0.25$.
   - *Expected Outputs:* $F_0(T) = \text{INR } 15,268.55$.
4. **LM 4 Examples 6 & 7 — AUD/USD & Montau KRW/EUR FX Forwards (PDF pp. 99–102 / Curriculum pp. 91–94):**
   - *Ex. 6 Inputs:* $S_{0,\text{AUD/USD}} = 1.3335$, $r_f = 0.05\%$, $r_d = 0.20\%$, $T = 0.5$ $\Rightarrow$ $F_0(T) = 1.3325$.
   - *Ex. 7 Inputs:* $S_{0,\text{KRW/EUR}} = 1,300$, $r_f = 0.75\%$, $r_d = -0.25\%$, $T = 75/365$ $\Rightarrow$ $F_0(T) = 1,302.67$.
5. **LM 4 Example 8 — Procam Gold Forward with Storage Costs (PDF p. 102 / Curriculum p. 94):**
   - *Inputs:* $S_0 = \$1,783.28$, $r = 2\%$, $T = 0.25$, storage cost $C = \$2.00$ at $t=T$.
   - *Expected Outputs:* $PV_0(C) = \$1.9901$ (`$1.99`); $F_0(T) = \$1,794.13$.

---

## Learning Module 5: Pricing and Valuation of Forward Contracts and for an Underlying with Varying Maturities

- **PDF Pages:** 111–140 (Curriculum pp. 103–132)
- **Status:** Net-new (`0` live). Split cleanly into two cohesive quantitative themes:
  1. **Lesson 1 (Equations 1–9, Examples 1–5):** Forward contract mark-to-market valuation $V_t(T)$ from inception ($t=0$) through life ($0 < t < T$) to maturity ($t=T$), with and without interim costs/benefits and for FX forwards → **Visualizer #4**.
  2. **Lesson 2 (Equations 10–12, Examples 6–8):** Bootstrapping zero rates & discount factors, implied forward rates ($\text{IFR}_{A,B-A}$), periodicity conversion, and Forward Rate Agreement (FRA) PV settlement → grouped cohesively with **LM 6 Interest Rate Futures & Convexity Bias** into **Visualizer #5**.

### Visualizer 4: Forward Contract MTM Valuation Lifecycle Lab

- **Proposed `id`:** `dv-forward-mtm-valuation-lifecycle`
- **Proposed `slug`:** `forward-mtm-valuation-lifecycle`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d`, `surface-3d` *(2D heatmap and 3D surface are justified for $V_t(T)$ over `(Current Spot Price S_t × Elapsed Time t)` or `(Risk-Free Rate Shock Δr × Elapsed Time t)`, illustrating how MTM depends jointly on spot drift and the pull-to-forward discounting curve $F_0(T)(1+r)^{-(T-t)}$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Value at Initiation & Maturity — Equations (1) & (2)** *(LM 5, PDF pp. 115–116 / Curriculum pp. 107–108)*:
  $$V_0(T) = 0, \qquad V_T(T) = S_T - F_0(T) \quad (\text{long}), \qquad V_T(T) = F_0(T) - S_T \quad (\text{short})$$
- **Present Value of Forward Price & Interim MTM (No Carry) — Equations (4) & (5)** *(LM 5, PDF p. 118 / Curriculum p. 110)*:
  $$PV_t \text{ of } F_0(T) = F_0(T)(1 + r)^{-(T-t)}$$
  $$V_t(T) = S_t - F_0(T)(1 + r)^{-(T-t)} \quad (\text{long}), \qquad V_t(T) = F_0(T)(1 + r)^{-(T-t)} - S_t \quad (\text{short})$$
- **Interim MTM with Remaining Costs / Benefits — Equation (7)** *(LM 5, PDF p. 121 / Curriculum p. 113)*:
  $$V_t(T) = \bigl(S_t - PV_t(I) + PV_t(C)\bigr) - F_0(T)(1 + r)^{-(T-t)}$$
  *(Breakeven spot price where $V_t(T) = 0$: $S_t^* = F_0(T)(1 + r)^{-(T-t)} + PV_t(I) - PV_t(C)$.)*
- **FX Forward MTM Valuation — Equation (9)** *(LM 5, PDF p. 122 / Curriculum p. 114)*:
  $$V_t(T) = S_{t,f/d} - F_{0,f/d}(T)e^{-(r_f - r_d)(T-t)}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Contract Type & Side | — | discrete | discrete | discrete | `'short-equity'` | `'long-equity'`, `'short-equity'`, `'long-fx'`, `'short-fx'` |
| Contract Forward Price | $F_0(T)$ | `0.50` | `2000` | `0.50` | `300.84` | Fixed at $t = 0$; strictly $> 0$ |
| Current Spot Price at $t$ | $S_t$ | `0.50` | `2000` | `0.50` | `285` | Strictly $> 0$ |
| Current Risk-Free Rate (or $r_d$) | $r$ (or $r_d$) | `-0.02` | `0.15` | `0.0025` | `0.04` | Allows rate shocks after inception |
| Foreign Rate (FX Mode) | $r_f$ | `-0.02` | `0.15` | `0.0025` | `0.0075` | Used in FX mode |
| Contract Tenor (Years) | $T$ | `0.25` | `5.0` | `0.25` | `0.50` | Strictly $> 0$ |
| Elapsed Time (Years) | $t$ | `0.00` | `5.0` | `0.05` | `0.25` | Dynamic bound: $0 \le t \le T$ |
| Remaining PV of Income / Cost | $PV_t(I), PV_t(C)$ | `0` | `50` | `0.05` | `0` | $\ge 0$; shifts breakeven curve $S_t^*$ |

#### Key Visual Intuition
- **Time-Trajectory Chart (mirrors LM 5 Exhibits 4 & 5):** Plots the rising exponential **Present Value of Forward Price** curve $F_0(T)(1+r)^{-(T-t)}$ (and adjusted breakeven curve $S_t^*$) from $t=0$ to $t=T$, with an interactive vertical MTM arrow between $S_t$ and the curve at elapsed time $t$. Changing $r$ visibly bends the PV curve, showing why higher interest rates **help the long forward** (lower PV of obligation) and **hurt the short forward** (lower PV of receivable).
- **2D Heatmap & 3D Surface:** Visualizes $V_t(T)$ over `(Spot S_t × Elapsed Time t)`, highlighting the zero-MTM contour $S_t = S_t^*(t)$ separating MTM gain and MTM loss zones.

#### Worked Examples (Vitest Ground Truth)
1. **LM 5 Example 3 — VFO Biomian Forward MTM & Rate Doubling (PDF p. 120 / Curriculum p. 112):**
   - *Inputs:* Short forward, $F_0(T) = \text{INR } 300.84$, $S_0 = 295$, $T = 0.5$, $t = 0.25$, $S_t = 285$.
   - *Expected Outputs:* At $r = 4\%$: $V_t(T) = +\text{INR } 12.90$ MTM gain; at $r = 8\%$: $V_t(T) = +\text{INR } 10.11$ MTM gain (gain drops by `INR 2.79`).
2. **LM 5 Example 4 — Hightest Unilever Breakeven Spot Price with Remaining Dividend (PDF p. 121 / Curriculum p. 113):**
   - *Inputs:* $F_0(T) = €50.6311$, $r = 5\%$, $T = 6\text{ m}$, $t = 4\text{ m}$ ($T-t = 2/12 \approx 0.1667$), remaining dividend `€0.30` at $t=T$.
   - *Expected Outputs:* $PV_t(I) = €0.2976$, $PV_t(F_0) = €50.2211$ (PDF uses rounded `-0.167` $\Rightarrow$ `€50.2202`), breakeven $S_t^* = €50.5186$ (PDF `€50.5178`).
3. **LM 5 Example 5 — Rook Point USD/EUR FX Forward MTM (PDF pp. 122–123 / Curriculum pp. 114–115):**
   - *Inputs:* Long USD/EUR forward on EUR 1,000,000, $S_{0,\text{USD/EUR}} = 1.192$, $F_{0,\text{USD/EUR}} = 1.201$, $T = 1$, $t = 0$; $r_{\text{USD}}$ jumps from `0.50%` to `0.75%`, $r_{\text{EUR}} = -0.25\%$.
   - *Expected Outputs:* $V_0(T) = +0.00295\text{ USD/EUR}$, or `+$2,950.15` MTM gain.

---

## Learning Module 6: Pricing and Valuation of Futures Contracts

- **PDF Pages:** 141–160 (Curriculum pp. 133–152)
- **Status:** Net-new (`0` live).
  - *Futures pricing at inception (Eqs. 1–4, Ex. 1–2)* mirrors LM 4 and is integrated into **Visualizer #3**.
  - *Futures daily MTM vs. Forward MTM over time (Ex. 3)* is integrated into **Visualizer #2**.
  - *Interest Rate Futures pricing ($100 - 100 \times \text{MRR}$), Futures BPV, and **FRA vs. Futures Convexity Bias** (Eqs. 5–6, Ex. 4–5, Exhibit 5)* pair cohesively with **LM 5 Lesson 2 (Zero Rates, IFRs & FRAs)** in **Visualizer #5** below.

### Visualizer 5: FRA Pricing, PV Cash Settlement & STIR Futures Convexity Bias Lab

- **Proposed `id`:** `dv-fra-stir-futures-convexity`
- **Proposed `slug`:** `fra-stir-futures-convexity`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `complex` *(combines zero-rate bootstrapping, periodicity conversion, FRA PV discounting, and non-linear convexity bias comparison).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for Convexity Bias $|\text{Futures P\&L} - \text{FRA PV Settlement}|$ across `(MRR Rate Shock ΔMRR × Underlying Tenor B - A)`, proving visually that convexity bias widens nonlinearly with larger shocks and longer discounting periods).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Discount Factor & Implied Forward Rate — LM 5 Equations (10) & (11)** *(PDF pp. 127, 130 / Curriculum pp. 119, 122)*:
  $$DF_i = \frac{1}{(1 + z_i)^i}, \qquad (1 + z_A)^A \times (1 + \text{IFR}_{A,B-A})^{B-A} = (1 + z_B)^B$$
- **Periodicity Conversion — LM 5 Equation (12)** *(PDF p. 131 / Curriculum p. 123)*:
  $$\left(1 + \frac{\text{APR}_m}{m}\right)^m = \left(1 + \frac{\text{APR}_n}{n}\right)^n$$
- **FRA Net Payment & Cash Settlement (PV at $t = A$)** *(LM 5, Example 8, PDF p. 133 / Curriculum p. 125; LM 6, Example 5, PDF p. 154)*:
  $$\text{Net Payment (Pay-Fixed / Long FRA)} = (\text{MRR}_{B-A} - \text{IFR}_{A,B-A}) \times \text{Notional Principal} \times \text{Period}$$
  $$\text{Cash Settlement (PV at } t = A\text{)} = \frac{(\text{MRR}_{B-A} - \text{IFR}_{A,B-A}) \times \text{Notional Principal} \times \text{Period}}{1 + \text{MRR}_{B-A} \times \text{Period}}$$
- **Interest Rate Futures Price & Basis Point Value — LM 6 Equations (5) & (6)** *(PDF pp. 149–150 / Curriculum pp. 141–142)*:
  $$f_{A,B-A} = 100 - (100 \times \text{MRR}_{A,B-A})$$
  $$\text{Futures Contract BPV} = \text{Notional Principal} \times 0.01\% \times \text{Period}$$
  $$\text{Long Futures Settlement} = (\text{IFR}_{A,B-A} - \text{MRR}_{B-A}) \times 10{,}000 \times \text{BPV}$$
- **Convexity Bias (Long Futures vs. Short Receive-Fixed FRA)** *(LM 6, Example 5 & Exhibit 5, PDF pp. 154–155)*:
  $$\text{Convexity Gap}(\text{MRR}) = \text{Long Futures Settlement} - \text{Short FRA Cash Settlement (PV)}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'fra-vs-futures'` | `'ifr-bootstrap'` or `'fra-vs-futures'` |
| Position | — | discrete | discrete | discrete | `'short-fra-long-fut'` | `'short-fra-long-fut'` (gains if MRR falls) or `'long-fra-short-fut'` (gains if MRR rises) |
| Notional Principal | $\text{Notional}$ | `1,000,000` | `200,000,000` | `1,000,000` | `1,000,000` | Strictly $> 0$ |
| Contract Rate ($\text{IFR}_{A,B-A}$) | $\text{IFR}$ | `-0.01` | `0.12` | `0.0005` | `0.0221` | Allows negative MRR (e.g., SONIA futures $> 100$, LM 6 Q5) |
| Realized Settlement Rate | $\text{MRR}_{B-A}$ | `-0.01` | `0.15` | `0.0005` | `0.0201` | Guard denominator: $1 + \text{MRR}_{B-A} \times \text{Period} > 0.01$ |
| Underlying Rate Tenor (Years) | $\text{Period} = B-A$ | `1/12` | `2.0` | `1/12` | `0.25` | `1/12` (1m), `0.25` (3m), `0.50` (6m), `1.0` (1y), `2.0` (exaggerates convexity visibly) |
| Short & Long Spot Rates (IFR Mode) | $z_A, z_B$ | `-0.01` | `0.12` | `0.0005` | `0.0125, 0.0175` | Used to derive $\text{IFR}_{A,B-A}$ via periodicity conversion |

#### Key Visual Intuition
- **Convexity Bias Chart (mirrors LM 6 Exhibit 5):** Plots the **straight linear STIR Futures P&L** against the **curved convex FRA PV Cash Settlement** over realized $\text{MRR}_{B-A}$, magnifying the asymmetry: when MRR falls, discounting by a smaller $(1 + \text{MRR} \times \text{Period})$ increases the FRA's magnitude *more* than when MRR rises by the same bps.
- **Negative Rate Regime Indicator:** Demonstrates that when $\text{MRR}_{A,B-A} < 0$, the STIR futures quote $f_{A,B-A} = 100 - 100 \times \text{MRR}$ rises above `100` (SONIA June 2021 example).
- **2D Heatmap:** Shows the exact dollar convexity bias across `(ΔMRR × Tenor)`, revealing why short 3-month contracts have tiny convexity bias while longer discounting periods amplify it.

#### Worked Examples (Vitest Ground Truth)
1. **LM 5 Example 8 — Yangzi Bank CNY 3×6 FRA (PDF pp. 131–134 / Curriculum pp. 123–126):**
   - *Inputs:* 3m MRR $= 1.25\%$, 6m MRR $= 1.75\% \Rightarrow \text{APR}_4 = 1.74619\% \Rightarrow \text{IFR}_{3m,3m} = 2.24299\%$; Pay-fixed FRA, Notional $= \text{CNY } 100,000,000$, Period $= 90/360 = 0.25$, realized $\text{MRR}_{3m} = 2.15\%$.
   - *Expected Outputs:* End-of-period Net Payment $= -\text{CNY } 23,247.50$; PV Cash Settlement at $t = 3\text{m} = -\text{CNY } 23,123.21$.
2. **LM 6 Example 4 — Baywhite 1-Month MRR Futures Hedge (PDF pp. 150–151 / Curriculum pp. 142–143):**
   - *Inputs:* Short futures on $\$50,000,000$ notional, Period $= 1/12$, sold at $98.75$ ($\text{MRR} = 1.25\%$), settled at $97.75$ ($\text{MRR} = 2.25\%$).
   - *Expected Outputs:* Contract $\text{BPV} = \$416.67$; 100 bps rise $\Rightarrow$ cumulative gain $= \$41,667$.
3. **LM 6 Example 5 — Short FRA vs. Long Futures Convexity Table (PDF p. 154 / Curriculum p. 146):**
   - *Inputs:* Notional $= \$1,000,000$, $\text{IFR}_{3m,3m} = 2.21\%$, Period $= 0.25$, $\text{BPV} = \$25$.
   - *Expected Outputs:*
     - $\text{MRR} = 2.01\%$: Short FRA PV `$497.50` vs. Long Futures `$500.00`.
     - $\text{MRR} = 2.11\%$: Short FRA PV `$248.69` vs. Long Futures `$250.00`.
     - $\text{MRR} = 2.31\%$: Short FRA PV `-$248.56` vs. Long Futures `-$250.00`.
     - $\text{MRR} = 2.41\%$: Short FRA PV `-$497.01` vs. Long Futures `-$500.00`.

---

## Learning Module 7: Pricing and Valuation of Interest Rate and Other Swaps

- **PDF Pages:** 161–182 (Curriculum pp. 153–174)
- **Status:** Net-new (`0` live). Covers Equations (1)–(4) and Examples 1–4: solving the constant par swap rate $s_N$ as a PV-weighted IRR of implied forward rates (FRA strip equivalence), converting floating-rate debt to synthetic fixed-rate debt (Esterr Inc.), periodic net swap settlements (also LM 2 Ex. 4), and swap MTM changes from both **passage of time** along an upward/downward forward curve and **shifts in the forward curve**.

### Visualizer 6: Interest Rate Swap Par Rate, FRA Strip & MTM Valuation Lab

- **Proposed `id`:** `dv-interest-rate-swap-pricing-mtm`
- **Proposed `slug`:** `interest-rate-swap-pricing-mtm`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `complex` *(multi-period curve bootstrapping, par swap rate solver, remaining-period PV MTM engine under parallel/slope shifts and time roll-down).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for Swap MTM Value across `(Parallel Forward Curve Shift Δr × Elapsed Settlement Periods k)`, showing the interaction between rate shocks and roll-down time decay).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Implied Forward Rate — Equation (1)** *(LM 7, PDF p. 165 / Curriculum p. 157)*:
  $$(1 + z_A)^A \times (1 + \text{IFR}_{A,B-A})^{B-A} = (1 + z_B)^B$$
- **Par Swap Rate Condition — Equations (2) & (3)** *(LM 7, PDF pp. 166–167 / Curriculum pp. 158–159)*:
  $$\sum PV(\text{Floating payments}) = \sum PV(\text{Fixed payments}), \quad \text{or} \quad \sum_{i=1}^{N} \frac{\text{IFR}_i}{(1 + z_i)^i} = \sum_{i=1}^{N} \frac{s_N}{(1 + z_i)^i}$$
  $$s_N = \frac{\sum_{i=1}^{N} \text{IFR}_i \cdot DF_i}{\sum_{i=1}^{N} DF_i} = \frac{1 - DF_N}{\sum_{i=1}^{N} DF_i}$$
- **Periodic Settlement Value (Fixed-Rate Payer) — Equation (4)** *(LM 7, PDF p. 172 / Curriculum p. 164)*:
  $$\text{Periodic settlement value} = (\text{MRR} - s_N) \times \text{Notional amount} \times \text{Period}$$
  *(Fixed-rate receiver is the exact negative: $(s_N - \text{MRR}) \times \text{Notional amount} \times \text{Period}$.)*
- **Swap MTM After $k$ Settlements & Curve Shift** *(LM 7, Examples 3–4, PDF pp. 172–175 / Curriculum pp. 164–167)*:
  $$V_k^{\text{pay-fixed}} = \text{Notional} \times \text{Period} \times \sum_{j=k+1}^{N} (\text{IFR}_j^{\text{new}} - s_N) \cdot DF_{k \to j}^{\text{new}} = \text{Notional} \times \text{Period} \times (s_{\text{new}} - s_N) \sum_{j=k+1}^{N} DF_{k \to j}^{\text{new}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Swap Position | — | discrete | discrete | discrete | `'pay-fixed'` | `'pay-fixed'` (short fixed bond + long FRN) or `'receive-fixed'` (long fixed bond + short FRN) |
| Notional Principal | $\text{Notional}$ | `1,000,000` | `500,000,000` | `5,000,000` | `250,000,000` | Strictly $> 0$ |
| Tenor (Years) & Payment Frequency | $T, m$ | `2–10` / discrete | `10` | `1` | `3.5` / `4` | Annual ($m=1$), Semiannual ($m=2$), Quarterly ($m=4$) |
| Initial Zero Curve Level & Slope | $z_{\text{short}}, \text{slope}$ | `0.00` / `-0.03` | `0.10` / `+0.04` | `0.0025` | `0.024` / `+0.016` | Presets include exact 3-year Ex. 1 curve and Esterr 14-quarter curve |
| Parallel Forward Curve Shift | $\Delta r$ | `-0.03` | `+0.03` | `0.001` | `0.00` | Instantaneous shift after inception |
| Elapsed Periods Passed | $k$ | `0` | $N-1$ | `1` | `0` | Demonstrates MTM roll-down along upward/downward forward curve with zero rate change |

#### Key Visual Intuition
- **Curve & Area Balance Chart (directly mirroring LM 7 Exhibit 3 & Esterr/Fyleton diagrams on PDF pp. 167, 173–175):** Plots the **Spot/Zero curve**, the **Implied Forward (IFR) curve**, and the horizontal **Original Par Swap Rate $s_N$** (plus the **New Par Swap Rate $s_{\text{new}}$** after time passes or rates shift). Shades the regions where $\text{IFR}_i < s_N$ vs. $\text{IFR}_i > s_N$ so learners immediately see why $V_0 = 0$ at inception (PV of early negative settlements balances PV of later positive settlements) and why passing 2 periods along an upward-sloping curve gives the **pay-fixed** counterparty a positive MTM even if rates never change!
- **Periodic Net Cash-Flow Bars:** Shows each settlement's net cash flow $(\text{MRR}_i - s_N) \times \text{Notional} \times \text{Period}$, plus an optional **Loan + Swap Synthetic Fixed Rate** overlay (Esterr Inc. `3.55%` locked-in expense).
- **2D Heatmap:** Maps Swap MTM across `(Parallel Rate Shift Δr × Elapsed Periods k)`.

#### Worked Examples (Vitest Ground Truth)
1. **LM 7 Example 1 — 3-Year Par Swap Rate from Bootstrapped Zero Rates (PDF pp. 165–167 / Curriculum pp. 157–159):**
   - *Inputs:* $z_1 = 2.3960\%$, $z_2 = 3.4197\%$, $z_3 = 4.0005\%$.
   - *Expected Outputs:* $\text{IFR}_{0,1} = 2.3960\%$, $\text{IFR}_{1,1} = 4.4536\%$, $\text{IFR}_{2,1} = 5.1719\%$; PV of floating $= 0.111016$ (PDF `0.111017`), sum of discount factors $= 2.800545$, par swap rate $s_3 = 3.9641\%$.
2. **LM 7 Example 2 & Example 3 — Esterr Inc. CAD 250M Quarterly Pay-Fixed Swap (PDF pp. 168–169, 172–173 / Curriculum pp. 160–161, 164–165):**
   - *Inputs:* Pay-fixed $s_N = 2.05\%$, Notional $= \text{CAD } 250,000,000$, Period $= 0.25$; Term loan spread $= +150\text{ bps}$.
   - *Expected Outputs:* Synthetic fixed interest expense $= 3.55\%$ (`CAD 2,218,750/quarter`) regardless of MRR (`3.75%` or `1.25%`); under Ex. 3 IFRs (`0.50%` Period 1, `0.74%` Period 2), Period 1 settlement $= -\text{CAD } 968,750$, Period 2 settlement $= -\text{CAD } 818,750$; after Period 2, MTM to Esterr is **positive** (remaining IFRs above `2.05%`).
3. **LM 2 Example 4 & LM 7 Example 4 — Fyleton GBP 200M Receive-Fixed Swap (PDF pp. 44, 174–175):**
   - *LM 2 Ex. 4:* Receive `2.25%`, pay 6m MRR `1.95%` $\Rightarrow$ net receipt `GBP 300,000`.
   - *LM 7 Ex. 4:* Receive `2.38%`, pay 6m MRR `0.71%` $\Rightarrow$ Period 1 receipt `GBP 1,670,000`.

---

## Learning Module 8: Pricing and Valuation of Options

- **PDF Pages:** 183–208 (Curriculum pp. 175–200)
- **Status:** Net-new (`0` live). Contains Equations (1)–(14), Examples 1–4, and Exhibits 1–9 covering European option **Exercise Value**, **Moneyness (ITM / ATM / OTM)**, **Time Value & Time Value Decay**, **No-Arbitrage Upper and Lower Bounds**, dynamic option replication intuition, and the **6 Factors Affecting Option Value** ($S_t, X, T-t, r, \sigma, I/C$ — including the deep-ITM European put time-to-expiration exception).

### Visualizer 7: European Option No-Arbitrage Bounds, Exercise vs. Time Value & Factor Sensitivity Lab

- **Proposed `id`:** `dv-option-bounds-moneyness-time-value`
- **Proposed `slug`:** `option-bounds-moneyness-time-value`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `complex` *(renders exact CFA no-arbitrage corridors and exercise/time-value decomposition alongside a smooth illustrative pre-expiry valuation curve for the 6-factor sensitivity lab and 3D time-decay surface).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d`, `surface-3d` *(2D heatmap and 3D surface are justified for Option Value / Time Value across `(Spot Price S_t × Time to Expiration T - t)`, showing the classic time-value ridge peaking at-the-money $S_t = X(1+r)^{-(T-t)}$ and collapsing into the expiration hockey stick as $T - t \to 0$).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Exercise Value — Equations (1) & (2)** *(LM 8, PDF p. 187 / Curriculum p. 179)*:
  $$\text{Call Option Exercise Value} = \max\bigl(0, S_t - X(1 + r)^{-(T-t)}\bigr)$$
  $$\text{Put Option Exercise Value} = \max\bigl(0, X(1 + r)^{-(T-t)} - S_t\bigr)$$
- **Time Value Decomposition — Equations (3) & (4)** *(LM 8, PDF p. 190 / Curriculum p. 182)*:
  $$\text{Call Option Time Value} = c_t - \max\bigl(0, S_t - X(1 + r)^{-(T-t)}\bigr)$$
  $$\text{Put Option Time Value} = p_t - \max\bigl(0, X(1 + r)^{-(T-t)} - S_t\bigr)$$
- **No-Arbitrage Bounds (Call) — Equations (9)–(11)** *(LM 8, PDF p. 193 / Curriculum p. 185)*:
  $$\max\bigl(0, S_t - X(1 + r)^{-(T-t)}\bigr) < c_t \le S_t$$
  $$c_{t,\text{Lower bound}} = \max\bigl(0, S_t - X(1 + r)^{-(T-t)}\bigr), \qquad c_{t,\text{Upper bound}} = S_t$$
- **No-Arbitrage Bounds (Put) — Equations (12)–(14)** *(LM 8, PDF p. 194 / Curriculum p. 186)*:
  $$\max\bigl(0, X(1 + r)^{-(T-t)} - S_t\bigr) < p_t \le X$$
  $$p_{t,\text{Lower bound}} = \max\bigl(0, X(1 + r)^{-(T-t)} - S_t\bigr), \qquad p_{t,\text{Upper bound}} = X$$
- **Illustrative Pre-Expiry Curve (For Factor Sensitivity Exploration Only):** Uses Black–Scholes–Merton with continuous dividend/carry $q = i - c$ strictly to visualize Exhibit 6, Exhibit 8, and Exhibit 9's 6 directional sensitivities (while KPIs and Vitest ground truth assert exact CFA Level I exercise value, time value from observed $c_t / p_t$, and no-arbitrage bounds).

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Option Type | — | discrete | discrete | discrete | `'put'` | `'call'` or `'put'` |
| Underlying Spot Price | $S_t$ | `10` | `2000` | `5` | `950` | Strictly $> 0$ |
| Exercise Price | $X$ | `10` | `2000` | `5` | `1000` | Strictly $> 0$ |
| Time to Expiration (Years) | $T - t$ | `0.00` | `3.00` | `0.05` | `0.50` | $\ge 0$; at $T-t = 0$, time value $= 0$ |
| Risk-Free Rate | $r$ | `-0.01` | `0.15` | `0.0025` | `0.01` | Annualized discrete rate |
| Observed Option Price (Override) | $c_t$ or $p_t$ | `0` | `2000` | `1` | `50` | Used to compute exact Time Value & flag bound violations |
| Illustrative Volatility | $\sigma$ | `0.05` | `0.80` | `0.01` | `0.20` | Drives smooth pre-expiry curve & time-value hump |
| Net Income Yield $(i - c)$ | $i - c$ | `-0.05` | `0.10` | `0.005` | `0.00` | Positive income lowers call / raises put; storage costs do the reverse |

#### Key Visual Intuition
- **No-Arbitrage Corridor (mirrors LM 8 Exhibits 2, 6, 7):** Shades the admissible price region between the **Lower Bound** ($\max(0, S_t - PV(X))$ or $\max(0, PV(X) - S_t)$) and **Upper Bound** ($S_t$ or $X$), plotting the smooth pre-expiry option value curve inside the corridor and decomposing the active point vertically into **Exercise Value** (solid segment) + **Time Value** (accent segment).
- **Moneyness Zones:** Background tints separate **OTM**, **ATM** ($S_t = X$, where time value peaks), and **ITM** regions.
- **Deep-ITM European Put Exception Preset:** Shows a high-$r$, long-maturity deep-ITM put whose pre-expiry value dips below intrinsic $X - S_t$ (while remaining above $PV(X) - S_t$), visually proving why Exhibit 9 lists `+/-` for Time to Expiration on puts!
- **2D Heatmap & 3D Surface:** Maps Time Value (or Total Option Value) over `(S_t × T - t)` showing the ATM time-value mountain decaying to zero at expiry.

#### Worked Examples (Vitest Ground Truth)
1. **LM 8 Examples 1, 2 & 3 — European Put Exercise Value, Moneyness & Time Value (PDF pp. 188–191 / Curriculum pp. 180–183):**
   - *Inputs:* Put option, $X = €1,000$, $S_t = €950$, $r = 1\%$, $T - t = 0.5$, observed $p_t = €50$.
   - *Expected Outputs:* Moneyness = ITM by `€50`; Exercise Value $= \max(0, 1000(1.01)^{-0.5} - 950) = €45.04$; Time Value $= €50 - €45.04 = €4.96$.
2. **LM 8 Example 4 — European Call Upper & Lower Bounds (PDF p. 194 / Curriculum p. 186):**
   - *Inputs:* Call option, $X = €1,000$, $S_t = €1,050$, $r = 1\%$, $T - t = 0.5$.
   - *Expected Outputs:* $c_{t,\text{Lower bound}} = €54.96$; $c_{t,\text{Upper bound}} = €1,050$.
3. **LM 8 Introduction Q3 — European Call Exercise & Time Value (PDF p. 185 / Curriculum p. 177):**
   - *Inputs:* Call option, $X = \text{GBP } 50$, $S_t = \text{GBP } 57.50$, $r = 2\%$, $T - t = 0.25$, $c_t = \text{GBP } 10$.
   - *Expected Outputs:* Exercise Value $= \text{GBP } 7.75$; Time Value $= \text{GBP } 2.25$.

---

## Learning Module 9: Option Replication Using Put–Call Parity

- **PDF Pages:** 209–230 (Curriculum pp. 201–222)
- **Status:** Net-new (`0` live). Contains Equations (1)–(6), Examples 1–4, and Exhibits 1–9 covering **Put–Call Parity** (Fiduciary Call = Protective Put), parity arbitrage detection and zero-risk payoff tables, **Synthetic Position Replication** (call, put, underlying, risk-free bond, covered call), **Put–Call Forward Parity**, and **Firm Value Capital Structure Option Decomposition** ($V_0 = c_0 + PV(D) - p_0$).

### Visualizer 8: Put–Call Parity, Synthetic Replication & Firm Value Lab

- **Proposed `id`:** `dv-put-call-parity-synthetics-firm`
- **Proposed `slug`:** `put-call-parity-synthetics-firm`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(piecewise-linear payoff equivalence diagrams across $S_T$ or $V_T$ plus arbitrage cost-comparison bars; 2D/3D surface not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Put–Call Parity — Equation (1)** *(LM 9, PDF p. 214 / Curriculum p. 206)*:
  $$S_0 + p_0 = c_0 + X(1 + r)^{-T}$$
- **Synthetic Replications — Equations (2) & (3) & Example 3** *(LM 9, PDF pp. 216–217 / Curriculum pp. 208–209)*:
  $$p_0 = c_0 + X(1 + r)^{-T} - S_0, \qquad S_0 = c_0 - p_0 + X(1 + r)^{-T}$$
  $$\text{Covered Call: } S_0 - c_0 = X(1 + r)^{-T} - p_0$$
- **Put–Call Forward Parity — Equations (4) & (5)** *(LM 9, PDF pp. 219–220 / Curriculum pp. 211–212)*:
  $$F_0(T)(1 + r)^{-T} + p_0 = c_0 + X(1 + r)^{-T}$$
  $$p_0 - c_0 = \bigl[X - F_0(T)\bigr](1 + r)^{-T}$$
- **Put–Call Parity Arbitrage Profit at $t = 0$** *(LM 9, Example 2, PDF p. 215 / Curriculum p. 207)*:
  $$\text{Arbitrage Profit}_0 = \bigl|\bigl(S_0 + p_0^{\text{mkt}}\bigr) - \bigl(c_0^{\text{mkt}} + X(1 + r)^{-T}\bigr)\bigr|$$
- **Firm Value Capital Structure Application — Equation (6)** *(LM 9, PDF pp. 221–223 / Curriculum pp. 213–215)*:
  $$V_0 + p_0 = c_0 + PV(D) \implies V_0 = c_0 + PV(D) - p_0$$
  $$\text{Shareholder Payoff}_T = \max(0, V_T - D), \qquad \text{Debtholder Payoff}_T = \min(V_T, D) = D - \max(0, D - V_T)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'parity-arbitrage'` | `'parity-arbitrage'`, `'synthetic-builder'`, `'forward-parity'`, or `'firm-value'` |
| Underlying Spot Price (or Firm Value) | $S_0$ (or $V_0$) | `10` | `1000` | `1` | `295` | Strictly $> 0$ |
| Exercise Price (or Debt Face Value) | $X$ (or $D$) | `10` | `1000` | `1` | `265` | Strictly $> 0$ |
| Risk-Free Rate | $r$ | `-0.01` | `0.15` | `0.0025` | `0.04` | Annualized discrete rate |
| Time to Expiration (Years) | $T$ | `0.10` | `5.0` | `0.05` | `0.50` | Strictly $> 0$ |
| Observed Call Price | $c_0$ | `0` | `500` | `0.25` | `59` | $\ge \max(0, S_0 - X(1+r)^{-T})$ |
| Observed Put Price | $p_0^{\text{mkt}}$ | `0` | `500` | `0.25` | `30` | Defaults to Ex. 2 mispriced put (`INR 30` vs. parity `INR 23.85`) |
| Target Synthetic Position | — | discrete | discrete | discrete | `'covered-call'` | `'long-put'`, `'long-call'`, `'underlying'`, `'rf-bond'`, `'covered-call'` |

#### Key Visual Intuition
- **Parity & Arbitrage Mode (mirrors LM 9 Exhibits 1–4):** Overlays the **Protective Put** ($S_0 + p_0$) and **Fiduciary Call** ($c_0 + PV(X)$) terminal payoff diagrams—proving they trace the exact same floor-at-$X$ / upside-$S_T$ kink—alongside a side-by-side $t=0$ cost bar chart. When $p_0^{\text{mkt}} \ne p_0^{\text{parity}}$, highlights the exact **riskless arbitrage profit** (`Sell Overpriced / Buy Underpriced`) and verifies `0` net cash flow at $t=T$ across all three regimes ($S_T < X$, $S_T = X$, $S_T > X$).
- **Synthetic Builder & Forward Parity Mode (mirrors Exhibits 5–8):** Visually sums the 2–3 constituent legs (e.g., Long Forward + Risk-Free Bond + Long Put) to match the target payoff curve.
- **Firm Value Mode (mirrors Exhibit 9):** Splits total firm value $V_T$ across the **Insolvency ($V_T < D$)** and **Solvency ($V_T > D$)** regimes, showing **Equity** as a call option on firm assets and **Risky Debt** as risk-free debt minus a short put (credit spread value $p_0$).

#### Worked Examples (Vitest Ground Truth)
1. **LM 9 Examples 1 & 2 — VFO Biomian Put–Call Parity & Arbitrage (PDF pp. 214–215 / Curriculum pp. 206–207):**
   - *Inputs:* $S_0 = \text{INR } 295$, $X = \text{INR } 265$, $c_0 = \text{INR } 59$, $r = 4\%$, $T = 0.5$.
   - *Expected Outputs:* $PV(X) = \text{INR } 259.85$; parity $p_0 = \text{INR } 23.85$. If $p_0^{\text{mkt}} = \text{INR } 30$, Protective Put (`325.00`) $>$ Fiduciary Call (`318.85`) $\Rightarrow$ short stock + short put + long call + long risk-free bond locks in `INR 6.15` riskless arbitrage profit at $t=0$ with `0` payoff at $t=T$.
2. **LM 9 Example 3 — VFO Covered Call Parity Replication (PDF pp. 217–218 / Curriculum pp. 209–210):**
   - *Inputs:* $S_0 = \text{INR } 295$, $X = \text{INR } 325$, $r = 4\%$, $T = 0.5$, $p_0 = \text{INR } 56$.
   - *Expected Outputs:* $c_0 = S_0 - X(1+r)^{-T} + p_0 = \text{INR } 32.31$.
3. **LM 9 Example 4 — VFO Put–Call Forward Parity (PDF p. 221 / Curriculum p. 213):**
   - *Inputs:* $S_0 = \text{INR } 295$, $F_0(T) = 295(1.04)^{0.5} = \text{INR } 300.84$, $X = \text{INR } 265$, $c_0 = \text{INR } 59$, $r = 4\%$, $T = 0.5$.
   - *Expected Outputs:* $p_0 = c_0 + [X - F_0(T)](1+r)^{-T} = \text{INR } 23.85$ (PDF `23.86` using rounded `300.84`).

---

## Learning Module 10: Valuing a Derivative Using a One-Period Binomial Model

- **PDF Pages:** 231–250 (Curriculum pp. 223–242)
- **Status:** Net-new (`0` live). Contains Equations (1)–(10), Examples 1–2, Question Set problems (including negative risk-free rate JPY put), and Exhibits 1–3 covering up/down gross returns ($R_u, R_d$), replicating hedged portfolio construction and optimal hedge ratio $h^*$, risk-neutral probability $\pi$, risk-neutral option pricing for calls and puts, **real-world probability $q$ irrelevance**, put–call parity verification, and arbitrage exploitation when market price deviates from model value.

### Visualizer 9: One-Period Binomial Option Pricing, Hedge Ratio & Risk-Neutrality Lab

- **Proposed `id`:** `dv-one-period-binomial-option-pricing`
- **Proposed `slug`:** `one-period-binomial-option-pricing`
- **Proposed `topicSlug`:** `v7-derivatives`
- **Complexity:** `complex` *(interactive binomial lattice + hedged portfolio replication + risk-neutral valuation + no-arbitrage domain guard $R_d < 1 + r < R_u$ + real-world probability invariance test).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for Option Price $c_0$ or $p_0$ across `(Volatility Spread R_u - R_d × Exercise Price X)`, illustrating how wider binomial spreads monotonically lift both calls and puts while strike shifts move them oppositely).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Up & Down Gross Returns — Equations (1) & (2)** *(LM 10, PDF p. 234 / Curriculum p. 226)*:
  $$R_u = \frac{S_1^u}{S_0} > 1, \qquad R_d = \frac{S_1^d}{S_0} < 1$$
- **Hedged Portfolio Values — Equations (3)–(5)** *(LM 10, PDF p. 236 / Curriculum p. 228)*:
  $$V_0 = h S_0 - c_0$$
  $$V_1^u = h S_1^u - c_1^u = h \times R_u \times S_0 - \max(0, S_1^u - X)$$
  $$V_1^d = h S_1^d - c_1^d = h \times R_d \times S_0 - \max(0, S_1^d - X)$$
- **Optimal Hedge Ratio — Equation (6)** *(LM 10, PDF p. 236 / Curriculum p. 228)*:
  $$h^* = \frac{c_1^u - c_1^d}{S_1^u - S_1^d} \quad (\text{Call}), \qquad h^* = \frac{p_1^u - p_1^d}{S_1^u - S_1^d} \quad (\text{Put})$$
- **No-Arbitrage Replication Pricing — Equations (7) & (8)** *(LM 10, PDF p. 238 / Curriculum p. 230)*:
  $$c_0 = h S_0 - V_1(1 + r)^{-1}, \qquad V_1 = V_0(1 + r)$$
- **Risk-Neutral Valuation & Probability — Equations (9) & (10)** *(LM 10, PDF pp. 242, 244 / Curriculum pp. 234, 236)*:
  $$\pi = \frac{1 + r - R_d}{R_u - R_d}$$
  $$c_0 = \frac{\pi c_1^u + (1 - \pi) c_1^d}{(1 + r)^T}, \qquad p_0 = \frac{\pi p_1^u + (1 - \pi) p_1^d}{(1 + r)^T}$$
  *(Note: In LM 10's one-period convention, $r$ is the per-period risk-free rate so the discount factor is $(1+r)^{-1}$, or $(1+r_{\text{ann}})^{-T}$ when $r_{\text{ann}}$ is annualized over $T$ years as in Question Set Q5 on PDF p. 242; support both per-period and annualized $T$ cleanly.)*

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Option Type | — | discrete | discrete | discrete | `'call'` | `'call'` or `'put'` |
| Initial Spot Price | $S_0$ | `10` | `10000` | `1` | `50` | Strictly $> 0$ |
| Exercise Price | $X$ | `10` | `10000` | `1` | `55` | Strictly $> 0$ |
| Up Gross Return | $R_u$ | `1.02` | `1.80` | `0.01` | `1.20` | Dynamic no-arbitrage bound: $R_u > (1 + r)^T$ |
| Down Gross Return | $R_d$ | `0.40` | `0.98` | `0.01` | `0.80` | Dynamic no-arbitrage bound: $0 < R_d < (1 + r)^T$ |
| Risk-Free Rate (Per Period) | $r$ | `-0.02` | `0.15` | `0.0025` | `0.05` | Allows negative rates (e.g., `-0.20%` in Q5); must satisfy $R_d < 1 + r < R_u$ so $0 < \pi < 1$ |
| Real-World Up Probability | $q$ | `0.05` | `0.95` | `0.05` | `0.50` | **Pedagogical slider:** alters real-world expected payoff while leaving $c_0, p_0, h^*, \pi$ strictly invariant! |

#### Key Visual Intuition
- **Interactive One-Period Binomial Tree (mirrors LM 10 Exhibits 2 & 3):** Renders the $t=0 \to t=1$ lattice showing $S_0 \to (S_1^u, S_1^d)$, option payoffs $(c_1^u, c_1^d)$ or $(p_1^u, p_1^d)$, the constant hedged portfolio value $V_1^u = V_1^d = V_1$ confirming risk elimination, and the dual valuation readout proving **Replication ($h^* S_0 - V_1/(1+r)$) $\equiv$ Risk-Neutral ($\frac{\pi c_1^u + (1-\pi) c_1^d}{1+r}$)**.
- **Real-World Probability ($q$) Invariance Callout:** Dragging the $q$ slider visibly tilts the real-world expected stock/option payoff bar while the no-arbitrage option price $c_0$ stays flat—cementing the single most tested conceptual insight of LM 10.
- **2D Heatmap:** Maps $c_0$ (or $p_0$) across `(Volatility Spread R_u - R_d × Exercise Price X)` with a live put–call parity verification badge ($S_0 + p_0 = c_0 + X(1+r)^{-1}$).

#### Worked Examples (Vitest Ground Truth)
1. **LM 10 Main Text Example — Euro Call Option (PDF pp. 235–238, 243 / Curriculum pp. 227–230, 235):**
   - *Inputs:* $S_0 = €80$, $X = €100$, $S_1^u = €110$ ($R_u = 1.375$), $S_1^d = €60$ ($R_d = 0.75$), $r = 5\%$.
   - *Expected Outputs:* $c_1^u = €10$, $c_1^d = €0$; $h^* = 0.20$; $V_1^u = V_1^d = €12$; $V_0 = €11.43$; $\pi = 0.48$; $c_0 = €4.5714$ (PDF `€4.57`).
2. **LM 10 Examples 1 & 2 — Hightest Capital 20% vs. 40% Volatility Call & Put (PDF pp. 238–240, 243–244 / Curriculum pp. 230–232, 235–236):**
   - *Inputs:* $S_0 = \$50$, $X = \$55$, $r = 5\%$.
   - *Expected Outputs (20% move: $R_u = 1.20, R_d = 0.80$):* $h^* = 0.25$, $V_1 = \$10.00$, $V_0 = \$9.5238$, $\pi = 0.625$, $c_0 = \$2.9762$ (`$2.98`), $p_0 = \$5.3571$ (`$5.36`), parity check $50 + 5.36 = 2.98 + 55/1.05 = \$55.36$.
   - *Expected Outputs (40% move: $R_u = 1.40, R_d = 0.60$):* $h^* = 0.375$, $V_1 = \$11.25$, $\pi = 0.5625$, $c_0 = \$8.0357$ (`$8.04`), $p_0 = \$10.4167$ (`$10.42`).
3. **LM 10 Risk Neutrality Question Set Q5 — Negative Risk-Free Rate JPY Put (PDF pp. 245–246 / Curriculum pp. 237–238):**
   - *Inputs:* $S_0 = ¥8,000$, $X = ¥7,950$, $R_u = 1.05$, $R_d = 0.85$, $r = -0.20\%$ (per 1-month period).
   - *Expected Outputs:* $\pi = (1 - 0.002 - 0.85) / (1.05 - 0.85) = 0.74$, $1 - \pi = 0.26$, $p_1^u = ¥0$, $p_1^d = ¥1,150$, $p_0 = (0.26 \times 1150) / 0.998 = ¥299.60$.
