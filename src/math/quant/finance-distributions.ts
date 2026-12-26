/**
 * Pure deterministic probability distributions engine for
 * CFA Level I Volume 1, Learning Module 6:
 * "Statistical Distributions for Financial Asset Prices and Returns".
 *
 * Covers all 7 curriculum distribution families (Exhibits 18–19):
 *   0: Discrete Uniform
 *   1: Binomial (+ Stock Price Tree)
 *   2: Poisson (+ Default Hazard)
 *   3: Continuous Uniform
 *   4: Normal
 *   5: Log-Normal (+ GBM Price Drift)
 *   6: Logistic
 *
 * Zero React, DOM, window, or Next.js dependencies.
 */

import { lnGamma, normalCdf, normalPdf } from './distributions-core';

export const DISTRIBUTION_FAMILY = {
  DISCRETE_UNIFORM: 0,
  BINOMIAL: 1,
  POISSON: 2,
  CONTINUOUS_UNIFORM: 3,
  NORMAL: 4,
  LOG_NORMAL: 5,
  LOGISTIC: 6,
} as const;

export type DistributionFamilyId =
  (typeof DISTRIBUTION_FAMILY)[keyof typeof DISTRIBUTION_FAMILY];

export interface FinanceDistributionsParams {
  [key: string]: number;
  /** 0: Disc. Uniform, 1: Binomial, 2: Poisson, 3: Cont. Uniform, 4: Normal, 5: Log-Normal, 6: Logistic */
  family: number;
  /** Location / annual drift mu (decimal, e.g. 0.08 = 8%) */
  locationMu: number;
  /** Scale s / annual volatility sigma (decimal, > 0) */
  scaleSigma: number;
  /** Binomial number of trials n (also drives Discrete Uniform upper bound n = b - a + 1) */
  binomialN: number;
  /** Binomial probability of up move / success p in (0, 1) */
  binomialP: number;
  /** Poisson annual default hazard / intensity lambda (> 0) */
  poissonLambda: number;
  /** Horizon T in years (for Poisson hazard and Log-Normal GBM) */
  horizonT: number;
  /** Initial asset spot price S_0 (for Binomial Tree and Log-Normal GBM) */
  spotS0: number;
  /** Standardized interval lower bound in std devs relative to mean */
  lowerZ: number;
  /** Standardized interval upper bound in std devs relative to mean */
  upperZ: number;
}

export const DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS: FinanceDistributionsParams = {
  family: DISTRIBUTION_FAMILY.LOG_NORMAL,
  locationMu: 0.08,
  scaleSigma: 0.2,
  binomialN: 10,
  binomialP: 0.5,
  poissonLambda: 0.02,
  horizonT: 1,
  spotS0: 100,
  lowerZ: -1,
  upperZ: 1,
};

export interface DistributionCurvePoint {
  x: number;
  density: number;
  cdf: number;
  normalRefDensity: number | null;
  inInterval: boolean;
}

export interface BinomialPriceNode {
  upMoves: number;
  downMoves: number;
  price: number;
  probability: number;
}

export interface BinomialPriceTreeResult {
  s0: number;
  u: number;
  d: number;
  n: number;
  terminalNodes: BinomialPriceNode[];
  terminalPrices: number[];
}

export interface PoissonDefaultHazardResult {
  lambda: number;
  horizonYears: number;
  expectedEvents: number;
  probDefault: number;
  probNoDefault: number;
  expectedTimeToDefault: number;
}

export interface LogNormalGbmResult {
  s0: number;
  mu: number;
  sigma: number;
  horizonYears: number;
  expectedLnSt: number;
  sigmaT: number;
  medianSt: number;
  meanSt: number;
  varianceSt: number;
  stdDevSt: number;
  skewnessSt: number;
  excessKurtosisSt: number;
}

export interface FinanceDistributionsResult {
  familyId: DistributionFamilyId;
  familyName: string;
  isDiscrete: boolean;
  hasNormalOverlay: boolean;
  mean: number;
  variance: number;
  stdDev: number;
  skewness: number;
  excessKurtosis: number;
  intervalLower: number;
  intervalUpper: number;
  cdfLower: number;
  cdfUpper: number;
  intervalProbability: number;
  domainMin: number;
  domainMax: number;
  maxDensity: number;
  curve: DistributionCurvePoint[];
  /** Family-specific curriculum analytics */
  gbm: LogNormalGbmResult | null;
  defaultHazard: PoissonDefaultHazardResult | null;
  binomialTree: BinomialPriceTreeResult | null;
}

const SQRT_3 = Math.sqrt(3);
const PI_SQ_OVER_3 = (Math.PI * Math.PI) / 3;
const CONTINUOUS_SAMPLES = 220;

const FAMILY_NAMES: Record<DistributionFamilyId, string> = {
  [DISTRIBUTION_FAMILY.DISCRETE_UNIFORM]: 'Discrete Uniform',
  [DISTRIBUTION_FAMILY.BINOMIAL]: 'Binomial',
  [DISTRIBUTION_FAMILY.POISSON]: 'Poisson',
  [DISTRIBUTION_FAMILY.CONTINUOUS_UNIFORM]: 'Continuous Uniform',
  [DISTRIBUTION_FAMILY.NORMAL]: 'Normal',
  [DISTRIBUTION_FAMILY.LOG_NORMAL]: 'Log-Normal',
  [DISTRIBUTION_FAMILY.LOGISTIC]: 'Logistic',
};

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  const finite = sanitizeFinite(value, fallback);
  return Math.min(max, Math.max(min, Math.round(finite)));
}

function sanitizeFamilyId(value: number): DistributionFamilyId {
  const idx = clampInt(value, 0, 6, DISTRIBUTION_FAMILY.LOG_NORMAL);
  return idx as DistributionFamilyId;
}

function lnChoose(n: number, k: number): number {
  if (k < 0 || k > n) return -Infinity;
  return lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1);
}

/**
 * Binomial PMF B(n, p) at integer k.
 */
export function binomialPmf(k: number, n: number, p: number): number {
  if (!Number.isInteger(k) || !Number.isInteger(n) || n < 0 || !Number.isFinite(p)) return 0;
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  const lnProb = lnChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p);
  return Math.exp(lnProb);
}

/**
 * Poisson PMF with expected event count rate = lambda * t.
 */
export function poissonPmf(k: number, rate: number): number {
  if (!Number.isInteger(k) || k < 0 || !Number.isFinite(rate) || rate < 0) return 0;
  if (rate === 0) return k === 0 ? 1 : 0;
  const lnProb = k * Math.log(rate) - rate - lnGamma(k + 1);
  return Math.exp(lnProb);
}

/**
 * Numerically stable Logistic PDF with location mu and scale s > 0.
 */
export function logisticPdf(x: number, mu: number, s: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(mu) || !Number.isFinite(s) || s <= 0) {
    return NaN;
  }
  const absZ = Math.abs(x - mu) / s;
  if (absZ > 700) return 0;
  const expNeg = Math.exp(-absZ);
  const denom = 1 + expNeg;
  return expNeg / (s * denom * denom);
}

/**
 * Numerically stable Logistic CDF with location mu and scale s > 0.
 */
export function logisticCdf(x: number, mu: number, s: number): number {
  if (!Number.isFinite(mu) || !Number.isFinite(s) || s <= 0 || Number.isNaN(x)) {
    return NaN;
  }
  if (x === -Infinity) return 0;
  if (x === Infinity) return 1;
  const z = (x - mu) / s;
  if (z >= 0) {
    return 1 / (1 + Math.exp(-z));
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

/**
 * Standalone CFA Vol 1 LM 6 helper: Binomial stock price tree terminal nodes.
 * Returns terminal nodes ordered from all-up (i = n) down to all-down (i = 0),
 * matching Exhibit 10 convention.
 */
export function computeBinomialPriceTree(
  s0: number,
  u: number,
  d: number,
  n: number,
  pUp = 0.5,
): BinomialPriceTreeResult {
  const safeS0 = Math.max(0.01, sanitizeFinite(s0, 100));
  const safeU = Math.max(0.01, sanitizeFinite(u, 1.1));
  const safeD = Math.max(0.01, sanitizeFinite(d, 0.9));
  const safeN = clampInt(n, 1, 50, 3);
  const safeP = clamp(pUp, 0, 1);

  const terminalNodes: BinomialPriceNode[] = [];
  for (let i = safeN; i >= 0; i--) {
    const j = safeN - i;
    const price = safeS0 * Math.pow(safeU, i) * Math.pow(safeD, j);
    const probability = binomialPmf(i, safeN, safeP);
    terminalNodes.push({
      upMoves: i,
      downMoves: j,
      price,
      probability,
    });
  }

  return {
    s0: safeS0,
    u: safeU,
    d: safeD,
    n: safeN,
    terminalNodes,
    terminalPrices: terminalNodes.map((node) => node.price),
  };
}

/**
 * Standalone CFA Vol 1 LM 6 helper: Poisson corporate default hazard model.
 *   P(No default) = exp(-lambda * t)
 *   P(Default) = 1 - exp(-lambda * t)
 *   E[t_d] = 1 / lambda
 */
export function computePoissonDefaultHazard(
  lambda: number,
  horizonYears: number,
): PoissonDefaultHazardResult {
  const safeLambda = Math.max(1e-6, sanitizeFinite(lambda, 0.02));
  const safeT = Math.max(0, sanitizeFinite(horizonYears, 1));
  const expectedEvents = safeLambda * safeT;
  const probNoDefault = Math.exp(-expectedEvents);
  const probDefault = 1 - probNoDefault;
  const expectedTimeToDefault = 1 / safeLambda;

  return {
    lambda: safeLambda,
    horizonYears: safeT,
    expectedEvents,
    probDefault,
    probNoDefault,
    expectedTimeToDefault,
  };
}

/**
 * Standalone CFA Vol 1 LM 6 helper: Log-normal asset price under GBM drift.
 *   ln(S_T) ~ N(ln(S_0) + (mu - 0.5 * sigma^2) * T, (sigma * sqrt(T))^2)
 *   median(S_T) = exp(E[ln(S_T)])
 *   E[S_T] = S_0 * exp(mu * T)
 */
export function computeLogNormalGbm(
  s0: number,
  mu: number,
  sigma: number,
  horizonYears: number,
): LogNormalGbmResult {
  const safeS0 = Math.max(0.01, sanitizeFinite(s0, 100));
  const safeMu = sanitizeFinite(mu, 0.08);
  const safeSigma = Math.max(0.001, sanitizeFinite(sigma, 0.2));
  const safeT = Math.max(0.01, sanitizeFinite(horizonYears, 1));

  const expectedLnSt = Math.log(safeS0) + (safeMu - 0.5 * safeSigma * safeSigma) * safeT;
  const sigmaT = safeSigma * Math.sqrt(safeT);
  const sigmaTSq = sigmaT * sigmaT;
  const expSigmaTSq = Math.exp(sigmaTSq);

  const medianSt = Math.exp(expectedLnSt);
  const meanSt = safeS0 * Math.exp(safeMu * safeT);
  const varianceSt = (expSigmaTSq - 1) * Math.exp(2 * expectedLnSt + sigmaTSq);
  const stdDevSt = Math.sqrt(Math.max(0, varianceSt));
  const skewnessSt = (expSigmaTSq + 2) * Math.sqrt(Math.max(0, expSigmaTSq - 1));
  const excessKurtosisSt =
    Math.exp(4 * sigmaTSq) + 2 * Math.exp(3 * sigmaTSq) + 3 * Math.exp(2 * sigmaTSq) - 6;

  return {
    s0: safeS0,
    mu: safeMu,
    sigma: safeSigma,
    horizonYears: safeT,
    expectedLnSt,
    sigmaT,
    medianSt,
    meanSt,
    varianceSt,
    stdDevSt,
    skewnessSt,
    excessKurtosisSt,
  };
}

/**
 * Full deterministic evaluation for the Finance Probability Distributions Explorer.
 */
export function computeFinanceDistributions(
  params: FinanceDistributionsParams,
): FinanceDistributionsResult {
  const familyId = sanitizeFamilyId(params.family);
  const mu = clamp(sanitizeFinite(params.locationMu, DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.locationMu), -0.5, 0.5);
  const sigma = clamp(sanitizeFinite(params.scaleSigma, DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.scaleSigma), 0.01, 1.5);
  const n = clampInt(params.binomialN, 1, 50, DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.binomialN);
  const p = clamp(sanitizeFinite(params.binomialP, DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.binomialP), 0.01, 0.99);
  const lambda = clamp(sanitizeFinite(params.poissonLambda, DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.poissonLambda), 0.001, 2.0);
  const horizonT = clamp(sanitizeFinite(params.horizonT, DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.horizonT), 0.1, 30);
  const spotS0 = clamp(sanitizeFinite(params.spotS0, DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.spotS0), 1, 10000);

  const rawLowerZ = clamp(sanitizeFinite(params.lowerZ, -1), -3.5, 3.5);
  const rawUpperZ = clamp(sanitizeFinite(params.upperZ, 1), -3.5, 3.5);
  const lowerZ = Math.min(rawLowerZ, rawUpperZ);
  const upperZ = Math.max(rawLowerZ, rawUpperZ);

  let isDiscrete = false;
  let hasNormalOverlay = false;
  let mean = 0;
  let variance = 1;
  let stdDev = 1;
  let skewness = 0;
  let excessKurtosis = 0;
  let domainMin = 0;
  let domainMax = 1;
  let intervalLower = 0;
  let intervalUpper = 1;
  let cdfLower = 0;
  let cdfUpper = 1;
  let intervalProbability = 0;
  let gbm: LogNormalGbmResult | null = null;
  let defaultHazard: PoissonDefaultHazardResult | null = null;
  let binomialTree: BinomialPriceTreeResult | null = null;

  const curve: DistributionCurvePoint[] = [];

  if (familyId === DISTRIBUTION_FAMILY.DISCRETE_UNIFORM) {
    isDiscrete = true;
    const count = Math.max(2, n);
    const a = 1;
    const b = count;
    mean = (a + b) / 2;
    variance = (count * count - 1) / 12;
    stdDev = Math.sqrt(Math.max(0, variance));
    skewness = 0;
    excessKurtosis = (-6 * (count * count + 1)) / (5 * (count * count - 1));

    const prob = 1 / count;
    const cdfAt = (x: number) => {
      const k = Math.floor(x);
      if (k < a) return 0;
      if (k >= b) return 1;
      return (k - a + 1) / count;
    };

    const rawLo = mean + lowerZ * stdDev;
    const rawHi = mean + upperZ * stdDev;
    const loInt = Math.max(a, Math.ceil(rawLo - 1e-12));
    const hiInt = Math.min(b, Math.floor(rawHi + 1e-12));
    intervalLower = loInt;
    intervalUpper = hiInt;
    cdfLower = loInt <= hiInt ? cdfAt(loInt - 1) : cdfAt(rawLo);
    cdfUpper = loInt <= hiInt ? cdfAt(hiInt) : cdfAt(rawLo);
    intervalProbability = Math.max(0, cdfUpper - cdfLower);

    domainMin = a - 0.6;
    domainMax = b + 0.6;

    for (let k = a; k <= b; k++) {
      curve.push({
        x: k,
        density: prob,
        cdf: cdfAt(k),
        normalRefDensity: null,
        inInterval: k >= loInt && k <= hiInt,
      });
    }
  } else if (familyId === DISTRIBUTION_FAMILY.BINOMIAL) {
    isDiscrete = true;
    mean = n * p;
    variance = n * p * (1 - p);
    stdDev = Math.sqrt(Math.max(0, variance));
    skewness = stdDev > 0 ? (1 - 2 * p) / stdDev : 0;
    excessKurtosis = variance > 0 ? (1 - 6 * p * (1 - p)) / variance : 0;

    // Companion stock price tree with calibrated symmetric step around mu/sigma
    const dt = 1 / Math.max(1, n);
    const u = Math.exp(sigma * Math.sqrt(dt));
    const d = 1 / u;
    binomialTree = computeBinomialPriceTree(spotS0, u, d, n, p);

    let runningCdf = 0;
    const pmfs: number[] = [];
    const cdfs: number[] = [];
    for (let k = 0; k <= n; k++) {
      const pk = binomialPmf(k, n, p);
      runningCdf = clamp(runningCdf + pk, 0, 1);
      pmfs.push(pk);
      cdfs.push(runningCdf);
    }

    const rawLo = mean + lowerZ * stdDev;
    const rawHi = mean + upperZ * stdDev;
    const loInt = Math.max(0, Math.ceil(rawLo - 1e-12));
    const hiInt = Math.min(n, Math.floor(rawHi + 1e-12));
    intervalLower = loInt;
    intervalUpper = hiInt;
    cdfLower = loInt > 0 && loInt <= hiInt ? (cdfs[loInt - 1] ?? 0) : 0;
    cdfUpper = loInt <= hiInt ? (cdfs[hiInt] ?? 1) : cdfLower;
    intervalProbability = Math.max(0, cdfUpper - cdfLower);

    domainMin = -0.6;
    domainMax = n + 0.6;

    for (let k = 0; k <= n; k++) {
      curve.push({
        x: k,
        density: pmfs[k] ?? 0,
        cdf: cdfs[k] ?? 1,
        normalRefDensity: null,
        inInterval: k >= loInt && k <= hiInt,
      });
    }
  } else if (familyId === DISTRIBUTION_FAMILY.POISSON) {
    isDiscrete = true;
    defaultHazard = computePoissonDefaultHazard(lambda, horizonT);
    const rate = Math.max(0.001, defaultHazard.expectedEvents);
    mean = rate;
    variance = rate;
    stdDev = Math.sqrt(rate);
    skewness = 1 / stdDev;
    excessKurtosis = 1 / rate;

    const kMax = Math.max(6, Math.min(60, Math.ceil(rate + 4.5 * stdDev + 2)));
    let runningCdf = 0;
    const pmfs: number[] = [];
    const cdfs: number[] = [];
    for (let k = 0; k <= kMax; k++) {
      const pk = poissonPmf(k, rate);
      runningCdf = clamp(runningCdf + pk, 0, 1);
      pmfs.push(pk);
      cdfs.push(runningCdf);
    }

    const rawLo = Math.max(0, mean + lowerZ * stdDev);
    const rawHi = Math.max(0, mean + upperZ * stdDev);
    const loInt = Math.max(0, Math.ceil(rawLo - 1e-12));
    const hiInt = Math.min(kMax, Math.floor(rawHi + 1e-12));
    intervalLower = loInt;
    intervalUpper = hiInt;
    cdfLower = loInt > 0 && loInt <= hiInt ? (cdfs[loInt - 1] ?? 0) : 0;
    cdfUpper = loInt <= hiInt ? (cdfs[hiInt] ?? 1) : cdfLower;
    intervalProbability = Math.max(0, cdfUpper - cdfLower);

    domainMin = -0.6;
    domainMax = kMax + 0.6;

    for (let k = 0; k <= kMax; k++) {
      curve.push({
        x: k,
        density: pmfs[k] ?? 0,
        cdf: cdfs[k] ?? 1,
        normalRefDensity: null,
        inInterval: k >= loInt && k <= hiInt,
      });
    }
  } else if (familyId === DISTRIBUTION_FAMILY.CONTINUOUS_UNIFORM) {
    const halfWidth = sigma * SQRT_3;
    const a = mu - halfWidth;
    const b = mu + halfWidth;
    mean = mu;
    variance = Math.pow(b - a, 2) / 12;
    stdDev = Math.sqrt(Math.max(0, variance));
    skewness = 0;
    excessKurtosis = -1.2;

    const pdfAt = (x: number) => (x >= a && x <= b ? 1 / (b - a) : 0);
    const cdfAt = (x: number) => clamp((x - a) / (b - a), 0, 1);

    intervalLower = clamp(mean + lowerZ * stdDev, a, b);
    intervalUpper = clamp(mean + upperZ * stdDev, a, b);
    cdfLower = cdfAt(intervalLower);
    cdfUpper = cdfAt(intervalUpper);
    intervalProbability = Math.max(0, cdfUpper - cdfLower);

    const pad = (b - a) * 0.25;
    domainMin = a - pad;
    domainMax = b + pad;
    const step = (domainMax - domainMin) / CONTINUOUS_SAMPLES;

    for (let i = 0; i <= CONTINUOUS_SAMPLES; i++) {
      const x = domainMin + i * step;
      curve.push({
        x,
        density: pdfAt(x),
        cdf: cdfAt(x),
        normalRefDensity: null,
        inInterval: x >= intervalLower && x <= intervalUpper,
      });
    }
  } else if (familyId === DISTRIBUTION_FAMILY.NORMAL) {
    mean = mu;
    variance = sigma * sigma;
    stdDev = sigma;
    skewness = 0;
    excessKurtosis = 0;

    intervalLower = mean + lowerZ * stdDev;
    intervalUpper = mean + upperZ * stdDev;
    cdfLower = normalCdf(intervalLower, mean, stdDev);
    cdfUpper = normalCdf(intervalUpper, mean, stdDev);
    intervalProbability = Math.max(0, cdfUpper - cdfLower);

    domainMin = mean - 4 * stdDev;
    domainMax = mean + 4 * stdDev;
    const step = (domainMax - domainMin) / CONTINUOUS_SAMPLES;

    for (let i = 0; i <= CONTINUOUS_SAMPLES; i++) {
      const x = domainMin + i * step;
      curve.push({
        x,
        density: normalPdf(x, mean, stdDev),
        cdf: normalCdf(x, mean, stdDev),
        normalRefDensity: null,
        inInterval: x >= intervalLower && x <= intervalUpper,
      });
    }
  } else if (familyId === DISTRIBUTION_FAMILY.LOG_NORMAL) {
    hasNormalOverlay = true;
    gbm = computeLogNormalGbm(spotS0, mu, sigma, horizonT);
    mean = gbm.meanSt;
    variance = gbm.varianceSt;
    stdDev = gbm.stdDevSt;
    skewness = gbm.skewnessSt;
    excessKurtosis = gbm.excessKurtosisSt;

    const cdfAt = (x: number) =>
      x <= 0 ? 0 : normalCdf(Math.log(x), gbm!.expectedLnSt, gbm!.sigmaT);
    const pdfAt = (x: number) =>
      x <= 0 ? 0 : normalPdf(Math.log(x), gbm!.expectedLnSt, gbm!.sigmaT) / x;

    intervalLower = Math.max(0.01, mean + lowerZ * stdDev);
    intervalUpper = Math.max(intervalLower, mean + upperZ * stdDev);
    cdfLower = cdfAt(intervalLower);
    cdfUpper = cdfAt(intervalUpper);
    intervalProbability = Math.max(0, cdfUpper - cdfLower);

    // Domain starts at 0 (hard zero-price floor) to make right-skew visible
    domainMin = 0;
    const rightTail = Math.exp(gbm.expectedLnSt + 3.4 * gbm.sigmaT);
    domainMax = Math.max(mean + 3.2 * stdDev, rightTail);
    const step = (domainMax - domainMin) / CONTINUOUS_SAMPLES;

    for (let i = 0; i <= CONTINUOUS_SAMPLES; i++) {
      const x = domainMin + i * step;
      curve.push({
        x,
        density: x <= 0 ? 0 : pdfAt(x),
        cdf: x <= 0 ? 0 : cdfAt(x),
        normalRefDensity: stdDev > 0 ? normalPdf(x, mean, stdDev) : 0,
        inInterval: x >= intervalLower && x <= intervalUpper,
      });
    }
  } else {
    // Logistic distribution with location mu and scale s = sigma
    hasNormalOverlay = true;
    const s = sigma;
    mean = mu;
    variance = s * s * PI_SQ_OVER_3;
    stdDev = Math.sqrt(variance);
    skewness = 0;
    excessKurtosis = 1.2;

    intervalLower = mean + lowerZ * stdDev;
    intervalUpper = mean + upperZ * stdDev;
    cdfLower = logisticCdf(intervalLower, mu, s);
    cdfUpper = logisticCdf(intervalUpper, mu, s);
    intervalProbability = Math.max(0, cdfUpper - cdfLower);

    domainMin = mean - 4.2 * stdDev;
    domainMax = mean + 4.2 * stdDev;
    const step = (domainMax - domainMin) / CONTINUOUS_SAMPLES;

    for (let i = 0; i <= CONTINUOUS_SAMPLES; i++) {
      const x = domainMin + i * step;
      curve.push({
        x,
        density: logisticPdf(x, mu, s),
        cdf: logisticCdf(x, mu, s),
        normalRefDensity: normalPdf(x, mean, stdDev),
        inInterval: x >= intervalLower && x <= intervalUpper,
      });
    }
  }

  let maxDensity = 0;
  for (const pt of curve) {
    if (pt.density > maxDensity) maxDensity = pt.density;
    if (pt.normalRefDensity !== null && pt.normalRefDensity > maxDensity) {
      maxDensity = pt.normalRefDensity;
    }
  }
  maxDensity = maxDensity > 0 ? maxDensity : 1;

  return {
    familyId,
    familyName: FAMILY_NAMES[familyId],
    isDiscrete,
    hasNormalOverlay,
    mean,
    variance,
    stdDev,
    skewness,
    excessKurtosis,
    intervalLower,
    intervalUpper,
    cdfLower,
    cdfUpper,
    intervalProbability,
    domainMin,
    domainMax,
    maxDensity,
    curve,
    gbm,
    defaultHazard,
    binomialTree,
  };
}
