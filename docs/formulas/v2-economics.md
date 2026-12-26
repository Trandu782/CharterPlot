# 2027 CFA Level I — Volume 2: Economics — Formula & Visualizer Manifest

- **Source PDF:** `Curriculum 2027 LV1/2027_CFA_L1V2_Econ.pdf` (278 pages, 8 Learning Modules)
- **Target `topicSlug`:** `v2-economics` *(Note: `src/curriculum/taxonomy-2027.ts` currently registers Volume 2 under `slug: 'economics'` with **0 `live` modules** and LM 1 `queued`; reconcile slug if needed when wiring registry entries.)*
- **Live Visualizer Audit (`src/curriculum/registry.ts` & `src/curriculum/taxonomy-2027.ts`):**
  - **Volume 2 (`economics`):** **0 `live` modules** (only LM 1 *The Firm and Market Structures* is listed as `queued`, with no `visualizerSlug`). All 8 Learning Modules scanned.
  - **Cross-Volume Complementarity:**
    - `qm-cashflow-additivity-arb` (V1 LM 4) covers **continuous-compounding** FX forward parity ($F_{f/d} = S_{f/d} e^{(r_f - r_d)T}$). Visualizer #8 (`ec-covered-interest-parity-forwards`) is **not** a duplicate: it implements V2 LM 8's **discrete money-market** (`Actual/360`) Covered Interest Rate Parity, pip/swap-point term structure, percentage forward premium/discount, and misquote arbitrage direction.
    - Note on `id` prefix: follows the `ec-` prefix from `.agent/skills/charterplot-visualizer/SKILL.md`.

---

## Build Batch Summary Table

The **8 cohesive visualizers** below cover every visualizable quantitative framework in Volume 2, grouped into **3 build batches** of 2–3 visualizers each.

| Batch | # | Proposed `id` | Proposed `slug` | Learning Module(s) | Recommended `supportedViews` | Complexity |
| :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| **Batch 1** | 1 | `ec-firm-cost-breakeven-shutdown` | `firm-cost-breakeven-shutdown` | LM 1 | `primary-2d` | `standard` |
| **Batch 1** | 2 | `ec-cournot-oligopoly-equilibrium` | `cournot-oligopoly-equilibrium` | LM 1 | `primary-2d`, `heatmap-2d` | `complex` |
| **Batch 1** | 3 | `ec-market-concentration-hhi` | `market-concentration-hhi` | LM 1 | `primary-2d` | `standard` |
| **Batch 2** | 4 | `ec-fiscal-multiplier-dynamics` | `fiscal-multiplier-dynamics` | LM 3 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 2** | 5 | `ec-trade-tariff-quota-welfare` | `trade-tariff-quota-welfare` | LM 6 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 3** | 6 | `ec-real-fx-quote-asymmetry` | `real-fx-quote-asymmetry` | LM 7 | `primary-2d`, `heatmap-2d` | `standard` |
| **Batch 3** | 7 | `ec-fx-cross-rate-triangular-arb` | `fx-cross-rate-triangular-arb` | LM 8 | `primary-2d` | `standard` |
| **Batch 3** | 8 | `ec-covered-interest-parity-forwards` | `covered-interest-parity-forwards` | LM 8 | `primary-2d`, `heatmap-2d` | `standard` |

**Modules with No Standalone Visualizer:**
- **LM 2 (`Understanding Business Cycles`):** Primarily qualitative/empirical survey of classical/growth cycles, credit cycles, indicators, surveys, and nowcasting. Contains one lightweight index-scoring formula (The Conference Board Diffusion Index, PDF pp. 79–80), documented inline under LM 2 below.
- **LM 4 (`Monetary Policy`):** Conceptual and institutional treatment of central bank mandates, tools, transmission channels, inflation targeting, quantitative easing, and liquidity traps. Contains one trivial linear sum ($\text{Neutral rate} = \text{Trend growth} + \text{Inflation target}$, PDF p. 134), documented inline under LM 4 below.
- **LM 5 (`Introduction to Geopolitics`):** Purely qualitative framework (state/non-state actors, globalization, IMF/World Bank/WTO, country archetypes, geopolitical risk velocity and signposts); **no quantitative formulas**.

---

## Learning Module 1: The Firm and Market Structures

- **PDF Pages:** 11–56 (Curriculum pp. 3–48)
- **Status:** Net-new (`queued` in `taxonomy-2027.ts`, no live visualizer). Contains three distinct quantitative frameworks: (1) firm revenue/cost curves, breakeven, shutdown, and economies of scale; (2) oligopoly equilibrium (Cournot, monopoly, competition, Stackelberg, Nash 2×2); and (3) industry concentration ($CR_N$ and HHI).

### Visualizer 1: Cost Curves, Profit Maximization, Breakeven & Shutdown Lab

- **Proposed `id`:** `ec-firm-cost-breakeven-shutdown`
- **Proposed `slug`:** `firm-cost-breakeven-shutdown`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(two-panel synchronized 2D curves of total $TR/TC/TVC$ and per-unit $P/AR/MR/ATC/AVC/SMC$ plus optional LRAC envelope toggle; neither heatmap nor 3D surface is justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Total Revenue — Perfect vs. Imperfect Competition** (PDF p. 14):
  $$TR = (P)(Q) \quad (\text{perfect competition: } P = AR = MR)$$
  $$P = f(Q), \qquad TR = f(Q) \times Q \quad (\text{imperfect competition: } MR < P)$$
- **Economic Profit & Profit-Maximization Condition** (PDF pp. 12, 16, 35):
  $$\pi = TR - TC, \qquad MR = MC \;\; (\text{with } SMC \text{ not falling with output})$$
- **Short-Run & Long-Run Operating Decision Rules** (Exhibit 7, PDF pp. 19–21):
  $$\text{Breakeven (LR exit threshold): } TR = TC \iff P = \min(ATC)$$
  $$\text{Operate in SR, exit in LR: } TVC \le TR < TC \iff \min(AVC) \le P < \min(ATC)$$
  $$\text{Shutdown in SR, exit in LR: } TR < TVC \iff P < \min(AVC)$$
- **Linear Imperfect-Competition Demand Parameterization** *(from WR International, Example 1, PDF pp. 19–20; paired with standard cubic short-run cost function $STC(Q) = TFC + v_1 Q - v_2 Q^2 + v_3 Q^3$ for smooth U-shaped $SMC/AVC/ATC$)*:
  $$P(Q) = a - bQ, \qquad MR(Q) = a - 2bQ$$
  $$ATC(Q) = \frac{STC(Q)}{Q} = \frac{TFC}{Q} + AVC(Q), \qquad SMC(Q) = \frac{d\,STC}{dQ}$$
- **Long-Run Equilibrium in Monopolistic Competition** (PDF p. 36):
  $$MR = MC, \qquad P_1 = C_1 \iff P_1 \times Q_1 = C_1 \times Q_1 \;\; (\pi = 0)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Market Regime | — | discrete | discrete | discrete | `perfect` | `'perfect'` ($P = MR$) or `'imperfect'` ($P = a - bQ$) |
| Market Price (Perfect) | $P$ | `10` | `200` | `1` | `90` | $P > 0$ |
| Demand Intercept (Imperfect) | $a$ | `50` | `12000` | `10` | `10000` | $a > 0$; WR International preset uses `10000` |
| Demand Slope (Imperfect) | $b$ | `0` | `50` | `0.5` | `25` | $b \ge 0$; $b = 0$ collapses to perfect competition |
| Total Fixed Cost | $TFC$ | `0` | `200000` | `100` | `1000` | $TFC \ge 0$ (sunk in SR) |
| Linear Variable Cost Coeff. | $v_1$ | `10` | `10000` | `10` | `80` | $v_1 > 0$ |
| Quadratic Variable Cost Coeff. | $v_2$ | `0` | `5` | `0.05` | `1.2` | Keeps $AVC(Q)$ U-shaped: $v_2^2 < 3 v_1 v_3$ ensures $SMC(Q) > 0$ |
| Cubic Variable Cost Coeff. | $v_3$ | `0.001` | `0.2` | `0.001` | `0.01` | $v_3 > 0$ (diminishing marginal returns) |
| Selected Output (Decision Probe) | $Q$ | `0` | `200` | `1` | `60` | $Q \ge 0$ |

#### Key Visual Intuition
- **Per-Unit Panel (Top, mirrors Exhibits 2, 4, 5):** Plots $ATC$, $AVC$, and $SMC$ with exact markers for the **Breakeven Point** ($\min ATC$, $P_1$) and **Shutdown Point** ($\min AVC$, $P_2$). Three horizontal price bands clearly tint the regions: green ($\pi > 0$), amber ($TVC \le TR < TC$, operate in SR / exit in LR), and red ($TR < TVC$, shut down in SR).
- **Total Revenue vs. Cost Panel (Bottom):** Plots $TR(Q)$, $TC(Q)$, $TVC(Q)$, and horizontal $TFC$. Shaded profit lens sits strictly between lower and upper breakeven quantities ($Q = 40$ to $Q = 80$ in WR International), peaking vertically where $MR = SMC$ (rising branch).
- **Scale Regime Toggle:** Overlays envelope $LRAC$ curve constructed from short-run plant curves ($SATC_1 \dots SATC_6$, Exhibits 9–11), highlighting **Economies of Scale** (negative slope), **Minimum Efficient Scale** (global minimum), and **Diseconomies of Scale** (positive slope).

#### Worked Examples (Vitest Ground Truth)
1. **Example 1 — WR International Discrete Table (Exhibit 6, PDF pp. 19–20):**
   - *Inputs:* $P(Q) = 10{,}000 - 25Q$; discrete $TC$ schedule at $Q \in \{0, 10, \dots, 100\}$: `[100000, 170000, 240000, 300000, 360000, 420000, 480000, 550000, 640000, 710000, 800000]`.
   - *Expected Outputs:*
     - Initial breakeven: $Q = 40$ ($TR = TC = 360{,}000$, $\pi = 0$).
     - Upper breakeven: $Q = 80$ ($TR = TC = 640{,}000$, $\pi = 0$).
     - Region of profitability: $40 < Q < 80$.
     - Maximum economic profit: $\pi = 30{,}000$ at $Q = 60$ ($P = 8{,}500$, $TR = 510{,}000$, $TC = 480{,}000$).
     - Zero-output loss: $-100{,}000$ ($= -TFC$).
2. **Example 2 — London-Based Business Shutdown Decision (PDF p. 21):**
   - *Inputs:* $TFC = \text{GBP } 1{,}000{,}000$, $TVC = \text{GBP } 1{,}500{,}000$, $TC = \text{GBP } 2{,}500{,}000$.
   - *Case A:* $TR = \text{GBP } 2{,}000{,}000 \implies \text{Net loss} = \text{GBP } 500{,}000 < TFC$ → **Operate in SR**, **Exit in LR**.
   - *Case B:* $TR = \text{GBP } 1{,}300{,}000 \implies \text{Net loss} = \text{GBP } 1{,}200{,}000 > TFC$ → **Shut down in SR** (saves `GBP 200,000` vs. continuing), **Exit in LR**.
3. **Practice Problem 4 (PDF pp. 53, 56):**
   - *Inputs:* $TVC = \$4.0\text{M}$, $TFC = \$3.0\text{M}$.
   - *Expected Output:* Minimum long-run stay-in-market $TR = \$7.0\text{M}$.

---

### Visualizer 2: Oligopoly Equilibrium — Cournot, Competition, Monopoly & Nash 2×2

- **Proposed `id`:** `ec-cournot-oligopoly-equilibrium`
- **Proposed `slug`:** `cournot-oligopoly-equilibrium`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `complex` *(simultaneous reaction-function intersection, $N$-firm convergence, optional sequential Stackelberg backward induction, and 2×2 Nash pure-strategy equilibrium solver).*
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for Firm 1 profit $\pi_1(q_1, q_2)$ or joint profit $\pi_1 + \pi_2$ over strategy space $(q_1, q_2)$, visually revealing the Cournot intersection vs. the collusive/monopoly ridge and Stackelberg leader shift; `surface-3d` optional/deferred).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Market Demand & Duopoly Revenue** (PDF p. 40):
  $$Q_D = a - \frac{P}{b} \iff P = a - bQ_D = a - b(q_1 + q_2)$$
  $$TR_1 = P q_1 = (a - b q_1 - b q_2) q_1, \qquad TR_2 = P q_2 = (a - b q_2 - b q_1) q_2$$
- **Cournot Best-Response (Reaction) Functions** ($MR_i = MC$, PDF p. 40):
  $$a - 2b q_1 - b q_2 = MC \implies q_1^*(q_2) = \frac{a - MC - b q_2}{2b}$$
  $$a - b q_1 - 2b q_2 = MC \implies q_2^*(q_1) = \frac{a - MC - b q_1}{2b}$$
- **Symmetric $N$-Firm Cournot Equilibrium** *(generalizes PDF pp. 40–42 observation that increasing $N$ moves equilibrium toward competition)*:
  $$q_i^* = \frac{a - MC}{b(N + 1)}, \qquad Q_{\text{Cournot}} = \frac{N(a - MC)}{b(N + 1)}, \qquad P_{\text{Cournot}} = \frac{a + N \cdot MC}{N + 1}$$
- **Perfect Competition & Monopoly Benchmarks** (PDF p. 41):
  $$P_C = MR_C = MC \implies Q_C = \frac{a - MC}{b}, \qquad P_C = MC$$
  $$MR_M = MC \implies a - 2b Q_M = MC \implies Q_M = \frac{a - MC}{2b}, \qquad P_M = \frac{a + MC}{2}$$
- **Stackelberg First-Mover Extension** *(described qualitatively on PDF p. 44; linear exact solution for interactive comparison)*:
  $$q_L^* = \frac{a - MC}{2b}, \qquad q_F^* = \frac{a - MC}{4b}, \qquad Q_S = \frac{3(a - MC)}{4b}, \qquad P_S = \frac{a + 3 \cdot MC}{4}$$
- **Nash Equilibrium Condition (2×2 Non-Cooperative Game)** (Exhibit 19, PDF pp. 42–43):
  $$\pi_1(s_1^*, s_2^*) \ge \pi_1(s_1, s_2^*) \;\;\forall s_1, \qquad \pi_2(s_1^*, s_2^*) \ge \pi_2(s_1^*, s_2) \;\;\forall s_2$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Demand Intercept | $a$ | `100` | `1000` | `10` | `450` | Must satisfy $a > MC$ |
| Demand Slope | $b$ | `0.25` | `5.0` | `0.25` | `1.0` | $b > 0$ |
| Constant Marginal Cost | $MC$ | `0` | `400` | `5` | `30` | $0 \le MC < a$ (dynamic upper bound: $a - 10$) |
| Number of Firms (Convergence) | $N$ | `1` | `20` | `1` | `2` | Integer $N \ge 1$ ($N=1$ monopoly, $N=2$ duopoly, $N \to \infty$ competition) |
| Model Mode | — | discrete | discrete | discrete | `cournot` | `'cournot'`, `'stackelberg'`, or `'nash-2x2'` |
| Payoff Matrix Cells (Nash 2×2) | $\pi_{ij}$ | `-200` | `1000` | `10` | Exhibit 19 | ArcCo/BatCo defaults: LL `(50, 70)`, LH `(80, 0)`, HL `(300, 350)`, HH `(500, 300)` |

#### Key Visual Intuition
- **Price–Quantity Demand Panel (mirrors Exhibit 18):** Linear market demand curve $P = a - bQ$ with horizontal $MC$ line and three exact markers ordered strictly left-to-right: Monopoly $(Q_M, P_M)$, Cournot $(Q_{\text{Cournot}}, P_{\text{Cournot}})$, and Competition $(Q_C, P_C)$. Sliding $N$ from $1 \to 20$ animates the Cournot dot marching smoothly down the demand curve toward $(Q_C, P_C)$ — the visual foundation of antitrust policy noted on PDF p. 42.
- **Reaction-Curve / Phase Plot ($q_1$ vs. $q_2$):** Draws Firm 1 and Firm 2 linear best-response lines intersecting at the Cournot Nash point $(140, 140)$, alongside the collusive contract line $q_1 + q_2 = Q_M$ and the Stackelberg leader point $(210, 105)$ illustrating the first-mover advantage.
- **Interactive 2×2 Nash Matrix View:** Highlights each player's best-response payoffs, flags strictly dominant strategies, identifies pure Nash equilibrium cell(s), and calculates the minimum side-payment transfer needed for collusion (e.g., ArcCo sharing at least `51` of `500` with BatCo).

#### Worked Examples (Vitest Ground Truth)
1. **Cournot Duopoly, Monopoly & Competition (PDF pp. 40–41, Exhibit 18):**
   - *Inputs:* $Q_D = 450 - P$ ($a = 450$, $b = 1$), $MC = 30$, $N = 2$.
   - *Expected Outputs:*
     - Cournot ($N=2$): $q_1 = 140$, $q_2 = 140$, $Q = 280$, $P_{\text{Cournot}} = 170$ ($\pi_1 = \pi_2 = 19{,}600$).
     - Perfect Competition ($N \to \infty$): $Q_C = 420$, $P_C = 30$ ($\pi = 0$).
     - Monopoly ($N=1$): $Q_M = 210$, $P_M = 240$ ($\pi_M = 44{,}100$).
     - Stackelberg check (derived from PDF p. 44 model): $q_L = 210$, $q_F = 105$, $Q_S = 315$, $P_S = 135$.
2. **Exhibit 19 — ArcCo vs. BatCo Nash Equilibrium (PDF pp. 42–43):**
   - *Inputs:* Payoffs `(ArcCo, BatCo)` — `(Low, Low) = (50, 70)`, `(Low, High) = (80, 0)`, `(High, Low) = (300, 350)`, `(High, High) = (500, 300)`.
   - *Expected Outputs:*
     - Unique pure Nash Equilibrium: **`(ArcCo: High, BatCo: Low)`** with payoffs `(300, 350)` (joint profit `650`).
     - Joint-profit-maximizing outcome: `(High, High)` with joint profit `800`.
     - Minimum collusion side-payment from ArcCo to BatCo: `51` (integer strictly above `350 - 300 = 50`).

---

### Visualizer 3: Market Concentration Ratio ($CR_N$), HHI & Merger Impact Lab

- **Proposed `id`:** `ec-market-concentration-hhi`
- **Proposed `slug`:** `market-concentration-hhi`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(side-by-side ranked market-share bars, squared-share HHI contribution bars, and pre- vs. post-merger delta bars; heatmap/3D not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **$N$-Firm Concentration Ratio** (PDF p. 50):
  $$CR_N = \sum_{i=1}^{N} s_i \qquad \left(s_i = \frac{\text{Sales}_i}{\sum_{j=1}^{M} \text{Sales}_j}\right)$$
- **Herfindahl–Hirschman Index ($N$-Firm & Full Industry)** (PDF p. 51):
  $$\text{HHI}_N = \sum_{i=1}^{N} s_i^2 \qquad \left(0 < \text{HHI} \le 1,\; s_i \in [0, 1]\right)$$
- **Equal-Share Benchmark / Effective Number of Firms** (PDF p. 51):
  $$\text{HHI}_{\text{equal}} = \frac{1}{M} \iff M_{\text{eff}} = \frac{1}{\text{HHI}}$$
- **Two-Firm Horizontal Merger Jump** *(exact algebraic consequence of PDF p. 51 merger box)*:
  $$(s_i + s_j)^2 - (s_i^2 + s_j^2) = 2 s_i s_j = \Delta \text{HHI}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Firm 1–6 Sales / Shares | $s_i$ | `0` | `100` | `0.5` | `35, 25, 20, 10, 2.5, 2.5, 2.5, 2.5` | Auto-normalized or entered in sales units; $\sum s_i = 100\%$ |
| Top-$N$ Cutoff | $N$ | `1` | `8` | `1` | `3` | Integer $1 \le N \le M$ |
| Merge Firm A | $i$ | `1` | `8` | `1` | `1` | Discrete selector ($i \ne j$) |
| Merge Firm B | $j$ | `1` | `8` | `1` | `2` | Discrete selector ($j \ne i$) |
| Measurement Mode | — | discrete | discrete | discrete | `top-n` | `'top-n'` (matches CFA text) or `'full'` |

#### Key Visual Intuition
- **Linear vs. Quadratic Weighting Comparison:** Side-by-side stacked horizontal bars show firm shares ($s_i$, summing to $CR_N$) next to squared shares ($s_i^2$, summing to $\text{HHI}_N$), visually exposing why squaring heavily amplifies dominant firms.
- **Pre- vs. Post-Merger Callout:** Toggling a merger between the top two firms shows $CR_3$ nudging mildly (`80% → 90%`) while $\text{HHI}_3$ explodes (`0.225 → 0.410`, driven by the $2 s_1 s_2$ cross-term shaded distinctly on the bar), plus an equal-firm-equivalent ruler ($M_{\text{eff}} = 1/\text{HHI}$).

#### Worked Examples (Vitest Ground Truth)
1. **Merger Box Example — 8 Producers (PDF pp. 50–51):**
   - *Inputs:* Shares `[35%, 25%, 20%, 10%, 2.5%, 2.5%, 2.5%, 2.5%]`.
   - *Pre-Merger:* $CR_3 = 80\%$, $CR_4 = 90\%$, top-3 $\text{HHI}_3 = 0.35^2 + 0.25^2 + 0.20^2 = 0.225$ (full-market $\text{HHI} = 0.2375$).
   - *Post-Merger (#1 + #2 = `60%`):* $CR_3 = 90\%$, $CR_4 = 92.5\%$, top-3 $\text{HHI}_3 = 0.60^2 + 0.20^2 + 0.10^2 = 0.410$ (full-market $\text{HHI} = 0.4125$, exact $\Delta \text{HHI} = 2(0.35)(0.25) = 0.175$).
2. **Example 4 — 10 Equal Suppliers (PDF p. 51):**
   - *Inputs:* 10 firms, `10%` each, $N = 4$.
   - *Expected Outputs:* $CR_4 = 40\%$, $\text{HHI}_4 = 0.10^2 \times 4 = 0.04$ (full-market $\text{HHI} = 0.10 = 1/10$).
3. **Question Set Q1–Q3 (PDF pp. 51–52):**
   - *Q1–Q2 Inputs:* Sales (EUR millions) `[300, 250, 200, 150, 100, 50]` (total `1,050`) → $CR_4 = 900/1050 = 85.71\% \approx 86\%$.
   - *Q3 Inputs:* Shares `[35%, 25%, 20%, 10%, 10%]` → $\text{HHI}_3 = 0.225$.

---

## Learning Module 2: Understanding Business Cycles

- **PDF Pages:** 57–86 (Curriculum pp. 49–78)
- **Visualizable Quantitative Formulas:** **No standalone visualizer justified.** LM 2 is a qualitative and empirical survey of classical vs. growth vs. growth-rate cycles, credit cycles, employment/capex/inventory dynamics, leading/coincident/lagging indicators, surveys (PMI, Tankan), and GDPNow nowcasting.
- **Lightweight Formula Recorded for Reference — The Conference Board Diffusion Index (PDF pp. 79–80):**
  - Scoring rule per constituent $i$ of $K$ indicators:
    $$v_i = \begin{cases} 1.0 & \Delta_i > +0.05\% \\ 0.5 & |\Delta_i| \le 0.05\% \\ 0 & \Delta_i < -0.05\% \end{cases}, \qquad \text{Diffusion Index} = \frac{100}{K} \sum_{i=1}^{K} v_i$$
  - *Worked Example (PDF pp. 79–80, $K = 4$):*
    - Month 1: `[+2.0%, +1.0%, 0%, -0.6%]` → `(1.0 + 1.0 + 0.5 + 0) / 4 × 100 = 62.5`.
    - Month 2: `[-0.8%, +0.5%, +0.5%, +3.5%]` → `(0 + 1.0 + 1.0 + 1.0) / 4 × 100 = 75.0` (`+20.0%` change).

---

## Learning Module 3: Fiscal Policy

- **PDF Pages:** 87–112 (Curriculum pp. 79–104)
- **Status:** Net-new (no live visualizer).

### Visualizer 4: Fiscal Multiplier, Geometric Spending Rounds & Balanced-Budget Impact

- **Proposed `id`:** `ec-fiscal-multiplier-dynamics`
- **Proposed `slug`:** `fiscal-multiplier-dynamics`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for fiscal multiplier $k_G = 1/[1 - c(1-t)]$ over the interacting pair $(c, t)$, displaying the sharp hyperbolic blow-up as $c \to 1$ and $t \to 0$; `surface-3d` not needed).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Government Budget Balance (Net Impact on AD)** (PDF p. 104):
  $$G - T + B = \text{Budget surplus OR deficit}$$
  *(Note: As printed on PDF p. 104; mathematically, positive $G - T + B$ represents net fiscal stimulus / budget deficit, while negative represents a budget surplus.)*
- **Disposable Income & Proportional Net Taxes** (PDF p. 104):
  $$YD = Y - NT = (1 - t)Y$$
- **Marginal Propensity to Consume & Save** (PDF p. 104):
  $$c = \frac{\Delta C}{\Delta YD}, \qquad s = 1 - c, \qquad c + s = 1$$
- **Simple Multiplier (No Income Tax)** (PDF p. 104):
  $$\text{Multiplier} = \frac{1}{1 - c}$$
- **Fiscal Multiplier (With Proportional Net Tax Rate $t$)** (PDF p. 105):
  $$\text{Fiscal multiplier} = \frac{1}{1 - c(1 - t)}$$
- **Geometric Spending Rounds & Cumulative Output Impact** (PDF pp. 104–105):
  $$\Delta Y_n = \left[c(1 - t)\right]^n \Delta G, \qquad \Delta Y_{\text{total}} = \sum_{n=0}^{\infty} \left[c(1 - t)\right]^n \Delta G = \frac{\Delta G}{1 - c(1 - t)}$$
- **Balanced Budget Initial Impulse vs. Full Balanced-Budget Multiplier** (PDF p. 105):
  $$\Delta AD_0 = \Delta G - c\,\Delta T = (1 - c)\Delta G \quad (\text{when } \Delta G = \Delta T), \qquad k_{\text{BB}} = 1$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Marginal Propensity to Consume | $c$ | `0.10` | `0.95` | `0.01` | `0.90` | $0 < c < 1$ (prevents singularity at $c = 1, t = 0$) |
| Net Tax Rate | $t$ | `0.00` | `0.60` | `0.01` | `0.20` | $0 \le t < 1$ |
| Fiscal Spending Impulse | $\Delta G$ | `-50` | `50` | `1` | `1` | Currency billions (`USD`) |
| Number of Rounds Shown | $N$ | `4` | `20` | `1` | `12` | Integer; cumulative curve converges to asymptote |
| Policy Package Toggle | — | discrete | discrete | discrete | `spending` | `'spending'` (debt-financed $\Delta G$) or `'balanced-budget'` ($\Delta G = \Delta T$) |

#### Key Visual Intuition
- **Decaying Geometric Bars + Cumulative S-Curve Convergence:** Plots round-by-round induced spending $\Delta Y_n = [c(1-t)]^n \Delta G$ (bars) alongside cumulative GDP expansion approaching the dashed horizontal asymptote $\Delta G / [1 - c(1-t)]$.
- **Tax Leak Comparison:** Overlays the **No-Tax** upper curve ($1/(1-c)$) against the **With-Tax** curve ($1/[1-c(1-t)]$) so users immediately see how automatic stabilizer taxes flatten each round and cut the multiplier from `10.0×` down to `3.57×`.
- **Heatmap ($c$ vs. $t$):** Shows iso-multiplier contours exploding sharply in the high-$c$, low-$t$ corner.

#### Worked Examples (Vitest Ground Truth)
1. **Exhibit 10 — MPC, MPS & Simple Multiplier (PDF p. 104):**
   - *Inputs:* Income `USD 100`, Income Tax `USD 20` ($t = 0.20$), Disposable Income `USD 80`, Consumption `USD 72`, Saving `USD 8`.
   - *Expected Outputs:* $c = 72/80 = 0.90$, $s = 1 - 0.90 = 0.10$, Simple no-tax multiplier $= 1/(1 - 0.90) = 10.00$.
2. **Tax-Adjusted Fiscal Multiplier (PDF p. 105):**
   - *Inputs:* $c = 0.90$, $t = 0.20$, $\Delta G = \text{USD } 1\text{B}$.
   - *Expected Outputs:* Common ratio $c(1 - t) = 0.72$, Fiscal multiplier $= 1/(1 - 0.72) = 1/0.28 = 3.5714 \approx 3.57$, Total output rise $= \text{USD } 3.57\text{B}$.
3. **Balanced-Budget Initial Impulse (PDF p. 105):**
   - *Inputs:* Initial $Y = 1{,}000$, $C = 900$, $I = 100$, $\Delta G = 200$, $\Delta T = 200$ ($t = 0.20$), $c = 0.90$.
   - *Expected Outputs:* Consumption drop $= 0.90 \times 200 = \text{USD } 180$; initial net AD impulse $= 200 - 180 = \text{USD } 20$. Full endogenous balanced-budget multiplier $= 1.0$.

---

## Learning Module 4: Monetary Policy

- **PDF Pages:** 113–148 (Curriculum pp. 105–140)
- **Visualizable Quantitative Formulas:** **No standalone visualizer justified.** LM 4 is conceptual/institutional (roles of central banks, OMOs, reserve requirements, policy transmission, inflation targeting, central bank independence/credibility/transparency, QE, deflation, and liquidity trap).
- **Trivial Formula Recorded for Reference — Neutral Policy Rate (PDF p. 134):**
  $$\text{Neutral rate} = \text{Trend growth} + \text{Inflation target}$$
  - *Worked Example (PDF p. 134):* `Trend growth = 2.5%`, `Inflation target = 2.0%` → `Neutral rate = 4.5%` (policy rate `> 4.5%` is contractionary; `< 4.5%` is expansionary).

---

## Learning Module 5: Introduction to Geopolitics

- **PDF Pages:** 149–200 (Curriculum pp. 141–192)
- **Visualizable Quantitative Formulas:** **No visualizable formulas.** Purely qualitative reading covering state/non-state actors, political cooperation, globalization motivations/costs, IMF/World Bank/WTO mandates, country behavior archetypes, tools of geopolitics, and qualitative geopolitical risk assessment (event/exogenous/thematic risk velocity, likelihood, impact, signposts).

---

## Learning Module 6: International Trade

- **PDF Pages:** 201–220 (Curriculum pp. 193–212)
- **Status:** Net-new (no live visualizer).

### Visualizer 5: Tariffs, Import Quotas, VERs & Welfare Decomposition (Small Country)

- **Proposed `id`:** `ec-trade-tariff-quota-welfare`
- **Proposed `slug`:** `trade-tariff-quota-welfare`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for Deadweight Loss $B + D$ or net national welfare loss across tariff rate $\tau$ vs. domestic demand/supply slope, showing the quadratic $t^2$ acceleration of DWL; `surface-3d` not needed).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Domestic Linear Supply & Demand and Post-Tariff Price** (Exhibit 1, PDF pp. 206–207):
  $$P_t = P^* + t = P^*(1 + \tau)$$
  $$Q_1 = Q_S(P^*), \quad Q_2 = Q_S(P_t), \quad Q_3 = Q_D(P_t), \quad Q_4 = Q_D(P^*)$$
  $$\text{Imports}_{\text{free}} = Q_4 - Q_1, \qquad \text{Imports}_{\text{restricted}} = Q_3 - Q_2$$
- **Welfare Area Decomposition — Small Country** (Exhibit 2, PDF pp. 207–209):
  $$\text{Area } A = \Delta PS = t\,Q_1 + \frac{1}{2} t(Q_2 - Q_1)$$
  $$\text{Area } B = \frac{1}{2} t(Q_2 - Q_1) \quad (\text{production inefficiency DWL})$$
  $$\text{Area } C = t(Q_3 - Q_2) \quad (\text{tariff revenue or quota/VER rent})$$
  $$\text{Area } D = \frac{1}{2} t(Q_4 - Q_3) \quad (\text{consumption inefficiency DWL})$$
  $$\Delta CS = -(A + B + C + D)$$
  $$\text{Net National Welfare} = \begin{cases} -(B + D) & \text{Tariff or auctioned import quota} \\ -(B + C + D) & \text{Foreign-captured quota rent or VER} \end{cases}$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| World Price | $P^*$ | `1` | `20` | `0.25` | `5.00` | $P^* > 0$, strictly below autarky equilibrium price $P_{\text{autarky}}$ |
| Ad-Valorem Tariff Rate | $\tau$ | `0` | `0.80` | `0.01` | `0.20` | $P_t = P^*(1+\tau)$ clamped at autarky price (prohibitive tariff, imports $= 0$) |
| Supply Slope (per 1,000 tons) | $b_S$ | `0.02` | `0.15` | `0.005` | `0.05` | Implies $Q_2 - Q_1 = t / b_S$; default `0.05` = `$1 / 20k tons` |
| Demand Slope (per 1,000 tons) | $b_D$ | `0.01` | `0.12` | `0.005` | `0.0333` | Implies $Q_4 - Q_3 = t / b_D$; default `1/30` = `$1 / 30k tons` |
| Policy Instrument | — | discrete | discrete | discrete | `tariff` | `'tariff'`, `'quota-auctioned'`, `'quota-foreign'`, or `'ver'` |

#### Key Visual Intuition
- **Interactive Welfare-Triangle Diagram (mirrors Exhibit 1):** Renders domestic supply, domestic demand, world price $P^*$, and restricted price $P_t$, with crisp non-overlapping fills for Areas **A** ($\Delta PS$), **B** (production DWL), **C** (revenue/rent — flips color & sign between domestic government gain vs. foreign rent leakage when switching to foreign-captured quota/VER), and **D** (consumption DWL).
- **Prohibitive Tariff Guard:** As tariff rate rises until $Q_2 = Q_3$, Area $C$ follows a **Laffer-like inverted parabola** (peaking at half the prohibitive tariff) while Deadweight Loss $B + D$ grows **quadratically** ($t^2$).

#### Worked Example (Vitest Ground Truth)
1. **Example 1 — South Africa Paper Tariff (PDF p. 208):**
   - *Inputs:* $P^* = \text{USD } 5.00/\text{ton}$, $\tau = 20\%$ ($t = \text{USD } 1.00$, $P_t = \text{USD } 6.00$), $Q_1 = 110{,}000$, $Q_2 = 130{,}000$, $Q_3 = 170{,}000$, $Q_4 = 200{,}000$.
   - *Implied Linear Curves:* Supply $P = -0.5 + Q_S/20{,}000$; Demand $P = \frac{35}{3} - Q_D/30{,}000$.
   - *Expected Outputs:*
     - Loss in consumer surplus ($\Delta CS$): `−USD 185,000` ($A + B + C + D$).
     - Gain in producer surplus ($A$): `+USD 120,000`.
     - Government tariff revenue ($C$): `+USD 40,000` (`40,000` tons imported).
     - Deadweight loss: $B = \text{USD } 10{,}000$, $D = \text{USD } 15{,}000$, Total $B + D = \text{USD } 25{,}000$.
     - Net welfare under foreign-captured quota / VER: `−(B + C + D) = −USD 65,000`.

---

## Learning Module 7: Capital Flows and the FX Market

- **PDF Pages:** 221–258 (Curriculum pp. 213–250)
- **Status:** Net-new (no live visualizer).

### Visualizer 6: Real Exchange Rate, Quote Inversion Asymmetry, Bid/Offer & Twin Deficits

- **Proposed `id`:** `ec-real-fx-quote-asymmetry`
- **Proposed `slug`:** `real-fx-quote-asymmetry`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for exact real exchange rate change $\%\Delta R_{d/f}$ across nominal change $\%\Delta S_{d/f}$ vs. inflation differential $\%\Delta P_f - \%\Delta P_d$, exposing where the linear approximation error grows large; `surface-3d` not needed).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Real Exchange Rate Level (`d/f` convention)** (PDF p. 225):
  $$\text{Real exchange rate}_{(d/f)} = \frac{S_{d/f} P_f}{P_d} = S_{d/f} \times \left(\frac{P_f}{P_d}\right)$$
- **Exact vs. Approximate Change in Real Exchange Rate** (PDF pp. 225–226, 228):
  $$\left(1 + \frac{\Delta S_{d/f}}{S_{d/f}}\right) \times \frac{\left(1 + \frac{\Delta P_f}{P_f}\right)}{\left(1 + \frac{\Delta P_d}{P_d}\right)} - 1 \approx \%\Delta S_{d/f} + \%\Delta P_f - \%\Delta P_d$$
- **Reciprocal Currency Appreciation / Depreciation Asymmetry** (PDF pp. 238, 257):
  $$\%\Delta S_{d/f} = \frac{S_{d/f,1}}{S_{d/f,0}} - 1, \qquad \%\Delta S_{f/d} = \frac{1 / S_{d/f,1}}{1 / S_{d/f,0}} - 1 = \frac{1}{1 + \%\Delta S_{d/f}} - 1$$
- **Bid/Offer Quote Inversion** (Example 3 Q2, PDF pp. 238–239):
  $$\text{Bid}_{f/d} = \frac{1}{\text{Offer}_{d/f}}, \qquad \text{Offer}_{f/d} = \frac{1}{\text{Bid}_{d/f}} \qquad (\text{always } \text{Bid} < \text{Offer})$$
- **External Trade Balance (Twin Deficits) Identity** (PDF p. 251):
  $$X - M = (S - I) + (T - G)$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Initial Nominal Spot Rate ($d/f$) | $S_{d/f,0}$ | `0.01` | `200` | `0.001` | `1.1500` | $S > 0$ |
| Nominal Spot Change ($d/f$) | $\%\Delta S_{d/f}$ | `-0.50` | `1.00` | `0.005` | `0.10` | Must satisfy $\%\Delta S > -1$ |
| Foreign Inflation | $\%\Delta P_f$ | `-0.05` | `0.40` | `0.0025` | `0.05` | $\%\Delta P_f > -1$ |
| Domestic Inflation | $\%\Delta P_d$ | `-0.05` | `0.40` | `0.0025` | `0.02` | $\%\Delta P_d > -1$ |
| Dealer Bid ($d/f$) | $\text{Bid}_{d/f}$ | `0.01` | `200` | `0.0001` | `18.8580` | $\text{Bid} > 0$ |
| Bid–Offer Spread | $\text{spread}$ | `0` | `0.05` | `0.0001` | `0.0020` | Enforces $\text{Offer}_{d/f} = \text{Bid}_{d/f} + \text{spread} > \text{Bid}_{d/f}$ |
| Private Balance ($S - I$, % GDP) | $S - I$ | `-15` | `15` | `0.5` | `2.0` | Macroeconomic identity panel |
| Fiscal Balance ($T - G$, % GDP) | $T - G$ | `-15` | `15` | `0.5` | `-5.0` | $X - M$ auto-computed as sum |

#### Key Visual Intuition
- **Exact vs. Linear-Approximation Decomposition Bars:** Breaks $\%\Delta R_{d/f}$ into nominal FX, foreign CPI, domestic CPI, and cross-product residual, flagging purchasing-power gain (falling $R_{d/f}$) vs. loss (rising $R_{d/f}$).
- **Convex Inversion Curve ($\%\Delta(1/S)$ vs. $\%\Delta S$):** Plots the hyperbola $\frac{1}{1+x} - 1$ against the naive symmetric line $-x$, visually explaining why a `-50%` drop requires a `+100%` rebound and why `+4.35%` EUR matches `-4.17%` USD.
- **Bid/Offer Flip & Twin-Deficits Balance Bar:** Compact sub-panel flips `Bid/Offer` diagonally across the fraction bar (showing why the reciprocal always preserves `Bid < Offer`) and visualizes $X - M = (S - I) + (T - G)$ as opposing stacked bars.

#### Worked Examples (Vitest Ground Truth)
1. **GBP/EUR Real Exchange Rate (PDF p. 225):**
   - *Inputs:* $\%\Delta S_{\text{GBP/EUR}} = +10\%$, $\%\Delta P_f = +5\%$, $\%\Delta P_d = +2\%$.
   - *Expected Outputs:* Exact $= 1.10 \times \frac{1.05}{1.02} - 1 = +13.2353\%$ (`+13.24%`); Linear approx $= +13.00\%$.
2. **INR/USD Real Exchange Rate 2018 (PDF p. 226):**
   - *Inputs:* $\%\Delta S_{\text{INR/USD}} = +6.7\%$, $\%\Delta P_{\text{US}} = +2.5\%$, $\%\Delta P_{\text{India}} = +4.7\%$.
   - *Expected Outputs:* Linear approx $= +4.5\%$; Exact $= +4.458\%$ (`+4.46%`).
3. **Example 1 Q6 — AUD/HKD Purchasing Power (PDF pp. 227–228):**
   - *Inputs:* $\%\Delta S_{\text{AUD/HKD}} = +5\%$, $\%\Delta P_{\text{HKD}} = +5\%$, $\%\Delta P_{\text{AUD}} = +2\%$.
   - *Expected Outputs:* Linear approx $= +8\%$ (exact $+8.09\%$); relative purchasing power of AUD-denominated income declines by ~`8%`.
4. **USD/EUR Quote Inversion Asymmetry (PDF p. 238):**
   - *Inputs:* $S_0 = 1.1500 \to S_1 = 1.2000$ (`USD/EUR`).
   - *Expected Outputs:* EUR appreciates `+4.35%`; USD depreciates `−4.17%`.
5. **Example 3 Q2 — MXN/USD Two-Sided Quote Inversion (PDF pp. 238–239):**
   - *Inputs:* `18.8580–18.8600 MXN/USD`.
   - *Expected Outputs:* `0.05302–0.05303 USD/MXN` (`1/18.8600 = 0.05302`, `1/18.8580 = 0.05303`).
6. **Practice Problem 3 (PDF pp. 256–257):**
   - *Inputs:* CHF depreciates `−12%` vs. GBP → GBP appreciates `1/(1 - 0.12) - 1 = +13.64%`.

---

## Learning Module 8: Exchange Rate Calculations

- **PDF Pages:** 259–274 (Curriculum pp. 251–266)
- **Status:** Net-new (no live visualizer). Contains two distinct quantitative engines: (1) cross-rates & triangular arbitrage, and (2) covered interest rate parity & forward points term structure.

### Visualizer 7: FX Cross-Rate Calculator & Triangular Arbitrage Loop

- **Proposed `id`:** `ec-fx-cross-rate-triangular-arb`
- **Proposed `slug`:** `fx-cross-rate-triangular-arb`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d` *(3-node currency triangle diagram with animated/directional arbitrage arrows + implied vs. quoted cross-rate profit bar; heatmap/3D not justified).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **Direct Multiplication Cross-Rate** (PDF p. 260):
  $$\frac{\text{CAD}}{\text{USD}} \times \frac{\text{USD}}{\text{EUR}} = \frac{\text{CAD}}{\text{EUR}}$$
- **Inversion Cross-Rate** (PDF pp. 260, 262):
  $$\left(\frac{\text{CAD}}{\text{USD}}\right)^{-1} \times \frac{\text{JPY}}{\text{USD}} = \frac{\text{USD}}{\text{CAD}} \times \frac{\text{JPY}}{\text{USD}} = \frac{\text{JPY}}{\text{CAD}}$$
- **Triangular Arbitrage Profit** (PDF pp. 261, 274):
  $$\text{Arb Profit} = N_{\text{base}} \times \left| Q_{\text{dealer}} - Q_{\text{implied}} \right| \quad (\text{in price currency units})$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Quote Mode | — | discrete | discrete | discrete | `invert` | `'multiply'` ($C/B \times B/A$) or `'invert'` ($(A/B)^{-1} \times C/B$) |
| Leg 1 Spot Rate | $S_1$ | `0.001` | `300` | `0.0001` | `1.3020` | $S_1 > 0$ (`CAD/USD` default) |
| Leg 2 Spot Rate | $S_2$ | `0.001` | `300` | `0.01` | `111.94` | $S_2 > 0$ (`JPY/USD` default) |
| Dealer Cross-Rate Quote | $Q_{\text{dealer}}$ | `0.001` | `500` | `0.01` | `86.20` | $Q_{\text{dealer}} > 0$ |
| Base Notional | $N_{\text{base}}$ | `1` | `10000000` | `1000` | `1000000` | Base-currency units traded |

#### Key Visual Intuition
- **Interactive Currency Triangle (SVG Network):** Displays the three currencies (`A`, `B`, `C`) connected by live spot edges with automatic cancellation badges on the pivot currency (`USD` or `CNY`), plus a bold directional loop showing which leg buys low and which sells high whenever $Q_{\text{dealer}} \ne Q_{\text{implied}}$.
- **Mispricing Gauge:** Compares $Q_{\text{dealer}}$ against $Q_{\text{implied}}$ with pip spread and exact riskless arbitrage P&L scaled by notional.

#### Worked Examples (Vitest Ground Truth)
1. **CAD/EUR & JPY/CAD Text Examples + Triangular Arbitrage (PDF pp. 260–261):**
   - *Inputs:* `CAD/USD = 1.3020`, `USD/EUR = 1.1701`, `JPY/USD = 111.94`.
   - *Expected Outputs:*
     - `CAD/EUR = 1.3020 × 1.1701 = 1.5235`.
     - `JPY/CAD = (1/1.3020) × 111.94 = 85.9754 ≈ 85.98` *(note: text rounds `1/1.3020` to `0.7680` first, yielding `0.7680 × 111.94 = 85.97` — test should note this intermediate rounding).*
     - With dealer quote `86.20` vs. text implied `85.97`: buy `CAD 1` at `JPY 85.97`, sell at `JPY 86.20` → profit `JPY 0.23` per `CAD 1`.
2. **Example 1 — Dealer Research Table (PDF pp. 261–263):**
   - *Inputs:* `USD/EUR = 1.1701`, `CHF/USD = 0.9900`, `USD/GBP = 1.3118`.
   - *Expected Outputs:* `CHF/EUR = 1.1584`, `GBP/EUR = 0.8920`, `CHF/GBP = 1.2987`.
3. **Practice Problems 1–2 (PDF pp. 272, 274):**
   - *Inputs:* `CNY/HKD = 0.8422`, `CNY/ZAR = 0.9149`, `CNY/SEK = 1.0218`; Dealer `ZAR/SEK = 1.1210`.
   - *Expected Outputs:* `ZAR/HKD = 0.9205`, implied `ZAR/SEK = 1.1168`; arbitrage profit on `SEK 1,000,000` = **`ZAR 4,200`**.

---

### Visualizer 8: Covered Interest Rate Parity, Forward Points Term Curve & Arbitrage Lab

- **Proposed `id`:** `ec-covered-interest-parity-forwards`
- **Proposed `slug`:** `covered-interest-parity-forwards`
- **Proposed `topicSlug`:** `v2-economics`
- **Complexity:** `standard`
- **Recommended `supportedViews`:** `primary-2d`, `heatmap-2d` *(2D heatmap justified for Forward Points across interest-rate differential $r_f - r_d$ vs. maturity in days $t$, revealing both the sign flip at $r_f = r_d$ and the subtle curvature caused by the $1 + r_d \tau$ denominator; `surface-3d` not needed).*

#### Exact LaTeX Formulas (Verbatim CFA Notation)
- **No-Arbitrage Covered Interest Rate Parity (`f/d` and `d/f` forms)** (PDF p. 266):
  $$(1 + r_d) = S_{f/d}(1 + r_f)\left(\frac{1}{F_{f/d}}\right), \qquad (1 + r_d) = \left(\frac{1}{S_{d/f}}\right)(1 + r_f)F_{d/f}$$
- **No-Arbitrage Forward Rate (Annual & Fractional Day-Count $\tau = \text{Actual}/360$)** (PDF pp. 266, 268):
  $$F_{f/d} = S_{f/d}\left(\frac{1 + r_f}{1 + r_d}\right), \qquad F_{f/d} = S_{f/d}\left(\frac{1 + r_f \tau}{1 + r_d \tau}\right)$$
- **Forward / Swap Points Formula** (PDF p. 268):
  $$F_{f/d} - S_{f/d} = S_{f/d}\left(\frac{r_f - r_d}{1 + r_d \tau}\right)\tau$$
  $$\text{Points} = (F_{f/d} - S_{f/d}) \times \text{Scale} \qquad (\text{Scale} = 10{,}000 \text{ standard},\; 100 \text{ JPY pairs})$$
- **Forward Percentage Discount/Premium & Unbiased Expected Spot Relation** (PDF pp. 265, 267):
  $$\frac{F_{f/d}}{S_{f/d}} = \frac{1 + r_f}{1 + r_d}, \qquad \frac{S_{t+1}}{S_t} - 1 = \%\Delta S_{t+1} = \left(\frac{r_f - r_d}{1 + r_d}\right)$$
- **Misquoted Forward Arbitrage Return Comparison** (PDF p. 267):
  $$R_{\text{hedged foreign}} = S_{f/d}(1 + r_f \tau)\left(\frac{1}{F_{f/d,\text{quote}}}\right) - 1, \qquad \text{Arb spread (bps)} = \left(r_d \tau - R_{\text{hedged foreign}}\right) \times 10{,}000$$

#### Input Parameters & Domain Constraints
| Parameter | Symbol | Min | Max | Step | Default | Constraints / Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Spot Exchange Rate ($f/d$) | $S_{f/d}$ | `0.01` | `200` | `0.0001` | `1.6535` | $S_{f/d} > 0$ |
| Domestic Risk-Free Rate (base $d$) | $r_d$ | `-0.02` | `0.20` | `0.0005` | `0.0350` | $1 + r_d \tau > 0$ |
| Foreign Risk-Free Rate (price $f$) | $r_f$ | `-0.02` | `0.20` | `0.0005` | `0.0500` | $1 + r_f \tau > 0$ |
| Maturity (Days) | $\text{days}$ | `1` | `365` | `1` | `360` | $\tau = \text{days} / 360$ (`Actual/360`) |
| Quoted Forward Rate (Arb Check) | $F_{\text{quote}}$ | `0.01` | `250` | `0.0001` | `1.6900` | Optional toggle to compare vs. fair CIP $F_{f/d}$ |
| Pip Scaling Convention | $\text{Scale}$ | discrete | discrete | discrete | `10000` | `10000` (4-decimal FX) or `100` (JPY 2-decimal FX) |

#### Key Visual Intuition
- **Forward Points Term Curve (Days 1 → 365):** Plots fair swap points vs. maturity alongside the naive linear scaling ray ($S(r_f - r_d)\tau$), showing slight concave/convex bend from $1 + r_d \tau$ (why 180-day points = `+82` pips rather than `6 × 14 = 84` pips).
- **Two-Bar Arbitrage Parity Panel:** Displays domestic return ($1 + r_d \tau$) beside hedged foreign return ($S(1+r_f\tau)/F_{\text{quote}}$). Bars match identically at fair CIP; mispricing lights up the arbitrage arrow showing **borrow currency → spot FX → invest → hedge forward** and exact profit in bps.
- **2D Heatmap ($r_f - r_d$ vs. Days):** Zero contour line marks forward par ($F = S$), separating **forward premium** ($r_f > r_d$) from **forward discount** ($r_f < r_d$) regimes.

#### Worked Examples (Vitest Ground Truth)
1. **12-Month CIP & Misquoted Arbitrage (PDF pp. 266–267):**
   - *Inputs:* $S_{f/d} = 1.6535$, $r_d = 3.50\%$, $r_f = 5.00\%$, $\tau = 1$ (360 days).
   - *Fair Forward:* $F_{f/d} = 1.6535 \times \frac{1.0500}{1.0350} = \mathbf{1.6775}$ (`+240` pips).
   - *Misquoted Forward ($F_{\text{quote}} = 1.6900$):* Hedged foreign gross return $= 1.6535(1.05)/1.6900 = \mathbf{1.0273}$ (`2.73%`), Arbitrage profit $= 3.50\% - 2.73\% = \mathbf{77\text{ bps}}$ (`76.8 bps` exact). Strategy: borrow foreign (`5%`), sell spot, invest domestic (`3.5%`), buy foreign forward at `1.6900`.
2. **30-Day & 180-Day Swap Points Nonlinearity (PDF pp. 268–269):**
   - *Inputs:* $S_{f/d} = 1.6555$, $r_d = 2.00\%$, $r_f = 3.00\%$, `Actual/360`.
   - *30-day:* $F = \mathbf{1.6569}$, forward points $= +0.001377 \approx \mathbf{+14\text{ pips}}$.
   - *180-day:* forward points $= +0.008196 \approx \mathbf{+82\text{ pips}}$ (vs. naive $6 \times 14 = 84$).
   - *30-day with $r_f = 4.00\%$:* forward points $= +0.002755 \approx \mathbf{+28\text{ pips}}$.
3. **Example 2 Q5 — GBP/EUR 270-Day Forward Points (PDF pp. 270–271):**
   - *Inputs:* $S_{\text{GBP/EUR}} = 0.8489$, $r_{\text{EUR}} = 1.370\%$ ($r_d$), $r_{\text{GBP}} = 1.325\%$ ($r_f$), `270/360`.
   - *Expected Outputs:* $F_{\text{GBP/EUR}} = \mathbf{0.84862}$, points $= \mathbf{-2.8}$ (`-2.84` exact).
4. **Practice Problem 7 — JPY/AUD 90-Day Forward Points (PDF pp. 273–274):**
   - *Inputs:* $S_{\text{JPY/AUD}} = 82.42$, $r_{\text{JPY}} = 0.15\%$ ($r_f$), $r_{\text{AUD}} = 4.95\%$ ($r_d$), `90/360`, JPY scaling ($\times 100$).
   - *Expected Outputs:* $F_{\text{JPY/AUD}} = \mathbf{81.443}$, points $= \mathbf{-97.7}$ *(note: PDF solution p. 274 has a print typo `100 × (F × S)` right before correctly computing `100 × (81.443 – 82.42) = –97.7`).*
