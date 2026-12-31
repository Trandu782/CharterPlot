/**
 * Pure TypeScript math engine for CFA Level I (2027) Volume 7: Derivatives
 * LM 4: Arbitrage, Replication, and the Cost of Carry in Pricing Derivatives
 * LM 6: Pricing and Valuation of Futures Contracts
 *
 * Zero React, DOM, window, or Next.js imports. Runs in Node (Vitest) and Web Workers.
 */

export type CostOfCarryMode = 'discrete-carry' | 'continuous-index' | 'fx-continuous';
export type ArbitrageDirection = 'cash-and-carry' | 'reverse-cash-and-carry' | 'fair-value';

export interface CostOfCarryParams {
  [key: string]: number;
  /** 0 = discrete-carry, 1 = continuous-index, 2 = fx-continuous */
  mode: number;
  /** Spot price S_0 (or S_{0,f/d} in FX mode) */
  spotPrice: number;
  /** Risk-free rate r (or domestic risk-free rate r_d in FX mode); allows negative rates */
  riskFreeRate: number;
  /** Foreign risk-free rate r_f (used in FX mode); allows negative rates */
  foreignRate: number;
  /** Present value of known cash income PV_0(I) (used in discrete-carry mode) */
  pvIncome: number;
  /** Present value of storage/carry costs PV_0(C) (used in discrete-carry mode) */
  pvStorageCost: number;
  /** Continuous dividend / benefit yield i (used in continuous-index mode) */
  dividendYield: number;
  /** Continuous storage / carry cost rate c (used in continuous-index mode) */
  carryCostRate: number;
  /** Time to maturity T in years */
  maturity: number;
  /** Observed market forward price F_0^mkt(T) for arbitrage probe */
  marketForwardPrice: number;
}

export const DEFAULT_COST_OF_CARRY_PARAMS: CostOfCarryParams = {
  mode: 0,
  spotPrice: 50,
  riskFreeRate: 0.05,
  foreignRate: 0.0075,
  pvIncome: 0.5891,
  pvStorageCost: 0,
  dividendYield: 0.022,
  carryCostRate: 0,
  maturity: 0.5,
  marketForwardPrice: 51.5,
};

export interface CostOfCarryCurvePoint {
  t: number;
  baselineForward: number;
  costDominatedForward: number;
  benefitDominatedForward: number;
  activeForward: number;
}

export interface CostOfCarryOutput {
  mode: CostOfCarryMode;
  modeCode: number;
  spotPrice: number;
  riskFreeRate: number;
  foreignRate: number;
  pvIncome: number;
  pvStorageCost: number;
  dividendYield: number;
  carryCostRate: number;
  maturity: number;
  marketForwardPrice: number;
  /** No-carry risk-free forward price (S_0*(1+r)^T or S_0*e^{rT} or S_0 for FX baseline) */
  baselineForward: number;
  /** Exact no-arbitrage forward price F_0(T) */
  noArbitrageForward: number;
  /** Forward basis: F_0(T) - S_0 */
  forwardBasis: number;
  /** Relative forward basis: (F_0(T) - S_0) / S_0 */
  forwardBasisPct: number;
  /** Effective continuous net carry rate: ln(F_0(T) / S_0) / T */
  netCarryRate: number;
  /** Regime label: 'Contango' | 'Backwardation' | 'Flat carry' */
  carryRegime: 'Contango' | 'Backwardation' | 'Flat carry';
  /** Signed mispricing: F_0^mkt(T) - F_0(T) */
  mispricing: number;
  /** Non-negative arbitrage profit at maturity per unit: |F_0^mkt(T) - F_0(T)| */
  arbitrageProfit: number;
  /** Arbitrage direction */
  arbitrageDirection: ArbitrageDirection;
  /** Concise description of replication trade at t=0 */
  arbitrageSummary: string;
  /** Horizontal horizon for the term-structure fan */
  horizonMax: number;
  /** Term-structure fan curve points from t=0 to horizonMax */
  curve: CostOfCarryCurvePoint[];
}

/**
 * Structural equivalent of Heatmap2D's SensitivityGrid2D so this math module
 * stays completely free of UI/React imports.
 */
export interface CostOfCarryGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

const MIN_RATE = -0.02;
const MAX_RATE = 0.15;
const MIN_MATURITY = 0.05;
const MAX_MATURITY = 5.0;
const MIN_SPOT = 0.0001;
const ARBITRAGE_EPS = 1e-4;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function resolveCarryMode(modeCode: number): CostOfCarryMode {
  const rounded = Math.round(finiteOr(modeCode, 0));
  if (rounded === 1) return 'continuous-index';
  if (rounded === 2) return 'fx-continuous';
  return 'discrete-carry';
}

/**
 * Discount a single known discrete cash flow (income I or storage cost C)
 * occurring at time t back to t=0 at risk-free rate r.
 */
export function presentValueDiscreteCashFlow(
  amount: number,
  rate: number,
  timeYears: number,
): number {
  const cf = finiteOr(amount, 0);
  const r = clamp(finiteOr(rate, 0), -0.9, 1.0);
  const t = Math.max(0, finiteOr(timeYears, 0));
  const base = Math.max(0.01, 1 + r);
  return cf / Math.pow(base, t);
}

/**
 * Compute forward price under discrete compounding with known PV(I) and PV(C).
 * Equation (5): F_0(T) = [S_0 - PV_0(I) + PV_0(C)] * (1 + r)^T
 */
export function computeDiscreteForward(
  spotPrice: number,
  riskFreeRate: number,
  pvIncome: number,
  pvStorageCost: number,
  maturity: number,
): number {
  const s0 = Math.max(MIN_SPOT, finiteOr(spotPrice, DEFAULT_COST_OF_CARRY_PARAMS.spotPrice));
  const r = clamp(finiteOr(riskFreeRate, 0), MIN_RATE, MAX_RATE);
  const pvI = clamp(finiteOr(pvIncome, 0), 0, s0 * 0.99);
  const pvC = Math.max(0, finiteOr(pvStorageCost, 0));
  const t = Math.max(0, finiteOr(maturity, 0));
  const base = Math.max(0.01, 1 + r);
  return Math.max(0, (s0 - pvI + pvC) * Math.pow(base, t));
}

/**
 * Compute forward price under continuous compounding for an equity index / commodity.
 * Equation (6): F_0(T) = S_0 * exp((r + c - i) * T)
 */
export function computeContinuousIndexForward(
  spotPrice: number,
  riskFreeRate: number,
  carryCostRate: number,
  dividendYield: number,
  maturity: number,
): number {
  const s0 = Math.max(MIN_SPOT, finiteOr(spotPrice, DEFAULT_COST_OF_CARRY_PARAMS.spotPrice));
  const r = clamp(finiteOr(riskFreeRate, 0), MIN_RATE, MAX_RATE);
  const c = clamp(finiteOr(carryCostRate, 0), 0, 0.25);
  const i = clamp(finiteOr(dividendYield, 0), 0, 0.25);
  const t = Math.max(0, finiteOr(maturity, 0));
  return s0 * Math.exp((r + c - i) * t);
}

/**
 * Compute FX forward price under continuous compounding.
 * Equation (7): F_{0,f/d}(T) = S_{0,f/d} * exp((r_f - r_d) * T)
 */
export function computeFxContinuousForward(
  spotPrice: number,
  foreignRate: number,
  domesticRate: number,
  maturity: number,
): number {
  const s0 = Math.max(MIN_SPOT, finiteOr(spotPrice, DEFAULT_COST_OF_CARRY_PARAMS.spotPrice));
  const rf = clamp(finiteOr(foreignRate, 0), MIN_RATE, MAX_RATE);
  const rd = clamp(finiteOr(domesticRate, 0), MIN_RATE, MAX_RATE);
  const t = Math.max(0, finiteOr(maturity, 0));
  return s0 * Math.exp((rf - rd) * t);
}

export function sanitizeCostOfCarryParams(params: CostOfCarryParams): CostOfCarryParams {
  const modeCode = Math.round(clamp(finiteOr(params.mode, 0), 0, 2));
  const spotPrice = clamp(
    finiteOr(params.spotPrice, DEFAULT_COST_OF_CARRY_PARAMS.spotPrice),
    0.05,
    50000,
  );
  const riskFreeRate = clamp(
    finiteOr(params.riskFreeRate, DEFAULT_COST_OF_CARRY_PARAMS.riskFreeRate),
    MIN_RATE,
    MAX_RATE,
  );
  const foreignRate = clamp(
    finiteOr(params.foreignRate, DEFAULT_COST_OF_CARRY_PARAMS.foreignRate),
    MIN_RATE,
    MAX_RATE,
  );
  const pvIncome = clamp(
    finiteOr(params.pvIncome, DEFAULT_COST_OF_CARRY_PARAMS.pvIncome),
    0,
    spotPrice * 0.99,
  );
  const pvStorageCost = Math.max(
    0,
    finiteOr(params.pvStorageCost, DEFAULT_COST_OF_CARRY_PARAMS.pvStorageCost),
  );
  const dividendYield = clamp(
    finiteOr(params.dividendYield, DEFAULT_COST_OF_CARRY_PARAMS.dividendYield),
    0,
    0.2,
  );
  const carryCostRate = clamp(
    finiteOr(params.carryCostRate, DEFAULT_COST_OF_CARRY_PARAMS.carryCostRate),
    0,
    0.2,
  );
  const maturity = clamp(
    finiteOr(params.maturity, DEFAULT_COST_OF_CARRY_PARAMS.maturity),
    MIN_MATURITY,
    MAX_MATURITY,
  );
  const marketForwardPrice = Math.max(
    0.01,
    finiteOr(params.marketForwardPrice, spotPrice),
  );

  return {
    mode: modeCode,
    spotPrice,
    riskFreeRate,
    foreignRate,
    pvIncome,
    pvStorageCost,
    dividendYield,
    carryCostRate,
    maturity,
    marketForwardPrice,
  };
}

export function computeCostOfCarry(rawParams: CostOfCarryParams): CostOfCarryOutput {
  const p = sanitizeCostOfCarryParams(rawParams);
  const mode = resolveCarryMode(p.mode);
  const {
    spotPrice: s0,
    riskFreeRate: r,
    foreignRate: rf,
    pvIncome: pvI,
    pvStorageCost: pvC,
    dividendYield: divY,
    carryCostRate: cRate,
    maturity: T,
    marketForwardPrice: fMkt,
  } = p;

  let baselineForward = s0;
  let noArbitrageForward = s0;

  if (mode === 'discrete-carry') {
    const base = Math.max(0.01, 1 + r);
    baselineForward = s0 * Math.pow(base, T);
    noArbitrageForward = computeDiscreteForward(s0, r, pvI, pvC, T);
  } else if (mode === 'continuous-index') {
    baselineForward = s0 * Math.exp(r * T);
    noArbitrageForward = computeContinuousIndexForward(s0, r, cRate, divY, T);
  } else {
    // FX mode: zero differential parity baseline is S_0
    baselineForward = s0;
    noArbitrageForward = computeFxContinuousForward(s0, rf, r, T);
  }

  const forwardBasis = noArbitrageForward - s0;
  const forwardBasisPct = s0 > 0 ? forwardBasis / s0 : 0;
  const safeRatio = Math.max(1e-9, noArbitrageForward / Math.max(MIN_SPOT, s0));
  const netCarryRate = T > 0 ? Math.log(safeRatio) / T : 0;

  let carryRegime: CostOfCarryOutput['carryRegime'] = 'Flat carry';
  const flatTol = Math.max(1e-6, s0 * 1e-4);
  if (forwardBasis > flatTol) {
    carryRegime = 'Contango';
  } else if (forwardBasis < -flatTol) {
    carryRegime = 'Backwardation';
  }

  const mispricing = fMkt - noArbitrageForward;
  const arbTol = Math.max(ARBITRAGE_EPS, s0 * 1e-5);
  let arbitrageDirection: ArbitrageDirection = 'fair-value';
  let arbitrageSummary = 'No arbitrage: market forward matches cost-of-carry value.';
  if (mispricing > arbTol) {
    arbitrageDirection = 'cash-and-carry';
    arbitrageSummary = 'Cash-and-carry: borrow spot, buy asset, short overpriced forward.';
  } else if (mispricing < -arbTol) {
    arbitrageDirection = 'reverse-cash-and-carry';
    arbitrageSummary = 'Reverse cash-and-carry: short spot, lend proceeds, buy cheap forward.';
  }
  const arbitrageProfit = Math.abs(mispricing) > arbTol ? Math.abs(mispricing) : 0;

  // Build term-structure fan mirroring LM 4 Exhibits 2 & 7
  const horizonMax = clamp(Math.ceil(T * 1.5 * 2) / 2, 1.5, MAX_MATURITY);
  const steps = 40;
  const curve: CostOfCarryCurvePoint[] = [];

  // Envelope rates for the cost-dominated and benefit-dominated reference curves
  const costEnvelopeRate =
    mode === 'fx-continuous'
      ? Math.max(0.02, Math.abs(rf - r) * 1.25 + 0.01)
      : Math.max(netCarryRate, r) + 0.025;
  const benefitEnvelopeRate =
    mode === 'fx-continuous'
      ? -Math.max(0.02, Math.abs(rf - r) * 1.25 + 0.01)
      : Math.min(netCarryRate, 0) - 0.025;

  for (let idx = 0; idx <= steps; idx++) {
    const t = (horizonMax * idx) / steps;
    let baseAtT = s0;
    let activeAtT = s0;

    if (mode === 'discrete-carry') {
      const baseFactor = Math.pow(Math.max(0.01, 1 + r), t);
      baseAtT = s0 * baseFactor;
      // Scale discrete carry PV smoothly with t/T so curve passes through S_0 at t=0 and F_0(T) at t=T
      const scale = T > 0 ? t / T : 0;
      const pvIAtT = Math.min(s0 * 0.99, pvI * scale);
      const pvCAtT = pvC * scale;
      activeAtT = Math.max(0, (s0 - pvIAtT + pvCAtT) * baseFactor);
    } else if (mode === 'continuous-index') {
      baseAtT = s0 * Math.exp(r * t);
      activeAtT = computeContinuousIndexForward(s0, r, cRate, divY, t);
    } else {
      baseAtT = s0;
      activeAtT = computeFxContinuousForward(s0, rf, r, t);
    }

    curve.push({
      t,
      baselineForward: baseAtT,
      costDominatedForward: s0 * Math.exp(costEnvelopeRate * t),
      benefitDominatedForward: s0 * Math.exp(benefitEnvelopeRate * t),
      activeForward: activeAtT,
    });
  }

  return {
    mode,
    modeCode: p.mode,
    spotPrice: s0,
    riskFreeRate: r,
    foreignRate: rf,
    pvIncome: pvI,
    pvStorageCost: pvC,
    dividendYield: divY,
    carryCostRate: cRate,
    maturity: T,
    marketForwardPrice: fMkt,
    baselineForward,
    noArbitrageForward,
    forwardBasis,
    forwardBasisPct,
    netCarryRate,
    carryRegime,
    mispricing,
    arbitrageProfit,
    arbitrageDirection,
    arbitrageSummary,
    horizonMax,
    curve,
  };
}

/**
 * Compute 2D sensitivity grid of forward basis F_0(T) - S_0 across
 * X = Net Carry Rate (from -8% to +12%) and Y = Time to Maturity T (from 0.1 to 5.0 yrs).
 * The zero-contour (netCarryRate = 0) cleanly separates contango (>0) from backwardation (<0).
 */
export function computeCostOfCarryGrid(
  rawParams: CostOfCarryParams,
  gridSize = 26,
): CostOfCarryGrid2D {
  const p = sanitizeCostOfCarryParams(rawParams);
  const n = Math.max(8, Math.min(60, Math.round(finiteOr(gridSize, 26))));
  const s0 = p.spotPrice;

  const xMin = -0.08;
  const xMax = 0.12;
  const yMin = 0.1;
  const yMax = Math.max(2.0, Math.min(MAX_MATURITY, Math.ceil(p.maturity * 2)));

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < n; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (n - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (n - 1));
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const t = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const carry = xValues[xIdx]!;
      const basis = s0 * (Math.exp(carry * t) - 1);
      const safeBasis = Number.isFinite(basis) ? basis : null;
      row.push(safeBasis);
      if (safeBasis !== null) {
        if (safeBasis < minVal) minVal = safeBasis;
        if (safeBasis > maxVal) maxVal = safeBasis;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal <= minVal) {
    minVal = -1;
    maxVal = 1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
