export interface TwoAssetParams {
  [key: string]: number;
  return1: number;      // decimal, e.g. 0.10 (Equities)
  vol1: number;         // decimal, e.g. 0.18
  return2: number;      // decimal, e.g. 0.05 (Bonds)
  vol2: number;         // decimal, e.g. 0.07
  correlation: number;  // rho_12 in [-1, 1]
  riskFreeRate: number; // decimal, e.g. 0.03
  riskAversion: number; // A in [1, 10]
  weight1: number;      // selected portfolio weight in asset 1, [0, 1]
}

export interface PortfolioPoint {
  w1: number;
  w2: number;
  expectedReturn: number;
  volatility: number;
  sharpeRatio: number;
  isEfficient: boolean;
}

export interface CompletePortfolio {
  allocationRisky: number;    // y*
  expectedReturn: number;
  volatility: number;
  utility: number;
  slopeAtOptimal: number;     // A * sigma_C*
}

export interface TwoAssetModel {
  frontierPoints: PortfolioPoint[];
  linearPoints: Array<{ w1: number; expectedReturn: number; volatility: number }>;
  mvp: PortfolioPoint;
  tangency: PortfolioPoint;
  selected: PortfolioPoint;
  diversificationRiskReduction: number; // sigma_linear(w1) - sigma_p(w1)
  calPoints: Array<{ volatility: number; expectedReturn: number }>;
  optimalComplete: CompletePortfolio;
  indifferencePoints: Array<{ volatility: number; expectedReturn: number }>;
  asset1Point: PortfolioPoint;
  asset2Point: PortfolioPoint;
  maxPlotVol: number;
  maxPlotReturn: number;
  minPlotReturn: number;
}

export const DEFAULT_TWO_ASSET_PARAMS: TwoAssetParams = {
  return1: 0.10,
  vol1: 0.18,
  return2: 0.05,
  vol2: 0.07,
  correlation: 0.2,
  riskFreeRate: 0.03,
  riskAversion: 3.5,
  weight1: 0.6,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function portfolioStats(
  w1Input: number,
  params: TwoAssetParams,
): Omit<PortfolioPoint, 'isEfficient'> {
  const w1 = clamp(w1Input, 0, 1);
  const w2 = 1 - w1;
  const rho = clamp(params.correlation, -1, 1);
  const s1 = Math.max(0.001, params.vol1);
  const s2 = Math.max(0.001, params.vol2);

  const expectedReturn = w1 * params.return1 + w2 * params.return2;
  const rawVariance =
    w1 * w1 * s1 * s1 +
    w2 * w2 * s2 * s2 +
    2 * w1 * w2 * rho * s1 * s2;

  // Guard against floating-point -1e-16 at rho = -1 so exact hedge reaches sigma = 0.
  const volatility = Math.sqrt(Math.max(0, rawVariance));
  const excess = expectedReturn - params.riskFreeRate;
  const sharpeRatio = volatility > 1e-8 ? excess / volatility : excess > 0 ? Infinity : 0;

  return { w1, w2, expectedReturn, volatility, sharpeRatio };
}

function findMvpWeight(params: TwoAssetParams): number {
  const rho = clamp(params.correlation, -1, 1);
  const s1 = Math.max(0.001, params.vol1);
  const s2 = Math.max(0.001, params.vol2);

  if (rho <= -0.999999) {
    // Exact zero-risk kink for rho = -1
    return clamp(s2 / (s1 + s2), 0, 1);
  }

  const var1 = s1 * s1;
  const var2 = s2 * s2;
  const cov = rho * s1 * s2;
  const denom = var1 + var2 - 2 * cov;

  if (Math.abs(denom) < 1e-12) {
    return s1 <= s2 ? 1 : 0;
  }

  return clamp((var2 - cov) / denom, 0, 1);
}

function findTangencyWeight(params: TwoAssetParams): number {
  const rho = clamp(params.correlation, -1, 1);
  const s1 = Math.max(0.001, params.vol1);
  const s2 = Math.max(0.001, params.vol2);
  const er1 = params.return1 - params.riskFreeRate;
  const er2 = params.return2 - params.riskFreeRate;
  const cov = rho * s1 * s2;
  const var1 = s1 * s1;
  const var2 = s2 * s2;

  // Analytical unconstrained tangency formula (long-only checked cleanly)
  const num = er1 * var2 - er2 * cov;
  const den = er1 * var2 + er2 * var1 - (er1 + er2) * cov;

  const candidates: number[] = [0, 1];
  if (Math.abs(den) > 1e-12) {
    const wAnalytical = num / den;
    if (wAnalytical >= 0 && wAnalytical <= 1) {
      candidates.push(wAnalytical);
    }
  }

  // Dense grid fallback handles rho = -1 kink and edge cases
  const gridSteps = 200;
  for (let i = 1; i < gridSteps; i++) {
    candidates.push(i / gridSteps);
  }

  let bestW = candidates[0] ?? 0;
  let bestSharpe = -Infinity;

  for (const w of candidates) {
    const stats = portfolioStats(w, params);
    const score = Number.isFinite(stats.sharpeRatio) ? stats.sharpeRatio : 1e9;
    if (score > bestSharpe) {
      bestSharpe = score;
      bestW = w;
    }
  }

  return bestW;
}

export function computeTwoAssetModel(params: TwoAssetParams): TwoAssetModel {
  const mvpW1 = findMvpWeight(params);
  const mvpRaw = portfolioStats(mvpW1, params);
  const mvp: PortfolioPoint = { ...mvpRaw, isEfficient: true };

  const tanW1 = findTangencyWeight(params);
  const tanRaw = portfolioStats(tanW1, params);
  const tangency: PortfolioPoint = {
    ...tanRaw,
    isEfficient: tanRaw.expectedReturn >= mvp.expectedReturn - 1e-9,
  };

  const asset1Raw = portfolioStats(1, params);
  const asset2Raw = portfolioStats(0, params);
  const asset1Point: PortfolioPoint = {
    ...asset1Raw,
    isEfficient: asset1Raw.expectedReturn >= mvp.expectedReturn - 1e-9,
  };
  const asset2Point: PortfolioPoint = {
    ...asset2Raw,
    isEfficient: asset2Raw.expectedReturn >= mvp.expectedReturn - 1e-9,
  };

  const selectedRaw = portfolioStats(params.weight1, params);
  const selected: PortfolioPoint = {
    ...selectedRaw,
    isEfficient: selectedRaw.expectedReturn >= mvp.expectedReturn - 1e-9,
  };

  const s1 = Math.max(0.001, params.vol1);
  const s2 = Math.max(0.001, params.vol2);
  const linearVolAtSelected = selected.w1 * s1 + selected.w2 * s2;
  const diversificationRiskReduction = Math.max(
    0,
    linearVolAtSelected - selected.volatility,
  );

  // Build 101-point opportunity set plus exact MVP & tangency knots
  const weightSet = new Set<number>([0, 1, mvpW1, tanW1, selected.w1]);
  for (let i = 0; i <= 100; i++) {
    weightSet.add(i / 100);
  }
  const sortedWeights = Array.from(weightSet).sort((a, b) => a - b);

  const frontierPoints: PortfolioPoint[] = sortedWeights.map((w1) => {
    const raw = portfolioStats(w1, params);
    return {
      ...raw,
      isEfficient: raw.expectedReturn >= mvp.expectedReturn - 1e-9,
    };
  });

  const linearPoints = [
    { w1: 0, expectedReturn: params.return2, volatility: s2 },
    { w1: 1, expectedReturn: params.return1, volatility: s1 },
  ];

  // Optimal Complete Portfolio along the CAL: y* = (E[r_P] - R_f) / (A * sigma_P^2)
  const A = Math.max(0.5, params.riskAversion);
  const tanVar = tangency.volatility * tangency.volatility;
  const tanExcess = tangency.expectedReturn - params.riskFreeRate;
  const rawY = tanVar > 1e-8 ? tanExcess / (A * tanVar) : 0;
  const allocationRisky = clamp(rawY, 0, 1.8);

  const optVol = allocationRisky * tangency.volatility;
  const optRet = params.riskFreeRate + allocationRisky * tanExcess;
  const utility = optRet - 0.5 * A * optVol * optVol;

  const optimalComplete: CompletePortfolio = {
    allocationRisky,
    expectedReturn: optRet,
    volatility: optVol,
    utility,
    slopeAtOptimal: A * optVol,
  };

  // Axis bounds tailored to data + headroom
  const maxPlotVol = Math.max(s1, s2, optVol * 1.15, 0.22) * 1.12;
  const calSlope =
    tangency.volatility > 1e-8 ? tanExcess / tangency.volatility : 0;

  const calPoints = [
    { volatility: 0, expectedReturn: params.riskFreeRate },
    { volatility: maxPlotVol, expectedReturn: params.riskFreeRate + calSlope * maxPlotVol },
  ];

  const indifferencePoints: Array<{ volatility: number; expectedReturn: number }> = [];
  const indSteps = 70;
  for (let i = 0; i <= indSteps; i++) {
    const vol = (maxPlotVol * i) / indSteps;
    indifferencePoints.push({
      volatility: vol,
      expectedReturn: utility + 0.5 * A * vol * vol,
    });
  }

  const maxAssetRet = Math.max(params.return1, params.return2, params.riskFreeRate, optRet);
  const minAssetRet = Math.min(params.return1, params.return2, params.riskFreeRate);
  const retSpan = Math.max(0.06, maxAssetRet - minAssetRet);

  return {
    frontierPoints,
    linearPoints,
    mvp,
    tangency,
    selected,
    diversificationRiskReduction,
    calPoints,
    optimalComplete,
    indifferencePoints,
    asset1Point,
    asset2Point,
    maxPlotVol,
    maxPlotReturn: maxAssetRet + retSpan * 0.45,
    minPlotReturn: Math.max(-0.02, minAssetRet - retSpan * 0.2),
  };
}
