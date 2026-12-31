export const BETA_MODE_HAMADA = 0;
export const BETA_MODE_BLUME = 1;
export const BETA_MODE_CRP = 2;
export const BETA_MODE_IMPLIED_MRP = 3;

export type BetaHamadaMode = 0 | 1 | 2 | 3;

export interface BetaBlumeHamadaParams {
  [key: string]: number;
  mode: number;
  // Mode 0: Hamada Pure-Play (LM 12 Eq. 6–8)
  compsBetaLevered: number;
  compsDebtToMve: number;
  compsTaxRate: number;
  targetDebtToMve: number;
  targetTaxRate: number;
  // Mode 1: Blume Shrinkage & Covariance Beta (LM 12 Eq. 2–3)
  rawBeta: number;
  blumeWeight: number;
  corrMarket: number;
  assetVolRatio: number;
  // Mode 2: Country Risk CAPM (LM 12 Eq. 1, 9)
  riskFreeRate: number;
  mrpDeveloped: number;
  sovereignSpread: number;
  equityBondVolRatio: number;
  // Mode 3: Implied MRP (LM 12 Eq. 10–11)
  div0: number;
  marketIndexPrice: number;
  impliedGrowth: number;
}

export interface HamadaLeveragePoint {
  dToMve: number;
  betaLeveredFirm: number;
}

export interface BlumeCurvePoint {
  rawBeta: number;
  adjustedBeta: number;
  unadjustedBeta: number;
}

export interface HamadaBetaGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface BetaBlumeHamadaResult {
  activeMode: BetaHamadaMode;
  // Mode 0 outputs (Hamada pure-play)
  compsLeverageFactor: number;
  firmLeverageFactor: number;
  betaUnlevered: number;
  betaRelevered: number;
  hamadaInequalityHolds: boolean;
  expectedReturnHamada: number;
  hamadaLeverageCurve: HamadaLeveragePoint[];
  // Mode 1 outputs (Blume shrinkage & covariance identity)
  blumeWeight1: number;
  blumeWeight2: number;
  adjustedBeta: number;
  shrinkageDelta: number;
  covarianceBeta: number;
  blumeCurve: BlumeCurvePoint[];
  // Mode 2 outputs (Country risk CAPM)
  crp: number;
  totalMrp: number;
  rfContribution: number;
  devMrpContribution: number;
  crpContribution: number;
  expectedReturnCrp: number;
  expectedReturnCrpAdjusted: number;
  // Mode 3 outputs (Implied MRP)
  div1: number;
  forwardDividendYield: number;
  expectedMarketReturn: number;
  impliedMrp: number;
  // Cross-mode active headline values (for formulas / KPIs / tests)
  activeBeta: number;
  activeExpectedReturn: number;
}

export const DEFAULT_BETA_HAMADA_PARAMS: BetaBlumeHamadaParams = {
  mode: BETA_MODE_HAMADA,
  // Biopharma 5-firm comps & Santevie SE defaults (LM 12 Case Studies)
  compsBetaLevered: 1.43,
  compsDebtToMve: 0.5,
  compsTaxRate: 0.2,
  targetDebtToMve: 0.6,
  targetTaxRate: 0.25,
  // Amazon Bloomberg adjusted beta defaults (LM 12 Exhibit 3 & KC)
  rawBeta: 1.241,
  blumeWeight: 0.67,
  corrMarket: 0.636,
  assetVolRatio: 1.951,
  // Ahmet Trading EUR / developed benchmark defaults (LM 12 KC)
  riskFreeRate: 0.045,
  mrpDeveloped: 0.05,
  sovereignSpread: 0.0275,
  equityBondVolRatio: 2.0,
  // S&P 500 year-end 2024 Implied MRP defaults (LM 12 KC)
  div0: 71.5,
  marketIndexPrice: 5881.63,
  impliedGrowth: 0.0633,
};

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeMode(raw: number): BetaHamadaMode {
  const rounded = Math.round(finiteOr(raw, BETA_MODE_HAMADA));
  if (rounded <= 0) return BETA_MODE_HAMADA;
  if (rounded === 1) return BETA_MODE_BLUME;
  if (rounded === 2) return BETA_MODE_CRP;
  return BETA_MODE_IMPLIED_MRP;
}

function sanitizeParams(raw: BetaBlumeHamadaParams): BetaBlumeHamadaParams {
  return {
    mode: sanitizeMode(raw.mode),
    compsBetaLevered: clamp(
      finiteOr(raw.compsBetaLevered, DEFAULT_BETA_HAMADA_PARAMS.compsBetaLevered),
      0.1,
      4.0,
    ),
    compsDebtToMve: clamp(
      finiteOr(raw.compsDebtToMve, DEFAULT_BETA_HAMADA_PARAMS.compsDebtToMve),
      0,
      5.0,
    ),
    compsTaxRate: clamp(
      finiteOr(raw.compsTaxRate, DEFAULT_BETA_HAMADA_PARAMS.compsTaxRate),
      0,
      0.99,
    ),
    targetDebtToMve: clamp(
      finiteOr(raw.targetDebtToMve, DEFAULT_BETA_HAMADA_PARAMS.targetDebtToMve),
      0,
      5.0,
    ),
    targetTaxRate: clamp(
      finiteOr(raw.targetTaxRate, DEFAULT_BETA_HAMADA_PARAMS.targetTaxRate),
      0,
      0.99,
    ),
    rawBeta: clamp(
      finiteOr(raw.rawBeta, DEFAULT_BETA_HAMADA_PARAMS.rawBeta),
      0,
      4.0,
    ),
    blumeWeight: clamp(
      finiteOr(raw.blumeWeight, DEFAULT_BETA_HAMADA_PARAMS.blumeWeight),
      0,
      1.0,
    ),
    corrMarket: clamp(
      finiteOr(raw.corrMarket, DEFAULT_BETA_HAMADA_PARAMS.corrMarket),
      -1,
      1,
    ),
    assetVolRatio: clamp(
      finiteOr(raw.assetVolRatio, DEFAULT_BETA_HAMADA_PARAMS.assetVolRatio),
      0.05,
      10.0,
    ),
    riskFreeRate: clamp(
      finiteOr(raw.riskFreeRate, DEFAULT_BETA_HAMADA_PARAMS.riskFreeRate),
      0,
      0.25,
    ),
    mrpDeveloped: clamp(
      finiteOr(raw.mrpDeveloped, DEFAULT_BETA_HAMADA_PARAMS.mrpDeveloped),
      0,
      0.25,
    ),
    sovereignSpread: clamp(
      finiteOr(raw.sovereignSpread, DEFAULT_BETA_HAMADA_PARAMS.sovereignSpread),
      0,
      0.25,
    ),
    equityBondVolRatio: clamp(
      finiteOr(raw.equityBondVolRatio, DEFAULT_BETA_HAMADA_PARAMS.equityBondVolRatio),
      0.1,
      10.0,
    ),
    div0: Math.max(0, finiteOr(raw.div0, DEFAULT_BETA_HAMADA_PARAMS.div0)),
    marketIndexPrice: Math.max(
      1e-6,
      finiteOr(raw.marketIndexPrice, DEFAULT_BETA_HAMADA_PARAMS.marketIndexPrice),
    ),
    impliedGrowth: clamp(
      finiteOr(raw.impliedGrowth, DEFAULT_BETA_HAMADA_PARAMS.impliedGrowth),
      -0.5,
      0.5,
    ),
  };
}

export function computeBetaBlumeHamadaCrp(
  rawParams: BetaBlumeHamadaParams,
): BetaBlumeHamadaResult {
  const p = sanitizeParams(rawParams);
  const activeMode = sanitizeMode(p.mode);

  // Mode 0: Hamada Pure-Play Unlevering & Relevering (LM 12 Eq. 6–8)
  const compsLeverageFactor = 1 + (1 - p.compsTaxRate) * p.compsDebtToMve;
  const safeCompsDenom = Math.max(1e-6, compsLeverageFactor);
  const betaUnlevered = p.compsBetaLevered / safeCompsDenom;
  const firmLeverageFactor = 1 + (1 - p.targetTaxRate) * p.targetDebtToMve;
  const betaRelevered = betaUnlevered * firmLeverageFactor;
  const eps = 1e-12;
  const hamadaInequalityHolds =
    betaUnlevered <= p.compsBetaLevered + eps && betaUnlevered <= betaRelevered + eps;
  const expectedReturnHamada = p.riskFreeRate + betaRelevered * p.mrpDeveloped;

  const hamadaLeverageCurve: HamadaLeveragePoint[] = [];
  const curveSteps = 25;
  for (let i = 0; i <= curveSteps; i++) {
    const dToMve = (2.5 * i) / curveSteps;
    hamadaLeverageCurve.push({
      dToMve,
      betaLeveredFirm: betaUnlevered * (1 + (1 - p.targetTaxRate) * dToMve),
    });
  }

  // Mode 1: Blume Shrinkage & Covariance Identity (LM 12 Eq. 2–3)
  const blumeWeight1 = p.blumeWeight;
  const blumeWeight2 = 1 - p.blumeWeight;
  const adjustedBeta = blumeWeight1 * p.rawBeta + blumeWeight2 * 1.0;
  const shrinkageDelta = adjustedBeta - p.rawBeta;
  const covarianceBeta = p.corrMarket * p.assetVolRatio;

  const blumeCurve: BlumeCurvePoint[] = [];
  const blumeSteps = 22;
  for (let i = 0; i <= blumeSteps; i++) {
    const raw = 0.2 + (2.2 * i) / blumeSteps;
    blumeCurve.push({
      rawBeta: raw,
      adjustedBeta: blumeWeight1 * raw + blumeWeight2 * 1.0,
      unadjustedBeta: raw,
    });
  }

  // Mode 2: Country Risk CAPM (LM 12 Eq. 1, 9)
  const crp = p.sovereignSpread * p.equityBondVolRatio;
  const totalMrp = p.mrpDeveloped + crp;
  const rfContribution = p.riskFreeRate;
  const devMrpContribution = p.rawBeta * p.mrpDeveloped;
  const crpContribution = p.rawBeta * crp;
  const expectedReturnCrp = rfContribution + p.rawBeta * totalMrp;
  const expectedReturnCrpAdjusted = rfContribution + adjustedBeta * totalMrp;

  // Mode 3: Implied MRP (LM 12 Eq. 10–11)
  const div1 = p.div0 * (1 + p.impliedGrowth);
  const forwardDividendYield = div1 / p.marketIndexPrice;
  const expectedMarketReturn = forwardDividendYield + p.impliedGrowth;
  const impliedMrp = expectedMarketReturn - p.riskFreeRate;

  let activeBeta = betaRelevered;
  let activeExpectedReturn = expectedReturnHamada;
  if (activeMode === BETA_MODE_BLUME) {
    activeBeta = adjustedBeta;
    activeExpectedReturn = p.riskFreeRate + adjustedBeta * p.mrpDeveloped;
  } else if (activeMode === BETA_MODE_CRP) {
    activeBeta = p.rawBeta;
    activeExpectedReturn = expectedReturnCrp;
  } else if (activeMode === BETA_MODE_IMPLIED_MRP) {
    activeBeta = 1.0;
    activeExpectedReturn = expectedMarketReturn;
  }

  return {
    activeMode,
    compsLeverageFactor,
    firmLeverageFactor,
    betaUnlevered,
    betaRelevered,
    hamadaInequalityHolds,
    expectedReturnHamada,
    hamadaLeverageCurve,
    blumeWeight1,
    blumeWeight2,
    adjustedBeta,
    shrinkageDelta,
    covarianceBeta,
    blumeCurve,
    crp,
    totalMrp,
    rfContribution,
    devMrpContribution,
    crpContribution,
    expectedReturnCrp,
    expectedReturnCrpAdjusted,
    div1,
    forwardDividendYield,
    expectedMarketReturn,
    impliedMrp,
    activeBeta,
    activeExpectedReturn,
  };
}

/**
 * Computes relevered equity beta across x = Target D/MVE [0.00..2.50]
 * and y = Target Tax Rate [0.00..0.45].
 */
export function computeHamadaBetaGrid(
  rawParams: BetaBlumeHamadaParams,
  gridSize = 26,
): HamadaBetaGrid {
  const p = sanitizeParams(rawParams);
  const n = clamp(Math.round(finiteOr(gridSize, 26)), 2, 80);

  const compsDenom = Math.max(1e-6, 1 + (1 - p.compsTaxRate) * p.compsDebtToMve);
  const betaUnlevered = p.compsBetaLevered / compsDenom;

  const xMin = 0.0;
  const xMax = 2.5;
  const yMin = 0.0;
  const yMax = 0.45;

  const xValues: number[] = [];
  const yValues: number[] = [];

  for (let i = 0; i < n; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (n - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (n - 1));
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const tFirm = yValues[yIdx] ?? 0;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const dToMve = xValues[xIdx] ?? 0;
      const betaL = betaUnlevered * (1 + (1 - tFirm) * dToMve);
      if (Number.isFinite(betaL)) {
        row.push(betaL);
        if (betaL < minVal) minVal = betaL;
        if (betaL > maxVal) maxVal = betaL;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  return {
    xValues,
    yValues,
    values,
    minVal: Number.isFinite(minVal) ? minVal : 0,
    clampedMaxVal: Number.isFinite(maxVal) ? maxVal : 1,
  };
}
