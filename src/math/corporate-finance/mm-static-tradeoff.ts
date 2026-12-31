export type MmViewRegime = 0 | 1 | 2 | 3;

export interface MmTradeoffParams {
  [key: string]: number;
  /** 0 = Static Trade-Off, 1 = MM No Taxes, 2 = MM With Taxes, 3 = Boulder Discrete Schedule */
  viewRegime: number;
  /** Pre-tax perpetual operating cash flow CF (strictly > 0) */
  preTaxCashFlow: number;
  /** Unlevered cost of capital r_0 (strictly >= r_d + 0.005) */
  unleveredCost: number;
  /** Pre-tax cost of debt r_d (strictly <= r_0 - 0.005) */
  debtCost: number;
  /** Corporate marginal tax rate t in [0, 0.50] */
  taxRate: number;
  /** Market value of debt issued D >= 0 (clamped strictly below equity-solvency ceiling) */
  debtIssued: number;
  /** Smooth distress cost scale k >= 0 (fraction of V_U when D = V_U) */
  distressScale: number;
  /** Smooth distress convexity exponent gamma > 1 */
  distressConvexity: number;
}

export const MM_MIN_RATE_SPREAD = 0.005;
export const MM_MIN_EQUITY_FRACTION = 0.02;

export const DEFAULT_MM_TRADEOFF_PARAMS: MmTradeoffParams = {
  viewRegime: 0,
  preTaxCashFlow: 5000,
  unleveredCost: 0.1,
  debtCost: 0.05,
  taxRate: 0.25,
  debtIssued: 15000,
  distressScale: 0.12,
  distressConvexity: 3.0,
};

export interface CostOfCapitalPoint {
  deRatio: number;
  reNoTax: number;
  waccNoTax: number;
  reWithTax: number;
  waccWithTax: number;
}

export interface FirmValueCurvePoint {
  debt: number;
  vu: number;
  vlMmTax: number;
  vlActual: number;
  taxShield: number;
  pvDistress: number;
  equityValue: number;
}

export interface BoulderScheduleRow {
  debt: number;
  taxShield: number;
  pvDistress: number;
  vlMmTax: number;
  vlActual: number;
  equityValue: number;
  deRatio: number;
  re: number;
  wacc: number;
  isOptimal: boolean;
}

export interface BoulderScheduleSummary {
  preTaxCashFlow: number;
  unleveredValue: number;
  taxRate: number;
  debtCost: number;
  unleveredWacc: number;
  optimalDebt: number;
  optimalFirmValue: number;
  rows: BoulderScheduleRow[];
  selectedRow: BoulderScheduleRow;
}

/**
 * Structurally compatible with SensitivityGrid2D in Heatmap2D and Surface3DCanvas.
 * xValues = Debt issued (D), yValues = Corporate tax rate (t), values[yIdx][xIdx] = V_L(D, t) or null where E <= 0.
 */
export interface MmValueSurfaceGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
  maxVal: number;
  insolventCellCount: number;
}

export interface MmStaticTradeoffOutput {
  viewRegime: MmViewRegime;
  preTaxCashFlow: number;
  unleveredCost: number;
  debtCost: number;
  taxRate: number;
  effectiveTax: number;
  debtIssued: number;
  distressScale: number;
  distressConvexity: number;
  ratesClamped: boolean;
  debtClamped: boolean;
  /** Exact zero-equity boundary D where V_L(D) = D */
  solventDebtZero: number;
  /** Safe upper bound for debt keeping E = V_L - D > 0 */
  maxSolventDebt: number;
  /** Unlevered firm value without taxes CF / r_0 */
  vuNoTax: number;
  /** Unlevered firm value under effectiveTax: CF * (1 - effectiveTax) / r_0 */
  vuWithTax: number;
  /** PV of interest tax shield: effectiveTax * D */
  taxShield: number;
  /** PV of costs of financial distress */
  pvDistress: number;
  /** Pure MM with-tax levered firm value: V_U + tD */
  vlMmTax: number;
  /** Actual levered firm value: V_U + tD - PV(Distress) */
  vlActual: number;
  /** Market value of levered equity E = V_L - D (strictly > 0) */
  equityValue: number;
  /** Debt-to-equity ratio D / E */
  deRatio: number;
  /** Debt weight D / V_L */
  debtWeight: number;
  /** Equity weight E / V_L */
  equityWeight: number;
  /** Levered cost of equity under MM Proposition II */
  re: number;
  /** Weighted-average cost of capital */
  wacc: number;
  /** No-tax benchmark levered cost of equity at same D/E */
  reNoTaxAtCurrentDe: number;
  /** No-tax benchmark levered cost of equity at same D on no-tax firm */
  reNoTaxSameDebt: number;
  /** No-tax benchmark WACC (always equals r_0) */
  waccNoTax: number;
  /** Perpetual firm value implied by CF * (1 - effectiveTax) / WACC */
  perpetualValueFromWacc: number;
  /** Pre-tax interest cash flow to debtholders r_d * D */
  debtCashFlow: number;
  /** After-tax residual cash flow to shareholders (CF - r_d * D) * (1 - effectiveTax) */
  equityCashFlow: number;
  /** Optimal debt D* maximizing V_L on the solvent domain */
  optimalDebt: number;
  /** Maximum firm value V_L(D*) */
  optimalFirmValue: number;
  /** True when Static Trade-Off produces a strict interior optimum 0 < D* < maxSolventDebt */
  hasInteriorOptimum: boolean;
  /** Net value change V_L - V_U */
  netValueGain: number;
  /** Cost of capital curve over D/E for top 2D panel */
  costOfCapitalCurve: CostOfCapitalPoint[];
  /** Firm value arch curve over D for bottom 2D panel */
  firmValueCurve: FirmValueCurvePoint[];
  /** Exact CFA Level I Vol 3 LM 6 Practice Problems 1-4 Boulder, Inc. discrete schedule */
  boulderSchedule: BoulderScheduleSummary;
  /** Synchronous fallback 2D/3D sensitivity grid of V_L(D, t) */
  valueSurfaceGrid: MmValueSurfaceGrid;
}

const EPS = 1e-12;

const BOULDER_PRE_TAX_CF = 6;
const BOULDER_VU = 45;
const BOULDER_TAX_RATE = 0.3;
const BOULDER_DEBT_COST = 0.055;
const BOULDER_UNLEVERED_WACC = (BOULDER_PRE_TAX_CF * (1 - BOULDER_TAX_RATE)) / BOULDER_VU;
const BOULDER_RAW_SCHEDULE: ReadonlyArray<{ debt: number; pvDistress: number }> = [
  { debt: 5, pvDistress: 0.1 },
  { debt: 10, pvDistress: 0.2 },
  { debt: 15, pvDistress: 0.5 },
  { debt: 20, pvDistress: 1.5 },
  { debt: 25, pvDistress: 6.0 },
  { debt: 30, pvDistress: 12.0 },
];

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeViewRegime(raw: number): MmViewRegime {
  const rounded = Math.round(finiteOr(raw, DEFAULT_MM_TRADEOFF_PARAMS.viewRegime));
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

/**
 * Pure MM Proposition II cost of equity directly from D/E:
 * r_e = r_0 + (r_0 - r_d) * (1 - t) * (D / E).
 */
export function computeMmCostOfEquityFromDE(
  unleveredCost: number,
  debtCost: number,
  deRatio: number,
  taxRate = 0,
): number {
  const r0 = Math.max(0.005, finiteOr(unleveredCost, DEFAULT_MM_TRADEOFF_PARAMS.unleveredCost));
  const rd = clamp(finiteOr(debtCost, DEFAULT_MM_TRADEOFF_PARAMS.debtCost), 0, r0 - MM_MIN_RATE_SPREAD);
  const de = Math.max(0, finiteOr(deRatio, 0));
  const t = clamp(finiteOr(taxRate, 0), 0, 0.99);
  return r0 + (r0 - rd) * (1 - t) * de;
}

/**
 * Computes PV(Costs of financial distress) = k * V_U * (D / V_U)^gamma.
 */
function evaluatePvDistress(
  debt: number,
  vuWithTax: number,
  distressScale: number,
  distressConvexity: number,
  applyDistress: boolean,
): number {
  if (!applyDistress || distressScale <= 0 || debt <= 0 || vuWithTax <= EPS) {
    return 0;
  }
  return distressScale * vuWithTax * Math.pow(debt / vuWithTax, distressConvexity);
}

/**
 * Finds the unique root D_zero > 0 where equity hits zero:
 * E(D) = V_U + t*D - PV_distress(D) - D = V_U - (1 - t)*D - PV_distress(D) = 0.
 * Since E'(D) = -(1 - t) - k*gamma*(D/V_U)^(gamma - 1) < 0 strictly for all D >= 0,
 * bisection on [0, V_U / (1 - t)] converges uniquely and monotonically.
 */
function findZeroEquityDebt(
  vuWithTax: number,
  effectiveTax: number,
  distressScale: number,
  distressConvexity: number,
  applyDistress: boolean,
): number {
  const safeOneMinusT = Math.max(0.05, 1 - effectiveTax);
  const upperNoDistress = vuWithTax / safeOneMinusT;

  if (!applyDistress || distressScale <= 0) {
    return upperNoDistress;
  }

  let lo = 0;
  let hi = upperNoDistress;
  for (let i = 0; i < 56; i++) {
    const mid = 0.5 * (lo + hi);
    const pvDistress = evaluatePvDistress(
      mid,
      vuWithTax,
      distressScale,
      distressConvexity,
      true,
    );
    const equityAtMid = vuWithTax - safeOneMinusT * mid - pvDistress;
    if (equityAtMid > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

interface SanitizedCore {
  viewRegime: MmViewRegime;
  preTaxCashFlow: number;
  unleveredCost: number;
  debtCost: number;
  taxRate: number;
  effectiveTax: number;
  distressScale: number;
  distressConvexity: number;
  ratesClamped: boolean;
  vuNoTax: number;
  vuWithTax: number;
  solventDebtZero: number;
  maxSolventDebt: number;
}

function sanitizeCoreParams(params: MmTradeoffParams): SanitizedCore {
  const viewRegime = sanitizeViewRegime(params.viewRegime);
  const preTaxCashFlow = Math.max(
    0.01,
    finiteOr(params.preTaxCashFlow, DEFAULT_MM_TRADEOFF_PARAMS.preTaxCashFlow),
  );

  const rawR0 = clamp(
    finiteOr(params.unleveredCost, DEFAULT_MM_TRADEOFF_PARAMS.unleveredCost),
    0.01,
    0.5,
  );
  const rawRd = clamp(
    finiteOr(params.debtCost, DEFAULT_MM_TRADEOFF_PARAMS.debtCost),
    0.001,
    0.45,
  );

  let unleveredCost = rawR0;
  let debtCost = rawRd;
  let ratesClamped = false;

  if (unleveredCost < debtCost + MM_MIN_RATE_SPREAD) {
    ratesClamped = true;
    debtCost = Math.max(0.001, unleveredCost - MM_MIN_RATE_SPREAD);
    if (unleveredCost < debtCost + MM_MIN_RATE_SPREAD) {
      unleveredCost = debtCost + MM_MIN_RATE_SPREAD;
    }
  }

  const taxRate = clamp(
    finiteOr(params.taxRate, DEFAULT_MM_TRADEOFF_PARAMS.taxRate),
    0,
    0.5,
  );
  const effectiveTax = viewRegime === 1 ? 0 : taxRate;

  const distressScale = clamp(
    finiteOr(params.distressScale, DEFAULT_MM_TRADEOFF_PARAMS.distressScale),
    0,
    1.0,
  );
  const distressConvexity = clamp(
    finiteOr(params.distressConvexity, DEFAULT_MM_TRADEOFF_PARAMS.distressConvexity),
    1.05,
    6.0,
  );

  const vuNoTax = preTaxCashFlow / unleveredCost;
  const vuWithTax = (preTaxCashFlow * (1 - effectiveTax)) / unleveredCost;
  const applyDistress = viewRegime === 0;
  const solventDebtZero = findZeroEquityDebt(
    vuWithTax,
    effectiveTax,
    distressScale,
    distressConvexity,
    applyDistress,
  );
  const maxSolventDebt = Math.max(0, solventDebtZero * (1 - MM_MIN_EQUITY_FRACTION));

  return {
    viewRegime,
    preTaxCashFlow,
    unleveredCost,
    debtCost,
    taxRate,
    effectiveTax,
    distressScale,
    distressConvexity,
    ratesClamped,
    vuNoTax,
    vuWithTax,
    solventDebtZero,
    maxSolventDebt,
  };
}

/**
 * Helper for UI dynamicBounds on debtIssued: returns the maximum safe debt level
 * keeping equity E = V_L - D strictly positive.
 */
export function computeSolventDebtCeiling(params: MmTradeoffParams): number {
  const core = sanitizeCoreParams(params);
  if (core.viewRegime === 3) {
    return 30000;
  }
  return Math.max(0, Math.floor(core.maxSolventDebt));
}

/**
 * Evaluates the exact CFA Level I Volume 3 LM 6 Practice Problems 1-4 Boulder, Inc. schedule.
 */
export function computeBoulderDiscreteSchedule(selectedDebtInput: number): BoulderScheduleSummary {
  const normalizedTarget =
    selectedDebtInput > 40 ? selectedDebtInput / 1000 : selectedDebtInput;

  const rows: BoulderScheduleRow[] = BOULDER_RAW_SCHEDULE.map(({ debt, pvDistress }) => {
    const taxShield = BOULDER_TAX_RATE * debt;
    const vlMmTax = BOULDER_VU + taxShield;
    const vlActual = vlMmTax - pvDistress;
    const equityValue = Math.max(EPS, vlActual - debt);
    const deRatio = debt / equityValue;
    const re =
      BOULDER_UNLEVERED_WACC +
      (BOULDER_UNLEVERED_WACC - BOULDER_DEBT_COST) * (1 - BOULDER_TAX_RATE) * deRatio;
    const wacc =
      (debt / vlActual) * BOULDER_DEBT_COST * (1 - BOULDER_TAX_RATE) +
      (equityValue / vlActual) * re;

    return {
      debt,
      taxShield,
      pvDistress,
      vlMmTax,
      vlActual,
      equityValue,
      deRatio,
      re,
      wacc,
      isOptimal: false,
    };
  });

  let bestIdx = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i]!.vlActual > rows[bestIdx]!.vlActual) {
      bestIdx = i;
    }
  }
  rows[bestIdx]!.isOptimal = true;
  const optimalRow = rows[bestIdx]!;

  let selectedIdx = bestIdx;
  if (Number.isFinite(normalizedTarget) && normalizedTarget > 0) {
    let minDiff = Number.POSITIVE_INFINITY;
    for (let i = 0; i < rows.length; i++) {
      const diff = Math.abs(rows[i]!.debt - normalizedTarget);
      if (diff < minDiff) {
        minDiff = diff;
        selectedIdx = i;
      }
    }
  }

  return {
    preTaxCashFlow: BOULDER_PRE_TAX_CF,
    unleveredValue: BOULDER_VU,
    taxRate: BOULDER_TAX_RATE,
    debtCost: BOULDER_DEBT_COST,
    unleveredWacc: BOULDER_UNLEVERED_WACC,
    optimalDebt: optimalRow.debt,
    optimalFirmValue: optimalRow.vlActual,
    rows,
    selectedRow: rows[selectedIdx]!,
  };
}

let cachedMmSurfaceGrid: { key: string; grid: MmValueSurfaceGrid } | null = null;

/**
 * Computes a 2D sensitivity grid of levered firm value V_L(D, t) over:
 * - xValues: Debt issued D in [0, V_U(no-tax)]
 * - yValues: Corporate tax rate t in [0, 0.50]
 * Cells where equity E = V_L - D <= 0 are marked null (hatched insolvent region).
 */
export function computeMmValueSurfaceGrid(
  params: MmTradeoffParams,
  gridSize = 28,
): MmValueSurfaceGrid {
  const core = sanitizeCoreParams(params);
  const size = Math.max(5, Math.min(60, Math.round(finiteOr(gridSize, 28))));

  const maxDebtX = core.vuNoTax;
  const maxTaxY = 0.5;
  const applyDistress = core.viewRegime === 0 || core.viewRegime === 3;
  const cacheKey = `${core.preTaxCashFlow}|${core.unleveredCost}|${core.distressScale}|${core.distressConvexity}|${applyDistress ? 1 : 0}|${size}`;
  if (cachedMmSurfaceGrid && cachedMmSurfaceGrid.key === cacheKey) {
    return cachedMmSurfaceGrid.grid;
  }

  const xValues: number[] = Array.from(
    { length: size },
    (_, i) => (maxDebtX * i) / (size - 1),
  );
  const yValues: number[] = Array.from(
    { length: size },
    (_, i) => (maxTaxY * i) / (size - 1),
  );

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  let insolventCellCount = 0;

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const t = yValues[yIdx] ?? 0;
    const vu = (core.preTaxCashFlow * (1 - t)) / core.unleveredCost;
    const row: Array<number | null> = [];

    for (let xIdx = 0; xIdx < size; xIdx++) {
      const d = xValues[xIdx] ?? 0;
      const taxShield = t * d;
      const pvDistress = evaluatePvDistress(
        d,
        vu,
        core.distressScale,
        core.distressConvexity,
        applyDistress,
      );
      const vl = vu + taxShield - pvDistress;
      const equity = vl - d;

      if (!Number.isFinite(vl) || equity <= EPS) {
        row.push(null);
        insolventCellCount += 1;
      } else {
        row.push(vl);
        if (vl < minVal) minVal = vl;
        if (vl > maxVal) maxVal = vl;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  }
  const clampedMaxVal = maxVal > minVal + EPS ? maxVal : minVal + 1;

  const grid: MmValueSurfaceGrid = {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
    maxVal,
    insolventCellCount,
  };
  cachedMmSurfaceGrid = { key: cacheKey, grid };
  return grid;
}

export function computeMmStaticTradeoff(
  params: MmTradeoffParams,
): MmStaticTradeoffOutput {
  const core = sanitizeCoreParams(params);
  const rawDebt = Math.max(
    0,
    finiteOr(params.debtIssued, DEFAULT_MM_TRADEOFF_PARAMS.debtIssued),
  );

  const boulderSchedule = computeBoulderDiscreteSchedule(rawDebt);
  const valueSurfaceGrid = computeMmValueSurfaceGrid(params, 28);

  const applyDistress = core.viewRegime === 0;
  const debtClamped = core.viewRegime !== 3 && rawDebt > core.maxSolventDebt;
  const continuousDebt =
    core.viewRegime === 3 ? rawDebt : Math.min(rawDebt, core.maxSolventDebt);

  // Continuous-model evaluation
  const contTaxShield = core.effectiveTax * continuousDebt;
  const contPvDistress = evaluatePvDistress(
    continuousDebt,
    core.vuWithTax,
    core.distressScale,
    core.distressConvexity,
    applyDistress,
  );
  const contVlMmTax = core.vuWithTax + contTaxShield;
  const contVlActual = contVlMmTax - contPvDistress;
  const contEquity = Math.max(EPS, contVlActual - continuousDebt);
  const contDeRatio = continuousDebt / contEquity;
  const contDebtWeight = contVlActual > EPS ? continuousDebt / contVlActual : 0;
  const contEquityWeight = contVlActual > EPS ? contEquity / contVlActual : 1;

  const contRe =
    core.unleveredCost +
    (core.unleveredCost - core.debtCost) * (1 - core.effectiveTax) * contDeRatio;
  const contWacc =
    contDebtWeight * core.debtCost * (1 - core.effectiveTax) +
    contEquityWeight * contRe;

  // Closed-form optimal debt D*
  let contOptimalDebt = 0;
  let contHasInteriorOptimum = false;
  if (
    core.viewRegime === 0 &&
    core.distressScale > 0 &&
    core.effectiveTax > 0 &&
    core.distressConvexity > 1
  ) {
    const rawOptimal =
      core.vuWithTax *
      Math.pow(
        core.effectiveTax / (core.distressScale * core.distressConvexity),
        1 / (core.distressConvexity - 1),
      );
    if (Number.isFinite(rawOptimal)) {
      if (rawOptimal > EPS && rawOptimal < core.maxSolventDebt - EPS) {
        contOptimalDebt = rawOptimal;
        contHasInteriorOptimum = true;
      } else {
        contOptimalDebt = clamp(rawOptimal, 0, core.maxSolventDebt);
      }
    }
  } else if (core.viewRegime === 2 && core.effectiveTax > 0) {
    contOptimalDebt = core.maxSolventDebt;
  } else if (
    core.viewRegime === 0 &&
    core.distressScale === 0 &&
    core.effectiveTax > 0
  ) {
    contOptimalDebt = core.maxSolventDebt;
  } else {
    contOptimalDebt = 0;
  }

  const contOptimalFirmValue =
    core.vuWithTax +
    core.effectiveTax * contOptimalDebt -
    evaluatePvDistress(
      contOptimalDebt,
      core.vuWithTax,
      core.distressScale,
      core.distressConvexity,
      applyDistress,
    );

  // Active summary (switches cleanly to Boulder discrete row in mode 3)
  const isBoulder = core.viewRegime === 3;
  const activeRow = boulderSchedule.selectedRow;

  const activePreTaxCf = isBoulder ? boulderSchedule.preTaxCashFlow : core.preTaxCashFlow;
  const activeR0 = isBoulder ? boulderSchedule.unleveredWacc : core.unleveredCost;
  const activeRd = isBoulder ? boulderSchedule.debtCost : core.debtCost;
  const activeEffectiveTax = isBoulder ? boulderSchedule.taxRate : core.effectiveTax;
  const activeDebt = isBoulder ? activeRow.debt : continuousDebt;
  const activeVuNoTax = isBoulder
    ? boulderSchedule.preTaxCashFlow / boulderSchedule.unleveredWacc
    : core.vuNoTax;
  const activeVuWithTax = isBoulder ? boulderSchedule.unleveredValue : core.vuWithTax;
  const activeTaxShield = isBoulder ? activeRow.taxShield : contTaxShield;
  const activePvDistress = isBoulder ? activeRow.pvDistress : contPvDistress;
  const activeVlMmTax = isBoulder ? activeRow.vlMmTax : contVlMmTax;
  const activeVlActual = isBoulder ? activeRow.vlActual : contVlActual;
  const activeEquity = isBoulder ? activeRow.equityValue : contEquity;
  const activeDeRatio = isBoulder ? activeRow.deRatio : contDeRatio;
  const activeDebtWeight = activeVlActual > EPS ? activeDebt / activeVlActual : 0;
  const activeEquityWeight = activeVlActual > EPS ? activeEquity / activeVlActual : 1;
  const activeRe = isBoulder ? activeRow.re : contRe;
  const activeWacc = isBoulder ? activeRow.wacc : contWacc;
  const activeOptimalDebt = isBoulder ? boulderSchedule.optimalDebt : contOptimalDebt;
  const activeOptimalFirmValue = isBoulder
    ? boulderSchedule.optimalFirmValue
    : contOptimalFirmValue;
  const hasInteriorOptimum = isBoulder ? true : contHasInteriorOptimum;

  const reNoTaxAtCurrentDe =
    activeR0 + (activeR0 - activeRd) * activeDeRatio;
  const noTaxEquitySameDebt = Math.max(EPS, activeVuNoTax - activeDebt);
  const reNoTaxSameDebt =
    activeR0 + (activeR0 - activeRd) * (activeDebt / noTaxEquitySameDebt);
  const waccNoTax = activeR0;

  const perpetualValueFromWacc =
    activeWacc > EPS ? (activePreTaxCf * (1 - activeEffectiveTax)) / activeWacc : activeVlActual;
  const debtCashFlow = activeRd * activeDebt;
  const equityCashFlow = (activePreTaxCf - debtCashFlow) * (1 - activeEffectiveTax);
  const netValueGain = activeVlActual - activeVuWithTax;

  // Cost of capital curve over D/E (comparing No-Tax vs With-Tax)
  const curveTaxForComparison = core.taxRate;
  const maxDePlot = Math.min(8, Math.max(3, Math.ceil(activeDeRatio * 1.45 * 2) / 2));
  const deSteps = 60;
  const costOfCapitalCurve: CostOfCapitalPoint[] = Array.from(
    { length: deSteps + 1 },
    (_, i) => {
      const de = (maxDePlot * i) / deSteps;
      const wd = de / (1 + de);
      const we = 1 / (1 + de);
      const reNoTax = core.unleveredCost + (core.unleveredCost - core.debtCost) * de;
      const reWithTax =
        core.unleveredCost +
        (core.unleveredCost - core.debtCost) * (1 - curveTaxForComparison) * de;
      const waccWithTax =
        wd * core.debtCost * (1 - curveTaxForComparison) + we * reWithTax;
      return {
        deRatio: de,
        reNoTax,
        waccNoTax: core.unleveredCost,
        reWithTax,
        waccWithTax,
      };
    },
  );

  // Firm value curve over D in [0, solventDebtZero]
  const valueSteps = 80;
  const maxPlotDebt = Math.max(1, core.solventDebtZero);
  const firmValueCurve: FirmValueCurvePoint[] = Array.from(
    { length: valueSteps + 1 },
    (_, i) => {
      const debt = (maxPlotDebt * i) / valueSteps;
      const taxShield = core.effectiveTax * debt;
      const pvDistress = evaluatePvDistress(
        debt,
        core.vuWithTax,
        core.distressScale,
        core.distressConvexity,
        applyDistress,
      );
      const vlMmTax = core.vuWithTax + taxShield;
      const vlActual = vlMmTax - pvDistress;
      const equityValue = Math.max(0, vlActual - debt);
      return {
        debt,
        vu: core.vuWithTax,
        vlMmTax,
        vlActual,
        taxShield,
        pvDistress,
        equityValue,
      };
    },
  );

  return {
    viewRegime: core.viewRegime,
    preTaxCashFlow: activePreTaxCf,
    unleveredCost: activeR0,
    debtCost: activeRd,
    taxRate: core.taxRate,
    effectiveTax: activeEffectiveTax,
    debtIssued: activeDebt,
    distressScale: core.distressScale,
    distressConvexity: core.distressConvexity,
    ratesClamped: core.ratesClamped,
    debtClamped,
    solventDebtZero: core.solventDebtZero,
    maxSolventDebt: core.maxSolventDebt,
    vuNoTax: activeVuNoTax,
    vuWithTax: activeVuWithTax,
    taxShield: activeTaxShield,
    pvDistress: activePvDistress,
    vlMmTax: activeVlMmTax,
    vlActual: activeVlActual,
    equityValue: activeEquity,
    deRatio: activeDeRatio,
    debtWeight: activeDebtWeight,
    equityWeight: activeEquityWeight,
    re: activeRe,
    wacc: activeWacc,
    reNoTaxAtCurrentDe,
    reNoTaxSameDebt,
    waccNoTax,
    perpetualValueFromWacc,
    debtCashFlow,
    equityCashFlow,
    optimalDebt: activeOptimalDebt,
    optimalFirmValue: activeOptimalFirmValue,
    hasInteriorOptimum,
    netValueGain,
    costOfCapitalCurve,
    firmValueCurve,
    boulderSchedule,
    valueSurfaceGrid,
  };
}
