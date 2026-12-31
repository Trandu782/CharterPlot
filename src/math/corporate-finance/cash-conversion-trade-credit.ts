export interface CashConversionParams {
  doh: number;
  dso: number;
  dpo: number;
  discountRate: number;
  discountPeriod: number;
  paymentPeriod: number;
  daysInYear: number;
  bankRate: number;
  [key: string]: number;
}

export const DEFAULT_CASH_CONVERSION_PARAMS: CashConversionParams = {
  doh: 48,
  dso: 5,
  dpo: 47,
  discountRate: 0.02,
  discountPeriod: 10,
  paymentPeriod: 30,
  daysInYear: 365,
  bankRate: 0.077,
};

export interface EarCurvePoint {
  netCreditDays: number;
  ear: number;
}

export interface EarSensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // indexed as values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface RetailerCccBenchmark {
  id: string;
  name: string;
  dso: number;
  doh: number;
  dpo: number;
  ccc: number;
}

export interface IndustryCccBenchmark {
  id: string;
  name: string;
  ccc: number;
}

export type FundingStatus = 'positive-gap' | 'balanced' | 'negative-float';

export interface CashConversionOutput {
  doh: number;
  dso: number;
  dpo: number;
  operatingCycle: number;
  ccc: number;
  fundingStatus: FundingStatus;
  cashOutDay: number;
  cashInDay: number;
  discountRate: number;
  discountPeriod: number;
  paymentPeriod: number;
  netCreditDays: number;
  daysInYear: 360 | 365;
  bankRate: number;
  periodicRate: number;
  compoundingPeriods: number;
  ear: number;
  earSpread: number;
  shouldTakeDiscount: boolean;
  breakevenNetDays: number | null;
  earCurve: EarCurvePoint[];
  earGrid: EarSensitivityGrid2D;
}

export const US_DISCOUNT_RETAILERS_2021: readonly RetailerCccBenchmark[] = [
  { id: 'walmart', name: 'Walmart', dso: 5, doh: 48, dpo: 47, ccc: 6 },
  { id: 'target', name: 'Target', dso: 2, doh: 68, dpo: 75, ccc: -5 },
  { id: 'costco', name: 'Costco', dso: 3, doh: 29, dpo: 34, ccc: -2 },
  { id: 'tjx', name: 'TJX', dso: 7, doh: 63, dpo: 47, ccc: 23 },
  { id: 'ross', name: 'Ross', dso: 2, doh: 61, dpo: 63, ccc: 0 },
];

export const INDITEX_CCC_HISTORY: readonly RetailerCccBenchmark[] = [
  { id: 'inditex-2021', name: 'Inditex (2021)', dso: 11, doh: 93, dpo: 190, ccc: -86 },
  { id: 'inditex-2020', name: 'Inditex (2020)', dso: 13, doh: 94, dpo: 189, ccc: -82 },
];

export const SP1500_CCC_BENCHMARKS: readonly IndustryCccBenchmark[] = [
  { id: 'pharma', name: 'Pharmaceuticals', ccc: 180 },
  { id: 'apparel-retail', name: 'Apparel Retail', ccc: 123 },
  { id: 'semiconductors', name: 'Semiconductors', ccc: 121 },
  { id: 'all-companies', name: 'All Companies', ccc: 78 },
  { id: 'auto', name: 'Auto', ccc: 66 },
  { id: 'oil-gas', name: 'Oil & Gas', ccc: 61 },
  { id: 'software', name: 'Software', ccc: 40 },
  { id: 'media', name: 'Media', ccc: 22 },
  { id: 'airlines', name: 'Airlines', ccc: 12 },
];

export const MIN_DOH = 0;
export const MAX_DOH = 200;
export const MIN_DSO = 0;
export const MAX_DSO = 120;
export const MIN_DPO = 0;
export const MAX_DPO = 220;
export const MIN_DISCOUNT_RATE = 0.0025;
export const MAX_DISCOUNT_RATE = 0.05;
export const MAX_GUARDED_DISCOUNT_RATE = 0.99;
export const MIN_DISCOUNT_PERIOD = 5;
export const MAX_DISCOUNT_PERIOD = 30;
export const MIN_PAYMENT_PERIOD = 15;
export const MAX_PAYMENT_PERIOD = 90;
export const MIN_BANK_RATE = 0.01;
export const MAX_BANK_RATE = 0.3;
export const EAR_CURVE_MIN_DAYS = 5;
export const EAR_CURVE_MAX_DAYS = 80;
export const HEATMAP_EAR_CLAMP_MAX = 1.5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function normalizeDaysInYear(daysInYear: number): 360 | 365 {
  const safe = sanitizeFinite(daysInYear, DEFAULT_CASH_CONVERSION_PARAMS.daysInYear);
  return Math.round(safe) === 360 ? 360 : 365;
}

export function computeOperatingCycle(doh: number, dso: number): number {
  const safeDoh = Math.max(0, sanitizeFinite(doh, 0));
  const safeDso = Math.max(0, sanitizeFinite(dso, 0));
  return safeDoh + safeDso;
}

export function computeCashConversionCycle(
  doh: number,
  dso: number,
  dpo: number,
): number {
  const safeDpo = Math.max(0, sanitizeFinite(dpo, 0));
  return computeOperatingCycle(doh, dso) - safeDpo;
}

/**
 * Effective annual rate of forgoing a supplier prompt-payment discount:
 * EAR = (1 + d / (1 - d))^(Y / max(1, t_p - t_d)) - 1
 */
export function computeSupplierEar(
  discountRate: number,
  discountPeriod: number,
  paymentPeriod: number,
  daysInYear = 365,
): number {
  const d = clamp(sanitizeFinite(discountRate, 0), 0, MAX_GUARDED_DISCOUNT_RATE);
  if (d <= 0) return 0;

  const tD = sanitizeFinite(discountPeriod, DEFAULT_CASH_CONVERSION_PARAMS.discountPeriod);
  const tP = sanitizeFinite(paymentPeriod, DEFAULT_CASH_CONVERSION_PARAMS.paymentPeriod);
  const netCreditDays = Math.max(1, tP - tD);
  const yearDays = normalizeDaysInYear(daysInYear);

  const periodicRate = d / (1 - d);
  const exponent = yearDays / netCreditDays;
  const raw = Math.pow(1 + periodicRate, exponent) - 1;
  return Number.isFinite(raw) ? raw : Number.MAX_VALUE;
}

export function computeBreakevenNetDays(
  discountRate: number,
  bankRate: number,
  daysInYear = 365,
): number | null {
  const d = clamp(sanitizeFinite(discountRate, 0), 0, MAX_GUARDED_DISCOUNT_RATE);
  const rBank = sanitizeFinite(bankRate, 0);
  if (d <= 0 || rBank <= 0) return null;

  const yearDays = normalizeDaysInYear(daysInYear);
  const periodicRate = d / (1 - d);
  const denom = Math.log(1 + rBank);
  if (denom <= 0) return null;

  const days = (yearDays * Math.log(1 + periodicRate)) / denom;
  return Number.isFinite(days) && days > 0 ? days : null;
}

export function computeEarCurve(
  discountRate: number,
  daysInYear: 360 | 365 = 365,
  minNetDays = EAR_CURVE_MIN_DAYS,
  maxNetDays = EAR_CURVE_MAX_DAYS,
): EarCurvePoint[] {
  const start = Math.max(1, Math.round(sanitizeFinite(minNetDays, EAR_CURVE_MIN_DAYS)));
  const end = Math.max(start, Math.round(sanitizeFinite(maxNetDays, EAR_CURVE_MAX_DAYS)));
  const points: EarCurvePoint[] = [];

  for (let netDays = start; netDays <= end; netDays++) {
    points.push({
      netCreditDays: netDays,
      ear: computeSupplierEar(discountRate, 0, netDays, daysInYear),
    });
  }

  return points;
}

const earHeatmapCache = new Map<string, EarSensitivityGrid2D>();

/**
 * Deterministic 2D sensitivity grid of EAR(discountRate, netCreditDays)
 * for x = discountRate in [0.0025, 0.05] and y = netCreditDays in [5, 80].
 * Visual upper bound is clamped at 150% (1.50) to preserve contrast.
 */
export function computeEarHeatmap(
  daysInYear: 360 | 365 = 365,
  discountSteps = 20,
  daySteps = 25,
): EarSensitivityGrid2D {
  const yearDays = normalizeDaysInYear(daysInYear);
  const cols = Math.max(2, Math.round(sanitizeFinite(discountSteps, 20)));
  const rows = Math.max(2, Math.round(sanitizeFinite(daySteps, 25)));
  const cacheKey = `${yearDays}|${cols}|${rows}`;
  const cached = earHeatmapCache.get(cacheKey);
  if (cached) return cached;

  const xValues: number[] = [];
  for (let i = 0; i < cols; i++) {
    xValues.push(
      MIN_DISCOUNT_RATE + ((MAX_DISCOUNT_RATE - MIN_DISCOUNT_RATE) * i) / (cols - 1),
    );
  }

  const yValues: number[] = [];
  for (let j = 0; j < rows; j++) {
    yValues.push(
      EAR_CURVE_MIN_DAYS + ((EAR_CURVE_MAX_DAYS - EAR_CURVE_MIN_DAYS) * j) / (rows - 1),
    );
  }

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < rows; yIdx++) {
    const netDays = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < cols; xIdx++) {
      const d = xValues[xIdx]!;
      const ear = computeSupplierEar(d, 0, netDays, yearDays);
      if (ear < minVal) minVal = ear;
      if (ear > maxVal) maxVal = ear;
      row.push(ear);
    }
    values.push(row);
  }

  const result: EarSensitivityGrid2D = {
    xValues,
    yValues,
    values,
    minVal: Number.isFinite(minVal) ? minVal : 0,
    clampedMaxVal: Number.isFinite(maxVal)
      ? Math.min(HEATMAP_EAR_CLAMP_MAX, maxVal)
      : HEATMAP_EAR_CLAMP_MAX,
  };
  if (earHeatmapCache.size >= 16) {
    earHeatmapCache.clear();
  }
  earHeatmapCache.set(cacheKey, result);
  return result;
}

/**
 * Pure deterministic Cash Conversion Cycle & Supplier Financing EAR engine
 * aligned with 2027 CFA Level I Volume 3, Learning Module 4: Working Capital and Liquidity.
 */
export function computeCashConversion(
  params: CashConversionParams,
): CashConversionOutput {
  const doh = Math.round(
    clamp(sanitizeFinite(params.doh, DEFAULT_CASH_CONVERSION_PARAMS.doh), MIN_DOH, MAX_DOH),
  );
  const dso = Math.round(
    clamp(sanitizeFinite(params.dso, DEFAULT_CASH_CONVERSION_PARAMS.dso), MIN_DSO, MAX_DSO),
  );
  const dpo = Math.round(
    clamp(sanitizeFinite(params.dpo, DEFAULT_CASH_CONVERSION_PARAMS.dpo), MIN_DPO, MAX_DPO),
  );

  const discountRate = clamp(
    sanitizeFinite(params.discountRate, DEFAULT_CASH_CONVERSION_PARAMS.discountRate),
    MIN_DISCOUNT_RATE,
    MAX_DISCOUNT_RATE,
  );
  const paymentPeriod = Math.round(
    clamp(
      sanitizeFinite(params.paymentPeriod, DEFAULT_CASH_CONVERSION_PARAMS.paymentPeriod),
      MIN_PAYMENT_PERIOD,
      MAX_PAYMENT_PERIOD,
    ),
  );
  const maxAllowedDiscountPeriod = Math.min(
    MAX_DISCOUNT_PERIOD,
    Math.max(MIN_DISCOUNT_PERIOD, paymentPeriod - 1),
  );
  const discountPeriod = Math.round(
    clamp(
      sanitizeFinite(params.discountPeriod, DEFAULT_CASH_CONVERSION_PARAMS.discountPeriod),
      MIN_DISCOUNT_PERIOD,
      maxAllowedDiscountPeriod,
    ),
  );

  const netCreditDays = Math.max(1, paymentPeriod - discountPeriod);
  const daysInYear = normalizeDaysInYear(params.daysInYear);
  const bankRate = clamp(
    sanitizeFinite(params.bankRate, DEFAULT_CASH_CONVERSION_PARAMS.bankRate),
    MIN_BANK_RATE,
    MAX_BANK_RATE,
  );

  const operatingCycle = computeOperatingCycle(doh, dso);
  const ccc = operatingCycle - dpo;
  const fundingStatus: FundingStatus =
    ccc > 0 ? 'positive-gap' : ccc < 0 ? 'negative-float' : 'balanced';

  const periodicRate = discountRate / (1 - discountRate);
  const compoundingPeriods = daysInYear / netCreditDays;
  const ear = computeSupplierEar(discountRate, discountPeriod, paymentPeriod, daysInYear);
  const earSpread = ear - bankRate;
  const shouldTakeDiscount = ear > bankRate;
  const breakevenNetDays = computeBreakevenNetDays(discountRate, bankRate, daysInYear);

  return {
    doh,
    dso,
    dpo,
    operatingCycle,
    ccc,
    fundingStatus,
    cashOutDay: dpo,
    cashInDay: operatingCycle,
    discountRate,
    discountPeriod,
    paymentPeriod,
    netCreditDays,
    daysInYear,
    bankRate,
    periodicRate,
    compoundingPeriods,
    ear,
    earSpread,
    shouldTakeDiscount,
    breakevenNetDays,
    earCurve: computeEarCurve(discountRate, daysInYear),
    earGrid: computeEarHeatmap(daysInYear),
  };
}
