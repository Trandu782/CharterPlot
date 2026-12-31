export interface FiscalMultiplierParams {
  mpc: number;
  taxRate: number;
  spendingImpulse: number;
  rounds: number;
  policyMode: number; // 0 = debt-financed ΔG, 1 = balanced budget ΔG = ΔT
  [key: string]: number;
}

export const DEFAULT_FISCAL_MULTIPLIER_PARAMS: FiscalMultiplierParams = {
  mpc: 0.9,
  taxRate: 0.2,
  spendingImpulse: 1,
  rounds: 12,
  policyMode: 0,
};

export interface FiscalRoundPoint {
  round: number; // 0-indexed (0 = initial impulse, 1..N-1 = induced rounds)
  roundDeltaY: number;
  cumulativeDeltaY: number;
  benchmarkRoundDeltaY: number;
  benchmarkCumulativeDeltaY: number;
  noTaxCumulativeDeltaY: number;
  taxAdjustedCumulativeDeltaY: number;
}

export interface BalancedBudgetImpact {
  spendingChange: number;
  taxChange: number;
  consumptionDrop: number;
  initialNetImpulse: number;
  endogenousBalancedBudgetMultiplier: number;
  fullOutputChange: number;
}

export interface FiscalMultiplierGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface FiscalMultiplierOutput {
  mpc: number;
  mps: number;
  taxRate: number;
  spendingImpulse: number;
  rounds: number;
  policyMode: 0 | 1;
  commonRatio: number;
  simpleMultiplier: number;
  fiscalMultiplier: number;
  effectiveMultiplier: number;
  perRoundLeakage: number;
  savingLeakagePerRound: number;
  taxLeakagePerRound: number;
  multiplierReductionShare: number;
  asymptoteDeltaY: number;
  benchmarkAsymptoteDeltaY: number;
  noTaxAsymptoteDeltaY: number;
  taxAdjustedAsymptoteDeltaY: number;
  displayedCumulativeDeltaY: number;
  displayedBenchmarkCumulativeDeltaY: number;
  convergenceFraction: number;
  balancedBudget: BalancedBudgetImpact;
  taxAdjustedBalancedBudgetOutput: number;
  series: FiscalRoundPoint[];
  multiplierGrid: FiscalMultiplierGrid2D;
}

const MIN_MPC = 0.1;
const MAX_MPC = 0.95;
const MIN_TAX_RATE = 0.0;
const MAX_TAX_RATE = 0.6;
const MIN_IMPULSE = -50;
const MAX_IMPULSE = 50;
const MIN_ROUNDS = 4;
const MAX_ROUNDS = 20;
const MIN_DENOMINATOR = 0.02;
const HEATMAP_CLAMP_MAX = 12;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Pure helper for the balanced-budget initial impulse vs. full endogenous multiplier
 * (ΔG = ΔT). Accepts unconstrained realistic dollar magnitudes (e.g. $200B worked example).
 */
export function computeBalancedBudgetImpact(
  spendingChange: number,
  mpc: number,
): BalancedBudgetImpact {
  const g = sanitizeFinite(spendingChange, 0);
  const c = clamp(sanitizeFinite(mpc, DEFAULT_FISCAL_MULTIPLIER_PARAMS.mpc), 0.01, 0.99);
  const consumptionDrop = c * g;
  const initialNetImpulse = g - consumptionDrop; // equals (1 - c) * g
  const endogenousBalancedBudgetMultiplier = 1.0;

  return {
    spendingChange: g,
    taxChange: g,
    consumptionDrop,
    initialNetImpulse,
    endogenousBalancedBudgetMultiplier,
    fullOutputChange: endogenousBalancedBudgetMultiplier * g,
  };
}

let cachedFiscalGrid: { size: number; grid: FiscalMultiplierGrid2D } | null = null;

/**
 * Builds a deterministic 2D sensitivity grid of k_G(c, t) = 1 / [1 - c(1 - t)]
 * across c in [0.10, 0.95] (x-axis) and t in [0.00, 0.60] (y-axis).
 */
export function computeFiscalMultiplierHeatmap(
  gridSize = 25,
): FiscalMultiplierGrid2D {
  const size = Math.max(2, Math.round(sanitizeFinite(gridSize, 25)));
  if (cachedFiscalGrid && cachedFiscalGrid.size === size) {
    return cachedFiscalGrid.grid;
  }
  const xValues: number[] = [];
  const yValues: number[] = [];

  for (let i = 0; i < size; i++) {
    xValues.push(MIN_MPC + ((MAX_MPC - MIN_MPC) * i) / (size - 1));
    yValues.push(MIN_TAX_RATE + ((MAX_TAX_RATE - MIN_TAX_RATE) * i) / (size - 1));
  }

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const t = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < size; xIdx++) {
      const c = xValues[xIdx]!;
      const denom = Math.max(MIN_DENOMINATOR, 1 - c * (1 - t));
      const k = 1 / denom;
      if (k < minVal) minVal = k;
      if (k > maxVal) maxVal = k;
      row.push(k);
    }
    values.push(row);
  }

  const grid: FiscalMultiplierGrid2D = {
    xValues,
    yValues,
    values,
    minVal: Number.isFinite(minVal) ? minVal : 1,
    clampedMaxVal: Number.isFinite(maxVal)
      ? Math.min(HEATMAP_CLAMP_MAX, maxVal)
      : HEATMAP_CLAMP_MAX,
  };
  cachedFiscalGrid = { size, grid };
  return grid;
}

/**
 * Pure deterministic fiscal multiplier & geometric spending-round engine
 * aligned with 2027 CFA Level I Volume 2, Learning Module 3: Fiscal Policy.
 */
export function computeFiscalMultiplier(
  params: FiscalMultiplierParams,
): FiscalMultiplierOutput {
  const mpc = clamp(
    sanitizeFinite(params.mpc, DEFAULT_FISCAL_MULTIPLIER_PARAMS.mpc),
    MIN_MPC,
    MAX_MPC,
  );
  const taxRate = clamp(
    sanitizeFinite(params.taxRate, DEFAULT_FISCAL_MULTIPLIER_PARAMS.taxRate),
    MIN_TAX_RATE,
    MAX_TAX_RATE,
  );
  const spendingImpulse = clamp(
    sanitizeFinite(
      params.spendingImpulse,
      DEFAULT_FISCAL_MULTIPLIER_PARAMS.spendingImpulse,
    ),
    MIN_IMPULSE,
    MAX_IMPULSE,
  );
  const rounds = Math.round(
    clamp(
      sanitizeFinite(params.rounds, DEFAULT_FISCAL_MULTIPLIER_PARAMS.rounds),
      MIN_ROUNDS,
      MAX_ROUNDS,
    ),
  );
  const policyMode: 0 | 1 =
    Math.round(
      sanitizeFinite(params.policyMode, DEFAULT_FISCAL_MULTIPLIER_PARAMS.policyMode),
    ) === 1
      ? 1
      : 0;

  const mps = 1 - mpc;
  const commonRatio = mpc * (1 - taxRate);
  const simpleDenom = Math.max(MIN_DENOMINATOR, 1 - mpc);
  const fiscalDenom = Math.max(MIN_DENOMINATOR, 1 - commonRatio);

  const simpleMultiplier = 1 / simpleDenom;
  const fiscalMultiplier = 1 / fiscalDenom;

  const perRoundLeakage = 1 - commonRatio;
  const taxLeakagePerRound = taxRate;
  const savingLeakagePerRound = mps * (1 - taxRate);
  const multiplierReductionShare =
    simpleMultiplier > 0 ? Math.max(0, 1 - fiscalMultiplier / simpleMultiplier) : 0;

  const balancedBudget = computeBalancedBudgetImpact(spendingImpulse, mpc);
  const taxAdjustedBalancedBudgetOutput =
    fiscalMultiplier * balancedBudget.initialNetImpulse;

  const noTaxAsymptoteDeltaY = simpleMultiplier * spendingImpulse;
  const taxAdjustedAsymptoteDeltaY = fiscalMultiplier * spendingImpulse;

  const effectiveMultiplier = policyMode === 1 ? 1.0 : fiscalMultiplier;
  const asymptoteDeltaY =
    policyMode === 1 ? balancedBudget.fullOutputChange : taxAdjustedAsymptoteDeltaY;
  const benchmarkAsymptoteDeltaY =
    policyMode === 1 ? taxAdjustedAsymptoteDeltaY : noTaxAsymptoteDeltaY;

  const series: FiscalRoundPoint[] = [];
  let cumActive = 0;
  let cumBenchmark = 0;
  let cumNoTax = 0;
  let cumTaxAdjusted = 0;

  for (let n = 0; n < rounds; n++) {
    const noTaxRound = Math.pow(mpc, n) * spendingImpulse;
    const taxAdjRound = Math.pow(commonRatio, n) * spendingImpulse;
    cumNoTax += noTaxRound;
    cumTaxAdjusted += taxAdjRound;

    if (policyMode === 0) {
      cumActive = cumTaxAdjusted;
      cumBenchmark = cumNoTax;
      series.push({
        round: n,
        roundDeltaY: taxAdjRound,
        cumulativeDeltaY: cumActive,
        benchmarkRoundDeltaY: noTaxRound,
        benchmarkCumulativeDeltaY: cumBenchmark,
        noTaxCumulativeDeltaY: cumNoTax,
        taxAdjustedCumulativeDeltaY: cumTaxAdjusted,
      });
    } else {
      // Endogenous lump-sum balanced budget: starts at ΔAD_0 = (1 - c)ΔG and sums to 1.0 * ΔG.
      const bbRound = Math.pow(mpc, n) * balancedBudget.initialNetImpulse;
      cumActive += bbRound;
      cumBenchmark = cumTaxAdjusted;
      series.push({
        round: n,
        roundDeltaY: bbRound,
        cumulativeDeltaY: cumActive,
        benchmarkRoundDeltaY: taxAdjRound,
        benchmarkCumulativeDeltaY: cumBenchmark,
        noTaxCumulativeDeltaY: cumNoTax,
        taxAdjustedCumulativeDeltaY: cumTaxAdjusted,
      });
    }
  }

  const last = series[series.length - 1];
  const displayedCumulativeDeltaY = last ? last.cumulativeDeltaY : 0;
  const displayedBenchmarkCumulativeDeltaY = last
    ? last.benchmarkCumulativeDeltaY
    : 0;
  const convergenceFraction =
    Math.abs(asymptoteDeltaY) > 1e-12
      ? clamp(displayedCumulativeDeltaY / asymptoteDeltaY, 0, 1)
      : 1;

  return {
    mpc,
    mps,
    taxRate,
    spendingImpulse,
    rounds,
    policyMode,
    commonRatio,
    simpleMultiplier,
    fiscalMultiplier,
    effectiveMultiplier,
    perRoundLeakage,
    savingLeakagePerRound,
    taxLeakagePerRound,
    multiplierReductionShare,
    asymptoteDeltaY,
    benchmarkAsymptoteDeltaY,
    noTaxAsymptoteDeltaY,
    taxAdjustedAsymptoteDeltaY,
    displayedCumulativeDeltaY,
    displayedBenchmarkCumulativeDeltaY,
    convergenceFraction,
    balancedBudget,
    taxAdjustedBalancedBudgetOutput,
    series,
    multiplierGrid: computeFiscalMultiplierHeatmap(25),
  };
}
