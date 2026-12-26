/**
 * Pure deterministic simulation math engine for CFA Level I Volume 1,
 * Learning Module 9: Simulation of Financial Asset Prices and Returns.
 *
 * Covers:
 * 1. Historical vs. Parametric Value at Risk (two-asset portfolio & empirical quantile interpolation)
 * 2. Closed-form Black–Scholes–Merton European Call benchmark
 * 3. Risk-neutral Monte Carlo GBM multi-step paths (European & floating-strike Asian Call)
 * 4. Historical bootstrap resampling with replacement for option payoffs
 * 5. Bivariate correlated normal draws via Cholesky decomposition
 * 6. 2D option pricing sensitivity surface V₀(P₀, σ) for 3D WebGL plotting
 *
 * Zero React, DOM, window, or Next.js dependencies.
 * Zero Math.random() calls — all stochastic engines use createSeededRng.
 */

import {
  createSeededRng,
  normalCdf,
  normalPdf,
  sampleStandardNormal,
} from './distributions-core';

export const DEFAULT_SIM_SEED = 202709;
export const DEFAULT_VAR_EXPOSURE_1 = 55_000_000;
export const DEFAULT_VAR_EXPOSURE_2 = 40_000_000;
export const DEFAULT_VAR_OBS = 246;
export const MAX_SAMPLE_PATHS = 40;
export const CHOLESKY_CLOUD_COUNT = 250;
export const SURFACE_GRID_SIZE = 22;

export type SimulationMode = 0 | 1 | 2 | 3;

export interface SimulationLabParams {
  /** 0 = Monte Carlo GBM, 1 = Historical vs Parametric VaR, 2 = Bootstrap Call, 3 = Cholesky Bivariate */
  simMode: number;
  spotPrice: number;
  strikePrice: number;
  riskFreeRate: number;
  volatility: number;
  horizonYears: number;
  steps: number;
  numSimulations: number;
  bivSigma1: number;
  bivSigma2: number;
  bivCorr: number;
  [key: string]: number;
}

export const DEFAULT_SIMULATION_LAB_PARAMS: SimulationLabParams = {
  simMode: 0,
  spotPrice: 85,
  strikePrice: 90,
  riskFreeRate: 0.05,
  volatility: 0.25,
  horizonYears: 1.0,
  steps: 21,
  numSimulations: 1000,
  bivSigma1: 0.015,
  bivSigma2: 0.02,
  bivCorr: 0.3,
};

export interface SensitivityGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface PortfolioVarResult {
  variance: number;
  portfolioSigma: number;
  parametricVar: number;
}

export interface HistogramBin {
  x0: number;
  x1: number;
  mid: number;
  count: number;
  density: number;
  isHighlighted: boolean;
}

export interface SamplePath {
  id: number;
  points: number[];
  terminalPrice: number;
  inTheMoney: boolean;
}

export interface ConvergencePoint {
  n: number;
  estimate: number;
}

export interface MonteCarloResult {
  europeanCall: number;
  asianCall: number;
  bsmCall: number;
  pricingError: number;
  stdError: number;
  riskNeutralDrift: number;
  meanTerminal: number;
  expectedTerminal: number;
  itmProbability: number;
  samplePaths: SamplePath[];
  terminalBins: HistogramBin[];
  convergence: ConvergencePoint[];
  numSimulations: number;
  steps: number;
}

export interface VarAnalysisResult {
  exposure1: number;
  exposure2: number;
  sigma1: number;
  sigma2: number;
  rho: number;
  portfolioSigma: number;
  parametricVar95: number;
  parametricVar95TwoTail: number;
  historicalVar95: number;
  historicalQuantile: number;
  empiricalRank: number;
  rankLow: number;
  rankHigh: number;
  tailLossCount: number;
  nObservations: number;
  meanPnl: number;
  sampleSigma: number;
  varBins: HistogramBin[];
  normalCurve: Array<{ x: number; density: number }>;
  tailDifference: number;
}

export interface BootstrapResult {
  bootstrapCall: number;
  bsmCall: number;
  pricingError: number;
  meanTerminal: number;
  expectedTerminal: number;
  empiricalStd: number;
  itmProbability: number;
  samplePaths: SamplePath[];
  terminalBins: HistogramBin[];
  samplePoolSize: number;
  numSimulations: number;
  steps: number;
}

export interface CholeskyPoint {
  x1: number;
  x2: number;
  z1: number;
  z2: number;
}

export interface CholeskyResult {
  points: CholeskyPoint[];
  ellipsePoints: Array<{ x1: number; x2: number }>;
  targetCorr: number;
  sampleCorr: number;
  sampleMean1: number;
  sampleMean2: number;
  sampleStd1: number;
  sampleStd2: number;
  sigma1: number;
  sigma2: number;
  demoDraw: { z1: number; z2: number; x1: number; x2: number };
}

export interface SimulationLabResult {
  activeMode: SimulationMode;
  sanitized: SimulationLabParams;
  bsmCall: number;
  riskNeutralDrift: number;
  expectedTerminal: number;
  monteCarlo: MonteCarloResult;
  varAnalysis: VarAnalysisResult;
  bootstrap: BootstrapResult;
  cholesky: CholeskyResult;
  optionSurfaceGrid: SensitivityGrid;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeSimulationLabParams(
  raw: Partial<SimulationLabParams>,
): SimulationLabParams {
  const d = DEFAULT_SIMULATION_LAB_PARAMS;
  const rawMode = Math.round(finiteOr(raw.simMode ?? d.simMode, d.simMode));
  const simMode = clamp(rawMode, 0, 3);
  const spotPrice = clamp(finiteOr(raw.spotPrice ?? d.spotPrice, d.spotPrice), 1, 1000);
  const strikePrice = clamp(
    finiteOr(raw.strikePrice ?? d.strikePrice, d.strikePrice),
    1,
    1000,
  );
  const riskFreeRate = clamp(
    finiteOr(raw.riskFreeRate ?? d.riskFreeRate, d.riskFreeRate),
    -0.05,
    0.25,
  );
  const volatility = clamp(
    finiteOr(raw.volatility ?? d.volatility, d.volatility),
    0.01,
    1.5,
  );
  const horizonYears = clamp(
    finiteOr(raw.horizonYears ?? d.horizonYears, d.horizonYears),
    1 / 252,
    5.0,
  );
  const steps = Math.round(clamp(finiteOr(raw.steps ?? d.steps, d.steps), 1, 252));
  const numSimulations = Math.round(
    clamp(finiteOr(raw.numSimulations ?? d.numSimulations, d.numSimulations), 50, 5000),
  );
  const bivSigma1 = clamp(
    finiteOr(raw.bivSigma1 ?? d.bivSigma1, d.bivSigma1),
    0.001,
    0.25,
  );
  const bivSigma2 = clamp(
    finiteOr(raw.bivSigma2 ?? d.bivSigma2, d.bivSigma2),
    0.001,
    0.25,
  );
  const bivCorr = clamp(finiteOr(raw.bivCorr ?? d.bivCorr, d.bivCorr), -0.99, 0.99);

  return {
    simMode,
    spotPrice,
    strikePrice,
    riskFreeRate,
    volatility,
    horizonYears,
    steps,
    numSimulations,
    bivSigma1,
    bivSigma2,
    bivCorr,
  };
}

/**
 * Two-asset portfolio currency volatility and parametric Value at Risk
 * (CFA L1 V1 LM 9, Eq. 3).
 *
 * σ_p = sqrt(D1² σ1² + D2² σ2² + 2 D1 D2 ρ σ1 σ2),   VaR = z × σ_p
 */
export function computePortfolioParametricVar(input: {
  d1: number;
  d2: number;
  sigma1: number;
  sigma2: number;
  rho: number;
  z: number;
}): PortfolioVarResult {
  const d1 = finiteOr(input.d1, 0);
  const d2 = finiteOr(input.d2, 0);
  const sigma1 = Math.max(0, finiteOr(input.sigma1, 0));
  const sigma2 = Math.max(0, finiteOr(input.sigma2, 0));
  const rho = clamp(finiteOr(input.rho, 0), -1, 1);
  const z = Math.max(0, finiteOr(input.z, 1.6448536));

  const term1 = d1 * d1 * sigma1 * sigma1;
  const term2 = d2 * d2 * sigma2 * sigma2;
  const cross = 2 * d1 * d2 * rho * sigma1 * sigma2;
  const variance = Math.max(0, term1 + term2 + cross);
  const portfolioSigma = Math.sqrt(variance);
  const parametricVar = z * portfolioSigma;

  return {
    variance,
    portfolioSigma,
    parametricVar,
  };
}

/**
 * Linear interpolation of an empirical quantile between two ordered observations
 * (CFA L1 V1 LM 9, Eq. 4).
 *
 * x = x1 + ((pct - p1) / (p2 - p1)) × (x2 - x1)
 */
export function interpolateEmpiricalQuantile(
  x1: number,
  p1: number,
  x2: number,
  p2: number,
  targetPct: number,
): number {
  const safeX1 = finiteOr(x1, 0);
  const safeX2 = finiteOr(x2, safeX1);
  const safeP1 = finiteOr(p1, 0);
  const safeP2 = finiteOr(p2, safeP1);
  const safeTarget = finiteOr(targetPct, safeP1);
  const denom = safeP2 - safeP1;
  if (Math.abs(denom) < 1e-12) return safeX1;
  return safeX1 + ((safeTarget - safeP1) / denom) * (safeX2 - safeX1);
}

/**
 * Closed-form Black–Scholes–Merton European Call option value.
 * Used as the analytical benchmark for Monte Carlo and bootstrap convergence.
 */
export function computeBsmCall(
  s0: number,
  k: number,
  r: number,
  sigma: number,
  T: number,
): number {
  const spot = finiteOr(s0, 0);
  const strike = finiteOr(k, 0);
  const rate = finiteOr(r, 0);
  const vol = finiteOr(sigma, 0);
  const time = finiteOr(T, 0);

  if (spot <= 0) return 0;
  if (strike <= 0) return spot;
  if (time <= 0) return Math.max(0, spot - strike);

  const df = Math.exp(-rate * time);
  if (vol <= 1e-9) {
    return Math.max(0, spot - strike * df);
  }

  const volSqrtT = vol * Math.sqrt(time);
  const d1 = (Math.log(spot / strike) + (rate + 0.5 * vol * vol) * time) / volSqrtT;
  const d2 = d1 - volSqrtT;

  const call = spot * normalCdf(d1) - strike * df * normalCdf(d2);
  return Math.max(0, Number.isFinite(call) ? call : 0);
}

/**
 * Single correlated bivariate normal draw via Cholesky decomposition
 * (CFA L1 V1 LM 9, Eqs. 8–9).
 *
 * X1 = σ1 Z1,   X2 = σ2 (ρ Z1 + sqrt(1 - ρ²) Z2)
 */
export function computeCholeskyDraw(
  z1: number,
  z2: number,
  sigma1: number,
  sigma2: number,
  rho: number,
): { x1: number; x2: number } {
  const safeZ1 = finiteOr(z1, 0);
  const safeZ2 = finiteOr(z2, 0);
  const s1 = Math.max(0, finiteOr(sigma1, 0));
  const s2 = Math.max(0, finiteOr(sigma2, 0));
  const r = clamp(finiteOr(rho, 0), -1, 1);

  const x1 = s1 * safeZ1;
  const x2 = s2 * (r * safeZ1 + Math.sqrt(Math.max(0, 1 - r * r)) * safeZ2);
  return { x1, x2 };
}

function buildHistogram(
  values: number[],
  binCount: number,
  highlightPredicate: (mid: number) => boolean,
): HistogramBin[] {
  if (values.length === 0) return [];
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const v of values) {
    if (v < minVal) minVal = v;
    if (v > maxVal) maxVal = v;
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return [];
  if (maxVal - minVal < 1e-12) {
    minVal -= 1;
    maxVal += 1;
  }

  const width = (maxVal - minVal) / binCount;
  const counts = new Array<number>(binCount).fill(0);

  for (const v of values) {
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor((v - minVal) / width)));
    counts[idx] = (counts[idx] ?? 0) + 1;
  }

  const total = values.length;
  return counts.map((count, i) => {
    const x0 = minVal + i * width;
    const x1 = x0 + width;
    const mid = 0.5 * (x0 + x1);
    return {
      x0,
      x1,
      mid,
      count,
      density: count / (total * width),
      isHighlighted: highlightPredicate(mid),
    };
  });
}

/**
 * Generates a deterministic Cholesky bivariate normal cloud and 1.5σ / 2σ ellipse contour.
 */
export function generateCholeskyCloud(
  sigma1: number,
  sigma2: number,
  rho: number,
  count = CHOLESKY_CLOUD_COUNT,
  seed = DEFAULT_SIM_SEED + 31,
): CholeskyResult {
  const s1 = clamp(finiteOr(sigma1, 0.015), 0.001, 0.25);
  const s2 = clamp(finiteOr(sigma2, 0.02), 0.001, 0.25);
  const r = clamp(finiteOr(rho, 0.3), -0.99, 0.99);
  const n = Math.round(clamp(finiteOr(count, CHOLESKY_CLOUD_COUNT), 20, 2000));

  const rng = createSeededRng(seed);
  const points: CholeskyPoint[] = [];

  let sum1 = 0;
  let sum2 = 0;

  for (let i = 0; i < n; i++) {
    const z1 = sampleStandardNormal(rng);
    const z2 = sampleStandardNormal(rng);
    const { x1, x2 } = computeCholeskyDraw(z1, z2, s1, s2, r);
    points.push({ x1, x2, z1, z2 });
    sum1 += x1;
    sum2 += x2;
  }

  const sampleMean1 = sum1 / n;
  const sampleMean2 = sum2 / n;

  let var1 = 0;
  let var2 = 0;
  let cov = 0;
  for (const pt of points) {
    const d1 = pt.x1 - sampleMean1;
    const d2 = pt.x2 - sampleMean2;
    var1 += d1 * d1;
    var2 += d2 * d2;
    cov += d1 * d2;
  }

  const denom = Math.max(1, n - 1);
  const sampleStd1 = Math.sqrt(Math.max(0, var1 / denom));
  const sampleStd2 = Math.sqrt(Math.max(0, var2 / denom));
  const stdProd = sampleStd1 * sampleStd2;
  const sampleCorr = stdProd > 1e-12 ? clamp(cov / denom / stdProd, -1, 1) : 0;

  // 2-sigma contour ellipse generated directly by Cholesky transform of the unit circle
  const ellipsePoints: Array<{ x1: number; x2: number }> = [];
  const ellipseSegments = 72;
  const radius = 2.0;
  for (let i = 0; i <= ellipseSegments; i++) {
    const angle = (i / ellipseSegments) * Math.PI * 2;
    const z1 = radius * Math.cos(angle);
    const z2 = radius * Math.sin(angle);
    ellipsePoints.push(computeCholeskyDraw(z1, z2, s1, s2, r));
  }

  const demoZ1 = 0.4;
  const demoZ2 = -1.2;
  const demoDrawValues = computeCholeskyDraw(demoZ1, demoZ2, s1, s2, r);

  return {
    points,
    ellipsePoints,
    targetCorr: r,
    sampleCorr,
    sampleMean1,
    sampleMean2,
    sampleStd1,
    sampleStd2,
    sigma1: s1,
    sigma2: s2,
    demoDraw: { z1: demoZ1, z2: demoZ2, ...demoDrawValues },
  };
}

/**
 * Risk-neutral Monte Carlo GBM simulator for European and floating-strike Asian Call options
 * (CFA L1 V1 LM 9, Eqs. 6–7 & 14).
 */
export function runMonteCarloOptions(
  input: Pick<
    SimulationLabParams,
    | 'spotPrice'
    | 'strikePrice'
    | 'riskFreeRate'
    | 'volatility'
    | 'horizonYears'
    | 'steps'
    | 'numSimulations'
  >,
  seed = DEFAULT_SIM_SEED,
): MonteCarloResult {
  const s0 = clamp(finiteOr(input.spotPrice, 85), 1, 1000);
  const k = clamp(finiteOr(input.strikePrice, 90), 1, 1000);
  const r = clamp(finiteOr(input.riskFreeRate, 0.05), -0.05, 0.25);
  const sigma = clamp(finiteOr(input.volatility, 0.25), 0.01, 1.5);
  const T = clamp(finiteOr(input.horizonYears, 1.0), 1 / 252, 5.0);
  const steps = Math.round(clamp(finiteOr(input.steps, 21), 1, 252));
  const numSimulations = Math.round(
    clamp(finiteOr(input.numSimulations, 1000), 50, 5000),
  );

  const dt = T / steps;
  const riskNeutralDrift = r - 0.5 * sigma * sigma;
  const driftStep = riskNeutralDrift * dt;
  const volStep = sigma * Math.sqrt(dt);
  const discountFactor = Math.exp(-r * T);

  const rng = createSeededRng(seed);
  const samplePaths: SamplePath[] = [];
  const terminalPrices = new Array<number>(numSimulations);
  const convergence: ConvergencePoint[] = [];

  const convergenceStride = Math.max(25, Math.floor(numSimulations / 24));

  let sumEuroPv = 0;
  let sumEuroPvSq = 0;
  let sumAsianPv = 0;
  let sumTerminal = 0;
  let itmCount = 0;

  for (let i = 0; i < numSimulations; i++) {
    let price = s0;
    let pathSum = s0;
    const capture = i < MAX_SAMPLE_PATHS;
    const pts: number[] | null = capture ? [s0] : null;

    for (let t = 1; t <= steps; t++) {
      const z = sampleStandardNormal(rng);
      price *= Math.exp(driftStep + volStep * z);
      pathSum += price;
      if (pts) pts.push(price);
    }

    const avgPrice = pathSum / (steps + 1);
    const euroPayoff = Math.max(price - k, 0);
    const asianPayoff = Math.max(price - avgPrice, 0);
    const euroPv = euroPayoff * discountFactor;
    const asianPv = asianPayoff * discountFactor;

    sumEuroPv += euroPv;
    sumEuroPvSq += euroPv * euroPv;
    sumAsianPv += asianPv;
    sumTerminal += price;
    terminalPrices[i] = price;
    if (price > k) itmCount++;

    if (pts) {
      samplePaths.push({
        id: i,
        points: pts,
        terminalPrice: price,
        inTheMoney: price > k,
      });
    }

    const count = i + 1;
    if (count % convergenceStride === 0 || count === numSimulations) {
      convergence.push({ n: count, estimate: sumEuroPv / count });
    }
  }

  const europeanCall = sumEuroPv / numSimulations;
  const asianCall = sumAsianPv / numSimulations;
  const meanTerminal = sumTerminal / numSimulations;
  const expectedTerminal = s0 * Math.exp(r * T);
  const bsmCall = computeBsmCall(s0, k, r, sigma, T);
  const variance = Math.max(0, sumEuroPvSq / numSimulations - europeanCall * europeanCall);
  const stdError = Math.sqrt(variance / numSimulations);
  const terminalBins = buildHistogram(terminalPrices, 26, (mid) => mid >= k);

  return {
    europeanCall,
    asianCall,
    bsmCall,
    pricingError: europeanCall - bsmCall,
    stdError,
    riskNeutralDrift,
    meanTerminal,
    expectedTerminal,
    itmProbability: itmCount / numSimulations,
    samplePaths,
    terminalBins,
    convergence,
    numSimulations,
    steps,
  };
}

/**
 * Generates a deterministic historical daily log-return pool exhibiting
 * mild negative skew and fat tails calibrated to the given risk-neutral drift & vol.
 */
function buildHistoricalReturnPool(
  driftStep: number,
  volStep: number,
  poolSize: number,
  seed: number,
): number[] {
  const rng = createSeededRng(seed);
  const raw = new Array<number>(poolSize);
  let sum = 0;

  for (let i = 0; i < poolSize; i++) {
    const u = rng();
    const z = sampleStandardNormal(rng);
    // Fat-tailed mixture with occasional downside stress shock
    const shocked =
      u < 0.08 ? z * 1.65 - 0.55 : u < 0.16 ? z * 1.45 : z * 0.82;
    raw[i] = shocked;
    sum += shocked;
  }

  const mean = sum / poolSize;
  let sq = 0;
  for (let i = 0; i < poolSize; i++) {
    const d = (raw[i] ?? 0) - mean;
    sq += d * d;
  }
  const std = Math.sqrt(Math.max(1e-12, sq / Math.max(1, poolSize - 1)));

  return raw.map((val) => driftStep + ((val - mean) / std) * volStep);
}

/**
 * Bootstrap resampling call option pricer (CFA L1 V1 LM 9, Eq. 5).
 * Resamples historical log returns with replacement: P_T = P_0 × exp(Σ r_i).
 */
export function runBootstrapCall(
  input: Pick<
    SimulationLabParams,
    | 'spotPrice'
    | 'strikePrice'
    | 'riskFreeRate'
    | 'volatility'
    | 'horizonYears'
    | 'steps'
    | 'numSimulations'
  >,
  seed = DEFAULT_SIM_SEED + 17,
): BootstrapResult {
  const s0 = clamp(finiteOr(input.spotPrice, 85), 1, 1000);
  const k = clamp(finiteOr(input.strikePrice, 90), 1, 1000);
  const r = clamp(finiteOr(input.riskFreeRate, 0.05), -0.05, 0.25);
  const sigma = clamp(finiteOr(input.volatility, 0.25), 0.01, 1.5);
  const T = clamp(finiteOr(input.horizonYears, 1.0), 1 / 252, 5.0);
  const steps = Math.round(clamp(finiteOr(input.steps, 21), 1, 252));
  const numSimulations = Math.round(
    clamp(finiteOr(input.numSimulations, 1000), 50, 5000),
  );

  const dt = T / steps;
  const driftStep = (r - 0.5 * sigma * sigma) * dt;
  const volStep = sigma * Math.sqrt(dt);
  const discountFactor = Math.exp(-r * T);

  const samplePoolSize = 246;
  const pool = buildHistoricalReturnPool(driftStep, volStep, samplePoolSize, seed + 101);

  const rng = createSeededRng(seed);
  const samplePaths: SamplePath[] = [];
  const terminalPrices = new Array<number>(numSimulations);

  let sumPv = 0;
  let sumTerminal = 0;
  let sumTerminalSq = 0;
  let itmCount = 0;

  for (let i = 0; i < numSimulations; i++) {
    let logSum = 0;
    const capture = i < MAX_SAMPLE_PATHS;
    const pts: number[] | null = capture ? [s0] : null;

    for (let t = 1; t <= steps; t++) {
      const idx = Math.floor(rng() * samplePoolSize);
      logSum += pool[idx] ?? 0;
      if (pts) pts.push(s0 * Math.exp(logSum));
    }

    const terminal = s0 * Math.exp(logSum);
    const payoff = Math.max(terminal - k, 0);
    sumPv += payoff * discountFactor;
    sumTerminal += terminal;
    sumTerminalSq += terminal * terminal;
    terminalPrices[i] = terminal;
    if (terminal > k) itmCount++;

    if (pts) {
      samplePaths.push({
        id: i,
        points: pts,
        terminalPrice: terminal,
        inTheMoney: terminal > k,
      });
    }
  }

  const bootstrapCall = sumPv / numSimulations;
  const bsmCall = computeBsmCall(s0, k, r, sigma, T);
  const meanTerminal = sumTerminal / numSimulations;
  const empiricalStd = Math.sqrt(
    Math.max(0, sumTerminalSq / numSimulations - meanTerminal * meanTerminal),
  );
  const terminalBins = buildHistogram(terminalPrices, 26, (mid) => mid >= k);

  return {
    bootstrapCall,
    bsmCall,
    pricingError: bootstrapCall - bsmCall,
    meanTerminal,
    expectedTerminal: s0 * Math.exp(r * T),
    empiricalStd,
    itmProbability: itmCount / numSimulations,
    samplePaths,
    terminalBins,
    samplePoolSize,
    numSimulations,
    steps,
  };
}

/**
 * Historical vs. Parametric 95% daily VaR simulation for a two-asset portfolio
 * (HSI = HKD 55M, CSI 300 = HKD 40M; CFA L1 V1 LM 9, Exhibits 8–9).
 */
export function runHistoricalVsParametricVar(
  input: Pick<SimulationLabParams, 'bivSigma1' | 'bivSigma2' | 'bivCorr'>,
  seed = DEFAULT_SIM_SEED + 73,
): VarAnalysisResult {
  const sigma1 = clamp(finiteOr(input.bivSigma1, 0.015), 0.001, 0.25);
  const sigma2 = clamp(finiteOr(input.bivSigma2, 0.02), 0.001, 0.25);
  const rho = clamp(finiteOr(input.bivCorr, 0.3), -0.99, 0.99);
  const exposure1 = DEFAULT_VAR_EXPOSURE_1;
  const exposure2 = DEFAULT_VAR_EXPOSURE_2;
  const nObservations = DEFAULT_VAR_OBS;

  const var95 = computePortfolioParametricVar({
    d1: exposure1,
    d2: exposure2,
    sigma1,
    sigma2,
    rho,
    z: 1.6448536,
  });
  const parametricVar95TwoTail = 1.96 * var95.portfolioSigma;

  // Generate 246 historical daily correlated P/L realizations with realistic fat tails
  const rng = createSeededRng(seed);
  const pnl: number[] = [];
  let sumPnl = 0;

  for (let i = 0; i < nObservations; i++) {
    const regime = rng();
    const z1 = sampleStandardNormal(rng);
    const z2 = sampleStandardNormal(rng);
    const scale = regime < 0.1 ? 1.55 : regime < 0.2 ? 1.25 : 0.85;
    const { x1, x2 } = computeCholeskyDraw(
      z1 * scale,
      z2 * scale,
      sigma1,
      sigma2,
      rho,
    );
    const dayPnl =
      exposure1 * (Math.exp(x1) - 1) + exposure2 * (Math.exp(x2) - 1);
    pnl.push(dayPnl);
    sumPnl += dayPnl;
  }

  const sorted = [...pnl].sort((a, b) => a - b);
  const meanPnl = sumPnl / nObservations;
  let sq = 0;
  for (const v of sorted) {
    const d = v - meanPnl;
    sq += d * d;
  }
  const sampleSigma = Math.sqrt(Math.max(0, sq / Math.max(1, nObservations - 1)));

  // 1-indexed rank for 5th percentile: 0.05 * N (= 12.3 when N = 246)
  const empiricalRank = 0.05 * nObservations;
  const rankLow = Math.max(1, Math.floor(empiricalRank));
  const rankHigh = Math.min(nObservations, Math.ceil(empiricalRank));
  const xLow = sorted[rankLow - 1] ?? 0;
  const xHigh = sorted[rankHigh - 1] ?? xLow;

  const historicalQuantile = interpolateEmpiricalQuantile(
    xLow,
    rankLow,
    xHigh,
    rankHigh,
    empiricalRank,
  );
  const historicalVar95 = Math.max(0, -historicalQuantile);

  const varBins = buildHistogram(
    sorted,
    24,
    (mid) => mid <= historicalQuantile,
  );

  // Smooth zero-mean normal density overlay matching parametric σ_p
  const firstBin = varBins[0];
  const lastBin = varBins[varBins.length - 1];
  const minX = Math.min(firstBin?.x0 ?? -3 * var95.portfolioSigma, -3.2 * var95.portfolioSigma);
  const maxX = Math.max(lastBin?.x1 ?? 3 * var95.portfolioSigma, 3.2 * var95.portfolioSigma);
  const curveSteps = 64;
  const normalCurve = Array.from({ length: curveSteps + 1 }, (_, i) => {
    const x = minX + ((maxX - minX) * i) / curveSteps;
    return {
      x,
      density: normalPdf(x, 0, Math.max(1, var95.portfolioSigma)),
    };
  });

  const tailLossCount = sorted.filter((v) => v <= historicalQuantile).length;

  return {
    exposure1,
    exposure2,
    sigma1,
    sigma2,
    rho,
    portfolioSigma: var95.portfolioSigma,
    parametricVar95: var95.parametricVar,
    parametricVar95TwoTail,
    historicalVar95,
    historicalQuantile,
    empiricalRank,
    rankLow,
    rankHigh,
    tailLossCount,
    nObservations,
    meanPnl,
    sampleSigma,
    varBins,
    normalCurve,
    tailDifference: historicalVar95 - var95.parametricVar,
  };
}

/**
 * 22 × 22 closed-form European Call sensitivity surface V₀(P₀, σ)
 * for Surface3DCanvas (fast, deterministic, zero jitter).
 */
export function buildOptionSurfaceGrid(
  strikePrice: number,
  riskFreeRate: number,
  horizonYears: number,
  size = SURFACE_GRID_SIZE,
): SensitivityGrid {
  const k = clamp(finiteOr(strikePrice, 90), 1, 1000);
  const r = clamp(finiteOr(riskFreeRate, 0.05), -0.05, 0.25);
  const T = clamp(finiteOr(horizonYears, 1.0), 1 / 252, 5.0);
  const n = Math.max(4, Math.round(size));

  const pMin = Math.max(10, Math.round(k * 0.45));
  const pMax = Math.max(pMin + 20, Math.round(k * 1.65));
  const sMin = 0.05;
  const sMax = 0.8;

  const xValues = Array.from(
    { length: n },
    (_, i) => pMin + ((pMax - pMin) * i) / (n - 1),
  );
  const yValues = Array.from(
    { length: n },
    (_, i) => sMin + ((sMax - sMin) * i) / (n - 1),
  );

  let minVal = Infinity;
  let maxVal = -Infinity;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const sigma = yValues[yIdx] ?? 0.25;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const spot = xValues[xIdx] ?? k;
      const callVal = computeBsmCall(spot, k, r, sigma, T);
      row.push(callVal);
      if (callVal < minVal) minVal = callVal;
      if (callVal > maxVal) maxVal = callVal;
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

/**
 * Unified pure computation entry point for the Historical, Bootstrap & Monte Carlo Simulation Lab.
 */
export function computeSimulationLab(
  params: SimulationLabParams,
): SimulationLabResult {
  const sanitized = sanitizeSimulationLabParams(params);
  const activeMode = sanitized.simMode as SimulationMode;

  const bsmCall = computeBsmCall(
    sanitized.spotPrice,
    sanitized.strikePrice,
    sanitized.riskFreeRate,
    sanitized.volatility,
    sanitized.horizonYears,
  );
  const riskNeutralDrift =
    sanitized.riskFreeRate - 0.5 * sanitized.volatility * sanitized.volatility;
  const expectedTerminal =
    sanitized.spotPrice * Math.exp(sanitized.riskFreeRate * sanitized.horizonYears);

  // Full simulation count for active path mode; compact deterministic preview for inactive modes
  const mcSimCount =
    activeMode === 0
      ? sanitized.numSimulations
      : Math.min(sanitized.numSimulations, 200);
  const bsSimCount =
    activeMode === 2
      ? sanitized.numSimulations
      : Math.min(sanitized.numSimulations, 200);
  const mcSteps = activeMode === 0 ? sanitized.steps : Math.min(sanitized.steps, 21);
  const bsSteps = activeMode === 2 ? sanitized.steps : Math.min(sanitized.steps, 21);

  const monteCarlo = runMonteCarloOptions({
    ...sanitized,
    numSimulations: mcSimCount,
    steps: mcSteps,
  });
  const varAnalysis = runHistoricalVsParametricVar(sanitized);
  const bootstrap = runBootstrapCall({
    ...sanitized,
    numSimulations: bsSimCount,
    steps: bsSteps,
  });
  const cholesky = generateCholeskyCloud(
    sanitized.bivSigma1,
    sanitized.bivSigma2,
    sanitized.bivCorr,
  );
  const optionSurfaceGrid = buildOptionSurfaceGrid(
    sanitized.strikePrice,
    sanitized.riskFreeRate,
    sanitized.horizonYears,
  );

  return {
    activeMode,
    sanitized,
    bsmCall,
    riskNeutralDrift,
    expectedTerminal,
    monteCarlo,
    varAnalysis,
    bootstrap,
    cholesky,
    optionSurfaceGrid,
  };
}
