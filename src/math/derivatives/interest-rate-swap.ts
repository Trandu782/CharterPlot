export interface InterestRateSwapParams {
  [key: string]: number;
  /** 0 = Custom curve, 1 = LM 7 Ex. 1 (3Y Annual), 2 = Esterr Inc. (14Q), 3 = Fyleton (6S) */
  curvePreset: number;
  /** 1 = Pay-Fixed (receive floating), -1 = Receive-Fixed (pay floating) */
  positionSide: number;
  /** Notional principal in currency units */
  notional: number;
  /** Total swap tenor in years (Custom mode) */
  tenorYears: number;
  /** Payment frequency per year: 1 (Annual), 2 (Semiannual), 4 (Quarterly) */
  frequency: number;
  /** Short-end zero rate z_1 (decimal, Custom mode) */
  shortRate: number;
  /** Zero curve slope z_N - z_1 (decimal, Custom mode) */
  curveSlope: number;
  /** Instantaneous parallel curve shift Δr (decimal) */
  parallelShift: number;
  /** Elapsed settlement periods k (0 <= k <= N - 1) */
  elapsedPeriods: number;
  /** Floating-rate term loan credit spread (decimal, e.g. 0.015 = +150 bps) */
  loanSpread: number;
}

export interface SwapParRateResult {
  discountFactors: number[];
  impliedForwards: number[];
  pvFloating: number;
  sumDiscountFactors: number;
  parSwapRateByIfr: number;
  parSwapRateByDf: number;
  parSwapRate: number;
}

export interface SwapPeriodRow {
  periodIndex: number;
  timeYears: number;
  spotRate: number;
  discountFactor: number;
  initialIfr: number;
  shiftedIfr: number;
  remainingDf: number;
  isElapsed: boolean;
  periodicSettlement: number;
  pvSettlement: number;
  syntheticFixedRate: number;
  syntheticFixedPayment: number;
}

export interface InterestRateSwapOutput {
  curvePreset: number;
  presetLabel: string;
  positionSide: 1 | -1;
  positionLabel: string;
  notional: number;
  frequency: number;
  period: number;
  tenorYears: number;
  totalPeriods: number;
  elapsedPeriods: number;
  remainingPeriods: number;
  parallelShift: number;
  loanSpread: number;
  /** Original locked-in par swap rate s_N at inception */
  originalParRate: number;
  /** New par swap rate s_new for the remaining N - k periods after shift Δr */
  newParRate: number;
  /** Rate difference (s_new - s_N) */
  parRateChange: number;
  /** Sum of initial discount factors from t = 0 */
  initialSumDf: number;
  /** PV of floating leg at inception (per unit notional) */
  initialPvFloating: number;
  /** Sum of remaining discount factors from t = k */
  remainingSumDf: number;
  /** Remaining swap MTM value for the selected position */
  mtmValue: number;
  /** Remaining swap MTM for pay-fixed counterparty */
  payFixedMtm: number;
  /** Remaining swap MTM for receive-fixed counterparty */
  receiveFixedMtm: number;
  /** MTM as percent of notional */
  mtmPercentOfNotional: number;
  /** Pure roll-down MTM component (at Δr = 0, elapsed = k) */
  rollDownMtm: number;
  /** Pure curve-shift MTM component (mtmValue - rollDownMtm) */
  shiftMtm: number;
  /** Next active period's net settlement (or period 1 when k = 0) */
  nextPeriodicSettlement: number;
  /** Synthetic fixed borrowing rate (s_N + loanSpread) */
  syntheticFixedRate: number;
  /** Synthetic fixed periodic interest expense */
  syntheticFixedPeriodicExpense: number;
  /** Per-period schedule from i = 1..N */
  periods: SwapPeriodRow[];
}

export interface SwapMtmGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const DEFAULT_INTEREST_RATE_SWAP_PARAMS: InterestRateSwapParams = {
  curvePreset: 2,
  positionSide: 1,
  notional: 250_000_000,
  tenorYears: 3.5,
  frequency: 4,
  shortRate: 0.024,
  curveSlope: 0.016,
  parallelShift: 0,
  elapsedPeriods: 0,
  loanSpread: 0.015,
};

const MIN_DISCOUNT_DENOM = 0.01;
const MIN_SUM_DF = 1e-9;

/** LM 7 Example 1 exact 3-year annual zero rates (2.3960%, 3.4197%, 4.0005%) */
export const LM7_EX1_ZERO_RATES: readonly number[] = [0.02396, 0.034197, 0.040005];

function sanitize(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFrequency(raw: number): 1 | 2 | 4 {
  const v = sanitize(raw, 4);
  if (v <= 1.5) return 1;
  if (v <= 3) return 2;
  return 4;
}

function sanitizePreset(raw: number): 0 | 1 | 2 | 3 {
  const v = Math.round(sanitize(raw, 0));
  if (v === 1) return 1;
  if (v === 2) return 2;
  if (v === 3) return 3;
  return 0;
}

/**
 * Derive discount factors, implied forward rates, and the exact par swap rate
 * from an array of periodic-compounded zero rates z_1..z_N at payment frequency m.
 *
 * For annual frequency (m = 1, period = 1): DF_i = 1 / (1 + z_i)^i.
 * For sub-annual frequency (m = 2 or 4, period = 1/m): DF_i = 1 / (1 + z_i * period)^i.
 *
 * Both identities hold simultaneously:
 *   s_N = sum(IFR_i * DF_i) / sum(DF_i) = (1 - DF_N) / (period * sum(DF_i))
 */
export function solveParSwapRateFromZeros(
  zeroRates: readonly number[],
  frequency = 1,
): SwapParRateResult {
  const m = sanitizeFrequency(frequency);
  const period = 1 / m;
  const n = Math.max(1, zeroRates.length);

  const discountFactors: number[] = [];
  const impliedForwards: number[] = [];

  let prevDf = 1;
  let sumDf = 0;
  let pvFloating = 0;

  for (let i = 0; i < n; i++) {
    const zRaw = sanitize(zeroRates[i] ?? 0, 0);
    const base = Math.max(MIN_DISCOUNT_DENOM, 1 + zRaw * period);
    const df = 1 / Math.pow(base, i + 1);
    const safeDf = Math.max(1e-12, df);
    const ifr = (prevDf / safeDf - 1) / period;

    discountFactors.push(safeDf);
    impliedForwards.push(ifr);

    sumDf += safeDf;
    pvFloating += ifr * period * safeDf;
    prevDf = safeDf;
  }

  const safeSumDf = Math.max(MIN_SUM_DF, sumDf);
  const parSwapRateByIfr = pvFloating / (period * safeSumDf);
  const lastDf = discountFactors[n - 1] ?? 1;
  const parSwapRateByDf = (1 - lastDf) / (period * safeSumDf);

  return {
    discountFactors,
    impliedForwards,
    pvFloating,
    sumDiscountFactors: safeSumDf,
    parSwapRateByIfr,
    parSwapRateByDf,
    parSwapRate: parSwapRateByIfr,
  };
}

/**
 * Convert a sequence of implied forward rates IFR_1..IFR_N (at frequency m) into
 * consistent zero rates z_1..z_N so DF_i = prod_{j=1..i} 1 / (1 + IFR_j * period).
 */
function zerosFromImpliedForwards(ifrs: readonly number[], frequency: 1 | 2 | 4): number[] {
  const period = 1 / frequency;
  const zeros: number[] = [];
  let df = 1;
  for (let i = 0; i < ifrs.length; i++) {
    const ifr = sanitize(ifrs[i] ?? 0, 0);
    const step = Math.max(MIN_DISCOUNT_DENOM, 1 + ifr * period);
    df /= step;
    const z = (Math.pow(1 / Math.max(1e-12, df), 1 / (i + 1)) - 1) / period;
    zeros.push(z);
  }
  return zeros;
}

/**
 * Calibrate a deterministic smooth upward IFR curve whose leading entries match
 * exact CFA curriculum values and whose bootstrapped par swap rate equals targetParRate.
 */
function calibrateUpwardIfrCurve(
  leadingIfrs: readonly number[],
  totalPeriods: number,
  frequency: 1 | 2 | 4,
  targetParRate: number,
): number[] {
  const tailCount = Math.max(1, totalPeriods - leadingIfrs.length);
  const anchor = leadingIfrs[leadingIfrs.length - 1] ?? 0.01;

  const buildIfrs = (span: number): number[] => {
    const arr = [...leadingIfrs];
    for (let j = 1; j <= tailCount; j++) {
      const u = j / tailCount;
      arr.push(anchor + span * Math.pow(u, 0.85));
    }
    return arr;
  };

  let lo = 0;
  let hi = 0.25;
  for (let iter = 0; iter < 64; iter++) {
    const mid = 0.5 * (lo + hi);
    const zeros = zerosFromImpliedForwards(buildIfrs(mid), frequency);
    const { parSwapRate } = solveParSwapRateFromZeros(zeros, frequency);
    if (parSwapRate < targetParRate) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return zerosFromImpliedForwards(buildIfrs(0.5 * (lo + hi)), frequency);
}

/** Esterr Inc. (LM 7 Ex. 2–3): 14 quarters, IFR_1 = 0.50%, IFR_2 = 0.74%, exact s_14 = 2.05% */
export const ESTERR_14Q_ZERO_RATES: readonly number[] = calibrateUpwardIfrCurve(
  [0.005, 0.0074],
  14,
  4,
  0.0205,
);

/** Fyleton (LM 7 Ex. 4): 6 semiannual periods, IFR_1 = 0.71%, exact s_6 = 2.38% */
export const FYLETON_6S_ZERO_RATES: readonly number[] = calibrateUpwardIfrCurve(
  [0.0071],
  6,
  2,
  0.0238,
);

/**
 * Periodic net settlement value (LM 7 Eq. 4):
 *   Pay-fixed (positionSide = +1): (MRR - s_N) * Notional * Period
 *   Receive-fixed (positionSide = -1): (s_N - MRR) * Notional * Period
 */
export function computePeriodicSettlement(
  mrr: number,
  fixedRate: number,
  notional: number,
  period: number,
  positionSide: 1 | -1 = 1,
): number {
  const safeMrr = sanitize(mrr, 0);
  const safeFixed = sanitize(fixedRate, 0);
  const safeNotional = Math.max(0, sanitize(notional, 0));
  const safePeriod = Math.max(0, sanitize(period, 0));
  const sign = positionSide < 0 ? -1 : 1;
  return sign * (safeMrr - safeFixed) * safeNotional * safePeriod;
}

/**
 * Synthetic fixed-rate debt cash-flow decomposition (LM 7 Ex. 2 — Esterr Inc.):
 *   Floating loan payment = (MRR + loanSpread) * Notional * Period
 *   Pay-fixed swap settlement = (MRR - fixedRate) * Notional * Period
 *   Net cash outflow = (fixedRate + loanSpread) * Notional * Period (invariant to MRR)
 */
export function computeSyntheticFixedLoan(
  mrr: number,
  fixedRate: number,
  loanSpread: number,
  notional: number,
  period: number,
): {
  floatingLoanPayment: number;
  swapSettlement: number;
  netInterestExpense: number;
  syntheticFixedRate: number;
} {
  const safeMrr = sanitize(mrr, 0);
  const safeFixed = sanitize(fixedRate, 0);
  const safeSpread = sanitize(loanSpread, 0);
  const safeNotional = Math.max(0, sanitize(notional, 0));
  const safePeriod = Math.max(0, sanitize(period, 0));

  const floatingLoanPayment = (safeMrr + safeSpread) * safeNotional * safePeriod;
  const swapSettlement = computePeriodicSettlement(
    safeMrr,
    safeFixed,
    safeNotional,
    safePeriod,
    1,
  );
  const netInterestExpense = floatingLoanPayment - swapSettlement;
  const syntheticFixedRate = safeFixed + safeSpread;

  return {
    floatingLoanPayment,
    swapSettlement,
    netInterestExpense,
    syntheticFixedRate,
  };
}

/**
 * Resolve total number of settlement periods N for a given parameter set.
 * Shared between the math engine and definition.ts dynamicBounds.
 */
export function resolveSwapTotalPeriods(
  params: Pick<InterestRateSwapParams, 'curvePreset' | 'tenorYears' | 'frequency'>,
): number {
  const preset = sanitizePreset(params.curvePreset);
  if (preset === 1) return LM7_EX1_ZERO_RATES.length;
  if (preset === 2) return ESTERR_14Q_ZERO_RATES.length;
  if (preset === 3) return FYLETON_6S_ZERO_RATES.length;

  const freq = sanitizeFrequency(params.frequency);
  const tenor = clamp(sanitize(params.tenorYears, 3), 1, 10);
  return clamp(Math.round(tenor * freq), 2, 40);
}

function buildInitialCurve(params: InterestRateSwapParams): {
  preset: 0 | 1 | 2 | 3;
  presetLabel: string;
  frequency: 1 | 2 | 4;
  zeroRates: number[];
} {
  const preset = sanitizePreset(params.curvePreset);
  if (preset === 1) {
    return {
      preset,
      presetLabel: 'LM 7 Ex. 1 · 3Y Annual Curve',
      frequency: 1,
      zeroRates: [...LM7_EX1_ZERO_RATES],
    };
  }
  if (preset === 2) {
    return {
      preset,
      presetLabel: 'Esterr Inc. · 14Q Quarterly Curve',
      frequency: 4,
      zeroRates: [...ESTERR_14Q_ZERO_RATES],
    };
  }
  if (preset === 3) {
    return {
      preset,
      presetLabel: 'Fyleton · 6S Semiannual Curve',
      frequency: 2,
      zeroRates: [...FYLETON_6S_ZERO_RATES],
    };
  }

  const frequency = sanitizeFrequency(params.frequency);
  const totalPeriods = resolveSwapTotalPeriods(params);
  const shortRate = clamp(sanitize(params.shortRate, 0.024), -0.02, 0.15);
  const slope = clamp(sanitize(params.curveSlope, 0.016), -0.06, 0.08);

  const zeroRates: number[] = [];
  for (let i = 0; i < totalPeriods; i++) {
    const u = totalPeriods > 1 ? i / (totalPeriods - 1) : 0;
    const z = shortRate + slope * Math.pow(u, 0.85);
    zeroRates.push(z);
  }

  return {
    preset,
    presetLabel: 'Custom Zero Curve',
    frequency,
    zeroRates,
  };
}

function evaluateRemainingMtm(
  initialIfrs: readonly number[],
  originalParRate: number,
  notional: number,
  period: number,
  elapsedPeriods: number,
  parallelShift: number,
): {
  remainingDfs: number[];
  remainingSumDf: number;
  newParRate: number;
  payFixedMtm: number;
} {
  const n = initialIfrs.length;
  const remainingDfs: number[] = new Array<number>(n).fill(0);

  let df = 1;
  let remainingSumDf = 0;
  let pvRemainingFloat = 0;
  let payFixedUnitMtm = 0;

  for (let i = elapsedPeriods; i < n; i++) {
    const shiftedIfr = (initialIfrs[i] ?? 0) + parallelShift;
    const denom = Math.max(MIN_DISCOUNT_DENOM, 1 + shiftedIfr * period);
    df /= denom;
    remainingDfs[i] = df;
    remainingSumDf += df;
    pvRemainingFloat += shiftedIfr * period * df;
    payFixedUnitMtm += (shiftedIfr - originalParRate) * period * df;
  }

  const safeRemainingSumDf = Math.max(MIN_SUM_DF, remainingSumDf);
  const newParRate = pvRemainingFloat / (period * safeRemainingSumDf);
  const payFixedMtm = notional * payFixedUnitMtm;

  return {
    remainingDfs,
    remainingSumDf: safeRemainingSumDf,
    newParRate,
    payFixedMtm,
  };
}

/**
 * Full interest rate swap pricing, FRA-strip decomposition, periodic settlement,
 * and remaining-period MTM valuation engine.
 */
export function computeInterestRateSwap(
  params: InterestRateSwapParams,
): InterestRateSwapOutput {
  const { preset, presetLabel, frequency, zeroRates } = buildInitialCurve(params);
  const period = 1 / frequency;
  const totalPeriods = zeroRates.length;
  const tenorYears = totalPeriods * period;

  const positionSide: 1 | -1 = sanitize(params.positionSide, 1) < 0 ? -1 : 1;
  const positionLabel = positionSide === 1 ? 'Pay-Fixed / Receive-Floating' : 'Receive-Fixed / Pay-Floating';
  const notional = clamp(sanitize(params.notional, DEFAULT_INTEREST_RATE_SWAP_PARAMS.notional), 100_000, 1_000_000_000);
  const parallelShift = clamp(sanitize(params.parallelShift, 0), -0.05, 0.05);
  const elapsedPeriods = clamp(Math.round(sanitize(params.elapsedPeriods, 0)), 0, Math.max(0, totalPeriods - 1));
  const loanSpread = clamp(sanitize(params.loanSpread, 0.015), 0, 0.06);

  const parResult = solveParSwapRateFromZeros(zeroRates, frequency);
  const originalParRate = parResult.parSwapRate;

  const currentEval = evaluateRemainingMtm(
    parResult.impliedForwards,
    originalParRate,
    notional,
    period,
    elapsedPeriods,
    parallelShift,
  );

  const rollDownEval = evaluateRemainingMtm(
    parResult.impliedForwards,
    originalParRate,
    notional,
    period,
    elapsedPeriods,
    0,
  );

  const payFixedMtm = currentEval.payFixedMtm;
  const receiveFixedMtm = -payFixedMtm;
  const mtmValue = positionSide * payFixedMtm;
  const rollDownMtm = positionSide * rollDownEval.payFixedMtm;
  const shiftMtm = mtmValue - rollDownMtm;
  const mtmPercentOfNotional = notional > 0 ? mtmValue / notional : 0;

  const syntheticFixedRate = originalParRate + loanSpread;
  const syntheticFixedPeriodicExpense = syntheticFixedRate * notional * period;

  const periods: SwapPeriodRow[] = [];
  for (let i = 0; i < totalPeriods; i++) {
    const initialIfr = parResult.impliedForwards[i] ?? 0;
    const isElapsed = i < elapsedPeriods;
    const shiftedIfr = isElapsed ? initialIfr : initialIfr + parallelShift;
    const remainingDf = isElapsed ? 0 : (currentEval.remainingDfs[i] ?? 0);
    const periodicSettlement = computePeriodicSettlement(
      shiftedIfr,
      originalParRate,
      notional,
      period,
      positionSide,
    );
    const pvSettlement = isElapsed ? 0 : periodicSettlement * remainingDf;

    periods.push({
      periodIndex: i + 1,
      timeYears: (i + 1) * period,
      spotRate: zeroRates[i] ?? 0,
      discountFactor: parResult.discountFactors[i] ?? 1,
      initialIfr,
      shiftedIfr,
      remainingDf,
      isElapsed,
      periodicSettlement,
      pvSettlement,
      syntheticFixedRate,
      syntheticFixedPayment: syntheticFixedPeriodicExpense,
    });
  }

  const nextActiveRow = periods[elapsedPeriods] ?? periods[0];
  const nextPeriodicSettlement = nextActiveRow?.periodicSettlement ?? 0;

  return {
    curvePreset: preset,
    presetLabel,
    positionSide,
    positionLabel,
    notional,
    frequency,
    period,
    tenorYears,
    totalPeriods,
    elapsedPeriods,
    remainingPeriods: totalPeriods - elapsedPeriods,
    parallelShift,
    loanSpread,
    originalParRate,
    newParRate: currentEval.newParRate,
    parRateChange: currentEval.newParRate - originalParRate,
    initialSumDf: parResult.sumDiscountFactors,
    initialPvFloating: parResult.pvFloating,
    remainingSumDf: currentEval.remainingSumDf,
    mtmValue,
    payFixedMtm,
    receiveFixedMtm,
    mtmPercentOfNotional,
    rollDownMtm,
    shiftMtm,
    nextPeriodicSettlement,
    syntheticFixedRate,
    syntheticFixedPeriodicExpense,
    periods,
  };
}

/**
 * Compute 2D Swap MTM sensitivity grid across:
 *   xValues: Parallel curve shift Δr in [-3.0%, +3.0%]
 *   yValues: Elapsed settlement periods k in [0, N - 1]
 */
export function computeSwapMtmGrid(
  params: InterestRateSwapParams,
  gridSize = 26,
): SwapMtmGrid {
  const safeCols = clamp(Math.round(sanitize(gridSize, 26)), 5, 64);
  const { frequency, zeroRates } = buildInitialCurve(params);
  const period = 1 / frequency;
  const totalPeriods = zeroRates.length;
  const positionSide: 1 | -1 = sanitize(params.positionSide, 1) < 0 ? -1 : 1;
  const notional = clamp(sanitize(params.notional, DEFAULT_INTEREST_RATE_SWAP_PARAMS.notional), 100_000, 1_000_000_000);

  const parResult = solveParSwapRateFromZeros(zeroRates, frequency);
  const originalParRate = parResult.parSwapRate;

  const shiftMin = -0.03;
  const shiftMax = 0.03;
  const xValues: number[] = Array.from(
    { length: safeCols },
    (_, idx) => shiftMin + ((shiftMax - shiftMin) * idx) / (safeCols - 1),
  );

  const yValues: number[] = Array.from({ length: totalPeriods }, (_, k) => k);
  const values: Array<Array<number | null>> = [];

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < yValues.length; yIdx++) {
    const k = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < xValues.length; xIdx++) {
      const shift = xValues[xIdx]!;
      const evalRes = evaluateRemainingMtm(
        parResult.impliedForwards,
        originalParRate,
        notional,
        period,
        k,
        shift,
      );
      const val = positionSide * evalRes.payFixedMtm;
      row.push(val);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = -1;
    maxVal = 1;
  } else if (Math.abs(maxVal - minVal) < 1e-6) {
    minVal -= 1;
    maxVal += 1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
