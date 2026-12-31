export type ForwardMtmMode = 0 | 1 | 2 | 3;

export interface ForwardMtmLifecycleParams {
  /** 0 = short-equity, 1 = long-equity, 2 = long-fx, 3 = short-fx */
  mode: number;
  /** Fixed contract forward price F_0(T) set at inception (> 0) */
  forwardPrice: number;
  /** Current spot price S_t at elapsed time t (> 0) */
  spotPrice: number;
  /** Risk-free rate r (equity) or domestic/price-currency rate r_d (FX), >= -0.02 */
  riskFreeRate: number;
  /** Foreign/base-currency risk-free rate r_f (FX mode), >= -0.02 */
  foreignRate: number;
  /** Total contract tenor T in years (> 0) */
  tenor: number;
  /** Elapsed time t since inception in years (clamped to 0 <= t <= T) */
  elapsedTime: number;
  /** Remaining present value of ownership benefits PV_t(I) (>= 0) */
  pvIncome: number;
  /** Remaining present value of carrying costs PV_t(C) (>= 0) */
  pvCost: number;
  /** Contract notional / multiplier (defaults to 1) */
  notional: number;
  [key: string]: number;
}

export interface ForwardLifecyclePoint {
  t: number;
  pvForwardPrice: number;
  breakevenSpot: number;
  mtmAtCurrentSpot: number;
}

export interface ForwardMtmLifecycleOutput {
  mode: ForwardMtmMode;
  modeLabel: string;
  isLong: boolean;
  isFx: boolean;
  forwardPrice: number;
  spotPrice: number;
  riskFreeRate: number;
  foreignRate: number;
  effectiveDiscountRate: number;
  tenor: number;
  elapsedTime: number;
  remainingTime: number;
  pvIncome: number;
  pvCost: number;
  notional: number;
  discountFactor: number;
  pvForwardPrice: number;
  breakevenSpot: number;
  adjustedSpot: number;
  mtmValueLong: number;
  mtmValueShort: number;
  mtmValue: number;
  mtmTotalValue: number;
  rateShockDeltaMtm: number;
  moneynessStatus: 'gain' | 'loss' | 'breakeven';
  lifecycleCurve: ForwardLifecyclePoint[];
}

export interface ForwardMtmSensitivityGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const MIN_FORWARD_RATE = -0.02;
export const MAX_FORWARD_RATE = 0.25;
export const MIN_TENOR = 0.05;
export const MAX_TENOR = 10;

export const DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS: ForwardMtmLifecycleParams = {
  mode: 0, // short-equity (LM 5 Ex. 3 VFO Biomian)
  forwardPrice: 300.84,
  spotPrice: 285,
  riskFreeRate: 0.04,
  foreignRate: 0.0075,
  tenor: 0.5,
  elapsedTime: 0.25,
  pvIncome: 0,
  pvCost: 0,
  notional: 1,
};

function sanitizeNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeMode(raw: number): ForwardMtmMode {
  const rounded = Math.round(sanitizeNumber(raw, 0));
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  if (rounded === 3) return 3;
  return 0;
}

function getModeMeta(mode: ForwardMtmMode): {
  label: string;
  isLong: boolean;
  isFx: boolean;
} {
  switch (mode) {
    case 1:
      return { label: 'Long equity forward', isLong: true, isFx: false };
    case 2:
      return { label: 'Long FX forward', isLong: true, isFx: true };
    case 3:
      return { label: 'Short FX forward', isLong: false, isFx: true };
    case 0:
    default:
      return { label: 'Short equity forward', isLong: false, isFx: false };
  }
}

function computeDiscountFactor(
  isFx: boolean,
  riskFreeRate: number,
  foreignRate: number,
  remainingTime: number,
): number {
  if (remainingTime <= 0) {
    return 1;
  }
  if (isFx) {
    return Math.exp(-(riskFreeRate - foreignRate) * remainingTime);
  }
  const base = Math.max(0.01, 1 + riskFreeRate);
  return Math.pow(base, -remainingTime);
}

/**
 * Pure CFA Level I forward contract MTM valuation engine (Vol. 7, LM 5).
 * Supports discrete compounding equity/asset forwards (Eqs. 1–7) and
 * continuous compounding FX forwards (Eq. 9).
 */
export function computeForwardMtmLifecycle(
  rawParams: ForwardMtmLifecycleParams,
): ForwardMtmLifecycleOutput {
  const mode = normalizeMode(rawParams.mode);
  const { label: modeLabel, isLong, isFx } = getModeMeta(mode);

  const forwardPrice = Math.max(
    0.0001,
    sanitizeNumber(rawParams.forwardPrice, DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.forwardPrice),
  );
  const spotPrice = Math.max(
    0,
    sanitizeNumber(rawParams.spotPrice, DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.spotPrice),
  );
  const riskFreeRate = clamp(
    sanitizeNumber(rawParams.riskFreeRate, DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.riskFreeRate),
    MIN_FORWARD_RATE,
    MAX_FORWARD_RATE,
  );
  const foreignRate = clamp(
    sanitizeNumber(rawParams.foreignRate, DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.foreignRate),
    MIN_FORWARD_RATE,
    MAX_FORWARD_RATE,
  );
  const tenor = clamp(
    sanitizeNumber(rawParams.tenor, DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.tenor),
    MIN_TENOR,
    MAX_TENOR,
  );
  const elapsedTime = clamp(
    sanitizeNumber(rawParams.elapsedTime, 0),
    0,
    tenor,
  );
  const remainingTime = Math.max(0, tenor - elapsedTime);

  const pvIncome = isFx ? 0 : Math.max(0, sanitizeNumber(rawParams.pvIncome, 0));
  const pvCost = isFx ? 0 : Math.max(0, sanitizeNumber(rawParams.pvCost, 0));
  const notional = Math.max(
    1,
    sanitizeNumber(rawParams.notional, DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.notional),
  );

  const discountFactor = computeDiscountFactor(isFx, riskFreeRate, foreignRate, remainingTime);
  const pvForwardPrice = forwardPrice * discountFactor;
  const breakevenSpot = pvForwardPrice + pvIncome - pvCost;
  const adjustedSpot = spotPrice - pvIncome + pvCost;

  const mtmValueLong = adjustedSpot - pvForwardPrice;
  const mtmValueShort = pvForwardPrice - adjustedSpot;
  const mtmValue = isLong ? mtmValueLong : mtmValueShort;
  const mtmTotalValue = mtmValue * notional;

  // Sensitivity to a +100 bps shock in r (or r_d in FX mode)
  const shockedRate = Math.min(MAX_FORWARD_RATE, riskFreeRate + 0.01);
  const shockedDf = computeDiscountFactor(isFx, shockedRate, foreignRate, remainingTime);
  const shockedPvFwd = forwardPrice * shockedDf;
  const shockedMtm = isLong
    ? adjustedSpot - shockedPvFwd
    : shockedPvFwd - adjustedSpot;
  const rateShockDeltaMtm = shockedMtm - mtmValue;

  const tol = isFx ? 1e-6 : 1e-4;
  const moneynessStatus: 'gain' | 'loss' | 'breakeven' =
    mtmValue > tol ? 'gain' : mtmValue < -tol ? 'loss' : 'breakeven';

  // Lifecycle trajectory from t = 0 to t = T
  const steps = 40;
  const lifecycleCurve: ForwardLifecyclePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (tenor * i) / steps;
    const rem = Math.max(0, tenor - t);
    const df = computeDiscountFactor(isFx, riskFreeRate, foreignRate, rem);
    const pvFwd = forwardPrice * df;
    const beSpot = pvFwd + pvIncome - pvCost;
    const mtmLongT = adjustedSpot - pvFwd;
    lifecycleCurve.push({
      t,
      pvForwardPrice: pvFwd,
      breakevenSpot: beSpot,
      mtmAtCurrentSpot: isLong ? mtmLongT : -mtmLongT,
    });
  }

  return {
    mode,
    modeLabel,
    isLong,
    isFx,
    forwardPrice,
    spotPrice,
    riskFreeRate,
    foreignRate,
    effectiveDiscountRate: isFx ? riskFreeRate - foreignRate : riskFreeRate,
    tenor,
    elapsedTime,
    remainingTime,
    pvIncome,
    pvCost,
    notional,
    discountFactor,
    pvForwardPrice,
    breakevenSpot,
    adjustedSpot,
    mtmValueLong,
    mtmValueShort,
    mtmValue,
    mtmTotalValue,
    rateShockDeltaMtm,
    moneynessStatus,
    lifecycleCurve,
  };
}

/**
 * Computes a 2D sensitivity grid of per-unit forward MTM value V_t(T)
 * over X = Elapsed Time t [0, T] and Y = Current Spot Price S_t.
 */
export function computeForwardMtmGrid(
  rawParams: ForwardMtmLifecycleParams,
  gridSize = 26,
): ForwardMtmSensitivityGrid {
  const safeSize = Math.max(8, Math.min(60, Math.round(sanitizeNumber(gridSize, 26))));
  const base = computeForwardMtmLifecycle(rawParams);

  const xValues: number[] = [];
  for (let i = 0; i < safeSize; i++) {
    xValues.push((base.tenor * i) / (safeSize - 1));
  }

  const spreadRatio = base.isFx ? 0.08 : 0.25;
  const minSpot = Math.max(
    base.isFx ? 0.01 : 0.01,
    Math.min(base.forwardPrice * (1 - spreadRatio), base.spotPrice * 0.96),
  );
  const maxSpot = Math.max(
    base.forwardPrice * (1 + spreadRatio),
    base.spotPrice * 1.04,
  );
  const spotSpan = Math.max(base.isFx ? 0.01 : 1, maxSpot - minSpot);

  const yValues: number[] = [];
  for (let j = 0; j < safeSize; j++) {
    yValues.push(minSpot + (spotSpan * j) / (safeSize - 1));
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Infinity;
  let maxVal = -Infinity;

  for (let j = 0; j < safeSize; j++) {
    const spot = yValues[j]!;
    const adjSpot = spot - base.pvIncome + base.pvCost;
    const row: Array<number | null> = [];
    for (let i = 0; i < safeSize; i++) {
      const t = xValues[i]!;
      const rem = Math.max(0, base.tenor - t);
      const df = computeDiscountFactor(base.isFx, base.riskFreeRate, base.foreignRate, rem);
      const pvFwd = base.forwardPrice * df;
      const mtm = base.isLong ? adjSpot - pvFwd : pvFwd - adjSpot;
      if (Number.isFinite(mtm)) {
        row.push(mtm);
        if (mtm < minVal) minVal = mtm;
        if (mtm > maxVal) maxVal = mtm;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return {
      xValues,
      yValues,
      values,
      minVal: -1,
      clampedMaxVal: 1,
    };
  }

  const clampedMaxVal = maxVal <= minVal ? minVal + 1 : maxVal;

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
