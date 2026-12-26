/**
 * Pure deterministic math engine for CFA Level I Volume 1, LM 5:
 * Statistical Characteristics of Asset Returns (Moments, Outliers, Dispersion, Downside Deviation).
 *
 * Zero React, DOM, window, or Next.js dependencies.
 */

import { normalPdf } from './distributions-core';

export interface ReturnMomentsParams {
  [key: string]: number;
  /** 0 = 12-Month Case Study, 1 = 10-Return Practice Set, 2 = Fat-Tailed Equity Sample */
  datasetPreset: number;
  /** Target return threshold B (decimal, e.g. 0.03 = 3%) for target downside deviation */
  targetReturn: number;
  /** Perturbs/replaces the minimum observation to show mean/s vs. median/MAD sensitivity */
  outlierShock: number;
  /** Skewness parameter for the parametric density overlay */
  shapeSkew: number;
  /** Excess kurtosis parameter for the parametric density overlay */
  shapeExcessKurt: number;
  /** Horizon T (trading days) for square-root-of-time volatility scaling */
  horizonDays: number;
}

export const DEFAULT_RETURN_MOMENTS_PARAMS: ReturnMomentsParams = {
  datasetPreset: 0,
  targetReturn: 0.03,
  outlierShock: -0.04,
  shapeSkew: -0.66,
  shapeExcessKurt: 4.49,
  horizonDays: 22,
};

export interface DatasetPresetMeta {
  id: number;
  label: string;
  shortLabel: string;
  baseReturns: readonly number[];
  defaultShock: number;
  defaultTarget: number;
}

export const RETURN_DATASET_PRESETS: readonly DatasetPresetMeta[] = [
  {
    id: 0,
    label: '12-Month Case Study',
    shortLabel: '12M Case',
    baseReturns: [0.05, 0.03, -0.01, -0.04, 0.04, 0.02, 0.0, 0.04, 0.03, 0.0, 0.06, 0.05],
    defaultShock: -0.04,
    defaultTarget: 0.03,
  },
  {
    id: 1,
    label: '10-Return Practice Set',
    shortLabel: '10M Practice',
    baseReturns: [0.045, 0.06, 0.015, -0.02, 0.0, 0.045, 0.035, 0.025, 0.055, 0.04],
    defaultShock: -0.02,
    defaultTarget: 0.02,
  },
  {
    id: 2,
    label: 'Fat-Tailed Equity Sample',
    shortLabel: 'Fat-Tailed',
    baseReturns: [
      0.012, 0.008, -0.005, 0.019, 0.024, 0.003, -0.011, 0.015, 0.021, 0.009,
      -0.002, 0.014, 0.017, -0.008, 0.006, 0.011, -0.095, 0.028, 0.004, 0.068,
    ],
    defaultShock: -0.095,
    defaultTarget: 0.01,
  },
];

export interface SampleStats {
  n: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  min: number;
  max: number;
  outliers: number[];
  range: number;
  mad: number;
  medianAd: number;
  popVariance: number;
  popStdDev: number;
  sampleVariance: number;
  sampleStdDev: number;
  /** Sample skewness (CFA Eq. 11): (1/n) * sum(((Xi - Xbar) / s)^3) */
  skewness: number;
  /** Sample excess kurtosis (CFA Eq. 12): (1/n) * sum(((Xi - Xbar) / s)^4) - 3 */
  excessKurtosis: number;
  semiVariance: number;
  semiDeviation: number;
  /** Target downside deviation (CFA Eq. 16): sqrt(sum_{Xi <= B} (Xi - B)^2 / (n - 1)) */
  targetDownsideDeviation: number;
  /** Coefficient of variation: s / mean */
  cv: number;
  belowTargetCount: number;
}

export interface CovarianceCorrelationResult {
  n: number;
  meanX: number;
  meanY: number;
  popCovariance: number;
  sampleCovariance: number;
  correlation: number;
}

export interface HistogramBin {
  x0: number;
  x1: number;
  mid: number;
  count: number;
  density: number;
  belowTarget: boolean;
}

export interface DensityPoint {
  x: number;
  normalDensity: number;
  shapedDensity: number;
}

export interface ReturnMomentsResult {
  presetMeta: DatasetPresetMeta;
  returns: number[];
  sortedReturns: number[];
  shockIndex: number;
  shockedValue: number;
  stats: SampleStats;
  baselineStats: SampleStats;
  targetReturn: number;
  shapeSkew: number;
  shapeExcessKurt: number;
  horizonDays: number;
  scaledVolatility: number;
  xMin: number;
  xMax: number;
  bins: HistogramBin[];
  densityCurve: DensityPoint[];
  maxDensity: number;
  meanMedianGap: number;
  stdMadRatio: number;
  /** 1-sigma, 2-sigma, 3-sigma intervals around sample mean */
  sigmaBand1: [number, number];
  /** Tail probability mass below target B under normal vs shaped overlay */
  normalBelowTargetProb: number;
  shapedBelowTargetProb: number;
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function getPresetMeta(presetIndex: number): DatasetPresetMeta {
  const idx = Math.round(sanitizeFinite(presetIndex, 0));
  if (idx === 1) return RETURN_DATASET_PRESETS[1]!;
  if (idx === 2) return RETURN_DATASET_PRESETS[2]!;
  return RETURN_DATASET_PRESETS[0]!;
}

/**
 * Linear interpolation quantile (type 7, matches Excel PERCENTILE.INC / NumPy / R default).
 * Assumes `sorted` is already sorted ascending and non-empty.
 */
function quantileSorted(sorted: readonly number[], p: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0]!;
  const pos = clamp(p, 0, 1) * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  return sorted[lo]! * (1 - frac) + sorted[hi]! * frac;
}

/**
 * Computes exact descriptive statistics, Tukey fences, higher moments,
 * semi-deviation, and target downside deviation (CFA Vol 1 LM 5, Eqs. 1–17).
 *
 * Target downside deviation uses denominator (n - 1) per CFA Eq. 16.
 */
export function computeSampleStats(returns: readonly number[], targetB: number): SampleStats {
  const clean = returns.filter((v) => Number.isFinite(v));
  const n = clean.length;
  const B = sanitizeFinite(targetB, 0);

  if (n === 0) {
    return {
      n: 0,
      mean: NaN,
      median: NaN,
      q1: NaN,
      q3: NaN,
      iqr: NaN,
      lowerFence: NaN,
      upperFence: NaN,
      min: NaN,
      max: NaN,
      outliers: [],
      range: NaN,
      mad: NaN,
      medianAd: NaN,
      popVariance: NaN,
      popStdDev: NaN,
      sampleVariance: NaN,
      sampleStdDev: NaN,
      skewness: NaN,
      excessKurtosis: NaN,
      semiVariance: NaN,
      semiDeviation: NaN,
      targetDownsideDeviation: NaN,
      cv: NaN,
      belowTargetCount: 0,
    };
  }

  const sorted = [...clean].sort((a, b) => a - b);
  const min = sorted[0]!;
  const max = sorted[n - 1]!;
  const range = max - min;

  let sum = 0;
  for (let i = 0; i < n; i++) sum += clean[i]!;
  const mean = sum / n;

  const median = quantileSorted(sorted, 0.5);
  const q1 = quantileSorted(sorted, 0.25);
  const q3 = quantileSorted(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outliers = sorted.filter((x) => x < lowerFence || x > upperFence);

  let absDevMeanSum = 0;
  let sqDevSum = 0;
  let semiSqSum = 0;
  let targetSqSum = 0;
  let belowTargetCount = 0;
  const absDevMedian: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const x = clean[i]!;
    const dev = x - mean;
    absDevMeanSum += Math.abs(dev);
    absDevMedian[i] = Math.abs(x - median);
    sqDevSum += dev * dev;
    if (x < mean) {
      semiSqSum += dev * dev;
    }
    if (x <= B) {
      belowTargetCount += 1;
      const td = x - B;
      targetSqSum += td * td;
    }
  }

  absDevMedian.sort((a, b) => a - b);
  const mad = absDevMeanSum / n;
  const medianAd = quantileSorted(absDevMedian, 0.5);

  const popVariance = Math.max(0, sqDevSum / n);
  const popStdDev = Math.sqrt(popVariance);

  const sampleVariance = n >= 2 ? Math.max(0, sqDevSum / (n - 1)) : 0;
  const sampleStdDev = Math.sqrt(sampleVariance);

  let skewness = 0;
  let excessKurtosis = 0;
  if (n >= 2 && sampleStdDev > 1e-12) {
    let m3 = 0;
    let m4 = 0;
    for (let i = 0; i < n; i++) {
      const z = (clean[i]! - mean) / sampleStdDev;
      const z2 = z * z;
      m3 += z2 * z;
      m4 += z2 * z2;
    }
    // CFA Eq. 11 & Eq. 12: divide by n after standardizing by sample s
    skewness = m3 / n;
    excessKurtosis = m4 / n - 3;
  }

  const semiVariance = Math.max(0, semiSqSum / n);
  const semiDeviation = Math.sqrt(semiVariance);

  // CFA Eq. 16: denominator is always (n - 1), NOT the count below B
  const targetDownsideDeviation =
    n >= 2 ? Math.sqrt(Math.max(0, targetSqSum / (n - 1))) : 0;

  const cv = Math.abs(mean) > 1e-12 ? sampleStdDev / mean : NaN;

  return {
    n,
    mean,
    median,
    q1,
    q3,
    iqr,
    lowerFence,
    upperFence,
    min,
    max,
    outliers,
    range,
    mad,
    medianAd,
    popVariance,
    popStdDev,
    sampleVariance,
    sampleStdDev,
    skewness,
    excessKurtosis,
    semiVariance,
    semiDeviation,
    targetDownsideDeviation,
    cv,
    belowTargetCount,
  };
}

/**
 * Computes population covariance, sample covariance, and Pearson correlation (CFA Eqs. 13–14).
 */
export function computeCovarianceCorrelation(
  xs: readonly number[],
  ys: readonly number[],
): CovarianceCorrelationResult {
  const n = Math.min(xs.length, ys.length);
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (Number.isFinite(x) && Number.isFinite(y)) {
      pairs.push([x!, y!]);
    }
  }

  const m = pairs.length;
  if (m === 0) {
    return {
      n: 0,
      meanX: NaN,
      meanY: NaN,
      popCovariance: NaN,
      sampleCovariance: NaN,
      correlation: NaN,
    };
  }

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < m; i++) {
    sumX += pairs[i]![0];
    sumY += pairs[i]![1];
  }
  const meanX = sumX / m;
  const meanY = sumY / m;

  let covSum = 0;
  let varXSum = 0;
  let varYSum = 0;
  for (let i = 0; i < m; i++) {
    const dx = pairs[i]![0] - meanX;
    const dy = pairs[i]![1] - meanY;
    covSum += dx * dy;
    varXSum += dx * dx;
    varYSum += dy * dy;
  }

  const popCovariance = covSum / m;
  const sampleCovariance = m >= 2 ? covSum / (m - 1) : 0;
  const denom = Math.sqrt(Math.max(0, varXSum) * Math.max(0, varYSum));
  const correlation = denom > 1e-12 ? clamp(covSum / denom, -1, 1) : 0;

  return {
    n: m,
    meanX,
    meanY,
    popCovariance,
    sampleCovariance,
    correlation,
  };
}

/**
 * Square-root-of-time volatility scaling: sigma_T = sqrt(T) * sigma_daily.
 */
export function scaleVolatilityByRootTime(dailyVol: number, horizonDays: number): number {
  if (!Number.isFinite(dailyVol) || dailyVol < 0) return 0;
  if (!Number.isFinite(horizonDays) || horizonDays <= 0) return 0;
  return dailyVol * Math.sqrt(horizonDays);
}

/**
 * Safe non-negative parametric density overlay for visualizing skewness and excess kurtosis
 * alongside a Normal baseline. Collapses identically to normalPdf when skew = 0 and excessKurt = 0.
 *
 * Uses a scale-mixture of two Gaussians for leptokurtic (fat-tailed, higher-peak) shapes
 * and a smooth damped Hermite-3 skew factor, ensuring strictly non-negative output with
 * no oscillatory artifacts at high excess kurtosis.
 */
function rawShapedKernel(z: number, skew: number, excessKurt: number): number {
  const phi0 = normalPdf(z, 0, 1);
  if (!Number.isFinite(phi0)) return 0;

  let base: number;
  if (excessKurt > 0) {
    // Two-Gaussian scale mixture with unit total variance:
    // w * s1^2 + (1 - w) * s2^2 = 1, higher excess kurtosis -> narrower core + wider tails.
    const k = clamp(excessKurt, 0, 8);
    const w = 0.14;
    const s1 = Math.max(0.46, 0.86 - 0.055 * k);
    const s2 = Math.sqrt(Math.max(1.0, (1 - (1 - w) * s1 * s1) / w));
    const mix = (1 - w) * normalPdf(z, 0, s1) + w * normalPdf(z, 0, s2);
    const blend = Math.min(1, k / 2.5);
    base = (1 - blend) * phi0 + blend * mix;
  } else if (excessKurt < 0) {
    // Platykurtic: slightly flatter peak and shorter tails via subtle variance shift blend
    const k = clamp(-excessKurt, 0, 1.5);
    const flat =
      0.5 * normalPdf(z, -0.58 * Math.sqrt(k), Math.max(0.55, Math.sqrt(1 - 0.33 * k))) +
      0.5 * normalPdf(z, 0.58 * Math.sqrt(k), Math.max(0.55, Math.sqrt(1 - 0.33 * k)));
    base = Math.max(0, flat);
  } else {
    base = phi0;
  }

  // Smooth damped cubic Hermite skew tilt (positive near peak, shifted tail)
  const s = clamp(skew, -2.5, 2.5);
  if (Math.abs(s) < 1e-6) return Math.max(0, base);

  const damp = Math.exp(-0.14 * z * z);
  const skewFactor = 1 + (s / 4.2) * (z * z * z - 3 * z) * damp;
  return Math.max(0, base * skewFactor);
}

/**
 * Main reactive compute function for Visualizer #6 (`qm-return-moments-dispersion`).
 */
export function computeReturnMoments(params: ReturnMomentsParams): ReturnMomentsResult {
  const presetMeta = getPresetMeta(params.datasetPreset);
  const targetReturn = clamp(sanitizeFinite(params.targetReturn, presetMeta.defaultTarget), -0.15, 0.2);
  const shapeSkew = clamp(sanitizeFinite(params.shapeSkew, 0), -2.5, 2.5);
  const shapeExcessKurt = clamp(sanitizeFinite(params.shapeExcessKurt, 0), -1.2, 6.0);
  const horizonDays = Math.max(1, Math.round(clamp(sanitizeFinite(params.horizonDays, 22), 1, 252)));

  // Baseline stats (unshocked preset)
  const baseReturns = [...presetMeta.baseReturns];
  const baselineStats = computeSampleStats(baseReturns, targetReturn);

  // Locate minimum observation index to replace with outlierShock
  let shockIndex = 0;
  for (let i = 1; i < baseReturns.length; i++) {
    if (baseReturns[i]! < baseReturns[shockIndex]!) {
      shockIndex = i;
    }
  }

  const outlierShock = clamp(
    sanitizeFinite(params.outlierShock, baseReturns[shockIndex]!),
    -0.45,
    0.45,
  );
  const returns = [...baseReturns];
  returns[shockIndex] = outlierShock;

  const sortedReturns = [...returns].sort((a, b) => a - b);
  const stats = computeSampleStats(returns, targetReturn);

  // Plot domain spans the actual returns, target threshold B, and ±3.2 sigma around the mean
  const effectiveSigma = Math.max(0.015, stats.sampleStdDev);
  const dataMin = Math.min(stats.min, targetReturn, stats.mean - 3.2 * effectiveSigma);
  const dataMax = Math.max(stats.max, targetReturn, stats.mean + 3.2 * effectiveSigma);
  const pad = Math.max(0.012, (dataMax - dataMin) * 0.08);
  const xMin = dataMin - pad;
  const xMax = dataMax + pad;
  const span = Math.max(1e-4, xMax - xMin);

  // Build histogram bins
  const binCount = returns.length <= 12 ? 9 : 11;
  const binWidth = span / binCount;
  const bins: HistogramBin[] = [];
  for (let i = 0; i < binCount; i++) {
    const x0 = xMin + i * binWidth;
    const x1 = x0 + binWidth;
    const count = returns.filter((r) =>
      i === binCount - 1 ? r >= x0 && r <= x1 : r >= x0 && r < x1,
    ).length;
    const density = count / (returns.length * binWidth);
    bins.push({
      x0,
      x1,
      mid: 0.5 * (x0 + x1),
      count,
      density,
      belowTarget: 0.5 * (x0 + x1) <= targetReturn,
    });
  }

  // Build Normal vs. Skewed/Leptokurtic density curves normalized by trapezoidal integration
  const curveSteps = 120;
  const dx = span / curveSteps;
  const rawNormals: number[] = new Array(curveSteps + 1);
  const rawShaped: number[] = new Array(curveSteps + 1);
  const xs: number[] = new Array(curveSteps + 1);

  for (let i = 0; i <= curveSteps; i++) {
    const x = xMin + i * dx;
    xs[i] = x;
    const z = (x - stats.mean) / effectiveSigma;
    rawNormals[i] = Math.max(0, normalPdf(x, stats.mean, effectiveSigma));
    rawShaped[i] = rawShapedKernel(z, shapeSkew, shapeExcessKurt) / effectiveSigma;
  }

  // Normalize shaped curve area to match 1 (or same total mass on grid as normal curve)
  let shapedArea = 0;
  let normalArea = 0;
  for (let i = 0; i < curveSteps; i++) {
    shapedArea += 0.5 * (rawShaped[i]! + rawShaped[i + 1]!) * dx;
    normalArea += 0.5 * (rawNormals[i]! + rawNormals[i + 1]!) * dx;
  }
  const normScale = shapedArea > 1e-12 ? Math.min(1, Math.max(0.95, normalArea)) / shapedArea : 1;

  const densityCurve: DensityPoint[] = [];
  let maxDensity = 0;
  let normalBelowTargetProb = 0;
  let shapedBelowTargetProb = 0;

  for (let i = 0; i <= curveSteps; i++) {
    const x = xs[i]!;
    const nd = rawNormals[i]!;
    const sd = rawShaped[i]! * normScale;
    densityCurve.push({ x, normalDensity: nd, shapedDensity: sd });
    if (nd > maxDensity) maxDensity = nd;
    if (sd > maxDensity) maxDensity = sd;
    if (i < curveSteps && xs[i + 1]! <= targetReturn) {
      normalBelowTargetProb += 0.5 * (nd + rawNormals[i + 1]!) * dx;
      shapedBelowTargetProb += 0.5 * (sd + rawShaped[i + 1]! * normScale) * dx;
    }
  }

  for (const bin of bins) {
    if (bin.density > maxDensity) maxDensity = bin.density;
  }
  maxDensity = Math.max(1, maxDensity * 1.16);

  const scaledVolatility = scaleVolatilityByRootTime(stats.sampleStdDev, horizonDays);
  const meanMedianGap = stats.mean - stats.median;
  const stdMadRatio = stats.mad > 1e-12 ? stats.sampleStdDev / stats.mad : 1;

  return {
    presetMeta,
    returns,
    sortedReturns,
    shockIndex,
    shockedValue: outlierShock,
    stats,
    baselineStats,
    targetReturn,
    shapeSkew,
    shapeExcessKurt,
    horizonDays,
    scaledVolatility,
    xMin,
    xMax,
    bins,
    densityCurve,
    maxDensity,
    meanMedianGap,
    stdMadRatio,
    sigmaBand1: [stats.mean - effectiveSigma, stats.mean + effectiveSigma],
    normalBelowTargetProb: clamp(normalBelowTargetProb, 0, 1),
    shapedBelowTargetProb: clamp(shapedBelowTargetProb, 0, 1),
  };
}
