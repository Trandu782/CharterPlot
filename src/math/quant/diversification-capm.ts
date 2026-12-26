export interface DiversificationCapmParams {
  [key: string]: number;
  /** 0 = N-Asset Decay, 1 = SML & CML Alpha, 2 = Multi-Period Weight Drift */
  workspaceMode: number;
  /** Number of equally-weighted securities N in the portfolio (1..100). */
  numAssets: number;
  /** Common individual asset annual volatility sigma (decimal). */
  assetVol: number;
  /** Average pairwise correlation rhoBar across distinct securities (0..1). */
  avgCorr: number;
  /** Annual risk-free rate r_f (decimal). */
  riskFreeRate: number;
  /** Expected annual market portfolio return E[r_m] (decimal). */
  marketReturn: number;
  /** Annual market portfolio volatility sigma_m (decimal). */
  marketVol: number;
  /** Target security annual volatility sigma_i (decimal). */
  securityVol: number;
  /** Correlation between security i and the market portfolio rho_{i,m} (-1..1). */
  assetMarketCorr: number;
  /** Analyst forecasted return E_hat[r_i] for Jensen's alpha comparison (decimal). */
  forecastReturn: number;
}

export const DEFAULT_DIVERSIFICATION_CAPM_PARAMS: DiversificationCapmParams = {
  workspaceMode: 0,
  numAssets: 50,
  assetVol: 0.2,
  avgCorr: 0.3,
  riskFreeRate: 0.02,
  marketReturn: 0.08,
  marketVol: 0.15,
  securityVol: 0.25,
  assetMarketCorr: 0.6,
  forecastReturn: 0.095,
};

export interface DiversificationDecayPoint {
  n: number;
  portfolioVariance: number;
  portfolioVol: number;
  systematicVol: number;
  unsystematicVol: number;
}

export interface NAssetDiversificationResult {
  numAssets: number;
  assetVol: number;
  avgCorr: number;
  portfolioVariance: number;
  portfolioVol: number;
  systematicVariance: number;
  systematicVol: number;
  unsystematicVariance: number;
  unsystematicVol: number;
  /** Fraction of total volatility sigma_P attributable to unsystematic risk. */
  unsystematicRiskShare: number;
  /** Fraction of total variance sigma_P^2 attributable to unsystematic risk. */
  unsystematicVarianceShare: number;
  decayCurve: DiversificationDecayPoint[];
}

export interface MultiPeriodDriftSnapshot {
  period: number;
  label: string;
  weightsBefore: number[];
  assetReturns: number[];
  portfolioReturn: number;
  weightsAfter: number[];
  cumulativeIndex: number;
  cumulativeReturn: number;
}

export interface MultiPeriodDriftResult {
  initialWeights: number[];
  endingWeights: number[];
  periodReturns: number[];
  cumulativeReturn: number;
  geometricMean: number;
  arithmeticMean: number;
  snapshots: MultiPeriodDriftSnapshot[];
}

export interface SmlPoint {
  beta: number;
  expectedReturn: number;
}

export interface CmlPoint {
  sigma: number;
  expectedReturn: number;
}

export interface CapmSmlResult {
  riskFreeRate: number;
  marketReturn: number;
  marketRiskPremium: number;
  marketVol: number;
  securityVol: number;
  assetMarketCorr: number;
  forecastReturn: number;
  beta: number;
  capmReturn: number;
  alpha: number;
  marketSharpe: number;
  cmlReturnAtSecurityVol: number;
  smlPoints: SmlPoint[];
  cmlPoints: CmlPoint[];
  cmlReturn: (sigmaP: number) => number;
}

export interface DiversificationHeatmapGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface DiversificationCapmResult {
  workspaceMode: 0 | 1 | 2;
  diversification: NAssetDiversificationResult;
  capm: CapmSmlResult;
  drift: MultiPeriodDriftResult;
  heatmap: DiversificationHeatmapGrid;
}

/** Default 3-period, 2-asset drift scenario (CFA Vol 1 LM 8, Example 2). */
export const DEFAULT_DRIFT_INITIAL_WEIGHTS: readonly number[] = [0.5, 0.5];
export const DEFAULT_DRIFT_PERIOD_RETURNS: ReadonlyArray<readonly number[]> = [
  [0.2, -0.1, 0.25],
  [0.05, 0.15, -0.05],
];

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeMode(raw: number): 0 | 1 | 2 {
  const rounded = Math.round(sanitizeFinite(raw, 0));
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 0;
}

/**
 * Equally-weighted N-asset portfolio variance and asymptotic systematic floor:
 *   sigma_P^2 = sigma^2 / N + (1 - 1/N) * rhoBar * sigma^2
 *   sigma_inf = sqrt(max(0, rhoBar)) * sigma
 */
export function computeNAssetVariance(
  numAssets: number,
  assetVol: number,
  avgCorr: number,
): NAssetDiversificationResult {
  const n = clamp(Math.round(sanitizeFinite(numAssets, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.numAssets)), 1, 100);
  const sigma = clamp(sanitizeFinite(assetVol, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.assetVol), 0, 2);
  const rhoBar = clamp(sanitizeFinite(avgCorr, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.avgCorr), 0, 1);

  const variance = sigma * sigma;
  const systematicVariance = Math.max(0, rhoBar * variance);
  const systematicVol = Math.sqrt(systematicVariance);

  const evalAt = (count: number): DiversificationDecayPoint => {
    const pv = Math.max(0, variance / count + (1 - 1 / count) * rhoBar * variance);
    const pVol = Math.sqrt(pv);
    const uVol = Math.max(0, pVol - systematicVol);
    return {
      n: count,
      portfolioVariance: pv,
      portfolioVol: pVol,
      systematicVol,
      unsystematicVol: uVol,
    };
  };

  const decayCurve: DiversificationDecayPoint[] = [];
  for (let i = 1; i <= 100; i++) {
    decayCurve.push(evalAt(i));
  }

  const current = evalAt(n);
  const unsystematicVariance = Math.max(0, current.portfolioVariance - systematicVariance);
  const unsystematicRiskShare =
    current.portfolioVol > 1e-12 ? current.unsystematicVol / current.portfolioVol : 0;
  const unsystematicVarianceShare =
    current.portfolioVariance > 1e-12 ? unsystematicVariance / current.portfolioVariance : 0;

  return {
    numAssets: n,
    assetVol: sigma,
    avgCorr: rhoBar,
    portfolioVariance: current.portfolioVariance,
    portfolioVol: current.portfolioVol,
    systematicVariance,
    systematicVol,
    unsystematicVariance,
    unsystematicVol: current.unsystematicVol,
    unsystematicRiskShare,
    unsystematicVarianceShare,
    decayCurve,
  };
}

/**
 * Multi-period buy-and-hold portfolio return and weight drift across T periods.
 * `periodReturnsByAsset[i][t]` is asset i's return during period t+1.
 */
export function computeMultiPeriodDrift(
  initialWeights: ReadonlyArray<number>,
  periodReturnsByAsset: ReadonlyArray<ReadonlyArray<number>>,
): MultiPeriodDriftResult {
  const numAssets = Math.min(initialWeights.length, periodReturnsByAsset.length);
  if (numAssets === 0) {
    return {
      initialWeights: [],
      endingWeights: [],
      periodReturns: [],
      cumulativeReturn: 0,
      geometricMean: 0,
      arithmeticMean: 0,
      snapshots: [],
    };
  }

  const rawWeights = initialWeights
    .slice(0, numAssets)
    .map((w) => Math.max(0, sanitizeFinite(w, 0)));
  const weightSum = rawWeights.reduce((acc, w) => acc + w, 0);
  const normalizedInitial =
    weightSum > 1e-12
      ? rawWeights.map((w) => w / weightSum)
      : rawWeights.map(() => 1 / numAssets);

  const numPeriods = periodReturnsByAsset
    .slice(0, numAssets)
    .reduce((minLen, arr) => Math.min(minLen, arr.length), Number.POSITIVE_INFINITY);

  const safePeriods = Number.isFinite(numPeriods) && numPeriods > 0 ? numPeriods : 0;
  let currentWeights = [...normalizedInitial];
  let cumulativeIndex = 1;
  const periodReturns: number[] = [];
  const snapshots: MultiPeriodDriftSnapshot[] = [
    {
      period: 0,
      label: 'Start',
      weightsBefore: [...normalizedInitial],
      assetReturns: normalizedInitial.map(() => 0),
      portfolioReturn: 0,
      weightsAfter: [...normalizedInitial],
      cumulativeIndex: 1,
      cumulativeReturn: 0,
    },
  ];

  for (let t = 0; t < safePeriods; t++) {
    const weightsBefore = [...currentWeights];
    const assetReturns = Array.from({ length: numAssets }, (_, i) =>
      Math.max(-0.9999, sanitizeFinite(periodReturnsByAsset[i]?.[t] ?? 0, 0)),
    );

    const grossValues = weightsBefore.map((w, i) => w * (1 + assetReturns[i]!));
    const totalGross = grossValues.reduce((acc, g) => acc + g, 0);
    const portfolioReturn = totalGross - 1;

    const weightsAfter =
      totalGross > 1e-12
        ? grossValues.map((g) => g / totalGross)
        : [...weightsBefore];

    cumulativeIndex *= Math.max(1e-12, totalGross);
    periodReturns.push(portfolioReturn);
    currentWeights = weightsAfter;

    snapshots.push({
      period: t + 1,
      label: `Period ${t + 1}`,
      weightsBefore,
      assetReturns,
      portfolioReturn,
      weightsAfter: [...weightsAfter],
      cumulativeIndex,
      cumulativeReturn: cumulativeIndex - 1,
    });
  }

  const cumulativeReturn = cumulativeIndex - 1;
  const geometricMean =
    safePeriods > 0 ? Math.pow(Math.max(1e-12, cumulativeIndex), 1 / safePeriods) - 1 : 0;
  const arithmeticMean =
    safePeriods > 0
      ? periodReturns.reduce((acc, r) => acc + r, 0) / safePeriods
      : 0;

  return {
    initialWeights: normalizedInitial,
    endingWeights: currentWeights,
    periodReturns,
    cumulativeReturn,
    geometricMean,
    arithmeticMean,
    snapshots,
  };
}

/**
 * Computes Capital Market Line (CML), Beta, CAPM required return (SML),
 * and Jensen's alpha for a single security.
 */
export function computeCapmSml(params: {
  riskFreeRate: number;
  marketReturn: number;
  marketVol: number;
  securityVol: number;
  assetMarketCorr: number;
  forecastReturn: number;
}): CapmSmlResult {
  const rf = sanitizeFinite(params.riskFreeRate, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.riskFreeRate);
  const rm = sanitizeFinite(params.marketReturn, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.marketReturn);
  const sigmaM = Math.max(
    1e-4,
    sanitizeFinite(params.marketVol, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.marketVol),
  );
  const sigmaI = Math.max(
    0,
    sanitizeFinite(params.securityVol, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.securityVol),
  );
  const rhoIm = clamp(
    sanitizeFinite(params.assetMarketCorr, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.assetMarketCorr),
    -1,
    1,
  );
  const forecastReturn = sanitizeFinite(
    params.forecastReturn,
    DEFAULT_DIVERSIFICATION_CAPM_PARAMS.forecastReturn,
  );

  const marketRiskPremium = rm - rf;
  const beta = (rhoIm * sigmaI) / sigmaM;
  const capmReturn = rf + beta * marketRiskPremium;
  const alpha = forecastReturn - capmReturn;
  const marketSharpe = marketRiskPremium / sigmaM;
  const cmlReturn = (sigmaP: number): number => rf + marketSharpe * Math.max(0, sigmaP);
  const cmlReturnAtSecurityVol = cmlReturn(sigmaI);

  const betaMin = Math.min(-0.5, beta - 0.5);
  const betaMax = Math.max(2.2, beta + 0.5);
  const smlPoints: SmlPoint[] = [
    { beta: betaMin, expectedReturn: rf + betaMin * marketRiskPremium },
    { beta: 0, expectedReturn: rf },
    { beta: 1, expectedReturn: rm },
    { beta: betaMax, expectedReturn: rf + betaMax * marketRiskPremium },
  ].sort((a, b) => a.beta - b.beta);

  const cmlMaxSigma = Math.max(0.35, sigmaM * 2, sigmaI * 1.15);
  const cmlPoints: CmlPoint[] = [
    { sigma: 0, expectedReturn: rf },
    { sigma: sigmaM, expectedReturn: rm },
    { sigma: cmlMaxSigma, expectedReturn: cmlReturn(cmlMaxSigma) },
  ].sort((a, b) => a.sigma - b.sigma);

  return {
    riskFreeRate: rf,
    marketReturn: rm,
    marketRiskPremium,
    marketVol: sigmaM,
    securityVol: sigmaI,
    assetMarketCorr: rhoIm,
    forecastReturn,
    beta,
    capmReturn,
    alpha,
    marketSharpe,
    cmlReturnAtSecurityVol,
    smlPoints,
    cmlPoints,
    cmlReturn,
  };
}

/**
 * Generates a 2D sensitivity heatmap grid of portfolio volatility sigma_P(N, rhoBar)
 * across number of assets N (x-axis) and average pairwise correlation rhoBar (y-axis).
 */
export function buildDiversificationHeatmapGrid(
  assetVol: number,
  xCols = 25,
  yRows = 21,
): DiversificationHeatmapGrid {
  const sigma = clamp(sanitizeFinite(assetVol, DEFAULT_DIVERSIFICATION_CAPM_PARAMS.assetVol), 0.01, 2);
  const cols = Math.max(2, Math.round(xCols));
  const rows = Math.max(2, Math.round(yRows));

  const xValues: number[] = Array.from({ length: cols }, (_, i) =>
    Math.round(1 + ((100 - 1) * i) / (cols - 1)),
  );
  const yValues: number[] = Array.from({ length: rows }, (_, i) => i / (rows - 1));

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = 0;

  const values: Array<Array<number | null>> = yValues.map((rho) =>
    xValues.map((n) => {
      const variance = (sigma * sigma) / n + (1 - 1 / n) * rho * sigma * sigma;
      const vol = Math.sqrt(Math.max(0, variance));
      if (vol < minVal) minVal = vol;
      if (vol > maxVal) maxVal = vol;
      return vol;
    }),
  );

  return {
    xValues,
    yValues,
    values,
    minVal: Number.isFinite(minVal) ? minVal : 0,
    clampedMaxVal: maxVal > 0 ? maxVal : sigma,
  };
}

export function computeDiversificationCapm(
  params: DiversificationCapmParams,
): DiversificationCapmResult {
  const workspaceMode = normalizeMode(params.workspaceMode);
  const diversification = computeNAssetVariance(
    params.numAssets,
    params.assetVol,
    params.avgCorr,
  );
  const capm = computeCapmSml({
    riskFreeRate: params.riskFreeRate,
    marketReturn: params.marketReturn,
    marketVol: params.marketVol,
    securityVol: params.securityVol,
    assetMarketCorr: params.assetMarketCorr,
    forecastReturn: params.forecastReturn,
  });
  const drift = computeMultiPeriodDrift(
    DEFAULT_DRIFT_INITIAL_WEIGHTS,
    DEFAULT_DRIFT_PERIOD_RETURNS,
  );
  const heatmap = buildDiversificationHeatmapGrid(diversification.assetVol);

  return {
    workspaceMode,
    diversification,
    capm,
    drift,
    heatmap,
  };
}
