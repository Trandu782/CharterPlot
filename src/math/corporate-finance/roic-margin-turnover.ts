export interface RoicMarginTurnoverParams {
  operatingProfit: number;
  taxRate: number;
  sales: number;
  beginningIC: number;
  endingIC: number;
  hurdleRate: number;
  [key: string]: number;
}

export const DEFAULT_ROIC_PARAMS: RoicMarginTurnoverParams = {
  operatingProfit: 30493.75,
  taxRate: 0.2,
  sales: 150000,
  beginningIC: 276387,
  endingIC: 282280,
  hurdleRate: 0.1,
};

export interface RoicCurvePoint {
  turnover: number;
  margin: number;
}

export interface IsoRoicCurve {
  roic: number;
  label: string;
  points: RoicCurvePoint[];
}

export interface BusinessModelArchetype {
  id: string;
  label: string;
  turnover: number;
  margin: number;
  roic: number;
  valueSpread: number;
}

export interface RoicValueSpreadGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // values[yIdx][xIdx] = margin * turnover - hurdleRate
  minVal: number;
  clampedMaxVal: number;
}

export interface RoicMarginTurnoverOutput {
  operatingProfit: number;
  taxRate: number;
  sales: number;
  beginningIC: number;
  endingIC: number;
  hurdleRate: number;
  nopat: number;
  averageIC: number;
  afterTaxMargin: number;
  capitalTurnover: number;
  roic: number;
  valueSpread: number;
  valueSpreadBps: number;
  economicProfit: number;
  createsValue: boolean;
  /** Minimum margin required at the current capital turnover to earn ROIC = hurdleRate. */
  breakevenMargin: number;
  /** Minimum capital turnover required at the current margin to earn ROIC = hurdleRate. */
  breakevenTurnover: number | null;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  isoCurves: IsoRoicCurve[];
  hurdleCurve: RoicCurvePoint[];
  archetypes: BusinessModelArchetype[];
  valueSpreadGrid: RoicValueSpreadGrid2D;
}

export const ROIC_LIMITS = {
  minOperatingProfit: 0,
  maxOperatingProfit: 100000,
  minTaxRate: 0,
  maxTaxRate: 0.5,
  minSales: 1000,
  maxSales: 500000,
  minIC: 1000,
  maxIC: 500000,
  minHurdleRate: 0.02,
  maxHurdleRate: 0.25,
} as const;

export const ISO_ROIC_LEVELS = [0.05, 0.1, 0.15, 0.2] as const;

const BASE_X_MAX = 5.0;
const BASE_Y_MAX = 0.32;
const HARD_X_MAX = 12.0;
const HARD_Y_MAX = 0.85;
const MIN_GRID_TURNOVER = 0.2;
const MIN_GRID_MARGIN = 0.01;
const HEATMAP_SPREAD_CAP = 0.25;

interface ArchetypeSeed {
  id: string;
  label: string;
  turnover: number;
  margin: number;
}

const ARCHETYPE_SEEDS: readonly ArchetypeSeed[] = [
  {
    id: 'discount-retailer',
    label: 'Discount retailer',
    turnover: 3.8,
    margin: 0.036,
  },
  {
    id: 'industrial-mfg',
    label: 'Industrial mfg.',
    turnover: 1.45,
    margin: 0.08,
  },
  {
    id: 'luxury-software',
    label: 'Luxury / software',
    turnover: 0.85,
    margin: 0.23,
  },
  {
    id: 'regulated-utility',
    label: 'Regulated utility',
    turnover: 0.42,
    margin: 0.185,
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Samples an iso-ROIC hyperbola margin = targetRoic / turnover clipped to [0, xMax] x [0, yMax].
 * Points are ordered by strictly increasing turnover from where the curve enters y = yMax.
 */
export function computeIsoRoicCurve(
  targetRoic: number,
  xMax: number,
  yMax: number,
  sampleCount = 64,
): RoicCurvePoint[] {
  const safeRoic = Math.max(0, sanitizeFinite(targetRoic, 0));
  const safeXMax = Math.max(0.5, sanitizeFinite(xMax, BASE_X_MAX));
  const safeYMax = Math.max(0.05, sanitizeFinite(yMax, BASE_Y_MAX));
  const count = Math.max(2, Math.round(sanitizeFinite(sampleCount, 64)));

  if (safeRoic <= 0) {
    return [
      { turnover: 0, margin: 0 },
      { turnover: safeXMax, margin: 0 },
    ];
  }

  const xStart = safeRoic / safeYMax;
  if (xStart >= safeXMax) {
    return [];
  }

  const points: RoicCurvePoint[] = [];
  for (let i = 0; i < count; i++) {
    // Log-like bias gives denser points along the steeper left shoulder of the hyperbola.
    const u = i / (count - 1);
    const turnover = xStart + (safeXMax - xStart) * Math.pow(u, 1.35);
    const margin = Math.min(safeYMax, safeRoic / turnover);
    points.push({ turnover, margin });
  }
  return points;
}

let cachedRoicGrid: { key: string; grid: RoicValueSpreadGrid2D } | null = null;

/**
 * Generates a SensitivityGrid2D-compatible grid of Value Spread (Margin * Turnover - hurdleRate)
 * over Capital Turnover (x-axis) and After-Tax Operating Margin (y-axis).
 */
export function computeValueSpreadGrid(
  hurdleRate: number,
  xMax = BASE_X_MAX,
  yMax = BASE_Y_MAX,
  gridSize = 28,
): RoicValueSpreadGrid2D {
  const safeHurdle = clamp(
    sanitizeFinite(hurdleRate, DEFAULT_ROIC_PARAMS.hurdleRate),
    ROIC_LIMITS.minHurdleRate,
    ROIC_LIMITS.maxHurdleRate,
  );
  const safeXMax = clamp(sanitizeFinite(xMax, BASE_X_MAX), 1.0, HARD_X_MAX);
  const safeYMax = clamp(sanitizeFinite(yMax, BASE_Y_MAX), 0.1, HARD_Y_MAX);
  const size = Math.max(2, Math.round(sanitizeFinite(gridSize, 28)));
  const cacheKey = `${safeHurdle}|${safeXMax}|${safeYMax}|${size}`;
  if (cachedRoicGrid && cachedRoicGrid.key === cacheKey) {
    return cachedRoicGrid.grid;
  }

  const xValues: number[] = [];
  const yValues: number[] = [];

  for (let i = 0; i < size; i++) {
    xValues.push(MIN_GRID_TURNOVER + ((safeXMax - MIN_GRID_TURNOVER) * i) / (size - 1));
    yValues.push(MIN_GRID_MARGIN + ((safeYMax - MIN_GRID_MARGIN) * i) / (size - 1));
  }

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const margin = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < size; xIdx++) {
      const turnover = xValues[xIdx]!;
      const spread = margin * turnover - safeHurdle;
      if (spread < minVal) minVal = spread;
      if (spread > maxVal) maxVal = spread;
      row.push(spread);
    }
    values.push(row);
  }

  const safeMin = Number.isFinite(minVal) ? minVal : -safeHurdle;
  const safeMax = Number.isFinite(maxVal) ? maxVal : HEATMAP_SPREAD_CAP;
  const clampedMaxVal = Math.max(
    safeMin + 1e-4,
    Math.min(HEATMAP_SPREAD_CAP, safeMax),
  );

  const grid: RoicValueSpreadGrid2D = {
    xValues,
    yValues,
    values,
    minVal: safeMin,
    clampedMaxVal,
  };
  cachedRoicGrid = { key: cacheKey, grid };
  return grid;
}

/**
 * Pure deterministic ROIC margin x turnover engine aligned with
 * 2027 CFA Level I Volume 3, Learning Module 5: Capital Investments and Capital Allocation.
 */
export function computeRoicMarginTurnover(
  params: RoicMarginTurnoverParams,
): RoicMarginTurnoverOutput {
  const operatingProfit = Math.max(
    0,
    sanitizeFinite(params.operatingProfit, DEFAULT_ROIC_PARAMS.operatingProfit),
  );
  const taxRate = clamp(
    sanitizeFinite(params.taxRate, DEFAULT_ROIC_PARAMS.taxRate),
    0,
    0.99,
  );
  const sales = Math.max(1, sanitizeFinite(params.sales, DEFAULT_ROIC_PARAMS.sales));
  const beginningIC = Math.max(
    0,
    sanitizeFinite(params.beginningIC, DEFAULT_ROIC_PARAMS.beginningIC),
  );
  const endingIC = Math.max(
    0,
    sanitizeFinite(params.endingIC, DEFAULT_ROIC_PARAMS.endingIC),
  );
  const hurdleRate = clamp(
    sanitizeFinite(params.hurdleRate, DEFAULT_ROIC_PARAMS.hurdleRate),
    0,
    1,
  );

  const nopat = operatingProfit * (1 - taxRate);
  const averageIC = Math.max(1, (beginningIC + endingIC) / 2);
  const afterTaxMargin = nopat / Math.max(1, sales);
  const capitalTurnover = sales / averageIC;
  const roic = nopat / averageIC;
  const valueSpread = roic - hurdleRate;
  const valueSpreadBps = valueSpread * 10000;
  const economicProfit = valueSpread * averageIC;
  const createsValue = valueSpread >= 0;

  const breakevenMargin = capitalTurnover > 0 ? hurdleRate / capitalTurnover : Number.POSITIVE_INFINITY;
  const breakevenTurnover = afterTaxMargin > 1e-9 ? hurdleRate / afterTaxMargin : null;

  const xMin = 0;
  const xMax = Math.max(
    BASE_X_MAX,
    Math.min(HARD_X_MAX, Math.ceil(capitalTurnover * 1.15 * 2) / 2),
  );
  const yMin = 0;
  const yMax = Math.max(
    BASE_Y_MAX,
    Math.min(HARD_Y_MAX, Math.ceil(afterTaxMargin * 1.15 * 20) / 20),
  );

  const isoCurves: IsoRoicCurve[] = ISO_ROIC_LEVELS.map((level) => ({
    roic: level,
    label: `${Math.round(level * 100)}%`,
    points: computeIsoRoicCurve(level, xMax, yMax, 64),
  }));

  const hurdleCurve = computeIsoRoicCurve(hurdleRate, xMax, yMax, 80);

  const archetypes: BusinessModelArchetype[] = ARCHETYPE_SEEDS.map((seed) => {
    const archRoic = seed.margin * seed.turnover;
    return {
      ...seed,
      roic: archRoic,
      valueSpread: archRoic - hurdleRate,
    };
  });

  const valueSpreadGrid = computeValueSpreadGrid(hurdleRate, BASE_X_MAX, BASE_Y_MAX, 28);

  return {
    operatingProfit,
    taxRate,
    sales,
    beginningIC,
    endingIC,
    hurdleRate,
    nopat,
    averageIC,
    afterTaxMargin,
    capitalTurnover,
    roic,
    valueSpread,
    valueSpreadBps,
    economicProfit,
    createsValue,
    breakevenMargin,
    breakevenTurnover,
    xMin,
    xMax,
    yMin,
    yMax,
    isoCurves,
    hurdleCurve,
    archetypes,
    valueSpreadGrid,
  };
}
