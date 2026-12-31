# 2027 CFA Level I — Volume 5: Equities — Formula & Visualizer Manifest

- **Source PDF:** `Curriculum 2027 LV1/2027_CFA_L1V5_Equities.pdf` (522 pages, 12 Learning Modules; page offset: `PDF page = Curriculum page + 10`)
- **Target `topicSlug`:** `v5-equities` *(Note: `src/curriculum/taxonomy-2027.ts` currently registers Volume 5 under `slug: 'equities'` with `modules: [LM 6 live]`; reconcile slug if/when wiring new registry entries.)*
- **Live Visualizer Audit (`src/curriculum/registry.ts` & `src/curriculum/taxonomy-2027.ts`):**
  - **Already `live` in Volume 5 (SKIPPED from rebuild):**
    - **`eq-two-stage-dcf`** (`two-stage-dcf-sensitivity`, **LM 6 — Discounted Cash Flow (DCF) and Growth Models**): Covers the constant-growth Gordon Growth Model (LM 6 Eq. 2–3, Eq. 15), two-stage DCF decomposition (Eq. 17–19), market-implied constant growth $g_{\text{implied}}$ (Eq. 16), and $r_e\text{–}g_l$ sensitivity heatmap + 3D surface. **Do not rebuild these equations.** The remaining *net-new* LM 6 frameworks (FCFE/FCFF/EBITDA/Residual Income bridges, SGR triad, WACC↔$r_e$ EV-to-equity consistency, survival probability weighting, and preferred stock valuation) are captured in Visualizers #4 and #5 below.
  - **Cross-Volume Complementarity (Already `live` Elsewhere — Not Duplicated):**
    - `qm-index-weighting` (V1 LM 3) covers index weighting & divisor splits referenced qualitatively in V5 LM 3.
    - `qm-diversification-capm-sml` (V1 LM 8) and `qm-simple-linear-regression` (V1 LM 10) cover foundational CAPM/SML and OLS regression. V5 **Visualizer #9 (`eq-beta-blume-hamada-crp`)** goes further with **Bloomberg/Blume adjusted beta, Hamada pure-play unlevering/relevering, country risk premium (CRP) CAPM, and implied equity MRP**, and **Visualizer #10 (`eq-apt-four-factor-model`)** covers **APT & Carhart four-factor cost-of-equity attribution**.
    - `ec-market-concentration-hhi` (V2 LM 1) already covers $CR_N$ and Herfindahl–Hirschman Index (HHI). V5 **LM 9**'s Global Brewers top-down vs. bottom-up HHI exercise is noted under LM 9 rather than duplicated into a standalone page.
    - `cf-wacc-operating-financial-leverage` (V3 LM 6), `cf-cash-conversion-trade-credit` (V3 LM 4), `fsa-cash-flow-bridge-fcf` (V4 LM 4), and `fsa-ratio-profile-ccc-solvency` (V4 LM 11) already cover operating/financial leverage (DOL/DFL), CCC, and basic CFO/FCFF/FCFE bridges. V5 **LM 10** therefore requires no duplicate standalone visualizer, while V5 **Visualizers #4–#5** focus on equity-valuation-specific bridges (target debt ratio FCFE, Residual Income, SGR triad, EV↔Equity consistency, preferred stock).
  - **ID & Path Convention:** Follows the `eq-` prefix (`src/math/equities/`, `src/visualizers/eq-<slug>/`).

---

## Build Batch Summary Table

The **10 cohesive visualizers** below cover every remaining net-new visualizable quantitative framework across all **12 Learning Modules** of Volume 5, grouped into **3 build batches** of **3–4 visualizers each**.

| Batch | # | Proposed `id` | Proposed `slug` | Learning Module(s) | Recommended `supportedViews` | Complexity |
| :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| **Batch 1** | 1 | `eq-order-book-liquidity-impact` | `order-book-liquidity-impact` | LM 3 | `primary-2d` | `standard` |
| **Batch 1** | 2 | `eq-equity-returns-exdiv-reinvest` | `equity-returns-exdiv-reinvest` | LM 4 *(+ LM 2 ADR parity)* | `primary-2d` | `standard` |
| **Batch 1** | 3 | `eq-ev-book-market-bridge` | `ev-book-market-bridge` | LM 5 | `primary-2d` | `standard` |
| **Batch 2** | 4 | `eq-fcff-fcfe-ri-sgr-bridge` | `fcff-fcfe-ri-sgr-bridge` | LM 6 *(net-new)* | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 5 | `eq-wacc-ev-preferred-valuation` | `wacc-ev-preferred-valuation` | LM 6 *(net-new)* | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 6 | `eq-justified-price-multiples` | `justified-price-multiples` | LM 7 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 2** | 7 | `eq-ev-multiples-fundamentals` | `ev-multiples-fundamentals` | LM 7 | `primary-2d`, `heatmap-2d`, `surface-3d` | `standard` |
| **Batch 3** | 8 | `eq-startup-vc-scenario-dcf` | `startup-vc-scenario-dcf` | LM 8, LM 11 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 3** | 9 | `eq-beta-blume-hamada-crp` | `beta-blume-hamada-crp` | LM 12 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 3** | 10 | `eq-apt-four-factor-model` | `apt-four-factor-model` | LM 12 | `primary-2d` | `standard` |

**Modules with No Standalone Visualizer (4 modules):**
- **LM 1 (`Equity Instrument Features`):** Purely qualitative institutional overview of common vs. preferred vs. debt claims, company life-cycle stages, and public vs. private equity (VC/LBO); **0 numbered equations**.
- **LM 2 (`Equity Jurisdictions, Classes, and the Voting Process`):** Predominantly qualitative (direct/indirect foreign investing, dual-class shares, proxy/voting process). Its sole quantitative calculation — **ADR implied FX parity ratio** (Exhibit 2: Novo Nordisk & AstraZeneca) — is folded as a lightweight parity check into **Visualizer #2** rather than split into a standalone page.
- **LM 9 (`Industry and Competitive Analysis`):** Predominantly qualitative (GICS/BICS/NAICS classification, Porter's Five Forces, PESTLE, Innovation Matrix). Its single numbered quantitative calculation — **HHI industry concentration** (Eq. 2, Global Brewers top-down vs. bottom-up share sensitivity) — is **already covered cross-volume by `ec-market-concentration-hhi`** (V2 LM 1).
- **LM 10 (`Company Analysis: Past, Present, and Future`):** Case-based qualitative synthesis (competitive strategies, pricing power, balance-sheet composition). Its 4 numbered equations — Operating Profit / Operating Leverage (Eq. 1), FCFE balance-sheet bridge (Eq. 2), CCC (Eq. 3), and Degree of Financial Leverage (Eq. 5) — are **already covered cross-volume by `cf-wacc-operating-financial-leverage`, `cf-cash-conversion-trade-credit`, `fsa-cash-flow-bridge-fcf`, and `fsa-ratio-profile-ccc-solvency`**.

**Already Live Module (Partially Skipped):**
- **LM 6 (`Discounted Cash Flow (DCF) and Growth Models`):** Constant-growth GGM, two-stage DCF, and implied constant growth are **already `live` in `eq-two-stage-dcf`**. Only the unbuilt LM 6 frameworks are specified below (Visualizers #4 and #5).

---

## Learning Module 1: Equity Instrument Features

- **PDF Pages:** 13–34 (Curriculum pp. 3–24)
- **Status:** **No visualizable formulas / no standalone visualizer.** Qualitative introduction to equity residual claims, common vs. preference share terms (callable, convertible, cumulative, participating), public vs. private equity markets, and private equity strategies across the life cycle (VC, growth equity, buyout). Contains **0 numbered equations**.

---

## Learning Module 2: Equity Jurisdictions, Classes, and the Voting Process

- **PDF Pages:** 35–54 (Curriculum pp. 25–44)
- **Status:** **No standalone visualizer.** Qualitative overview of global investing vehicles (direct, ADRs/GDRs/EDRs, dual-listed shares), dual-class share governance (Meta, News Corp), and the shareholder voting lifecycle (record date, proxy voting, statutory vs. activist campaigns).
- **Minor Quantitative Calculation (integrated into Visualizer #2):**
  - **ADR / Domestic Share Implied FX Parity** *(LM 2, Exhibit 2, PDF p. 40 / Curriculum p. 30)*:
    $$\text{Implied FX}_{\text{domestic/USD}} = \frac{P_{\text{domestic share}}}{P_{\text{ADR}} \div r_{\text{ADR:share}}}, \qquad \text{Implied FX}_{\text{USD/domestic}} = \frac{P_{\text{ADR}} \times k_{\text{ADR per share}}}{P_{\text{domestic share}}}$$
    - *Novo Nordisk (1:1):* $\text{DKK }720 / \text{USD }106.40 = 6.79\text{ DKK/USD}$.
    - *AstraZeneca (2 ADRs : 1 share):* $(\text{USD }69.21 \times 2) / \text{GBP }107.72 = 1.285\text{ USD/GBP}$.

---

## Learning Module 3: Equity Issuance and Trading

- **PDF Pages:** 55–84 (Curriculum pp. 45–74)
- **Status:** Net-new (`0` live). Covers primary vs. secondary markets, IPO timelines, order books, bid–ask spread, VWAP, market float, ADV, turnover ratio, and position liquidation horizon (Equations 1–7). Equity index taxonomy is qualitatively aligned with `qm-index-weighting` (V1 LM 3).

### Visualizer 1: Limit Order Book Depth, Spread, VWAP & Liquidity Impact Lab

- **Proposed `id`:** `eq-order-book-liquidity-impact`
- **Proposed `slug`:** `order-book-liquidity-impact`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(depth-ladder bar chart + cumulative execution-price slippage curve over order size + liquidation-days bar; no 2D/3D surface justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Bid–Ask Spread (Absolute) — Equation (1)** *(LM 3, PDF p. 66 / Curriculum p. 56)*:
  $$\text{Bid–ask spread} = \text{Lowest ask price} - \text{Highest bid price}$$
- **Bid–Ask Spread (%) — Equation (2)** *(LM 3, PDF p. 66 / Curriculum p. 56)*:
  $$\text{Bid–ask spread (\%)} = \frac{\text{Lowest ask price} - \text{Highest bid price}}{\text{Lowest ask price}}$$
- **Mid-Market Price — Equation (3)** *(LM 3, PDF p. 67 / Curriculum p. 57)*:
  $$\text{Mid-market price} = \frac{\text{Lowest ask price} + \text{Highest bid price}}{2}$$
- **Market-Order Weighted Average Execution Price (Order-Book Sweep)** *(LM 3, PDF p. 68 / Curriculum p. 58)*:
  $$\bar{P}_{\text{exec}} = \frac{\sum_{j} (Q_j \times P_j)}{\sum_{j} Q_j}, \qquad \text{Price impact vs. mid} = \bar{P}_{\text{exec}} - \text{Mid-market price}$$
- **Volume-Weighted Average Price (VWAP) — Equation (4)** *(LM 3, PDF p. 68 / Curriculum p. 58)*:
  $$\text{VWAP} = \frac{\sum_{i=1}^{n} (\text{Price}_i \times \text{Volume}_i)}{\sum_{i=1}^{n} (\text{Volume}_i)}$$
- **Market Float, Average Daily Volume & Turnover Ratio — Equations (5), (6), (7)** *(LM 3, PDF p. 72 / Curriculum p. 62)*:
  $$\text{Market float} = \text{Total shares outstanding} - \text{Restricted shares or shares not available for trading}$$
  $$\text{Average daily volume} = \frac{\sum_{i=1}^{n} (\text{Shares traded per day})_i}{n}$$
  $$\text{Turnover ratio} = \frac{\text{Average daily volume}}{\text{Market float}}$$
- **Minimum Days to Liquidate Under % ADV Participation Cap** *(LM 3, Knowledge Check, PDF p. 73 / Curriculum p. 63)*:
  $$\text{Days}_{\text{min}} = \left\lceil \frac{\text{Position shares}}{\text{ADV} \times p_{\max}} \right\rceil$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| View Mode | — | discrete | discrete | discrete | `'order-book'` | `'order-book'`, `'vwap'`, or `'liquidity-days'` |
| Order Side | — | discrete | discrete | discrete | `'buy'` | `'buy'` (walks ask book) or `'sell'` (walks bid book) |
| Market Order Size (Shares) | $Q_{\text{order}}$ | `50` | `1400` | `25` | `500` | Dynamic max = total displayed depth on chosen side |
| Spread Multiplier | $s_{\text{mult}}$ | `0.5` | `4.0` | `0.25` | `1.0` | Scales book tick spacing symmetrically around midpoint |
| Shares Outstanding (M) | $N_{\text{total}}$ | `10` | `5000` | `10` | `1250` | $> 0$ |
| Free Float % | $f_{\text{float}}$ | `0.10` | `1.00` | `0.05` | `0.80` | $0 < f_{\text{float}} \le 1$ |
| Average Daily Volume (k) | $\text{ADV}$ | `100` | `10000` | `50` | `1500` | $> 0$ |
| Position Size (k shares) | $Q_{\text{pos}}$ | `10` | `2000` | `10` | `300` | $> 0$ |
| Max % ADV Participation | $p_{\max}$ | `0.01` | `0.30` | `0.01` | `0.08` | $0 < p_{\max} \le 0.30$ |

#### Key Visual Intuition
- **Order-Book Mode:** Renders the horizontal **Bid/Ask Depth Ladder** (green bids below, red asks above), highlights the swept liquidity tiers as the user drags $Q_{\text{order}}$ past top-of-book, and overlays a small inset curve showing **non-linear step-jump slippage ($\bar{P}_{\text{exec}} - P_{\text{mid}}$)** as deeper levels are consumed.
- **VWAP Mode:** Plots discrete trade bubbles sized by volume against the running cumulative **VWAP line** vs. simple equal-weighted average price, visually proving why high-volume prints dominate VWAP.
- **Liquidity-Days Mode:** Shows the hyperbolic `Days = Position / (ADV × p_max)` curve with integer ceiling steps (`ceil`), marking the exact % ADV constraint breach threshold.

#### Worked Examples (Vitest Ground Truth)
1. **LM 3 Knowledge Check — Merlewis Limit Order Book (PDF p. 68 / Curriculum p. 58):**
   - *Inputs:* Bids `[(250 @ 99.90), (300 @ 99.80), (200 @ 99.70), (500 @ 99.60)]`; Asks `[(400 @ 100.10), (250 @ 100.20), (450 @ 100.30), (300 @ 100.40)]`; Buy market order $= 500$ shares.
   - *Expected Outputs:* Absolute spread $= 0.20$; % spread $= 0.1998\%$ (`0.001998`); Mid-market price $= 100.00$; Weighted avg execution price $= 100.12$ (`400/500 × 100.10 + 100/500 × 100.20`); Difference vs. mid $= 0.12$/share (`0.02`/share above best ask).
2. **LM 3 Knowledge Check — Merlewis Intraday VWAP (PDF p. 69 / Curriculum p. 59):**
   - *Inputs:* Trades `[(300 @ 98.50), (750 @ 100.00), (200 @ 99.75)]`.
   - *Expected Outputs:* Numerator $= 124,500$; Denominator $= 1,250$; $\text{VWAP} = 99.60$.
3. **LM 3 Knowledge Check — Eastern States Pension Plan Liquidation (PDF p. 73 / Curriculum p. 63):**
   - *Inputs:* Position $= 300,000$ shares; Total shares $= 1,250\text{M}$; Float $= 80\%$ (`1,000M` shares); $\text{ADV} = 1,500,000$; Max daily participation $= 8\%$.
   - *Expected Outputs:* Turnover ratio $= 0.15\%$/day; Position as % of ADV $= 20\%$; Exact days $= 2.5 \Rightarrow$ **3 trading days** minimum.

---

## Learning Module 4: Sources of Equity Returns

- **PDF Pages:** 85–114 (Curriculum pp. 75–104)
- **Status:** Net-new (`0` live). Covers cash dividends vs. share repurchases, stock dividends/splits/reverse splits, ex-dividend price change decomposition (Eq. 1), single-period HPR with/without dividends and reinvestment (Eq. 2–4), expected share price decomposition over 1 and $n$ periods (Eq. 5–7), plus LM 2 ADR FX parity.

### Visualizer 2: Equity Total Return, Dividend Reinvestment & Ex-Dividend Decomposition

- **Proposed `id`:** `eq-equity-returns-exdiv-reinvest`
- **Proposed `slug`:** `equity-returns-exdiv-reinvest`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(stacked waterfall bars for ex-dividend attribution and price-vs-dividend PV decomposition, plus HPR comparison bars across reinvestment modes; no heatmap/3D needed).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Ex-Dividend Closing Price Change — Equation (1)** *(LM 4, PDF p. 96 / Curriculum p. 86)*:
  $$\text{Closing Price Change} = -\text{Dividend per share} + \text{Overall equity market change} + \text{Company-specific price change}$$
- **Holding Period Return (No Dividends) — Equation (2)** *(LM 4, PDF p. 99 / Curriculum p. 89)*:
  $$r_E = \frac{P_{t+1} - P_t}{P_t}$$
- **Holding Period Return (With Dividends) — Equation (3)** *(LM 4, PDF p. 100 / Curriculum p. 90)*:
  $$r_E = \frac{P_{t+1} - P_t + D_{t+1}}{P_t}$$
- **Holding Period Return (Reinvested Dividends) — Equation (4)** *(LM 4, PDF p. 102 / Curriculum p. 92)*:
  $$r_E = \frac{\bigl(P_{t+1} \times (1 + \frac{D}{P_{PD}})\bigr) - P_t}{P_t}$$
  *(And cash-reinvestment variant at risk-free rate $r_f$ over remaining fraction $\tau$: $r_E = \frac{P_{t+1} - P_t + D(1+r_f)^\tau}{P_t}$.)*
- **Expected Share Price (No Dividends / 1-Period / Multi-Period) — Equations (5), (6), (7)** *(LM 4, PDF pp. 104–105 / Curriculum pp. 94–95)*:
  $$P_t = \frac{E(P_{t+1})}{1 + r_e}, \qquad P_t = \frac{E(P_{t+1}) + E(D_{t+1})}{1 + r_e}$$
  $$P_t = \sum_{i=1}^{n} \frac{E(D_{t+i})}{(1 + r_e)^i} + \frac{E(P_{t+n})}{(1 + r_e)^n}$$
- **Share Repurchase Equivalent** *(LM 4, PDF p. 91 / Curriculum p. 81)*:
  $$\text{Shares repurchased} = \frac{\text{Total Cash Distribution}}{\text{Share Price}}$$
- **ADR Implied FX Parity (LM 2 Integration)** *(LM 2, Exhibit 2, PDF p. 40 / Curriculum p. 30)*:
  $$\text{Implied FX}_{\text{USD/dom}} = \frac{P_{\text{ADR}} \times k_{\text{ADR per share}}}{P_{\text{dom}}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| View Mode | — | discrete | discrete | discrete | `'hpr-reinvest'` | `'hpr-reinvest'`, `'ex-div-bridge'`, `'pv-horizon'`, or `'adr-parity'` |
| Purchase Price | $P_t$ | `5` | `2000` | `0.5` | `20.00` | $> 0$ |
| Ending Share Price | $P_{t+1}$ or $E(P_{t+n})$ | `5` | `2500` | `0.5` | `22.50` | $> 0$ |
| Dividend per Share | $D$ | `0` | `100` | `0.25` | `1.00` | $\ge 0$ |
| Payment-Date Price | $P_{PD}$ | `5` | `2500` | `0.5` | `21.00` | $> 0$ (used in Eq. 4 fractional-share mode) |
| Risk-Free Reinvestment Rate | $r_f$ | `0.00` | `0.12` | `0.0025` | `0.01` | For mid-period cash reinvestment ($\tau = 0.5$) |
| Discount Rate / Required Return | $r_e$ | `0.02` | `0.25` | `0.005` | `0.12` | $> 0$ (used in multi-period PV decomposition) |
| Horizon (Years) | $n$ | `1` | `20` | `1` | `3` | Integer years for Eq. 7 |
| Split / Reverse-Split Ratio | $k$ | `0.1` | `20` | `0.1` | `1.0` | Proves HPR invariance under splits |

#### Key Visual Intuition
- **HPR & Reinvestment Mode:** Compares side-by-side bars for **(1) Price-only**, **(2) Cash dividend**, **(3) Cash reinvested at $r_f$**, and **(4) Share-reinvested fractional share ($D/P_{PD}$)**, highlighting how dividend reinvestment compounds total return when $P_{t+1} > P_{PD}$ (and drags it if $P_{t+1} < P_{PD}$).
- **Ex-Dividend Bridge Mode:** Waterfall decomposing the observed ex-date drop (`-4.62%`) into **expected dividend drop (`-2.55%`)**, **market beta move (`-1.17%`)**, and **residual company-specific news (`-0.90%`)**.
- **PV Horizon Mode:** Plots how the share of today's price coming from **dividends vs. expected terminal price $E(P_{t+n})$** shifts monotonically from terminal-price dominance at short horizons ($n=3$: `88.5%` terminal) toward dividend dominance as $n \to 20+$.
- **ADR Parity Mode:** Shows domestic price translated via spot FX vs. ADR price adjusted by ADR:share ratio, flagging mispricing spread in bps.

#### Worked Examples (Vitest Ground Truth)
1. **LM 4 Knowledge Check — Reinvested Dividend HPR (PDF pp. 100–103 / Curriculum pp. 90–93):**
   - *Inputs:* $P_t = \$20.00$, $P_{t+1} = \$22.50$, $D = \$1.00$ received mid-period ($\tau = 0.5$) at $P_{PD} = \$21.00$, $r_f = 1.00\%$.
   - *Expected Outputs:* Price-only HPR $= 12.50\%$; Unreinvested dividend HPR $= 17.50\%$; Risk-free reinvested dividend $= \$1.005 \Rightarrow 17.525\%$; Share-reinvested ($1/21 = 0.04762$ shares) $\Rightarrow \mathbf{17.857\%}$.
2. **LM 4 Knowledge Check — Tech Mahindra Ex-Dividend Date (PDF pp. 96–97 / Curriculum pp. 86–87):**
   - *Inputs:* Prior close `INR 1,252.95`, ex-date close `INR 1,195.10`, dividend `INR 32`, NIFTY 50 `19,979.15 → 19,745.00`.
   - *Expected Outputs:* Observed change $= -4.62\%$; Dividend drop $= -2.55\%$; Market move $= -1.17\%$; Expected ex-market drop $= -3.72\%$; **Company-specific move $= -0.90\%$** *(accuracy note: textbook prints `+0.90%` missing the minus sign in prose)*.
3. **LM 4 Knowledge Check — Volksbein AG 3-Year PV Decomposition (PDF pp. 105–106 / Curriculum pp. 95–96):**
   - *Inputs:* $E(D) = \text{EUR }2.50$/yr for $n = 3$, $E(P_{t+3}) = \text{EUR }65.00$, $r_e = 12\%$.
   - *Expected Outputs:* 1-yr no-div $P_t = \text{EUR }49.11$; 1-yr with div $P_t = \text{EUR }51.34$; 3-yr $P_t = \mathbf{\text{EUR }52.27}$ (`PV(dividends) = EUR 6.00` = **11.5%**, `PV(terminal price) = EUR 46.27` = **88.5%**).
4. **LM 2 Exhibit 2 — ADR Parity Check (PDF p. 40 / Curriculum p. 30):**
   - *Inputs:* Novo Nordisk `DKK 720` vs. ADR `USD 106.40` (1:1); AstraZeneca `GBP 107.72` vs. ADR `USD 69.21` (2 ADRs : 1 share).
   - *Expected Outputs:* Novo implied `DKK/USD = 6.79` *(note: exact `720/106.40 = 6.7669`; rounded to `6.79` in exhibit)*; AstraZeneca implied `USD/GBP = 1.2850`.

---

## Learning Module 5: Introduction to Equity Valuation

- **PDF Pages:** 115–154 (Curriculum pp. 105–144)
- **Status:** Net-new (`0` live). Introduces expected return from price–value convergence, Book Value of Equity (Eq. 3), Market Capitalization (Eq. 6), P/B ratio (Eq. 7), Enterprise Value (Eq. 8), EV multiples (Eq. 9), generalized DCF/FCFF/FCFE/RI expressions (Eq. 10–13, expanded in LM 6), and adjusted trailing P/E (Eq. 14).

### Visualizer 3: Book Value, Market Cap & Enterprise Value Bridge (with Peer Multiples)

- **Proposed `id`:** `eq-ev-book-market-bridge`
- **Proposed `slug`:** `ev-book-market-bridge`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(stacked capital-structure bridge from BVE → Market Cap → EV, alongside currency-neutral peer P/B, P/E, and EV/EBITDA comparison bars; no 2D/3D surface justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Expected Holding Period Return from Price–Value Convergence** *(LM 5, Knowledge Check, PDF p. 122 / Curriculum p. 112)*:
  $$E(r) = \frac{IV_t - P_t}{P_t}$$
- **Book Value of Equity — Equation (3)** *(LM 5, PDF p. 125 / Curriculum p. 115)*:
  $$\text{BVE}_t = \text{Book value (Assets)}_t - \text{Book value (Liabilities)}_t$$
- **Market Capitalization & Price-to-Book — Equations (6) & (7)** *(LM 5, PDF pp. 128, 131 / Curriculum pp. 118, 121)*:
  $$(\text{Market capitalization})_t = P_t \times (\text{Shares outstanding})_t, \qquad \left(\frac{P}{B}\right)_t = \left(\frac{P}{\text{BVE}/\text{Share}}\right)_t$$
- **Enterprise Value — Equation (8)** *(LM 5, PDF p. 133 / Curriculum p. 123)*:
  $$\text{Enterprise value (EV)} = \text{Market value of debt} + \text{Market value of equity} + \text{Market value of preferred shares} - \text{Cash and short-term investments}$$
- **Enterprise Value Multiple & Trailing P/E — Equations (9) & (14)** *(LM 5, PDF pp. 134, 143 / Curriculum pp. 124, 133)*:
  $$\text{EV multiple} = \frac{\text{Enterprise value}}{\text{Revenue or Operating profit measure}}, \qquad \text{Trailing P/E} = \frac{P_t}{\text{Adjusted EPS}_t}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Preset Company | — | discrete | discrete | discrete | `'acl'` | `'acl'` (Advani Cargo), `'brw'` (Bairnsworth), `'cec'` (Chidori Express), or `'custom'` |
| Share Price | $P_t$ | `1` | `1000` | `1` | `95` | $> 0$ |
| Shares Outstanding (M) | $N$ | `0.1` | `100` | `0.1` | `10` | $> 0$ |
| Book Value of Equity (M) | $\text{BVE}_t$ | `-500` | `5000` | `10` | `600` | May be negative (e.g., McDonald's buybacks, Exhibit 5!) |
| Market Value of Debt (M) | $\text{MV}_D$ | `0` | `3000` | `10` | `500` | $\ge 0$ |
| Preferred Shares MV (M) | $\text{MV}_P$ | `0` | `1000` | `10` | `0` | $\ge 0$ |
| Cash & ST Investments (M) | $\text{Cash}$ | `0` | `3000` | `10` | `100` | $\ge 0$; flags net-cash firms when $\text{Cash} > \text{MV}_D$ |
| Reported Net Income (M) | $\text{NI}$ | `-200` | `1000` | `5` | `100` | Allows excluding non-recurring one-time gains |
| One-Time Non-Recurring Gain (M) | $\text{OT}$ | `-200` | `500` | `2.5` | `0` | Adjusted NI $= \text{NI} - \text{OT}$ |
| EBITDA (M) | $\text{EBITDA}$ | `1` | `1500` | `5` | `150` | $> 0$ |

#### Key Visual Intuition
- **Book → Market → EV Bridge Waterfall:** Visually shows why **BVE** can diverge dramatically from **Market Cap** (including turning *negative* from buybacks, as in MCD Exhibit 5) and why **EV** adds net debt (`MV_D + MV_P - Cash`) so debt-heavy and cash-rich firms are comparable on an operating-asset basis.
- **Currency-Neutral Peer Normalization:** Plots **ACL (INR), BRW (AUD), and CEC (JPY)** side-by-side showing how stripping out Bairnsworth's 50% one-time gain flips its trailing P/E sharply upward to `14.55x` (most expensive!) while EV/EBITDA neutralizes capital-structure differences.

#### Worked Examples (Vitest Ground Truth)
1. **LM 5 Case Studies — ACL, BRW, CEC Enterprise Value & Adjusted Trailing P/E (PDF pp. 133–134, 143 / Curriculum pp. 123–124, 133):**
   - *ACL (INR):* $P = 95$, $N = 10\text{M}$, $\text{MVE} = 950\text{M}$, $\text{Debt} = 500\text{M}$, $\text{Cash} = 100\text{M}$, $\text{NI} = 100\text{M}$, $\text{EBITDA} = 150\text{M} \Rightarrow \mathbf{\text{EV} = \text{INR }1,350\text{M}}$, **EV/EBITDA $= 9.00\text{x}$**, **P/E $= 9.50\text{x}$**.
   - *BRW (AUD):* $P = 50$, $N = 0.4\text{M}$, $\text{MVE} = 20\text{M}$, $\text{Debt} = 12\text{M}$, $\text{Cash} = 3\text{M}$, Reported NI $= 2.75\text{M}$ (50% one-time gain $\Rightarrow$ Adjusted NI $= 1.375\text{M}$), $\text{EBITDA} = 4\text{M} \Rightarrow \mathbf{\text{EV} = \text{AUD }29\text{M}}$, **EV/EBITDA $= 7.25\text{x}$**, **Adjusted P/E $= 14.55\text{x}$**.
   - *CEC (JPY):* $P = 450$, $N = 2\text{M}$, $\text{MVE} = 900\text{M}$, $\text{Debt} = 1,100\text{M}$, $\text{Cash} = 200\text{M}$, $\text{NI} = 120\text{M}$, $\text{EBITDA} = 300\text{M} \Rightarrow \mathbf{\text{EV} = \text{JPY }1,800\text{M}}$, **EV/EBITDA $= 6.00\text{x}$**, **P/E $= 7.50\text{x}$**.
2. **LM 5 Knowledge Check — Price–Value Convergence Return (PDF p. 122 / Curriculum p. 112):**
   - *Inputs:* $IV = \text{EUR }26.59$, $P = \text{EUR }21.65$, no dividends.
   - *Expected Outputs:* Expected return $= \mathbf{22.82\%}$.

---

## Learning Module 6: Discounted Cash Flow (DCF) and Growth Models

- **PDF Pages:** 155–218 (Curriculum pp. 145–208)
- **Status:** **Partially `live` — SKIP constant-growth DDM, two-stage DCF, and implied constant growth (`eq-two-stage-dcf`, Eq. 2–3, 15–19).**
- **Net-New Visualizers Below:** **#4** covers FCFE / FCFF / EBITDA / Residual Income bridges & SGR triad (Eq. 4–14, 20–23); **#5** covers WACC↔$r_e$ EV-to-equity consistency, survival-probability distress weighting, and Preferred Stock valuation (Eq. 24–29).

### Visualizer 4: FCFE, FCFF, EBITDA & Residual Income Cash-Flow Bridge + SGR Triad

- **Proposed `id`:** `eq-fcff-fcfe-ri-sgr-bridge`
- **Proposed `slug`:** `fcff-fcfe-ri-sgr-bridge`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D waterfall bridges for CFO/FCFE/FCFF/EBITDA + grouped SGR bars; `heatmap-2d` justified for the **`(Reinvestment Rate, ROE/ROIC)` iso-SGR map**).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **FCFE from CFO & Target Debt Ratio — Equations (4)–(10)** *(LM 6, PDF pp. 166–167 / Curriculum pp. 156–157)*:
  $$\text{CFO} = \text{Net income} + \text{Depreciation} - \Delta\text{Working capital}$$
  $$\text{FCFE} = \text{CFO} - \text{Capital expenditures} + \Delta\text{Debt}$$
  $$\text{DR} = \frac{\text{Total debt}}{\text{Total debt} + \text{Total equity}}, \qquad \text{FCFE} = \text{Net income} - (1 - \text{DR})(\text{Net investment})$$
- **FCFF from CFO & EBITDA — Equations (11)–(13)** *(LM 6, PDF pp. 170–173 / Curriculum pp. 160–163)*:
  $$\text{FCFF} = \text{CFO} + \text{Interest expense} \times (1 - \text{Tax rate}) - \text{Capital expenditures}$$
  $$\text{FCFF} = \text{EBITDA}(1 - \text{Tax rate}) + \text{Depreciation}(\text{Tax rate}) - \Delta\text{Gross LT assets} - \Delta\text{Working capital}$$
  $$\text{FCFE} = \text{FCFF} - \text{Interest expense} \times (1 - \text{Tax rate}) + \Delta\text{Debt}$$
- **Residual Income per Share — Equation (14)** *(LM 6, PDF p. 176 / Curriculum p. 166)*:
  $$RI_t = \text{EPS}_t - (r_e \times \text{BVE}_{t-1})$$
  *(Textbook prose on p. 178 mistakenly writes "Equation 13" when citing this formula.)*
- **Sustainable Growth Rate (SGR) Triad — Equations (20)–(22)** *(LM 6, PDF pp. 193–196 / Curriculum pp. 183–186)*:
  $$\text{SGR}_t\text{ (Dividends)} = \left(1 - \frac{\text{Dividends}_t}{\text{Net income}_t}\right) \times \left(\frac{\text{Net income}_t}{\text{Book value of equity}_{t-1}}\right)$$
  $$\text{FCFE SGR}_t = \left(1 - \frac{\text{FCFE}_t}{\text{Net income}_t}\right) \times \left(\frac{\text{Net income}_t}{\text{Book value of equity}_{t-1}}\right)$$
  $$\text{FCFF SGR}_t = \left(1 - \frac{\text{FCFF}_t}{\text{NOPAT}_t}\right) \times \left(\frac{\text{NOPAT}_t}{\text{Book value of total capital}_{t-1}}\right)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| View Mode | — | discrete | discrete | discrete | `'cf-bridge'` | `'cf-bridge'` (NI→CFO→FCFE↔FCFF↔EBITDA), `'ri-spread'`, or `'sgr-triad'` |
| Net Income ($M) | $\text{NI}$ | `0.5` | `20` | `0.1` | `4.80` | Defaults match Excelitate / Swisserv |
| Depreciation ($M) | $\text{Dep}$ | `0` | `10` | `0.1` | `0.70` | $\ge 0$ |
| $\Delta$ Working Capital ($M) | $\Delta\text{WC}$ | `-5` | `10` | `0.1` | `4.00` | Positive = cash outflow (Inventory + AR − AP) |
| Capital Expenditures ($M) | $\text{CapEx}$ | `0` | `15` | `0.1` | `2.00` | $\ge 0$ |
| Pre-Tax Interest Expense ($M) | $\text{Int}$ | `0` | `5` | `0.05` | `0.84` | $\ge 0$ |
| Tax Rate | $t$ | `0.00` | `0.45` | `0.01` | `0.20` | $0 \le t < 1$ |
| New Debt Issuance ($M) | $\Delta\text{Debt}$ | `-5` | `10` | `0.1` | `0.60` | Can toggle to auto-compute from target DR |
| Book Value of Equity ($M) | $\text{BVE}_{t-1}$ | `2` | `50` | `0.5` | `14.0` | $> 0$ |
| Cost of Equity | $r_e$ | `0.03` | `0.20` | `0.0025` | `0.085` | $> 0$ |
| Dividends ($M) | $\text{Div}$ | `0` | `10` | `0.1` | `2.00` | Used in SGR Triad |

#### Key Visual Intuition
- **Cash-Flow Bridge Waterfall:** Shows in one synchronized chart why **EBITDA overstates free cash flow** by ignoring CapEx, ΔWC, and taxes, and how **after-tax interest + $\Delta\text{Debt}$** bridges FCFF cleanly into FCFE.
- **Residual Income Economic-Profit Bar:** Plots `ROE` vs. `r_e` hurdle alongside dollar `RI` per share, highlighting when positive accounting EPS still destroys shareholder value (`ROE < r_e`).
- **SGR Triad & Heatmap:** Compares **Dividend-SGR vs. FCFE-SGR vs. FCFF-SGR** on the same firm (Swisserv: `20.0%` vs. `12.0%` vs. `12.0%`) and renders the `(Reinvestment Rate, ROE/ROIC)` iso-growth heatmap.

#### Worked Examples (Vitest Ground Truth)
1. **LM 6 Knowledge Check — Excelitate FCFE, FCFF & RI (PDF pp. 166, 171, 178 / Curriculum pp. 156, 161, 168):**
   - *FCFE inputs:* $\text{NI} = 4.8\text{M}$, $\text{Dep} = 0.7\text{M}$, $\Delta\text{Inv} = +2\text{M}$, $\Delta\text{AR} = +1\text{M}$, $\Delta\text{AP} = -1\text{M}$ ($\Delta\text{WC} = +4\text{M}$), $\text{CapEx} = 2\text{M}$, $\Delta\text{Debt} = 0.6\text{M} \Rightarrow \text{CFO} = \mathbf{1.5\text{M}}$, $\text{FCFE} = \mathbf{\$100,000}$.
   - *FCFF inputs:* $\text{CFO} = 3.5\text{M}$, $\text{Int} = 0.84\text{M}$, $t = 20\%$, $\text{CapEx} = 1.5\text{M} \Rightarrow \text{Int}(1-t) = 0.672\text{M}$, $\text{FCFF} = \mathbf{\$2,672,000}$.
   - *Residual Income inputs:* $\text{NI} = 4.8\text{M}$, $\text{BVE} = 14\text{M}$, $1\text{M}$ shares, $r_e = 8.5\% \Rightarrow \mathbf{RI = \$3.61/\text{share}}$ (`4.80 - 0.085 × 14.00 = 3.610`).
2. **LM 6 Knowledge Check — Swisserv AG SGR Triad (PDF pp. 195–196 / Curriculum pp. 185–186):**
   - *Inputs:* $\text{Div} = 2.0\text{M}$, $\text{FCFE} = 3.12\text{M}$, $\text{FCFF} = 2.672\text{M}$, $\text{NI} = 4.8\text{M}$, $\text{NOPAT} = 5.472\text{M}$, $\text{BVE} = 14.0\text{M}$, $\text{Debt} = 9.333\text{M}$.
   - *Expected Outputs:* $\text{ROE} = 34.29\%$, **Dividend SGR $= 20.0\%$**, **FCFE SGR $= 12.0\%$**, **FCFF SGR $= 12.0\%$** (`(1 - 0.4883) × 0.2345 = 12.00%`; *accuracy note: PDF p. 196 misprints numerator label `FCFE/NOPAT` while computing `FCFF/NOPAT`*).

---

### Visualizer 5: WACC vs. Cost-of-Equity Consistency, Distress Weighting & Preferred Stock

- **Proposed `id`:** `eq-wacc-ev-preferred-valuation`
- **Proposed `slug`:** `wacc-ev-preferred-valuation`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D price–yield curve comparing finite-maturity vs. perpetual preferred shares + EV↔Equity reconciliation bars; `heatmap-2d` justified for `(r_p, n)` preferred duration/price sensitivity).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **WACC & Firm-to-Equity Intrinsic Value Bridge — Equations (24)–(27)** *(LM 6, PDF pp. 196–197 / Curriculum pp. 186–187)*:
  $$\text{WACC} = \frac{\text{MV}_{\text{Debt}}}{\text{MV}_{\text{Debt}} + \text{MV}_{\text{Equity}}} \cdot r_d(1-t) + \frac{\text{MV}_{\text{Equity}}}{\text{MV}_{\text{Debt}} + \text{MV}_{\text{Equity}}} \cdot r_e, \qquad \text{WACC} \le r_e$$
  $$IV_t\text{ (from FCFF)} = \left[\sum_{i=1}^{n} \frac{\text{FCFF}_{t+i}}{(1+\text{WACC})^i} + \frac{\text{EV}_{t+n}}{(1+\text{WACC})^n}\right] - \text{MV}_{\text{Debt}}$$
  *(Constant-growth parity solver: $\text{FV} = \text{MV}_{\text{Debt}} + IV_{\text{FCFE}} \implies g_{\text{FCFF}} = \frac{\text{FV}\cdot\text{WACC} - \text{FCFF}_0}{\text{FV} + \text{FCFF}_0}$.)*
- **Probability-Weighted Going-Concern vs. Distress Valuation** *(LM 6, MacArthur KC, PDF p. 207 / Curriculum p. 197)*:
  $$IV = p_{\text{survival}} \cdot IV_{\text{survival}} + (1 - p_{\text{survival}}) \cdot IV_{\text{liquidation}}$$
- **Non-Callable, Non-Convertible Preferred Stock (Finite & Perpetual) — Equations (28)–(29)** *(LM 6, PDF pp. 210–211 / Curriculum pp. 200–201)*:
  $$IV_t = \sum_{i=1}^{n} \frac{D}{(1 + r_p)^i} + \frac{FV}{(1 + r_p)^n} \qquad (\text{Finite maturity } n)$$
  $$IV_t = \frac{D}{r_p}, \qquad r_p = \frac{D}{P_t} \qquad (\text{Perpetual})$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| View Mode | — | discrete | discrete | discrete | `'preferred'` | `'preferred'`, `'fcff-fcfe-parity'`, or `'distress-weight'` |
| Preferred Face Value | $FV$ | `25` | `1000` | `25` | `1000` | $> 0$ |
| Annual Dividend Rate | $d_p$ | `0.01` | `0.15` | `0.0025` | `0.0675` | Fixed coupon $D = d_p \times FV$ |
| Required Return (Preferred) | $r_p$ | `0.01` | `0.18` | `0.0025` | `0.075` | $> 0$; $r_p < r_e$ convention |
| Maturity (Years) | $n$ | `1` | `50` | `1` | `5` | Compares finite $n$ vs. perpetual curve |
| Survival Probability | $p_{\text{surv}}$ | `0.05` | `1.00` | `0.05` | `0.667` | $0 \le p_{\text{surv}} \le 1$ |
| Cost of Equity / WACC | $r_e, \text{WACC}$ | `0.04` | `0.20` | `0.0025` | `0.12` / `0.1056` | Enforces $\text{WACC} \le r_e$ |
| Debt Market Value ($M) | $\text{MV}_D$ | `0` | `400` | `2` | `104` | $\ge 0$ |

#### Key Visual Intuition
- **Preferred Stock Mode:** Plots **price vs. required return $r_p$** for finite-maturity (`n = 5`) and **perpetual** preferred stock simultaneously, illustrating how perpetual preferred shares have dramatically steeper interest-rate sensitivity and how par value acts as a convergence anchor when $n$ shrinks.
- **FCFF↔FCFE Parity Mode:** Reconciles **Firm Value = Debt + Equity Value** (Belchamp: `CAD 512M = 104M + 408M`), solving the exact implied $g_{\text{FCFF}}$ required so FCFF/WACC equals FCFE/$r_e$.
- **Distress Weighting Mode:** Linear interpolation line between $IV_{\text{liquidation}}$ and $IV_{\text{survival}}$ across $p_{\text{survival}} \in [0,1]$, illustrating why bankruptcy probability often replaces arbitrary negative $g$.

#### Worked Examples (Vitest Ground Truth)
1. **LM 6 Knowledge Check — Monte Cabrio & Monte Corsa Preferred Shares (PDF p. 211 / Curriculum p. 201):**
   - *Monte Cabrio (Finite):* $FV = \text{EUR }1,000$, $d_p = 6.75\%$ ($D = 67.50$), $n = 5$, $r_p = 7.5\% \Rightarrow \mathbf{IV_t = \text{EUR }969.66}$.
   - *Monte Corsa (Perpetual):* $FV = \text{EUR }1,000$, $d_p = 8\%$ ($D = 80$), $P_t = \text{EUR }1,020 \Rightarrow \mathbf{r_p = 7.84\%}$ *(accuracy note: solution prose mentions `1,010` once but computes with `1,020`)*.
2. **LM 6 Knowledge Check — Belchamp FCFE↔FCFF Consistency (PDF p. 198 / Curriculum p. 188):**
   - *Inputs:* $\text{FCFE}_0 = 40\text{M}$, $g_{\text{FCFE}} = 2\%$, $r_e = 12\%$, $\text{MV}_{\text{Debt}} = 104\text{M}$, $\text{WACC} = 10.56\%$.
   - *Expected Outputs:* $IV_{\text{FCFE}} = \mathbf{\text{CAD }408\text{M}}$; Firm Value $= \mathbf{\text{CAD }512\text{M}}$.
3. **LM 6 Knowledge Check — MacArthur Distress Probability (PDF p. 207 / Curriculum p. 197):**
   - *Inputs:* $\text{FCFE}_0 = \text{AUD }250\text{M}$, $g = 1\%$, $r_e = 10\%$, $p_{\text{distress}} = 1/3$ ($IV_{\text{distress}} = 0$).
   - *Expected Outputs:* $IV_{\text{survival}} = \text{AUD }2.81\text{B}$; Probability-weighted $IV = \mathbf{\text{AUD }1.87\text{B}}$.

---

## Learning Module 7: Relative Value Equity Valuation Approaches

- **PDF Pages:** 219–280 (Curriculum pp. 209–270)
- **Status:** Net-new (`0` live). One of the most equation-dense modules in Volume 5 (Equations 1–31): method of comparables, method of forecasted fundamentals for P/B, P/E, P/S, Dividend Yield, PEG, cross-sectional OLS regression multiples, EV/EBITDA, EV/Invested Capital, EV/FCFF, and CAPM benchmark context.

### Visualizer 6: Justified Price Multiples (P/E, P/B, P/S, Div Yield, PEG) & Regression Mispricing Lab

- **Proposed `id`:** `eq-justified-price-multiples`
- **Proposed `slug`:** `justified-price-multiples`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `complex` *(includes live 2-variable OLS cross-sectional regression solver for peer P/B mispricing residuals + Exhibit 9 heatmap)*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(`heatmap-2d` directly replicates **Exhibit 9: Justified Trailing P/E Multiples across $(r_e, g)$** and extends to P/B and P/S).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Justified P/B — Equations (2), (3), (4), (5)** *(LM 7, PDF pp. 229–230 / Curriculum pp. 219–220)*:
  $$\frac{P_t}{\text{BVE}_t} = \frac{\text{ROE} \times \text{Dividend payout ratio}}{r_e - g} = \frac{\text{ROE} - g}{r_e - g}, \qquad g = (1 - \text{Payout ratio}) \times \text{ROE}$$
- **PEG Ratio & Linear Regression Multiple — Equations (6) & (8)** *(LM 7, PDF pp. 231–233 / Curriculum pp. 221–223)*:
  $$\text{PEG} = \frac{P/E}{g_{\%}}, \qquad \widehat{(P/B)}_i = b_0 + b_1 \cdot \text{ROE}_i + b_2 \cdot g_i$$
- **Justified Trailing & Leading P/E — Equation (16)** *(LM 7, PDF p. 242 / Curriculum p. 232)*:
  $$\frac{P_t}{\text{EPS}_t} = \frac{(\text{Payout ratio}) \times (1 + g)}{r_e - g}, \qquad \frac{P_t}{\text{EPS}_{t+1}} = \frac{\text{Payout ratio}}{r_e - g}$$
- **Justified Price-to-Sales (P/S) — Equation (17)** *(LM 7, PDF p. 246 / Curriculum p. 236)*:
  $$\frac{P_t}{\text{Sales}_t} = \frac{(\text{Net profit margin}) \times (\text{Payout ratio}) \times (1 + g)}{r_e - g}$$
- **Justified Trailing Dividend Yield — Equations (27) & (28)** *(LM 7, PDF p. 255 / Curriculum p. 245)*:
  $$\frac{\text{Div}_t}{P_t} = \frac{\text{Div}_t}{\text{EPS}_t} \times \frac{\text{EPS}_t}{P_t} = \frac{r_e - g}{1 + g}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Active Multiple Mode | — | discrete | discrete | discrete | `'pe'` | `'pe'`, `'pb'`, `'ps'`, `'div-yield'`, or `'ols-regression'` |
| Cost of Equity | $r_e$ | `0.05` | `0.18` | `0.0025` | `0.08` | $> g + 0.0025$ |
| Constant Growth Rate | $g$ | `0.00` | `0.12` | `0.0025` | `0.03` | Dynamic max: $r_e - 0.0025$; optional lock to SGR $= (1-b_{\text{pay}})\text{ROE}$ |
| Dividend Payout Ratio | $p_{\text{pay}}$ | `0.05` | `1.00` | `0.05` | `0.80` | $0 < p_{\text{pay}} \le 1$ |
| Return on Equity | $\text{ROE}$ | `0.04` | `0.30` | `0.005` | `0.15` | Drives P/B and optional SGR linkage |
| Net Profit Margin | $\text{NPM}$ | `0.02` | `0.40` | `0.01` | `0.15` | Drives P/S ($= P/E \times \text{NPM}$) |
| Observed Peer Multiple | $M_{\text{obs}}$ | `0.5` | `40` | `0.1` | `15.0` | Flags undervalued / overvalued gap |

#### Key Visual Intuition
- **Curves & Payout-Growth Trade-Off:** Plots justified multiple vs. $g$ across three payout regimes (low / base / high), showing the **hyperbolic denominator cliff as $g \to r_e$**. When `Link g to SGR` is toggled ON, increasing payout *reduces* $g$, demonstrating the subtle non-monotonic effect on P/E and Dividend Yield!
- **Heatmap View (Exhibit 9 Replica):** Interactive $(r_e, g)$ matrix with hatched divergence zone ($g \ge r_e$), marking the active firm cell.
- **OLS Regression Mispricing Mode:** Plots all **10 comparable firms** (`Actual P/B` vs. `Predicted P/B = -2.58 + 29.02·ROE + 46.53·g`), with residual stems highlighting undervalued firms below the 45° fair-value line (e.g., Firm 3: actual `4.56` vs. predicted `4.97`).

#### Worked Examples (Vitest Ground Truth)
1. **LM 7 Knowledge Check — Justified P/E, P/S & Dividend Yield (PDF pp. 242, 246, 255 / Curriculum pp. 232, 236, 245):**
   - *Inputs:* Payout $= 80\%$, $g = 3\%$, $r_e = 8\%$, $\text{NPM} = 15\%$.
   - *Expected Outputs:* **Trailing P/E $= 16.48\text{x}$** (`0.80 × 1.03 / 0.05`); **Leading P/E $= 16.00\text{x}$**; **P/S $= 2.472\text{x}$** (`0.15 × 0.80 × 1.03 / 0.05`); **Trailing Dividend Yield $= 4.85\%$** (`0.05 / 1.03`).
   - *SGR-linked payout drop:* $\text{ROE} = 15\%$, payout drops `80% → 70%` $\Rightarrow g = 4.5\%$, **Dividend Yield $= 3.35\%$**.
2. **LM 7 Knowledge Check — Ardfield / Bantry / Cloyne Justified P/B (PDF p. 230 / Curriculum p. 220):**
   - *Bantry:* $\text{ROE} = 10\%$, $g = 3\%$, $r_e = 8\%$, actual P/B $= 1.32 \Rightarrow$ **Justified P/B $= 1.40\text{x}$** (undervalued).
   - *Ardfield:* $\text{ROE} = 13\%$, $g = 2\%$, $r_e = 8.2\%$, actual P/B $= 2.42 \Rightarrow$ **Justified P/B $= 1.77\text{x}$** (overvalued).
   - *Cloyne:* $\text{ROE} = 18\%$, $g = 5\%$, $r_e = 8.3\%$, actual P/B $= 4.56 \Rightarrow$ **Justified P/B $= 3.94\text{x}$** (overvalued).
3. **LM 7 Knowledge Check — 10-Firm OLS Regression P/B (PDF p. 232 / Curriculum p. 222):**
   - *Inputs:* 10-firm table (Firm 3: $\text{P/B} = 4.56, \text{ROE} = 18\%, g = 5\%$).
   - *Expected Outputs:* $\hat{b}_0 = -2.58$, $\hat{b}_{\text{ROE}} = 29.02$, $\hat{b}_g = 46.53$; **Firm 3 predicted P/B $= 4.97\text{x}$** (residual $-0.41\text{x}$, undervalued vs. GGM `3.94x`).

---

### Visualizer 7: Justified EV/EBITDA, EV/Invested Capital & Capital-Structure Distortion Studio

- **Proposed `id`:** `eq-ev-multiples-fundamentals`
- **Proposed `slug`:** `ev-multiples-fundamentals`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d`, `surface-3d` *(EV/EBITDA waterfall decomposition + `(WACC, g)` heatmap & lazy-loaded 3D surface showing the denominator cliff across capital intensity).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Fundamental EV/EBITDA Decomposition — Equation (21)** *(LM 7, PDF p. 248 / Curriculum p. 238)*:
  $$\frac{\text{EV}}{\text{EBITDA}} = \frac{1 - t}{\text{WACC} - g} + \frac{\text{Depreciation}(t)/\text{EBITDA}}{\text{WACC} - g} - \frac{\text{CapEx}/\text{EBITDA}}{\text{WACC} - g} - \frac{\Delta\text{Working capital}/\text{EBITDA}}{\text{WACC} - g}$$
- **Fundamental EV / Book Value of Capital — Equation (26)** *(LM 7, PDF p. 252 / Curriculum p. 242)*:
  $$\frac{\text{Enterprise value}}{\text{Book value of capital}} = \frac{\text{Return on capital} \times (1 - \text{Reinvestment rate})}{\text{WACC} - g}$$
- **Fundamental EV/FCFF — Equation (18) rearranged** *(LM 7, PDF pp. 248, 256 / Curriculum pp. 238, 246)*:
  $$\frac{\text{EV}_t}{\text{FCFF}_{t+1}} = \frac{1}{\text{WACC} - g}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'ev-ebitda'` | `'ev-ebitda'`, `'ev-capital'`, or `'ryanair-easyjet'` |
| Base EBITDA ($M) | $\text{EBITDA}$ | `50` | `1000` | `10` | `300` | $> 0$ |
| Depreciation ($M) | $\text{Dep}$ | `0` | `500` | `5` | `150` | $\ge 0$ |
| Capital Expenditures ($M) | $\text{CapEx}$ | `0` | `600` | `5` | `190` | $\ge 0$ |
| $\Delta$ Working Capital ($M) | $\Delta\text{WC}$ | `-100` | `200` | `5` | `0` | Positive = cash drain |
| Effective Tax Rate | $t$ | `0.00` | `0.45` | `0.01` | `0.30` | $0 \le t < 1$ |
| WACC | $\text{WACC}$ | `0.04` | `0.16` | `0.002` | `0.071` | $> g + 0.0025$ |
| Long-Run FCFF Growth | $g$ | `0.00` | `0.10` | `0.002` | `0.020` | Dynamic max: $\text{WACC} - 0.0025$ |
| Return on Capital (ROC mode) | $\text{ROC}$ | `0.04` | `0.30` | `0.005` | `0.12` | Used in Eq. 26 mode |
| Reinvestment Rate (ROC mode) | $\text{RR}$ | `0.00` | `0.85` | `0.01` | `0.30` | $0 \le \text{RR} < 1$ |
| Observed EV/EBITDA | $M_{\text{obs}}$ | `1` | `20` | `0.1` | `3.52` | Reference line on waterfall |

#### Key Visual Intuition
- **4-Component EV/EBITDA Waterfall (Drayton):** Breaks the justified multiple into **+ After-tax EBITDA (`+13.73x`)**, **+ Depreciation tax shield (`+2.94x`)**, **− CapEx drag (`−12.42x`)**, and **− ΔWC drag (`0.00x`) = `4.25x`**, making it instantly obvious why a seemingly small jump in CapEx (`190 → 230M`) crushes EV/EBITDA down to `2.90x` *even when* tax rate falls and growth rises!
- **EV/Book Capital Mode:** Visualizes value creation when `ROC > WACC` vs. value destruction (`EV/Capital < 1`) when `ROC < WACC`.
- **Heatmap / 3D Surface:** Maps `(WACC, g) → EV/EBITDA`, highlighting how capital-intensive firms flatten out and even turn negative when `CapEx + ΔWC > EBITDA(1-t) + Dep·t`.

#### Worked Examples (Vitest Ground Truth)
1. **LM 7 Knowledge Check — Drayton Company EV/EBITDA (PDF pp. 248–249 / Curriculum pp. 238–239):**
   - *Base Case:* $\text{EBITDA} = 300$, $\text{Dep} = 150$, $\text{CapEx} = 190$, $\Delta\text{WC} = 0$, $t = 30\%$, $\text{WACC} = 7.1\%$, $g = 2.0\%$, observed $= 3.52\text{x} \Rightarrow$ **Justified EV/EBITDA $= 4.25\text{x}$** *(exact `4.2484`: `+13.73 + 2.94 − 12.42`)*.
   - *Updated Case:* $t = 25\%$, $g = 2.5\%$, $\text{CapEx} = 230$, $\text{Dep} = 180 \Rightarrow$ **Justified EV/EBITDA $= 2.90\text{x}$** *(exact `2.8986`; CapEx increase drives the drop)*.
2. **LM 7 Exhibit 13 — EasyJet vs. Ryanair EV Bridge (PDF p. 252 / Curriculum p. 242):**
   - *EasyJet (GBP M):* $\text{Mkt Cap } 3,532.3 + \text{Debt } 3,186.0 - \text{Cash } 3,363.0 = \mathbf{\text{EV } 3,355.3}$ (EV/EBITDA `2.93x`).
   - *Ryanair (EUR M):* $\text{Mkt Cap } 20,526.5 + \text{Debt } 2,746.8 - \text{Cash } 4,133.2 = \mathbf{\text{EV } 19,140.1}$ (EV/EBITDA `6.18x`).

---

## Learning Module 8: Financial Statement Forecasting in Equity Valuation

- **PDF Pages:** 281–346 (Curriculum pp. 271–336)
- **Status:** Net-new (`0` live). Covers disaggregated NOPAT/FCFF modeling (Eq. 1–8), **Start-up / Venture Capital valuation & Pre-Money / Post-Money ownership (Eq. 10–14)**, **Distress-adjusted valuation**, and the **Folium AG 4-scenario FCFF + SGR terminal value case study (Eq. 16–18)**. *(Basic 3-statement auto-balancing FCFF modeling already exists in V4 `fsa-proforma-model-fcff`, so Visualizer #8 focuses on V5's unique VC/distress, scenario-tornado, and LM 11 implied-$g_l$ reverse-engineering tools.)*

## Learning Module 9: Industry and Competitive Analysis

- **PDF Pages:** 347–392 (Curriculum pp. 337–382)
- **Status:** **No standalone visualizer (cross-volume coverage).** Predominantly qualitative framework covering GICS/BICS/NAICS classification, Porter's Five Forces, PESTLE, and the Innovation Matrix. Its single quantitative calculation — **Herfindahl–Hirschman Index (HHI)** (Eq. 2, Global Brewers Exhibit 11: bottom-up `759.92` vs. top-down USD 750B industry size) — is **already covered by `ec-market-concentration-hhi`** (V2 LM 1).

## Learning Module 10: Company Analysis: Past, Present, and Future

- **PDF Pages:** 393–434 (Curriculum pp. 383–424)
- **Status:** **No standalone visualizer (cross-volume coverage).** Case-driven qualitative module covering addressable markets (TAM/SAM/SOM), cost leadership vs. differentiation vs. focus, pricing power, and capital structure over the life cycle. Its quantitative equations — Operating Profit & Leverage (`[Q(P-VC)] - FC`, Eq. 1), FCFE balance-sheet bridge (Eq. 2), CCC (Eq. 3), and Degree of Financial Leverage (`%ΔNI / %ΔEBIT`, Eq. 5) — are **already covered cross-volume by `cf-wacc-operating-financial-leverage`, `cf-cash-conversion-trade-credit`, `fsa-cash-flow-bridge-fcf`, and `fsa-ratio-profile-ccc-solvency`**.

## Learning Module 11: Equity Analyst Research Reports

- **PDF Pages:** 435–476 (Curriculum pp. 425–466)
- **Status:** Net-new (`0` live). Predominantly qualitative comparison of sell-side vs. buy-side reports and activist short sellers, **plus one high-value quantitative reconciliation framework (Equations 1–2):** reverse-engineering the **implied long-run FCFE growth rate $g_l$** from current market cap and explicit forecast horizon $n$ (Merlion Microtech Analyst A vs. Analyst B), grouped cleanly with LM 8 inside **Visualizer #8**.

### Visualizer 8: Start-Up VC Valuation, Folium Scenarios & Implied Long-Run Growth ($g_l$) Studio

- **Proposed `id`:** `eq-startup-vc-scenario-dcf`
- **Proposed `slug`:** `startup-vc-scenario-dcf`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `complex` *(combines multi-stage VC ownership math, probability-weighted distress, Folium 4-scenario SGR DCF valuation, and horizon-dependent inverse-$g_l$ solver)*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(`heatmap-2d` justified for `(Target ROI, Exit P/S)` pre-money valuation grid in VC mode and `(n, r_e)` implied-$g_l$ map in Research Reconciliation mode).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Start-Up / Venture Capital Valuation & ROI↔IRR — Equations (10)–(12)** *(LM 8, PDF pp. 317–318 / Curriculum pp. 307–308)*:
  $$IV_t = \frac{\text{Expected firm revenue} \times (\text{Price}/\text{Sales})}{(1 + \text{Required rate of return})^n}, \qquad \text{ROI} = (1 + \text{IRR})^n, \qquad IV_t = \frac{\text{Expected firm revenue} \times (\text{Price}/\text{Sales})}{\text{ROI}}$$
- **Pre-Money, Post-Money & Fractional Ownership — Equations (13)–(14)** *(LM 8, PDF p. 318 / Curriculum p. 308)*:
  $$\text{Pre-money valuation} = \text{Post-money valuation} - \text{New equity}, \qquad \text{Fractional ownership} = \frac{\text{New equity}}{\text{Post-money valuation}}$$
- **Declining-Firm Distress-Weighted Value** *(LM 8, PremVol KC, PDF pp. 321–322 / Curriculum pp. 311–312)*:
  $$IV_t = (1 - p_{\text{distress}}) \cdot IV_{\text{going concern}} + p_{\text{distress}} \cdot \frac{\text{Distress liquidation value}}{\text{ROI}}$$
- **Folium AG FCFF SGR Terminal Value — Equations (17)–(18)** *(LM 8, PDF pp. 330–331 / Curriculum pp. 320–321)*:
  $$\text{FCFF SGR}_{t+n} = \left(1 - \frac{\text{FCFF}_{t+n}}{\text{NOPAT}_{t+n}}\right) \times \left(\frac{\text{NOPAT}_{t+n}}{\text{Book value of total capital}_{t+n-1}}\right)$$
  $$IV_t = \left[\sum_{i=1}^{n} \frac{\text{FCFF}_{t+i}}{(1+\text{WACC})^i} + \frac{\text{FCFF}_{t+n}(1 + \text{FCFF SGR}_{t+n})}{(\text{WACC} - \text{FCFF SGR}_{t+n})(1+\text{WACC})^n}\right] - \text{MV}_{\text{Debt}}$$
  *(Accuracy note: PDF p. 330 duplicates `(1 - FCFF/NOPAT)` in printed Eq. 17, then computes it once in the solution.)*
- **Implied Long-Run FCFE Growth Rate (LM 11 Integration) — Equations (1)–(2)** *(LM 11, PDF p. 461 / Curriculum p. 451)*:
  $$P_t = IV_t = \sum_{i=1}^{n} \frac{\text{FCFE}_{t+i}}{(1+r_e)^i} + \frac{\frac{\text{FCFE}_{t+n+1}}{r_e - g_l}}{(1+r_e)^n}$$
  $$g_l = r_e - \frac{\text{FCFE}_{t+n+1}}{(1+r_e)^n \left[P_t - \sum_{i=1}^{n} \frac{\text{FCFE}_{t+i}}{(1+r_e)^i}\right]}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Studio Mode | — | discrete | discrete | discrete | `'vc-startup'` | `'vc-startup'`, `'folium-scenarios'`, or `'implied-gl'` |
| Expected Exit Revenue (M) | $S_n$ | `100` | `20000` | `100` | `8000` | $> 0$ (VC mode: RajahCart INR 8B) |
| Exit P/S Multiple | $P/S$ | `0.5` | `15.0` | `0.25` | `3.0` | $> 0$ |
| Target ROI Multiple | $\text{ROI}$ | `1.5` | `30.0` | `0.5` | `15.0` | $> 1$; computes $\text{IRR} = \text{ROI}^{1/n} - 1$ |
| Horizon (Years) | $n$ | `2` | `10` | `1` | `6` | Integer years |
| New Equity Check (M) | $I_{\text{new}}$ | `50` | `5000` | `25` | `500` | Dynamic max $< \text{Post-money valuation}$ |
| Distress Probability | $p_{\text{distress}}$ | `0.00` | `0.80` | `0.05` | `0.00` | $0 \le p_{\text{distress}} < 1$ |
| Market Cap (LM 11 Mode, M) | $P_t$ | `5000` | `60000` | `500` | `30000` | Merlion Microtech SGD 30,000M |
| Cost of Equity (LM 11 Mode) | $r_e$ | `0.06` | `0.20` | `0.0025` | `0.12` | $> 0$ |
| Forecast Horizon (LM 11) | $n$ | `3` | `5` | `2` | `3` | Compares Analyst A ($n=3$) vs. Analyst B ($n=5$) |

#### Key Visual Intuition
- **VC Start-Up Mode:** Stacked bar showing **Pre-Money vs. New Equity = Post-Money Valuation**, ownership pie wedge (`31.25%`), and ROI↔IRR curve proving why 15× over 6 years requires a `57.04%` annualized IRR.
- **Folium Scenarios Mode:** Displays the **4-scenario equity-value bar range** (`Downside -1.84M`, `Stable 87.41M`, `Base 246.61M`, `Optimistic 346.56M`) vs. `EUR 200M` market cap, highlighting how EBIT margin drives nearly the entire spread.
- **Implied-$g_l$ Mode (LM 11):** Contrasts **Analyst A ($n=3$) vs. Analyst B ($n=5$)** on Merlion Microtech, showing visually why extending explicit high-growth forecasts lowers the terminal value burden and compresses the implied long-run $g_l$ (`6.90%` → `5.24%`).

#### Worked Examples (Vitest Ground Truth)
1. **LM 8 Knowledge Check — RajahCart Start-Up VC Valuation (PDF pp. 317–318 / Curriculum pp. 307–308):**
   - *Inputs:* Exit revenue `INR 8,000M`, Exit $P/S = 3\text{x}$, $\text{ROI} = 15\text{x}$, $n = 6\text{ yrs}$, New equity `INR 500M`.
   - *Expected Outputs:* Exit value `INR 24,000M`; Post-money `INR 1,600M`; **IRR $= 57.04\%$**; **Fractional ownership $= 31.25\%$**; **Pre-money `INR 1,100M`**.
2. **LM 8 Knowledge Check — PremVol Distress Adjustment (PDF pp. 321–322 / Curriculum pp. 311–312):**
   - *Inputs:* Going-concern `EUR 89,060,331`, $p_{\text{distress}} = 20\%$, liquidation in 5 yrs `EUR 50,000,000`, $\text{ROI} = 5\text{x}$.
   - *Expected Outputs:* PV(distress) `EUR 10,000,000`; **Weighted $IV = \text{EUR }73,248,265$**.
3. **LM 8 Folium AG Base & 4 Scenarios (PDF pp. 330–333 / Curriculum pp. 320–323):**
   - *Inputs:* Year $t+5$ FCFF `16.92M`, NOPAT `22.84M`, Year $t+4$ Capital `184.93M`, WACC `7.33%`, Debt `90M`.
   - *Expected Outputs:* Reinvestment rate `25.92%`, ROC `12.35%`, **FCFF SGR $= 3.20\%$**; Terminal value `422.76M`; **Firm value `336.44M`**, **Equity value `246.44M`** *(Exhibit 31 rounded table: Optimistic `346.56`, Base `246.61`, Stable `87.41`, Downside `-1.84`)*.
4. **LM 11 Knowledge Check — Merlion Microtech Implied $g_l$ (PDF pp. 462–463 / Curriculum pp. 452–453):**
   - *Inputs:* Market cap `SGD 30,000M`, $r_e = 12\%$; FCFE `[500, 750, 1500, 2000, 2500, 3000]`.
   - *Expected Outputs:*
     - *Analyst A ($n=3$):* Sum of PVs $= 2,111.9944\text{M}$; $(1.12)^3 = 1.4049$; 2nd term $= 0.0510 \Rightarrow \mathbf{g_l = 6.90\%}$.
     - *Analyst B ($n=5$):* Sum of PVs $= 4,801.5976\text{M}$; $(1.12)^5 = 1.7623$; 2nd term $= 0.0676 \Rightarrow \mathbf{g_l = 5.24\%}$ (lower than Analyst A).

---

## Learning Module 12: The Capital Asset Pricing Model, Market Model, and Other Factor-Based Equity Models

- **PDF Pages:** 477–516 (Curriculum pp. 467–506)
- **Status:** Net-new (`0` live) — complements `qm-diversification-capm-sml` (V1 LM 8) with **institutional beta adjustment, pure-play Hamada unlevering/relevering, country risk premiums, implied ERP, and APT / four-factor models** (Equations 1–13).

### Visualizer 9: Beta Estimation, Blume Adjustment, Hamada Unlevering & Country Risk CAPM

- **Proposed `id`:** `eq-beta-blume-hamada-crp`
- **Proposed `slug`:** `beta-blume-hamada-crp`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D beta transformation charts + `heatmap-2d` justified for **Hamada relevered $\beta_L$ across `(D/MVE, tax rate)`**).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **CAPM & Covariance Beta Decomposition — Equations (1)–(2)** *(LM 12, PDF pp. 481–482 / Curriculum pp. 471–472)*:
  $$E[r_i] = r_f + \beta_i\bigl(E[r_m] - r_f\bigr), \qquad \beta_i = \frac{\sigma_{i,m}}{\sigma_m^2} = \rho_{i,m} \times \frac{\sigma_i}{\sigma_m}$$
- **Adjusted (Blume) Beta — Equation (3)** *(LM 12, PDF p. 485 / Curriculum p. 475)*:
  $$\text{Adjusted BETA} = w_1 \times \text{Raw BETA} + w_2 \times 1.0, \qquad w_2 = (1 - w_1)$$
- **Market Model Excess-Return Regression — Equation (4)** *(LM 12, PDF p. 486 / Curriculum p. 476)*:
  $$r_{i,t} - r_{f,t} = \alpha_i + \beta_i(r_{m,t} - r_{f,t}) + \epsilon_t$$
- **Pure-Play Unlevering & Relevering Beta — Equations (6)–(8)** *(LM 12, PDF pp. 490–493 / Curriculum pp. 480–483)*:
  $$\beta_u = \frac{\beta_{L,\text{Comps}}}{1 + (1 - t) \times \frac{D}{\text{MVE}}}, \qquad \beta_{L,\text{firm}} = \beta_u \times \left[1 + (1 - t) \times \frac{D_{\text{firm}}}{\text{MVE}_{\text{firm}}}\right]$$
  $$\beta_{L,\text{Comps}} \ge \beta_u \le \beta_{L,\text{firm}}$$
- **Developing-Market CAPM with Country Risk Premium (CRP) — Equation (9)** *(LM 12, PDF p. 494 / Curriculum p. 484)*:
  $$E[r_i] = r_f + \beta_i\bigl(\text{MRP}_{\text{developed}} + \text{CRP}\bigr)$$
  $$\text{CRP} = \text{Sovereign Bond Yield Spread} \times \frac{\text{Annualized Equity Market Standard Deviation}}{\text{Annualized Bond Market Standard Deviation}}$$
- **Implied Equity Market Risk Premium (MRP) — Equations (10)–(11)** *(LM 12, PDF pp. 496–497 / Curriculum pp. 486–487)*:
  $$E[r_m] = \frac{\text{Div}_{1,m}}{P_{0,m}} + g_{l,m}, \qquad \text{Implied MRP} = E[r_m] - r_f$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Mode | — | discrete | discrete | discrete | `'hamada'` | `'hamada'`, `'blume-decomp'`, `'country-risk'`, or `'implied-mrp'` |
| Raw Beta Weight (Blume) | $w_1$ | `0.00` | `1.00` | `0.01` | `0.67` | Bloomberg standard: $w_1 = 0.67, w_2 = 0.33$ |
| Raw Beta | $\beta_{\text{raw}}$ | `0.20` | `2.50` | `0.01` | `1.241` | Amazon Bloomberg default |
| Comp Avg Levered Beta | $\beta_{L,\text{Comps}}$ | `0.40` | `2.50` | `0.01` | `1.43` | Biopharma peer default |
| Comp Avg D/MVE | $(D/\text{MVE})_c$ | `0.00` | `2.00` | `0.05` | `0.50` | $\ge 0$ |
| Comp Avg Tax Rate | $t_c$ | `0.00` | `0.45` | `0.01` | `0.20` | $0 \le t < 1$ |
| Target Firm D/MVE | $(D/\text{MVE})_f$ | `0.00` | `2.50` | `0.05` | `0.60` | Santevie SE: `3/5 = 0.60` |
| Target Firm Tax Rate | $t_f$ | `0.00` | `0.45` | `0.01` | `0.25` | $0 \le t < 1$ |
| Sovereign Yield Spread | $\text{Spread}$ | `0.00` | `0.10` | `0.0025` | `0.0275` | Ahmet Trading: `275 bps` |
| Equity/Bond Vol Ratio | $\sigma_{\text{eq}}/\sigma_{\text{bond}}$ | `0.5` | `4.0` | `0.1` | `2.0` | $> 0$ |
| Developed MRP / $r_f$ | $\text{MRP}_d, r_f$ | `0.01` | `0.12` | `0.0025` | `0.05` / `0.045` | $> 0$ |

#### Key Visual Intuition
- **Hamada Bridge Mode:** Visually illustrates the **unlever → relever U-shape** (`β_L,Comps = 1.43` → strip financial risk → `β_u = 1.02` → re-apply Santevie's higher leverage & tax shield → `β_L,firm = 1.48`), alongside the Airline portfolio standard-error shrinkage comparison (Exhibit 7: individual SE `0.124–0.156` → portfolio SE `0.118`).
- **Blume Adjustment Mode:** Line showing mean-reversion pull toward `1.0` for high-beta and low-beta stocks as $w_1$ moves from `1.0` to `0.0`.
- **Country Risk & Implied MRP Mode:** Stacked cost-of-equity bar (`r_f + β·MRP_dev + β·CRP`) and S&P 500 dividend-yield + growth − $r_f$ bridge.

#### Worked Examples (Vitest Ground Truth)
1. **LM 12 Exhibit 3 & KC — Amazon.com Bloomberg Adjusted Beta (PDF p. 485 / Curriculum p. 475):**
   - *Inputs:* $\beta_{\text{raw}} = 1.241$, $w_1 = 0.67, w_2 = 0.33$.
   - *Expected Outputs:* $\mathbf{\beta_{\text{adj}} = 1.161}$ (`0.67 × 1.241 + 0.33 × 1.0 = 1.1615`).
2. **LM 12 Case Studies — Biopharma Unlevered Beta & Santevie SE (PDF pp. 490–493 / Curriculum pp. 480–483):**
   - *Comps (5 firms):* Avg $\beta_L = 1.43$, avg $D/\text{MVE} = 50\%$, avg $t = 20\% \Rightarrow \mathbf{\beta_u = 1.02}$ (`1.43 / [1 + 0.8 × 0.5] = 1.0214`).
   - *Santevie SE:* $\text{MVE} = \text{EUR }5\text{B}$, $\text{Debt} = \text{EUR }3\text{B}$ ($D/\text{MVE} = 0.60$), $t = 25\% \Rightarrow \mathbf{\beta_{L,\text{firm}} = 1.48}$ (`1.02 × [1 + 0.75 × 0.6] = 1.479`).
3. **LM 12 KC — Ahmet Trading Country Risk Premium CAPM (PDF p. 495 / Curriculum p. 485):**
   - *Inputs:* $\beta_i = 1.15$, $r_f = 4.50\%$, $\text{MRP}_{\text{developed}} = 5.00\%$, sovereign spread $= 2.75\%$, $\sigma_{\text{eq}}/\sigma_{\text{bond}} = 2.0$.
   - *Expected Outputs:* $\text{CRP} = 5.50\%$; Total MRP $= 10.50\%$; **Expected return $= 16.58\%$** (`16.575%`).
4. **LM 12 KC — S&P 500 Implied MRP (PDF p. 497 / Curriculum p. 487):**
   - *Inputs:* $\text{Div}_{0,m} = 71.50$, $P_{0,m} = 5,881.63$, $g_{l,m} = 6.33\%$, $r_f = 4.58\%$.
   - *Expected Outputs:* $E[r_m] = 7.62\%$; **Implied MRP $= 3.04\%$**.

---

### Visualizer 10: APT & Four-Factor Cost-of-Equity Attribution Model

- **Proposed `id`:** `eq-apt-four-factor-model`
- **Proposed `slug`:** `apt-four-factor-model`
- **Proposed `topicSlug`:** `v5-equities`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(factor-beta diverging bar profile + cost-of-equity attribution waterfall vs. single-factor CAPM; no 2D/3D surface justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **General Arbitrage Pricing Theory (APT) — Equation (12)** *(LM 12, PDF p. 501 / Curriculum p. 491)*:
  $$E[r_i] = r_f + \beta_{i,1} \times E(f_1) + \beta_{i,2} \times E(f_2) + \dots + \beta_{i,k} \times E(f_k)$$
- **Four-Factor Model (Market, Size, Value, Momentum) — Equation (13)** *(LM 12, PDF p. 504 / Curriculum p. 494)*:
  $$E[r_i] = r_f + \beta_{i,\text{Market}} \times E(r_m - r_f) + \beta_{i,\text{Size}} \times E(\text{SMB}) + \beta_{i,\text{Value}} \times E(\text{HML}) + \beta_{i,\text{Momentum}} \times E(\text{UMD})$$
  *(Annualized factor premiums $= 12 \times \text{Monthly Average Risk Premium}$.)*

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Stock Preset | — | discrete | discrete | discrete | `'nvda'` | `'aapl'`, `'msft'`, `'nvda'`, `'mstr'` (Exhibit 9) |
| Risk-Free Rate (Annual) | $r_f$ | `0.00` | `0.10` | `0.001` | `0.056` | Year-end 2023 1-month T-bill: `5.60%` |
| Market Beta | $\beta_{i,\text{Market}}$ | `0.20` | `2.50` | `0.01` | `1.58` | |
| Size Beta (SMB) | $\beta_{i,\text{Size}}$ | `-1.50` | `4.00` | `0.01` | `-0.34` | Negative = large-cap tilt |
| Value Beta (HML) | $\beta_{i,\text{Value}}$ | `-2.00` | `2.00` | `0.01` | `-1.17` | Negative = growth tilt |
| Momentum Beta (UMD) | $\beta_{i,\text{Momentum}}$ | `-1.50` | `1.50` | `0.01` | `-0.27` | Negative = contrarian / loser tilt |
| Monthly Market Premium | $E(r_m-r_f)_m$ | `0.00` | `0.015` | `0.0001` | `0.0069` | Annualized: `8.28%` |
| Monthly Size Premium | $E(\text{SMB})_m$ | `-0.005` | `0.01` | `0.0001` | `0.0018` | Annualized: `2.16%` |
| Monthly Value Premium | $E(\text{HML})_m$ | `-0.005` | `0.01` | `0.0001` | `0.0034` | Annualized: `4.08%` |
| Monthly Momentum Premium | $E(\text{UMD})_m$ | `-0.005` | `0.015` | `0.0001` | `0.0063` | Annualized: `7.56%` |

#### Key Visual Intuition
- **Waterfall Attribution vs. CAPM:** Side-by-side comparison proving why NVDA's single-factor CAPM cost of equity (`5.60% + 1.58 × 8.28% = 18.68%`) falls sharply to **`11.13%`** under the four-factor model because of **large-cap (`-0.73%`), growth (`-4.77%`), and negative momentum (`-2.04%`)** factor offsets!
- **Diverging Factor-Beta Profile:** Immediately distinguishes **AAPL/MSFT/NVDA** (large-cap growth) from **MSTR** (extreme small-cap beta `+3.21`, growth `-1.01`, negative momentum `-0.59`).

#### Worked Examples (Vitest Ground Truth)
1. **LM 12 Exhibits 9 & 10 — NVDA Four-Factor Cost of Equity (PDF pp. 503–504 / Curriculum pp. 493–494):**
   - *Inputs:* $r_f = 5.60\%$, $\beta = [1.58, -0.34, -1.17, -0.27]$, monthly premiums $[0.69\%, 0.18\%, 0.34\%, 0.63\%]$ $\Rightarrow$ annualized $[8.28\%, 2.16\%, 4.08\%, 7.56\%]$.
   - *Expected Outputs:* $5.60\% + 13.0824\% - 0.7344\% - 4.7736\% - 2.0412\% = \mathbf{11.1332\% \approx 11.13\%}$.
2. **LM 12 Exhibit 9 — Cross-Stock Comparison (AAPL, MSFT, MSTR) at same $r_f$ & premiums:**
   - *AAPL* (`[1.36, -0.40, -0.46, 0.08]`): $5.60 + 11.2608 - 0.8640 - 1.8768 + 0.6048 = \mathbf{14.72\%}$.
   - *MSFT* (`[0.96, -0.58, -0.48, 0.03]`): $5.60 + 7.9488 - 1.2528 - 1.9584 + 0.2268 = \mathbf{10.56\%}$.
   - *MSTR* (`[1.86, 3.21, -1.01, -0.59]`): $5.60 + 15.4008 + 6.9336 - 4.1208 - 4.4604 = \mathbf{19.35\%}$.

---

## Manifest Accuracy Notes (PDF Typos Flagged for Vitest Implementers)

1. **LM 4 PDF p. 97 (Tech Mahindra):** Solving `-4.62% = -2.55% - 1.17% + x` yields **`-0.90%`**, though the PDF drops the minus sign in prose (`0.90%`).
2. **LM 6 PDF p. 178 (Excelitate RI):** Prose cites "Equation 13" though Residual Income is **Equation 14** (Equation 13 is EBITDA↔FCFF).
3. **LM 6 PDF p. 196 (Swisserv FCFF SGR):** Intermediate ratio label prints `FCFE / NOPAT` while the calculation correctly uses `FCFF / NOPAT` (`2,672,000 / 5,472,000 = 48.83%`).
4. **LM 6 PDF p. 211 (Monte Corsa):** Prompt and calculation both use `EUR 1,020` (`80 / 1,020 = 7.84%`); prose once mistypes `EUR 1,010`.
5. **LM 8 PDF p. 317–318 (RajahCart VC):** Equation cross-references in the solution prose are off by 1 from printed Equation numbers (10–14).
6. **LM 8 PDF p. 330 (Folium AG Eq. 17):** Printed equation duplicates the `(1 - FCFF/NOPAT)` factor; the worked solution correctly multiplies it once (`0.2592 × 0.1235 = 0.032`).
