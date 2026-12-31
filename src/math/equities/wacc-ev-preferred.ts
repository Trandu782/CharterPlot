export const WACC_PREFERRED_MIN_SPREAD = 0.0025; // 25 bps floor between r_e and g

export const WACC_PREFERRED_VIEW_MODES = {
  PREFERRED: 0,
  PARITY: 1,
  DISTRESS: 2,
} as const;

export const PREFERRED_CURVE_RP_MIN = 0.02;
export const PREFERRED_CURVE_RP_MAX = 0.16;
export const PREFERRED_GRID_N_MIN = 1;
export const PREFERRED_GRID_N_MAX = 50;

export interface WaccEvPreferredParams {
  [key: string]: number;
  viewMode: number;                // 0 = Preferred Stock, 1 = FCFF-FCFE Parity, 2 = Distress Weight
  faceValue: number;               // Preferred par / face value FV
  dividendRate: number;            // Stated preferred dividend rate d_p (decimal)
  preferredRequiredReturn: number; // Preferred required return r_p (decimal)
  maturityYears: number;           // Finite preferred maturity n (years, integer 1..50)
  preferredMarketPrice: number;    // Observed preferred market price P_t (for implied yield)
  fcfe0: number;                   // Current FCFE_0 (millions)
  fcff0: number;                   // Current FCFF_0 (millions)
  fcfeGrowth: number;              // Constant growth rate g (decimal)
  requiredReturn: number;          // Cost of equity r_e (decimal)
  wacc: number;                    // Weighted average cost of capital WACC (decimal)
  marketValueDebt: number;         // Market value of debt MV_Debt (millions)
  survivalProb: number;            // Going-concern survival probability p_surv (0..1)
  liquidationValue: number;        // Distress / liquidation equity value IV_liq (millions)
}

export interface PreferredCurvePoint {
  rp: number;
  finitePrice: number;
  perpetualPrice: number;
}

export interface DistressCurvePoint {
  survivalProb: number;
  distressProb: number;
  weightedValue: number;
}

/** Matches SensitivityGrid2D in src/components/charts/Heatmap2D.tsx. */
export interface PreferredPriceGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface PreferredValuationResult {
  faceValue: number;
  dividendRate: number;
  annualDividend: number;
  requiredReturn: number;
  maturityYears: number;
  marketPrice: number;
  finiteIntrinsicValue: number;
  perpetualIntrinsicValue: number;
  impliedYield: number;
  finiteVsParPct: number;
  perpetualVsParPct: number;
  perpMinusFinite: number;
  finitePriceGap: number;
  perpetualPriceGap: number;
  curve: PreferredCurvePoint[];
}

export interface ParityReconciliationResult {
  fcfe0: number;
  fcff0: number;
  requiredReturn: number;
  effectiveWacc: number;
  waccClamped: boolean;
  fcfeGrowth: number;
  effectiveFcfeGrowth: number;
  growthClamped: boolean;
  spreadBps: number;
  marketValueDebt: number;
  ivFcfe: number;
  firmValue: number;
  impliedFcffGrowth: number;
  fcffCheckFirmValue: number;
  debtWeight: number;
  equityWeight: number;
  waccGapToRe: number;
}

export interface DistressWeightingResult {
  survivalProb: number;
  distressProb: number;
  ivSurvival: number;
  ivLiquidation: number;
  ivWeighted: number;
  expectedHaircut: number;
  expectedHaircutPct: number;
  curve: DistressCurvePoint[];
}

export interface WaccEvPreferredResult {
  activeViewMode: number;
  preferred: PreferredValuationResult;
  parity: ParityReconciliationResult;
  distress: DistressWeightingResult;
}

/** Default inputs match LM 6 Monte Cabrio (preferred), Monte Corsa (P_t), Belchamp (parity), and MacArthur-ready weights. */
export const DEFAULT_WACC_PREFERRED_PARAMS: WaccEvPreferredParams = {
  viewMode: WACC_PREFERRED_VIEW_MODES.PREFERRED,
  faceValue: 1000,
  dividendRate: 0.0675,
  preferredRequiredReturn: 0.075,
  maturityYears: 5,
  preferredMarketPrice: 1020,
  fcfe0: 40,
  fcff0: 43,
  fcfeGrowth: 0.02,
  requiredReturn: 0.12,
  wacc: 0.1056,
  marketValueDebt: 104,
  survivalProb: Number((2 / 3).toFixed(6)),
  liquidationValue: 0,
};

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function computeFinitePreferredPrice(
  faceValue: number,
  annualDividend: number,
  requiredReturn: number,
  maturityYears: number,
): number {
  const fv = Math.max(0, sanitizeFinite(faceValue, 1000));
  const d = Math.max(0, sanitizeFinite(annualDividend, 0));
  const rp = Math.max(0.0001, sanitizeFinite(requiredReturn, 0.075));
  const n = Math.max(1, Math.min(500, Math.round(sanitizeFinite(maturityYears, 5))));

  let pv = 0;
  const discountBase = 1 + rp;
  for (let i = 1; i <= n; i++) {
    pv += d / Math.pow(discountBase, i);
  }
  pv += fv / Math.pow(discountBase, n);
  return pv;
}

export function computePerpetualPreferredPrice(
  annualDividend: number,
  requiredReturn: number,
): number {
  const d = Math.max(0, sanitizeFinite(annualDividend, 0));
  const rp = Math.max(0.0001, sanitizeFinite(requiredReturn, 0.075));
  return d / rp;
}

export function computeWaccEvPreferred(
  params: WaccEvPreferredParams,
): WaccEvPreferredResult {
  const rawMode = Math.round(sanitizeFinite(params.viewMode, 0));
  const activeViewMode =
    rawMode === WACC_PREFERRED_VIEW_MODES.PARITY ||
    rawMode === WACC_PREFERRED_VIEW_MODES.DISTRESS
      ? rawMode
      : WACC_PREFERRED_VIEW_MODES.PREFERRED;

  // ── 1. Preferred Stock Valuation (LM 6 Eq. 28–29) ─────────────────────────
  const faceValue = Math.max(1, sanitizeFinite(params.faceValue, DEFAULT_WACC_PREFERRED_PARAMS.faceValue));
  const dividendRate = Math.max(0, Math.min(0.5, sanitizeFinite(params.dividendRate, DEFAULT_WACC_PREFERRED_PARAMS.dividendRate)));
  const annualDividend = dividendRate * faceValue;
  const prefRp = Math.max(0.001, Math.min(0.5, sanitizeFinite(params.preferredRequiredReturn, DEFAULT_WACC_PREFERRED_PARAMS.preferredRequiredReturn)));
  const maturityYears = Math.max(
    PREFERRED_GRID_N_MIN,
    Math.min(PREFERRED_GRID_N_MAX, Math.round(sanitizeFinite(params.maturityYears, DEFAULT_WACC_PREFERRED_PARAMS.maturityYears))),
  );
  const marketPrice = Math.max(1, sanitizeFinite(params.preferredMarketPrice, DEFAULT_WACC_PREFERRED_PARAMS.preferredMarketPrice));

  const finiteIntrinsicValue = computeFinitePreferredPrice(
    faceValue,
    annualDividend,
    prefRp,
    maturityYears,
  );
  const perpetualIntrinsicValue = computePerpetualPreferredPrice(annualDividend, prefRp);
  const impliedYield = annualDividend / marketPrice;

  const preferredCurveSteps = 56;
  const curve: PreferredCurvePoint[] = [];
  for (let i = 0; i <= preferredCurveSteps; i++) {
    const rp =
      PREFERRED_CURVE_RP_MIN +
      ((PREFERRED_CURVE_RP_MAX - PREFERRED_CURVE_RP_MIN) * i) / preferredCurveSteps;
    curve.push({
      rp,
      finitePrice: computeFinitePreferredPrice(faceValue, annualDividend, rp, maturityYears),
      perpetualPrice: computePerpetualPreferredPrice(annualDividend, rp),
    });
  }

  // ── 2. WACC–r_e Consistency & FCFF/FCFE Parity (LM 6 Eq. 24–27) ──────────
  const fcfe0 = Math.max(0, sanitizeFinite(params.fcfe0, DEFAULT_WACC_PREFERRED_PARAMS.fcfe0));
  const fcff0 = Math.max(0.01, sanitizeFinite(params.fcff0, DEFAULT_WACC_PREFERRED_PARAMS.fcff0));
  const requiredReturn = Math.max(
    WACC_PREFERRED_MIN_SPREAD + 0.0025,
    Math.min(0.5, sanitizeFinite(params.requiredReturn, DEFAULT_WACC_PREFERRED_PARAMS.requiredReturn)),
  );
  const rawWacc = Math.max(0.001, sanitizeFinite(params.wacc, DEFAULT_WACC_PREFERRED_PARAMS.wacc));
  const waccClamped = rawWacc > requiredReturn;
  const effectiveWacc = Math.min(rawWacc, requiredReturn);

  const rawGrowth = sanitizeFinite(params.fcfeGrowth, DEFAULT_WACC_PREFERRED_PARAMS.fcfeGrowth);
  const maxGrowth = requiredReturn - WACC_PREFERRED_MIN_SPREAD;
  const growthClamped = rawGrowth > maxGrowth;
  const effectiveFcfeGrowth = Math.min(rawGrowth, maxGrowth);
  const spread = requiredReturn - effectiveFcfeGrowth;

  const marketValueDebt = Math.max(0, sanitizeFinite(params.marketValueDebt, DEFAULT_WACC_PREFERRED_PARAMS.marketValueDebt));
  const ivFcfe = (fcfe0 * (1 + effectiveFcfeGrowth)) / spread;
  const firmValue = marketValueDebt + ivFcfe;

  // Solve constant-growth FCFF/WACC = FirmValue => g_fcff = (FV * WACC - FCFF_0) / (FV + FCFF_0)
  const denomFcff = Math.max(1e-9, firmValue + fcff0);
  const impliedFcffGrowth = (firmValue * effectiveWacc - fcff0) / denomFcff;
  const fcffSpread = effectiveWacc - impliedFcffGrowth;
  const fcffCheckFirmValue =
    Math.abs(fcffSpread) > 1e-12 ? (fcff0 * (1 + impliedFcffGrowth)) / fcffSpread : firmValue;

  const debtWeight = firmValue > 0 ? marketValueDebt / firmValue : 0;
  const equityWeight = firmValue > 0 ? ivFcfe / firmValue : 0;

  // ── 3. Distress Probability Weighting (MacArthur KC) ─────────────────────
  const rawSurv = sanitizeFinite(params.survivalProb, DEFAULT_WACC_PREFERRED_PARAMS.survivalProb);
  const survivalProb = Math.max(0, Math.min(1, rawSurv));
  const distressProb = 1 - survivalProb;
  const ivLiquidation = Math.max(0, sanitizeFinite(params.liquidationValue, DEFAULT_WACC_PREFERRED_PARAMS.liquidationValue));
  const ivSurvival = ivFcfe;
  const ivWeighted = survivalProb * ivSurvival + distressProb * ivLiquidation;
  const expectedHaircut = ivSurvival - ivWeighted;
  const expectedHaircutPct = ivSurvival > 0 ? expectedHaircut / ivSurvival : 0;

  const distressCurveSteps = 20;
  const distressCurve: DistressCurvePoint[] = [];
  for (let i = 0; i <= distressCurveSteps; i++) {
    const p = i / distressCurveSteps;
    distressCurve.push({
      survivalProb: p,
      distressProb: 1 - p,
      weightedValue: p * ivSurvival + (1 - p) * ivLiquidation,
    });
  }

  return {
    activeViewMode,
    preferred: {
      faceValue,
      dividendRate,
      annualDividend,
      requiredReturn: prefRp,
      maturityYears,
      marketPrice,
      finiteIntrinsicValue,
      perpetualIntrinsicValue,
      impliedYield,
      finiteVsParPct: (finiteIntrinsicValue - faceValue) / faceValue,
      perpetualVsParPct: (perpetualIntrinsicValue - faceValue) / faceValue,
      perpMinusFinite: perpetualIntrinsicValue - finiteIntrinsicValue,
      finitePriceGap: finiteIntrinsicValue - marketPrice,
      perpetualPriceGap: perpetualIntrinsicValue - marketPrice,
      curve,
    },
    parity: {
      fcfe0,
      fcff0,
      requiredReturn,
      effectiveWacc,
      waccClamped,
      fcfeGrowth: rawGrowth,
      effectiveFcfeGrowth,
      growthClamped,
      spreadBps: spread * 10000,
      marketValueDebt,
      ivFcfe,
      firmValue,
      impliedFcffGrowth,
      fcffCheckFirmValue,
      debtWeight,
      equityWeight,
      waccGapToRe: requiredReturn - effectiveWacc,
    },
    distress: {
      survivalProb,
      distressProb,
      ivSurvival,
      ivLiquidation,
      ivWeighted,
      expectedHaircut,
      expectedHaircutPct,
      curve: distressCurve,
    },
  };
}

/**
 * Computes a 2D finite-maturity preferred price sensitivity grid over:
 *   x = required return r_p in [0.02, 0.16]
 *   y = maturity n in [1, 50]
 */
export function computePreferredPriceGrid(
  params: WaccEvPreferredParams,
  gridSize = 26,
): PreferredPriceGrid {
  const size = Math.max(4, Math.min(50, Math.round(sanitizeFinite(gridSize, 26))));
  const faceValue = Math.max(1, sanitizeFinite(params.faceValue, DEFAULT_WACC_PREFERRED_PARAMS.faceValue));
  const dividendRate = Math.max(0, Math.min(0.5, sanitizeFinite(params.dividendRate, DEFAULT_WACC_PREFERRED_PARAMS.dividendRate)));
  const annualDividend = dividendRate * faceValue;

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < size; i++) {
    const rp =
      PREFERRED_CURVE_RP_MIN +
      ((PREFERRED_CURVE_RP_MAX - PREFERRED_CURVE_RP_MIN) * i) / (size - 1);
    const n = Math.round(
      PREFERRED_GRID_N_MIN +
        ((PREFERRED_GRID_N_MAX - PREFERRED_GRID_N_MIN) * i) / (size - 1),
    );
    xValues.push(rp);
    yValues.push(n);
  }

  const values: Array<Array<number | null>> = [];
  const allFinite: number[] = [];

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const n = yValues[yIdx] ?? PREFERRED_GRID_N_MIN;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < size; xIdx++) {
      const rp = xValues[xIdx] ?? 0.075;
      const price = computeFinitePreferredPrice(faceValue, annualDividend, rp, n);
      if (Number.isFinite(price)) {
        row.push(price);
        allFinite.push(price);
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  allFinite.sort((a, b) => a - b);
  const minVal = allFinite[0] ?? 0;
  const maxVal = allFinite[allFinite.length - 1] ?? faceValue;
  const p94Idx = Math.min(allFinite.length - 1, Math.floor(allFinite.length * 0.94));
  const p94Val = allFinite[p94Idx] ?? maxVal;
  const clampedMaxVal = Math.max(minVal + 1, p94Val);

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
