# 2027 CFA Level I — Volume 3: Corporate Finance — Formula & Visualizer Manifest

- **Source PDF:** `Curriculum 2027 LV1/2027_CFA_L1V3_CorpFin.pdf` (255 pages, 7 Learning Modules; note page offset: `PDF page = Curriculum page + 8`)
- **Target `topicSlug`:** `v3-corporate-finance` *(Note: `src/curriculum/taxonomy-2027.ts` currently registers Volume 3 under `slug: 'corporate-finance'` with **0 `live` modules** and `modules: []`; reconcile slug when wiring registry entries.)*
- **Live Visualizer Audit (`src/curriculum/registry.ts` & `src/curriculum/taxonomy-2027.ts`):**
  - **Volume 3 (`corporate-finance`):** **0 `live` modules**, **0 `queued` modules**. All 7 Learning Modules scanned from cover to glossary.
  - **Cross-Volume Complementarity:**
    - `qm-twr-vs-mwr-cashflow-timing` (V1 LM 3) covers IRR-based MWR vs. subperiod-linked TWR for investment portfolios; Visualizer #4 (`cf-npv-irr-capital-allocation`) is **not** a duplicate: it focuses on corporate capital budgeting (`NPV`, `XNPV`, `IRR`, `XIRR`, mutually exclusive project selection/crossover, reinvestment assumption, and multiple IRRs under unconventional sign-changing cash flows).
    - `qm-return-compounding-erosion` (V1 LM 1) covers general holding-period returns and compounding; Visualizer #2 (`cf-cash-conversion-trade-credit`) implements LM 4's specific trade-credit `EAR of Supplier Financing` formula tied directly to the Cash Conversion Cycle.
    - Note on `id` prefix: follows the `cf-` prefix from `.agent/skills/charterplot-visualizer/SKILL.md` (`src/math/corporate-finance/`, `src/visualizers/cf-<slug>/`).

---

## Build Batch Summary Table

The **8 cohesive visualizers** below cover every visualizable quantitative framework in Volume 3, grouped into **3 build batches** of 2–3 visualizers each.

| Batch | # | Proposed `id` | Proposed `slug` | Learning Module(s) | Recommended `supportedViews` | Complexity |
| :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| **Batch 1** | 1 | `cf-debt-equity-payoff-leverage` | `debt-equity-payoff-leverage` | LM 2 | `primary-2d` | `standard` |
| **Batch 1** | 2 | `cf-cash-conversion-trade-credit` | `cash-conversion-trade-credit` | LM 4 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 1** | 3 | `cf-liquidity-ratios-working-capital` | `liquidity-ratios-working-capital` | LM 4 | `primary-2d` | `standard` |
| **Batch 2** | 4 | `cf-npv-irr-capital-allocation` | `npv-irr-capital-allocation` | LM 5 | `primary-2d` | `complex` |
| **Batch 2** | 5 | `cf-roic-margin-turnover-tree` | `roic-margin-turnover-tree` | LM 5 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 6 | `cf-real-options-decision-tree` | `real-options-decision-tree` | LM 5 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 3** | 7 | `cf-wacc-operating-financial-leverage` | `wacc-operating-financial-leverage` | LM 6 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 3** | 8 | `cf-mm-static-tradeoff-structure` | `mm-static-tradeoff-structure` | LM 6 | `primary-2d`, `heatmap-2d`, `surface-3d` | `complex` |

**Modules with No Standalone Visualizer:**
- **LM 1 (`Organizational Forms, Corporate Issuer Features, and Ownership`):** Purely descriptive/institutional comparison of sole proprietorships, partnerships, private/public limited companies, legal identity, liability, and listing mechanisms. Contains two trivial arithmetic illustrations (double taxation of distributed profits, PDF p. 27; look-through ownership `30% × 80% = 24%`, PDF pp. 42 & 44), documented inline under LM 1 below.
- **LM 3 (`Corporate Governance: Conflicts, Mechanisms, Risks, and Benefits`):** Purely qualitative framework covering principal–agent relationships, board/shareholder/creditor mechanisms, and governance risks/benefits; **no quantitative formulas**.
- **LM 7 (`Business Models`):** Purely qualitative framework covering value propositions (`Who + What + Where + How Much`), pricing/revenue models, value chains, vertical/horizontal integration, and network effects; **no quantitative formulas**.

---

## Learning Module 1: Organizational Forms, Corporate Issuer Features, and Ownership

- **PDF Pages:** 11–44 (Curriculum pp. 3–36)
- **Status:** **No visualizable formulas / no standalone visualizer.** Purely conceptual/legal overview of business forms, corporate features, public vs. private ownership, IPO/direct listing/SPAC paths, and investor archetypes.
- **Trivial Arithmetic Illustrations Noted (Not Standalone Visualizers):**
  - **Double Taxation of Distributed Corporate Profits** (Example 3 — Auchan Holding, PDF p. 27 / Curriculum p. 19):
    - Pre-tax income: €838M; corporate tax paid: €264M (`31.5%`); after-tax income distributed as dividend: €574M; investor dividend tax (`30%`): `€574M × 0.30 = €172.2M`; total effective tax rate = `(€264M + €172.2M) / €838M = 52.1%`.
    - General form (not numbered in PDF): for full payout ($p = 1$), $t_{\text{total}} = t_c + (1 - t_c) t_d$; for payout ratio $p \in [0, 1]$, $t_{\text{total}} = t_c + p(1 - t_c) t_d$.
    - Also illustrated qualitatively in Self-Assessment Q4 (PDF p. 13): `21%` corporate tax on USD100M, USD10M dividend taxed at personal level.
  - **Indirect / Look-Through Ownership** (Practice Problem 1 — DAG Inc./DAG LP, PDF pp. 42, 44): `30% × 80% = 24%`.

---

## Learning Module 2: Investors and Other Stakeholders

- **PDF Pages:** 45–74 (Curriculum pp. 37–66)
- **Status:** Net-new (`0` live modules). No numbered equations, but contains two foundational quantitative frameworks directly visualizing creditor–shareholder asymmetry: (1) asymmetric payoffs vs. firm value (Exhibits 3 & 4, PDF p. 53) and (2) financial leverage magnifying ROE under revenue shocks and financing alternatives (Examples 1 & 2, PDF pp. 50–52; Practice Problems 1–3, PDF pp. 70–73). ESG and stakeholder sections (PDF pp. 56–69) are purely qualitative.

### Visualizer 1: Debt vs. Equity Asymmetric Payoffs & Financial Leverage Lab

- **Proposed `id`:** `cf-debt-equity-payoff-leverage`
- **Proposed `slug`:** `debt-equity-payoff-leverage`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(two-panel synchronized 2D chart: payoff hockey-stick curves over firm value $V$ on top, and ROE vs. revenue shock lines for all-equity vs. levered firms below; neither heatmap nor 3D surface is justified).*

#### Exact LaTeX Formulas (Verbatim CFA Concepts / Derived from Exhibits 3–4 & Examples 1–2)
- **Residual Shareholder & Priority Debtholder Payoffs** *(from Exhibits 3 & 4, PDF p. 53 / Curriculum p. 45)*:
  $$\text{Shareholder Payoff} = \max(V - D,\, 0)$$
  $$\text{Debtholder Payoff} = \min(V,\, D)$$
  $$\text{Shareholder Payoff} + \text{Debtholder Payoff} = V \quad (\text{Insolvent if } V < D;\ \text{Solvent if } V \ge D)$$
- **One-Period Pre-Tax ROE & Financial Leverage Magnification** *(from Examples 1 & 2, PDF pp. 50–52 / Curriculum pp. 42–44)*:
  $$\text{Net Income} = \text{Revenue} - \text{Operating Expenses} - \text{Interest Expense}$$
  $$\text{ROE} = \frac{\text{Net Income}}{\text{Total Equity}}, \qquad \text{ROA} = \frac{\text{Revenue} - \text{Operating Expenses}}{\text{Total Assets}}$$
  $$\text{Interest Expense} = r_d \cdot D, \qquad \text{ROE} = \text{ROA} + (\text{ROA} - r_d)\frac{D}{E}$$
  *(holds when taxes $= 0$, Assets $= D + E$, and Operating Expenses are fixed in the shock table)*

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Total Assets | $A$ | `50` | `500` | `10` | `100` | $A = D + E > 0$ |
| Debt Share of Financing | $w_d$ | `0.00` | `0.90` | `0.05` | `0.75` | $0 \le w_d \le 0.90$; $D = w_d A$, $E = (1 - w_d) A$ |
| Interest Rate on Debt | $r_d$ | `0.00` | `0.35` | `0.01` | `0.20` | Annualized period rate; stored as decimal (`0.20` = 20%) |
| Base Revenue | $\text{Rev}_0$ | `20` | `400` | `5` | `100` | Positive base revenue |
| Fixed Operating Expenses | $\text{OpEx}$ | `0` | `300` | `5` | `70` | Held unchanged across revenue shock (per Example 1) |
| Revenue Shock | $\Delta \text{Rev}$ | `-0.50` | `0.50` | `0.05` | `0.00` | Decimal (`+0.20` = +20%, `-0.20` = -20%) |
| Firm Value Probe (Payoff) | $V$ | `0` | `250` | `5` | `100` | $V \ge 0$; insolvency boundary at $V = D$ |
| New Investment Mode | — | discrete | discrete | discrete | `leverage` | `'leverage'` (Example 1) or `'financing-choice'` (Example 2: Shares vs. Debt vs. Cash on Hand) |

#### Key Visual Intuition
- **Payoff Asymmetry Panel (Top, mirrors Exhibits 3 & 4):** Plots $\max(V - D, 0)$ (unlimited upside equity call payoff) and $\min(V, D)$ (capped debt payoff) against firm value $V$, with a vertical dashed solvency threshold at $V = D$. Shaded regions differentiate **Insolvent ($V < D$)** from **Solvent ($V \ge D$)** and visually confirm the stacked sum equals the $45^\circ$ diagonal $V$.
- **ROE Leverage Sensitivity Panel (Bottom):** Plots $\text{ROE}(\Delta \text{Rev})$ lines for the **All-Equity** firm vs. the **Levered** firm. Shows the **steeper slope** of levered ROE (greater upside and downside risk), highlights the **breakeven crossover** where $\text{ROA} = r_d$ (below which debt *destroys* ROE), and marks the zero-ROE insolvency line where Net Income turns negative.
- **Financing-Choice Bar Mode (Example 2):** Compares side-by-side post-investment ROE across **Issue Shares**, **Borrow**, and **Cash on Hand** for a new investment of size $I$ earning return $r_I$.

#### Worked Examples (Vitest Ground Truth)
1. **Example 1 — Equity- vs. Debt-Based Balance Sheet Financing (PDF pp. 50–51 / Curriculum pp. 42–43):**
   - *Inputs:* Assets $= 100$, Revenue $= 100$, Operating Expenses $= 70$ (unchanged), $r_d = 20\%$, no taxes. Compare $100\%$ equity ($E = 100$) vs. $75\%$ debt / $25\%$ equity ($D = 75$, $E = 25$, Interest $= 15$).
   - *Expected Outputs:*
     - Base case: Equity-financed `NI = 30`, `ROE = 30%`; Levered `NI = 15`, `ROE = 60%` (`ROA = 30% > r_d = 20%`).
     - `+20%` Revenue (`120`): Equity-financed `NI = 50`, `ROE = 50%`; Levered `NI = 35`, `ROE = 140%`.
     - `-20%` Revenue (`80`): Equity-financed `NI = 10`, `ROE = 10%`; Levered `NI = -5`, `ROE = -20%`.
2. **Example 2 — Financing an Investment with Debt, Equity, or Cash on Hand (PDF p. 52 / Curriculum p. 44):**
   - *Inputs:* Initial balance sheet Cash `30`, Other `20`, LT assets `50`, Equity `100`; Revenue `100`, OpEx `70`, new LT investment `20` earning `30%` (incremental revenue `+6`, new Revenue `106`), new debt interest rate `20%` (Interest `4`), no taxes.
   - *Expected Outputs:*
     - Issue Shares (`E = 120`): `NI = 36`, `ROE = 30%`.
     - Borrow (`D = 20, E = 100`): `NI = 32`, `ROE = 32%`.
     - Cash on Hand (`Cash = 10, E = 100`): `NI = 36`, `ROE = 36%`.
3. **Practice Problems 1–2 (PDF pp. 70, 72 / Curriculum pp. 62, 64):**
   - *Inputs:* Assets $= 200$, Revenue $= 200$, OpEx $= 140$, $r_d = 20\%$; compare $100\%$ equity vs. $80\%$ debt / $20\%$ equity ($D = 160, E = 40$, Interest $= 32$).
   - *Expected Outputs:*
     - Base: `ROE_U = 30%`, `ROE_L = 70%` (`NI = 28`).
     - `+20%` Rev (`240`): `ROE_U = 50%`, `ROE_L = 170%` (`NI = 68`).
     - `-20%` Rev (`160`): `ROE_U = 10%`, `ROE_L = -30%` (`NI = -12`).

---

## Learning Module 3: Corporate Governance: Conflicts, Mechanisms, Risks, and Benefits

- **PDF Pages:** 75–104 (Curriculum pp. 67–96)
- **Status:** **No visualizable formulas / no standalone visualizer.** Purely qualitative treatment of stakeholder conflicts (shareholder–board–manager, controlling vs. minority shareholders, shareholder vs. creditor), governance mechanisms (AGM/EGM, proxy voting, activism, covenants, board committees, remuneration), and governance risk/benefit categories. **Zero quantitative formulas.**

---

## Learning Module 4: Working Capital and Liquidity

- **PDF Pages:** 105–142 (Curriculum pp. 97–134)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(8), the `EAR of Supplier Financing` formula (Example 1), and the asset liquidation cost/net proceeds framework (Example 3). Groups cleanly into **two cohesive visualizers**: (1) Cash Conversion Cycle & Trade-Credit Cost, and (2) Working Capital, Cash Flow & Liquidity Ratios.

### Visualizer 2: Cash Conversion Cycle & Supplier Financing EAR Lab

- **Proposed `id`:** `cf-cash-conversion-trade-credit`
- **Proposed `slug`:** `cash-conversion-trade-credit`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap strongly justified for $\text{EAR}(\text{Discount \%},\ \text{Payment} - \text{Discount Period})$, exposing the sharp exponential spike when the net credit window narrows or the discount increases).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Cash Conversion Cycle — Equation (1)** (PDF p. 110 / Curriculum p. 102):
  $$\text{Cash conversion cycle} = \text{Days of inventory on hand} + \text{Days sales outstanding} - \text{Days payable outstanding}$$
  *(abbreviated in Exhibit 4 & Example 2 as $\text{CCC} = \text{DOH} + \text{DSO} - \text{DPO}$)*
- **Effective Annual Rate (EAR) of Supplier Financing** (Example 1, PDF p. 113 / Curriculum p. 105):
  $$\text{EAR of Supplier Financing} = \left(\left(1 + \frac{\text{Discount \%}}{100\% - \text{Discount \%}}\right)^{\frac{\text{Days in Year}}{\text{Payment Period} - \text{Discount Period}}}\right) - 1$$
- **Operating Cycle Relationship** (Exhibit 4, PDF p. 111 / Curriculum p. 103):
  $$\text{Operating Cycle} = \text{DOH} + \text{DSO}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Days of Inventory on Hand | $\text{DOH}$ | `0` | `200` | `1` | `48` | $\ge 0$ days |
| Days Sales Outstanding | $\text{DSO}$ | `0` | `120` | `1` | `5` | $\ge 0$ days |
| Days Payable Outstanding | $\text{DPO}$ | `0` | `220` | `1` | `47` | $\ge 0$ days (allows negative CCC, e.g., Inditex `-86`) |
| Prompt-Payment Discount | $d$ | `0.0025` | `0.05` | `0.0025` | `0.02` | Decimal (`0.02` = `2%`); strictly $< 1$ |
| Discount Period | $t_d$ | `5` | `30` | `1` | `10` | Integer days; dynamic upper bound `Payment Period - 1` |
| Payment Period (Net Days) | $t_p$ | `15` | `90` | `1` | `30` | Integer days; must satisfy $t_p > t_d$ (guard `t_p - t_d >= 1`) |
| Days in Year | $Y$ | discrete | discrete | discrete | `365` | `'365'` (PDF default) or `'360'` |
| Bank Borrowing Rate (EAR) | $r_{\text{bank}}$ | `0.01` | `0.30` | `0.005` | `0.077` | Benchmark hurdle line for "Take Discount" vs. "Forgo" |

#### Key Visual Intuition
- **CCC Horizontal Gantt Timeline (Top, mirrors Exhibit 4):** Stacked horizontal bars showing **DOH** (receive inventory → sell inventory) and **DSO** (sell → collect cash) spanning the Operating Cycle, directly opposed by **DPO** (receive inventory → pay supplier). The gap from **Cash Out** to **Cash In** highlights **positive CCC** (amber/red funding gap) vs. **negative CCC** (green supplier-funded float, e.g., Inditex preset `-86` days).
- **Trade-Credit EAR Curve (Bottom):** Plots $\text{EAR}$ as a convex hyperbola-exponential curve versus net borrowing window $(t_p - t_d) \in [5, 80]$ days, with a horizontal dashed benchmark at $r_{\text{bank}}$. Visually partitions **"Borrow from bank & take discount" ($\text{EAR} > r_{\text{bank}}$)** from **"Forgo discount & stretch DPO" ($\text{EAR} < r_{\text{bank}}$)**.
- **2D Heatmap View:** `(Discount %, Net Days t_p - t_d)` matrix shaded relative to the bank borrowing rate threshold, immediately highlighting the steep break-even contour.
- **Retailer & Industry Benchmarks Overlay:** Optional comparison bars for Exhibit 5 S&P 1500 industries (Pharmaceuticals `180`, Apparel Retail `123`, Semiconductors `121`, All Companies `78`, Auto `66`, Oil & Gas `61`, Software `40`, Media `22`, Airlines `12`).

#### Worked Examples (Vitest Ground Truth)
1. **Example 1 — Keown Corporation Trade Credit (PDF p. 113 / Curriculum p. 105):**
   - *Inputs:* Terms `2/10, net 30`, $Y = 365$, bank loan `EAR = 7.7%`.
   - *Expected Output:* `EAR = (1 + 0.02/0.98)^(365/20) - 1 = 0.445853` (**44.6%**). Since `44.6% > 7.7%`, borrow from bank and take discount.
2. **Question Set 4 — Comparing Supplier Credit Terms (PDF p. 118 / Curriculum p. 110):**
   - *Inputs:* $Y = 365$.
   - *Expected Outputs:*
     - `1/10, net 50`: `EAR = 0.096046` (**9.6%**) — lowest cost (Option A).
     - `2/15, net 40`: `EAR = 0.343072` (**34.3%**).
     - `3/15, net 60`: `EAR = 0.280253` (**28.0%**).
3. **Question Set 5 — `1/14, net 30` vs. 15% Bank Loan (PDF pp. 118–119 / Curriculum pp. 110–111):**
   - *Expected Output:* `EAR = 0.257686` (**25.769%** `> 15%` → borrow from bank).
4. **Example 2 — US Discount Retailers 2021 (PDF p. 114 / Curriculum p. 106):**
   - Walmart (`DSO=5, DOH=48, DPO=47` → `CCC = 6`); Target (`2, 68, 75` → `-5`, shortest); Costco (`3, 29, 34` → `-2`); TJX (`7, 63, 47` → `23`, longest); Ross (`2, 61, 63` → `0`).
5. **Inditex Negative CCC (PDF p. 112 / Curriculum p. 104):**
   - 2021: `DSO = 11, DOH = 93, DPO = 190` → `CCC = -86` days; 2020: `13 + 94 - 189 = -82` days.

---

### Visualizer 3: Working Capital, Liquidity Ratios & Liquidation Cost Lab

- **Proposed `id`:** `cf-liquidity-ratios-working-capital`
- **Proposed `slug`:** `liquidity-ratios-working-capital`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(paired bar/ladder diagrams: nested liquidity ratio numerator bars over current liabilities, working-capital bridge comparing Total vs. Net WC, and liquidation haircut waterfall; no interacting nonlinear 2D surface).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Total Working Capital — Equation (2)** (PDF p. 115 / Curriculum p. 107):
  $$\text{Total Working Capital} = \text{Current assets} - \text{Current liabilities}$$
- **Net Working Capital — Equation (3)** (PDF p. 115 / Curriculum p. 107):
  $$\text{Net Working Capital} = (\text{Current assets} - \text{Cash} - \text{Marketable securities}) - (\text{Current liabilities} - \text{Short-term and current debt})$$
- **Cash Flows from Operations & Free Cash Flow — Equations (4) & (5)** (PDF p. 122 / Curriculum p. 114):
  $$\text{CFO} = \text{Cash received from customers} + \text{Interest and dividends received} - \text{Cash paid to employees and suppliers} - \text{Taxes paid} - \text{Interest paid}$$
  $$\text{Free cash flow} = \text{Cash flows from operations} - \text{Investments in long-term assets}$$
- **Liquidity Ratios — Equations (6), (7), (8)** (PDF p. 126 / Curriculum p. 118):
  $$\text{Current ratio} = \frac{\text{Current assets}}{\text{Current liabilities}}$$
  $$\text{Quick ratio} = \frac{\text{Cash} + \text{Short-term marketable instruments} + \text{Receivables}}{\text{Current liabilities}}$$
  $$\text{Cash ratio} = \frac{\text{Cash} + \text{Short-term marketable instruments}}{\text{Current liabilities}}$$
- **Crisis Liquidation Net Proceeds** *(from Example 3, PDF p. 123 / Curriculum p. 115)*:
  $$\text{Net Proceeds} = \sum_{i} \text{Fair Value}_i \times (1 - c_i), \qquad \text{Total Liquidation Cost} = \sum_{i} \text{Fair Value}_i \times c_i$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Cash | $C$ | `0` | `500` | `5` | `40` | $\ge 0$ (Licht 20X2 defaults) |
| Short-Term Marketable Securities | $MS$ | `0` | `500` | `5` | `70` | $\ge 0$ |
| Accounts Receivable | $AR$ | `0` | `1000` | `5` | `85` | $\ge 0$ |
| Inventory | $INV$ | `0` | `1000` | `5` | `130` | $\ge 0$ |
| Prepaid Accounts | $PP$ | `0` | `200` | `5` | `10` | $\ge 0$ |
| Accounts Payable | $AP$ | `0` | `1000` | `5` | `130` | $\ge 0$ |
| Accrued Expenses | $AE$ | `0` | `500` | `5` | `30` | $\ge 0$ |
| Short-Term / Current Debt | $STD$ | `0` | `1000` | `5` | `60` | $\ge 0$; guard denominator $CL = AP + AE + STD > 0$ |
| Annual Sales (optional scaling) | $S$ | `100` | `5000` | `50` | `1000` | Computes $\text{NWC}/\text{Sales}$ |
| Liquidation Haircuts ($c_1 \dots c_4$) | $c_i$ | `0.00` | `0.50` | `0.01` | `0, 10, 15, 20%` | Used in secondary-liquidity crisis waterfall tab |

#### Key Visual Intuition
- **Nested Liquidity Ratio Ladder (mirrors Exhibit 9):** Three side-by-side stacked bars (`Cash Ratio ≤ Quick Ratio ≤ Current Ratio`) compared against a crisp `1.0x` solvency reference line. Moving inventory up while cash drops (exactly like Licht Vernieuwend `20X1 → 20X2`) visibly **raises Current Ratio** while **crushing Cash and Quick Ratios** — teaching why analysts distrust Current Ratio alone!
- **Total WC vs. Net WC Strip Comparison:** Visually separates operating short-term accounts (`AR + INV + PP − AP − AE`) from financing accounts (`Cash + MS − STD`), making clear why a firm can have positive Total WC (`115`) and smaller or even negative Net WC.
- **Crisis Liquidation Waterfall Tab (Example 3):** Stacked bars turning Fair Value into **Net Proceeds** (green/primary) and **Liquidation Cost Haircut** (negative/muted red), sorted from most liquid (`0%` haircut on marketable securities) to least liquid (`20%` haircut on subsidiary sale).
- **Working Capital Policy Overlay (Exhibit 10):** Optional schematic comparing **Conservative**, **Moderate ("Matched")**, and **Aggressive** balance sheet funding mixes (permanent vs. variable current assets).

#### Worked Examples (Vitest Ground Truth)
1. **Licht Vernieuwend N.V. — Exhibit 6 & Knowledge Check (PDF pp. 115, 126–128 / Curriculum pp. 107, 118–120):**
   - *20X1:* `Cash=45, MS=90, AR=90, INV=66, PP=15`; `AP=140, AE=15, STD=70` (`CL=225`).
     - `NWC = 90 + 66 + 15 - (140 + 15) = 16`.
     - `Cash Ratio = 135/225 = 0.60`, `Quick Ratio = 225/225 = 1.00`, `Current Ratio = 306/225 = 1.36`.
   - *20X2:* `Cash=40, MS=70, AR=85, INV=130, PP=10`; `AP=130, AE=30, STD=60` (`CL=220`).
     - `Total WC = 335 - 220 = 115`, `NWC = 225 - 160 = 65`.
     - `Cash Ratio = 110/220 = 0.50`, `Quick Ratio = 195/220 = 0.8864` (`0.89`), `Current Ratio = 335/220 = 1.5227` (`1.52`).
2. **Example 3 — Keown Corporation Cost of Liquidity (PDF p. 123 / Curriculum p. 115):**
   - *Inputs:* Marketable securities `10 @ 0%`, Inventories & receivables `20 @ 10%`, Real estate `50 @ 15%`, Subsidiary `30 @ 20%` (CAD millions).
   - *Expected Output:* Liquidation costs `0 + 2 + 7.5 + 6 = 15.5`, Net proceeds `10 + 18 + 42.5 + 24 = 94.5`.
3. **Practice Problem 3 — Quick Ratio Comparison (PDF pp. 140, 142):**
   - Issuer A: `(100 + 20 + 300)/(400 + 40) = 420/440 = 0.9545` (most liquid); Issuer B: `430/520 = 0.8269`; Issuer C: `270/300 = 0.9000`.
4. **Inditex Negative NWC/Sales (PDF p. 116):**
   - 2021: `842 + 3042 - 6199 = -2,315`, `-2,315/27,716 = -8.35%` (`-8.4%`); 2020: `-1,623`, `-1,623/20,402 = -7.96%` (`-8.0%`).
5. **Question Set 2 — Lucor FCF (PDF p. 129):**
   - `CFO = 1,400`, `Inv in LT assets = 800` → `FCF = 600`.
6. **Question Set 5 — Cash & Quick Ratio (PDF pp. 130–131):**
   - `Cash = 200, MS = 40, AR = 600, CL = 500 + 50 + 600 = 1,150` → `Cash ratio = 0.2087`, `Quick ratio = 0.7304`.

---

## Learning Module 5: Capital Investments and Capital Allocation

- **PDF Pages:** 143–180 (Curriculum pp. 135–172)
- **Status:** Net-new (`0` live modules). Core quantitative heart of Volume 3, containing Equations (1)–(4), fractional-period `XNPV`/`XIRR`, multiple-IRR sign reversals, ROIC Margin × Turnover decomposition, and real-option decision trees. Groups cleanly into **three cohesive visualizers**: (1) NPV / IRR Capital Allocation & Multiple IRRs, (2) ROIC Margin × Turnover Decomposition, and (3) Real Options Decision Tree.

### Visualizer 4: NPV, IRR, Crossover Rate & Multiple-IRR Lab

- **Proposed `id`:** `cf-npv-irr-capital-allocation`
- **Proposed `slug`:** `npv-irr-capital-allocation`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `complex` *(numerical root-finding across arbitrary cash-flow timing vectors `(t_k, CF_k)` to discover **all** real positive IRRs — including multiple IRRs and zero-IRR cases — plus mutually exclusive crossover rate solver and cash-flow delay shift).*
- **Recommended `supportedViews`:** `primary-2d` *(single primary continuous sweep variable $r$ driving the NPV profile curve(s); do not add heatmap/3D tabs per single-variable curve convention).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Net Present Value — Equation (1)** (PDF p. 156 / Curriculum p. 148):
  $$\text{NPV} = CF_0 + \frac{CF_1}{(1 + r)^1} + \frac{CF_2}{(1 + r)^2} + \dots + \frac{CF_T}{(1 + r)^T} = \sum_{t=0}^{T} \frac{CF_t}{(1 + r)^t}$$
  *(Decision rule: Invest if $\text{NPV} \ge 0$; Do not invest if $\text{NPV} < 0$. Generalized directly to non-integer $t_k$ for `XNPV`, Example 5, PDF pp. 157–158.)*
- **Internal Rate of Return — Equation (2)** (PDF p. 158 / Curriculum p. 150):
  $$\sum_{t=0}^{T} \frac{CF_t}{(1 + \text{IRR})^t} = 0$$
  *(Decision rule: Invest if $\text{IRR} \ge r$; Do not invest if $\text{IRR} < r$. Generalized to non-integer $t_k$ for `XIRR`, Example 7, PDF p. 160.)*
- **After-Tax Cash Flow Adjustment** (QS 4, PDF p. 171 / Curriculum p. 163):
  $$\text{After-tax cash flow}_t = \text{Gross cash flow}_t \times (1 - \text{Tax rate})$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Scenario Preset / Mode | — | discrete | discrete | discrete | `gerhardt-base` | `'single'`, `'unconventional-multi-irr'`, `'mutually-exclusive'`, `'xnpv-irregular'` |
| Required Rate of Return (Hurdle) | $r$ | `0.00` | `0.40` | `0.005` | `0.10` | Decimal (`0.10` = `10%`); guard $1 + r > 0.01$ |
| Cash Flow Delay Shift | $\Delta t$ | `0.0` | `2.0` | `0.25` | `0.0` | Shifts all $t > 0$ cash flows by $+\Delta t$ years (mirrors Practice Problem 3's 6-month delay!) |
| Upfront Outlay | $CF_0$ | `-100` | `0` | `1` | `-50` | Editable cash flow schedule table (`t_k, CF_k`, up to 7 periods) |
| Cash Flows $CF_1 \dots CF_5$ | $CF_t$ | `-100` | `100` | `1` | `[16, 16, 16, 16, 20]` | Sign changes tracked automatically to flag multiple-IRR risk |
| Tax Rate (Optional Pre-Tax Toggle) | $t$ | `0.00` | `0.50` | `0.01` | `0.00` | Applies $(1 - t)$ when pre-tax mode is enabled |

#### Key Visual Intuition
- **NPV Profile Curve (`NPV(r)` vs. discount rate `r`):** Smooth convex downward-sloping curve for conventional projects crossing `NPV = 0` at the exact **IRR dot**, with a vertical hurdle marker at $r$ showing the current project's NPV drop-line. Shaded green band marks **Accept ($\text{NPV} \ge 0$)**; shaded red marks **Reject ($\text{NPV} < 0$)**.
- **Multiple-IRR Non-Monotonic Curve (`[-1000, 5000, -6000]` preset):** Plots the iconic inverted-U parabola cutting the horizontal `NPV = 0` axis **twice**, at **`100%`** and **`200%`**, demonstrating graphically why financial calculators return only the lowest root while NPV cleanly shows the project creates value *only* inside $(100\%, 200\%)$!
- **Mutually Exclusive Crossover Mode:** Overlays Project A and Project B curves, pins the exact **crossover rate**, and shades the **NPV–IRR conflict region** where one project has a higher IRR while the other generates greater dollar wealth (higher NPV).
- **Cash-Flow Delay Sensitivity Ghost Curve:** Shifting $\Delta t$ (e.g., `+0.5` years) keeps the original NPV curve as a dashed ghost so candidates immediately watch both NPV and IRR shrink as cash flows move further out.

#### Worked Examples (Vitest Ground Truth)
1. **Example 4 & Example 6 — Gerhardt Corporation Standard NPV & IRR (PDF pp. 156, 158–159 / Curriculum pp. 148, 150–151):**
   - *Inputs:* $CF = [-50, 16, 16, 16, 16, 20]$ (€ millions), $r = 10\%$.
   - *Expected Outputs:* `PV(inflows) = 63.136274` (`63.136`), **`NPV = 13.136274` (`13.136`)**, **`IRR = 0.195197` (`19.52%`)**.
2. **Example 5 — Gerhardt Unconventional Fractional-Period XNPV (PDF pp. 157–158 / Curriculum pp. 149–150):**
   - *Inputs:* `t = [0, 1, 1.5, 2, 3, 4, 5]`, `CF = [-50, 10, -5, 13, 16, 19, 23]`, $r = 10\%$.
   - *Expected Output:* **`XNPV = 4.780273` (`€4.78M`)**.
3. **Example 7 — Gerhardt Fractional-Period XIRR (PDF p. 160 / Curriculum p. 152):**
   - *Inputs:* `t = [0, 1, 2, 2.5, 3, 4, 5]`, `CF = [-50, 0, 1, 3, 16, 20, 25]`, $r = 10\%$.
   - *Expected Output:* **`XIRR = 0.067575` (`6.76%`)** `< 10%` → Reject.
4. **Multiple IRRs Text Illustration (PDF p. 160 / Curriculum p. 152):**
   - *Inputs:* `CF = [-1000, 5000, -6000]` at `t = [0, 1, 2]`.
   - *Expected Outputs:* Exact dual roots at **`IRR_1 = 1.00` (`100%`)** and **`IRR_2 = 2.00` (`200%`)** (`NPV(1.0) = 0`, `NPV(2.0) = 0`).
5. **Question Set 4 — Delayed Inflow NPV/IRR (PDF pp. 164–165):**
   - *Inputs:* `CF = [-33, 0, 16, 24, 7]`, $r = 7.5\%$.
   - *Expected Outputs:* **`NPV = 5.405979` (`$5.41M`)**, **`IRR = 0.135657` (`13.57%`)**.
6. **PDF Discrepancy Note — Practice Problem 2 (PDF pp. 177, 179):**
   - Exhibit 1 gives Project A `[-18.5, 4.5, 6.0, 6.0, 5.5]` (at `r = 8%`, `NPV = -0.3836`, exact **`IRR = 7.09%`** vs. PDF printed `7.04%`) and Project B `[-33.5, -2.5, -1.0, 24.0, 25.5]` (`NPV = 1.1231`, `IRR = 8.97%` — matches the PDF's reported `$1.12M` and `8.97%`, whereas the printed solution equation on PDF p. 179 contains a typesetting typo repeating `-2.5` at `t = 2` instead of `-1.0`). Use Examples 4–7 and QS 4 as primary Vitest fixtures.

---

### Visualizer 5: ROIC Margin × Turnover Decomposition & Value Spread Lab

- **Proposed `id`:** `cf-roic-margin-turnover-tree`
- **Proposed `slug`:** `roic-margin-turnover-tree`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap strongly justified for `ROIC(Margin, Turnover) - r`, displaying hyperbolic iso-ROIC contours separating value creation `ROIC > r` from value destruction `ROIC < r`).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Return on Invested Capital — Equation (3)** (PDF p. 161 / Curriculum p. 153):
  $$\text{ROIC} = \frac{\text{After-tax operating profit}_t}{\text{Average invested capital}} = \frac{(1 - \text{Tax rate}) \times \text{Operating profit}_t}{\text{Average total LT liabilities and equity}_{t-1,t}}$$
- **Margin × Turnover Decomposition** (PDF p. 162 / Curriculum p. 154):
  $$\text{ROIC} = \frac{\text{After-tax operating profit}}{\text{Sales}} \times \frac{\text{Sales}}{\text{Average invested capital}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Operating Profit ($\text{EBIT}_t$) | $\text{OP}_t$ | `0` | `100000` | `500` | `30000` | Or direct NOPAT input in Example 8 preset |
| Corporate Tax Rate | $t$ | `0.00` | `0.50` | `0.01` | `0.20` | Decimal (`0.20` = `20%`) |
| Annual Sales | $S$ | `1000` | `500000` | `1000` | `150000` | Must be $> 0$ for margin & turnover |
| Beginning Invested Capital | $IC_{t-1}$ | `1000` | `500000` | `1000` | `276387` | LT debt + equity at end of $t-1$ (Example 8 default) |
| Ending Invested Capital | $IC_t$ | `1000` | `500000` | `1000` | `282280` | LT debt + equity at end of $t$ |
| Required Return (Hurdle / WACC) | $r$ | `0.02` | `0.25` | `0.005` | `0.10` | Benchmark iso-ROIC contour (`ROIC = r`) |

#### Key Visual Intuition
- **Iso-ROIC Hyperbola Plot (`Capital Turnover` on x-axis vs. `After-Tax Operating Margin` on y-axis):** Draws a bold hyperbolic **zero-value-spread frontier** where $\text{Margin} \times \text{Turnover} = r$, shading **Value Creation ($\text{ROIC} > r$)** above/right and **Value Destruction ($\text{ROIC} < r$)** below/left. Plots dashed iso-ROIC level curves (`5%, 10%, 15%, 20%`) alongside archetypal business-model dots (e.g., high-turnover/low-margin retailer vs. low-turnover/high-margin utility/luxury firm), making the two paths to high ROIC unmistakable.
- **2D Heatmap View:** Continuous `(Margin, Turnover)` plane colored by **Value Spread (`ROIC − r`)** in bps/percent.
- **Balance-Sheet Capital Box (mirrors PDF p. 161 diagram):** Compact visual split showing *Excluded* (`Short-term liabilities`) vs. *Invested Capital* (`LT liabilities + Equity`).

#### Worked Examples (Vitest Ground Truth)
1. **Example 8 — Return on Invested Capital (PDF pp. 161–162 / Curriculum pp. 153–154):**
   - *Inputs:* Year 2 after-tax operating profit `24,395`; Year 1 LT debt `112,257`, share capital `15,688`, retained earnings `148,442` (`Sum = 276,387`); Year 2 LT debt `106,597`, share capital `15,688`, retained earnings `159,995` (`Sum = 282,280`); investor hurdle `10%`.
   - *Expected Outputs:* `Average IC = 279,333.5`, **`ROIC = 24,395 / 279,333.5 = 0.087333` (`8.73%`)** `< 10%` → below required return.
2. **Question Set 5 — ROIC with Tax Rate (PDF p. 165 / Curriculum p. 157):**
   - *Inputs:* Operating profit `3,890`, tax rate `17%`; `IC_20X1 = 9,880 + 15,090 = 24,970`, `IC_20X2 = 10,550 + 16,220 = 26,770`.
   - *Expected Outputs:* `Average IC = 25,870`, `NOPAT = 3,228.7`, **`ROIC = 0.124805` (`12.48%`)**.
3. **Practice Problem 4 — ABC Company ROIC (PDF pp. 177–180):**
   - *Inputs:* Operating profit `8,830`, tax rate `22%`; `IC_20X1 = 25,040 + 39,800 + 6,500 = 71,340`, `IC_20X2 = 25,910 + 40,990 + 6,780 = 73,680`.
   - *Expected Outputs:* `Average IC = 72,510`, `NOPAT = 6,887.4`, **`ROIC = 0.094986` (`9.50%`)**.

---

### Visualizer 6: Real Options Value & Two-Stage Decision Tree Lab

- **Proposed `id`:** `cf-real-options-decision-tree`
- **Proposed `slug`:** `real-options-decision-tree`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `complex` *(interactive multi-branch probability-weighted tree with dynamic probability-sum normalization, conditional joint-probability propagation, and exact option-value decomposition).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap strongly justified for `Project NPV (with real options)` over `(p_success, r)`, exposing the crisp zero-NPV accept/reject boundary with and without embedded real options).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Project NPV with Real Options — Equation (4)** (PDF p. 172 / Curriculum p. 164):
  $$\text{Project NPV} = \text{NPV (without options)} - \text{Option cost} + \text{Option value}$$
- **Two-Stage Probability-Weighted Decision-Tree NPV** *(from Example 9 & QS 2, PDF pp. 173–176 / Curriculum pp. 165–168)*:
  $$\text{NPV}_{\text{no options}} = CF_0 + \frac{p_1 \cdot CF_{1,\text{success}}}{1 + r}$$
  $$\text{NPV}_{\text{with options}} = CF_0 + \frac{E[CF_1]}{(1 + r)^1} + \frac{\sum_j \left(p_{\text{branch}} \cdot p_{j \mid \text{branch}}\right) CF_{2,j}}{(1 + r)^2}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Tree Preset | — | discrete | discrete | discrete | `gerhardt` | `'gerhardt'` (Example 9, abandonment/redeploy) or `'scolarcorp'` (QS 2, research/upgrade) |
| Initial Outlay | $CF_0$ | `-1000` | `0` | `10` | `-500` | $CF_0 \le 0$ |
| Required Rate of Return | $r$ | `0.00` | `0.35` | `0.005` | `0.10` | Decimal (`0.10` = `10%`) |
| Year 1 Success Probability | $p_{\text{succ}}$ | `0.00` | `1.00` | `0.05` | `0.60` | Failure probability auto-updates to $1 - p_{\text{succ}}$ |
| Year 1 Success Payoff | $CF_{1,\text{succ}}$ | `0` | `1500` | `25` | `750` | Realized if launch succeeds |
| Conditional Alt. Product Prob. | $p_{\text{alt} \mid \text{fail}}$ | `0.00` | `1.00` | `0.05` | `0.30` | Dynamic max: $1 - p_{\text{sale} \mid \text{fail}}$ |
| Conditional Facility Sale Prob. | $p_{\text{sale} \mid \text{fail}}$ | `0.00` | `1.00` | `0.05` | `0.30` | Dynamic max: $1 - p_{\text{alt} \mid \text{fail}}$; remainder abandoned at `€0` |
| Alt. Product Payoff ($t=2$) | $CF_{2,\text{alt}}$ | `0` | `1200` | `25` | `600` | Discounted by $(1+r)^2$ |
| Facility Sale Payoff ($t=2$) | $CF_{2,\text{sale}}$ | `0` | `1200` | `25` | `400` | Discounted by $(1+r)^2$ |
| Incremental Option Cost | $C_{\text{opt}}$ | `0` | `200` | `5` | `0` | Separates gross **Option Value** from net value added |

#### Key Visual Intuition
- **Interactive SVG Decision Tree (mirrors Example 9 & QS 2):** Displays `t = 0 → t = 1 → t = 2` nodes and connecting branches whose stroke width scales with **joint unconditional probability** (e.g., `0.4 × 0.3 = 12%`). Each terminal node shows discounted PV contribution in monospace.
- **Value Bridge Strip (`NPV without options` → `− Option cost` → `+ Real option value` → `Total Project NPV`):** In the Gerhardt preset, candidates watch a strongly negative static project (**`−€90.91M`**) flip positive (**`+€8.26M`**) purely from **`+€99.17M`** of embedded downside optionality!
- **2D Heatmap View (`p_succ` vs. `r`):** Dual-boundary plot showing the **static zero-NPV contour** (without options) alongside the **shifted zero-NPV contour** (with options); the wedge between them is the exact region where ignoring real options causes management to wrongly reject a value-creating project.

#### Worked Examples (Vitest Ground Truth)
1. **Example 9 — Gerhardt Corporation Decision Tree (PDF pp. 173–174 / Curriculum pp. 165–166):**
   - *Inputs:* $CF_0 = -€500$, $r = 10\%$; `t=1`: Success (`60%`, `€750`), Failure (`40%`); `t=2 | Failure`: Alt. Product (`30%`, `€600`), Facility Sale (`30%`, `€400`), Abandoned (`40%`, `€0`).
   - *Expected Outputs:*
     - **`NPV (without options) = -500 + (0.6 × 750) / 1.10 = -€90.9091` (`-€90.91`)** → Reject.
     - **`NPV (with options) = -90.9091 + [(0.12 × 600) + (0.12 × 400)] / 1.10^2 = +€8.2645` (`+€8.26`)** → Accept.
     - Implied Real Option Value (zero option cost): **`€99.1736` (`€99.17`)**.
2. **Question Set 2 — ScolarCorp Research & Upgrade Tree (PDF pp. 175–176 / Curriculum pp. 167–168):**
   - *Inputs:* $CF_0 = -\$30$, $r = 7.5\%$; `t=1`: Upgrade (`70%`, `-$55`), Plant Sale (`30%`, `+$90`); `t=2 | Upgrade`: Success (`50%`, `+$200`), Fail (`40%`, `-$80`), Sale (`10%`, `+$100`).
   - *Expected Output:* **`NPV = -30 + (-38.5 + 27)/1.075 + (70 - 22.4 + 7)/1.075^2 = $6.5495` (`$6.549`)**.
3. **Question Set 3 — Distribution Center Timing Option (PDF p. 176 / Curriculum p. 168):**
   - *Inputs:* `NPV (with option) = $9.7M`, `NPV (without option) = $8.9M`, `Option cost = $1.8M`.
   - *Expected Output:* **`Option value = 9.7 - 8.9 + 1.8 = $2.6M`**.

---

## Learning Module 6: Capital Structure

- **PDF Pages:** 181–220 (Curriculum pp. 173–212)
- **Status:** Net-new (`0` live modules). Contains Equations (1)–(7), `D/E → w_d` target weight conversion, operating vs. financial leverage ROE shocks, MM Propositions I & II (without and with corporate taxes), and the Static Trade-Off Theory. Groups cleanly into **two cohesive visualizers**: (1) WACC, Operating Leverage & Financial Leverage Risk, and (2) Modigliani–Miller Propositions & Static Trade-Off Optimal Capital Structure.

### Visualizer 7: WACC, Operating Leverage & Financial Leverage Lab

- **Proposed `id`:** `cf-wacc-operating-financial-leverage`
- **Proposed `slug`:** `wacc-operating-financial-leverage`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap strongly justified for `ROE` or `Interest Coverage` over `(Sales Shock, Operating Leverage / Debt Ratio)`, showing the compounding distress cliff when high fixed costs collide with high debt service).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Weighted-Average Cost of Capital — Equation (1)** (PDF pp. 185–186 / Curriculum pp. 177–178):
  $$\text{WACC} = (\text{Cost of debt} \times \text{Weighting of debt}) + (\text{Cost of equity} \times \text{Weighting of equity})$$
  $$\text{WACC} = \left[(1 - \text{Tax rate}) \times \text{Pre-tax cost of debt} \times w_d\right] + (r_e \times w_e)$$
- **D/E Ratio to Debt Weight Conversion** (PDF p. 211 / Curriculum p. 203):
  $$w_d = \frac{D/E}{1 + D/E}, \qquad w_e = 1 - w_d = \frac{1}{1 + D/E}$$
- **Operating Leverage — Equation (2)** (PDF p. 193 / Curriculum p. 185):
  $$\text{Operating leverage} = \frac{\text{Fixed costs}}{\text{Total costs}}$$
- **Interest Coverage — Equation (3)** (PDF p. 195 / Curriculum p. 187):
  $$\text{Interest coverage} = \frac{\text{Profit before interest and taxes}}{\text{Interest expense}}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Debt Weight (or $D/E$ toggle) | $w_d$ | `0.00` | `0.85` | `0.05` | `0.40` | $w_e = 1 - w_d$ |
| Pre-Tax Cost of Debt | $r_d$ | `0.01` | `0.20` | `0.005` | `0.04` | Decimal (`0.04` = `4%`) |
| Cost of Equity | $r_e$ | `0.04` | `0.25` | `0.005` | `0.10` | Decimal (`0.10` = `10%`) |
| Marginal Corporate Tax Rate | $t$ | `0.00` | `0.50` | `0.01` | `0.23` | Decimal (`0.23` = `23%`) |
| Market vs. Book Equity Price | $P$ | `5` | `60` | `1` | `20` | Optional toggle for Company X market-vs-book weight shift |
| Operating Leverage (Fixed / Total) | $\text{OL}$ | `0.00` | `0.90` | `0.05` | `0.714` | `50 / 70` for `FirmFC+` preset vs. `20 / 70` for `FirmFC−` |
| Base Sales / Operating Expenses | $S,\ TC$ | `50` | `300` | `10` | `100, 70` | Used in synchronized sales-shock ROE & ICR panel |
| Sales / OI Shock | $\Delta S$ | `-0.50` | `0.50` | `0.05` | `0.00` | Mirrors `±25%` shock in both LM 6 Knowledge Checks |

#### Key Visual Intuition
- **WACC Component Bridge & Tax-Shield Bar (Top):** Horizontal stacked contribution bar splitting WACC into **After-Tax Debt Contribution** ($w_d r_d (1-t)$), **Saved Tax Shield** (dashed ghost $w_d r_d t$), and **Equity Contribution** ($w_e r_e$), paired with a toggle comparing **Book Value vs. Market Value weights** (Company X).
- **Dual Leverage ROE & Interest Coverage Fan (Bottom):** Compares `FirmFC+` vs. `FirmFC−` (operating leverage) or `Firm A` vs. `Firm B` (financial leverage) across `±50%` revenue/EBIT shocks. Clearly marks the **`ICR = 1.0x`** distress threshold (where operating income barely covers interest expense).
- **2D Heatmap View:** `(Revenue Shock, Debt Weight)` or `(Operating Leverage, Debt Weight)` grid showing **ROE** or **Interest Coverage**, exposing the stark danger quadrant combining high fixed costs with heavy debt service.

#### Worked Examples (Vitest Ground Truth)
1. **Self-Assessment Q2 — Nutry, Inc. WACC (PDF p. 183):**
   - `w_d = 0.30, w_e = 0.70, r_d = 5%, r_e = 10%, t = 20%` → **`WACC = 0.082` (`8.2%`)**.
2. **Knowledge Check — ABC Corporation WACC (PDF p. 186):**
   - `w_d = 0.40, w_e = 0.60, r_d = 4%, r_e = 10%, t = 23%` → **`WACC = 0.07232` (`7.23%`)**.
3. **Question Set 1 — XYZ Tax-Rate Sensitivity (PDF pp. 186–187):**
   - `w_d = 0.30, w_e = 0.70, r_d = 6%, r_e = 12%`: at `t = 20%`, **`WACC = 9.84%`**; at `t = 25%`, **`WACC = 9.75%`** (change **`-0.09%`**).
4. **Question Set 3–4 — Company X Book vs. Market Weights (PDF pp. 187–188):**
   - Bonds `$400k`, Book Equity `$600k` (`40,000` shares); `r_d = 5%, r_e = 10%, t = 20%`.
   - Book weights: `w_d = 0.40, w_e = 0.60`. At `$20/sh`: `w_d = 0.3333, w_e = 0.6667`. At `$25/sh` (`E = $1,000k`): `w_d = 400/1400 = 0.2857` (PDF rounds `0.29`), `w_e = 0.7143` (`0.71`) → `WACC = 0.29 × 4% + 0.71 × 10% = 8.26%` (exact unrounded: `8.2857%`).
5. **Knowledge Check — Fixed vs. Variable Cost (`FirmFC+` vs. `FirmFC−`, PDF pp. 193–195):**
   - `Rev = 100, Total Cost = 70, E = 100`. Base `ROE = 30%` for both.
   - `FirmFC+` (`FC=50, VC=20%`): `-25%` sales → `ROE = 10%`; `+25%` sales → `ROE = 50%`.
   - `FirmFC−` (`FC=20, VC=50%`): `-25%` sales → `ROE = 17.5%` (`18%`); `+25%` sales → `ROE = 42.5%` (`43%`).
6. **Knowledge Check — Financial Leverage (`Firm A` vs. `Firm B`, PDF pp. 195–197):**
   - `Assets = 100, OI = 30`. `Firm A` (`E=80, D=20, Int=2`): base `ICR = 15.0`, `ROE = 35%`; `-25%` OI → `ICR = 11.25` (`11`), `ROE = 25.63%` (`26%`); `+25%` OI → `ICR = 18.75` (`19`), `ROE = 44.38%` (`44%`).
   - `Firm B` (`E=40, D=60, Int=9`): base `ICR = 3.33`, `ROE = 52.5%` (`53%`); `-25%` OI → `ICR = 2.50`, `ROE = 33.75%` (`34%`); `+25%` OI → `ICR = 4.17` (`4.2`), `ROE = 71.25%` (`71%`).
7. **Target D/E Conversion (Gerhardt KC, PDF p. 212; Co. Z QS 2, PDF p. 214):**
   - `D/E = 0.7` → `w_d = 0.7/1.7 = 0.4118`, `w_e = 0.5882`.
   - `D/E = 1.2` → `w_d = 1.2/2.2 = 0.5455`, `w_e = 0.4545` (`45%`).

---

### Visualizer 8: Modigliani–Miller Propositions & Static Trade-Off Theory Lab

- **Proposed `id`:** `cf-mm-static-tradeoff-structure`
- **Proposed `slug`:** `mm-static-tradeoff-structure`
- **Proposed `topicSlug`:** `v3-corporate-finance`
- **Complexity:** `complex` *(coupled dual-regime MM Proposition I & II equilibrium solver, exact perpetual firm-value identity checks, optimal debt $D^*$ solver across continuous distress curves and discrete Boulder schedule, plus 3D surface).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d`, `surface-3d` *(2D heatmap and 3D surface strongly justified for `V_L(D, t)` and `V_L(D, k_{\text{distress}})`: two interacting continuous levers produce a curved arch whose optimal debt ridge $D^*(t, k)$ shifts rightward with taxes and leftward with distress cost severity).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **MM Proposition I without Taxes** (PDF p. 201 / Curriculum p. 193):
  $$V_L = V_U, \qquad V = \frac{CF_e}{r_{\text{WACC}}}$$
- **MM Proposition II without Taxes — Equation (4)** (PDF p. 201 / Curriculum p. 193):
  $$r_e = r_0 + (r_0 - r_d)\frac{D}{E}$$
- **MM Proposition I with Corporate Taxes — Equation (5)** (PDF p. 203 / Curriculum p. 195):
  $$V_L = V_U + tD$$
- **MM Proposition II with Corporate Taxes — Equation (6)** (PDF p. 204 / Curriculum p. 196):
  $$r_e = r_0 + (r_0 - r_d)(1 - t)\frac{D}{E}$$
  *(with perpetual firm value identity: $V_L = \frac{CF_e(1 - t)}{\text{WACC}} = D + E$ and $r_{\text{WACC}} = \frac{D}{V_L} r_d (1 - t) + \frac{E}{V_L} r_e$, Example 3, PDF p. 206)*
- **Static Trade-Off Theory — Equation (7)** (PDF p. 209 / Curriculum p. 201):
  $$V_L = V_U + tD - PV(\text{Costs of financial distress})$$
  *(Note: To plot Exhibit 7 continuously, parameterize $PV(\text{Costs of financial distress}) = k \cdot (D / V_U)^{\gamma}$ with $\gamma > 1$, transparently labeled as an illustrative smooth curve; provide a discrete **Boulder, Inc.** preset mode using the exact PDF table values.)*

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Pre-Tax Perpetual Cash Flow | $CF$ | `1000` | `20000` | `500` | `5000` | Gerhardt default `€5,000` |
| Unlevered Cost of Capital | $r_0$ | `0.05` | `0.20` | `0.005` | `0.10` | Dynamic bound: $r_0 > r_d + 0.005$ |
| Pre-Tax Cost of Debt | $r_d$ | `0.01` | `0.15` | `0.005` | `0.05` | Dynamic bound: $r_d < r_0 - 0.005$ |
| Corporate Tax Rate | $t$ | `0.00` | `0.50` | `0.01` | `0.25` | `t = 0` collapses Eq (5)–(6) identically to MM No-Tax |
| Debt Issued (Recap Probe) | $D$ | `0` | `35000` | `500` | `15000` | Dynamic upper bound keeps $E = V_L - D > 0$ |
| Distress Cost Scale *(smooth mode)* | $k$ | `0.00` | `0.40` | `0.01` | `0.12` | Scaled as fraction of $V_U$; `k = 0` recovers pure MM w/ tax |
| Distress Convexity *(smooth mode)* | $\gamma$ | `1.5` | `5.0` | `0.25` | `3.0` | $\gamma > 1$ ensures unique interior optimum $D^* > 0$ |
| View Regime | — | discrete | discrete | discrete | `static-tradeoff` | `'mm-no-tax'`, `'mm-tax'`, `'static-tradeoff'`, or `'boulder-discrete'` |

#### Key Visual Intuition
- **Cost of Capital Panel (mirrors Exhibits 4 & 6):** Plots $r_e(D/E)$ and $r_{\text{WACC}}(D/E)$ for **No Taxes** (solid) alongside **With Corporate Taxes** (dashed). Candidates directly see why the $(1 - t)$ factor flattens the levered cost-of-equity slope, tilting `r_WACC` downward instead of holding flat at $r_0$.
- **Firm Value & Static Trade-Off Panel (mirrors Exhibits 5 & 7):** Plots horizontal $V_U$, upward-sloping MM-with-tax line $V_U + tD$ (highlighting the **PV of Tax Shield** wedge), and the humped **Actual Firm Value** curve $V_L = V_U + tD - PV(\text{Distress})$, with a vertical marker pinning the exact **Optimal Debt $D^*$** where marginal tax shield equals marginal distress cost ($t = d\,PV(\text{Distress})/dD$).
- **2D Heatmap & 3D Surface Views (`V_L` over `(D, t)`):** Renders the arched value surface curving upward with `t` and dropping off a cliff at high `D` as distress dominates, tracing the optimal ridge curve $D^*(t)$ right across the crest.

#### Worked Examples (Vitest Ground Truth)
1. **Example 2 — Gerhardt Corporation MM without Taxes (PDF pp. 202–203 / Curriculum pp. 194–195):**
   - *Inputs:* $CF_e = €5,000$, $r_0 = 10\%$, $r_d = 5\%$, $t = 0$, issue $D = €15,000$ to buy back equity.
   - *Expected Outputs:* $V_U = V_L = €50,000$, $E = €35,000$, **`r_e = 0.10 + (0.10 - 0.05)(15000/35000) = 0.121429` (`12.143%`)**, **`WACC = 10.00%`**. Cash flow split: $CF_d = €750$, $CF_e = €4,250$, $750/0.05 + 4250/0.121429 = €50,000$.
2. **Example 3 — Gerhardt Corporation MM with Corporate Taxes (PDF pp. 205–206 / Curriculum pp. 197–198):**
   - *Inputs:* Same as Example 2, plus $t = 25\%$.
   - *Expected Outputs:* $V_U = €3,750/0.10 = €37,500$, **`V_L = 37,500 + 0.25(15,000) = €41,250`**, $E = €26,250$, **`r_e = 0.121429` (`12.143%`)** *(mathematical invariant: $(1 - 0.25) \times 15000/26250 = 15000/35000 = 3/7$, so $r_e$ matches Example 2 exactly!)*, **`WACC = 0.090909` (`9.091%`)**.
3. **Question Set 4 — Company Y No-Tax vs. Tax Cost of Equity (PDF p. 208 / Curriculum p. 200):**
   - *Inputs:* $r_0 = 10\%$, $r_d = 5.5\%$, $D/E = 0.75$, $t = 25\%$.
   - *Expected Outputs:* Without taxes **`r_e = 0.13375`** *(PDF displays `13.37%`)*; With taxes **`r_e = 0.1253125` (`12.53%`)**.
4. **Practice Problems 1–4 — Boulder, Inc. Static Trade-Off Schedule (PDF pp. 216, 218 / Curriculum pp. 208, 210):**
   - *Inputs:* Unlevered $CF = \$6\text{M}$, $V_U = \$45\text{M}$, $t = 30\%$, $r_d = 5.5\%$; discrete $PV(\text{Distress})$ for $D \in \{5, 10, 15, 20, 25, 30\}$: `[0.1, 0.2, 0.5, 1.5, 6.0, 12.0]`.
   - *Expected Outputs:*
     - Unlevered `WACC = 4.2/45 = 0.093333` (`9.33%`).
     - At `D = 15`: MM-with-tax tax shield **`+$4.5M`** (`V_L = $49.5M`); with distress **`V_L = $49.0M`**.
     - Full schedule `V_L`: `[46.4, 47.8, 49.0, 49.5, 46.5, 42.0]`.
     - **Optimal Debt: `D* = $20M`** maximizing firm value at **`$49.5M`**.
5. **Practice Problem 5 — Plover, Inc. MM with Corporate Taxes (PDF pp. 217, 219 / Curriculum pp. 209, 211):**
   - *Inputs:* Perpetual pre-tax $CF = €10\text{M}$, $V_U = €100\text{M}$, $t = 20\%$, issue $D = €35\text{M}$ at $r_d = 4.5\%$.
   - *Expected Outputs:* Unlevered `WACC = 8.0/100 = 8.0%`, **`V_L = €107.0M`**, $E = €72.0\text{M}$, **`r_e = 0.093611` (`9.36%`)**, **`WACC = 0.074766` (`7.48%`)**.
