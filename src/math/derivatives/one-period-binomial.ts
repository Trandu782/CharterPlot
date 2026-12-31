export interface OnePeriodBinomialParams {
  [key: string]: number;
  /** 0 = European Call, 1 = European Put */
  optionType: number;
  /** Initial underlying spot price S_0 (> 0) */
  spotPrice: number;
  /** Exercise price X (> 0) */
  exercisePrice: number;
  /** Up-state gross return R_u = S_1^u / S_0 (> 1 + r) */
  upReturn: number;
  /** Down-state gross return R_d = S_1^d / S_0 (< 1 + r) */
  downReturn: number;
  /** Per-period risk-free rate r (decimal; supports negative rates such as -0.002) */
  riskFreeRate: number;
  /** Real-world up-state probability q in [0.05, 0.95] (pedagogical invariance slider) */
  realWorldUpProb: number;
}

export interface OnePeriodBinomialOutput {
  optionType: 0 | 1;
  isPut: boolean;
  spotPrice: number;
  exercisePrice: number;
  upReturn: number;
  downReturn: number;
  riskFreeRate: number;
  grossRiskFree: number;
  realWorldUpProb: number;
  volatilitySpread: number;

  /** True iff 0 < R_d < 1 + r < R_u and R_u - R_d > 0.01 */
  isNoArbitrageValid: boolean;
  noArbitrageViolationReason: string | null;

  /** Underlying terminal prices */
  spotUp: number;
  spotDown: number;

  /** Call & Put terminal payoffs */
  callUp: number;
  callDown: number;
  putUp: number;
  putDown: number;

  /** Active selected option terminal payoffs */
  optionUp: number;
  optionDown: number;

  /** Risk-neutral probability pi = (1 + r - R_d) / (R_u - R_d) */
  riskNeutralProb: number;
  riskNeutralDownProb: number;

  /** Optimal hedge ratios h* = (f_1^u - f_1^d) / (S_1^u - S_1^d) */
  callHedgeRatio: number;
  putHedgeRatio: number;
  hedgeRatio: number;

  /** Hedged portfolio values V_1^u = h* S_1^u - f_1^u, V_1^d = h* S_1^d - f_1^d, V_0 = V_1 / (1 + r) */
  hedgedPortfolioUp: number;
  hedgedPortfolioDown: number;
  hedgedPortfolioValueT1: number;
  hedgedPortfolioValueT0: number;

  /** Call & Put no-arbitrage prices */
  callPrice: number;
  putPrice: number;

  /** Active option price via both valuation methods (mathematically identical) */
  optionPriceReplication: number;
  optionPriceRiskNeutral: number;
  optionPrice: number;
  valuationDifference: number;

  /** Put-Call Parity verification: S_0 + p_0 = c_0 + X / (1 + r) */
  pvExercisePrice: number;
  protectivePutValue: number;
  fiduciaryCallValue: number;
  parityResidual: number;

  /** Real-world probability q comparison (demonstrates invariance of c_0, p_0, h*, pi) */
  realWorldExpectedSpot: number;
  riskNeutralExpectedSpot: number;
  realWorldExpectedPayoff: number;
  riskNeutralExpectedPayoff: number;
  realWorldDiscountedAtRf: number;
}

export interface BinomialSensitivityGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const BINOMIAL_MIN_SPREAD = 0.01;
const MIN_GROSS_RF = 0.01;
const MIN_PRICE = 0.01;

export const DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS: OnePeriodBinomialParams = {
  optionType: 0,
  spotPrice: 50,
  exercisePrice: 55,
  upReturn: 1.2,
  downReturn: 0.8,
  riskFreeRate: 0.05,
  realWorldUpProb: 0.5,
};

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function checkNoArbitrage(
  upReturn: number,
  downReturn: number,
  riskFreeRate: number,
): { valid: boolean; reason: string | null } {
  const grossRf = 1 + riskFreeRate;
  if (!Number.isFinite(upReturn) || !Number.isFinite(downReturn) || !Number.isFinite(riskFreeRate)) {
    return { valid: false, reason: 'Non-finite return or risk-free rate input.' };
  }
  if (downReturn <= 0) {
    return { valid: false, reason: 'Down gross return R_d must be strictly positive.' };
  }
  if (grossRf < MIN_GROSS_RF) {
    return { valid: false, reason: 'Gross risk-free factor 1 + r must be strictly positive.' };
  }
  if (upReturn - downReturn <= BINOMIAL_MIN_SPREAD) {
    return {
      valid: false,
      reason: `Volatility spread R_u − R_d must exceed ${BINOMIAL_MIN_SPREAD.toFixed(2)}.`,
    };
  }
  if (downReturn >= grossRf) {
    return {
      valid: false,
      reason: 'No-arbitrage violated: R_d must be strictly less than 1 + r.',
    };
  }
  if (upReturn <= grossRf) {
    return {
      valid: false,
      reason: 'No-arbitrage violated: R_u must be strictly greater than 1 + r.',
    };
  }
  return { valid: true, reason: null };
}

/**
 * Pure one-period binomial option pricing engine (CFA 2027 Level I, Volume 7, LM 10).
 * Computes both replicating hedged-portfolio valuation and risk-neutral probability valuation,
 * verifies put-call parity, and evaluates real-world probability q invariance.
 */
export function computeOnePeriodBinomial(
  rawParams: OnePeriodBinomialParams,
): OnePeriodBinomialOutput {
  const optionType: 0 | 1 =
    Math.round(sanitizeFinite(rawParams.optionType, DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.optionType)) ===
    1
      ? 1
      : 0;
  const isPut = optionType === 1;

  const spotPrice = Math.max(
    MIN_PRICE,
    sanitizeFinite(rawParams.spotPrice, DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.spotPrice),
  );
  const exercisePrice = Math.max(
    MIN_PRICE,
    sanitizeFinite(rawParams.exercisePrice, DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.exercisePrice),
  );
  const upReturn = sanitizeFinite(
    rawParams.upReturn,
    DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.upReturn,
  );
  const downReturn = sanitizeFinite(
    rawParams.downReturn,
    DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.downReturn,
  );
  const riskFreeRate = Math.max(
    MIN_GROSS_RF - 1,
    sanitizeFinite(rawParams.riskFreeRate, DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.riskFreeRate),
  );
  const realWorldUpProb = clamp(
    sanitizeFinite(rawParams.realWorldUpProb, DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.realWorldUpProb),
    0.05,
    0.95,
  );

  const grossRiskFree = 1 + riskFreeRate;
  const volatilitySpread = upReturn - downReturn;
  const noArb = checkNoArbitrage(upReturn, downReturn, riskFreeRate);

  const spotUp = Math.max(0, spotPrice * upReturn);
  const spotDown = Math.max(0, spotPrice * downReturn);
  const spotSpread = spotUp - spotDown;

  const callUp = Math.max(0, spotUp - exercisePrice);
  const callDown = Math.max(0, spotDown - exercisePrice);
  const putUp = Math.max(0, exercisePrice - spotUp);
  const putDown = Math.max(0, exercisePrice - spotDown);

  const optionUp = isPut ? putUp : callUp;
  const optionDown = isPut ? putDown : callDown;

  // Risk-neutral probability pi = (1 + r - R_d) / (R_u - R_d)
  const rawPi =
    Math.abs(volatilitySpread) > 1e-9 ? (grossRiskFree - downReturn) / volatilitySpread : 0.5;
  const riskNeutralProb = noArb.valid ? rawPi : clamp(rawPi, 0, 1);
  const riskNeutralDownProb = 1 - riskNeutralProb;

  // Optimal hedge ratios h* = (f_1^u - f_1^d) / (S_1^u - S_1^d)
  const callHedgeRatio = Math.abs(spotSpread) > 1e-9 ? (callUp - callDown) / spotSpread : 0;
  const putHedgeRatio = Math.abs(spotSpread) > 1e-9 ? (putUp - putDown) / spotSpread : 0;
  const hedgeRatio = isPut ? putHedgeRatio : callHedgeRatio;

  // Hedged portfolio values V_1 = h* S_1 - f_1 (identical in up and down states)
  const hedgedPortfolioUp = hedgeRatio * spotUp - optionUp;
  const hedgedPortfolioDown = hedgeRatio * spotDown - optionDown;
  const hedgedPortfolioValueT1 = hedgedPortfolioUp;
  const hedgedPortfolioValueT0 = hedgedPortfolioValueT1 / grossRiskFree;

  // Risk-neutral call & put prices
  const callPrice = (riskNeutralProb * callUp + riskNeutralDownProb * callDown) / grossRiskFree;
  const putPrice = (riskNeutralProb * putUp + riskNeutralDownProb * putDown) / grossRiskFree;

  // Selected option valuation via both methods
  const optionPriceRiskNeutral = isPut ? putPrice : callPrice;
  const optionPriceReplication = noArb.valid
    ? hedgeRatio * spotPrice - hedgedPortfolioValueT0
    : optionPriceRiskNeutral;
  const optionPrice = optionPriceRiskNeutral;
  const valuationDifference = Math.abs(optionPriceReplication - optionPriceRiskNeutral);

  // Put-Call Parity: S_0 + p_0 = c_0 + X / (1 + r)
  const pvExercisePrice = exercisePrice / grossRiskFree;
  const protectivePutValue = spotPrice + putPrice;
  const fiduciaryCallValue = callPrice + pvExercisePrice;
  const parityResidual = Math.abs(protectivePutValue - fiduciaryCallValue);

  // Real-world probability q comparison (c_0, p_0, h*, pi do NOT depend on q)
  const realWorldExpectedSpot = realWorldUpProb * spotUp + (1 - realWorldUpProb) * spotDown;
  const riskNeutralExpectedSpot = riskNeutralProb * spotUp + riskNeutralDownProb * spotDown;
  const realWorldExpectedPayoff = realWorldUpProb * optionUp + (1 - realWorldUpProb) * optionDown;
  const riskNeutralExpectedPayoff =
    riskNeutralProb * optionUp + riskNeutralDownProb * optionDown;
  const realWorldDiscountedAtRf = realWorldExpectedPayoff / grossRiskFree;

  return {
    optionType,
    isPut,
    spotPrice,
    exercisePrice,
    upReturn,
    downReturn,
    riskFreeRate,
    grossRiskFree,
    realWorldUpProb,
    volatilitySpread,
    isNoArbitrageValid: noArb.valid,
    noArbitrageViolationReason: noArb.reason,
    spotUp,
    spotDown,
    callUp,
    callDown,
    putUp,
    putDown,
    optionUp,
    optionDown,
    riskNeutralProb,
    riskNeutralDownProb,
    callHedgeRatio,
    putHedgeRatio,
    hedgeRatio,
    hedgedPortfolioUp,
    hedgedPortfolioDown,
    hedgedPortfolioValueT1,
    hedgedPortfolioValueT0,
    callPrice,
    putPrice,
    optionPriceReplication,
    optionPriceRiskNeutral,
    optionPrice,
    valuationDifference,
    pvExercisePrice,
    protectivePutValue,
    fiduciaryCallValue,
    parityResidual,
    realWorldExpectedSpot,
    riskNeutralExpectedSpot,
    realWorldExpectedPayoff,
    riskNeutralExpectedPayoff,
    realWorldDiscountedAtRf,
  };
}

/**
 * Computes a 2D sensitivity grid over (Volatility Spread R_u - R_d x Exercise Price X)
 * mapping to the active option price (c_0 or p_0).
 * Cells violating no-arbitrage (R_d < 1 + r < R_u or R_u - R_d <= 0.01) return null.
 */
export function computeBinomialGrid(
  rawParams: OnePeriodBinomialParams,
  gridSize = 26,
): BinomialSensitivityGrid {
  const n = Math.max(4, Math.min(80, Math.round(sanitizeFinite(gridSize, 26))));
  const base = computeOnePeriodBinomial(rawParams);

  const midReturn = 0.5 * (base.upReturn + base.downReturn);
  const currentSpread = Math.max(0.04, base.volatilitySpread);

  const minSpread = 0.04;
  const maxSpread = Math.max(1.0, Math.ceil(currentSpread * 1.35 * 20) / 20);

  const minStrike = Math.max(
    MIN_PRICE,
    Math.min(base.spotPrice * 0.65, base.exercisePrice * 0.85),
  );
  const maxStrike = Math.max(
    minStrike + 1,
    Math.max(base.spotPrice * 1.35, base.exercisePrice * 1.15),
  );

  const xValues: number[] = Array.from(
    { length: n },
    (_, i) => minSpread + ((maxSpread - minSpread) * i) / (n - 1),
  );
  const yValues: number[] = Array.from(
    { length: n },
    (_, i) => minStrike + ((maxStrike - minStrike) * i) / (n - 1),
  );

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const strike = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const spread = xValues[xIdx]!;
      const cellRu = midReturn + 0.5 * spread;
      const cellRd = midReturn - 0.5 * spread;

      const noArb = checkNoArbitrage(cellRu, cellRd, base.riskFreeRate);
      if (!noArb.valid) {
        row.push(null);
        continue;
      }

      const cellOut = computeOnePeriodBinomial({
        ...rawParams,
        optionType: base.optionType,
        spotPrice: base.spotPrice,
        exercisePrice: strike,
        upReturn: cellRu,
        downReturn: cellRd,
        riskFreeRate: base.riskFreeRate,
        realWorldUpProb: base.realWorldUpProb,
      });

      const price = cellOut.optionPrice;
      if (!Number.isFinite(price)) {
        row.push(null);
        continue;
      }

      row.push(price);
      if (price < minVal) minVal = price;
      if (price > maxVal) maxVal = price;
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return {
      xValues,
      yValues,
      values,
      minVal: 0,
      clampedMaxVal: 1,
    };
  }

  const clampedMaxVal = maxVal > minVal + 1e-6 ? maxVal : minVal + 1;

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
