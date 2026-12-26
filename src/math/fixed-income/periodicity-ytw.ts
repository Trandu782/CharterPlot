export interface PeriodicityYtwParams {
  [key: string]: number;
  /** 0 = Yield-to-Worst ladder, 1 = Periodicity equivalence */
  mode: number;
  /** Stated annual percentage rate APR_m (decimal, supports negative yields) */
  statedApr: number;
  /** Source compounding periodicity m: 1, 2, 4, or 12 */
  sourcePeriodicity: number;
  /** Target compounding periodicity n: 1, 2, 4, or 12 */
  targetPeriodicity: number;
  /** Bond flat price per 100 par */
  bondPrice: number;
  /** Annual coupon rate (decimal) */
  couponRate: number;
  /** Coupon payments per year: 1, 2, or 4 */
  couponFrequency: number;
  /** Time to maturity in years */
  maturityYears: number;
  /** First callable year (1 <= firstCallYear <= maturityYears - 1) */
  firstCallYear: number;
  /** Initial call price per 100 par at firstCallYear */
  initialCallPrice: number;
}

export interface CallScheduleEntry {
  year: number;
  redemptionPrice: number;
  isMaturity: boolean;
  label: string;
}

export interface RedemptionYieldPoint {
  year: number;
  redemptionPrice: number;
  yieldValue: number;
  isMaturity: boolean;
  isBinding: boolean;
  label: string;
  spreadToYtmBps: number;
}

export interface PriceYtwSweepPoint {
  price: number;
  ytw: number;
  ytm: number;
  ytcFirst: number;
  bindingYear: number;
  isCallBinding: boolean;
}

export interface PeriodicityCurvePoint {
  n: number;
  apr: number;
}

export interface PeriodicityBenchmarkRow {
  n: number;
  label: string;
  apr: number;
}

export interface PeriodicityYtwResult {
  mode: 0 | 1;
  // Periodicity & day-count outputs
  statedApr: number;
  sourcePeriodicity: 1 | 2 | 4 | 12;
  targetPeriodicity: 1 | 2 | 4 | 12;
  convertedApr: number;
  ear: number;
  continuousRate: number;
  geySource: number;
  geyTarget: number;
  periodicityDiffBps: number;
  periodicityTable: PeriodicityBenchmarkRow[];
  periodicityCurve: PeriodicityCurvePoint[];
  // Callable bond YTC / YTM / YTW outputs
  bondPrice: number;
  couponRate: number;
  couponFrequency: 1 | 2 | 4;
  maturityYears: number;
  firstCallYear: number;
  initialCallPrice: number;
  currentYield: number;
  redemptionYields: RedemptionYieldPoint[];
  ytcFirst: number;
  ytm: number;
  ytw: number;
  bindingYear: number;
  bindingRedemptionPrice: number;
  bindingLabel: string;
  isCallBinding: boolean;
  callDragBps: number;
  geyYtw: number;
  switchoverPrice: number | null;
  priceYtwSweep: PriceYtwSweepPoint[];
}

export const DEFAULT_PERIODICITY_YTW_PARAMS: PeriodicityYtwParams = {
  mode: 0,
  statedApr: 0.04564,
  sourcePeriodicity: 1,
  targetPeriodicity: 2,
  bondPrice: 106.5,
  couponRate: 0.065,
  couponFrequency: 2,
  maturityYears: 7,
  firstCallYear: 3,
  initialCallPrice: 103.25,
};

const PAR_VALUE = 100;
const MIN_GROSS_FACTOR = 0.01;
const VALID_PERIODICITIES: ReadonlyArray<1 | 2 | 4 | 12> = [1, 2, 4, 12];
const VALID_COUPON_FREQS: ReadonlyArray<1 | 2 | 4> = [1, 2, 4];

function safeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snapToDiscrete<T extends number>(
  value: number,
  allowed: ReadonlyArray<T>,
  fallback: T,
): T {
  if (!Number.isFinite(value) || allowed.length === 0) return fallback;
  let best: T = allowed[0] ?? fallback;
  let bestDist = Math.abs(value - best);
  for (let i = 1; i < allowed.length; i++) {
    const candidate = allowed[i];
    if (candidate === undefined) continue;
    const dist = Math.abs(value - candidate);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

/**
 * Converts a stated annual percentage rate APR_m (compounded m times/year)
 * to an equivalent stated rate APR_n (compounded n times/year):
 *   APR_n = n * ((1 + APR_m / m)^(m / n) - 1)
 * Guards 1 + APR_m / m >= 0.01 to prevent NaN/complex roots while supporting negative yields.
 */
export function convertPeriodicity(aprM: number, m: number, n: number): number {
  const safeM = Number.isFinite(m) && m > 0 ? m : 1;
  const safeN = Number.isFinite(n) && n > 0 ? n : 1;
  const safeApr = safeFinite(aprM, 0);
  const gross = Math.max(MIN_GROSS_FACTOR, 1 + safeApr / safeM);
  return safeN * (Math.pow(gross, safeM / safeN) - 1);
}

/**
 * Effective Annual Rate (periodicity = 1) equivalent to APR_m.
 */
export function computeEffectiveAnnualRate(aprM: number, m: number): number {
  return convertPeriodicity(aprM, m, 1);
}

/**
 * Continuous-compounding limit ln(1 + EAR) = m * ln(1 + APR_m / m).
 */
export function computeContinuousRate(aprM: number, m: number): number {
  const safeM = Number.isFinite(m) && m > 0 ? m : 1;
  const safeApr = safeFinite(aprM, 0);
  const gross = Math.max(MIN_GROSS_FACTOR, 1 + safeApr / safeM);
  return safeM * Math.log(gross);
}

/**
 * Current Yield: CY = Annual Coupon / Bond Price.
 */
export function computeCurrentYield(
  couponRate: number,
  bondPrice: number,
  par = PAR_VALUE,
): number {
  const safeCoupon = Math.max(0, safeFinite(couponRate, 0));
  const safePrice = Math.max(1e-6, safeFinite(bondPrice, par));
  const safePar = par > 0 && Number.isFinite(par) ? par : PAR_VALUE;
  return (safeCoupon * safePar) / safePrice;
}

/**
 * 30/360 to ACT/ACT Government Equivalent Yield approximation:
 *   Yield_{ACT/ACT} = (365 / 360) * Yield_{30/360}
 */
export function computeGovernmentEquivalentYield(yield30360: number): number {
  return (365 / 360) * safeFinite(yield30360, 0);
}

/**
 * Exact bond present value to a specified redemption horizon and redemption price.
 */
export function priceBondToRedemption(
  couponRate: number,
  annualYield: number,
  years: number,
  frequency: number,
  redemptionPrice = PAR_VALUE,
  par = PAR_VALUE,
): number {
  const f = Number.isFinite(frequency) && frequency > 0 ? Math.round(frequency) : 2;
  const nPeriods = Math.max(1, Math.round(Math.max(0.01, safeFinite(years, 1)) * f));
  const pmt = (Math.max(0, safeFinite(couponRate, 0)) * par) / f;
  const red = Math.max(0, safeFinite(redemptionPrice, par));
  const r = safeFinite(annualYield, 0) / f;
  const gross = Math.max(MIN_GROSS_FACTOR, 1 + r);

  let pv = 0;
  let discount = gross;
  for (let k = 1; k <= nPeriods; k++) {
    const cf = k === nPeriods ? pmt + red : pmt;
    pv += cf / discount;
    discount *= gross;
  }
  return pv;
}

/**
 * Evaluates bond price PV(r) and derivative dPV/dr with respect to periodic rate r = y / f.
 */
function evalPriceAndDeriv(
  periodicRate: number,
  pmt: number,
  redemptionPrice: number,
  nPeriods: number,
): { price: number; deriv: number } {
  const gross = Math.max(MIN_GROSS_FACTOR, 1 + periodicRate);
  let price = 0;
  let deriv = 0;
  let discount = gross;
  for (let k = 1; k <= nPeriods; k++) {
    const cf = k === nPeriods ? pmt + redemptionPrice : pmt;
    const pvCf = cf / discount;
    price += pvCf;
    deriv -= (k * pvCf) / gross;
    discount *= gross;
  }
  return { price, deriv };
}

/**
 * Hybrid bisection + Newton-Raphson bond IRR solver.
 * Returns annualized stated yield y = f * r such that PV(y) = targetPrice.
 * Supports zero-coupon bonds (exact closed-form), callable horizons, and negative yields.
 */
export function solveBondYield(
  targetPrice: number,
  couponRate: number,
  years: number,
  frequency: number,
  redemptionPrice = PAR_VALUE,
  par = PAR_VALUE,
): number {
  const f = Number.isFinite(frequency) && frequency > 0 ? Math.round(frequency) : 2;
  const safeYears = Math.max(1 / f, safeFinite(years, 1));
  const nPeriods = Math.max(1, Math.round(safeYears * f));
  const safePar = Number.isFinite(par) && par > 0 ? par : PAR_VALUE;
  const safePrice = Math.max(1e-4, safeFinite(targetPrice, safePar));
  const safeCoupon = Math.max(0, safeFinite(couponRate, 0));
  const safeRedemption = Math.max(1e-4, safeFinite(redemptionPrice, safePar));
  const pmt = (safeCoupon * safePar) / f;

  // Exact closed-form for zero-coupon bonds (preserves machine precision for positive & negative yields)
  if (pmt === 0) {
    const periodicRate = Math.pow(safeRedemption / safePrice, 1 / nPeriods) - 1;
    return periodicRate * f;
  }

  // Establish bracket [lo, hi] for periodic rate r where PV(lo) >= targetPrice >= PV(hi)
  let lo = -0.95;
  let hi = 2.0;

  // Ensure lower bound produces PV(lo) >= targetPrice (PV increases as r decreases toward -0.99)
  while (evalPriceAndDeriv(lo, pmt, safeRedemption, nPeriods).price < safePrice && lo > -0.989) {
    lo = 0.5 * (lo - 0.99);
  }

  // Ensure upper bound produces PV(hi) <= targetPrice
  let expandCount = 0;
  while (evalPriceAndDeriv(hi, pmt, safeRedemption, nPeriods).price > safePrice && expandCount < 25) {
    hi *= 2;
    expandCount++;
  }

  // Initial guess via standard approximate yield formula, clamped strictly inside (lo, hi)
  const approxPeriodic =
    (pmt + (safeRedemption - safePrice) / nPeriods) / (0.5 * (safeRedemption + safePrice));
  let r = Number.isFinite(approxPeriodic)
    ? clamp(approxPeriodic, lo + 1e-6, hi - 1e-6)
    : 0.5 * (lo + hi);

  const tolPrice = 1e-12 * Math.max(1, safePrice);
  const tolRate = 1e-13;

  for (let iter = 0; iter < 100; iter++) {
    const { price, deriv } = evalPriceAndDeriv(r, pmt, safeRedemption, nPeriods);
    const diff = price - safePrice;

    if (Math.abs(diff) <= tolPrice) {
      return r * f;
    }

    if (diff > 0) {
      lo = r;
    } else {
      hi = r;
    }

    if (hi - lo <= tolRate) {
      return 0.5 * (lo + hi) * f;
    }

    // Attempt Newton-Raphson step; fall back to bisection if out of strict bracket
    const newtonStep = deriv !== 0 && Number.isFinite(deriv) ? r - diff / deriv : Number.NaN;
    if (Number.isFinite(newtonStep) && newtonStep > lo && newtonStep < hi) {
      r = newtonStep;
    } else {
      r = 0.5 * (lo + hi);
    }
  }

  return 0.5 * (lo + hi) * f;
}

/**
 * Builds a linearly stepping annual call schedule from firstCallYear (at initialCallPrice)
 * down to maturityYears (at par = 100).
 */
export function buildLinearCallSchedule(
  firstCallYear: number,
  maturityYears: number,
  initialCallPrice: number,
  par = PAR_VALUE,
): CallScheduleEntry[] {
  const safeMat = Math.max(2, Math.round(safeFinite(maturityYears, 7)));
  const safeFirst = clamp(Math.round(safeFinite(firstCallYear, 3)), 1, safeMat - 1);
  const safeCallPrice = Math.max(par, safeFinite(initialCallPrice, par));
  const span = Math.max(1, safeMat - safeFirst);

  const schedule: CallScheduleEntry[] = [];
  let callIndex = 1;

  for (let year = safeFirst; year <= safeMat; year++) {
    const isMaturity = year === safeMat;
    const progress = (year - safeFirst) / span;
    const redemptionPrice = isMaturity
      ? par
      : safeCallPrice + progress * (par - safeCallPrice);

    schedule.push({
      year,
      redemptionPrice,
      isMaturity,
      label: isMaturity ? `YTM (Yr ${year})` : `YTC ${callIndex} (Yr ${year})`,
    });
    if (!isMaturity) {
      callIndex++;
    }
  }

  return schedule;
}

/**
 * Evaluates YTC/YTM across a given call schedule and identifies the binding Yield-to-Worst.
 */
export function evaluateCallSchedule(
  bondPrice: number,
  couponRate: number,
  couponFrequency: number,
  schedule: CallScheduleEntry[],
  par = PAR_VALUE,
): {
  redemptionYields: RedemptionYieldPoint[];
  ytcFirst: number;
  ytm: number;
  ytw: number;
  bindingYear: number;
  bindingRedemptionPrice: number;
  bindingLabel: string;
  isCallBinding: boolean;
} {
  const safeSchedule =
    schedule.length > 0
      ? schedule
      : buildLinearCallSchedule(3, 7, 103.25, par);

  const rawPoints = safeSchedule.map((entry) => ({
    ...entry,
    yieldValue: solveBondYield(
      bondPrice,
      couponRate,
      entry.year,
      couponFrequency,
      entry.redemptionPrice,
      par,
    ),
  }));

  const fallbackPoint = {
    year: 7,
    redemptionPrice: par,
    isMaturity: true,
    label: 'YTM (Yr 7)',
    yieldValue: 0,
  };
  const firstCallEntry = rawPoints[0] ?? fallbackPoint;
  const maturityEntry =
    rawPoints.find((p) => p.isMaturity) ?? rawPoints[rawPoints.length - 1] ?? firstCallEntry;

  let binding = firstCallEntry;
  for (let i = 1; i < rawPoints.length; i++) {
    const candidate = rawPoints[i];
    if (candidate && candidate.yieldValue < binding.yieldValue - 1e-12) {
      binding = candidate;
    }
  }

  const ytm = maturityEntry.yieldValue;
  const redemptionYields: RedemptionYieldPoint[] = rawPoints.map((pt) => ({
    year: pt.year,
    redemptionPrice: pt.redemptionPrice,
    yieldValue: pt.yieldValue,
    isMaturity: pt.isMaturity,
    isBinding: pt.year === binding.year,
    label: pt.label,
    spreadToYtmBps: (pt.yieldValue - ytm) * 10000,
  }));

  return {
    redemptionYields,
    ytcFirst: firstCallEntry.yieldValue,
    ytm,
    ytw: binding.yieldValue,
    bindingYear: binding.year,
    bindingRedemptionPrice: binding.redemptionPrice,
    bindingLabel: binding.label,
    isCallBinding: !binding.isMaturity,
  };
}

/**
 * Finds the flat bond price where the binding YTW regime switches from maturity to a call date.
 * Returns null if no switchover occurs within [50, 150].
 */
function findSwitchoverPrice(
  couponRate: number,
  couponFrequency: number,
  schedule: CallScheduleEntry[],
): number | null {
  const evalAt = (price: number): boolean =>
    evaluateCallSchedule(price, couponRate, couponFrequency, schedule).isCallBinding;

  let lo = 50;
  let hi = 150;
  const lowIsCall = evalAt(lo);
  const highIsCall = evalAt(hi);

  if (lowIsCall === highIsCall) {
    return null;
  }

  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    if (evalAt(mid) === lowIsCall) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return 0.5 * (lo + hi);
}

/**
 * Main pure calculation engine for Periodicity Conversion, Government Equivalent Yield,
 * and Callable Bond Yield-to-Call / Yield-to-Worst analysis (CFA L1 Vol. 6 LM 7).
 */
export function computePeriodicityYtw(
  rawParams: PeriodicityYtwParams,
  explicitSchedule?: CallScheduleEntry[],
): PeriodicityYtwResult {
  const mode: 0 | 1 = safeFinite(rawParams.mode, 0) >= 0.5 ? 1 : 0;
  const sourcePeriodicity = snapToDiscrete(
    rawParams.sourcePeriodicity,
    VALID_PERIODICITIES,
    DEFAULT_PERIODICITY_YTW_PARAMS.sourcePeriodicity as 1 | 2 | 4 | 12,
  );
  const targetPeriodicity = snapToDiscrete(
    rawParams.targetPeriodicity,
    VALID_PERIODICITIES,
    DEFAULT_PERIODICITY_YTW_PARAMS.targetPeriodicity as 1 | 2 | 4 | 12,
  );
  const couponFrequency = snapToDiscrete(
    rawParams.couponFrequency,
    VALID_COUPON_FREQS,
    DEFAULT_PERIODICITY_YTW_PARAMS.couponFrequency as 1 | 2 | 4,
  );

  // Guard APR_m so 1 + APR_m / m >= 0.01
  const minSafeApr = (MIN_GROSS_FACTOR - 1) * sourcePeriodicity;
  const statedApr = Math.max(
    minSafeApr,
    safeFinite(rawParams.statedApr, DEFAULT_PERIODICITY_YTW_PARAMS.statedApr),
  );

  const bondPrice = clamp(
    safeFinite(rawParams.bondPrice, DEFAULT_PERIODICITY_YTW_PARAMS.bondPrice),
    20,
    250,
  );
  const couponRate = clamp(
    safeFinite(rawParams.couponRate, DEFAULT_PERIODICITY_YTW_PARAMS.couponRate),
    0,
    0.25,
  );
  const maturityYears = clamp(
    Math.round(safeFinite(rawParams.maturityYears, DEFAULT_PERIODICITY_YTW_PARAMS.maturityYears)),
    2,
    30,
  );
  const firstCallYear = clamp(
    Math.round(safeFinite(rawParams.firstCallYear, DEFAULT_PERIODICITY_YTW_PARAMS.firstCallYear)),
    1,
    maturityYears - 1,
  );
  const initialCallPrice = clamp(
    safeFinite(rawParams.initialCallPrice, DEFAULT_PERIODICITY_YTW_PARAMS.initialCallPrice),
    PAR_VALUE,
    130,
  );

  // 1. Periodicity conversion & day-count equivalents
  const convertedApr = convertPeriodicity(statedApr, sourcePeriodicity, targetPeriodicity);
  const ear = computeEffectiveAnnualRate(statedApr, sourcePeriodicity);
  const continuousRate = computeContinuousRate(statedApr, sourcePeriodicity);
  const geySource = computeGovernmentEquivalentYield(statedApr);
  const geyTarget = computeGovernmentEquivalentYield(convertedApr);
  const periodicityDiffBps = (convertedApr - statedApr) * 10000;

  const periodicityTable: PeriodicityBenchmarkRow[] = [
    { n: 1, label: 'Annual (1)', apr: convertPeriodicity(statedApr, sourcePeriodicity, 1) },
    { n: 2, label: 'Semiannual (2)', apr: convertPeriodicity(statedApr, sourcePeriodicity, 2) },
    { n: 4, label: 'Quarterly (4)', apr: convertPeriodicity(statedApr, sourcePeriodicity, 4) },
    { n: 12, label: 'Monthly (12)', apr: convertPeriodicity(statedApr, sourcePeriodicity, 12) },
  ];

  // Smooth periodicity curve for n in [1, 12] including exact integer landmarks
  const periodicityCurve: PeriodicityCurvePoint[] = [];
  const curveSteps = 55;
  for (let i = 0; i <= curveSteps; i++) {
    const n = 1 + (11 * i) / curveSteps;
    periodicityCurve.push({
      n,
      apr: convertPeriodicity(statedApr, sourcePeriodicity, n),
    });
  }

  // 2. Callable bond YTC / YTM / YTW ladder
  const schedule =
    explicitSchedule && explicitSchedule.length > 0
      ? explicitSchedule
      : buildLinearCallSchedule(firstCallYear, maturityYears, initialCallPrice, PAR_VALUE);

  const callEval = evaluateCallSchedule(
    bondPrice,
    couponRate,
    couponFrequency,
    schedule,
    PAR_VALUE,
  );

  const currentYield = computeCurrentYield(couponRate, bondPrice, PAR_VALUE);
  const callDragBps = (callEval.ytw - callEval.ytm) * 10000;
  const geyYtw = computeGovernmentEquivalentYield(callEval.ytw);

  // 3. Price-vs-YTW sweep illustrating the premium-to-discount switch from first call to maturity
  const sweepMin = Math.max(50, Math.min(80, Math.floor(bondPrice - 10)));
  const sweepMax = Math.min(150, Math.max(120, Math.ceil(bondPrice + 10)));
  const sweepSteps = 40;
  const priceYtwSweep: PriceYtwSweepPoint[] = [];

  for (let i = 0; i <= sweepSteps; i++) {
    const p = sweepMin + ((sweepMax - sweepMin) * i) / sweepSteps;
    const evalP = evaluateCallSchedule(p, couponRate, couponFrequency, schedule, PAR_VALUE);
    priceYtwSweep.push({
      price: p,
      ytw: evalP.ytw,
      ytm: evalP.ytm,
      ytcFirst: evalP.ytcFirst,
      bindingYear: evalP.bindingYear,
      isCallBinding: evalP.isCallBinding,
    });
  }

  const switchoverPrice = findSwitchoverPrice(couponRate, couponFrequency, schedule);

  return {
    mode,
    statedApr,
    sourcePeriodicity,
    targetPeriodicity,
    convertedApr,
    ear,
    continuousRate,
    geySource,
    geyTarget,
    periodicityDiffBps,
    periodicityTable,
    periodicityCurve,
    bondPrice,
    couponRate,
    couponFrequency,
    maturityYears,
    firstCallYear,
    initialCallPrice,
    currentYield,
    redemptionYields: callEval.redemptionYields,
    ytcFirst: callEval.ytcFirst,
    ytm: callEval.ytm,
    ytw: callEval.ytw,
    bindingYear: callEval.bindingYear,
    bindingRedemptionPrice: callEval.bindingRedemptionPrice,
    bindingLabel: callEval.bindingLabel,
    isCallBinding: callEval.isCallBinding,
    callDragBps,
    geyYtw,
    switchoverPrice,
    priceYtwSweep,
  };
}
