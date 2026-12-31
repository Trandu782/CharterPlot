/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis,
 * Learning Module 11: Financial Analysis Techniques (Equations 1–3).
 *
 * Pure TypeScript math engine (zero React/DOM imports) implementing:
 * - 2-step DuPont: ROE = ROA * Leverage
 * - 3-step DuPont: ROE = Net Profit Margin * Total Asset Turnover * Leverage
 * - 5-step DuPont: ROE = Tax Burden * Interest Burden * EBIT Margin * Asset Turnover * Leverage
 * - Exact variance attribution vs. peer/baseline:
 *     * Log-mean Divisia index (LMDI) when ROE and all factors are strictly positive
 *     * Exact symmetric linear Shapley fallback when any factor or ROE is <= 0
 * - 2D/3D (EBIT Margin × Financial Leverage) ROE sensitivity surface
 */

export type DupontDepth = 0 | 1 | 2;
export type DupontComparisonPreset = 0 | 1 | 2 | 3;
export type AttributionMethod = 'lmdi-log-additive' | 'linear-shapley';

export interface DupontRoeParams {
  [key: string]: number;
  /** 0 = 2-step, 1 = 3-step, 2 = 5-step */
  depth: number;
  /** Tax burden: NI / EBT (decimal, e.g. 0.70 corresponds to 30% ETR) */
  taxBurden: number;
  /** Interest burden: EBT / EBIT (decimal, < 1 for net interest expense) */
  interestBurden: number;
  /** EBIT margin: EBIT / Revenue (decimal, may be negative) */
  ebitMargin: number;
  /** Total asset turnover: Revenue / Average Total Assets (> 0) */
  assetTurnover: number;
  /** Financial leverage: Average Total Assets / Average Equity (>= 1.0) */
  financialLeverage: number;
  /** 0 = Anson vs Clarence, 1 = Amsterdam 2014->2017, 2 = Integra FY11->FY12, 3 = Co A vs B */
  comparisonPreset: number;
}

export const DEFAULT_DUPONT_ROE_PARAMS: DupontRoeParams = {
  depth: 2,
  taxBurden: 0.7,
  interestBurden: 0.9,
  ebitMargin: 0.0529,
  assetTurnover: 1.11,
  financialLeverage: 1.6,
  comparisonPreset: 0,
};

export interface DupontComponents {
  taxBurden: number | null;
  interestBurden: number | null;
  ebitMargin: number | null;
  netProfitMargin: number;
  assetTurnover: number;
  roa: number;
  financialLeverage: number;
  roe: number;
}

export interface DupontCaseStudy {
  id: string;
  presetIndex: DupontComparisonPreset;
  label: string;
  currentLabel: string;
  baselineLabel: string;
  /** Highest decomposition depth reported in the source curriculum table */
  baselineNativeDepth: DupontDepth;
  baselineNote: string;
  current: {
    taxBurden: number;
    interestBurden: number;
    ebitMargin: number;
    assetTurnover: number;
    financialLeverage: number;
    reportedRoe: number;
  };
  baseline: DupontComponents & {
    reportedRoe: number;
  };
}

export const DUPONT_CASE_STUDIES: readonly DupontCaseStudy[] = [
  {
    id: 'anson-vs-clarence',
    presetIndex: 0,
    label: 'Anson vs. Clarence',
    currentLabel: 'Anson FY5',
    baselineLabel: 'Clarence FY5',
    baselineNativeDepth: 1, // Clarence is reported at 3-step depth in Ex. 14–15
    baselineNote: 'Clarence FY5 is reported at 3-step depth (NPM 4.38%, TAT 1.06x, Lev 2.00x).',
    current: {
      taxBurden: 0.7,
      interestBurden: 0.9,
      ebitMargin: 0.0529,
      assetTurnover: 1.11,
      financialLeverage: 1.6,
      reportedRoe: 0.0592,
    },
    baseline: {
      taxBurden: null,
      interestBurden: null,
      ebitMargin: null,
      netProfitMargin: 0.0438,
      assetTurnover: 1.06,
      roa: 0.0438 * 1.06,
      financialLeverage: 2.0,
      roe: 0.0438 * 1.06 * 2.0,
      reportedRoe: 0.0928,
    },
  },
  {
    id: 'amsterdam-trend',
    presetIndex: 1,
    label: 'Amsterdam 2014→2017',
    currentLabel: 'Amsterdam 2017',
    baselineLabel: 'Amsterdam 2014',
    baselineNativeDepth: 2,
    baselineNote: 'Compares Amsterdam PLC 2017 against its 2014 5-step baseline (Ex. 16).',
    current: {
      taxBurden: 0.605,
      interestBurden: 0.9749,
      ebitMargin: 0.0756,
      assetTurnover: 0.99,
      financialLeverage: 2.15,
      reportedRoe: 0.0953,
    },
    baseline: {
      taxBurden: 0.5896,
      interestBurden: 0.9749,
      ebitMargin: 0.1398,
      netProfitMargin: 0.5896 * 0.9749 * 0.1398,
      assetTurnover: 1.44,
      roa: 0.5896 * 0.9749 * 0.1398 * 1.44,
      financialLeverage: 2.14,
      roe: 0.5896 * 0.9749 * 0.1398 * 1.44 * 2.14,
      reportedRoe: 0.2472,
    },
  },
  {
    id: 'integra-sa',
    presetIndex: 2,
    label: 'Integra FY11→FY12',
    currentLabel: 'Integra FY12',
    baselineLabel: 'Integra FY11',
    baselineNativeDepth: 2,
    baselineNote: 'Higher asset turnover offset a lower tax burden, leaving ROE flat at 18.90%.',
    current: {
      taxBurden: 0.7,
      interestBurden: 0.9,
      ebitMargin: 0.1,
      assetTurnover: 1.5,
      financialLeverage: 2.0,
      reportedRoe: 0.189,
    },
    baseline: {
      taxBurden: 0.75,
      interestBurden: 0.9,
      ebitMargin: 0.1,
      netProfitMargin: 0.75 * 0.9 * 0.1,
      assetTurnover: 1.4,
      roa: 0.75 * 0.9 * 0.1 * 1.4,
      financialLeverage: 2.0,
      roe: 0.75 * 0.9 * 0.1 * 1.4 * 2.0,
      reportedRoe: 0.189,
    },
  },
  {
    id: 'co-a-vs-b',
    presetIndex: 3,
    label: 'Company A vs. B',
    currentLabel: 'Company A FY15',
    baselineLabel: 'Company B FY15',
    baselineNativeDepth: 2,
    baselineNote: 'Company A matches Company B ROE despite lower margins by doubling leverage (4x vs. 2x).',
    current: {
      taxBurden: 0.7,
      interestBurden: 0.9,
      ebitMargin: 0.07,
      assetTurnover: 1.5,
      financialLeverage: 4.0,
      reportedRoe: 0.2646,
    },
    baseline: {
      taxBurden: 0.75,
      interestBurden: 0.9,
      ebitMargin: 0.13,
      netProfitMargin: 0.75 * 0.9 * 0.13,
      assetTurnover: 1.5,
      roa: 0.75 * 0.9 * 0.13 * 1.5,
      financialLeverage: 2.0,
      roe: 0.75 * 0.9 * 0.13 * 1.5 * 2.0,
      reportedRoe: 0.2633,
    },
  },
];

/** Historical Anson Industries FY2–FY5 figures (LM 11 Exhibits 32–33). */
export const ANSON_MULTI_YEAR_HISTORY = [
  { year: 'FY2', roa: -0.0039, netProfitMargin: -0.0047, assetTurnover: 0.84, financialLeverage: 1.6, reportedRoe: -0.0062 },
  { year: 'FY3', roa: 0.0105, netProfitMargin: 0.0113, assetTurnover: 0.93, financialLeverage: 1.54, reportedRoe: 0.0162 },
  { year: 'FY4', roa: 0.0105, netProfitMargin: 0.0111, assetTurnover: 0.95, financialLeverage: 1.58, reportedRoe: 0.0166 },
  { year: 'FY5', roa: 0.037, netProfitMargin: 0.0333, assetTurnover: 1.11, financialLeverage: 1.6, reportedRoe: 0.0592 },
] as const;

/** Historical Amsterdam PLC 2014–2017 figures (LM 11 Exhibit 35). */
export const AMSTERDAM_MULTI_YEAR_HISTORY = [
  { year: '2014', taxBurden: 0.5896, interestBurden: 0.9749, ebitMargin: 0.1398, assetTurnover: 1.44, financialLeverage: 2.14, reportedRoe: 0.2472 },
  { year: '2015', taxBurden: 0.6312, interestBurden: 0.9786, ebitMargin: 0.1398, assetTurnover: 1.47, financialLeverage: 2.1, reportedRoe: 0.265 },
  { year: '2016', taxBurden: 0.521, interestBurden: 0.9773, ebitMargin: 0.1104, assetTurnover: 1.71, financialLeverage: 2.17, reportedRoe: 0.2078 },
  { year: '2017', taxBurden: 0.605, interestBurden: 0.9749, ebitMargin: 0.0756, assetTurnover: 0.99, financialLeverage: 2.15, reportedRoe: 0.0953 },
] as const;

export interface AttributionFactor {
  key: 'taxBurden' | 'interestBurden' | 'ebitMargin' | 'netProfitMargin' | 'assetTurnover' | 'roa' | 'financialLeverage';
  label: string;
  shortLabel: string;
  baselineValue: number;
  currentValue: number;
  /** Exact ROE delta attributable to this factor (decimal, e.g. +0.012 = +1.20 pp) */
  contribution: number;
  /** Running ROE before this step on the waterfall */
  startRoe: number;
  /** Running ROE after this step on the waterfall */
  endRoe: number;
  colorRole: 'accent' | 'series-a' | 'series-b' | 'neutral';
  format: 'decimal' | 'percent' | 'ratio';
}

export interface DupontRoeOutput {
  depth: DupontDepth;
  depthLabel: '2-Step' | '3-Step' | '5-Step';
  comparisonPreset: DupontComparisonPreset;
  caseStudy: DupontCaseStudy;
  taxBurden: number;
  interestBurden: number;
  ebitMargin: number;
  assetTurnover: number;
  financialLeverage: number;
  impliedTaxRate: number;
  netProfitMargin: number;
  roa: number;
  roe: number;
  /** Exact identity outputs across all three depths */
  roe2Step: number;
  roe3Step: number;
  roe5Step: number;
  /** Active baseline components */
  baseline: DupontComponents;
  /** Active comparison depth (clamped to baselineNativeDepth when peer lacks 5-step data) */
  attributionDepth: DupontDepth;
  attributionMethod: AttributionMethod;
  attributionFactors: AttributionFactor[];
  attributionSum: number;
  roeDelta: number;
  /** Whether current EBIT margin is negative (leverage magnifies losses) */
  isLossMagnification: boolean;
  /** Unlevered ROE (= ROA, i.e. financial leverage = 1.0x) */
  unleveredRoe: number;
  /** Leverage spread = ROE - ROA */
  leverageContributionToLevel: number;
}

export interface DupontRoeGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

const LOG_EPS = 1e-9;

function sanitize(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampDepth(raw: number): DupontDepth {
  const rounded = Math.round(sanitize(raw, DEFAULT_DUPONT_ROE_PARAMS.depth));
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  return 2;
}

function clampPreset(raw: number): DupontComparisonPreset {
  const rounded = Math.round(sanitize(raw, DEFAULT_DUPONT_ROE_PARAMS.comparisonPreset));
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

function logMean(a: number, b: number): number {
  if (Math.abs(a - b) < 1e-12) return 0.5 * (a + b);
  return (a - b) / (Math.log(a) - Math.log(b));
}

function factorial(n: number): number {
  let acc = 1;
  for (let i = 2; i <= n; i++) acc *= i;
  return acc;
}

/**
 * Exact factor attribution for multiplicative product prod(x_i):
 * - Uses Log-Mean Divisia Index (LMDI) when all baseline/current factors and both
 *   products are strictly positive.
 * - Falls back to exact symmetric Shapley decomposition over all subsets when any
 *   factor or ROE is zero or negative.
 * Both methods satisfy sum(contributions) === prod(curr) - prod(base) exactly.
 */
function decomposeProductDelta(
  baseVals: number[],
  currVals: number[],
): { contributions: number[]; method: AttributionMethod } {
  const k = baseVals.length;
  const baseProd = baseVals.reduce((acc, v) => acc * v, 1);
  const currProd = currVals.reduce((acc, v) => acc * v, 1);

  const allPositive =
    baseProd > LOG_EPS &&
    currProd > LOG_EPS &&
    baseVals.every((v) => v > LOG_EPS) &&
    currVals.every((v) => v > LOG_EPS);

  if (allPositive) {
    const lm = logMean(currProd, baseProd);
    const contributions = baseVals.map((b, i) => {
      const c = currVals[i]!;
      return lm * Math.log(c / b);
    });
    return { contributions, method: 'lmdi-log-additive' };
  }

  // Exact symmetric linear Shapley for multiplicative function (k <= 5 => 2^(k-1) <= 16)
  const kFact = factorial(k);
  const contributions = new Array<number>(k).fill(0);
  const subsetCount = 1 << (k - 1);

  for (let i = 0; i < k; i++) {
    const deltaI = currVals[i]! - baseVals[i]!;
    let phi = 0;

    for (let mask = 0; mask < subsetCount; mask++) {
      let sSize = 0;
      let prod = 1;
      let bitIdx = 0;
      for (let j = 0; j < k; j++) {
        if (j === i) continue;
        const inS = ((mask >> bitIdx) & 1) === 1;
        bitIdx += 1;
        if (inS) {
          sSize += 1;
          prod *= currVals[j]!;
        } else {
          prod *= baseVals[j]!;
        }
      }
      const weight = (factorial(sSize) * factorial(k - sSize - 1)) / kFact;
      phi += weight * deltaI * prod;
    }

    contributions[i] = phi;
  }

  return { contributions, method: 'linear-shapley' };
}

export function computeDupontRoe(params: DupontRoeParams): DupontRoeOutput {
  const depth = clampDepth(params.depth);
  const comparisonPreset = clampPreset(params.comparisonPreset);
  const caseStudy = DUPONT_CASE_STUDIES[comparisonPreset]!;

  const taxBurden = clamp(sanitize(params.taxBurden, DEFAULT_DUPONT_ROE_PARAMS.taxBurden), -2, 3);
  const interestBurden = clamp(
    sanitize(params.interestBurden, DEFAULT_DUPONT_ROE_PARAMS.interestBurden),
    -3,
    3,
  );
  const ebitMargin = clamp(
    sanitize(params.ebitMargin, DEFAULT_DUPONT_ROE_PARAMS.ebitMargin),
    -1,
    1,
  );
  const assetTurnover = Math.max(
    0.01,
    clamp(sanitize(params.assetTurnover, DEFAULT_DUPONT_ROE_PARAMS.assetTurnover), 0.01, 20),
  );
  const financialLeverage = Math.max(
    1,
    clamp(
      sanitize(params.financialLeverage, DEFAULT_DUPONT_ROE_PARAMS.financialLeverage),
      1,
      20,
    ),
  );

  const netProfitMargin = taxBurden * interestBurden * ebitMargin;
  const roa = netProfitMargin * assetTurnover;
  const roe5Step = taxBurden * interestBurden * ebitMargin * assetTurnover * financialLeverage;
  const roe3Step = netProfitMargin * assetTurnover * financialLeverage;
  const roe2Step = roa * financialLeverage;
  const roe = roe5Step;

  const impliedTaxRate = 1 - taxBurden;
  const baseline = caseStudy.baseline;
  const attributionDepth = Math.min(depth, caseStudy.baselineNativeDepth) as DupontDepth;

  type FactorSpec = {
    key: AttributionFactor['key'];
    label: string;
    shortLabel: string;
    base: number;
    curr: number;
    colorRole: AttributionFactor['colorRole'];
    format: AttributionFactor['format'];
  };

  let specs: FactorSpec[];
  if (attributionDepth === 0) {
    specs = [
      {
        key: 'roa',
        label: 'Return on assets',
        shortLabel: 'ROA',
        base: baseline.roa,
        curr: roa,
        colorRole: 'accent',
        format: 'percent',
      },
      {
        key: 'financialLeverage',
        label: 'Financial leverage',
        shortLabel: 'Lev',
        base: baseline.financialLeverage,
        curr: financialLeverage,
        colorRole: 'series-b',
        format: 'ratio',
      },
    ];
  } else if (attributionDepth === 1) {
    specs = [
      {
        key: 'netProfitMargin',
        label: 'Net profit margin',
        shortLabel: 'NPM',
        base: baseline.netProfitMargin,
        curr: netProfitMargin,
        colorRole: 'accent',
        format: 'percent',
      },
      {
        key: 'assetTurnover',
        label: 'Asset turnover',
        shortLabel: 'TAT',
        base: baseline.assetTurnover,
        curr: assetTurnover,
        colorRole: 'series-a',
        format: 'ratio',
      },
      {
        key: 'financialLeverage',
        label: 'Financial leverage',
        shortLabel: 'Lev',
        base: baseline.financialLeverage,
        curr: financialLeverage,
        colorRole: 'series-b',
        format: 'ratio',
      },
    ];
  } else {
    specs = [
      {
        key: 'taxBurden',
        label: 'Tax burden',
        shortLabel: 'TB',
        base: baseline.taxBurden ?? taxBurden,
        curr: taxBurden,
        colorRole: 'neutral',
        format: 'decimal',
      },
      {
        key: 'interestBurden',
        label: 'Interest burden',
        shortLabel: 'IB',
        base: baseline.interestBurden ?? interestBurden,
        curr: interestBurden,
        colorRole: 'neutral',
        format: 'decimal',
      },
      {
        key: 'ebitMargin',
        label: 'EBIT margin',
        shortLabel: 'EM',
        base: baseline.ebitMargin ?? ebitMargin,
        curr: ebitMargin,
        colorRole: 'accent',
        format: 'percent',
      },
      {
        key: 'assetTurnover',
        label: 'Asset turnover',
        shortLabel: 'TAT',
        base: baseline.assetTurnover,
        curr: assetTurnover,
        colorRole: 'series-a',
        format: 'ratio',
      },
      {
        key: 'financialLeverage',
        label: 'Financial leverage',
        shortLabel: 'Lev',
        base: baseline.financialLeverage,
        curr: financialLeverage,
        colorRole: 'series-b',
        format: 'ratio',
      },
    ];
  }

  const { contributions, method } = decomposeProductDelta(
    specs.map((s) => s.base),
    specs.map((s) => s.curr),
  );

  let running = baseline.roe;
  const attributionFactors: AttributionFactor[] = specs.map((spec, idx) => {
    const contribution = contributions[idx] ?? 0;
    const startRoe = running;
    const endRoe = running + contribution;
    running = endRoe;
    return {
      key: spec.key,
      label: spec.label,
      shortLabel: spec.shortLabel,
      baselineValue: spec.base,
      currentValue: spec.curr,
      contribution,
      startRoe,
      endRoe,
      colorRole: spec.colorRole,
      format: spec.format,
    };
  });

  const attributionSum = attributionFactors.reduce((acc, f) => acc + f.contribution, 0);
  const roeDelta = roe - baseline.roe;

  return {
    depth,
    depthLabel: depth === 0 ? '2-Step' : depth === 1 ? '3-Step' : '5-Step',
    comparisonPreset,
    caseStudy,
    taxBurden,
    interestBurden,
    ebitMargin,
    assetTurnover,
    financialLeverage,
    impliedTaxRate,
    netProfitMargin,
    roa,
    roe,
    roe2Step,
    roe3Step,
    roe5Step,
    baseline,
    attributionDepth,
    attributionMethod: method,
    attributionFactors,
    attributionSum,
    roeDelta,
    isLossMagnification: ebitMargin < 0 && financialLeverage > 1.0001,
    unleveredRoe: roa,
    leverageContributionToLevel: roe - roa,
  };
}

/**
 * Generates a 2D sensitivity surface over (EBIT Margin × Financial Leverage),
 * evaluating ROE = taxBurden * interestBurden * ebitMargin * assetTurnover * financialLeverage.
 * Shows leverage magnification symmetrically across both profit and loss regimes.
 */
export function computeDupontRoeGrid(
  params: DupontRoeParams,
  gridSize = 26,
): DupontRoeGrid {
  const n = Math.max(4, Math.min(60, Math.round(sanitize(gridSize, 26))));
  const taxBurden = clamp(sanitize(params.taxBurden, DEFAULT_DUPONT_ROE_PARAMS.taxBurden), -2, 3);
  const interestBurden = clamp(
    sanitize(params.interestBurden, DEFAULT_DUPONT_ROE_PARAMS.interestBurden),
    -3,
    3,
  );
  const ebitMargin = clamp(
    sanitize(params.ebitMargin, DEFAULT_DUPONT_ROE_PARAMS.ebitMargin),
    -1,
    1,
  );
  const assetTurnover = Math.max(
    0.01,
    clamp(sanitize(params.assetTurnover, DEFAULT_DUPONT_ROE_PARAMS.assetTurnover), 0.01, 20),
  );
  const financialLeverage = Math.max(
    1,
    clamp(
      sanitize(params.financialLeverage, DEFAULT_DUPONT_ROE_PARAMS.financialLeverage),
      1,
      20,
    ),
  );

  const xMin = Math.min(-0.1, ebitMargin);
  const xMax = Math.max(0.4, ebitMargin, xMin + 0.05);
  const yMin = 1.0;
  const yMax = Math.max(6.0, financialLeverage);

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < n; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (n - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (n - 1));
  }

  const fixedFactor = taxBurden * interestBurden * assetTurnover;
  let minVal = Infinity;
  let maxVal = -Infinity;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const lev = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const em = xValues[xIdx]!;
      const roeVal = fixedFactor * em * lev;
      if (Number.isFinite(roeVal)) {
        row.push(roeVal);
        if (roeVal < minVal) minVal = roeVal;
        if (roeVal > maxVal) maxVal = roeVal;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  const safeMin = Number.isFinite(minVal) ? minVal : 0;
  const safeMax = Number.isFinite(maxVal) ? Math.max(safeMin + 1e-4, maxVal) : 1;

  return {
    xValues,
    yValues,
    values,
    minVal: safeMin,
    clampedMaxVal: safeMax,
  };
}
