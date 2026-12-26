# 2027 CFA Level I — Volume 6: Fixed Income — Formula & Visualizer Manifest

- **Source PDF:** `Curriculum 2027 LV1/2027_CFA_L1V6_FI.pdf` (553 pages, 19 Learning Modules; page offset: `PDF page = Curriculum page + 10`)
- **Target `topicSlug`:** `v6-fixed-income` *(Note: `src/curriculum/taxonomy-2027.ts` currently registers Volume 6 under `slug: 'fixed-income'`; reconcile slug when wiring new registry entries.)*
- **Live Visualizer Audit (`src/curriculum/registry.ts` & `src/curriculum/taxonomy-2027.ts`):**
  - **Already `live` (SKIPPED for new standalone modules):**
    - **LM 6** (`Fixed-Income Bond Valuation: Prices and Yields`), **LM 11** (`Yield-Based Bond Duration Measures and Properties`), and **LM 12** (`Yield-Based Bond Convexity and Portfolio Properties`) are all marked `status: 'live'` via `fi-bond-convexity` (`slug: 'bond-price-yield-convexity'`). Per instructions, no new visualizers are proposed for these three live modules. *(Note: minor secondary topics inside these live modules — such as Accrued Interest / Flat vs. Full Price sawtooth and Matrix Pricing in LM 6, or Portfolio Duration/Convexity weighting in LM 12 — are documented in the audit entries below as optional future enhancements to `fi-bond-convexity` rather than separate visualizers.)*
  - **`queued` Taxonomy Discrepancy Noted:** `src/curriculum/taxonomy-2027.ts` currently lists `Term Structure of Interest Rates` as `number: 8, status: 'queued'`. In the 2027 Volume 6 PDF, **LM 8** is `Yield and Yield Spread Measures for Floating-Rate Instruments` and **LM 9** is `The Term Structure of Interest Rates: Spot, Par, and Forward Curves`. Update module numbering when wiring `taxonomy-2027.ts`.
  - **Cross-Volume Complementarity:**
    - `qm-tvm-amortization-justified-pe` (V1 LM 4) covers basic loan amortization; Visualizer #1 (`fi-bond-cashflow-structures-convertibles`) is **not** a duplicate — it contrasts **Bullet vs. Partially Amortizing (Balloon) vs. Fully Amortizing** bond cash-flow schedules side-by-side alongside **TIPS inflation-adjusted principal** and **Convertible Bond conversion parity/floor** payoff geometry.
    - `qm-cashflow-additivity-arb` (V1 LM 4) introduces two-point implied forward rates; Visualizer #6 (`fi-spot-par-forward-curves`) builds the full **multi-tenor Spot, Par, and Implied Forward Curve** term structure (normal, flat, inverted, and negative sovereign curves) plus spot-vs-forward bond pricing equivalence and a 3D $(A, B-A)$ forward-rate surface.
  - **ID & Path Convention:** Follows the `fi-` prefix (`src/math/fixed-income/`, `src/visualizers/fi-<slug>/`).

---

## Build Batch Summary Table

The **11 cohesive visualizers** below cover every visualizable quantitative framework across the **16 non-live Learning Modules** of Volume 6, grouped into **4 build batches** of 2–3 visualizers each.

| Batch | # | Proposed `id` | Proposed `slug` | Learning Module(s) | Recommended `supportedViews` | Complexity |
| :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| **Batch 1** | 1 | `fi-bond-cashflow-structures-convertibles` | `bond-cashflow-structures-convertibles` | LM 2 | `primary-2d` | `standard` |
| **Batch 1** | 2 | `fi-repo-margin-mechanics` | `repo-margin-mechanics` | LM 4 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 1** | 3 | `fi-periodicity-ytc-ytw-lab` | `periodicity-ytc-ytw-lab` | LM 7 | `primary-2d` | `complex` |
| **Batch 2** | 4 | `fi-yield-spreads-g-i-z-oas` | `yield-spreads-g-i-z-oas` | LM 7 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 2** | 5 | `fi-frn-discount-margin-money-market` | `frn-discount-margin-money-market` | LM 8 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 2** | 6 | `fi-spot-par-forward-curves` | `spot-par-forward-curves` | LM 9 | `primary-2d`, `heatmap-2d`, `surface-3d` | `complex` |
| **Batch 3** | 7 | `fi-horizon-yield-macaulay-immunization` | `horizon-yield-macaulay-immunization` | LM 10 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 3** | 8 | `fi-effective-duration-krd-embedded-options` | `effective-duration-krd-embedded-options` | LM 13 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 3** | 9 | `fi-credit-expected-loss-spread-impact` | `credit-expected-loss-spread-impact` | LM 14, LM 16 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 4** | 10 | `fi-abs-waterfall-credit-tranching` | `abs-waterfall-credit-tranching` | LM 18 | `primary-2d` | `standard` |
| **Batch 4** | 11 | `fi-mbs-pool-wac-wam-cmbs-dscr` | `mbs-pool-wac-wam-cmbs-dscr` | LM 19 | `primary-2d`, `heatmap-2d` | `standard` |

**Modules with No Standalone Visualizer (8 modules total):**
- **Already `live` (3 modules — skipped):** **LM 6** (`Fixed-Income Bond Valuation: Prices and Yields`), **LM 11** (`Yield-Based Bond Duration Measures and Properties`), **LM 12** (`Yield-Based Bond Convexity and Portfolio Properties`) — all live in `fi-bond-convexity`.
- **Qualitative / Trivial Arithmetic Only (5 modules):**
  - **LM 1** (`Fixed-Income Instrument Features`): Descriptive introduction to bond terms, indentures, and covenants; only trivial arithmetic (`Annual coupon = Par × c`, `CY = Annual coupon / Price`, `FRN coupon = MRR + Spread`).
  - **LM 3** (`Fixed-Income Issuance and Trading`): Purely institutional/descriptive (market segments, bond indexes, primary underwriting, secondary OTC trading); **0 equations**.
  - **LM 5** (`Fixed-Income Markets for Government Issuers`): Purely institutional/descriptive (sovereign auctions, agencies, munis, supranationals); **0 equations**.
  - **LM 15** (`Credit Analysis for Government Issuers`): Qualitative institutional/economic assessment plus descriptive fiscal/external ratio definitions (Debt/GDP, Reserves/GDP) with no calculation formulas or numerical models.
  - **LM 17** (`Fixed-Income Securitization`): Conceptual/structural overview of securitization benefits, SPE bankruptcy remoteness, and transaction parties; **0 equations**.

---

## Learning Module 1: Fixed-Income Instrument Features

- **PDF Pages:** 13–32 (Curriculum pp. 3–22)
- **Status:** **No standalone visualizer.** Introductory qualitative overview of fixed-income features (issuer, maturity, par, coupon, seniority, contingency provisions) and indentures/covenants.
- **Trivial Arithmetic Noted (Not Standalone Visualizers):**
  - Annual & periodic coupon: $\text{Annual interest expense} = \text{Bond par value} \times \text{Coupon rate}$ (PDF pp. 20–21; BRWA USD300M × 3.2% = USD9.6M/yr = USD4.8M semiannual).
  - Current yield: $CY_t = \text{Annual coupon}_t / \text{Bond price}_t$ (PDF p. 21; `3.2% / 1.01 = 3.168%`).
  - FRN coupon: $\text{FRN coupon} = \text{MRR} + \text{Spread}$ (PDF p. 23; EUR10M FRN at `-0.50% + 1.25% = 0.75%` → EUR18,750/quarter).

---

## Learning Module 2: Fixed-Income Cash Flows and Types

- **PDF Pages:** 33–64 (Curriculum pp. 23–54)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(3) plus the partially amortizing balloon PV decomposition, TIPS capital-indexed inflation adjustment (Example 2), and convertible bond parity/conversion value mechanics (Exhibit 10). Legal/regulatory/tax sections (domestic/foreign/Eurobond, OID tax Example 3) are qualitative/trivial arithmetic.

### Visualizer 1: Bond Cash Flow Structures, TIPS Indexing & Convertible Parity Lab

- **Proposed `id`:** `fi-bond-cashflow-structures-convertibles`
- **Proposed `slug`:** `bond-cashflow-structures-convertibles`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(multi-mode 2D chart: stacked principal-vs-interest cash-flow bars comparing Bullet, Partially Amortizing Balloon, and Fully Amortizing schedules; TIPS inflation-indexed principal/coupon trajectory; and Convertible Bond straight-value floor vs. conversion-value equity line over share price — neither heatmap nor 3D surface is justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Fully Amortizing Periodic Payment — Equation (1)** (PDF p. 39 / Curriculum p. 29):
  $$A = \frac{r \times \text{Principal}}{1 - (1 + r)^{-N}}$$
- **Partially Amortizing Bond with Balloon Payment** *(PDF p. 40 / Curriculum p. 30)*:
  $$\text{PV of balloon payment} = \frac{\text{Balloon}}{(1 + r)^{N}}, \qquad A_{\text{partial}} = \frac{r \times (\text{Principal} - \text{PV of balloon payment})}{1 - (1 + r)^{-N}}$$
  $$\text{Final Payment}_N = A_{\text{partial}} + \text{Balloon}$$
- **TIPS (Capital-Indexed Bond) Inflation Adjustment** *(Example 2, PDF pp. 45–46 / Curriculum pp. 35–36)*:
  $$\text{Inflation adjustment} = \frac{\text{CPI}_1 - \text{CPI}_0}{\text{CPI}_0}$$
  $$\text{Inflation-adjusted principal} = \text{Principal amount} \times (1 + \text{Inflation adjustment})$$
  $$\text{Periodic interest paid} = \frac{\text{Coupon rate} \times \text{Inflation-adjusted principal}}{m}$$
- **Convertible Bond Conversion Ratio & Conversion Value — Equations (2) & (3)** (PDF p. 51 / Curriculum p. 41):
  $$\text{Conversion ratio} = \frac{\text{Convertible bond par value}}{\text{Conversion price}}$$
  $$\text{Conversion value} = \text{Conversion ratio} \times \text{Current share price}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'amortization'` | `'amortization'`, `'tips'`, or `'convertible'` |
| Principal / Par Value | $\text{Principal}$ | `100` | `1000` | `50` | `300` | Positive notional (USD/EUR; scaled for BRWA 300M or 1,000 unit) |
| Annual Coupon / Interest Rate | $r_{\text{ann}}$ | `0.005` | `0.12` | `0.0025` | `0.032` | Strictly $> 0$; periodic rate $r = r_{\text{ann}} / m$ |
| Payment Frequency | $m$ | discrete | discrete | discrete | `2` | `1`, `2`, `4`, or `12` |
| Maturity (Years) | $T$ | `1` | `30` | `1` | `5` | $N = T \times m$ periods |
| Balloon Share of Principal | $b$ | `0.00` | `1.00` | `0.05` | `0.50` | $b = 0 \Rightarrow$ fully amortizing; $b = 1 \Rightarrow$ bullet; $0 < b < 1 \Rightarrow$ partially amortizing |
| CPI Inflation Change (TIPS) | $\pi$ | `-0.05` | `0.10` | `0.0025` | `0.00849` | Semiannual CPI % change; deflation floor at par at maturity |
| Conversion Price (Convertible) | $P_{\text{conv}}$ | `10` | `150` | `1` | `42` | Strictly $> 0$ (e.g., ZTG BioTech EUR42) |
| Current Share Price (Convertible) | $S$ | `5` | `150` | `1` | `35` | $S > 0$; parity point where $S = P_{\text{conv}}$ |
| Straight Bond Floor Value | $V_{\text{straight}}$ | `700` | `1100` | `10` | `920` | Option-free bond value per 1,000 par |

#### Key Visual Intuition
- **Amortization Mode (mirrors Exhibits 1–4):** Stacked bar chart of periodic **Interest** (shrinking) vs. **Principal Amortization** (growing) cash flows plus remaining-principal decay curve across Bullet, Partially Amortizing (with visible maturity balloon spike), and Fully Amortizing structures — illustrating the credit-risk vs. reinvestment-risk trade-off.
- **TIPS Mode:** Shows how principal scales with CPI (unlike nominal bullet bonds) and highlights the **deflation floor at par** on maturity while periodic coupons remain sensitive to interim deflation.
- **Convertible Mode:** Plots the **Conversion Value** diagonal ray ($\text{Conversion ratio} \times S$) against the horizontal **Straight-Bond Floor**, shading the **Conversion Parity** threshold ($S = P_{\text{conv}}$) where conversion value equals par, and sketching the smooth convex convertible bond value envelope above $\max(V_{\text{straight}}, \text{Conversion value})$.

#### Worked Examples (Vitest Ground Truth)
1. **BRWA 5-Year 3.2% Semiannual Bond/Loan Comparison (PDF pp. 39–41 / Curriculum pp. 29–31):**
   - *Inputs:* $\text{Principal} = 300$, $r = 3.2\% / 2 = 1.6\%$, $N = 10$ semiannual periods; Balloon $= 150$ for partially amortizing.
   - *Expected Outputs:*
     - Bullet: periodic coupon `4.80`, final payment `304.80`.
     - Fully Amortizing: constant payment $A = 32.7028$ (`32.70`), Period 1 interest `4.80`, principal `27.90`, ending principal `272.10`; Period 2 interest `4.35`, principal `28.35`, ending principal `243.75`.
     - Partially Amortizing: $\text{PV of balloon} = 127.9836$ (`127.98`), amortized base `172.0164`, $A_{\text{partial}} = 18.7514$ (`18.75`), final payment `168.75`.
2. **Example 1 — 30-Year Fixed-Rate Residential Mortgage Loan (PDF p. 41 / Curriculum p. 31):**
   - *Inputs:* Loan $= \text{USD}400,000$, annual rate $3.50\%$, $N = 360$ months ($r = 0.035/12$).
   - *Expected Outputs:* Monthly payment $A = \text{USD}1,796.18$; Month 1 interest `1,166.67`, principal `629.51`, remaining `399,370.49`; Month 360 interest `5.22`, principal `1,790.96`, remaining `0.00`.
3. **Example 2 — TIPS Cash Flow (PDF pp. 45–46 / Curriculum pp. 35–36):**
   - *Inputs:* Principal $= \text{USD}115,000,000$, semiannual coupon `1.00%` p.a., CPI rises from `265.00` to `267.25`.
   - *Expected Outputs:* Inflation adjustment $= 0.849057\%$ (PDF rounds to `0.849%`); inflation-adjusted principal $= \text{USD}115,976,415$ (PDF rounded `115,976,350`); semiannual interest paid $= \text{USD}579,882$.
4. **Exhibit 10 — ZTG BioTech Convertible Bond (PDF p. 51 / Curriculum p. 41):**
   - *Inputs:* Par $= \text{EUR}1,000$, Conversion price $= \text{EUR}42.00$, Share price $= \text{EUR}35.00$.
   - *Expected Outputs:* Conversion ratio $= 23.8095$ (`23.81`); Conversion value $= \text{EUR}833.33$ (PDF `833.35` using rounded `23.81`); at $S = \text{EUR}42.00$, conversion value $= \text{EUR}1,000$ (parity).

---

## Learning Module 3: Fixed-Income Issuance and Trading

- **PDF Pages:** 65–88 (Curriculum pp. 55–78)
- **Status:** **No visualizable formulas / no standalone visualizer.** Purely institutional overview of fixed-income market segments, Bloomberg/J.P. Morgan bond indexes, primary underwriting (public offerings, shelf registration, Rule 144A private placements), and secondary OTC dealer trading. **Zero equations.**

---

## Learning Module 4: Fixed-Income Markets for Corporate Issuers

- **PDF Pages:** 89–116 (Curriculum pp. 79–106)
- **Status:** Net-new (`0` live modules). Short-term bank/CP funding and IG vs. HY corporate debt sections are qualitative, while **Lesson 3 (Repurchase Agreements)** contains Equations (1)–(3) and multi-step numerical Knowledge Checks covering initial margin, haircut, accrued repo purchase price, variation margin calls/releases, and reverse-repo short-sale P&L.

### Visualizer 2: Repurchase Agreement (Repo) Margin, Haircut & Reverse-Repo Lab

- **Proposed `id`:** `fi-repo-margin-mechanics`
- **Proposed `slug`:** `repo-margin-mechanics`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for Variation Margin across `(Collateral Price Shock % × Initial Margin %)`, clearly partitioning margin-call vs. collateral-release regimes).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Initial Margin — Equation (1)** (PDF p. 99 / Curriculum p. 89):
  $$\text{Initial Margin} = \frac{\text{Security Price}_0}{\text{Purchase Price}_0}$$
- **Repo Haircut — Equation (2)** (PDF p. 100 / Curriculum p. 90):
  $$\text{Haircut} = \frac{\text{Security Price}_0 - \text{Purchase Price}_0}{\text{Security Price}_0} = 1 - \frac{1}{\text{Initial Margin}}$$
- **Accrued Purchase Price & Repurchase Price** *(PDF pp. 99–101 / Curriculum pp. 89–91)*:
  $$\text{Purchase Price}_t = \text{Purchase Price}_0 \times \left[1 + \left(\text{Repo Rate} \times \frac{t}{\text{Year}}\right)\right]$$
  $$\text{Repurchase Price}_T = \text{Purchase Price}_0 \times \left[1 + \left(\text{Repo Rate} \times \frac{T}{\text{Year}}\right)\right]$$
- **Variation Margin — Equation (3)** (PDF p. 100 / Curriculum p. 90):
  $$\text{Variation margin} = (\text{Initial margin} \times \text{Purchase price}_t) - \text{Security Price}_t$$
  *(Positive $\Rightarrow$ undercollateralized, cash borrower posts additional collateral; Negative $\Rightarrow$ overcollateralized, cash borrower may request collateral release of face value $|\text{VM}| / (\text{Security Price}_t / \text{Par})$.)*
- **Reverse-Repo Short-Sale Profit (No Margin)** *(PDF p. 103 / Curriculum p. 93)*:
  $$\text{Hedge Fund Profit} = \text{Repurchase Price}_T - \text{Security Price}_T$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Initial Security Value | $\text{Security Price}_0$ | `10` | `500` | `10` | `100` | USD millions; strictly $> 0$ |
| Initial Margin | $\text{IM}$ | `1.00` | `1.20` | `0.005` | `1.02` | $\ge 1.00$ (100%–120%); implies $\text{Haircut} = 1 - 1/\text{IM}$ |
| Repo Rate (Annual) | $r_{\text{repo}}$ | `-0.02` | `0.08` | `0.0005` | `0.0025` | Allows negative special-collateral repo rates (PDF p. 103) |
| Repo Term (Days) | $T$ | `1` | `180` | `1` | `30` | Integer days |
| Elapsed Days (Mark-to-Market) | $t$ | `1` | `180` | `1` | `5` | Constrained to $1 \le t \le T$ |
| Day-Count Basis | $\text{Year}$ | discrete | discrete | discrete | `360` | `360` (US/Euro money market default) or `365` |
| Collateral Price at $t$ (% of Par) | $P_t / \text{Par}$ | `0.85` | `1.15` | `0.005` | `1.03` | Mark-to-market collateral price ratio |

#### Key Visual Intuition
- **Collateral vs. Required Margin Waterfall (Primary 2D):** Plots **Variation Margin** as a linear function of current collateral price $P_t$, clearly shading the **Margin Call Zone** ($\text{VM} > 0$, borrower posts collateral) in red and the **Collateral Release Zone** ($\text{VM} < 0$, overcollateralized) in green, with the zero-crossing threshold at $P_t^* = \text{IM} \times \text{Purchase Price}_t$.
- **Dual-Mode Toggle:** Switches between **Standard Financing Repo** (collateral cushion, haircut, and variation margin) and **Reverse-Repo Short Sale** (plotting hedge fund P&L vs. ending bond price $P_T$, including the breakeven price where repo interest offsets short-sale price change and special negative repo rates).
- **2D Heatmap:** Variation Margin across `(Collateral Price % × Initial Margin %)`, highlighting how higher initial margins expand the lender's protection buffer.

#### Worked Examples (Vitest Ground Truth)
1. **Exhibit 4 & Knowledge Check — 30-Day US Treasury Repo with 102% Initial Margin (PDF pp. 99–101 / Curriculum pp. 89–91):**
   - *Inputs:* $\text{Security Price}_0 = \text{USD}100,000,000$, $\text{IM} = 102\%$, $r_{\text{repo}} = 0.25\%$, $T = 30$, $\text{Year} = 360$. At $t = 5$, Treasury rises to `103%` of par ($\text{USD}103,000,000$).
   - *Expected Outputs:*
     - $\text{Purchase Price}_0 = \text{USD}98,039,215.69$ (`USD98,039,216`); self-funded gap `USD1,960,784`.
     - $\text{Haircut} = 1.9608\%$ (`1.96%`).
     - $\text{Repurchase Price}_{30} = \text{USD}98,059,640.52$ (`USD98,059,641`).
     - $\text{Purchase Price}_5 = \text{USD}98,042,619.83$ (`USD98,042,620`).
     - $\text{Variation Margin} = -\text{USD}2,996,527.78$ (`-USD2,996,528`, overcollateralized; borrower may request release of `~USD2.91M` face value).
2. **Knowledge Check — Reverse-Repo Short Sale (PDF p. 103 / Curriculum p. 93):**
   - *Inputs:* $\text{Security Price}_0 = \text{USD}100,000,000$, $\text{IM} = 100\%$, $r_{\text{repo}} = 0.25\%$, $T = 30$, $\text{Year} = 360$, buyback price at $t = 30$ is `99%` of par ($\text{USD}99,000,000$).
   - *Expected Outputs:* $\text{Repurchase Price}_{30} = \text{USD}100,020,833.33$ (`USD100,020,833`); Hedge fund profit $= \text{USD}1,020,833.33$ (`USD1,020,833`).

---

## Learning Module 5: Fixed-Income Markets for Government Issuers

- **PDF Pages:** 117–136 (Curriculum pp. 107–126)
- **Status:** **No visualizable formulas / no standalone visualizer.** Purely descriptive treatment of sovereign debt characteristics, single- vs. multiple-price auctions, non-sovereign/agency/municipal (GO vs. revenue) bonds, and supranational issuers. **Zero equations.**

---

## Learning Module 6: Fixed-Income Bond Valuation: Prices and Yields

- **PDF Pages:** 137–166 (Curriculum pp. 127–156)
- **Status:** **ALREADY `live` — SKIPPED** (`fi-bond-convexity` / `bond-price-yield-convexity` in `src/curriculum/registry.ts` and `src/curriculum/taxonomy-2027.ts`).
- **Audit Note:** Covers bond pricing with market discount rate, YTM, inverse price–yield relationship, coupon/maturity/convexity effects, and negative yields. *(Future enhancement candidate inside `fi-bond-convexity` if desired: Flat Price + Accrued Interest sawtooth between coupon dates and 2-point Matrix Pricing interpolation.)*

---

## Learning Module 7: Yield and Yield Spread Measures for Fixed-Rate Bonds

- **PDF Pages:** 167–196 (Curriculum pp. 157–186)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(5) and 9 detailed Examples spanning two tightly coherent quantitative clusters: (A) **Periodicity Conversions, Day-Count Equivalents & Callable Bond Yield-to-Worst**, and (B) **Fixed-Rate Yield Spreads (Interpolated G-Spread, I-Spread, Z-Spread Solver & OAS)**.

### Visualizer 3: Periodicity Conversion, Government Equivalent Yield & Yield-to-Worst Lab

- **Proposed `id`:** `fi-periodicity-ytc-ytw-lab`
- **Proposed `slug`:** `periodicity-ytc-ytw-lab`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `complex` *(requires numerical root-finding/IRR solver across every call date in the call schedule plus maturity to determine Yield-to-Worst).*
- **Recommended `supportedViews`:** `primary-2d` *(dual-panel 2D chart: periodicity equivalence curve $APR_n$ vs. $n$ including negative yields, and callable bond yield-to-call ladder across call dates highlighting YTW — neither heatmap nor 3D surface is justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Periodicity Conversion — Equation (1)** (PDF p. 172 / Curriculum p. 162):
  $$\left(1 + \frac{APR_m}{m}\right)^m = \left(1 + \frac{APR_n}{n}\right)^n \implies APR_n = n \left[\left(1 + \frac{APR_m}{m}\right)^{m/n} - 1\right]$$
- **Current Yield — Equation (2)** (PDF p. 175 / Curriculum p. 165):
  $$CY_t = \frac{\text{Annual coupon}_t}{\text{Bond price}_t}$$
- **Government Equivalent Yield Approximation** *(Example 4, PDF p. 176 / Curriculum p. 166)*:
  $$\text{Yield}_{\text{ACT/ACT}} = \frac{365}{360} \times \text{Yield}_{30/360}$$
- **Yield-to-Call & Yield-to-Worst — Equation (3)** (PDF pp. 179–181 / Curriculum pp. 169–171):
  $$PV = \frac{PMT}{(1 + r)^1} + \frac{PMT}{(1 + r)^2} + \cdots + \frac{PMT + \text{Call price}}{(1 + r)^N}$$
  $$\text{YTW} = \min\left(\text{YTC}_1,\, \text{YTC}_2,\, \dots,\, \text{YTC}_K,\, \text{YTM}\right)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'ytw'` | `'periodicity'` or `'ytw'` |
| Stated Annual Rate ($APR_m$) | $APR_m$ | `-0.02` | `0.15` | `0.001` | `0.04564` | Allows negative yields (Example 3: `-0.7278%`); $1 + APR_m/m > 0$ |
| Source Periodicity | $m$ | discrete | discrete | discrete | `1` | `1`, `2`, `4`, or `12` |
| Target Periodicity | $n$ | discrete | discrete | discrete | `2` | `1`, `2`, `4`, or `12` |
| Bond Flat Price (per 100) | $PV$ | `70` | `130` | `0.25` | `106.50` | Positive price (VIVU default `106.50`) |
| Annual Coupon Rate | $c$ | `0.00` | `0.12` | `0.0025` | `0.065` | VIVU default `6.50%` |
| Coupon Frequency | $f$ | discrete | discrete | discrete | `2` | `1`, `2`, or `4` |
| Maturity (Years) | $T$ | `3` | `15` | `1` | `7` | Must exceed First Call Year |
| First Call Year | $T_{\text{call},1}$ | `1` | `10` | `1` | `3` | Constrained $1 \le T_{\text{call},1} < T$ |
| Initial Call Price (per 100) | $P_{\text{call},1}$ | `100` | `110` | `0.25` | `103.25` | Linearly steps down toward `100` at maturity (VIVU step `-0.75/yr`) |

#### Key Visual Intuition
- **Periodicity Mode:** Plots equivalent $APR_n$ as a smooth decreasing curve over compounding frequency $n \in [1, 12]$ (converging toward the continuous limit $\ln(1 + EAR)$), visually proving that **more frequent compounding yields a lower (or more negative) stated annual rate** for the exact same effective return. Includes a 30/360 vs. Act/Act GEY comparison badge.
- **Yield-to-Worst Mode (mirrors Example 6):** Plots the bar/step ladder of $\text{YTC}_1, \text{YTC}_2, \dots, \text{YTC}_K, \text{YTM}$ against redemption year and highlights the **YTW binding minimum**. As the user drags `Bond Flat Price` from premium (`106.50`, where YTC1 is binding) down through par to discount (`98.90`, Practice Problem 5), the binding YTW dynamically jumps from **First Call** to **Maturity**!

#### Worked Examples (Vitest Ground Truth)
1. **Example 1 & Exhibit 2 — Periodicity of 5-Year Zero-Coupon Bond at 80 (PDF pp. 171–172 / Curriculum pp. 161–162):**
   - *Inputs:* $PV = 80$, $FV = 100$, $T = 5$.
   - *Expected Outputs:* $APR_1 = 4.5640\%$, $APR_2 = 4.5130\%$, $APR_4 = 4.4879\%$, $APR_{12} = 4.4712\%$.
2. **Example 3 — Negative-Yield Periodicity Conversion (German 5Y Zero at 103.72, PDF p. 174 / Curriculum p. 164):**
   - *Inputs:* $PV = 103.72$, $FV = 100$, $T = 5$.
   - *Expected Outputs:* $APR_1 = -0.7278\%$, $APR_2 = -0.7292\%$ (PDF `-0.7291%` from rounded `APR_1`), $APR_{12} = -0.7303\%$.
3. **Example 6 — VIVU 7-Year 6.5% Semiannual Callable Bond at 106.50 (PDF pp. 179–181 / Curriculum pp. 169–171):**
   - *Inputs:* $PV = 106.50$, $c = 6.50\%$ semiannual ($PMT = 3.25$), Call schedule: Yr 3 @ `103.25`, Yr 4 @ `102.50`, Yr 5 @ `101.75`, Yr 6 @ `101.00`, Yr 7 @ `100.00`.
   - *Expected Outputs:* $\text{YTC}_1 = 5.150\%$ (`5.149%`), $\text{YTC}_2 = 5.247\%$, $\text{YTC}_3 = 5.313\%$, $\text{YTC}_4 = 5.362\%$, $\text{YTM} = 5.374\%$; **$\text{YTW} = 5.150\%$ (first call)**.
4. **Practice Problem 5 — Discount Callable Bond at 98.90 (PDF pp. 193, 196 / Curriculum pp. 183, 186):**
   - *Inputs:* 6Y 2.50% semiannual at `98.90`, Call Yr 4 @ `101.50`, Yr 5 @ `101.00`.
   - *Expected Outputs:* $\text{YTC}_1 = 3.1497\%$, $\text{YTC}_2 = 2.9253\%$, $\text{YTM} = 2.6998\%$; **$\text{YTW} = 2.6998\%$ (maturity)**.

---

### Visualizer 4: Fixed-Rate Yield Spreads Lab (G-Spread, I-Spread, Z-Spread & OAS)

- **Proposed `id`:** `fi-yield-spreads-g-i-z-oas`
- **Proposed `slug`:** `yield-spreads-g-i-z-oas`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `complex` *(requires numerical root-finding to solve for constant Z-spread $Z$ over a non-flat spot curve, plus YTM root-finding).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for Bond Price / Z-Spread sensitivity across `(Parallel Spot-Curve Shift × Credit Z-Spread)`).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Linear Benchmark Interpolation & G-Spread** *(Example 7, PDF pp. 185–186 / Curriculum pp. 175–176)*:
  $$w_{T_1} = \frac{T_2 - T}{T_2 - T_1}, \qquad w_{T_2} = 1 - w_{T_1}, \qquad r_T = w_{T_1} r_{T_1} + w_{T_2} r_{T_2}$$
  $$\text{G-spread} = \text{YTM}_{\text{bond}} - r_T, \qquad \text{I-spread} = \text{YTM}_{\text{bond}} - r_{\text{swap},T}$$
- **Zero-Volatility Spread (Z-Spread) — Equation (4)** (PDF p. 187 / Curriculum p. 177):
  $$PV = \frac{PMT}{(1 + z_1 + Z)^1} + \frac{PMT}{(1 + z_2 + Z)^2} + \cdots + \frac{PMT + FV}{(1 + z_N + Z)^N}$$
- **Option-Adjusted Spread (OAS) — Equation (5)** (PDF p. 188 / Curriculum p. 178):
  $$\text{OAS} = \text{Z-spread} - \text{Option value in basis points per year}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Bond Market Price (per 100) | $PV$ | `60` | `140` | `0.10` | `98.70` | Strictly $> 0$ (QWE PP4 default `98.70`) |
| Annual Coupon Rate | $c$ | `0.00` | `0.12` | `0.0025` | `0.0225` | QWE default `2.25%` |
| Maturity (Years) | $T$ | `2` | `10` | `1` | `3` | Integer years for spot-curve Z-spread mode; continuous $T \in [T_1, T_2]$ in G-spread interpolation mode |
| Spot Curve Base (1Y $z_1$) | $z_1$ | `-0.01` | `0.08` | `0.001` | `0.00899` | Anchor short spot rate |
| Spot Curve Slope ($z_N - z_1$) | $\Delta z_{\text{slope}}$ | `-0.03` | `0.05` | `0.001` | `0.01005` | Controls normal vs. flat vs. inverted benchmark curve |
| Swap Rate at Maturity $T$ | $r_{\text{swap}}$ | `0.00` | `0.10` | `0.001` | `0.01840` | Used for I-spread comparison |
| Embedded Call Option Value (bps/yr) | $V_{\text{opt}}$ | `0` | `150` | `1` | `0` | Subtracted from Z-spread to yield OAS (callable); negative for putable |

#### Key Visual Intuition
- **Benchmark Spot Curve vs. Shifted Corporate Curve (Primary 2D):** Plots the benchmark government spot curve $z_t$ alongside the **parallel-shifted corporate curve $z_t + Z$** (shaded spread ribbon between them), showing why **Z-spread diverges from G-spread** when the spot curve is steep or inverted (because Z-spread discounts every cash flow along the full curve rather than at a single maturity yield).
- **Spread Waterfall Bridge:** Side-by-side bar decomposition comparing **Benchmark Yield + G-Spread**, **Swap Rate + I-Spread**, and **Z-Spread = OAS + Option Cost (bps/yr)**.
- **Interpolation Callout (Example 7):** Shows the linear chord connecting $(T_1, r_{T_1})$ and $(T_2, r_{T_2})$ with the interpolated point $(T, r_T)$ and vertical G-spread arrow.

#### Worked Examples (Vitest Ground Truth)
1. **Practice Problems 2–4 — QWE 3-Year 2.25% Annual Corporate Bond (PDF pp. 193, 195–196 / Curriculum pp. 183, 185–186):**
   - *Inputs:* $T = 3$, $c = 2.25\%$ annual, $PV = 98.70$ ($\text{YTM} = 2.707\%$), Swap rate $= 1.840\%$, Spot rates $z_1 = 0.899\%$, $z_2 = 1.260\%$, $z_3 = 1.904\%$.
   - *Expected Outputs:* $\text{G-spread} = 80.3\text{ bps}$ (`80 bps`), $\text{I-spread} = 86.7\text{ bps}$ (`87 bps`), **$\text{Z-spread} = 82.03\text{ bps}$ (`82 bps`)**.
2. **Question Set Q2 — Mexican 3-Year 5.5% Corporate Bond (PDF p. 190 / Curriculum p. 180):**
   - *Inputs:* $c = 5.5\%$ annual, $z_1 = 2.98\%$, $z_2 = 3.48\%$, $z_3 = 4.00\%$, $Z = 378\text{ bps}$.
   - *Expected Output:* $PV = 94.1956$ (`94.20`).
3. **Example 7 — Interpolated G-Spread on Russian Federation 24-Year Bond (PDF pp. 185–186 / Curriculum pp. 175–176):**
   - *Inputs:* $T = 24$, $c = 5.25\%$ semiannual, $PV = 123.50$ ($\text{YTM} = 3.756\%$), $r_{20y} = 2.00\%$, $r_{30y} = 2.25\%$.
   - *Expected Outputs:* $w_{20} = 60\%$, $w_{30} = 40\%$, $r_{24y} = 2.10\%$, **$\text{G-spread} = 165.6\text{ bps}$ (`166 bps`)**.
   - *(Note on Example 9, PDF p. 189: contains a minor PDF erratum where the 2Y Treasury YTM is printed as `0.5235%` in the equation line but `0.3733%` is subtracted for G-spread; use PP 2–4, QSet Q2, and Example 7 as clean Vitest ground truths.)*

---

## Learning Module 8: Yield and Yield Spread Measures for Floating-Rate Instruments

- **PDF Pages:** 197–220 (Curriculum pp. 187–210)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(5) and Examples 1–4 covering the **Simplified FRN Pricing & Discount Margin (DM) Model** and **Money Market Yield Conventions (Discount Rate vs. Add-On Rate vs. Bond Equivalent Yield & Semiannual Bond Basis Conversion)**.

### Visualizer 5: Floating-Rate Note (FRN) Discount Margin & Money Market Yield Lab

- **Proposed `id`:** `fi-frn-discount-margin-money-market`
- **Proposed `slug`:** `frn-discount-margin-money-market`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `complex` *(requires numerical root-finding to solve for Discount Margin $DM$ from market price $PV$, alongside interactive DR/AOR/BEY convention conversions).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for FRN Price across `(MRR × Discount Margin)` showing near-zero sensitivity to MRR vs. strong sensitivity to credit DM, and for `BEY − DR` understatement gap across `(DR × Days)`).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Simplified FRN Pricing Model — Equation (1)** (PDF p. 202 / Curriculum p. 192):
  $$PV = \frac{\frac{(MRR + QM) \times FV}{m}}{\left(1 + \frac{MRR + DM}{m}\right)^1} + \frac{\frac{(MRR + QM) \times FV}{m}}{\left(1 + \frac{MRR + DM}{m}\right)^2} + \cdots + \frac{\frac{(MRR + QM) \times FV}{m} + FV}{\left(1 + \frac{MRR + DM}{m}\right)^N}$$
- **Money Market Discount Rate Pricing & Quote — Equations (2) & (3)** (PDF pp. 207–208 / Curriculum pp. 197–198):
  $$PV = FV \times \left(1 - \frac{\text{Days}}{\text{Year}} \times DR\right), \qquad DR = \frac{\text{Year}}{\text{Days}} \times \frac{FV - PV}{FV}$$
- **Money Market Add-On Rate Pricing & Quote — Equations (4) & (5)** (PDF pp. 208–209 / Curriculum pp. 198–199):
  $$PV = \frac{FV}{\left(1 + \frac{\text{Days}}{\text{Year}} \times AOR\right)}, \qquad AOR = \frac{\text{Year}}{\text{Days}} \times \frac{FV - PV}{PV}$$
- **Bond Equivalent Yield (365-Day AOR) & Semiannual Bond Basis Conversion** *(PDF pp. 210–212 / Curriculum pp. 200–202)*:
  $$\text{BEY} = \frac{365}{\text{Days}} \times \frac{FV - PV}{PV}, \qquad \left(1 + \frac{\text{BEY}}{365/\text{Days}}\right)^{365/\text{Days}} = \left(1 + \frac{APR_2}{2}\right)^2$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'frn'` | `'frn'` (FRN Pricing / DM Solver) or `'money-market'` (DR vs. AOR vs. BEY) |
| Market Reference Rate | $MRR$ | `-0.02` | `0.10` | `0.0005` | `-0.0055` | Supports negative MRR (Antelas AG `-0.55%`) |
| Quoted Margin | $QM$ | `-0.005` | `0.06` | `0.0005` | `0.0250` | Fixed issuer spread set at issuance (`250 bps`) |
| Discount Margin (Required) | $DM$ | `0.00` | `0.08` | `0.0005` | `0.0329` | Market-required credit spread; $1 + (MRR+DM)/m > 0$ |
| FRN Periodicity | $m$ | discrete | discrete | discrete | `4` | `2` (semiannual) or `4` (quarterly) |
| FRN Maturity (Years) | $T$ | `0.5` | `10` | `0.5` | `4` | $N = T \times m$ reset periods |
| Money Market Quoted Rate | $q$ | `0.001` | `0.15` | `0.0005` | `0.0433` | Interpreted as `DR` or `AOR` per selected convention |
| Days to Maturity | $\text{Days}$ | `7` | `360` | `1` | `180` | $1 \le \text{Days} \le \text{Year}$ |
| Year Basis | $\text{Year}$ | discrete | discrete | discrete | `360` | `360` or `365` |

#### Key Visual Intuition
- **FRN Mode:** Plots **FRN Price vs. Discount Margin ($DM$)** with a vertical reference line at $DM = QM$ where $PV = 100$ (par), shading the **Premium ($DM < QM$)** and **Discount ($DM > QM$)** zones. Overlays a nearly flat **FRN Price vs. MRR** comparison curve (contrasted against an otherwise identical fixed-rate bond) to show visually why floaters have minimal benchmark-rate risk on reset dates but full credit-spread sensitivity!
- **Money Market Mode:** Plots **BEY vs. Quoted Discount Rate ($DR$)** against the $45^\circ$ identity line across maturities (`30d`, `90d`, `180d`, `360d`), visually revealing the nonlinear convex divergence $\text{BEY} - DR > 0$ caused by dividing interest by $FV$ instead of $PV$ (and 365 vs. 360 day count). Includes a 4-instrument comparison bar table mirroring Example 4.

#### Worked Examples (Vitest Ground Truth)
1. **Example 1 — Antelas AG 4-Year Quarterly FRN Discount Margin (PDF p. 204 / Curriculum p. 194):**
   - *Inputs:* $MRR = -0.55\%$, $QM = 250\text{ bps}$, $FV = 100$, $m = 4$, $N = 16$, $PV = 97.00$.
   - *Expected Outputs:* Periodic $PMT = 0.4875$; periodic discount rate $r = 0.686122\%$; **$DM = 3.2945\%$ (`329 bps`)**.
2. **In-Text 2-Year Semiannual FRN Pricing (PDF p. 203 / Curriculum p. 193):**
   - *Inputs:* $MRR = 1.25\%$, $QM = 50\text{ bps}$, $DM = 40\text{ bps}$, $FV = 100$, $m = 2$, $N = 4$.
   - *Expected Output:* $PV = 100.196$ (premium because $QM > DM$).
3. **Practice Problem 4 — 1-Year Quarterly FRN Pricing (PDF pp. 216, 218 / Curriculum pp. 206, 208):**
   - *Inputs:* $MRR = 2.50\%$, $QM = 80\text{ bps}$, $DM = 100\text{ bps}$, $FV = 100$, $m = 4$, $N = 4$.
   - *Expected Output:* $PV = 99.804$ (discount because $QM < DM$).
4. **Example 4 — Comparing Four 180-Day Money Market Instruments on BEY (PDF p. 211 / Curriculum p. 201):**
   - *Inputs & Expected Outputs:*
     - A (`DR`, `360`, `4.33%`): $PV = 97.835$, $\text{BEY} = 4.487\%$.
     - B (`DR`, `365`, `4.36%`): $PV = 97.850$, $\text{BEY} = 4.456\%$.
     - C (`AOR`, `360`, `4.35%`): $FV/PV = 102.175/100$, $\text{BEY} = 4.410\%$.
     - D (`AOR`, `365`, `4.45%`): $\text{BEY} = 4.450\%$.
5. **91-Day Indian T-Bill BEY to Semiannual Bond Basis (PDF p. 212 / Curriculum p. 202):**
   - *Inputs:* $\text{BEY} = 3.50\%$, $\text{Days} = 91$, $m = 365/91$, $n = 2$.
   - *Expected Output:* $APR_2 = 3.515\%$ (`+1.5 bps`).

---

## Learning Module 9: The Term Structure of Interest Rates: Spot, Par, and Forward Curves

- **PDF Pages:** 221–248 (Curriculum pp. 211–238)
- **Status:** Net-new (`queued` in `taxonomy-2027.ts` under legacy number `8`; update to `9`). Contains Equations (1)–(3), Examples 1–4, and Exhibits 6–10 covering **Spot Curves, Par Rate Derivation, Implied Forward Rates ($IFR_{A,B-A}$), Negative Sovereign Curves (Germany & Switzerland), and Spot vs. Forward No-Arbitrage Bond Pricing Equivalence**.

### Visualizer 6: Term Structure Lab — Spot, Par & Implied Forward Curves

- **Proposed `id`:** `fi-spot-par-forward-curves`
- **Proposed `slug`:** `spot-par-forward-curves`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `complex` *(coupled multi-tenor par-rate bootstrapping, arbitrary $(A, B-A)$ forward-rate matrix, numerical bond YTM solver, and 3D forward-rate surface).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d`, `surface-3d` *(all three views are strongly justified: Primary 2D plots Spot, Par, and 1y Forward curves together across 1Y–10Y; 2D Heatmap displays the full $(A \text{ start year} \times (B-A) \text{ tenor})$ implied forward-rate matrix $IFR_{A,B-A}$; 3D Surface renders $IFR(A, B-A)$ over the forward-start × tenor plane).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Bond Pricing Using Spot Rates — Equation (1)** (PDF p. 227 / Curriculum p. 217):
  $$PV = \frac{PMT}{(1 + Z_1)^1} + \frac{PMT}{(1 + Z_2)^2} + \cdots + \frac{PMT + FV}{(1 + Z_N)^N}$$
- **Par Rates from Spot Rates — Equation (2)** (PDF p. 231 / Curriculum p. 221):
  $$100 = \frac{PMT}{(1 + z_1)^1} + \frac{PMT}{(1 + z_2)^2} + \cdots + \frac{PMT + 100}{(1 + z_N)^N} \implies \text{Par Rate}_N = \frac{1 - (1 + z_N)^{-N}}{\sum_{t=1}^{N} (1 + z_t)^{-t}}$$
- **Implied Forward Rate — Equation (3)** (PDF p. 233 / Curriculum p. 223):
  $$(1 + Z_A)^A \times (1 + IFR_{A,B-A})^{B-A} = (1 + Z_B)^B \implies IFR_{A,B-A} = \left[\frac{(1 + Z_B)^B}{(1 + Z_A)^A}\right]^{\frac{1}{B-A}} - 1$$
- **Spot Rates from One-Year Forward Rates & Forward-Rate Pricing Equivalence** *(PDF pp. 235–236 / Curriculum pp. 225–226)*:
  $$(1 + Z_N)^N = \prod_{k=0}^{N-1} (1 + IFR_{k,1}), \qquad PV = \sum_{t=1}^{N} \frac{CF_t}{\prod_{k=0}^{t-1} (1 + IFR_{k,1})}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Curve Preset / Regime | — | discrete | discrete | discrete | `'normal'` | `'normal'` (Canada), `'australia'`, `'flat'`, `'inverted'`, `'humped'`, `'switzerland-neg'`, `'germany-neg'`, or `'custom'` |
| Short Rate Level ($Z_1$) | $Z_1$ | `-0.015` | `0.08` | `0.001` | `0.015` | Allows negative sovereign rates (`-0.7882%` Switzerland) |
| Curve Slope ($Z_{10} - Z_1$) | $\text{Slope}$ | `-0.04` | `0.05` | `0.001` | `0.025` | Positive = normal, `0` = flat, negative = inverted |
| Curve Curvature (Hump) | $\text{Curv}$ | `-0.02` | `0.02` | `0.001` | `0.005` | Controls mid-belly bend (e.g., inverted years 1–5, normal 6–10) |
| Forward Start Year ($A$) | $A$ | `1` | `9` | `1` | `3` | Integer years; must satisfy $A + \tau \le 10$ |
| Forward Tenor ($B - A$) | $\tau$ | `1` | `9` | `1` | `1` | Constrained $1 \le \tau \le 10 - A$ |
| Test Bond Coupon Rate | $c$ | `0.00` | `0.10` | `0.0025` | `0.05` | Used to show identical Spot-Rate vs. Forward-Rate bond PV & implied YTM |
| Test Bond Maturity | $N$ | `2` | `10` | `1` | `3` | Integer years |

#### Key Visual Intuition
- **Three-Curve Ordering (Primary 2D, mirrors Exhibits 6–9):** Plots **Spot ($Z_t$)**, **Par ($\text{Par}_t$)**, and **1-Year Forward ($IFR_{t-1,1}$)** curves simultaneously from Year 1 to Year 10. Instantly demonstrates the CFA ordering rules:
  - *Upward-sloping (positive)*: $\text{Forward} > \text{Spot} > \text{Par}$.
  - *Flat*: $\text{Forward} = \text{Spot} = \text{Par}$.
  - *Inverted*: $\text{Par} > \text{Spot} > \text{Forward}$.
  - *Upward-sloping negative (Switzerland/Germany, Exhibit 10 & PP9)*: **Par lies ABOVE Spot**, and Forward crosses from negative into **positive** territory!
- **Breakeven Reinvestment Callout:** Highlights the selected $IFR_{A,B-A}$ segment on the timeline (mirroring Exhibit 5) and verifies exact numerical equality between spot-rate pricing and chained forward-rate pricing.
- **2D Heatmap & 3D Surface:** Displays the full upper-triangular forward-rate grid $IFR_{A,B-A}$ across start year $A$ and tenor $B-A$.

#### Worked Examples (Vitest Ground Truth)
1. **Par Rates from Spot Rates (PDF p. 231 / Curriculum p. 221):**
   - *Inputs:* $Z_1 = 5.263\%$, $Z_2 = 5.616\%$, $Z_3 = 6.359\%$, $Z_4 = 7.008\%$ (annual).
   - *Expected Outputs:* $\text{Par}_1 = 5.263\%$, $\text{Par}_2 = 5.606\%$, $\text{Par}_3 = 6.306\%$, $\text{Par}_4 = 6.899\%$.
2. **Implied Forward Rate `3y1y` (PDF pp. 233–234 / Curriculum pp. 223–224):**
   - *Inputs:* $Z_3 = 3.65\%$, $Z_4 = 4.18\%$.
   - *Expected Output:* $IFR_{3,1} = 5.7863\%$ (`5.79%`).
3. **Spot-vs-Forward Pricing Equivalence (PDF p. 235 / Curriculum p. 225):**
   - *Inputs:* $0y1y = 1.88\%$, $1y1y = 2.77\%$, $2y1y = 3.54\%$, $3y1y = 4.12\%$; 4-year 3.75% annual bond.
   - *Expected Outputs:* $Z_2 = 2.324\%$, $Z_3 = 2.728\%$, $Z_4 = 3.074\%$; $PV_{\text{spot}} = PV_{\text{fwd}} = 102.637$.
4. **Swiss Negative Spot Curve `9y1y` Forward Rate (Exhibit 10 & Question Set Q2, PDF pp. 242–243 / Curriculum pp. 232–233):**
   - *Inputs:* $Z_9 = -0.1945\%$, $Z_{10} = -0.1216\%$.
   - *Expected Output:* $IFR_{9,1} = +0.537\%$ (positive forward rate from negative spot rates!).
5. **Example 1 — 5-Year Canadian Bond Pricing & YTM (PDF pp. 228–229 / Curriculum pp. 218–219):**
   - *Inputs:* $c = 1.00\%$ annual, $Z_{1..5} = [0.31\%, 0.57\%, 0.80\%, 0.96\%, 1.11\%]$.
   - *Expected Outputs:* $PV = 99.50$, $\text{YTM} = 1.104\%$.

---

## Learning Module 10: Interest Rate Risk and Return

- **PDF Pages:** 249–276 (Curriculum pp. 239–266)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(3), Exhibits 1–4, and Examples 1–5 developing **Realized Horizon Yield**, the **Price Risk vs. Reinvestment Risk Offset**, **Duration Gap**, and **Exact + Closed-Form Fractional-Period ($t/T$) Macaulay Duration**.

### Visualizer 7: Horizon Yield, Price vs. Reinvestment Risk & Macaulay Immunization Lab

- **Proposed `id`:** `fi-horizon-yield-macaulay-immunization`
- **Proposed `slug`:** `horizon-yield-macaulay-immunization`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is strongly justified for Realized Horizon Yield across `(Investment Horizon H × Yield Shock Δy)`, visually exposing the flat, shock-invariant immunized ridge right along $H = \text{MacDur}$!).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Realized Horizon Yield (Annualized Holding-Period Return)** *(Examples 1–4, PDF pp. 254–256 / Curriculum pp. 244–246)*:
  $$FV_{\text{coupons}} = \sum_{k=1}^{H \cdot m} PMT \cdot (1 + r_1)^{H \cdot m - k}, \qquad P_{\text{sale},H} = \sum_{j=1}^{(T-H)m} \frac{PMT}{(1 + r_1)^j} + \frac{FV}{(1 + r_1)^{(T-H)m}}$$
  $$r_{\text{horizon}} = \left(\frac{FV_{\text{coupons}} + P_{\text{sale},H}}{PV_0}\right)^{1/H} - 1$$
- **Duration Gap — Equation (1)** (PDF p. 263 / Curriculum p. 253):
  $$\text{Duration gap} = \text{Macaulay duration} - \text{Investment horizon}$$
- **Macaulay Duration (Between Coupon Dates) — Equation (2)** (PDF p. 266 / Curriculum p. 256):
  $$\text{MacDur} = \left\{\left(1 - \frac{t}{T}\right)\left[\frac{\frac{PMT}{(1+r)^{1-t/T}}}{PV^{\text{Full}}}\right] + \left(2 - \frac{t}{T}\right)\left[\frac{\frac{PMT}{(1+r)^{2-t/T}}}{PV^{\text{Full}}}\right] + \cdots + \left(N - \frac{t}{T}\right)\left[\frac{\frac{PMT + FV}{(1+r)^{N-t/T}}}{PV^{\text{Full}}}\right]\right\}$$
- **Closed-Form Macaulay Duration — Equation (3)** (PDF p. 268 / Curriculum p. 258):
  $$\text{MacDur} = \left\{\frac{1 + r}{r} - \frac{1 + r + [N \times (c - r)]}{c \times [(1 + r)^N - 1] + r}\right\} - \frac{t}{T}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Annual Coupon Rate | $c$ | `0.00` | `0.12` | `0.002` | `0.062` | BRWA default `6.20%` |
| Initial YTM | $y_0$ | `-0.01` | `0.12` | `0.002` | `0.062` | Supports negative yields (QSet Q3–Q4: `-0.20%`) |
| Bond Maturity (Years) | $T$ | `2` | `30` | `1` | `10` | Integer years (BRWA `10Y`, Romania `30Y`) |
| Coupon Frequency | $m$ | discrete | discrete | discrete | `1` | `1` (annual) or `2` (semiannual) |
| Investment Horizon (Years) | $H$ | `1` | `30` | `1` | `8` | Constrained $1 \le H \le T$ |
| Immediate Yield Shock (bps) | $\Delta y$ | `-300` | `+300` | `25` | `+100` | Applied immediately after purchase to both reinvestment and sale yield |
| Days Elapsed in Period ($t/T$) | $t/T$ | `0.00` | `0.95` | `0.05` | `0.00` | Fractional period for between-coupon MacDur sawtooth (Example 5: `57/360 = 0.1583`) |

#### Key Visual Intuition
- **Price Risk vs. Reinvestment Risk Crossover (Primary 2D, mirrors Exhibit 2):** Plots two opposing curves over horizon $h \in [0, T]$ for the active yield shock $\Delta y$: (1) **Capital Gain/Loss on Sale** (jumping immediately at $h = 0$ then pulling to par at $h = T$) and (2) **Cumulative Reinvestment Gain/Loss** (starting at 0 and compounding over time). Their exact balance point aligns vertically with **$\text{MacDur}$**, visually partitioning the **Price-Risk Dominated Zone ($\text{Duration Gap} > 0$)** from the **Reinvestment-Risk Dominated Zone ($\text{Duration Gap} < 0$)**.
- **Horizon Yield Fan (Secondary Panel, mirrors Exhibit 1):** Plots realized horizon yield across horizons $H$ under `−Δy`, `0`, and `+Δy`, showing the three curves pinching together into a single knot at $H = \text{MacDur}$.
- **2D Heatmap:** `(Horizon H × Yield Shock Δy) → Realized Horizon Yield`, displaying the flat horizontal immunization band at $H \approx \text{MacDur}$.

#### Worked Examples (Vitest Ground Truth)
1. **Examples 1–4 & Exhibit 1 — BRWA 10-Year 6.2% Annual Eurobond at Par (PDF pp. 253–261 / Curriculum pp. 243–251):**
   - *Inputs:* $c = 6.20\%$, $y_0 = 6.20\%$, $T = 10$, $m = 1$, $PV_0 = 100$.
   - *Expected Outputs:*
     - $\text{MacDur} = 7.7429\text{ years}$ (Example 5, 57 days later on 30/360: $t/T = 57/360 \Rightarrow \text{MacDur} = 7.5845\text{ years}$).
     - **Baywhite ($H = 4$, Gap $+3.74$):** at $+100\text{ bps}$ ($7.2\%$): $FV_c = 27.609$, $P_{\text{sale}} = 95.263$, $r_{\text{horizon}} = 5.28\%$; at $-100\text{ bps}$ ($5.2\%$): $FV_c = 26.802$, $P_{\text{sale}} = 105.043$, $r_{\text{horizon}} = 7.16\%$.
     - **Hightest ($H = 8$, Gap $-0.26 \approx 0$):** at $+100\text{ bps}$: $r_{\text{horizon}} = 6.24\%$; at $-100\text{ bps}$: $r_{\text{horizon}} = 6.17\%$.
     - **VFO ($H = 10$, Gap $-2.26$):** at $+100\text{ bps}$: $FV_c = 86.475$, $r_{\text{horizon}} = 6.43\%$; at $-100\text{ bps}$: $FV_c = 78.715$, $r_{\text{horizon}} = 5.98\%$.
2. **Knowledge Check — 30-Year 5.61% Romanian Eurobond (PDF pp. 263–264 / Curriculum pp. 253–254):**
   - *Inputs:* $c = y_0 = 5.61\%$, $T = 30$, $\text{MacDur} = 15.16\text{ years}$, $\Delta y = \pm 50\text{ bps}$.
   - *Expected Outputs:* Horizon `15Y` (Fyleton, immunized): `5.613%` (`+50 bps`) and `5.624%` (`-50 bps`); Horizon `5Y` (Rook Point): `4.626%` / `6.659%`; Horizon `30Y` (Amy): `5.861%` / `5.367%`.
3. **Question Set Q3 & Q4 — Negative-Yield Fractional-Period Macaulay Duration (PDF pp. 270–271 / Curriculum pp. 260–261):**
   - *Inputs:* $T = 5$, $c = 0.50\%$ annual, $y_0 = -0.20\%$.
   - *Expected Outputs:* At coupon date ($t/T = 0$): $\text{MacDur} = 4.9515$; 91 days into period ($t/T = 91/360$): $\text{MacDur} = 4.6987$.

---

## Learning Module 11: Yield-Based Bond Duration Measures and Properties

- **PDF Pages:** 277–306 (Curriculum pp. 267–296)
- **Status:** **ALREADY `live` — SKIPPED** (`fi-bond-convexity` / `bond-price-yield-convexity` in `src/curriculum/registry.ts` and `src/curriculum/taxonomy-2027.ts`).
- **Audit Note:** Covers Modified Duration, Approximate Modified Duration, Money Duration, PVBP, and duration properties across coupon/maturity/yield.

---

## Learning Module 12: Yield-Based Bond Convexity and Portfolio Properties

- **PDF Pages:** 307–330 (Curriculum pp. 297–320)
- **Status:** **ALREADY `live` — SKIPPED** (`fi-bond-convexity` / `bond-price-yield-convexity` in `src/curriculum/registry.ts` and `src/curriculum/taxonomy-2027.ts`).
- **Audit Note:** Covers Annualized Convexity, Approximate Convexity, and the second-order Duration + Convexity `%ΔPV` Taylor approximation. *(Future enhancement candidate inside `fi-bond-convexity` if desired: multi-bond Portfolio Duration & Convexity market-value weighting.)*

---

## Learning Module 13: Curve-Based and Empirical Fixed-Income Risk Measures

- **PDF Pages:** 331–354 (Curriculum pp. 321–344)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(6), Exhibits 1–7, and Examples 1–4 covering **Effective Duration & Effective Convexity** (with callable negative convexity and putable price-floor geometry), **Key Rate Duration (KRD)** for non-parallel yield-curve shaping risk, and **Empirical vs. Analytical Duration** under negative benchmark–spread correlation.

### Visualizer 8: Effective Duration, Negative Convexity, KRD & Empirical Duration Lab

- **Proposed `id`:** `fi-effective-duration-krd-embedded-options`
- **Proposed `slug`:** `effective-duration-krd-embedded-options`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `complex` *(models smooth option-embedded callable & putable price curves with negative convexity inflection point, computes finite-difference EffDur/EffCon, and simulates multi-tenor non-parallel KRD portfolio curve twists).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for Callable/Putable `%ΔPVFull` across `(Benchmark Shift ΔCurve × Effective Convexity)` or KRD portfolio attribution across `(Tenor × Curve-Shift Scenario)`).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Effective Duration — Equation (1)** (PDF p. 337 / Curriculum p. 327):
  $$\text{EffDur} = \frac{(PV_-) - (PV_+)}{2 \times (\Delta\text{Curve}) \times (PV_0)}$$
- **Effective Convexity — Equation (2)** (PDF p. 337 / Curriculum p. 327):
  $$\text{EffCon} = \frac{[(PV_-) + (PV_+)] - [2 \times (PV_0)]}{(\Delta\text{Curve})^2 \times (PV_0)}$$
- **Curve-Based Percentage Full Price Change — Equation (3)** (PDF p. 341 / Curriculum p. 331):
  $$\%\Delta PV^{\text{Full}} \approx (-\text{EffDur} \times \Delta\text{Curve}) + \left[\frac{1}{2} \times \text{EffCon} \times (\Delta\text{Curve})^2\right]$$
- **Key Rate Duration & Portfolio Additivity — Equations (4), (5), & (6)** (PDF pp. 344–345 / Curriculum pp. 334–335):
  $$\text{KeyRateDur}_k = -\frac{1}{PV} \times \frac{\Delta PV}{\Delta r_k}, \qquad \sum_{k=1}^{n} \text{KeyRateDur}_k = \text{EffDur}, \qquad \frac{\Delta PV}{PV} = -\text{KeyRateDur}_k \times \Delta r_k$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'embedded-options'` | `'embedded-options'` (Callable/Putable), `'krd'` (Key Rate Shaping Risk), or `'empirical'` (Flight-to-Quality Correlation) |
| Bond Option Type | — | discrete | discrete | discrete | `'callable'` | `'callable'` (price cap, negative convexity) or `'putable'` (price floor, positive convexity) |
| Initial Full Price | $PV_0$ | `80` | `120` | `0.10` | `101.06` | Example 1 callable default `101.060` |
| Effective Duration | $\text{EffDur}$ | `0.5` | `20.0` | `0.1` | `7.601` | Or derived directly from $(PV_-, PV_0, PV_+, \Delta\text{Curve})$ |
| Effective Convexity | $\text{EffCon}$ | `-1000` | `+500` | `5` | `-283.4` | Negative for in-the-money callable; strictly positive for putable |
| Benchmark Curve Shift (bps) | $\Delta\text{Curve}$ | `-300` | `+300` | `25` | `+100` | Parallel shift in government par curve |
| KRD Non-Parallel Curve Twist | $\Delta r_k$ | `-200` | `+300` | `5` | steepening | Independent shifts at `1Y`, `5Y`, `10Y`, `20Y` key rates (Example 3 & QSet) |
| Benchmark–Spread Correlation | $\rho_{\Delta y, \Delta s}$ | `-1.0` | `+0.5` | `0.1` | `-0.7` | Flight-to-quality negative correlation reducing Empirical Duration below Analytical Duration |

#### Key Visual Intuition
- **Embedded-Option Mode (mirrors Exhibits 1 & 2):** Plots the **Option-Free Bond** price–benchmark-yield curve alongside the **Callable Bond** (bent downward below the call price, marking the exact **inflection point** where $\text{EffCon}$ flips from positive to negative, with vertical shaded gap = *Value of Embedded Call Option*) or **Putable Bond** (floored above par, gap = *Value of Embedded Put Option*). Visually demonstrates **asymmetric downside under negative convexity** (`-9.03%` for `+100 bps` vs. only `+6.17%` for `-100 bps` in Example 2!).
- **KRD Mode (mirrors Exhibits 3–5 & Example 3):** Interactive bar chart of portfolio **Key Rate Durations** across `1Y / 5Y / 10Y / 20Y` paired with non-parallel yield-curve shift sliders (`Bull Flattener`, `Bear Steepener`, `Twist`), showing per-tenor `%ΔPV` attribution and confirming $\sum \text{KRD}_k = \text{EffDur}$.
- **Empirical vs. Analytical Mode (mirrors Exhibit 7):** Shows how a `-100 bps` flight-to-safety drop in Treasury yields paired with credit-spread widening ($\rho < 0$) compresses a high-yield bond's realized price gain, pulling Empirical Duration sharply below Analytical Duration.

#### Worked Examples (Vitest Ground Truth)
1. **Example 1 & Example 2 — Callable Bond EffDur, EffCon & Asymmetric ±100 bps Repricing (PDF pp. 338, 342 / Curriculum pp. 328, 332):**
   - *Inputs:* $PV_0 = 101.060$, $PV_+ = 99.050$, $PV_- = 102.891$, $\Delta\text{Curve} = 0.0025$.
   - *Expected Outputs:* $\text{EffDur} = 7.6014$ (`7.601`), $\text{EffCon} = -283.396$ (`-283`).
   - *Example 2 ($\Delta\text{Curve} = \pm 100\text{ bps}$, using unrounded model `EffCon = -285.168`):* $+100\text{ bps} \Rightarrow -9.03\%$; $-100\text{ bps} \Rightarrow +6.17\%$.
2. **Self-Assessment Q2–Q3 — Vivivyu Callable Bond (PDF pp. 332–333 / Curriculum pp. 322–323):**
   - *Inputs:* $PV_0 = 102.208$, $PV_+ = 100.004$, $PV_- = 103.891$, $\Delta\text{Curve} = 0.0025$.
   - *Expected Outputs:* $\text{EffDur} = 7.6061$ (`7.606`), $\text{EffCon} = -815.592$.
3. **Example 3 — 4-Bond Portfolio Key Rate Duration Non-Parallel Shift (PDF p. 346 / Curriculum p. 336):**
   - *Inputs:* KRD `[0.645, 1.483, 2.158, 2.982]` at `[1Y, 5Y, 10Y, 20Y]`; shifts `[-23, -25, -18, -10]` bps.
   - *Expected Outputs:* Bond price changes `[+0.148%, +0.371%, +0.388%, +0.298%]` (Bonds B & C gain most).
4. **Exhibit 5 — Simple Government Bond Portfolio KRD Sum (PDF p. 345 / Curriculum p. 335):**
   - *Inputs:* 2Y (`$99.006M`, ModDur `1.990`), 5Y (`$93.960M`, ModDur `4.938`), 10Y (`$84.010M`, ModDur `9.828`), Total `$276.975M`.
   - *Expected Outputs:* $\text{KRD}_2 = 0.711$, $\text{KRD}_5 = 1.675$, $\text{KRD}_{10} = 2.981$; $\sum \text{KRD} = 5.368 = \text{Portfolio ModDur}$.

---

## Learning Module 14: Credit Risk

- **PDF Pages:** 355–392 (Curriculum pp. 345–382)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(6) and Examples 2, 6, 7, and 8 covering **Expected Loss (`POD × LGD`)**, **Fair Credit Spread Compensation**, **Bid/Offer Liquidity vs. Credit Spread Decomposition**, and **Price Impact of Spread Changes & Credit Downgrades**. Paired cleanly with **LM 16's Seniority Recovery-Rate Expected Loss** comparison (PDF p. 443) in Visualizer 9 below.

### Visualizer 9: Credit Risk Expected Loss, Spread Decomposition & Spread-Shock Impact Lab

- **Proposed `id`:** `fi-credit-expected-loss-spread-impact`
- **Proposed `slug`:** `credit-expected-loss-spread-impact`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is strongly justified for `Expected Loss / Fair Credit Spread` across `(POD × Recovery Rate)` and for `%ΔPVFull` across `(AnnModDur × ΔSpread)`).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Expected Loss & Loss Given Default — Equation (1)** (PDF p. 364 / Curriculum p. 354):
  $$EL = POD \times LGD, \qquad LGD = EE \times (1 - RR)$$
- **Credit Spread Approximation — Equation (2)** (PDF p. 364 / Curriculum p. 354):
  $$\text{Credit Spread} \approx POD \times LGD_{\%}$$
- **Yield Spread Decomposition into Liquidity & Credit Spreads** *(Example 6, PDF pp. 382–383 / Curriculum pp. 372–373)*:
  $$\text{Yield Spread} = y_{\text{mid}} - y_{\text{benchmark}}, \qquad \text{Liquidity Spread} = y_{\text{bid}} - y_{\text{offer}}, \qquad \text{Credit Spread} = \text{Yield Spread} - \text{Liquidity Spread}$$
- **Price Impact of Instantaneous Spread Changes — Equations (3) & (4)** (PDF p. 383 / Curriculum p. 373):
  $$\%\Delta PV^{\text{Full}} = -\text{AnnModDur} \times \Delta\text{Spread}$$
  $$\%\Delta PV^{\text{Full}} = -(\text{AnnModDur} \times \Delta\text{Spread}) + \frac{1}{2}\,\text{AnnConvexity} \times (\Delta\text{Spread})^2$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'expected-loss'` | `'expected-loss'` (POD/LGD/Seniority) or `'spread-shock'` (Duration/Convexity Spread Impact & Downgrade) |
| Probability of Default | $POD$ | `0.001` | `0.25` | `0.001` | `0.010` | Annualized decimal (`0.01` = 1.0%; BRWA `1%`, VIVU `6%`) |
| Recovery Rate | $RR$ | `0.00` | `0.95` | `0.01` | `0.20` | $LGD_{\%} = 1 - RR$; presets by LM 16 Exhibit 5 seniority (`Secured 58%`, `Senior Unsecured 46%`, `Subordinated 23%`) |
| Expected Exposure (EAD) | $EE$ | `100` | `1000` | `50` | `500` | Exposure less collateral (`> 0`) |
| Observed Credit Spread (bps) | $s_{\text{obs}}$ | `10` | `1000` | `5` | `90` | Compared against fair $EL = POD \times (1 - RR)$ |
| Annualized Modified Duration | $\text{AnnModDur}$ | `1.0` | `20.0` | `0.1` | `6.579` | BRWA 2035 (`6.579`) vs. 2030 (`3.823`) |
| Annualized Convexity | $\text{AnnConvexity}$ | `2` | `450` | `1` | `58.43` | Scaled to $\mathcal{O}(\text{ModDur}^2)$ (note PDF rescaling rule!) |
| Credit Spread Change (bps) | $\Delta\text{Spread}$ | `-250` | `+300` | `10` | `+220` | Positive = spread widening / downgrade |

#### Key Visual Intuition
- **Expected Loss & Seniority Mode:** Plots iso-expected-loss contours over `(POD, RR)` with a vertical bar comparing **Observed Credit Spread** vs. **Expected Loss ($POD \times LGD$)** (green excess-compensation surplus vs. red under-compensation deficit), plus a 3-bar seniority ladder from LM 16 (`Senior Secured`, `Senior Unsecured`, `Subordinated`) showing how collateral/seniority shrinks LGD and EL for the same issuer POD.
- **Spread-Shock Mode (mirrors Example 7 & Example 8):** Plots **Short-Duration vs. Long-Duration `%ΔPVFull`** curves across $\Delta\text{Spread} \in [-200, +250]\text{ bps}$ (recreating the Romania 2030 vs. 2049 chart on PDF p. 386), showing both the steeper slope (higher spread duration) and wider curvature divergence between duration-only and duration+convexity estimates on long bonds.

#### Worked Examples (Vitest Ground Truth)
1. **Example 2 — BRWA vs. VIVU Expected Loss & Credit Spread Compensation (PDF p. 365 / Curriculum p. 355):**
   - *BRWA:* $POD = 1\%$, $LGD = 80\% \Rightarrow EL = 80\text{ bps}$; G-spread $= 90\text{ bps} > 80\text{ bps}$ (fairly compensated, `+10 bps`).
   - *VIVU (5Y non-callable):* $POD = 6\%$, $LGD = 50\% \Rightarrow EL = 300\text{ bps}$; G-spread $= 420\text{ bps} > 300\text{ bps}$ (`+120 bps`).
2. **Self-Assessment Q2 — Loan Expected Loss in Currency (PDF pp. 356–357 / Curriculum pp. 346–347):**
   - *Inputs:* $POD = 5\%$, $EE = \text{EUR}400,000$, $RR = 90\%$.
   - *Expected Output:* $EL = \text{EUR}2,000$.
3. **Example 8 — BRWA Credit Downgrade Price Impact (PDF p. 387 / Curriculum p. 377):**
   - *2030 Bond:* $\text{AnnModDur} = 3.82250$, $\text{AnnConvexity} = 20.22640$, $\Delta\text{Spread} = +100\text{ bps} \Rightarrow \%\Delta PV^{\text{Full}} = -3.7214\%$.
   - *2035 Bond:* $\text{AnnModDur} = 6.57882$, $\text{AnnConvexity} = 58.43082$, $\Delta\text{Spread} = +220\text{ bps} \Rightarrow \%\Delta PV^{\text{Full}} = -13.0594\%$.
4. **LM 16 Seniority Expected Loss Comparison (PDF p. 443 / Curriculum p. 433):**
   - *Inputs:* Issuer $POD = 0.8\%$, recovery rates `58%` (Senior Secured), `46%` (Senior Unsecured), `23%` (Subordinated).
   - *Expected Outputs:* $EL_{\text{sec}} = 0.336\%$, $EL_{\text{unsec}} = 0.432\%$, $EL_{\text{sub}} = 0.616\%$.

---

## Learning Module 15: Credit Analysis for Government Issuers

- **PDF Pages:** 393–420 (Curriculum pp. 383–410)
- **Status:** **No visualizable formulas / no standalone visualizer.** Qualitative sovereign & non-sovereign credit analysis (institutional strength, fiscal/monetary flexibility, economic stability, GO vs. revenue municipal bonds). Exhibits 4, 6, and 7 list descriptive macro ratios (`Debt/GDP`, `Interest/Revenue`, `FX Reserves/GDP`) with **zero equations or numerical calculation examples**.

---

## Learning Module 16: Credit Analysis for Corporate Issuers

- **PDF Pages:** 421–452 (Curriculum pp. 411–442)
- **Status:** **Integrated into Visualizer 9 (`fi-credit-expected-loss-spread-impact`)** for Seniority Recovery Rates & Expected Loss (`EL = POD × (1 − RR)` across Senior Secured / Senior Unsecured / Subordinated claims, PDF pp. 441–443).
- **Accounting Ratios Noted (Not Standalone Visualizer):** Exhibit 3 (PDF p. 432) defines four basic financial ratios (`EBIT Margin = EBIT/Revenue`, `EBIT/Interest Expense`, `Debt/EBITDA`, `RCF/Net Debt`, plus `FFO/Debt` in QSet Q3, PDF p. 438: `256 / 1,280 = 20%`). These are simple single-division accounting ratios best suited to Financial Statement Analysis rather than a dedicated fixed-income math visualizer.

---

## Learning Module 17: Fixed-Income Securitization

- **PDF Pages:** 453–474 (Curriculum pp. 443–464)
- **Status:** **No visualizable formulas / no standalone visualizer.** Purely conceptual/structural overview of securitization benefits, SPE legal isolation, and transaction parties (originator, servicer, trustee). **Zero equations.**

---

## Learning Module 18: Asset-Backed Security (ABS) Instrument and Market Features

- **PDF Pages:** 475–506 (Curriculum pp. 465–496)
- **Status:** Net-new (`0` live modules). Covered bonds, credit card revolving periods, solar ABS, and CLO structures are primarily descriptive, while **Lesson 3 (ABS Structures to Address Credit Risk)** provides a crisp quantitative model of **Overcollateralization**, **Excess Spread**, and **Senior/Subordinated Credit Tranching Loss-Absorption Waterfalls** (CLT EUR1,000M Example 3, Ahbaling Trust SGD400M Q2, CFP Credit Card ABS CHF900M + CHF25M OC, SolarCity 2.66× OC).

### Visualizer 10: ABS Credit Enhancement & Subordination Waterfall Lab

- **Proposed `id`:** `fi-abs-waterfall-credit-tranching`
- **Proposed `slug`:** `abs-waterfall-credit-tranching`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(two-panel 2D chart: stacked capital-structure waterfall showing OC + Tranches D → C → B → A loss absorption, paired with piecewise-linear Tranche Recovery % vs. Collateral Loss % curves — neither heatmap nor 3D surface is justified).*

#### Exact LaTeX Formulas (Derived Directly from LM 18 Lesson 3, PDF pp. 482–487)
- **Overcollateralization (OC) Cushion & Coverage Ratio** *(PDF pp. 483–484 / Curriculum pp. 473–474)*:
  $$\text{OC} = \text{Collateral Value} - \sum_{i \in \{A,B,C,D\}} F_i, \qquad \text{Collateralization Ratio} = \frac{\text{Collateral Value}}{\sum_{i} F_i}$$
- **Sequential Bottom-Up Loss-Absorption Waterfall (Attachment & Detachment Points)** *(PDF pp. 485–487 / Curriculum pp. 475–477)*:
  - Let $L \ge 0$ be total collateral default losses. Excess losses after exhausting overcollateralization are $L_{\text{net}} = \max(L - \text{OC},\, 0)$.
  - Ordered from most junior ($D$) to most senior ($A$), each tranche $k$ has credit-enhancement **attachment point** $A_k = \text{OC} + \sum_{j \text{ junior to } k} F_j$ and **detachment point** $D_k = A_k + F_k$:
    $$\text{Loss}_k(L) = \min\!\Big(F_k,\ \max(L - A_k,\, 0)\Big), \qquad \text{Surviving Principal}_k(L) = F_k - \text{Loss}_k(L)$$
    $$\text{Recovery \%}_k(L) = \frac{\text{Surviving Principal}_k(L)}{F_k}$$
- **Tranche Periodic Interest Paid After Collateral Default** *(Example 3, PDF p. 486 / Curriculum p. 476)*:
  $$\text{Interest Paid}_k(L) = \text{Investor Holding}_k \times \frac{\text{Surviving Principal}_k(L)}{F_k} \times (MRR + \text{Spread}_k)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Deal Preset | — | discrete | discrete | discrete | `'clt'` | `'clt'` (EUR1,000M), `'ahbaling'` (SGD400M), `'cfp-cc'` (CHF900M + 25M OC), or `'custom'` |
| Overcollateralization Cushion | $\text{OC}$ | `0` | `300` | `5` | `0` | $\ge 0$; absorbs first losses before Tranche D |
| Tranche A (Senior) Face Value | $F_A$ | `100` | `900` | `25` | `825` | Strictly $> 0$ |
| Tranche B (Mezzanine) Face Value | $F_B$ | `0` | `400` | `10` | `100` | $\ge 0$ |
| Tranche C (Junior) Face Value | $F_C$ | `0` | `300` | `10` | `50` | $\ge 0$ |
| Tranche D (Equity/First-Loss) Face | $F_D$ | `0` | `200` | `5` | `25` | $\ge 0$ |
| Collateral Default Loss | $L$ | `0` | `1200` | `5` | `70` | $0 \le L \le \text{OC} + F_A + F_B + F_C + F_D$ |
| Market Reference Rate | $MRR$ | `0.00` | `0.10` | `0.0025` | `0.04` | Used for Example 3 tranche interest impact (`4.0%`) |

#### Key Visual Intuition
- **Capital-Structure Waterfall Stack (Left/Top):** Vertical stacked blocks (`OC` at bottom, then `D → C → B → A`) with a rising red **"Default Loss Floodline"** at height $L$, immediately showing which tranches are wiped out, partially impaired, or completely insulated.
- **Tranche Payoff / Recovery Curves (Right/Bottom):** Plots `Recovery %` (0%–100%) for each tranche $A, B, C, D$ against pool loss $L$, exposing the exact **kinked attachment ($A_k$) and detachment ($D_k$) points** — illustrating why Senior Tranche A stays at 100% recovery until 17.5% of the CLT pool defaults while Equity Tranche D drops linearly to 0% at just 2.5% pool loss!

#### Worked Examples (Vitest Ground Truth)
1. **Car Loan Trust (CLT) 4-Tranche Waterfall — EUR70M & EUR90M Loss Scenarios (PDF pp. 485–486 / Curriculum pp. 475–476):**
   - *Inputs:* $\text{OC} = 0$, $F_A = 825$ (`MRR+50 bps`), $F_B = 100$ (`MRR+150 bps`), $F_C = 50$ (`MRR+250 bps`), $F_D = 25$; $MRR = 4.0\%$.
   - *Expected Outputs:*
     - Attachment points: $A_D = 0$, $A_C = 25$, $A_B = 75$, $A_A = 175$ (`17.5%` subordination).
     - At $L = \text{EUR}70\text{M}$: $\text{Surviving} = [A: 825,\ B: 100,\ C: 5,\ D: 0]$ (D wiped out, C loses `45M`).
     - At $L = \text{EUR}90\text{M}$ (Example 3, investor holds `EUR3M` of B and `EUR2M` of C): D & C wiped out (`0`), B loses `15M` (surviving `85%`); Investor interest on B $= 3\text{M} \times 0.85 \times 5.50\% = \text{EUR}140,250$ (PDF rounds to `EUR140 thousand`), C $= 0$ (vs. `EUR165k + EUR130k = EUR295k` at `L = 0` or `L = 20M`).
2. **Question Set Q2 — Ahbaling Trust 3-Tranche Default (PDF p. 487 / Curriculum p. 477):**
   - *Inputs:* $\text{OC} = 0$, $F_A = 280$, $F_B = 60$, $F_C = 60$ (SGD millions); $L = \text{SGD}140\text{M}$.
   - *Expected Outputs:* Surviving values: $A = 260$, $B = 0$, $C = 0$.
3. **CFP Credit Card ABS with Overcollateralization (PDF pp. 490–492 / Curriculum pp. 480–482):**
   - *Inputs:* Collateral $= \text{CHF}925\text{M}$, Notes $= \text{CHF}900\text{M}$ ($\text{OC} = 25$), $F_D = 50$, $F_C = 150$, $F_B = 300$, $F_A = 400$.
   - *Expected Output:* Tranche C attachment point $= \text{OC} + F_D = \text{CHF}75\text{M}$ (`8.33%` of CHF900M ABS face value).

---

## Learning Module 19: Mortgage-Backed Security (MBS) Instrument and Market Features

- **PDF Pages:** 507–546 (Curriculum pp. 497–536)
- **Status:** Net-new (`0` live modules). Contains the quantitative underwriting and pool-aggregation formulas for **RMBS** (`LTV`, `DTI`, balance-weighted `WAC`, `WAM`, and `Pass-Through Rate = WAC − Servicing Fee`) and **CMBS** (`NOI`, `DSC = NOI / Debt Service`, pool `LTV`, and `WAMP` vs. tranche `WAC` excess spread). *(Note: the 2027 Level I curriculum does not include SMM/CPR/PSA prepayment formulas; all formulas below match the 2027 PDF verbatim.)*

### Visualizer 11: RMBS Pool Analytics (WAC, WAM, LTV, DTI) & CMBS DSCR Lab

- **Proposed `id`:** `fi-mbs-pool-wac-wam-cmbs-dscr`
- **Proposed `slug`:** `mbs-pool-wac-wam-cmbs-dscr`
- **Proposed `topicSlug`:** `v6-fixed-income`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap is justified for CMBS `DSC` across `(Rental Income / NOI × Annual Debt Service)` showing the `DSC = 1.0×` default boundary, or Residential `LTV × DTI` underwriting risk zones).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Loan-to-Value (LTV) & Debt-to-Income (DTI)** *(Example 3, PDF pp. 517–518 / Curriculum pp. 507–508)*:
  $$\text{LTV} = \frac{\text{Loan Amount}}{\text{House Price}}, \qquad \text{DTI} = \frac{\text{Monthly Debt Payment}}{\text{Monthly pre-tax gross income}}$$
- **Weighted Average Coupon (WAC) & Weighted Average Maturity (WAM)** *(Exhibit 4, PDF pp. 523–524 / Curriculum pp. 513–514)*:
  $$\text{WAC} = \sum_{j=1}^{K} i_j \left(\frac{CB_j}{\sum CB}\right), \qquad \text{WAM} = \sum_{j=1}^{K} MM_j \left(\frac{CB_j}{\sum CB}\right)$$
  $$\text{Pass-Through Rate} = \text{WAC} - \text{Servicing \& Guarantee Fees}$$
- **CMBS Pool Proceeds (WAMP), Net Operating Income (NOI), & Debt Service Coverage (DSC)** *(Exhibit 7 & Example 5, PDF pp. 530, 532–533 / Curriculum pp. 520, 522–523)*:
  $$\text{WAMP} = \sum_{j=1}^{K} i_j \left(\frac{MA_j}{\sum MA}\right), \qquad \text{NOI} = (\text{Rental income} - \text{cash operating expenses}) - \text{replacement reserves}$$
  $$\text{DSC} = \frac{\text{Net Operating Income}}{\text{Debt Service}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'rmbs-pool'` | `'rmbs-pool'` (WAC/WAM/Pass-Through), `'underwriting'` (LTV/DTI), or `'cmbs-dscr'` (NOI/DSC/Pool LTV) |
| Pool Preset | — | discrete | discrete | discrete | `'exhibit4'` | `'exhibit4'` (5 EUR mortgages), `'qset-cad'` (5 CAD mortgages), or `'cmbs-pp9'` (3 commercial properties) |
| Servicing & Guarantee Fee | $f_{\text{serv}}$ | `0.00` | `0.015` | `0.0005` | `0.0055` | Subtracted from WAC to yield Net Pass-Through Rate (`0.55%` in Exhibit 2) |
| Property Value | $V_{\text{prop}}$ | `200` | `2000` | `25` | `800` | EUR thousands (Example 3: `800k`); strictly $> 0$ |
| Mortgage Loan Amount | $L_{\text{loan}}$ | `100` | `1500` | `25` | `600` | Allows $L_{\text{loan}} > V_{\text{prop}}$ (`LTV > 100%` underwater zone) |
| Mortgage Annual Rate | $i$ | `0.01` | `0.10` | `0.0025` | `0.045` | Used with amortization Eq. to compute monthly payment & DTI |
| Annual Gross Income | $\text{Inc}$ | `40` | `400` | `5` | `141` | EUR thousands (Example 3: `141k`) |
| CMBS Rental Income | $\text{Rent}$ | `50` | `10000` | `50` | `7590` | Or warehouse `60k` preset; $\text{NOI} = \text{Rent} - \text{OpEx} - \text{Reserves}$ |
| CMBS Annual Debt Service | $\text{DS}$ | `20` | `8000` | `20` | `4717` | Strictly $> 0$; solvency threshold at $\text{DSC} = 1.0\times$ |

#### Key Visual Intuition
- **RMBS Pool Mode (mirrors Exhibit 4):** Bubble/bar plot of the 5 underlying mortgages sized by **Current Balance ($CB_j$)** vs. **Beginning Balance ($BB_j$)**, comparing **Current-Balance-Weighted WAC/WAM** against naive unweighted averages and beginning-balance averages — making the exact exam trap (QSet Q1 & PP7) visually unmistakable. Shows the servicing-fee wedge from WAC down to Pass-Through Rate.
- **Underwriting Mode (LTV & DTI):** Plots **LTV vs. Property Value Shock** with a bold red vertical boundary at **$\text{LTV} = 100\%$ ("Underwater / Negative Equity" strategic-default zone, Example 4)** and a **DTI** gauge showing monthly mortgage payment vs. gross monthly income.
- **CMBS DSCR Mode (mirrors Exhibit 7 & Example 5):** Plots `DSC = NOI / Debt Service` with a shaded **Default / Shortfall Zone ($\text{DSC} < 1.0\times$)** vs. **Covered Zone ($\text{DSC} > 1.0\times$)**, plus the **WAMP vs. Tranche WAC** excess-spread bar.

#### Worked Examples (Vitest Ground Truth)
1. **Exhibit 4 — 5-Mortgage RMBS Pool WAC & WAM (PDF pp. 523–524 / Curriculum pp. 513–514):**
   - *Inputs:* Current balances EUR `[238k, 380k, 87k, 132k, 312k]` (sum `1,149k`), rates `[2.50%, 3.30%, 2.80%, 4.00%, 3.70%]`, remaining months `[180, 480, 240, 120, 312]`.
   - *Expected Outputs:* $\text{WAC} = 3.2855\%$ (`3.29%`), $\text{WAM} = 312.71\text{ months}$ (`313 months`).
2. **Question Set Q1 & Practice Problem 7 — CAD 5-Mortgage Pool (PDF pp. 528, 539, 543 / Curriculum pp. 518, 529, 533):**
   - *Inputs:* Current balances CAD `[83k, 193k, 315k, 357k, 548k]` (sum `1,496k`), rates `[2%, 3%, 4%, 5%, 6%]`, remaining months `[140, 192, 240, 144, 324]`.
   - *Expected Outputs:* $\text{WAC} = 4.73\%$, $\text{WAM} = 236\text{ months}$ (vs. unweighted `4.00%` / `208 mos` and beginning-balance `4.50%` / `224 mos`).
3. **Example 3 — Residential Mortgage LTV & DTI (PDF pp. 517–518 / Curriculum pp. 507–508):**
   - *Inputs:* House `EUR800,000`, Loan `EUR600,000`, `4.50%` annual, `240` months, annual gross income `EUR141,000`.
   - *Expected Outputs:* $\text{LTV} = 75.0\%$, monthly payment `EUR3,795.90`, $\text{DTI} = 32.31\%$.
4. **Example 5 & Question Set Q2 — CMBS DSCR (PDF pp. 533–535 / Curriculum pp. 523–525):**
   - *Example 5:* $\text{NOI} = \text{GBP}7,590,000$, Debt Service $= \text{GBP}4,717,169 \Rightarrow \text{DSC} = 1.61\times$.
   - *QSet Q2 (Warehouse):* Rental income `USD60,000`, Cash OpEx `USD9,500` (depreciation `USD10,000` excluded from NOI), Debt Service `USD36,110` $\Rightarrow \text{NOI} = \text{USD}50,500$, $\text{DSC} = 1.3985\times$.
5. **Practice Problems 9–11 — 3-Property Sequential-Pay CMBS Pool (PDF pp. 540–541, 544–545 / Curriculum pp. 530–531, 534–535):**
   - *Inputs:* FMVs `[35M, 60M, 15M]` (sum `110M`), Mortgages `[27M @ 4%, 44M @ 3%, 12M @ 5%]` (sum `83M`); Tranches `[20M @ 2%, 22M @ 3%, 23M @ 4%, 18M @ 5%]`.
   - *Expected Outputs:* Pool $\text{LTV} = 83/110 = 75.45\%$ (`0.75`), $\text{WAMP} = 3.61\%$, Tranche $\text{WAC} = 3.47\%$.
