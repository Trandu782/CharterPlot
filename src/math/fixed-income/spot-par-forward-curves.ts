/**
 * Pure TypeScript math engine for 2027 CFA Level I Volume 6, Learning Module 9:
 * The Term Structure of Interest Rates: Spot, Par, and Forward Curves.
 *
 * Zero React/DOM imports — deterministic and safe for Node (Vitest) and Web Workers.
 */

export interface SpotParForwardParams {
  [key: string]: number;
  /** 0 = Parametric Custom, 1 = Inverted, 2 = Switzerland Neg., 3 = Canada 5Y */
  curveRegime: number;
  /** 1-year anchor spot rate Z_1 as decimal (supports negative sovereign rates down to -0.015) */
  shortRateZ1: number;
  /** Term slope Z_10 - Z_1 as decimal */
  curveSlope: number;
  /** Mid-curve curvature (hump) at t = 5.5 years as decimal */
  curveCurvature: number;
  /** Forward start year A in [1, 9] */
  forwardStart: number;
  /** Forward tenor tau = B - A in [1, 10 - A] */
  forwardTenor: number;
  /** Annual coupon rate c for the no-arbitrage pricing equivalence test bond */
  testBondCoupon: number;
  /** Maturity N in [2, 10] years for the test bond */
  testBondMaturity: number;
}

export interface TermStructureTenorPoint {
  year: number;
  spotRate: number;
  parRate: number;
  oneYearForward: number;
  discountFactor: number;
}

export interface ForwardSurfaceGrid {
  /** Forward start year A in [1, 9] */
  xValues: number[];
  /** Forward tenor tau = B - A in [1, 9] */
  yValues: number[];
  /** Implied forward rate IFR_{A, tau}; indexed [yIdx][xIdx]; null whenever A + tau > 10 */
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export type CurveOrderingKind =
  | 'upward-positive'
  | 'flat'
  | 'inverted'
  | 'upward-negative'
  | 'mixed';

export interface SpotParForwardOutput {
  curveRegime: 0 | 1 | 2 | 3;
  regimeLabel: string;
  curveOrdering: CurveOrderingKind;
  orderingSummary: string;
  hasNegativeRates: boolean;
  tenors: TermStructureTenorPoint[];
  selectedForwardStart: number;
  selectedForwardTenor: number;
  selectedForwardEnd: number;
  selectedForwardLabel: string;
  selectedSpotA: number;
  selectedSpotB: number;
  selectedForwardRate: number;
  spotSpread10v1: number;
  forwardMinusSpotB: number;
  parMinusSpot10: number;
  testBondCoupon: number;
  testBondMaturity: number;
  bondPriceBySpots: number;
  bondPriceByForwards: number;
  pricingDiscrepancy: number;
  bondYtm: number;
  /** Discrete 9x9 matrix for integer A in 1..9 (cols) and tau in 1..9 (rows); null when A + tau > 10 */
  forwardMatrix: Array<Array<number | null>>;
}

export const MIN_GROSS_RATE = 0.05;
export const MAX_TENOR_YEARS = 10;

export const DEFAULT_SPOT_PAR_FORWARD_PARAMS: SpotParForwardParams = {
  curveRegime: 0,
  shortRateZ1: 0.015,
  curveSlope: 0.025,
  curveCurvature: 0.004,
  forwardStart: 3,
  forwardTenor: 1,
  testBondCoupon: 0.05,
  testBondMaturity: 5,
};

/**
 * Calibrated benchmark 10-year sovereign spot curves (annualized decimals).
 * - Regime 1: Canonical inverted sovereign term structure (Par > Spot > Forward).
 * - Regime 2: Swiss negative sovereign spot curve anchored on CFA L1 V6 LM 9 Exhibit 10 & QSet Q2
 *             (Z_1 = -0.7882%, Z_9 = -0.1945%, Z_10 = -0.1216% -> IFR_{9,1} = +0.537%).
 * - Regime 3: Canadian sovereign spot curve anchored on CFA L1 V6 LM 9 Example 1
 *             (Z_{1..5} = [0.31%, 0.57%, 0.80%, 0.96%, 1.11%], smoothly extended to 10Y).
 */
export const INVERTED_BENCHMARK_SPOTS: readonly number[] = [
  0.0525, 0.0495, 0.0468, 0.0444, 0.0422, 0.0404, 0.0389, 0.0377, 0.0368, 0.036,
];

export const SWITZERLAND_NEG_SPOTS: readonly number[] = [
  -0.007882, -0.00731, -0.00662, -0.00585, -0.00501, -0.00418, -0.00338, -0.00264,
  -0.001945, -0.001216,
];

export const CANADA_5Y_SPOTS: readonly number[] = [
  0.0031, 0.0057, 0.008, 0.0096, 0.0111, 0.0124, 0.0136, 0.0147, 0.0156, 0.0164,
];

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeRegime(raw: number): 0 | 1 | 2 | 3 {
  const rounded = Math.round(sanitizeFinite(raw, 0));
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  if (rounded === 3) return 3;
  return 0;
}

/**
 * Enforces (1 + Z_t) >= 0.05 across all tenors while permitting negative sovereign rates.
 */
export function guardGrossRate(rate: number): number {
  const safeRate = sanitizeFinite(rate, 0);
  return Math.max(MIN_GROSS_RATE, 1 + safeRate);
}

/**
 * Fritsch-Carlson monotone piecewise cubic Hermite interpolation (PCHIP) over uniform knots
 * x = 1, 2, ..., N. Exact at every integer knot and C^1-smooth with zero ringing between knots.
 */
function buildPchipEvaluator(knots: readonly number[]): (t: number) => number {
  const n = knots.length;
  if (n === 0) return () => 0;
  if (n === 1) return () => knots[0]!;

  const secants: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    secants.push(knots[i + 1]! - knots[i]!);
  }

  const tangents = new Array<number>(n).fill(0);
  tangents[0] = secants[0]!;
  tangents[n - 1] = secants[n - 2]!;

  for (let i = 1; i < n - 1; i++) {
    const dPrev = secants[i - 1]!;
    const dNext = secants[i]!;
    if (dPrev * dNext <= 0) {
      tangents[i] = 0;
    } else {
      // Harmonic mean for uniform spacing preserves monotonicity
      tangents[i] = (2 * dPrev * dNext) / (dPrev + dNext);
    }
  }

  return (tRaw: number): number => {
    const t = clamp(sanitizeFinite(tRaw, 1), 1, n);
    if (t <= 1) return knots[0]!;
    if (t >= n) return knots[n - 1]!;

    const idx = Math.min(n - 2, Math.floor(t) - 1);
    const s = t - (idx + 1); // local coordinate in [0, 1]
    const s2 = s * s;
    const s3 = s2 * s;

    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;

    return (
      h00 * knots[idx]! +
      h10 * tangents[idx]! +
      h01 * knots[idx + 1]! +
      h11 * tangents[idx + 1]!
    );
  };
}

/**
 * Returns a smooth continuous spot-rate evaluator Z(t) for t in [1, 10].
 * Exact at all integer tenors 1..10 and guarded so (1 + Z(t)) >= 0.05.
 */
function buildSpotCurveEvaluator(params: SpotParForwardParams): {
  regime: 0 | 1 | 2 | 3;
  regimeLabel: string;
  evaluate: (t: number) => number;
} {
  const regime = normalizeRegime(params.curveRegime);

  if (regime === 1) {
    const evalPchip = buildPchipEvaluator(INVERTED_BENCHMARK_SPOTS);
    return {
      regime,
      regimeLabel: 'Inverted',
      evaluate: (t) => Math.max(MIN_GROSS_RATE - 1, evalPchip(t)),
    };
  }
  if (regime === 2) {
    const evalPchip = buildPchipEvaluator(SWITZERLAND_NEG_SPOTS);
    return {
      regime,
      regimeLabel: 'Switzerland Neg.',
      evaluate: (t) => Math.max(MIN_GROSS_RATE - 1, evalPchip(t)),
    };
  }
  if (regime === 3) {
    const evalPchip = buildPchipEvaluator(CANADA_5Y_SPOTS);
    return {
      regime,
      regimeLabel: 'Canada 5Y',
      evaluate: (t) => Math.max(MIN_GROSS_RATE - 1, evalPchip(t)),
    };
  }

  const z1 = clamp(sanitizeFinite(params.shortRateZ1, DEFAULT_SPOT_PAR_FORWARD_PARAMS.shortRateZ1), -0.05, 0.25);
  const slope = clamp(sanitizeFinite(params.curveSlope, DEFAULT_SPOT_PAR_FORWARD_PARAMS.curveSlope), -0.15, 0.15);
  const curv = clamp(sanitizeFinite(params.curveCurvature, DEFAULT_SPOT_PAR_FORWARD_PARAMS.curveCurvature), -0.1, 0.1);

  return {
    regime: 0,
    regimeLabel: 'Parametric Custom',
    evaluate: (tRaw: number) => {
      const t = clamp(sanitizeFinite(tRaw, 1), 1, MAX_TENOR_YEARS);
      const u = (t - 1) / (MAX_TENOR_YEARS - 1);
      const rawRate = z1 + slope * u + curv * 4 * u * (1 - u);
      return Math.max(MIN_GROSS_RATE - 1, rawRate);
    },
  };
}

/**
 * Equation (2): Derives par rates Par_1..Par_N from annual spot rates Z_1..Z_N.
 * Par_N = [1 - (1 + Z_N)^(-N)] / sum_{t=1}^N (1 + Z_t)^(-t).
 */
export function deriveParRatesFromSpots(spotRates: readonly number[]): number[] {
  const parRates: number[] = [];
  let cumulativeDf = 0;

  for (let i = 0; i < spotRates.length; i++) {
    const t = i + 1;
    const gross = guardGrossRate(spotRates[i]!);
    const df = Math.pow(gross, -t);
    cumulativeDf += df;
    const par = cumulativeDf > 0 ? (1 - df) / cumulativeDf : 0;
    parRates.push(par);
  }

  return parRates;
}

/**
 * Equation (3): Computes annualized implied forward rate IFR_{A, B-A} from spot rates Z_A and Z_B.
 * (1 + Z_A)^A * (1 + IFR_{A, B-A})^(B - A) = (1 + Z_B)^B.
 */
export function computeImpliedForwardRate(
  spotA: number,
  yearA: number,
  spotB: number,
  yearB: number,
): number {
  const safeA = Math.max(0, sanitizeFinite(yearA, 0));
  const safeB = Math.max(safeA + 1e-6, sanitizeFinite(yearB, safeA + 1));
  const tenor = safeB - safeA;
  const grossA = guardGrossRate(spotA);
  const grossB = guardGrossRate(spotB);

  if (safeA <= 1e-9) {
    return grossB - 1;
  }

  const ratio = Math.pow(grossB, safeB) / Math.pow(grossA, safeA);
  return Math.pow(Math.max(1e-12, ratio), 1 / tenor) - 1;
}

/**
 * Derives spot rates Z_1..Z_N by geometrically compounding 1-year implied forward rates:
 * (1 + Z_N)^N = prod_{k=0}^{N-1} (1 + IFR_{k, 1}).
 */
export function deriveSpotsFromOneYearForwards(oneYearForwards: readonly number[]): number[] {
  const spots: number[] = [];
  let cumulativeCompound = 1;

  for (let i = 0; i < oneYearForwards.length; i++) {
    const t = i + 1;
    cumulativeCompound *= guardGrossRate(oneYearForwards[i]!);
    spots.push(Math.pow(Math.max(1e-12, cumulativeCompound), 1 / t) - 1);
  }

  return spots;
}

/**
 * Equation (1): Prices an annual-pay option-free bond using the spot rate sequence Z_1..Z_N.
 */
export function priceBondBySpotRates(
  couponRate: number,
  spotRates: readonly number[],
  parValue = 100,
): number {
  const n = spotRates.length;
  if (n === 0) return 0;

  const par = sanitizeFinite(parValue, 100);
  const pmt = sanitizeFinite(couponRate, 0) * par;
  let pv = 0;

  for (let i = 0; i < n; i++) {
    const t = i + 1;
    const cf = pmt + (t === n ? par : 0);
    pv += cf / Math.pow(guardGrossRate(spotRates[i]!), t);
  }

  return pv;
}

/**
 * Prices an annual-pay option-free bond by discounting each cash flow through chained 1-year forward rates:
 * PV = sum_{t=1}^N CF_t / prod_{k=0}^{t-1} (1 + IFR_{k,1}).
 * Equals priceBondBySpotRates identically under no-arbitrage.
 */
export function priceBondByForwardRates(
  couponRate: number,
  oneYearForwards: readonly number[],
  parValue = 100,
): number {
  const n = oneYearForwards.length;
  if (n === 0) return 0;

  const par = sanitizeFinite(parValue, 100);
  const pmt = sanitizeFinite(couponRate, 0) * par;
  let pv = 0;
  let chainedCompound = 1;

  for (let i = 0; i < n; i++) {
    const t = i + 1;
    chainedCompound *= guardGrossRate(oneYearForwards[i]!);
    const cf = pmt + (t === n ? par : 0);
    pv += cf / chainedCompound;
  }

  return pv;
}

/**
 * Solves for annual-pay bond YTM via bracketed bisection followed by safeguarded Newton-Raphson.
 */
export function solveBondYtm(
  price: number,
  couponRate: number,
  maturityYears: number,
  parValue = 100,
): number {
  const n = Math.max(1, Math.round(sanitizeFinite(maturityYears, 1)));
  const par = sanitizeFinite(parValue, 100);
  const targetPrice = sanitizeFinite(price, par);
  const pmt = sanitizeFinite(couponRate, 0) * par;

  if (targetPrice <= 0 || par <= 0) return 0;

  const priceAndDeriv = (y: number): { pv: number; dpv: number } => {
    const gross = guardGrossRate(y);
    let pv = 0;
    let dpv = 0;
    for (let t = 1; t <= n; t++) {
      const cf = pmt + (t === n ? par : 0);
      const disc = Math.pow(gross, t);
      pv += cf / disc;
      dpv -= (t * cf) / (disc * gross);
    }
    return { pv, dpv };
  };

  let lo = MIN_GROSS_RATE - 1; // -0.95
  let hi = 2.0;

  // Expand upper bracket if price is extremely low
  while (priceAndDeriv(hi).pv > targetPrice && hi < 50) {
    hi *= 2;
  }

  // Bisection phase for guaranteed convergence
  for (let iter = 0; iter < 48; iter++) {
    const mid = 0.5 * (lo + hi);
    const diff = priceAndDeriv(mid).pv - targetPrice;
    if (Math.abs(diff) < 1e-12) {
      return mid;
    }
    // PV is strictly decreasing in y
    if (diff > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  // Safeguarded Newton-Raphson polish
  let y = 0.5 * (lo + hi);
  for (let iter = 0; iter < 12; iter++) {
    const { pv, dpv } = priceAndDeriv(y);
    const diff = pv - targetPrice;
    if (Math.abs(diff) < 1e-13 || Math.abs(dpv) < 1e-14) {
      break;
    }
    const next = y - diff / dpv;
    if (next > lo && next < hi) {
      y = next;
    } else {
      y = 0.5 * (lo + hi);
    }
    if (pv - targetPrice > 0) {
      lo = Math.max(lo, y);
    } else {
      hi = Math.min(hi, y);
    }
  }

  return y;
}

function classifyCurveOrdering(tenors: readonly TermStructureTenorPoint[]): {
  curveOrdering: CurveOrderingKind;
  orderingSummary: string;
} {
  const spots = tenors.map((p) => p.spotRate);
  const eps = 1e-6;
  const maxSpot = Math.max(...spots);
  const minSpot = Math.min(...spots);

  if (maxSpot - minSpot < 1e-5) {
    return { curveOrdering: 'flat', orderingSummary: 'Forward = Spot = Par' };
  }

  let nonDecreasing = true;
  let nonIncreasing = true;
  for (let i = 1; i < spots.length; i++) {
    if (spots[i]! < spots[i - 1]! - eps) nonDecreasing = false;
    if (spots[i]! > spots[i - 1]! + eps) nonIncreasing = false;
  }

  if (nonDecreasing) {
    if (maxSpot < -eps) {
      return { curveOrdering: 'upward-negative', orderingSummary: 'Par > Spot (Negative)' };
    }
    if (minSpot >= -eps) {
      return { curveOrdering: 'upward-positive', orderingSummary: 'Forward > Spot > Par' };
    }
    return { curveOrdering: 'mixed', orderingSummary: 'Negative-to-Positive Slope' };
  }

  if (nonIncreasing) {
    return { curveOrdering: 'inverted', orderingSummary: 'Par > Spot > Forward' };
  }

  return { curveOrdering: 'mixed', orderingSummary: 'Humped / Non-Monotonic' };
}

/**
 * Computes the complete 10-year Spot, Par, and 1Y Implied Forward term structure,
 * the highlighted IFR_{A, B-A} interval, no-arbitrage bond pricing equivalence,
 * and discrete (A, tau) forward matrix.
 */
export function computeSpotParForward(params: SpotParForwardParams): SpotParForwardOutput {
  const { regime, regimeLabel, evaluate } = buildSpotCurveEvaluator(params);

  const spotRates: number[] = [];
  for (let t = 1; t <= MAX_TENOR_YEARS; t++) {
    spotRates.push(evaluate(t));
  }

  const parRates = deriveParRatesFromSpots(spotRates);
  const oneYearForwards: number[] = [];
  for (let t = 1; t <= MAX_TENOR_YEARS; t++) {
    if (t === 1) {
      oneYearForwards.push(spotRates[0]!);
    } else {
      oneYearForwards.push(
        computeImpliedForwardRate(spotRates[t - 2]!, t - 1, spotRates[t - 1]!, t),
      );
    }
  }

  const tenors: TermStructureTenorPoint[] = spotRates.map((spotRate, idx) => {
    const year = idx + 1;
    const gross = guardGrossRate(spotRate);
    return {
      year,
      spotRate,
      parRate: parRates[idx]!,
      oneYearForward: oneYearForwards[idx]!,
      discountFactor: Math.pow(gross, -year),
    };
  });

  const selectedForwardStart = clamp(
    Math.round(sanitizeFinite(params.forwardStart, DEFAULT_SPOT_PAR_FORWARD_PARAMS.forwardStart)),
    1,
    MAX_TENOR_YEARS - 1,
  );
  const maxTenor = MAX_TENOR_YEARS - selectedForwardStart;
  const selectedForwardTenor = clamp(
    Math.round(sanitizeFinite(params.forwardTenor, DEFAULT_SPOT_PAR_FORWARD_PARAMS.forwardTenor)),
    1,
    maxTenor,
  );
  const selectedForwardEnd = selectedForwardStart + selectedForwardTenor;
  const selectedSpotA = spotRates[selectedForwardStart - 1]!;
  const selectedSpotB = spotRates[selectedForwardEnd - 1]!;
  const selectedForwardRate = computeImpliedForwardRate(
    selectedSpotA,
    selectedForwardStart,
    selectedSpotB,
    selectedForwardEnd,
  );

  const testBondMaturity = clamp(
    Math.round(
      sanitizeFinite(params.testBondMaturity, DEFAULT_SPOT_PAR_FORWARD_PARAMS.testBondMaturity),
    ),
    2,
    MAX_TENOR_YEARS,
  );
  const testBondCoupon = clamp(
    sanitizeFinite(params.testBondCoupon, DEFAULT_SPOT_PAR_FORWARD_PARAMS.testBondCoupon),
    0,
    0.25,
  );

  const bondSpots = spotRates.slice(0, testBondMaturity);
  const bondForwards = oneYearForwards.slice(0, testBondMaturity);
  const bondPriceBySpots = priceBondBySpotRates(testBondCoupon, bondSpots, 100);
  const bondPriceByForwards = priceBondByForwardRates(testBondCoupon, bondForwards, 100);
  const pricingDiscrepancy = Math.abs(bondPriceBySpots - bondPriceByForwards);
  const bondYtm = solveBondYtm(bondPriceBySpots, testBondCoupon, testBondMaturity, 100);

  // Build discrete 9x9 integer forward matrix [tauIdx][aIdx]
  const forwardMatrix: Array<Array<number | null>> = [];
  for (let tau = 1; tau <= 9; tau++) {
    const row: Array<number | null> = [];
    for (let a = 1; a <= 9; a++) {
      if (a + tau > MAX_TENOR_YEARS) {
        row.push(null);
      } else {
        row.push(computeImpliedForwardRate(spotRates[a - 1]!, a, spotRates[a + tau - 1]!, a + tau));
      }
    }
    forwardMatrix.push(row);
  }

  const { curveOrdering, orderingSummary } = classifyCurveOrdering(tenors);
  const hasNegativeRates = tenors.some(
    (p) => p.spotRate < 0 || p.parRate < 0 || p.oneYearForward < 0,
  );

  return {
    curveRegime: regime,
    regimeLabel,
    curveOrdering,
    orderingSummary,
    hasNegativeRates,
    tenors,
    selectedForwardStart,
    selectedForwardTenor,
    selectedForwardEnd,
    selectedForwardLabel: `${selectedForwardStart}y${selectedForwardTenor}y`,
    selectedSpotA,
    selectedSpotB,
    selectedForwardRate,
    spotSpread10v1: spotRates[MAX_TENOR_YEARS - 1]! - spotRates[0]!,
    forwardMinusSpotB: selectedForwardRate - selectedSpotB,
    parMinusSpot10: parRates[MAX_TENOR_YEARS - 1]! - spotRates[MAX_TENOR_YEARS - 1]!,
    testBondCoupon,
    testBondMaturity,
    bondPriceBySpots,
    bondPriceByForwards,
    pricingDiscrepancy,
    bondYtm,
    forwardMatrix,
  };
}

/**
 * Builds the upper-triangular implied forward rate surface IFR(A, tau) over:
 * - x-axis: Forward start year A in [1, 9]
 * - y-axis: Forward tenor tau = B - A in [1, 9]
 * Stores `null` wherever A + tau > 10 so Heatmap2D hatches invalid cells and
 * Surface3DCanvas masks the upper triangle cleanly.
 */
export function computeForwardSurfaceGrid(
  params: SpotParForwardParams,
  gridSize = 26,
): ForwardSurfaceGrid {
  const n = clamp(Math.round(sanitizeFinite(gridSize, 26)), 9, 64);
  const { evaluate } = buildSpotCurveEvaluator(params);

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < n; i++) {
    const coord = 1 + (8 * i) / (n - 1);
    xValues.push(coord);
    yValues.push(coord);
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const tau = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const a = xValues[xIdx]!;
      const b = a + tau;
      if (b > MAX_TENOR_YEARS + 1e-9) {
        row.push(null);
      } else {
        const bClamped = Math.min(MAX_TENOR_YEARS, b);
        const zA = evaluate(a);
        const zB = evaluate(bClamped);
        const ifr = computeImpliedForwardRate(zA, a, zB, bClamped);
        row.push(ifr);
        if (ifr < minVal) minVal = ifr;
        if (ifr > maxVal) maxVal = ifr;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 0.05;
  } else if (maxVal - minVal < 1e-5) {
    // Give flat curves a gentle symmetric vertical range so color scale and 3D plane stay balanced
    const center = 0.5 * (minVal + maxVal);
    minVal = center - 0.0025;
    maxVal = center + 0.0025;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
