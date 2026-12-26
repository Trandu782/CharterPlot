export interface HorizonImmunizationParams {
  [key: string]: number;
  couponRate: number;       // decimal annual coupon rate, 0..0.12 (default 0.062)
  initialYtm: number;       // decimal annual initial YTM, -0.01..0.12 (default 0.062)
  maturityYears: number;    // integer years, 2..30 (default 10)
  frequency: number;        // 1 (annual) | 2 (semiannual) (default 1)
  horizonYears: number;     // integer years, 1..maturityYears (default 8)
  yieldShockBps: number;    // basis points, -300..+300 (default +100)
  fractionalPeriod: number; // t/T elapsed fraction of current coupon period, 0..0.95 (default 0)
}

export interface HorizonYieldResult {
  horizonYears: number;
  newYtm: number;
  initialPrice: number;
  fvCoupons: number;
  salePrice: number;
  totalHorizonValue: number;
  realizedHorizonYield: number;
}

export interface HorizonCurvePoint {
  horizonYears: number;
  yieldDown: number;
  yieldBase: number;
  yieldUp: number;
  yieldShocked: number;
  fvCouponsBase: number;
  fvCouponsShocked: number;
  salePriceBase: number;
  salePriceShocked: number;
  capitalGainLoss: number;
  reinvestmentGainLoss: number;
  netDollarImpact: number;
  durationGap: number;
}

export interface HorizonYieldGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface HorizonImmunizationAnalytics {
  couponRate: number;
  initialYtm: number;
  maturityYears: number;
  frequency: 1 | 2;
  horizonYears: number;
  yieldShockBps: number;
  deltaY: number;
  fractionalPeriod: number;
  initialPrice: number;
  fullPriceFractional: number;
  macDurCashflow: number;     // Eq. (2) in years
  macDurClosedForm: number;   // Eq. (3) in years
  macDurAtCouponDate: number; // t/T = 0 in years
  durationGap: number;        // MacDur - H (years)
  riskRegime: 'price-risk' | 'immunized' | 'reinvestment-risk';
  baseCase: HorizonYieldResult;
  shockUp: HorizonYieldResult;
  shockDown: HorizonYieldResult;
  activeShock: HorizonYieldResult;
  capitalGainLoss: number;
  reinvestmentGainLoss: number;
  netDollarImpact: number;
  curvePoints: HorizonCurvePoint[];
  salePriceAtH0Base: number;
  salePriceAtH0Shocked: number;
}

export const DEFAULT_HORIZON_IMMUNIZATION_PARAMS: HorizonImmunizationParams = {
  couponRate: 0.062,
  initialYtm: 0.062,
  maturityYears: 10,
  frequency: 1,
  horizonYears: 8,
  yieldShockBps: 100,
  fractionalPeriod: 0,
};

const PAR_VALUE = 100;
const MIN_GROSS_RATE = 0.01;
const IMMUNIZED_GAP_TOLERANCE = 0.35;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeFrequency(frequency: number): 1 | 2 {
  const safe = finiteOr(frequency, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.frequency);
  return safe >= 1.5 ? 2 : 1;
}

function safePeriodicRate(annualYtm: number, frequency: 1 | 2): number {
  const safeAnnual = finiteOr(annualYtm, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.initialYtm);
  return Math.max(MIN_GROSS_RATE, 1 + safeAnnual / frequency) - 1;
}

function priceAtCouponDate(
  couponRate: number,
  annualYtm: number,
  remainingYears: number,
  frequency: 1 | 2,
  parValue = PAR_VALUE,
): number {
  const n = Math.max(0, Math.round(remainingYears * frequency));
  if (n === 0) return parValue;
  const r = safePeriodicRate(annualYtm, frequency);
  const gross = 1 + r;
  const pmt = (couponRate * parValue) / frequency;

  let pv = parValue / Math.pow(gross, n);
  for (let k = 1; k <= n; k++) {
    pv += pmt / Math.pow(gross, k);
  }
  return pv;
}

/**
 * Full bond price between coupon dates using fractional period t/T in [0, 0.95].
 */
function fullPriceBetweenCoupons(
  couponRate: number,
  annualYtm: number,
  maturityYears: number,
  frequency: 1 | 2,
  fractionalPeriod: number,
  parValue = PAR_VALUE,
): number {
  const n = Math.max(1, Math.round(maturityYears * frequency));
  const frac = clamp(finiteOr(fractionalPeriod, 0), 0, 0.95);
  const r = safePeriodicRate(annualYtm, frequency);
  const gross = 1 + r;
  const pmt = (couponRate * parValue) / frequency;

  let pv = 0;
  for (let k = 1; k <= n; k++) {
    const cf = k === n ? pmt + parValue : pmt;
    pv += cf / Math.pow(gross, k - frac);
  }
  return pv;
}

/**
 * Equation (2): Cash-flow weighted Macaulay Duration (in years), supporting
 * negative yields and fractional settlement period t/T.
 */
export function computeMacaulayDurationCashflow(
  couponRate: number,
  annualYtm: number,
  maturityYears: number,
  frequency = 1,
  fractionalPeriod = 0,
  parValue = PAR_VALUE,
): number {
  const m = normalizeFrequency(frequency);
  const safeC = Math.max(0, finiteOr(couponRate, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.couponRate));
  const safeT = Math.max(1, Math.round(finiteOr(maturityYears, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.maturityYears)));
  const safePar = finiteOr(parValue, PAR_VALUE) > 0 ? parValue : PAR_VALUE;
  const frac = clamp(finiteOr(fractionalPeriod, 0), 0, 0.95);
  const n = safeT * m;
  const r = safePeriodicRate(annualYtm, m);
  const gross = 1 + r;
  const pmt = (safeC * safePar) / m;

  let pvFull = 0;
  let weightedPeriodSum = 0;

  for (let k = 1; k <= n; k++) {
    const cf = k === n ? pmt + safePar : pmt;
    const tPeriods = k - frac;
    const pvCf = cf / Math.pow(gross, tPeriods);
    pvFull += pvCf;
    weightedPeriodSum += tPeriods * pvCf;
  }

  if (pvFull <= 0 || !Number.isFinite(pvFull)) return 0;
  return weightedPeriodSum / pvFull / m;
}

/**
 * Equation (3): Closed-form Macaulay Duration (in years), with exact limits
 * for zero-coupon bonds (c = 0) and zero yield (r = 0) plus fractional t/T.
 */
export function computeMacaulayDurationClosedForm(
  couponRate: number,
  annualYtm: number,
  maturityYears: number,
  frequency = 1,
  fractionalPeriod = 0,
): number {
  const m = normalizeFrequency(frequency);
  const safeC = Math.max(0, finiteOr(couponRate, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.couponRate));
  const safeT = Math.max(1, Math.round(finiteOr(maturityYears, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.maturityYears)));
  const frac = clamp(finiteOr(fractionalPeriod, 0), 0, 0.95);
  const n = safeT * m;
  const c = safeC / m;
  const r = safePeriodicRate(annualYtm, m);

  let durPeriods: number;

  // Exact zero-coupon limit: MacDur_periods = N - t/T for all r
  if (c <= 1e-12) {
    durPeriods = n - frac;
  } else if (Math.abs(r) < 1e-6) {
    // Exact zero-yield limit via L'Hopital / direct cash-flow ratio at r = 0
    const durAtZero = (n * (1 + (c * (n + 1)) / 2)) / (1 + n * c);
    // First-order sensitivity around r = 0 keeps accuracy smooth inside |r| < 1e-6
    if (Math.abs(r) < 1e-10) {
      durPeriods = durAtZero - frac;
    } else {
      const denom0 = 1 + n * c;
      const pvDeriv0 = -(c * (n * (n + 1)) / 2 + n);
      const t2Sum = (c * (n * (n + 1) * (2 * n + 1))) / 6 + n * n;
      const durSlope0 = -t2Sum / denom0 + (durAtZero * -pvDeriv0) / denom0;
      durPeriods = durAtZero + durSlope0 * r - frac;
    }
  } else {
    const gross = 1 + r;
    // expm1(n * log1p(r)) avoids catastrophic cancellation for small |r|
    const compoundMinusOne = Math.expm1(n * Math.log1p(r));
    const numerator = gross + n * (c - r);
    const denominator = c * compoundMinusOne + r;
    if (Math.abs(denominator) < 1e-14 || !Number.isFinite(denominator)) {
      durPeriods = (n * (1 + (c * (n + 1)) / 2)) / (1 + n * c) - frac;
    } else {
      durPeriods = gross / r - numerator / denominator - frac;
    }
  }

  return durPeriods / m;
}

/**
 * Computes reinvested coupons, sale price, total horizon value, and annualized
 * realized horizon yield for an immediate parallel shift from initialYtm to newYtm.
 */
export function computeHorizonYield(
  couponRate: number,
  initialYtm: number,
  newYtm: number,
  maturityYears: number,
  frequency: number,
  horizonYears: number,
  parValue = PAR_VALUE,
): HorizonYieldResult {
  const m = normalizeFrequency(frequency);
  const safeC = Math.max(0, finiteOr(couponRate, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.couponRate));
  const safeT = Math.max(2, Math.round(finiteOr(maturityYears, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.maturityYears)));
  const safeH = clamp(Math.round(finiteOr(horizonYears, safeT)), 1, safeT);
  const safePar = finiteOr(parValue, PAR_VALUE) > 0 ? parValue : PAR_VALUE;

  const initialPrice = priceAtCouponDate(safeC, initialYtm, safeT, m, safePar);
  const r1 = safePeriodicRate(newYtm, m);
  const gross1 = 1 + r1;
  const pmt = (safeC * safePar) / m;
  const horizonPeriods = safeH * m;

  let fvCoupons = 0;
  for (let k = 1; k <= horizonPeriods; k++) {
    fvCoupons += pmt * Math.pow(gross1, horizonPeriods - k);
  }

  const remainingYears = Math.max(0, safeT - safeH);
  const salePrice =
    remainingYears === 0
      ? safePar
      : priceAtCouponDate(safeC, newYtm, remainingYears, m, safePar);

  const totalHorizonValue = fvCoupons + salePrice;
  const realizedHorizonYield =
    initialPrice > 0 && totalHorizonValue > 0
      ? Math.pow(totalHorizonValue / initialPrice, 1 / safeH) - 1
      : 0;

  return {
    horizonYears: safeH,
    newYtm: safePeriodicRate(newYtm, m) * m,
    initialPrice,
    fvCoupons,
    salePrice,
    totalHorizonValue,
    realizedHorizonYield,
  };
}

/**
 * Full horizon immunization analytics including Eq. (2) vs Eq. (3) Macaulay Duration,
 * Duration Gap, decomposition into capital vs reinvestment gain/loss, and h = 1..T curves.
 */
export function computeHorizonImmunization(
  params: HorizonImmunizationParams,
): HorizonImmunizationAnalytics {
  const couponRate = clamp(
    finiteOr(params.couponRate, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.couponRate),
    0,
    0.12,
  );
  const initialYtm = clamp(
    finiteOr(params.initialYtm, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.initialYtm),
    -0.01,
    0.12,
  );
  const maturityYears = clamp(
    Math.round(finiteOr(params.maturityYears, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.maturityYears)),
    2,
    30,
  );
  const frequency = normalizeFrequency(params.frequency);
  const horizonYears = clamp(
    Math.round(finiteOr(params.horizonYears, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.horizonYears)),
    1,
    maturityYears,
  );
  const yieldShockBps = clamp(
    finiteOr(params.yieldShockBps, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.yieldShockBps),
    -300,
    300,
  );
  const fractionalPeriod = clamp(
    finiteOr(params.fractionalPeriod, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.fractionalPeriod),
    0,
    0.95,
  );

  const deltaY = yieldShockBps / 10000;
  const fanAbsDeltaY = Math.max(Math.abs(deltaY), 0.005); // show visible >=50 bps fan even if slider is 0
  const shockedYtm = initialYtm + deltaY;
  const upYtm = initialYtm + fanAbsDeltaY;
  const downYtm = initialYtm - fanAbsDeltaY;

  const initialPrice = priceAtCouponDate(couponRate, initialYtm, maturityYears, frequency, PAR_VALUE);
  const fullPriceFractional = fullPriceBetweenCoupons(
    couponRate,
    initialYtm,
    maturityYears,
    frequency,
    fractionalPeriod,
    PAR_VALUE,
  );

  const macDurCashflow = computeMacaulayDurationCashflow(
    couponRate,
    initialYtm,
    maturityYears,
    frequency,
    fractionalPeriod,
    PAR_VALUE,
  );
  const macDurClosedForm = computeMacaulayDurationClosedForm(
    couponRate,
    initialYtm,
    maturityYears,
    frequency,
    fractionalPeriod,
  );
  const macDurAtCouponDate = computeMacaulayDurationClosedForm(
    couponRate,
    initialYtm,
    maturityYears,
    frequency,
    0,
  );

  const durationGap = macDurCashflow - horizonYears;
  const riskRegime: HorizonImmunizationAnalytics['riskRegime'] =
    Math.abs(durationGap) <= IMMUNIZED_GAP_TOLERANCE
      ? 'immunized'
      : durationGap > 0
        ? 'price-risk'
        : 'reinvestment-risk';

  const baseCase = computeHorizonYield(
    couponRate,
    initialYtm,
    initialYtm,
    maturityYears,
    frequency,
    horizonYears,
    PAR_VALUE,
  );
  const shockUp = computeHorizonYield(
    couponRate,
    initialYtm,
    upYtm,
    maturityYears,
    frequency,
    horizonYears,
    PAR_VALUE,
  );
  const shockDown = computeHorizonYield(
    couponRate,
    initialYtm,
    downYtm,
    maturityYears,
    frequency,
    horizonYears,
    PAR_VALUE,
  );
  const activeShock = computeHorizonYield(
    couponRate,
    initialYtm,
    shockedYtm,
    maturityYears,
    frequency,
    horizonYears,
    PAR_VALUE,
  );

  const capitalGainLoss = activeShock.salePrice - baseCase.salePrice;
  const reinvestmentGainLoss = activeShock.fvCoupons - baseCase.fvCoupons;
  const netDollarImpact = capitalGainLoss + reinvestmentGainLoss;

  const salePriceAtH0Base = initialPrice;
  const salePriceAtH0Shocked = priceAtCouponDate(
    couponRate,
    shockedYtm,
    maturityYears,
    frequency,
    PAR_VALUE,
  );

  const curvePoints: HorizonCurvePoint[] = [];
  for (let h = 1; h <= maturityYears; h++) {
    const resBase = computeHorizonYield(couponRate, initialYtm, initialYtm, maturityYears, frequency, h, PAR_VALUE);
    const resUp = computeHorizonYield(couponRate, initialYtm, upYtm, maturityYears, frequency, h, PAR_VALUE);
    const resDown = computeHorizonYield(couponRate, initialYtm, downYtm, maturityYears, frequency, h, PAR_VALUE);
    const resShocked = computeHorizonYield(couponRate, initialYtm, shockedYtm, maturityYears, frequency, h, PAR_VALUE);

    const capGL = resShocked.salePrice - resBase.salePrice;
    const reinvGL = resShocked.fvCoupons - resBase.fvCoupons;

    curvePoints.push({
      horizonYears: h,
      yieldDown: resDown.realizedHorizonYield,
      yieldBase: resBase.realizedHorizonYield,
      yieldUp: resUp.realizedHorizonYield,
      yieldShocked: resShocked.realizedHorizonYield,
      fvCouponsBase: resBase.fvCoupons,
      fvCouponsShocked: resShocked.fvCoupons,
      salePriceBase: resBase.salePrice,
      salePriceShocked: resShocked.salePrice,
      capitalGainLoss: capGL,
      reinvestmentGainLoss: reinvGL,
      netDollarImpact: capGL + reinvGL,
      durationGap: macDurCashflow - h,
    });
  }

  return {
    couponRate,
    initialYtm,
    maturityYears,
    frequency,
    horizonYears,
    yieldShockBps,
    deltaY,
    fractionalPeriod,
    initialPrice,
    fullPriceFractional,
    macDurCashflow,
    macDurClosedForm,
    macDurAtCouponDate,
    durationGap,
    riskRegime,
    baseCase,
    shockUp,
    shockDown,
    activeShock,
    capitalGainLoss,
    reinvestmentGainLoss,
    netDollarImpact,
    curvePoints,
    salePriceAtH0Base,
    salePriceAtH0Shocked,
  };
}

/**
 * Generates a SensitivityGrid2D-compatible grid of Realized Horizon Yield across
 * Investment Horizon H (x-axis, 1..T) and Yield Shock Δy in bps (y-axis, -300..+300).
 */
export function computeHorizonYieldGrid(
  params: HorizonImmunizationParams,
  ySteps = 41,
): HorizonYieldGrid {
  const couponRate = clamp(
    finiteOr(params.couponRate, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.couponRate),
    0,
    0.12,
  );
  const initialYtm = clamp(
    finiteOr(params.initialYtm, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.initialYtm),
    -0.01,
    0.12,
  );
  const maturityYears = clamp(
    Math.round(finiteOr(params.maturityYears, DEFAULT_HORIZON_IMMUNIZATION_PARAMS.maturityYears)),
    2,
    30,
  );
  const frequency = normalizeFrequency(params.frequency);

  const xValues: number[] = [];
  for (let h = 1; h <= maturityYears; h++) {
    xValues.push(h);
  }

  const rows = Math.max(5, Math.round(ySteps));
  const yMinBps = -300;
  const yMaxBps = 300;
  const yValues: number[] = [];
  for (let i = 0; i < rows; i++) {
    yValues.push(yMinBps + ((yMaxBps - yMinBps) * i) / (rows - 1));
  }

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < yValues.length; yIdx++) {
    const shockBps = yValues[yIdx] ?? 0;
    const newYtm = initialYtm + shockBps / 10000;
    const row: Array<number | null> = [];

    for (let xIdx = 0; xIdx < xValues.length; xIdx++) {
      const h = xValues[xIdx] ?? 1;
      const result = computeHorizonYield(
        couponRate,
        initialYtm,
        newYtm,
        maturityYears,
        frequency,
        h,
        PAR_VALUE,
      );
      const val = result.realizedHorizonYield;
      if (Number.isFinite(val)) {
        row.push(val);
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 0.1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
