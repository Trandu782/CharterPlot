export interface FrnMoneyMarketParams {
  [key: string]: number;
  /** 0 = FRN Pricing & Discount Margin, 1 = Money Market BEY */
  mode: number;
  /** Market reference rate (decimal, e.g. -0.0055 for -0.55%) */
  mrr: number;
  /** Quoted margin fixed at issuance (decimal, e.g. 0.025 for 250 bps) */
  quotedMargin: number;
  /** Market-required discount margin (decimal, e.g. 0.0329 for 329 bps) */
  discountMargin: number;
  /** FRN reset/payment periodicity: 2 (semiannual) or 4 (quarterly) */
  frnFrequency: number;
  /** FRN time to maturity in years (0.5 to 10) */
  frnMaturityYears: number;
  /** Money market quote convention: 0 = Discount Rate (DR), 1 = Add-On Rate (AOR) */
  mmQuoteType: number;
  /** Money market quoted annual rate (decimal, e.g. 0.0433 for 4.33%) */
  mmQuotedRate: number;
  /** Days to maturity for money market instrument (1 to yearBasis) */
  daysToMaturity: number;
  /** Day-count year basis: 360 or 365 */
  yearBasis: number;
}

export interface FrnDmCurvePoint {
  dm: number;
  price: number;
}

export interface MrrSensitivityPoint {
  mrr: number;
  frnPrice: number;
  fixedBondPrice: number;
}

export interface FrnAnalytics {
  mrr: number;
  quotedMargin: number;
  discountMargin: number;
  frequency: 2 | 4;
  maturityYears: number;
  totalPeriods: number;
  fv: number;
  periodicPmt: number;
  periodicDiscountRate: number;
  annualCouponRate: number;
  requiredAnnualYield: number;
  price: number;
  solvedDmCheck: number;
  spreadGapBps: number; // (DM - QM) * 10000
  priceStatus: 'premium' | 'par' | 'discount';
  frnMrrDelta100bps: number;
  fixedMrrDelta100bps: number;
  frnDmDelta100bps: number;
  dmCurve: FrnDmCurvePoint[];
  mrrSensitivityCurve: MrrSensitivityPoint[];
}

export interface MoneyMarketQuoteResult {
  quoteType: 0 | 1;
  quotedRate: number;
  daysToMaturity: number;
  yearBasis: 360 | 365;
  fv: number;
  pv: number;
  holdingPeriodYield: number;
  discountRate360: number;
  discountRate365: number;
  discountRateOnBasis: number;
  addOnRate360: number;
  addOnRate365: number;
  addOnRateOnBasis: number;
  bey: number;
  semiannualApr2: number;
  ear: number;
  beyMinusDrBps: number;
  beyMinusQuotedBps: number;
}

export interface MoneyMarketBeyCurvePoint {
  dr: number;
  bey: number;
  gapBps: number;
}

export interface MoneyMarketTenorCurve {
  days: number;
  label: string;
  points: MoneyMarketBeyCurvePoint[];
}

export interface Example4InstrumentRow {
  id: string;
  label: string;
  quoteType: 0 | 1;
  yearBasis: 360 | 365;
  quotedRate: number;
  daysToMaturity: number;
  conventionLabel: string;
  pv: number;
  bey: number;
  semiannualApr2: number;
  beyMinusDrBps: number;
  isHighestBey: boolean;
}

export interface FrnMmGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // indexed as values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface FrnMoneyMarketOutput {
  mode: 0 | 1;
  frn: FrnAnalytics;
  mm: MoneyMarketQuoteResult;
  mmTenorCurves: MoneyMarketTenorCurve[];
  mmActiveTenorCurve: MoneyMarketTenorCurve;
  example4Comparison: Example4InstrumentRow[];
}

export const MIN_FRN_GROSS_FACTOR = 0.01;
export const FRN_PAR_VALUE = 100;

export const DEFAULT_FRN_MM_PARAMS: FrnMoneyMarketParams = {
  mode: 0,
  mrr: -0.0055,
  quotedMargin: 0.025,
  discountMargin: 0.032945,
  frnFrequency: 4,
  frnMaturityYears: 4,
  mmQuoteType: 0,
  mmQuotedRate: 0.0433,
  daysToMaturity: 180,
  yearBasis: 360,
};

function sanitizeNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeFrnFrequency(frequency: number): 2 | 4 {
  if (!Number.isFinite(frequency)) return 4;
  return Math.round(frequency) <= 2 ? 2 : 4;
}

function normalizeYearBasis(yearBasis: number): 360 | 365 {
  if (!Number.isFinite(yearBasis)) return 360;
  return Math.round(yearBasis) >= 363 ? 365 : 360;
}

function normalizeQuoteType(quoteType: number): 0 | 1 {
  if (!Number.isFinite(quoteType)) return 0;
  return Math.round(quoteType) === 1 ? 1 : 0;
}

function normalizeMode(mode: number): 0 | 1 {
  if (!Number.isFinite(mode)) return 0;
  return Math.round(mode) === 1 ? 1 : 0;
}

/**
 * Evaluate present value of a level-payment bond/FRN for a given periodic coupon,
 * periodic discount rate r, integer period count N, and face value FV.
 * Guards 1 + r >= 0.01 to avoid division-by-zero or negative discounting singularities.
 */
function pvFromPeriodicRate(
  pmt: number,
  periodicRate: number,
  totalPeriods: number,
  fv: number,
): number {
  const gross = Math.max(MIN_FRN_GROSS_FACTOR, 1 + periodicRate);
  let pv = 0;
  let discountFactor = 1;
  for (let k = 1; k <= totalPeriods; k++) {
    discountFactor *= gross;
    pv += pmt / discountFactor;
  }
  pv += fv / discountFactor;
  return pv;
}

function pvDerivativeFromPeriodicRate(
  pmt: number,
  periodicRate: number,
  totalPeriods: number,
  fv: number,
): number {
  const gross = Math.max(MIN_FRN_GROSS_FACTOR, 1 + periodicRate);
  let deriv = 0;
  let discountFactor = gross; // gross^1
  for (let k = 1; k <= totalPeriods; k++) {
    discountFactor *= gross; // gross^(k + 1)
    deriv -= (k * pmt) / discountFactor;
  }
  deriv -= (totalPeriods * fv) / discountFactor;
  return deriv;
}

/**
 * Simplified FRN Valuation Model (CFA Level I Vol 6, LM 8, Equation 1).
 * Assumes flat MRR across all remaining reset dates on a reset date.
 * Guards 1 + (MRR + DM)/m >= 0.01.
 */
export function priceFrn(
  mrr: number,
  quotedMargin: number,
  discountMargin: number,
  maturityYears: number,
  frequency = 4,
  fv = FRN_PAR_VALUE,
): number {
  const safeMrr = sanitizeNumber(mrr, 0);
  const safeQm = sanitizeNumber(quotedMargin, 0);
  const safeDm = sanitizeNumber(discountMargin, 0);
  const safeFv = Number.isFinite(fv) && fv > 0 ? fv : FRN_PAR_VALUE;
  const m =
    Number.isFinite(frequency) && frequency > 0
      ? Math.max(1, Math.round(frequency))
      : 4;
  const safeYears = clamp(sanitizeNumber(maturityYears, 4), 0.25, 30);
  const totalPeriods = Math.max(1, Math.round(safeYears * m));

  const pmt = ((safeMrr + safeQm) * safeFv) / m;
  const periodicRate = (safeMrr + safeDm) / m;
  return pvFromPeriodicRate(pmt, periodicRate, totalPeriods, safeFv);
}

/**
 * Bounded safeguarded Newton-Raphson + bisection root-finder solving for
 * Discount Margin (DM, decimal) given an observed FRN price (PV).
 * Supports negative MRR and guarantees 1 + (MRR + DM)/m >= 0.01.
 */
export function solveDiscountMargin(
  observedPrice: number,
  mrr: number,
  quotedMargin: number,
  maturityYears: number,
  frequency = 4,
  fv = FRN_PAR_VALUE,
): number {
  const safeMrr = sanitizeNumber(mrr, 0);
  const safeQm = sanitizeNumber(quotedMargin, 0);
  const safeFv = Number.isFinite(fv) && fv > 0 ? fv : FRN_PAR_VALUE;
  const m =
    Number.isFinite(frequency) && frequency > 0
      ? Math.max(1, Math.round(frequency))
      : 4;
  const safeYears = clamp(sanitizeNumber(maturityYears, 4), 0.25, 30);
  const totalPeriods = Math.max(1, Math.round(safeYears * m));
  const safeTarget =
    Number.isFinite(observedPrice) && observedPrice > 0
      ? observedPrice
      : safeFv;

  const pmt = ((safeMrr + safeQm) * safeFv) / m;

  // Exact analytical par identity: PV === FV => DM === QM
  if (Math.abs(safeTarget - safeFv) < 1e-12) {
    return safeQm;
  }

  const f = (r: number) => pvFromPeriodicRate(pmt, r, totalPeriods, safeFv) - safeTarget;

  // Periodic rate floor enforcing 1 + r >= 0.01
  const rAbsMin = MIN_FRN_GROSS_FACTOR - 1; // -0.99
  const rAbsMax = 5.0; // 500% per period upper cap

  let rLow = Math.max(rAbsMin, -0.25);
  let rHigh = 0.5;

  // Expand bracket if target price falls outside initial interval
  while (f(rLow) < 0 && rLow > rAbsMin + 1e-9) {
    rLow = Math.max(rAbsMin, rLow * 2 - 0.1);
  }
  while (f(rHigh) > 0 && rHigh < rAbsMax - 1e-9) {
    rHigh = Math.min(rAbsMax, rHigh * 2 + 0.25);
  }

  const fLow = f(rLow);
  const fHigh = f(rHigh);

  // If still not bracketed (extreme unphysical target price), clamp cleanly to boundary
  if (fLow < 0) {
    return m * rLow - safeMrr;
  }
  if (fHigh > 0) {
    return m * rHigh - safeMrr;
  }

  // Initial guess anchored near QM
  let r = clamp((safeMrr + safeQm) / m, rLow + 1e-6, rHigh - 1e-6);

  for (let iter = 0; iter < 80; iter++) {
    const val = f(r);
    if (Math.abs(val) < 1e-12) {
      break;
    }

    // Tighten bracket (f is monotonically decreasing in r)
    if (val > 0) {
      rLow = r;
    } else {
      rHigh = r;
    }

    if (rHigh - rLow < 1e-13) {
      r = 0.5 * (rLow + rHigh);
      break;
    }

    const deriv = pvDerivativeFromPeriodicRate(pmt, r, totalPeriods, safeFv);
    let nextR = Number.NaN;
    if (Number.isFinite(deriv) && Math.abs(deriv) > 1e-14) {
      nextR = r - val / deriv;
    }

    // Accept Newton iterate only if strictly inside bracket; otherwise bisect
    if (Number.isFinite(nextR) && nextR > rLow && nextR < rHigh) {
      r = nextR;
    } else {
      r = 0.5 * (rLow + rHigh);
    }
  }

  return m * r - safeMrr;
}

/**
 * Convert a 365-day Bond Equivalent Yield (BEY) for a given money market maturity
 * to a semiannual bond-basis yield (APR_2).
 * (1 + BEY / (365/Days))^(365/Days) = (1 + APR_2 / 2)^2
 */
export function beyToSemiannualApr2(bey: number, daysToMaturity: number): number {
  const safeBey = sanitizeNumber(bey, 0);
  const safeDays = clamp(Math.round(sanitizeNumber(daysToMaturity, 180)), 1, 365);
  const holdingPeriodYield = safeBey * (safeDays / 365);
  const base = Math.max(MIN_FRN_GROSS_FACTOR, 1 + holdingPeriodYield);
  return 2 * (Math.pow(base, 365 / (2 * safeDays)) - 1);
}

/**
 * Money Market Discount Rate (DR) & Add-On Rate (AOR) pricing and quote conversions
 * (CFA Level I Vol 6, LM 8, Equations 2–5, 365-day BEY, and semiannual bond basis APR_2).
 */
export function convertMoneyMarketQuote(
  quotedRate: number,
  quoteType: 0 | 1,
  daysToMaturity: number,
  yearBasis: 360 | 365 = 360,
  fv = FRN_PAR_VALUE,
): MoneyMarketQuoteResult {
  const safeType = normalizeQuoteType(quoteType);
  const safeBasis = normalizeYearBasis(yearBasis);
  const safeDays = clamp(
    Math.round(sanitizeNumber(daysToMaturity, 180)),
    1,
    safeBasis,
  );
  const safeFv = Number.isFinite(fv) && fv > 0 ? fv : FRN_PAR_VALUE;
  const safeQuoted = clamp(sanitizeNumber(quotedRate, 0.0433), -0.05, 0.5);

  const yearFrac = safeDays / safeBasis;
  const pv =
    safeType === 0
      ? safeFv * Math.max(MIN_FRN_GROSS_FACTOR, 1 - yearFrac * safeQuoted)
      : safeFv / Math.max(MIN_FRN_GROSS_FACTOR, 1 + yearFrac * safeQuoted);

  const dollarDiscount = safeFv - pv;
  const holdingPeriodYield = dollarDiscount / pv;

  const discountRate360 = (360 / safeDays) * (dollarDiscount / safeFv);
  const discountRate365 = (365 / safeDays) * (dollarDiscount / safeFv);
  const discountRateOnBasis = safeBasis === 365 ? discountRate365 : discountRate360;

  const addOnRate360 = (360 / safeDays) * holdingPeriodYield;
  const addOnRate365 = (365 / safeDays) * holdingPeriodYield;
  const addOnRateOnBasis = safeBasis === 365 ? addOnRate365 : addOnRate360;

  const bey = addOnRate365;
  const semiannualApr2 = beyToSemiannualApr2(bey, safeDays);
  const ear =
    Math.pow(Math.max(MIN_FRN_GROSS_FACTOR, 1 + holdingPeriodYield), 365 / safeDays) - 1;

  return {
    quoteType: safeType,
    quotedRate: safeQuoted,
    daysToMaturity: safeDays,
    yearBasis: safeBasis,
    fv: safeFv,
    pv,
    holdingPeriodYield,
    discountRate360,
    discountRate365,
    discountRateOnBasis,
    addOnRate360,
    addOnRate365,
    addOnRateOnBasis,
    bey,
    semiannualApr2,
    ear,
    beyMinusDrBps: (bey - discountRateOnBasis) * 10000,
    beyMinusQuotedBps: (bey - safeQuoted) * 10000,
  };
}

function buildExample4Comparison(): Example4InstrumentRow[] {
  const specs: Array<{
    id: string;
    label: string;
    quoteType: 0 | 1;
    yearBasis: 360 | 365;
    quotedRate: number;
    conventionLabel: string;
  }> = [
    {
      id: 'inst-a',
      label: 'Instrument A',
      quoteType: 0,
      yearBasis: 360,
      quotedRate: 0.0433,
      conventionLabel: 'DR · 360d',
    },
    {
      id: 'inst-b',
      label: 'Instrument B',
      quoteType: 0,
      yearBasis: 365,
      quotedRate: 0.0436,
      conventionLabel: 'DR · 365d',
    },
    {
      id: 'inst-c',
      label: 'Instrument C',
      quoteType: 1,
      yearBasis: 360,
      quotedRate: 0.0435,
      conventionLabel: 'AOR · 360d',
    },
    {
      id: 'inst-d',
      label: 'Instrument D',
      quoteType: 1,
      yearBasis: 365,
      quotedRate: 0.0445,
      conventionLabel: 'AOR · 365d',
    },
  ];

  const rows = specs.map((spec) => {
    const res = convertMoneyMarketQuote(
      spec.quotedRate,
      spec.quoteType,
      180,
      spec.yearBasis,
      FRN_PAR_VALUE,
    );
    return {
      id: spec.id,
      label: spec.label,
      quoteType: spec.quoteType,
      yearBasis: spec.yearBasis,
      quotedRate: spec.quotedRate,
      daysToMaturity: 180,
      conventionLabel: spec.conventionLabel,
      pv: res.pv,
      bey: res.bey,
      semiannualApr2: res.semiannualApr2,
      beyMinusDrBps: res.beyMinusDrBps,
      isHighestBey: false,
    };
  });

  let bestIdx = 0;
  for (let i = 1; i < rows.length; i++) {
    if ((rows[i]?.bey ?? -Infinity) > (rows[bestIdx]?.bey ?? -Infinity)) {
      bestIdx = i;
    }
  }
  const bestRow = rows[bestIdx];
  if (bestRow) {
    bestRow.isHighestBey = true;
  }

  return rows;
}

function buildMoneyMarketCurve(
  days: number,
  yearBasis: 360 | 365,
  maxDr = 0.15,
  steps = 40,
): MoneyMarketTenorCurve {
  const safeDays = clamp(Math.round(days), 1, yearBasis);
  const points: MoneyMarketBeyCurvePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const dr = (maxDr * i) / steps;
    const res = convertMoneyMarketQuote(dr, 0, safeDays, yearBasis, FRN_PAR_VALUE);
    points.push({
      dr,
      bey: res.bey,
      gapBps: res.beyMinusDrBps,
    });
  }
  return {
    days: safeDays,
    label: `${safeDays}d`,
    points,
  };
}

/**
 * Main deterministic computation entrypoint for Visualizer #5:
 * Floating-Rate Note (FRN) Discount Margin & Money Market Yield Lab.
 */
export function computeFrnMoneyMarket(
  rawParams: FrnMoneyMarketParams,
): FrnMoneyMarketOutput {
  const mode = normalizeMode(rawParams.mode);
  const mrr = clamp(
    sanitizeNumber(rawParams.mrr, DEFAULT_FRN_MM_PARAMS.mrr),
    -0.02,
    0.1,
  );
  const quotedMargin = clamp(
    sanitizeNumber(rawParams.quotedMargin, DEFAULT_FRN_MM_PARAMS.quotedMargin),
    -0.005,
    0.06,
  );
  const discountMargin = clamp(
    sanitizeNumber(rawParams.discountMargin, DEFAULT_FRN_MM_PARAMS.discountMargin),
    0,
    0.08,
  );
  const frnFrequency = normalizeFrnFrequency(rawParams.frnFrequency);
  const frnMaturityYears = clamp(
    sanitizeNumber(rawParams.frnMaturityYears, DEFAULT_FRN_MM_PARAMS.frnMaturityYears),
    0.5,
    10,
  );

  const totalPeriods = Math.max(1, Math.round(frnMaturityYears * frnFrequency));
  const periodicPmt = ((mrr + quotedMargin) * FRN_PAR_VALUE) / frnFrequency;
  const periodicDiscountRate = (mrr + discountMargin) / frnFrequency;
  const frnPrice = priceFrn(
    mrr,
    quotedMargin,
    discountMargin,
    frnMaturityYears,
    frnFrequency,
    FRN_PAR_VALUE,
  );
  const solvedDmCheck = solveDiscountMargin(
    frnPrice,
    mrr,
    quotedMargin,
    frnMaturityYears,
    frnFrequency,
    FRN_PAR_VALUE,
  );

  const spreadGapBps = (discountMargin - quotedMargin) * 10000;
  const priceStatus: 'premium' | 'par' | 'discount' =
    Math.abs(spreadGapBps) < 0.05
      ? 'par'
      : spreadGapBps < 0
        ? 'premium'
        : 'discount';

  // Compare +100 bps MRR shock on FRN vs. fixed-rate bond with identical initial coupon & yield
  const fixedCouponPmt = periodicPmt;
  const frnPriceUp100Mrr = priceFrn(
    mrr + 0.01,
    quotedMargin,
    discountMargin,
    frnMaturityYears,
    frnFrequency,
    FRN_PAR_VALUE,
  );
  const fixedPriceUp100Mrr = pvFromPeriodicRate(
    fixedCouponPmt,
    (mrr + 0.01 + discountMargin) / frnFrequency,
    totalPeriods,
    FRN_PAR_VALUE,
  );
  const frnPriceUp100Dm = priceFrn(
    mrr,
    quotedMargin,
    discountMargin + 0.01,
    frnMaturityYears,
    frnFrequency,
    FRN_PAR_VALUE,
  );

  // FRN Price vs. Discount Margin curve (DM from 0% to 8%)
  const dmSteps = 64;
  const dmMin = 0;
  const dmMax = Math.max(0.08, discountMargin + 0.01, quotedMargin + 0.01);
  const dmCurve: FrnDmCurvePoint[] = [];
  for (let i = 0; i <= dmSteps; i++) {
    const dm = dmMin + ((dmMax - dmMin) * i) / dmSteps;
    dmCurve.push({
      dm,
      price: priceFrn(
        mrr,
        quotedMargin,
        dm,
        frnMaturityYears,
        frnFrequency,
        FRN_PAR_VALUE,
      ),
    });
  }

  // FRN vs. comparable fixed-rate bond price sensitivity across MRR (-2% to +10%)
  const mrrSteps = 48;
  const mrrMin = -0.02;
  const mrrMax = 0.1;
  const mrrSensitivityCurve: MrrSensitivityPoint[] = [];
  for (let i = 0; i <= mrrSteps; i++) {
    const pointMrr = mrrMin + ((mrrMax - mrrMin) * i) / mrrSteps;
    mrrSensitivityCurve.push({
      mrr: pointMrr,
      frnPrice: priceFrn(
        pointMrr,
        quotedMargin,
        discountMargin,
        frnMaturityYears,
        frnFrequency,
        FRN_PAR_VALUE,
      ),
      fixedBondPrice: pvFromPeriodicRate(
        fixedCouponPmt,
        (pointMrr + discountMargin) / frnFrequency,
        totalPeriods,
        FRN_PAR_VALUE,
      ),
    });
  }

  // Money Market computations
  const mmQuoteType = normalizeQuoteType(rawParams.mmQuoteType);
  const yearBasis = normalizeYearBasis(rawParams.yearBasis);
  const mmQuotedRate = clamp(
    sanitizeNumber(rawParams.mmQuotedRate, DEFAULT_FRN_MM_PARAMS.mmQuotedRate),
    0.001,
    0.15,
  );
  const daysToMaturity = clamp(
    Math.round(
      sanitizeNumber(rawParams.daysToMaturity, DEFAULT_FRN_MM_PARAMS.daysToMaturity),
    ),
    1,
    yearBasis,
  );

  const mm = convertMoneyMarketQuote(
    mmQuotedRate,
    mmQuoteType,
    daysToMaturity,
    yearBasis,
    FRN_PAR_VALUE,
  );

  const standardTenors = [30, 90, 180, 360];
  const mmTenorCurves = standardTenors.map((d) =>
    buildMoneyMarketCurve(Math.min(d, yearBasis), yearBasis),
  );
  const mmActiveTenorCurve = buildMoneyMarketCurve(daysToMaturity, yearBasis);

  return {
    mode,
    frn: {
      mrr,
      quotedMargin,
      discountMargin,
      frequency: frnFrequency,
      maturityYears: frnMaturityYears,
      totalPeriods,
      fv: FRN_PAR_VALUE,
      periodicPmt,
      periodicDiscountRate,
      annualCouponRate: mrr + quotedMargin,
      requiredAnnualYield: mrr + discountMargin,
      price: frnPrice,
      solvedDmCheck,
      spreadGapBps,
      priceStatus,
      frnMrrDelta100bps: frnPriceUp100Mrr - frnPrice,
      fixedMrrDelta100bps: fixedPriceUp100Mrr - frnPrice,
      frnDmDelta100bps: frnPriceUp100Dm - frnPrice,
      dmCurve,
      mrrSensitivityCurve,
    },
    mm,
    mmTenorCurves,
    mmActiveTenorCurve,
    example4Comparison: buildExample4Comparison(),
  };
}

/**
 * 2D Sensitivity Grid for Heatmap2D (structurally matching SensitivityGrid2D):
 * - FRN mode (mode === 0): FRN Price across (MRR x DM)
 * - Money Market mode (mode === 1): BEY - DR understatement gap (in bps) across (DR x Days)
 */
export function computeFrnMmGrid(
  params: FrnMoneyMarketParams,
  gridSize = 28,
): FrnMmGrid {
  const n = clamp(Math.round(sanitizeNumber(gridSize, 28)), 6, 80);
  const mode = normalizeMode(params.mode);

  const xValues: number[] = [];
  const yValues: number[] = [];
  const values: Array<Array<number | null>> = [];

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  if (mode === 0) {
    const quotedMargin = clamp(
      sanitizeNumber(params.quotedMargin, DEFAULT_FRN_MM_PARAMS.quotedMargin),
      -0.005,
      0.06,
    );
    const frnFrequency = normalizeFrnFrequency(params.frnFrequency);
    const frnMaturityYears = clamp(
      sanitizeNumber(params.frnMaturityYears, DEFAULT_FRN_MM_PARAMS.frnMaturityYears),
      0.5,
      10,
    );

    const xMin = -0.02;
    const xMax = 0.1;
    const yMin = 0;
    const yMax = 0.08;

    for (let i = 0; i < n; i++) {
      xValues.push(xMin + ((xMax - xMin) * i) / (n - 1));
      yValues.push(yMin + ((yMax - yMin) * i) / (n - 1));
    }

    for (let yIdx = 0; yIdx < n; yIdx++) {
      const dm = yValues[yIdx] ?? 0;
      const row: Array<number | null> = [];
      for (let xIdx = 0; xIdx < n; xIdx++) {
        const mrr = xValues[xIdx] ?? 0;
        const gross = 1 + (mrr + dm) / frnFrequency;
        if (gross < MIN_FRN_GROSS_FACTOR) {
          row.push(null);
          continue;
        }
        const price = priceFrn(
          mrr,
          quotedMargin,
          dm,
          frnMaturityYears,
          frnFrequency,
          FRN_PAR_VALUE,
        );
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
  } else {
    const yearBasis = normalizeYearBasis(params.yearBasis);
    const xMin = 0.005;
    const xMax = 0.15;
    const yMin = 7;
    const yMax = yearBasis;

    for (let i = 0; i < n; i++) {
      xValues.push(xMin + ((xMax - xMin) * i) / (n - 1));
      yValues.push(yMin + ((yMax - yMin) * i) / (n - 1));
    }

    for (let yIdx = 0; yIdx < n; yIdx++) {
      const days = yValues[yIdx] ?? 7;
      const row: Array<number | null> = [];
      for (let xIdx = 0; xIdx < n; xIdx++) {
        const dr = xValues[xIdx] ?? 0.01;
        const res = convertMoneyMarketQuote(dr, 0, days, yearBasis, FRN_PAR_VALUE);
        const gapBps = res.beyMinusDrBps;
        if (!Number.isFinite(gapBps)) {
          row.push(null);
          continue;
        }
        row.push(gapBps);
        if (gapBps < minVal) minVal = gapBps;
        if (gapBps > maxVal) maxVal = gapBps;
      }
      values.push(row);
    }
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  } else if (maxVal - minVal < 1e-6) {
    maxVal = minVal + 1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
