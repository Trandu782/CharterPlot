export interface BondParams {
  [key: string]: number;
  couponRate: number;     // decimal, e.g. 0.06 for 6%
  ytm: number;            // decimal, e.g. 0.06 for 6% (supports negative yields down to -0.02)
  maturityYears: number;  // years, 1 to 30 (supports fractional values)
  frequency: number;      // payments per year: 1 (annual), 2 (semiannual), 4 (quarterly), 12 (monthly)
  yieldShockBps: number;  // basis points, -400 to +400
  parValue: number;       // face value, e.g. 100
}

export interface BondCurvePoint {
  ytm: number;
  exactPrice: number;
  tangentPrice: number;
  quadraticPrice: number;
}

export interface BondAnalytics {
  price: number;
  macaulayDuration: number;
  modifiedDuration: number;       // AnnModDur
  convexity: number;              // AnnConvexity
  approxModDur: number;           // Finite difference at deltaY = 5 bps
  approxConvexity: number;        // Finite difference at deltaY = 5 bps
  approxDeltaY: number;
  shockedYtm: number;
  deltaY: number;
  exactShockedPrice: number;
  durationOnlyPrice: number;
  durationConvexityPrice: number;
  exactPctChange: number;
  durationPctChange: number;
  convexityAdjustmentPct: number;
  durConPctChange: number;
  convexityDollarGain: number;    // exactShockedPrice - durationOnlyPrice
  quadraticResidualDollar: number;
  curvePoints: BondCurvePoint[];
}

export const DEFAULT_BOND_PARAMS: BondParams = {
  couponRate: 0.06,
  ytm: 0.06,
  maturityYears: 10,
  frequency: 2,
  yieldShockBps: 150,
  parValue: 100,
};

export function normalizeFrequency(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    return 2;
  }
  return Math.max(1, Math.round(frequency));
}

function buildCashFlowSchedule(
  couponRate: number,
  maturityYears: number,
  frequency: number,
  parValue: number,
): Array<{ timeYears: number; periodIndex: number; cashFlow: number }> {
  const m = normalizeFrequency(frequency);
  const totalPeriodsRaw = Math.max(0.05, maturityYears * m);
  const fullPeriods = Math.floor(totalPeriodsRaw + 1e-9);
  const fraction = totalPeriodsRaw - fullPeriods;
  const couponPayment = (couponRate * parValue) / m;

  const schedule: Array<{ timeYears: number; periodIndex: number; cashFlow: number }> = [];

  if (fraction > 1e-6) {
    // Fractional settlement period: first cash flow occurs in `fraction` periods
    const totalCount = fullPeriods + 1;
    for (let k = 0; k < totalCount; k++) {
      const periodIndex = fraction + k;
      const isFinal = k === totalCount - 1;
      schedule.push({
        timeYears: periodIndex / m,
        periodIndex,
        cashFlow: couponPayment + (isFinal ? parValue : 0),
      });
    }
  } else {
    const count = Math.max(1, fullPeriods);
    for (let k = 1; k <= count; k++) {
      schedule.push({
        timeYears: k / m,
        periodIndex: k,
        cashFlow: couponPayment + (k === count ? parValue : 0),
      });
    }
  }

  return schedule;
}

/**
 * Exact full bond price (PVFull) supporting integer & fractional periods
 * and negative yields (with floor guard on 1 + y/m > 0.01).
 */
export function priceBond(
  couponRate: number,
  ytm: number,
  maturityYears: number,
  frequency = 2,
  parValue = 100,
): number {
  const m = normalizeFrequency(frequency);
  const gross = Math.max(0.01, 1 + ytm / m);
  const schedule = buildCashFlowSchedule(couponRate, maturityYears, m, parValue);

  let pv = 0;
  for (const cf of schedule) {
    pv += cf.cashFlow / Math.pow(gross, cf.periodIndex);
  }
  return pv;
}

/**
 * Computes exact analytical Macaulay Duration, Annualized Modified Duration (AnnModDur),
 * Annualized Convexity (AnnConvexity), plus finite-difference approximations and
 * full price-yield curve points around current YTM.
 */
export function computeBondAnalytics(params: BondParams): BondAnalytics {
  const m = normalizeFrequency(params.frequency);
  const par = params.parValue > 0 ? params.parValue : 100;
  const safeYtm = Math.max(-(m * 0.9), params.ytm);
  const gross = Math.max(0.01, 1 + safeYtm / m);
  const schedule = buildCashFlowSchedule(
    params.couponRate,
    params.maturityYears,
    m,
    par,
  );

  let price = 0;
  let weightedTimeSum = 0;
  let convexitySum = 0;

  for (const cf of schedule) {
    const pvCf = cf.cashFlow / Math.pow(gross, cf.periodIndex);
    price += pvCf;
    weightedTimeSum += cf.timeYears * pvCf;
    // d^2(PV)/dy^2 = sum [ t_p * (t_p + 1) * PV_cf ] / (m^2 * (1 + y/m)^2)
    convexitySum += cf.periodIndex * (cf.periodIndex + 1) * pvCf;
  }

  const macaulayDuration = price > 0 ? weightedTimeSum / price : 0;
  const modifiedDuration = macaulayDuration / gross;
  const convexity =
    price > 0 ? convexitySum / (price * m * m * gross * gross) : 0;

  // Finite-difference approximations (default 5 bps per CFA convention)
  const approxDeltaY = 0.0005;
  const pvUp = priceBond(
    params.couponRate,
    safeYtm + approxDeltaY,
    params.maturityYears,
    m,
    par,
  );
  const pvDown = priceBond(
    params.couponRate,
    safeYtm - approxDeltaY,
    params.maturityYears,
    m,
    par,
  );
  const approxModDur = price > 0 ? (pvDown - pvUp) / (2 * approxDeltaY * price) : 0;
  const approxConvexity =
    price > 0 ? (pvDown + pvUp - 2 * price) / (approxDeltaY * approxDeltaY * price) : 0;

  // Shocked yield comparison
  const deltaY = params.yieldShockBps / 10000;
  const shockedYtm = safeYtm + deltaY;
  const exactShockedPrice = priceBond(
    params.couponRate,
    shockedYtm,
    params.maturityYears,
    m,
    par,
  );

  const durationPctChange = -modifiedDuration * deltaY;
  const convexityAdjustmentPct = 0.5 * convexity * deltaY * deltaY;
  const durConPctChange = durationPctChange + convexityAdjustmentPct;
  const exactPctChange = price > 0 ? (exactShockedPrice - price) / price : 0;

  const durationOnlyPrice = price * (1 + durationPctChange);
  const durationConvexityPrice = price * (1 + durConPctChange);
  const convexityDollarGain = exactShockedPrice - durationOnlyPrice;
  const quadraticResidualDollar = exactShockedPrice - durationConvexityPrice;

  // Generate smooth curve around y0 spanning +/- 400 bps (or further if shock exceeds)
  const halfSpan = Math.max(0.04, Math.abs(deltaY) + 0.01);
  const yMin = Math.max(-0.035, safeYtm - halfSpan);
  const yMax = Math.min(0.18, safeYtm + halfSpan);
  const steps = 80;
  const curvePoints: BondCurvePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const y = yMin + ((yMax - yMin) * i) / steps;
    const dy = y - safeYtm;
    curvePoints.push({
      ytm: y,
      exactPrice: priceBond(params.couponRate, y, params.maturityYears, m, par),
      tangentPrice: price * (1 - modifiedDuration * dy),
      quadraticPrice: price * (1 - modifiedDuration * dy + 0.5 * convexity * dy * dy),
    });
  }

  return {
    price,
    macaulayDuration,
    modifiedDuration,
    convexity,
    approxModDur,
    approxConvexity,
    approxDeltaY,
    shockedYtm,
    deltaY,
    exactShockedPrice,
    durationOnlyPrice,
    durationConvexityPrice,
    exactPctChange,
    durationPctChange,
    convexityAdjustmentPct,
    durConPctChange,
    convexityDollarGain,
    quadraticResidualDollar,
    curvePoints,
  };
}
