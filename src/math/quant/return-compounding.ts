import type { SensitivityGrid2D } from '@/components/charts/Heatmap2D';

export interface ReturnCompoundingParams {
  [key: string]: number;
  initialPrice: number;
  endingPrice: number;
  distribution: number;
  txCostPct: number;
  feePct: number;
  taxCg: number;
  taxDist: number;
  inflationRate: number;
  nominalRate: number;
  /** Discrete compounding frequency per year. 0 denotes continuous compounding (∞). */
  compoundingFreq: number;
  debtToEquity: number;
  costOfDebt: number;
  fxReturn: number;
  /** 0 = Waterfall, 1 = Compounding asymptote, 2 = Leverage fan */
  chartFocus: number;
}

export const DEFAULT_RETURN_COMPOUNDING_PARAMS: ReturnCompoundingParams = {
  initialPrice: 689,
  endingPrice: 1243.5,
  distribution: 10.5,
  txCostPct: 0,
  feePct: 0,
  taxCg: 0.42,
  taxDist: 0.27,
  inflationRate: 0.077,
  nominalRate: 0.1,
  compoundingFreq: 12,
  debtToEquity: 1.0,
  costOfDebt: 0.07,
  fxReturn: 0,
  chartFocus: 0,
};

export interface WaterfallStage {
  id: string;
  label: string;
  shortLabel: string;
  value: number;
  start: number;
  end: number;
  kind: 'gain' | 'drag' | 'subtotal' | 'total';
}

export interface CompoundingPoint {
  id: string;
  label: string;
  shortLabel: string;
  m: number;
  isContinuous: boolean;
  fv: number;
  ear: number;
  gapToContinuous: number;
}

export interface LeverageFanPoint {
  rp: number;
  de0: number;
  de05: number;
  de1: number;
  de2: number;
  active: number;
}

export interface ReturnCompoundingAnalytics {
  priceReturn: number;
  distributionReturn: number;
  totalReturn: number;
  txCostDrag: number;
  grossReturn: number;
  feeDrag: number;
  netPreTaxReturn: number;
  taxDrag: number;
  netAfterTaxReturn: number;
  inflationDrag: number;
  realAfterTaxReturn: number;
  fxAdjustedReturn: number;
  logTotalReturn: number;
  effectiveAnnualRate: number;
  continuousRate: number;
  fvAtSelectedM: number;
  fvContinuous: number;
  compoundingGap: number;
  compoundingCurve: CompoundingPoint[];
  waterfallStages: WaterfallStage[];
  leveragedReturn: number;
  leverageBoost: number;
  leverageFan: LeverageFanPoint[];
  heatmapGrid: SensitivityGrid2D;
}

const COMPOUNDING_FREQUENCIES: Array<{ id: string; label: string; shortLabel: string; m: number; isContinuous: boolean }> = [
  { id: 'annual', label: 'Annual (1)', shortLabel: '1/yr', m: 1, isContinuous: false },
  { id: 'semi', label: 'Semiannual (2)', shortLabel: '2/yr', m: 2, isContinuous: false },
  { id: 'quarterly', label: 'Quarterly (4)', shortLabel: '4/yr', m: 4, isContinuous: false },
  { id: 'monthly', label: 'Monthly (12)', shortLabel: '12/yr', m: 12, isContinuous: false },
  { id: 'weekly', label: 'Weekly (52)', shortLabel: '52/yr', m: 52, isContinuous: false },
  { id: 'daily', label: 'Daily (365)', shortLabel: '365/yr', m: 365, isContinuous: false },
  { id: 'continuous', label: 'Continuous (∞)', shortLabel: '∞', m: 0, isContinuous: true },
];

const REFERENCE_PV = 1000;
const REFERENCE_YEARS = 1;

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** Arithmetic mean of a sequence of periodic returns. Returns 0 for an empty array. */
export function computeArithmeticMean(returns: number[]): number {
  const valid = returns.filter((r) => Number.isFinite(r));
  if (valid.length === 0) return 0;
  return valid.reduce((sum, r) => sum + r, 0) / valid.length;
}

/** Geometric mean of a sequence of periodic returns. Returns NaN if any gross return (1 + r) <= 0. */
export function computeGeometricMean(returns: number[]): number {
  const valid = returns.filter((r) => Number.isFinite(r));
  if (valid.length === 0) return 0;
  let product = 1;
  for (const r of valid) {
    const gross = 1 + r;
    if (gross <= 0) return -1;
    product *= gross;
  }
  return Math.pow(product, 1 / valid.length) - 1;
}

/**
 * Future value under discrete compounding `PV * (1 + r/m)^(m*t)`.
 * Passing `m <= 0` or `!Number.isFinite(m)` evaluates continuous compounding `PV * e^(r*t)`.
 */
export function computeCompoundedFv(
  pv: number,
  rate: number,
  years: number,
  m: number,
): number {
  const safePv = sanitizeFinite(pv, 0);
  const safeRate = sanitizeFinite(rate, 0);
  const safeYears = Math.max(0, sanitizeFinite(years, 0));

  if (!Number.isFinite(m) || m <= 0) {
    return safePv * Math.exp(safeRate * safeYears);
  }
  const periodGross = Math.max(1e-9, 1 + safeRate / m);
  return safePv * Math.pow(periodGross, m * safeYears);
}

/** Foreign-currency compounded return: `(1 + r_local)(1 + r_fx) - 1`. */
export function computeFxCompoundedReturn(
  localReturn: number,
  fxReturn: number,
): number {
  const safeLocal = sanitizeFinite(localReturn, 0);
  const safeFx = sanitizeFinite(fxReturn, 0);
  return (1 + safeLocal) * (1 + safeFx) - 1;
}

/** Leveraged portfolio return: `r_p + (V_D / V_E) * (r_p - r_d)`. */
export function computeLeveragedReturn(
  unleveragedReturn: number,
  debtToEquity: number,
  costOfDebt: number,
): number {
  const rp = sanitizeFinite(unleveragedReturn, 0);
  const de = Math.max(0, sanitizeFinite(debtToEquity, 0));
  const rd = sanitizeFinite(costOfDebt, 0);
  return rp + de * (rp - rd);
}

function buildHeatmapGrid(costOfDebt: number): SensitivityGrid2D {
  const xCount = 25;
  const yCount = 21;
  const xMin = -0.4;
  const xMax = 0.4;
  const yMin = 0;
  const yMax = 5.0;

  const xValues = Array.from(
    { length: xCount },
    (_, i) => xMin + ((xMax - xMin) * i) / (xCount - 1),
  );
  const yValues = Array.from(
    { length: yCount },
    (_, i) => yMin + ((yMax - yMin) * i) / (yCount - 1),
  );

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  const values: Array<Array<number | null>> = yValues.map((de) =>
    xValues.map((rp) => {
      const rLp = computeLeveragedReturn(rp, de, costOfDebt);
      if (rLp < minVal) minVal = rLp;
      if (rLp > maxVal) maxVal = rLp;
      return rLp;
    }),
  );

  // Clamp extremes slightly for readable editorial tonal contrast
  const safeMin = Number.isFinite(minVal) ? Math.max(-2.5, minVal) : -1;
  const safeMax = Number.isFinite(maxVal) ? Math.min(2.5, maxVal) : 1;

  return {
    xValues,
    yValues,
    values,
    minVal: safeMin,
    clampedMaxVal: safeMax > safeMin ? safeMax : safeMin + 0.01,
  };
}

export function computeReturnCompounding(
  params: ReturnCompoundingParams,
): ReturnCompoundingAnalytics {
  const p0 = Math.max(0.01, sanitizeFinite(params.initialPrice, DEFAULT_RETURN_COMPOUNDING_PARAMS.initialPrice));
  const p1 = Math.max(0, sanitizeFinite(params.endingPrice, DEFAULT_RETURN_COMPOUNDING_PARAMS.endingPrice));
  const inc = Math.max(0, sanitizeFinite(params.distribution, DEFAULT_RETURN_COMPOUNDING_PARAMS.distribution));
  const txCostPct = Math.min(0.2, Math.max(0, sanitizeFinite(params.txCostPct, 0)));
  const feePct = Math.min(0.2, Math.max(0, sanitizeFinite(params.feePct, 0)));
  const taxCg = Math.min(0.99, Math.max(0, sanitizeFinite(params.taxCg, 0)));
  const taxDist = Math.min(0.99, Math.max(0, sanitizeFinite(params.taxDist, 0)));
  const infl = Math.max(-0.95, sanitizeFinite(params.inflationRate, 0));
  const rNom = Math.max(-0.95, sanitizeFinite(params.nominalRate, DEFAULT_RETURN_COMPOUNDING_PARAMS.nominalRate));
  const rawFreq = sanitizeFinite(params.compoundingFreq, DEFAULT_RETURN_COMPOUNDING_PARAMS.compoundingFreq);
  const compoundingFreq = rawFreq <= 0 ? 0 : rawFreq;
  const de = Math.max(0, sanitizeFinite(params.debtToEquity, DEFAULT_RETURN_COMPOUNDING_PARAMS.debtToEquity));
  const rd = sanitizeFinite(params.costOfDebt, DEFAULT_RETURN_COMPOUNDING_PARAMS.costOfDebt);
  const fx = Math.max(-0.99, sanitizeFinite(params.fxReturn, 0));

  // Return decomposition (Eqs. 1-3)
  const priceReturn = (p1 - p0) / p0;
  const distributionReturn = inc / p0;
  const totalReturn = priceReturn + distributionReturn;

  // Fee & tax erosion waterfall (Eqs. 16-20)
  const txCostDrag = -txCostPct;
  const grossReturn = totalReturn + txCostDrag;
  const feeDrag = -feePct;
  const netPreTaxReturn = grossReturn + feeDrag;
  const taxAmount = priceReturn * taxCg + distributionReturn * taxDist;
  const taxDrag = -taxAmount;
  const netAfterTaxReturn = netPreTaxReturn + taxDrag;

  // Fisher real return on net-of-tax nominal return (Eq. 15)
  const realAfterTaxReturn = (1 + netAfterTaxReturn) / (1 + infl) - 1;
  const inflationDrag = realAfterTaxReturn - netAfterTaxReturn;

  // FX compounded return (LM 2)
  const fxAdjustedReturn = computeFxCompoundedReturn(netAfterTaxReturn, fx);

  // Continuously compounded total return (Eq. 8)
  const logTotalReturn = 1 + totalReturn > 0 ? Math.log(1 + totalReturn) : Number.NaN;

  // Compounding frequency asymptote curve (PV = 1000, t = 1)
  const fvContinuous = computeCompoundedFv(REFERENCE_PV, rNom, REFERENCE_YEARS, 0);
  const continuousRate = Math.exp(rNom) - 1;
  const compoundingCurve: CompoundingPoint[] = COMPOUNDING_FREQUENCIES.map((entry) => {
    const fv = computeCompoundedFv(REFERENCE_PV, rNom, REFERENCE_YEARS, entry.m);
    const ear = fv / REFERENCE_PV - 1;
    return {
      id: entry.id,
      label: entry.label,
      shortLabel: entry.shortLabel,
      m: entry.m,
      isContinuous: entry.isContinuous,
      fv,
      ear,
      gapToContinuous: fvContinuous - fv,
    };
  });

  const fvAtSelectedM = computeCompoundedFv(REFERENCE_PV, rNom, REFERENCE_YEARS, compoundingFreq);
  const effectiveAnnualRate = fvAtSelectedM / REFERENCE_PV - 1;
  const compoundingGap = fvContinuous - fvAtSelectedM;

  // Build waterfall bridge stages
  const waterfallStages: WaterfallStage[] = [
    {
      id: 'price',
      label: 'Price return',
      shortLabel: 'Price',
      value: priceReturn,
      start: 0,
      end: priceReturn,
      kind: priceReturn >= 0 ? 'gain' : 'drag',
    },
    {
      id: 'dist',
      label: 'Distribution',
      shortLabel: 'Dist.',
      value: distributionReturn,
      start: priceReturn,
      end: totalReturn,
      kind: 'gain',
    },
    {
      id: 'total',
      label: 'Total return',
      shortLabel: 'Total',
      value: totalReturn,
      start: 0,
      end: totalReturn,
      kind: 'subtotal',
    },
    {
      id: 'tx',
      label: 'Tx costs',
      shortLabel: 'Tx cost',
      value: txCostDrag,
      start: totalReturn,
      end: grossReturn,
      kind: 'drag',
    },
    {
      id: 'fees',
      label: 'Fees & admin',
      shortLabel: 'Fees',
      value: feeDrag,
      start: grossReturn,
      end: netPreTaxReturn,
      kind: 'drag',
    },
    {
      id: 'taxes',
      label: 'Tax drag',
      shortLabel: 'Taxes',
      value: taxDrag,
      start: netPreTaxReturn,
      end: netAfterTaxReturn,
      kind: taxDrag <= 0 ? 'drag' : 'gain',
    },
    {
      id: 'net-tax',
      label: 'Net after-tax',
      shortLabel: 'After-tax',
      value: netAfterTaxReturn,
      start: 0,
      end: netAfterTaxReturn,
      kind: 'subtotal',
    },
    {
      id: 'infl',
      label: 'Inflation drag',
      shortLabel: 'Inflation',
      value: inflationDrag,
      start: netAfterTaxReturn,
      end: realAfterTaxReturn,
      kind: inflationDrag <= 0 ? 'drag' : 'gain',
    },
    {
      id: 'real',
      label: 'Real after-tax',
      shortLabel: 'Real net',
      value: realAfterTaxReturn,
      start: 0,
      end: realAfterTaxReturn,
      kind: 'total',
    },
  ];

  // Leveraged return (Eq. 21)
  const leveragedReturn = computeLeveragedReturn(totalReturn, de, rd);
  const leverageBoost = leveragedReturn - totalReturn;

  // Leverage fan curves across unleveraged return r_p in [-0.40, +0.40]
  const fanSteps = 41;
  const leverageFan: LeverageFanPoint[] = Array.from({ length: fanSteps }, (_, i) => {
    const rp = -0.4 + (0.8 * i) / (fanSteps - 1);
    return {
      rp,
      de0: computeLeveragedReturn(rp, 0, rd),
      de05: computeLeveragedReturn(rp, 0.5, rd),
      de1: computeLeveragedReturn(rp, 1.0, rd),
      de2: computeLeveragedReturn(rp, 2.0, rd),
      active: computeLeveragedReturn(rp, de, rd),
    };
  });

  const heatmapGrid = buildHeatmapGrid(rd);

  return {
    priceReturn,
    distributionReturn,
    totalReturn,
    txCostDrag,
    grossReturn,
    feeDrag,
    netPreTaxReturn,
    taxDrag,
    netAfterTaxReturn,
    inflationDrag,
    realAfterTaxReturn,
    fxAdjustedReturn,
    logTotalReturn,
    effectiveAnnualRate,
    continuousRate,
    fvAtSelectedM,
    fvContinuous,
    compoundingGap,
    compoundingCurve,
    waterfallStages,
    leveragedReturn,
    leverageBoost,
    leverageFan,
    heatmapGrid,
  };
}
