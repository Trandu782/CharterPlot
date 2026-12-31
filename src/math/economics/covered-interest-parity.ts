import type { SensitivityGrid2D } from '@/components/charts/Heatmap2D';

export type ArbitrageDirection =
  | 'borrow-foreign-invest-domestic'
  | 'borrow-domestic-invest-foreign'
  | 'no-arbitrage';

export interface CoveredInterestParityParams {
  spotRate: number;
  domesticRate: number;
  foreignRate: number;
  maturityDays: number;
  quotedForward: number;
  pipScale: number; // 10000 (standard 4-dp) or 100 (JPY 2-dp)
  [key: string]: number;
}

export const DEFAULT_CIP_PARAMS: CoveredInterestParityParams = {
  spotRate: 1.6535,
  domesticRate: 0.035,
  foreignRate: 0.05,
  maturityDays: 360,
  quotedForward: 1.69,
  pipScale: 10000,
};

export interface CipTermPoint {
  days: number;
  tau: number;
  fairForward: number;
  forwardPoints: number;
  naiveLinearPoints: number;
  nonlinearityGapPoints: number;
}

export interface CoveredInterestParityOutput {
  spotRate: number;
  domesticRate: number;
  foreignRate: number;
  rateDifferential: number; // r_f - r_d
  maturityDays: number;
  tau: number;
  quotedForward: number;
  pipScale: 100 | 10000;
  fairForward: number;
  forwardDiff: number;
  forwardPoints: number;
  naiveLinearPoints: number;
  nonlinearityGapPoints: number;
  forwardPremiumPct: number;
  domesticGross: number;
  hedgedForeignGross: number;
  domesticReturn: number;
  hedgedForeignReturn: number;
  arbSpreadBps: number;
  quoteDiffPoints: number;
  arbitrageDirection: ArbitrageDirection;
  arbitrageLabel: string;
  arbitrageSteps: string[];
  isDenominatorGuarded: boolean;
  termCurve: CipTermPoint[];
  pointsHeatmap: SensitivityGrid2D;
}

export const CIP_TERM_DAYS = [
  1, 15, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 365,
] as const;

const MIN_SPOT = 0.05;
const MAX_SPOT = 200;
const MIN_RATE = -0.02;
const MAX_RATE = 0.2;
const MIN_DAYS = 1;
const MAX_DAYS = 365;
const MIN_QUOTED_FORWARD = 0.05;
const MAX_QUOTED_FORWARD = 250;
const MIN_DENOMINATOR = 0.05;
const MIN_FORWARD_GUARD = 1e-6;
const DAY_COUNT = 360;
const ARB_THRESHOLD_BPS = 0.5;
const HEATMAP_DIFF_MIN = -0.1;
const HEATMAP_DIFF_MAX = 0.1;
const HEATMAP_DAYS_MIN = 15;
const HEATMAP_DAYS_MAX = 360;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function sanitizePipScale(raw: number): 100 | 10000 {
  if (!Number.isFinite(raw)) return DEFAULT_CIP_PARAMS.pipScale as 10000;
  return raw < 1000 ? 100 : 10000;
}

/**
 * Pure helper evaluating exact discrete money-market CIP forward rate and swap points
 * under Actual/360 day-count convention with explicit denominator guarding.
 */
function evaluatePoint(
  spotRate: number,
  domesticRate: number,
  foreignRate: number,
  days: number,
  pipScale: 100 | 10000,
): CipTermPoint & { guarded: boolean } {
  const tau = days / DAY_COUNT;
  const rawDenom = 1 + domesticRate * tau;
  const guarded = rawDenom <= MIN_DENOMINATOR;
  const denom = guarded ? MIN_DENOMINATOR : rawDenom;
  const fairForward = spotRate * ((1 + foreignRate * tau) / denom);
  const forwardDiff = fairForward - spotRate;
  const forwardPoints = forwardDiff * pipScale;
  const naiveLinearPoints = spotRate * (foreignRate - domesticRate) * tau * pipScale;
  const nonlinearityGapPoints = forwardPoints - naiveLinearPoints;

  return {
    days,
    tau,
    fairForward,
    forwardPoints,
    naiveLinearPoints,
    nonlinearityGapPoints,
    guarded,
  };
}

let cachedCipGrid: { key: string; grid: SensitivityGrid2D } | null = null;

/**
 * Builds a deterministic 2D sensitivity grid of exact CIP forward points across
 * interest-rate differential (r_f - r_d) in [-0.10, +0.10] (x-axis, holding r_d fixed)
 * and maturity days in [15, 360] (y-axis).
 */
export function computeCipPointsHeatmap(
  params: CoveredInterestParityParams,
  gridSize = 25,
): SensitivityGrid2D {
  const size = Math.max(2, Math.round(sanitizeFinite(gridSize, 25)));
  const spotRate = clamp(
    sanitizeFinite(params.spotRate, DEFAULT_CIP_PARAMS.spotRate),
    MIN_SPOT,
    MAX_SPOT,
  );
  const domesticRate = clamp(
    sanitizeFinite(params.domesticRate, DEFAULT_CIP_PARAMS.domesticRate),
    MIN_RATE,
    MAX_RATE,
  );
  const pipScale = sanitizePipScale(params.pipScale);
  const cacheKey = `${spotRate}|${domesticRate}|${pipScale}|${size}`;
  if (cachedCipGrid && cachedCipGrid.key === cacheKey) {
    return cachedCipGrid.grid;
  }

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < size; i++) {
    xValues.push(HEATMAP_DIFF_MIN + ((HEATMAP_DIFF_MAX - HEATMAP_DIFF_MIN) * i) / (size - 1));
    yValues.push(HEATMAP_DAYS_MIN + ((HEATMAP_DAYS_MAX - HEATMAP_DAYS_MIN) * i) / (size - 1));
  }

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const days = yValues[yIdx]!;
    const tau = days / DAY_COUNT;
    const denom = Math.max(MIN_DENOMINATOR, 1 + domesticRate * tau);
    const row: Array<number | null> = [];

    for (let xIdx = 0; xIdx < size; xIdx++) {
      const diff = xValues[xIdx]!;
      const pts = spotRate * (diff / denom) * tau * pipScale;
      if (pts < minVal) minVal = pts;
      if (pts > maxVal) maxVal = pts;
      row.push(pts);
    }
    values.push(row);
  }

  const grid: SensitivityGrid2D = {
    xValues,
    yValues,
    values,
    minVal: Number.isFinite(minVal) ? minVal : -100,
    clampedMaxVal: Number.isFinite(maxVal) ? maxVal : 100,
  };
  cachedCipGrid = { key: cacheKey, grid };
  return grid;
}

/**
 * Pure deterministic Covered Interest Rate Parity (CIP), forward points term curve,
 * and misquoted-forward arbitrage engine aligned with 2027 CFA Level I Volume 2,
 * Learning Module 8: Exchange Rate Calculations.
 */
export function computeCoveredInterestParity(
  params: CoveredInterestParityParams,
): CoveredInterestParityOutput {
  const spotRate = clamp(
    sanitizeFinite(params.spotRate, DEFAULT_CIP_PARAMS.spotRate),
    MIN_SPOT,
    MAX_SPOT,
  );
  const domesticRate = clamp(
    sanitizeFinite(params.domesticRate, DEFAULT_CIP_PARAMS.domesticRate),
    MIN_RATE,
    MAX_RATE,
  );
  const foreignRate = clamp(
    sanitizeFinite(params.foreignRate, DEFAULT_CIP_PARAMS.foreignRate),
    MIN_RATE,
    MAX_RATE,
  );
  const maturityDays = Math.round(
    clamp(
      sanitizeFinite(params.maturityDays, DEFAULT_CIP_PARAMS.maturityDays),
      MIN_DAYS,
      MAX_DAYS,
    ),
  );
  const quotedForwardRaw = clamp(
    sanitizeFinite(params.quotedForward, DEFAULT_CIP_PARAMS.quotedForward),
    MIN_QUOTED_FORWARD,
    MAX_QUOTED_FORWARD,
  );
  const quotedForward = Math.max(MIN_FORWARD_GUARD, quotedForwardRaw);
  const pipScale = sanitizePipScale(params.pipScale);

  const active = evaluatePoint(spotRate, domesticRate, foreignRate, maturityDays, pipScale);
  const tau = active.tau;
  const forwardDiff = active.fairForward - spotRate;
  const forwardPremiumPct = spotRate > 0 ? active.fairForward / spotRate - 1 : 0;

  const domesticGross = Math.max(MIN_DENOMINATOR, 1 + domesticRate * tau);
  const hedgedForeignGross = (spotRate * (1 + foreignRate * tau)) / quotedForward;
  const domesticReturn = domesticGross - 1;
  const hedgedForeignReturn = hedgedForeignGross - 1;
  const arbSpreadBps = (domesticReturn - hedgedForeignReturn) * 10000;
  const quoteDiffPoints = (quotedForward - active.fairForward) * pipScale;

  let arbitrageDirection: ArbitrageDirection;
  let arbitrageLabel: string;
  let arbitrageSteps: string[];

  if (arbSpreadBps > ARB_THRESHOLD_BPS) {
    arbitrageDirection = 'borrow-foreign-invest-domestic';
    arbitrageLabel = 'F quote > Fair CIP · Covered inflow to domestic';
    arbitrageSteps = [
      'Borrow price currency (f)',
      'Sell f spot at S',
      'Invest base currency (d)',
      'Buy f forward at F quote',
    ];
  } else if (arbSpreadBps < -ARB_THRESHOLD_BPS) {
    arbitrageDirection = 'borrow-domestic-invest-foreign';
    arbitrageLabel = 'F quote < Fair CIP · Covered outflow to foreign';
    arbitrageSteps = [
      'Borrow base currency (d)',
      'Buy f spot at S',
      'Invest price currency (f)',
      'Sell f forward at F quote',
    ];
  } else {
    arbitrageDirection = 'no-arbitrage';
    arbitrageLabel = 'No-arbitrage parity holds';
    arbitrageSteps = ['Domestic return matches hedged foreign return within 0.5 bps'];
  }

  const termCurve: CipTermPoint[] = CIP_TERM_DAYS.map((days) => {
    const pt = evaluatePoint(spotRate, domesticRate, foreignRate, days, pipScale);
    return {
      days: pt.days,
      tau: pt.tau,
      fairForward: pt.fairForward,
      forwardPoints: pt.forwardPoints,
      naiveLinearPoints: pt.naiveLinearPoints,
      nonlinearityGapPoints: pt.nonlinearityGapPoints,
    };
  });

  const pointsHeatmap = computeCipPointsHeatmap(
    {
      spotRate,
      domesticRate,
      foreignRate,
      maturityDays,
      quotedForward,
      pipScale,
    },
    25,
  );

  return {
    spotRate,
    domesticRate,
    foreignRate,
    rateDifferential: foreignRate - domesticRate,
    maturityDays,
    tau,
    quotedForward,
    pipScale,
    fairForward: active.fairForward,
    forwardDiff,
    forwardPoints: active.forwardPoints,
    naiveLinearPoints: active.naiveLinearPoints,
    nonlinearityGapPoints: active.nonlinearityGapPoints,
    forwardPremiumPct,
    domesticGross,
    hedgedForeignGross,
    domesticReturn,
    hedgedForeignReturn,
    arbSpreadBps,
    quoteDiffPoints,
    arbitrageDirection,
    arbitrageLabel,
    arbitrageSteps,
    isDenominatorGuarded: active.guarded,
    termCurve,
    pointsHeatmap,
  };
}
