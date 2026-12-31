export const STARTUP_VC_MIN_SPREAD = 0.0025; // 25 bps floor between WACC and FCFF SGR

export type StartupVcMode = 0 | 1 | 2;

export interface StartupVcParams {
  [key: string]: number;
  /** 0 = VC & Distress (LM 8), 1 = Folium Scenarios (LM 8), 2 = Implied g_l (LM 11) */
  studioMode: number;
  /** Mode 0: Expected exit revenue (M) */
  exitRevenue: number;
  /** Mode 0: Exit Price/Sales multiple (x) */
  exitPsMultiple: number;
  /** Mode 0: Target ROI multiple (x) */
  targetRoi: number;
  /** Mode 0: Investment horizon (years) */
  horizonYears: number;
  /** Mode 0: New equity investment check (M) */
  newEquity: number;
  /** Mode 0: Probability of financial distress (0..0.80) */
  pDistress: number;
  /** Mode 0: Expected future liquidation value at horizon (M) */
  liquidationValue: number;
  /** Mode 1: Folium AG WACC (decimal, default 0.0733) */
  foliumWacc: number;
  /** Mode 1: Folium AG FCFF / profitability scale multiplier (default 1.0) */
  foliumFcffScale: number;
  /** Mode 2: Merlion Microtech market cap P_t (M, default 30000) */
  merlionMarketCap: number;
  /** Mode 2: Merlion Microtech cost of equity r_e (decimal, default 0.12) */
  merlionCostOfEquity: number;
  /** Mode 2: Explicit forecast horizon n (integer 1..5; Analyst A = 3, Analyst B = 5) */
  merlionHorizon: number;
}

export interface VcRoiIrrPoint {
  roi: number;
  irr: number;
}

export interface VcValuationResult {
  exitRevenue: number;
  exitPsMultiple: number;
  targetRoi: number;
  horizonYears: number;
  newEquity: number;
  effectiveNewEquity: number;
  pDistress: number;
  liquidationValue: number;
  exitValue: number;
  postMoney: number;
  rawPreMoney: number;
  preMoney: number;
  ownershipPct: number;
  founderOwnershipPct: number;
  ownershipClamped: boolean;
  impliedIrr: number;
  pvDistress: number;
  distressWeightedValue: number;
  distressDrag: number;
  roiIrrCurve: VcRoiIrrPoint[];
}

export interface DistressAdjustedResult {
  goingConcernValue: number;
  pDistress: number;
  liquidationValue: number;
  targetRoi: number;
  pvDistress: number;
  distressWeightedValue: number;
}

export interface FoliumScenarioEntry {
  id: 'downside' | 'stable' | 'base' | 'optimistic';
  label: string;
  firmValue: number;
  equityValue: number;
  limitedLiabilityEquityValue: number;
  revenueCagr: number;
  ebitMarginY5: number;
  fcffY5: number;
  fcffSgr: number;
  probability: number;
}

export interface FoliumCashFlowYear {
  year: number;
  fcff: number;
  pvFcff: number;
}

export interface FoliumDcfResult {
  wacc: number;
  fcffScale: number;
  debt: number;
  marketCap: number;
  cashFlows: FoliumCashFlowYear[];
  fcff5: number;
  nopat5: number;
  capital4: number;
  reinvestmentRate: number;
  returnOnCapital: number;
  fcffSgr: number;
  effectiveSgr: number;
  sgrClamped: boolean;
  spreadBps: number;
  pvExplicit: number;
  terminalValue: number;
  pvTerminal: number;
  firmValue: number;
  equityValue: number;
  terminalValueShare: number;
  valuationGapPct: number;
  scenarios: readonly FoliumScenarioEntry[];
  probabilityWeightedEquity: number;
}

export interface MerlionHorizonPoint {
  n: number;
  pvExplicit: number;
  pvTerminalImplied: number;
  fvFactor: number;
  fcfeNext: number;
  impliedTerminalValueAtN: number;
  forwardFcfeYield: number;
  impliedGl: number;
  impliedGlValid: boolean;
}

export interface ImpliedLongRunGrowthResult {
  marketCap: number;
  costOfEquity: number;
  horizonYears: number;
  fcfeSchedule: readonly number[];
  pvExplicit: number;
  pvTerminalImplied: number;
  fvFactor: number;
  fcfeNext: number;
  impliedTerminalValueAtN: number;
  forwardFcfeYield: number;
  impliedGl: number;
  impliedGlValid: boolean;
  terminalValueShare: number;
  analystA: MerlionHorizonPoint;
  analystB: MerlionHorizonPoint;
  horizonCurve: MerlionHorizonPoint[];
}

export interface StartupVcResult {
  mode: StartupVcMode;
  vc: VcValuationResult;
  folium: FoliumDcfResult;
  impliedGl: ImpliedLongRunGrowthResult;
}

export interface StartupVcGrid {
  xValues: number[];
  yValues: number[];
  /** Indexed as values[yIdx][xIdx]; null marks invalid/divergent domain */
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const FOLIUM_BASE_FCFF: readonly number[] = [4.62, 5.69, 9.98, 13.84, 16.92] as const;
export const FOLIUM_BASE_NOPAT_Y5 = 22.84;
export const FOLIUM_BASE_CAPITAL_Y4 = 184.93;
export const FOLIUM_DEBT = 90.0;
export const FOLIUM_MARKET_CAP = 200.0;
export const FOLIUM_BASE_WACC = 0.0733;

/**
 * Verified 2027 CFA Level I Vol. 5 LM 8 Exhibit 31 — Folium AG 4-Scenario Summary (EUR millions)
 * Subjective analyst weights: Optimistic 10%, Base 60%, Stable 20%, Downside 10% (floored at 0 for bankruptcy).
 */
export const FOLIUM_SCENARIOS: readonly FoliumScenarioEntry[] = [
  {
    id: 'downside',
    label: 'Downside',
    firmValue: 88.16,
    equityValue: -1.84,
    limitedLiabilityEquityValue: 0,
    revenueCagr: 0.0339,
    ebitMarginY5: 0.0721,
    fcffY5: 5.42,
    fcffSgr: 0.0175,
    probability: 0.1,
  },
  {
    id: 'stable',
    label: 'Stable',
    firmValue: 177.41,
    equityValue: 87.41,
    limitedLiabilityEquityValue: 87.41,
    revenueCagr: 0.062,
    ebitMarginY5: 0.1071,
    fcffY5: 8.14,
    fcffSgr: 0.0337,
    probability: 0.2,
  },
  {
    id: 'base',
    label: 'Base',
    firmValue: 336.61,
    equityValue: 246.61,
    limitedLiabilityEquityValue: 246.61,
    revenueCagr: 0.062,
    ebitMarginY5: 0.1726,
    fcffY5: 16.92,
    fcffSgr: 0.0321,
    probability: 0.6,
  },
  {
    id: 'optimistic',
    label: 'Optimistic',
    firmValue: 436.56,
    equityValue: 346.56,
    limitedLiabilityEquityValue: 346.56,
    revenueCagr: 0.0709,
    ebitMarginY5: 0.2065,
    fcffY5: 22.23,
    fcffSgr: 0.0319,
    probability: 0.1,
  },
] as const;

/**
 * Verified 2027 CFA Level I Vol. 5 LM 11 Exhibit 12 — Merlion Microtech FCFE Forecasts (SGD millions), Years 1..6.
 */
export const MERLION_FCFE_SCHEDULE: readonly number[] = [
  500, 750, 1500, 2000, 2500, 3000,
] as const;

export const PREMVOL_BENCHMARK = {
  goingConcernValue: 89_060_331,
  pDistress: 0.2,
  liquidationValue: 50_000_000,
  targetRoi: 5,
  horizonYears: 5,
  year10SalesM: 132.77223,
  impliedExitPs: 445.301655 / 132.77223,
} as const;

export const DEFAULT_STARTUP_VC_PARAMS: StartupVcParams = {
  studioMode: 0,
  exitRevenue: 8000,
  exitPsMultiple: 3.0,
  targetRoi: 15.0,
  horizonYears: 6,
  newEquity: 500,
  pDistress: 0.0,
  liquidationValue: 50,
  foliumWacc: FOLIUM_BASE_WACC,
  foliumFcffScale: 1.0,
  merlionMarketCap: 30000,
  merlionCostOfEquity: 0.12,
  merlionHorizon: 3,
};

function sanitizeFinite(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeMode(raw: number | undefined): StartupVcMode {
  const rounded = Math.round(sanitizeFinite(raw, 0));
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  return 2;
}

/**
 * Standalone distress-adjusted valuation helper (LM 8 Eq. 15, PremVol S.A.).
 * IV_t = (1 - p_distress) * IV_goingConcern + p_distress * (LiquidationValue / ROI).
 */
export function computeDistressAdjustedValue(input: {
  goingConcernValue: number;
  pDistress: number;
  liquidationValue: number;
  targetRoi: number;
}): DistressAdjustedResult {
  const goingConcernValue = Math.max(0, sanitizeFinite(input.goingConcernValue, 0));
  const pDistress = Math.min(1, Math.max(0, sanitizeFinite(input.pDistress, 0)));
  const liquidationValue = Math.max(0, sanitizeFinite(input.liquidationValue, 0));
  const targetRoi = Math.max(1.01, sanitizeFinite(input.targetRoi, 5));

  const pvDistress = liquidationValue / targetRoi;
  const distressWeightedValue =
    (1 - pDistress) * goingConcernValue + pDistress * pvDistress;

  return {
    goingConcernValue,
    pDistress,
    liquidationValue,
    targetRoi,
    pvDistress,
    distressWeightedValue,
  };
}

/**
 * Mode 0: Start-Up VC Valuation, Pre/Post-Money Ownership & Distress Adjustment (LM 8 Eq. 10-15).
 */
export function computeVcValuation(
  params: Pick<
    StartupVcParams,
    | 'exitRevenue'
    | 'exitPsMultiple'
    | 'targetRoi'
    | 'horizonYears'
    | 'newEquity'
    | 'pDistress'
    | 'liquidationValue'
  >,
): VcValuationResult {
  const exitRevenue = Math.max(
    1,
    sanitizeFinite(params.exitRevenue, DEFAULT_STARTUP_VC_PARAMS.exitRevenue),
  );
  const exitPsMultiple = Math.max(
    0.1,
    sanitizeFinite(params.exitPsMultiple, DEFAULT_STARTUP_VC_PARAMS.exitPsMultiple),
  );
  const targetRoi = Math.max(
    1.01,
    sanitizeFinite(params.targetRoi, DEFAULT_STARTUP_VC_PARAMS.targetRoi),
  );
  const horizonYears = Math.max(
    1,
    Math.min(15, Math.round(sanitizeFinite(params.horizonYears, DEFAULT_STARTUP_VC_PARAMS.horizonYears))),
  );
  const newEquity = Math.max(
    0,
    sanitizeFinite(params.newEquity, DEFAULT_STARTUP_VC_PARAMS.newEquity),
  );
  const pDistress = Math.min(
    0.95,
    Math.max(0, sanitizeFinite(params.pDistress, DEFAULT_STARTUP_VC_PARAMS.pDistress)),
  );
  const liquidationValue = Math.max(
    0,
    sanitizeFinite(params.liquidationValue, DEFAULT_STARTUP_VC_PARAMS.liquidationValue),
  );

  const exitValue = exitRevenue * exitPsMultiple;
  const postMoney = exitValue / targetRoi;
  const impliedIrr = Math.pow(targetRoi, 1 / horizonYears) - 1;

  const rawPreMoney = postMoney - newEquity;
  const ownershipClamped = newEquity >= postMoney;
  const effectiveNewEquity = ownershipClamped ? postMoney : newEquity;
  const preMoney = Math.max(0, rawPreMoney);
  const ownershipPct = postMoney > 0 ? Math.min(1, effectiveNewEquity / postMoney) : 1;
  const founderOwnershipPct = Math.max(0, 1 - ownershipPct);

  const distress = computeDistressAdjustedValue({
    goingConcernValue: postMoney,
    pDistress,
    liquidationValue,
    targetRoi,
  });
  const distressDrag = distress.distressWeightedValue - postMoney;

  const roiIrrCurve: VcRoiIrrPoint[] = [];
  const curveSteps = 29;
  for (let i = 0; i < curveSteps; i++) {
    const roi = 2 + (28 * i) / (curveSteps - 1);
    roiIrrCurve.push({
      roi,
      irr: Math.pow(roi, 1 / horizonYears) - 1,
    });
  }

  return {
    exitRevenue,
    exitPsMultiple,
    targetRoi,
    horizonYears,
    newEquity,
    effectiveNewEquity,
    pDistress,
    liquidationValue,
    exitValue,
    postMoney,
    rawPreMoney,
    preMoney,
    ownershipPct,
    founderOwnershipPct,
    ownershipClamped,
    impliedIrr,
    pvDistress: distress.pvDistress,
    distressWeightedValue: distress.distressWeightedValue,
    distressDrag,
    roiIrrCurve,
  };
}

/**
 * Mode 1: Folium AG 5-Year FCFF DCF + FCFF SGR Terminal Value & 4-Scenario Analysis (LM 8 Eq. 17-18).
 * Note: 2027 PDF p. 330 duplicates (1 - FCFF/NOPAT) in printed Eq. 17, but applies it once in the worked solution.
 */
export function computeFoliumScenarioDcf(
  params: Pick<StartupVcParams, 'foliumWacc' | 'foliumFcffScale'>,
): FoliumDcfResult {
  const wacc = Math.max(
    0.01,
    Math.min(0.3, sanitizeFinite(params.foliumWacc, FOLIUM_BASE_WACC)),
  );
  const fcffScale = Math.max(
    0.1,
    Math.min(3.0, sanitizeFinite(params.foliumFcffScale, 1.0)),
  );

  const cashFlows: FoliumCashFlowYear[] = [];
  let pvExplicit = 0;

  for (let i = 0; i < FOLIUM_BASE_FCFF.length; i++) {
    const baseVal = FOLIUM_BASE_FCFF[i] ?? 0;
    const fcff = baseVal * fcffScale;
    const year = i + 1;
    const pvFcff = fcff / Math.pow(1 + wacc, year);
    pvExplicit += pvFcff;
    cashFlows.push({ year, fcff, pvFcff });
  }

  const fcff5 = (FOLIUM_BASE_FCFF[FOLIUM_BASE_FCFF.length - 1] ?? 16.92) * fcffScale;
  const nopat5 = FOLIUM_BASE_NOPAT_Y5 * fcffScale;
  const capital4 = FOLIUM_BASE_CAPITAL_Y4;

  const reinvestmentRate = nopat5 > 0 ? 1 - fcff5 / nopat5 : 0;
  const returnOnCapital = capital4 > 0 ? nopat5 / capital4 : 0;
  const fcffSgr = reinvestmentRate * returnOnCapital;

  const maxAllowedSgr = wacc - STARTUP_VC_MIN_SPREAD;
  const sgrClamped = fcffSgr > maxAllowedSgr;
  const effectiveSgr = Math.min(fcffSgr, maxAllowedSgr);
  const spread = Math.max(STARTUP_VC_MIN_SPREAD, wacc - effectiveSgr);

  const terminalValue = (fcff5 * (1 + effectiveSgr)) / spread;
  const pvTerminal = terminalValue / Math.pow(1 + wacc, FOLIUM_BASE_FCFF.length);
  const firmValue = pvExplicit + pvTerminal;
  const equityValue = firmValue - FOLIUM_DEBT;
  const terminalValueShare = firmValue > 0 ? pvTerminal / firmValue : 0;
  const valuationGapPct = (equityValue - FOLIUM_MARKET_CAP) / FOLIUM_MARKET_CAP;

  let probabilityWeightedEquity = 0;
  for (const s of FOLIUM_SCENARIOS) {
    probabilityWeightedEquity += s.probability * s.limitedLiabilityEquityValue;
  }

  return {
    wacc,
    fcffScale,
    debt: FOLIUM_DEBT,
    marketCap: FOLIUM_MARKET_CAP,
    cashFlows,
    fcff5,
    nopat5,
    capital4,
    reinvestmentRate,
    returnOnCapital,
    fcffSgr,
    effectiveSgr,
    sgrClamped,
    spreadBps: spread * 10000,
    pvExplicit,
    terminalValue,
    pvTerminal,
    firmValue,
    equityValue,
    terminalValueShare,
    valuationGapPct,
    scenarios: FOLIUM_SCENARIOS,
    probabilityWeightedEquity,
  };
}

function solveImpliedGlAtHorizon(
  marketCap: number,
  costOfEquity: number,
  nRaw: number,
  schedule: readonly number[],
): MerlionHorizonPoint {
  const maxN = Math.max(1, schedule.length - 1);
  const n = Math.max(1, Math.min(maxN, Math.round(nRaw)));

  let pvExplicit = 0;
  for (let i = 1; i <= n; i++) {
    const cf = schedule[i - 1] ?? 0;
    pvExplicit += cf / Math.pow(1 + costOfEquity, i);
  }

  const pvTerminalImplied = marketCap - pvExplicit;
  const fvFactor = Math.pow(1 + costOfEquity, n);
  const fcfeNext = schedule[n] ?? 0;

  if (!Number.isFinite(pvTerminalImplied) || pvTerminalImplied <= 0) {
    return {
      n,
      pvExplicit,
      pvTerminalImplied,
      fvFactor,
      fcfeNext,
      impliedTerminalValueAtN: 0,
      forwardFcfeYield: 0,
      impliedGl: 0,
      impliedGlValid: false,
    };
  }

  const impliedTerminalValueAtN = fvFactor * pvTerminalImplied;
  const forwardFcfeYield =
    impliedTerminalValueAtN > 0 ? fcfeNext / impliedTerminalValueAtN : 0;
  const impliedGl = costOfEquity - forwardFcfeYield;

  return {
    n,
    pvExplicit,
    pvTerminalImplied,
    fvFactor,
    fcfeNext,
    impliedTerminalValueAtN,
    forwardFcfeYield,
    impliedGl,
    impliedGlValid: Number.isFinite(impliedGl),
  };
}

/**
 * Mode 2: Merlion Microtech Market-Implied Long-Run FCFE Growth Rate g_l (LM 11 Eq. 1-2).
 */
export function computeImpliedLongRunGrowth(
  params: Pick<
    StartupVcParams,
    'merlionMarketCap' | 'merlionCostOfEquity' | 'merlionHorizon'
  >,
  schedule: readonly number[] = MERLION_FCFE_SCHEDULE,
): ImpliedLongRunGrowthResult {
  const marketCap = Math.max(
    1,
    sanitizeFinite(params.merlionMarketCap, DEFAULT_STARTUP_VC_PARAMS.merlionMarketCap),
  );
  const costOfEquity = Math.max(
    0.01,
    Math.min(
      0.5,
      sanitizeFinite(params.merlionCostOfEquity, DEFAULT_STARTUP_VC_PARAMS.merlionCostOfEquity),
    ),
  );
  const maxN = Math.max(1, schedule.length - 1);
  const horizonYears = Math.max(
    1,
    Math.min(
      maxN,
      Math.round(sanitizeFinite(params.merlionHorizon, DEFAULT_STARTUP_VC_PARAMS.merlionHorizon)),
    ),
  );

  const horizonCurve: MerlionHorizonPoint[] = [];
  for (let n = 1; n <= maxN; n++) {
    horizonCurve.push(solveImpliedGlAtHorizon(marketCap, costOfEquity, n, schedule));
  }

  const activePoint =
    horizonCurve[horizonYears - 1] ??
    solveImpliedGlAtHorizon(marketCap, costOfEquity, horizonYears, schedule);
  const analystA =
    horizonCurve[2] ?? solveImpliedGlAtHorizon(marketCap, costOfEquity, 3, schedule);
  const analystB =
    horizonCurve[4] ?? solveImpliedGlAtHorizon(marketCap, costOfEquity, 5, schedule);

  const terminalValueShare =
    marketCap > 0 && activePoint.pvTerminalImplied > 0
      ? activePoint.pvTerminalImplied / marketCap
      : 0;

  return {
    marketCap,
    costOfEquity,
    horizonYears,
    fcfeSchedule: schedule,
    pvExplicit: activePoint.pvExplicit,
    pvTerminalImplied: activePoint.pvTerminalImplied,
    fvFactor: activePoint.fvFactor,
    fcfeNext: activePoint.fcfeNext,
    impliedTerminalValueAtN: activePoint.impliedTerminalValueAtN,
    forwardFcfeYield: activePoint.forwardFcfeYield,
    impliedGl: activePoint.impliedGl,
    impliedGlValid: activePoint.impliedGlValid,
    terminalValueShare,
    analystA,
    analystB,
    horizonCurve,
  };
}

/**
 * Unified computation entry point for `eq-startup-vc-scenario-dcf`.
 */
export function computeStartupVcScenarioDcf(params: StartupVcParams): StartupVcResult {
  const mode = normalizeMode(params.studioMode);
  const vc = computeVcValuation(params);
  const folium = computeFoliumScenarioDcf(params);
  const impliedGl = computeImpliedLongRunGrowth(params);

  return {
    mode,
    vc,
    folium,
    impliedGl,
  };
}

/**
 * Mode-aware 2D sensitivity heatmap grid compatible with `SensitivityGrid2D`.
 * - Mode 0: x = Target ROI [2..28], y = Exit P/S [0.5..10.0] -> Pre-Money Valuation (null where preMoney <= 0)
 * - Mode 1: x = WACC [0.05..0.14], y = Terminal FCFF Scale [0.4..1.6] -> Folium Equity Value (null where fcffSgr >= wacc - 25 bps)
 * - Mode 2: x = Cost of Equity r_e [0.07..0.18], y = Market Cap P_t [10000..55000] -> Implied g_l (null where P_t <= pvExplicit)
 */
export function computeStartupVcGrid(
  params: StartupVcParams,
  gridSize = 26,
): StartupVcGrid {
  const size = Math.max(4, Math.min(60, Math.round(sanitizeFinite(gridSize, 26))));
  const mode = normalizeMode(params.studioMode);

  let xMin = 2;
  let xMax = 28;
  let yMin = 0.5;
  let yMax = 10.0;

  if (mode === 1) {
    xMin = 0.05;
    xMax = 0.14;
    yMin = 0.4;
    yMax = 1.6;
  } else if (mode === 2) {
    xMin = 0.07;
    xMax = 0.18;
    yMin = 10000;
    yMax = 55000;
  }

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < size; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (size - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (size - 1));
  }

  const values: Array<Array<number | null>> = [];
  const allFinite: number[] = [];

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const yVal = yValues[yIdx] ?? yMin;
    const row: Array<number | null> = [];

    for (let xIdx = 0; xIdx < size; xIdx++) {
      const xVal = xValues[xIdx] ?? xMin;
      let cell: number | null = null;

      if (mode === 0) {
        const res = computeVcValuation({
          ...params,
          targetRoi: xVal,
          exitPsMultiple: yVal,
        });
        if (res.rawPreMoney > 0 && Number.isFinite(res.preMoney)) {
          cell = res.preMoney;
        }
      } else if (mode === 1) {
        const res = computeFoliumScenarioDcf({
          foliumWacc: xVal,
          foliumFcffScale: yVal,
        });
        if (
          !res.sgrClamped &&
          res.fcffSgr < xVal - STARTUP_VC_MIN_SPREAD &&
          Number.isFinite(res.equityValue)
        ) {
          cell = res.equityValue;
        }
      } else {
        const res = computeImpliedLongRunGrowth({
          merlionCostOfEquity: xVal,
          merlionMarketCap: yVal,
          merlionHorizon: params.merlionHorizon,
        });
        if (res.impliedGlValid && Number.isFinite(res.impliedGl)) {
          cell = res.impliedGl;
        }
      }

      row.push(cell);
      if (cell !== null) {
        allFinite.push(cell);
      }
    }

    values.push(row);
  }

  allFinite.sort((a, b) => a - b);
  const minVal = allFinite[0] ?? 0;
  const maxVal = allFinite[allFinite.length - 1] ?? minVal + 1;
  const p94Idx = Math.min(allFinite.length - 1, Math.floor(allFinite.length * 0.94));
  const p94Val = allFinite[p94Idx] ?? maxVal;
  const minSpan = mode === 2 ? 0.005 : 1;
  const clampedMaxVal = Math.max(minVal + minSpan, Math.min(maxVal, p94Val));

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
