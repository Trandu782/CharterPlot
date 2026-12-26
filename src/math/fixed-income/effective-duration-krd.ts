/**
 * Pure TypeScript math engine for CFA Level I Volume 6, Learning Module 13:
 * Curve-Based and Empirical Fixed-Income Risk Measures.
 *
 * Covers:
 *  - Equations (1)-(3): Effective Duration, Effective Convexity, and %ΔPVFull
 *  - Smooth closed-form Option-Free, Callable (negative convexity + inflection point),
 *    and Putable (price floor + strictly positive convexity) price-yield curves
 *  - Equations (4)-(6): Key Rate Duration (KRD) non-parallel curve shaping risk
 *    (Example 3 four-bond ladder & Exhibit 5 market-value-weighted government portfolio)
 *  - Empirical vs. Analytical Duration under benchmark-spread correlation (flight to quality)
 *  - 2D sensitivity grids for Heatmap2D
 *
 * Zero React/DOM imports; deterministic and Web Worker safe.
 */

export interface EffectiveDurationKrdParams {
  [key: string]: number;
  /** 0 = Embedded Options, 1 = KRD Shaping Risk, 2 = Empirical Duration */
  mode: number;
  /** 0 = Callable (price cap, negative convexity), 1 = Putable (price floor, positive convexity) */
  optionType: number;
  /** Initial bond full price PV_0 per 100 par */
  initialPrice: number;
  /** Effective (or analytical) duration in years */
  effDur: number;
  /** Effective convexity (negative for in-the-money callable, positive for option-free / putable) */
  effCon: number;
  /** Parallel benchmark yield curve shift ΔCurve in basis points */
  curveShiftBps: number;
  /**
   * 0 = Example 3 Flattener [-23, -25, -18, -10] bps
   * 1 = Bear Steepener [+10, +35, +65, +95] bps
   * 2 = Bull Flattener [-5, -25, -55, -80] bps
   * 3 = Butterfly Twist [+25, -35, -20, +30] bps
   */
  krdScenario: number;
  /** Additive tilt on 1Y & 5Y key rates in bps (0 preserves exact scenario) */
  krdShortTiltBps: number;
  /** Additive tilt on 10Y & 20Y key rates in bps (0 preserves exact scenario) */
  krdLongTiltBps: number;
  /** Correlation ρ between benchmark yield changes Δy and credit spread changes Δs */
  benchmarkSpreadCorr: number;
  /** Volatility ratio σ_s / σ_y linking credit spread swings to benchmark yield moves */
  spreadVolRatio: number;
}

export const DEFAULT_EFFDUR_KRD_PARAMS: EffectiveDurationKrdParams = {
  mode: 0,
  optionType: 0,
  initialPrice: 101.06,
  effDur: 7.601,
  effCon: -283.4,
  curveShiftBps: 100,
  krdScenario: 0,
  krdShortTiltBps: 0,
  krdLongTiltBps: 0,
  benchmarkSpreadCorr: -0.7,
  spreadVolRatio: 0.6,
};

export interface CurvePriceChangeResult {
  deltaCurve: number;
  durationComponent: number;
  convexityComponent: number;
  totalPctChange: number;
}

export interface EmbeddedCurvePoint {
  benchmarkYield: number;
  straightPrice: number;
  embeddedPrice: number;
  optionValue: number;
  localConvexity: number;
}

export interface EmbeddedOptionAnalytics {
  optionType: 0 | 1;
  anchorYield: number;
  strikePrice: number;
  sigmaOpt: number;
  straightAnchorPrice: number;
  embeddedAnchorPrice: number;
  anchorOptionValue: number;
  /** Benchmark yield where callable second derivative crosses zero (null for putable) */
  inflectionYield: number | null;
  inflectionPrice: number | null;
  curvePoints: EmbeddedCurvePoint[];
  /** Exact Equation (3) repricing at +|ΔCurve|, -|ΔCurve|, and signed ΔCurve */
  activeChange: CurvePriceChangeResult;
  activeShockedPrice: number;
  upShiftBps: number;
  upChange: CurvePriceChangeResult;
  upShockedPrice: number;
  downChange: CurvePriceChangeResult;
  downShockedPrice: number;
  /** |%ΔPV(+Δy)| - |%ΔPV(-Δy)|; positive signals downside-skewed negative convexity */
  asymmetryGapPct: number;
  /** Finite-difference EffDur and EffCon evaluated directly on the smooth curve at y0 (Δ=25 bps) */
  curveFiniteDiffEffDur: number;
  curveFiniteDiffEffCon: number;
}

export interface KrdPositionInput {
  label: string;
  tenorYears: number;
  marketValue: number;
  duration: number;
  shiftBps?: number;
}

export interface KrdPositionResult {
  label: string;
  tenorYears: number;
  marketValue: number;
  weight: number;
  duration: number;
  krd: number;
  shiftBps: number;
  pctChange: number;
}

export interface PortfolioKrdResult {
  totalMarketValue: number;
  positions: KrdPositionResult[];
  sumKrd: number;
  portfolioEffDur: number;
  totalPctChange: number;
}

export interface KrdTenorAttribution {
  bondLabel: string;
  tenorLabel: string;
  tenorYears: number;
  krd: number;
  baseShiftBps: number;
  shiftBps: number;
  /** Individual bond %ΔPV = -KRD_k * Δr_k (decimal) */
  pctChange: number;
}

export interface KrdScenarioMeta {
  id: 0 | 1 | 2 | 3;
  name: string;
  shortShiftsBps: [number, number, number, number];
}

export interface KrdAnalytics {
  scenarioId: 0 | 1 | 2 | 3;
  scenarioName: string;
  tenors: KrdTenorAttribution[];
  sumKrd: number;
  totalPctChange: number;
  /** Weighted average short-end (1Y/5Y) and long-end (10Y/20Y) shifts for heatmap crosshair */
  weightedShortShiftBps: number;
  weightedLongShiftBps: number;
  /** Reference Exhibit 5 market-value-weighted government bond portfolio */
  exhibit5Portfolio: PortfolioKrdResult;
}

export interface EmpiricalCurvePoint {
  benchmarkShiftBps: number;
  spreadResponseBps: number;
  netYieldShiftBps: number;
  analyticalPctChange: number;
  empiricalPctChange: number;
}

export interface EmpiricalDurationAnalytics {
  analyticalDuration: number;
  empiricalDuration: number;
  /** Ratio EmpDur / AnaDur = 1 + ρ * (σ_s / σ_y) */
  passThroughFactor: number;
  benchmarkSpreadCorr: number;
  spreadVolRatio: number;
  benchmarkShiftBps: number;
  impliedSpreadShiftBps: number;
  netYieldShiftBps: number;
  analyticalPctChange: number;
  empiricalPctChange: number;
  compressionGapPct: number;
  curvePoints: EmpiricalCurvePoint[];
}

export interface EffectiveDurationKrdOutput {
  mode: 0 | 1 | 2;
  optionType: 0 | 1;
  initialPrice: number;
  effDur: number;
  effCon: number;
  curveShiftBps: number;
  embedded: EmbeddedOptionAnalytics;
  krd: KrdAnalytics;
  empirical: EmpiricalDurationAnalytics;
}

export interface EffDurGrid {
  mode: 0 | 1 | 2;
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const EXAMPLE_3_KRD_LADDER: readonly [
  { bondLabel: string; tenorLabel: string; tenorYears: number; krd: number },
  { bondLabel: string; tenorLabel: string; tenorYears: number; krd: number },
  { bondLabel: string; tenorLabel: string; tenorYears: number; krd: number },
  { bondLabel: string; tenorLabel: string; tenorYears: number; krd: number },
] = [
  { bondLabel: 'Bond A', tenorLabel: '1Y', tenorYears: 1, krd: 0.645 },
  { bondLabel: 'Bond B', tenorLabel: '5Y', tenorYears: 5, krd: 1.483 },
  { bondLabel: 'Bond C', tenorLabel: '10Y', tenorYears: 10, krd: 2.158 },
  { bondLabel: 'Bond D', tenorLabel: '20Y', tenorYears: 20, krd: 2.982 },
];

export const KRD_SCENARIOS: readonly [
  KrdScenarioMeta,
  KrdScenarioMeta,
  KrdScenarioMeta,
  KrdScenarioMeta,
] = [
  { id: 0, name: 'Example 3 Flattener', shortShiftsBps: [-23, -25, -18, -10] },
  { id: 1, name: 'Bear Steepener', shortShiftsBps: [10, 35, 65, 95] },
  { id: 2, name: 'Bull Flattener', shortShiftsBps: [-5, -25, -55, -80] },
  { id: 3, name: 'Butterfly Twist', shortShiftsBps: [25, -35, -20, 30] },
];

export const EXHIBIT_5_GOV_PORTFOLIO: ReadonlyArray<KrdPositionInput> = [
  { label: '2Y Gov', tenorYears: 2, marketValue: 99.006, duration: 1.99 },
  { label: '5Y Gov', tenorYears: 5, marketValue: 93.96, duration: 4.938 },
  { label: '10Y Gov', tenorYears: 10, marketValue: 84.01, duration: 9.828 },
];

const ANCHOR_BENCHMARK_YIELD = 0.05;
const CURVE_MIN_YIELD = 0.005;
const CURVE_MAX_YIELD = 0.11;
const CURVE_SAMPLES = 106;

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Numerically stable softplus: log(1 + exp(x)).
 */
function softplus(x: number): number {
  if (x > 30) return x;
  if (x < -30) return Math.exp(x);
  return Math.log1p(Math.exp(x));
}

function sigmoid(x: number): number {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

/**
 * Equation (1) — Effective Duration:
 *   EffDur = (PV_- - PV_+) / (2 * ΔCurve * PV_0)
 */
export function computeEffectiveDuration(
  pvMinus: number,
  pvPlus: number,
  pv0: number,
  deltaCurve: number,
): number {
  if (
    !Number.isFinite(pvMinus) ||
    !Number.isFinite(pvPlus) ||
    !Number.isFinite(pv0) ||
    !Number.isFinite(deltaCurve) ||
    pv0 <= 1e-9 ||
    Math.abs(deltaCurve) <= 1e-9
  ) {
    return 0;
  }
  return (pvMinus - pvPlus) / (2 * deltaCurve * pv0);
}

/**
 * Equation (2) — Effective Convexity:
 *   EffCon = [(PV_- + PV_+) - 2 * PV_0] / ((ΔCurve)^2 * PV_0)
 */
export function computeEffectiveConvexity(
  pvMinus: number,
  pvPlus: number,
  pv0: number,
  deltaCurve: number,
): number {
  if (
    !Number.isFinite(pvMinus) ||
    !Number.isFinite(pvPlus) ||
    !Number.isFinite(pv0) ||
    !Number.isFinite(deltaCurve) ||
    pv0 <= 1e-9 ||
    Math.abs(deltaCurve) <= 1e-9
  ) {
    return 0;
  }
  return (pvMinus + pvPlus - 2 * pv0) / (deltaCurve * deltaCurve * pv0);
}

/**
 * Equation (3) — Curve-Based Percentage Full Price Change:
 *   %ΔPV^Full ≈ (-EffDur * ΔCurve) + 0.5 * EffCon * (ΔCurve)^2
 *
 * `deltaCurve` is in decimal (e.g., 0.01 for +100 bps).
 */
export function computeCurvePriceChangePct(
  effDur: number,
  effCon: number,
  deltaCurve: number,
): CurvePriceChangeResult {
  const safeDur = finiteOr(effDur, 0);
  const safeCon = finiteOr(effCon, 0);
  const safeShift = finiteOr(deltaCurve, 0);
  const durationComponent = -safeDur * safeShift;
  const convexityComponent = 0.5 * safeCon * safeShift * safeShift;
  return {
    deltaCurve: safeShift,
    durationComponent,
    convexityComponent,
    totalPctChange: durationComponent + convexityComponent,
  };
}

/**
 * Equations (4)-(6) — Market-value-weighted Portfolio Key Rate Durations.
 * Guarantees sum(KRD_k) === portfolioEffDur.
 */
export function computePortfolioKrd(
  positions: ReadonlyArray<KrdPositionInput>,
): PortfolioKrdResult {
  const sanitized = positions.map((pos) => ({
    label: pos.label,
    tenorYears: Math.max(0.25, finiteOr(pos.tenorYears, 1)),
    marketValue: Math.max(0, finiteOr(pos.marketValue, 0)),
    duration: finiteOr(pos.duration, 0),
    shiftBps: finiteOr(pos.shiftBps, 0),
  }));

  const totalMarketValue = sanitized.reduce((acc, p) => acc + p.marketValue, 0);
  if (totalMarketValue <= 1e-12) {
    return {
      totalMarketValue: 0,
      positions: [],
      sumKrd: 0,
      portfolioEffDur: 0,
      totalPctChange: 0,
    };
  }

  let sumKrd = 0;
  let totalPctChange = 0;
  const detailed: KrdPositionResult[] = sanitized.map((p) => {
    const weight = p.marketValue / totalMarketValue;
    const krd = weight * p.duration;
    const pctChange = -krd * (p.shiftBps / 10000);
    sumKrd += krd;
    totalPctChange += pctChange;
    return {
      label: p.label,
      tenorYears: p.tenorYears,
      marketValue: p.marketValue,
      weight,
      duration: p.duration,
      krd,
      shiftBps: p.shiftBps,
      pctChange,
    };
  });

  return {
    totalMarketValue,
    positions: detailed,
    sumKrd,
    portfolioEffDur: sumKrd,
    totalPctChange,
  };
}

/**
 * Smooth C-infinity continuous-compounding option-free bond price (per 100 par):
 *   P(y; c, T) = 100 * [ (c / y) * (1 - exp(-y T)) + exp(-y T) ]
 * Strictly decreasing and strictly convex for all finite y.
 */
function straightBondPrice(y: number, coupon: number, maturityYears: number): number {
  const T = Math.max(1, maturityYears);
  if (Math.abs(y) < 1e-6) {
    return 100 * (1 + coupon * T * (1 - 0.5 * y * T) - y * T * (1 - 0.5 * y * T));
  }
  const disc = Math.exp(-y * T);
  const annuity = (1 - disc) / y;
  return 100 * (coupon * annuity + disc);
}

function straightBondDerivatives(
  y: number,
  coupon: number,
  maturityYears: number,
): { price: number; d1: number; d2: number } {
  const h = 1e-4;
  const p0 = straightBondPrice(y, coupon, maturityYears);
  const pPlus = straightBondPrice(y + h, coupon, maturityYears);
  const pMinus = straightBondPrice(y - h, coupon, maturityYears);
  return {
    price: p0,
    d1: (pPlus - pMinus) / (2 * h),
    d2: (pPlus + pMinus - 2 * p0) / (h * h),
  };
}

/**
 * Evaluates smooth callable or putable price, embedded option value, and local convexity
 * at benchmark yield `y`.
 */
function evaluateEmbeddedBond(
  y: number,
  coupon: number,
  maturityYears: number,
  strikePrice: number,
  sigmaOpt: number,
  optionType: 0 | 1,
): {
  straightPrice: number;
  embeddedPrice: number;
  optionValue: number;
  localConvexity: number;
} {
  const { price: pStraight, d1, d2 } = straightBondDerivatives(y, coupon, maturityYears);
  const sigma = Math.max(0.4, sigmaOpt);

  if (optionType === 0) {
    // Callable bond: P_call_bond = P_straight - V_call
    const u = (pStraight - strikePrice) / sigma;
    const callVal = sigma * softplus(u);
    const pEmbedded = pStraight - callVal;
    const s = sigmoid(u);
    const d2Embedded = d2 * (1 - s) - ((d1 * d1) / sigma) * s * (1 - s);
    const localConvexity = pEmbedded > 1e-6 ? d2Embedded / pEmbedded : 0;
    return {
      straightPrice: pStraight,
      embeddedPrice: pEmbedded,
      optionValue: callVal,
      localConvexity,
    };
  }

  // Putable bond: P_put_bond = P_straight + V_put
  const v = (strikePrice - pStraight) / sigma;
  const putVal = sigma * softplus(v);
  const pEmbedded = pStraight + putVal;
  const s = sigmoid(v);
  const d2Embedded = d2 * (1 - s) + ((d1 * d1) / sigma) * s * (1 - s);
  const localConvexity = pEmbedded > 1e-6 ? d2Embedded / pEmbedded : 0;
  return {
    straightPrice: pStraight,
    embeddedPrice: pEmbedded,
    optionValue: putVal,
    localConvexity,
  };
}

/**
 * Finds the exact yield where a callable bond's second derivative flips from
 * negative (low yield) to positive (high yield) via bisection.
 */
function findCallableInflectionYield(
  coupon: number,
  maturityYears: number,
  strikePrice: number,
  sigmaOpt: number,
): number | null {
  const evalConv = (y: number) =>
    evaluateEmbeddedBond(y, coupon, maturityYears, strikePrice, sigmaOpt, 0).localConvexity;

  // Scan on a fine grid to bracket the zero-crossing (neg -> pos as yield increases)
  let lo: number | null = null;
  let hi: number | null = null;
  const steps = 60;
  let prevY = CURVE_MIN_YIELD;
  let prevC = evalConv(prevY);

  for (let i = 1; i <= steps; i++) {
    const y = CURVE_MIN_YIELD + ((CURVE_MAX_YIELD - CURVE_MIN_YIELD) * i) / steps;
    const c = evalConv(y);
    if (prevC <= 0 && c > 0) {
      lo = prevY;
      hi = y;
      break;
    }
    prevY = y;
    prevC = c;
  }

  if (lo === null || hi === null) {
    return null;
  }

  let left: number = lo;
  let right: number = hi;
  for (let iter = 0; iter < 32; iter++) {
    const mid: number = 0.5 * (left + right);
    if (evalConv(mid) <= 0) {
      left = mid;
    } else {
      right = mid;
    }
  }
  return 0.5 * (left + right);
}

function sanitizeParams(raw: EffectiveDurationKrdParams): {
  mode: 0 | 1 | 2;
  optionType: 0 | 1;
  initialPrice: number;
  effDur: number;
  effCon: number;
  curveShiftBps: number;
  krdScenario: 0 | 1 | 2 | 3;
  krdShortTiltBps: number;
  krdLongTiltBps: number;
  benchmarkSpreadCorr: number;
  spreadVolRatio: number;
} {
  const modeRaw = Math.round(finiteOr(raw.mode, DEFAULT_EFFDUR_KRD_PARAMS.mode));
  const mode: 0 | 1 | 2 = modeRaw === 1 ? 1 : modeRaw === 2 ? 2 : 0;

  const optionRaw = Math.round(finiteOr(raw.optionType, DEFAULT_EFFDUR_KRD_PARAMS.optionType));
  const optionType: 0 | 1 = optionRaw === 1 ? 1 : 0;

  const scenarioRaw = Math.round(
    finiteOr(raw.krdScenario, DEFAULT_EFFDUR_KRD_PARAMS.krdScenario),
  );
  const krdScenario: 0 | 1 | 2 | 3 =
    scenarioRaw === 1 ? 1 : scenarioRaw === 2 ? 2 : scenarioRaw === 3 ? 3 : 0;

  return {
    mode,
    optionType,
    initialPrice: clamp(finiteOr(raw.initialPrice, DEFAULT_EFFDUR_KRD_PARAMS.initialPrice), 60, 140),
    effDur: clamp(finiteOr(raw.effDur, DEFAULT_EFFDUR_KRD_PARAMS.effDur), 0.25, 25),
    effCon: clamp(finiteOr(raw.effCon, DEFAULT_EFFDUR_KRD_PARAMS.effCon), -1200, 600),
    curveShiftBps: clamp(
      finiteOr(raw.curveShiftBps, DEFAULT_EFFDUR_KRD_PARAMS.curveShiftBps),
      -350,
      350,
    ),
    krdScenario,
    krdShortTiltBps: clamp(finiteOr(raw.krdShortTiltBps, 0), -150, 150),
    krdLongTiltBps: clamp(finiteOr(raw.krdLongTiltBps, 0), -150, 150),
    benchmarkSpreadCorr: clamp(
      finiteOr(raw.benchmarkSpreadCorr, DEFAULT_EFFDUR_KRD_PARAMS.benchmarkSpreadCorr),
      -1,
      0.5,
    ),
    spreadVolRatio: clamp(
      finiteOr(raw.spreadVolRatio, DEFAULT_EFFDUR_KRD_PARAMS.spreadVolRatio),
      0.1,
      1.5,
    ),
  };
}

/**
 * Main computation engine for Visualizer #8 (Effective Duration, KRD & Empirical Duration).
 */
export function computeEffectiveDurationKrd(
  rawParams: EffectiveDurationKrdParams,
): EffectiveDurationKrdOutput {
  const p = sanitizeParams(rawParams);

  // ── 1. Embedded Options Analytics (Mode 0) ─────────────────────────────
  const maturityYears = clamp(p.effDur * 1.45, 4, 22);
  // Tighter sigmaOpt when convexity magnitude is larger; keeps smooth Black-style cap/floor
  const convIntensity = clamp(Math.abs(p.effCon) / 600, 0.15, 1.35);
  const sigmaOpt = clamp(4.2 - 1.9 * convIntensity, 1.4, 4.2);

  const strikePrice =
    p.optionType === 0
      ? clamp(p.initialPrice + 1.8, 100.5, 142)
      : clamp(p.initialPrice - 2.2, 58, 100.5);

  // Invert softplus analytically so embeddedPrice(ANCHOR_BENCHMARK_YIELD) === p.initialPrice
  const gapToStrike = Math.max(0.25, Math.abs(strikePrice - p.initialPrice));
  const expTerm = Math.exp(gapToStrike / sigmaOpt) - 1;
  const targetStraightAtAnchor =
    p.optionType === 0
      ? strikePrice - sigmaOpt * Math.log(Math.max(1e-6, expTerm))
      : strikePrice + sigmaOpt * Math.log(Math.max(1e-6, expTerm));

  // Solve P_straight(y0; c, T) = targetStraightAtAnchor linearly for coupon c
  const disc0 = Math.exp(-ANCHOR_BENCHMARK_YIELD * maturityYears);
  const annuity0 = (1 - disc0) / ANCHOR_BENCHMARK_YIELD;
  const calibratedCoupon = clamp(
    (targetStraightAtAnchor / 100 - disc0) / Math.max(1e-6, annuity0),
    0.005,
    0.16,
  );

  const curvePoints: EmbeddedCurvePoint[] = [];
  for (let i = 0; i < CURVE_SAMPLES; i++) {
    const y =
      CURVE_MIN_YIELD +
      ((CURVE_MAX_YIELD - CURVE_MIN_YIELD) * i) / (CURVE_SAMPLES - 1);
    const ev = evaluateEmbeddedBond(
      y,
      calibratedCoupon,
      maturityYears,
      strikePrice,
      sigmaOpt,
      p.optionType,
    );
    curvePoints.push({
      benchmarkYield: y,
      straightPrice: ev.straightPrice,
      embeddedPrice: ev.embeddedPrice,
      optionValue: ev.optionValue,
      localConvexity: ev.localConvexity,
    });
  }

  const anchorEval = evaluateEmbeddedBond(
    ANCHOR_BENCHMARK_YIELD,
    calibratedCoupon,
    maturityYears,
    strikePrice,
    sigmaOpt,
    p.optionType,
  );

  const fdShift = 0.0025; // 25 bps CFA standard curve bump
  const pvPlusCurve = evaluateEmbeddedBond(
    ANCHOR_BENCHMARK_YIELD + fdShift,
    calibratedCoupon,
    maturityYears,
    strikePrice,
    sigmaOpt,
    p.optionType,
  ).embeddedPrice;
  const pvMinusCurve = evaluateEmbeddedBond(
    ANCHOR_BENCHMARK_YIELD - fdShift,
    calibratedCoupon,
    maturityYears,
    strikePrice,
    sigmaOpt,
    p.optionType,
  ).embeddedPrice;

  const curveFiniteDiffEffDur = computeEffectiveDuration(
    pvMinusCurve,
    pvPlusCurve,
    anchorEval.embeddedPrice,
    fdShift,
  );
  const curveFiniteDiffEffCon = computeEffectiveConvexity(
    pvMinusCurve,
    pvPlusCurve,
    anchorEval.embeddedPrice,
    fdShift,
  );

  const inflectionYield =
    p.optionType === 0
      ? findCallableInflectionYield(calibratedCoupon, maturityYears, strikePrice, sigmaOpt)
      : null;
  const inflectionPrice =
    inflectionYield !== null
      ? evaluateEmbeddedBond(
          inflectionYield,
          calibratedCoupon,
          maturityYears,
          strikePrice,
          sigmaOpt,
          0,
        ).embeddedPrice
      : null;

  // Exact Equations (3) repricing at signed ΔCurve and symmetric ±|ΔCurve|
  const activeDeltaCurve = p.curveShiftBps / 10000;
  const symShiftBps = Math.abs(p.curveShiftBps) >= 1 ? Math.abs(p.curveShiftBps) : 100;
  const symDelta = symShiftBps / 10000;

  const activeChange = computeCurvePriceChangePct(p.effDur, p.effCon, activeDeltaCurve);
  const upChange = computeCurvePriceChangePct(p.effDur, p.effCon, symDelta);
  const downChange = computeCurvePriceChangePct(p.effDur, p.effCon, -symDelta);

  const embedded: EmbeddedOptionAnalytics = {
    optionType: p.optionType,
    anchorYield: ANCHOR_BENCHMARK_YIELD,
    strikePrice,
    sigmaOpt,
    straightAnchorPrice: anchorEval.straightPrice,
    embeddedAnchorPrice: anchorEval.embeddedPrice,
    anchorOptionValue: anchorEval.optionValue,
    inflectionYield,
    inflectionPrice,
    curvePoints,
    activeChange,
    activeShockedPrice: p.initialPrice * (1 + activeChange.totalPctChange),
    upShiftBps: symShiftBps,
    upChange,
    upShockedPrice: p.initialPrice * (1 + upChange.totalPctChange),
    downChange,
    downShockedPrice: p.initialPrice * (1 + downChange.totalPctChange),
    asymmetryGapPct: Math.abs(upChange.totalPctChange) - Math.abs(downChange.totalPctChange),
    curveFiniteDiffEffDur,
    curveFiniteDiffEffCon,
  };

  // ── 2. Key Rate Duration (KRD) Shaping Risk Analytics (Mode 1) ─────────
  const scenarioMeta: KrdScenarioMeta = KRD_SCENARIOS[p.krdScenario];
  let sumKrd = 0;
  let totalKrdPctChange = 0;

  const tenors: KrdTenorAttribution[] = EXAMPLE_3_KRD_LADDER.map((item, idx) => {
    const baseShiftBps = scenarioMeta.shortShiftsBps[idx] ?? 0;
    const tiltBps = idx < 2 ? p.krdShortTiltBps : p.krdLongTiltBps;
    const shiftBps = baseShiftBps + tiltBps;
    const pctChange = -item.krd * (shiftBps / 10000);
    sumKrd += item.krd;
    totalKrdPctChange += pctChange;
    return {
      bondLabel: item.bondLabel,
      tenorLabel: item.tenorLabel,
      tenorYears: item.tenorYears,
      krd: item.krd,
      baseShiftBps,
      shiftBps,
      pctChange,
    };
  });

  const t0 = tenors[0]!;
  const t1 = tenors[1]!;
  const t2 = tenors[2]!;
  const t3 = tenors[3]!;
  const shortKrdWeight = EXAMPLE_3_KRD_LADDER[0].krd + EXAMPLE_3_KRD_LADDER[1].krd;
  const longKrdWeight = EXAMPLE_3_KRD_LADDER[2].krd + EXAMPLE_3_KRD_LADDER[3].krd;
  const weightedShortShiftBps =
    (t0.krd * t0.shiftBps + t1.krd * t1.shiftBps) / shortKrdWeight;
  const weightedLongShiftBps =
    (t2.krd * t2.shiftBps + t3.krd * t3.shiftBps) / longKrdWeight;

  const krd: KrdAnalytics = {
    scenarioId: scenarioMeta.id,
    scenarioName: scenarioMeta.name,
    tenors,
    sumKrd,
    totalPctChange: totalKrdPctChange,
    weightedShortShiftBps,
    weightedLongShiftBps,
    exhibit5Portfolio: computePortfolioKrd(EXHIBIT_5_GOV_PORTFOLIO),
  };

  // ── 3. Empirical vs. Analytical Duration Analytics (Mode 2) ────────────
  // Δs = ρ * (σ_s / σ_y) * Δy  =>  Δy_net = (1 + ρ * σ_s / σ_y) * Δy
  const passThroughFactor = 1 + p.benchmarkSpreadCorr * p.spreadVolRatio;
  const analyticalDuration = p.effDur;
  const empiricalDuration = analyticalDuration * passThroughFactor;

  const impliedSpreadShiftBps =
    p.benchmarkSpreadCorr * p.spreadVolRatio * p.curveShiftBps;
  const netYieldShiftBps = p.curveShiftBps + impliedSpreadShiftBps;

  // Use positive option-free-like convexity or user convexity consistently for both curves
  const empConvBase = p.effCon;
  const analyticalMove = computeCurvePriceChangePct(
    analyticalDuration,
    empConvBase,
    p.curveShiftBps / 10000,
  ).totalPctChange;
  const empiricalMove = computeCurvePriceChangePct(
    analyticalDuration,
    empConvBase,
    netYieldShiftBps / 10000,
  ).totalPctChange;

  const empPoints: EmpiricalCurvePoint[] = [];
  const empSteps = 61;
  for (let i = 0; i < empSteps; i++) {
    const shiftBps = -250 + (500 * i) / (empSteps - 1);
    const spreadBps = p.benchmarkSpreadCorr * p.spreadVolRatio * shiftBps;
    const netBps = shiftBps + spreadBps;
    empPoints.push({
      benchmarkShiftBps: shiftBps,
      spreadResponseBps: spreadBps,
      netYieldShiftBps: netBps,
      analyticalPctChange: computeCurvePriceChangePct(
        analyticalDuration,
        empConvBase,
        shiftBps / 10000,
      ).totalPctChange,
      empiricalPctChange: computeCurvePriceChangePct(
        analyticalDuration,
        empConvBase,
        netBps / 10000,
      ).totalPctChange,
    });
  }

  const empirical: EmpiricalDurationAnalytics = {
    analyticalDuration,
    empiricalDuration,
    passThroughFactor,
    benchmarkSpreadCorr: p.benchmarkSpreadCorr,
    spreadVolRatio: p.spreadVolRatio,
    benchmarkShiftBps: p.curveShiftBps,
    impliedSpreadShiftBps,
    netYieldShiftBps,
    analyticalPctChange: analyticalMove,
    empiricalPctChange: empiricalMove,
    compressionGapPct: empiricalMove - analyticalMove,
    curvePoints: empPoints,
  };

  return {
    mode: p.mode,
    optionType: p.optionType,
    initialPrice: p.initialPrice,
    effDur: p.effDur,
    effCon: p.effCon,
    curveShiftBps: p.curveShiftBps,
    embedded,
    krd,
    empirical,
  };
}

/**
 * Computes a 2D sensitivity grid matching `SensitivityGrid2D` for Heatmap2D:
 *  - Modes 0 & 2: %ΔPVFull across (Benchmark Curve Shift ΔCurve bps × Effective Convexity)
 *  - Mode 1 (KRD): Portfolio %ΔPVFull across (1Y/5Y Short Shift bps × 10Y/20Y Long Shift bps)
 */
export function computeEffDurGrid(
  rawParams: EffectiveDurationKrdParams,
  gridSize = 28,
): EffDurGrid {
  const p = sanitizeParams(rawParams);
  const n = clamp(Math.round(finiteOr(gridSize, 28)), 4, 60);

  if (p.mode === 1) {
    // KRD Mode: X = 1Y/5Y Short Shift (-120 to +120 bps), Y = 10Y/20Y Long Shift (-120 to +120 bps)
    const xValues = Array.from({ length: n }, (_, i) => -120 + (240 * i) / (n - 1));
    const yValues = Array.from({ length: n }, (_, i) => -120 + (240 * i) / (n - 1));
    const shortKrd = EXAMPLE_3_KRD_LADDER[0].krd + EXAMPLE_3_KRD_LADDER[1].krd;
    const longKrd = EXAMPLE_3_KRD_LADDER[2].krd + EXAMPLE_3_KRD_LADDER[3].krd;

    let minVal = Number.POSITIVE_INFINITY;
    let maxVal = Number.NEGATIVE_INFINITY;
    const values: Array<Array<number | null>> = yValues.map((longBps) =>
      xValues.map((shortBps) => {
        const pct = -shortKrd * (shortBps / 10000) - longKrd * (longBps / 10000);
        if (pct < minVal) minVal = pct;
        if (pct > maxVal) maxVal = pct;
        return pct;
      }),
    );

    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal - minVal < 1e-9) {
      minVal = -0.05;
      maxVal = 0.05;
    }

    return {
      mode: 1,
      xValues,
      yValues,
      values,
      minVal,
      clampedMaxVal: maxVal,
    };
  }

  // Modes 0 & 2: X = Benchmark Curve Shift (-300 to +300 bps), Y = Effective Convexity (-1000 to +500)
  const xValues = Array.from({ length: n }, (_, i) => -300 + (600 * i) / (n - 1));
  const yValues = Array.from({ length: n }, (_, i) => -1000 + (1500 * i) / (n - 1));
  const passThrough =
    p.mode === 2 ? 1 + p.benchmarkSpreadCorr * p.spreadVolRatio : 1;

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = yValues.map((effConVal) =>
    xValues.map((shiftBps) => {
      const effectiveShift = (shiftBps / 10000) * passThrough;
      const pct = computeCurvePriceChangePct(
        p.effDur,
        effConVal,
        effectiveShift,
      ).totalPctChange;
      if (pct < minVal) minVal = pct;
      if (pct > maxVal) maxVal = pct;
      return pct;
    }),
  );

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal - minVal < 1e-9) {
    minVal = -0.1;
    maxVal = 0.1;
  }

  return {
    mode: p.mode,
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
