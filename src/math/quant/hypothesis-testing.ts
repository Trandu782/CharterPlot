/**
 * Pure deterministic hypothesis testing and statistical power engine
 * for CFA Level I Volume 1 (Quantitative Methods, LM 7 — Estimation and Hypothesis Testing).
 *
 * Covers all 7 CFA LM 7 test families:
 *   0: Single Mean (t-test, df = n - 1)
 *   1: Single Variance (χ² test, df = n - 1)
 *   2: Two Independent Means (t-test, pooled & Welch unpooled)
 *   3: Two Variances (F-test, df1 = n1 - 1, df2 = n2 - 1)
 *   4: Paired Differences (t-test, df = n - 1)
 *   5: Correlation (Pearson t-test, df = n - 2) + Spearman rank correlation r_s
 *   6: Chi-Square Test of Independence (3×3 contingency table & standardized residuals)
 *
 * Zero React, DOM, window, or Next.js dependencies.
 */

import {
  chiSquareCdf,
  chiSquareInvCdf,
  chiSquarePdf,
  fDistCdf,
  fDistInvCdf,
  fDistPdf,
  studentTCdf,
  studentTInvCdf,
  studentTPdf,
} from './distributions-core';

export type TestFamily = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type TailType = 0 | 1 | 2; // 0: two-tail, 1: right-tail, 2: left-tail

export type DistributionKind = 't' | 'chi2' | 'f';

export interface HypothesisTestingParams {
  [key: string]: number;
  testFamily: number;
  tailType: number;
  alpha: number;
  sampleMean: number;
  nullMean: number;
  sampleStdDev: number;
  sampleSize: number;
  altMean: number;
  secondaryStat: number;
}

export const DEFAULT_HYPOTHESIS_TESTING_PARAMS: HypothesisTestingParams = {
  testFamily: 0,
  tailType: 1,
  alpha: 0.05,
  sampleMean: 0.0717,
  nullMean: 0,
  sampleStdDev: 0.1902,
  sampleSize: 44,
  altMean: 0.08,
  secondaryStat: 0.3102,
};

export interface DensityPoint {
  x: number;
  h0: number;
  hA: number;
}

export interface PowerSensitivityGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface ContingencyTableResult {
  rowLabels: string[];
  colLabels: string[];
  observed: number[][];
  expected: number[][];
  stdResiduals: number[][];
  rowTotals: number[];
  colTotals: number[];
  grandTotal: number;
  df: number;
  chiSquare: number;
  criticalValue: number;
  pValue: number;
  rejectNull: boolean;
  alpha: number;
}

export interface SingleTestResult {
  family: TestFamily;
  familyLabel: string;
  distribution: DistributionKind;
  tailType: TailType;
  testStatistic: number;
  statSymbol: string;
  df1: number;
  df2: number | null;
  criticalLow: number | null;
  criticalHigh: number | null;
  pValue: number;
  rejectNull: boolean;
  alpha: number;
  beta: number;
  power: number;
  ncp: number;
  effectSize: number;
  standardError: number | null;
}

export interface TwoMeansTResult extends SingleTestResult {
  pooled: {
    variance: number;
    se: number;
    df: number;
    tStat: number;
    pValue: number;
    criticalLow: number | null;
    criticalHigh: number | null;
    rejectNull: boolean;
  };
  unpooled: {
    se: number;
    df: number;
    tStat: number;
    pValue: number;
    criticalLow: number | null;
    criticalHigh: number | null;
    rejectNull: boolean;
  };
}

export interface SpearmanResult {
  rs: number;
  sumDSquared: number;
  n: number;
  df: number;
  tStat: number;
  pValueTwoTail: number;
}

export interface HypothesisTestComputed extends SingleTestResult {
  h0Curve: DensityPoint[];
  hACurve: DensityPoint[];
  xDomain: [number, number];
  yMax: number;
  powerGrid: PowerSensitivityGrid;
  contingencyTable: ContingencyTableResult | null;
  twoMeansDetail: TwoMeansTResult | null;
  spearmanSample: SpearmanResult | null;
  effectLabel: string;
  decisionLabel: string;
  secondaryContextLabel: string;
  altScale: number;
}

/**
 * Default 2027 CFA Vol 1 LM 7 (Exhibits 33–36, PDF pp. 377–380)
 * 3×3 ETF Size vs Investment Style contingency table (N = 1,594).
 */
export const ETF_CONTINGENCY_ROW_LABELS = ['Value', 'Growth', 'Blend'];
export const ETF_CONTINGENCY_COL_LABELS = ['Small', 'Medium', 'Large'];
export const ETF_CONTINGENCY_OBSERVED: number[][] = [
  [50, 110, 343],
  [42, 122, 202],
  [56, 149, 520],
];

const CURVE_SAMPLES = 180;
const POWER_GRID_STEPS = 18;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeAlpha(alpha: number): number {
  return clamp(finiteOr(alpha, 0.05), 0.001, 0.25);
}

function sanitizeTail(tailType: number): TailType {
  const rounded = Math.round(finiteOr(tailType, 1));
  if (rounded === 0 || rounded === 2) return rounded;
  return 1;
}

function sanitizeFamily(testFamily: number): TestFamily {
  const rounded = Math.round(finiteOr(testFamily, 0));
  return clamp(rounded, 0, 6) as TestFamily;
}

function sanitizeSampleSize(n: number, minN = 3): number {
  return Math.max(minN, Math.round(finiteOr(n, 44)));
}

function computeTCritical(alpha: number, df: number, tailType: TailType): {
  criticalLow: number | null;
  criticalHigh: number | null;
} {
  if (tailType === 0) {
    const c = studentTInvCdf(1 - alpha / 2, df);
    return { criticalLow: -c, criticalHigh: c };
  }
  if (tailType === 2) {
    return { criticalLow: studentTInvCdf(alpha, df), criticalHigh: null };
  }
  return { criticalLow: null, criticalHigh: studentTInvCdf(1 - alpha, df) };
}

function computeTPValue(stat: number, df: number, tailType: TailType): number {
  const cdf = studentTCdf(stat, df);
  if (tailType === 1) return clamp(1 - cdf, 0, 1);
  if (tailType === 2) return clamp(cdf, 0, 1);
  return clamp(2 * (1 - studentTCdf(Math.abs(stat), df)), 0, 1);
}

function computeTPower(
  critLow: number | null,
  critHigh: number | null,
  df: number,
  tailType: TailType,
  ncp: number,
): { beta: number; power: number } {
  let beta = 0;
  if (tailType === 1 && critHigh !== null) {
    beta = studentTCdf(critHigh - ncp, df);
  } else if (tailType === 2 && critLow !== null) {
    beta = 1 - studentTCdf(critLow - ncp, df);
  } else if (critLow !== null && critHigh !== null) {
    beta = studentTCdf(critHigh - ncp, df) - studentTCdf(critLow - ncp, df);
  }
  const safeBeta = clamp(beta, 0, 1);
  return { beta: safeBeta, power: clamp(1 - safeBeta, 0, 1) };
}

function isRejected(stat: number, critLow: number | null, critHigh: number | null): boolean {
  if (critLow !== null && stat <= critLow) return true;
  if (critHigh !== null && stat >= critHigh) return true;
  return false;
}

/**
 * 0: Single-mean t-test (df = n - 1).
 */
export function computeSingleMeanT(input: {
  sampleMean: number;
  nullMean: number;
  sampleStdDev: number;
  sampleSize: number;
  alpha?: number;
  tailType?: TailType | number;
  altMean?: number;
}): SingleTestResult {
  const sampleMean = finiteOr(input.sampleMean, 0);
  const nullMean = finiteOr(input.nullMean, 0);
  const s = Math.max(1e-6, Math.abs(finiteOr(input.sampleStdDev, 0.1)));
  const n = sanitizeSampleSize(input.sampleSize, 2);
  const alpha = sanitizeAlpha(input.alpha ?? 0.05);
  const tailType = sanitizeTail(input.tailType ?? 1);
  const altMean = finiteOr(input.altMean ?? sampleMean, sampleMean);

  const df = n - 1;
  const se = s / Math.sqrt(n);
  const stat = (sampleMean - nullMean) / se;
  const ncp = (altMean - nullMean) / se;
  const { criticalLow, criticalHigh } = computeTCritical(alpha, df, tailType);
  const pValue = computeTPValue(stat, df, tailType);
  const { beta, power } = computeTPower(criticalLow, criticalHigh, df, tailType, ncp);

  return {
    family: 0,
    familyLabel: 'Single mean t-test',
    distribution: 't',
    tailType,
    testStatistic: stat,
    statSymbol: 't',
    df1: df,
    df2: null,
    criticalLow,
    criticalHigh,
    pValue,
    rejectNull: isRejected(stat, criticalLow, criticalHigh),
    alpha,
    beta,
    power,
    ncp,
    effectSize: altMean - nullMean,
    standardError: se,
  };
}

/**
 * 1: Single-variance χ² test (df = n - 1).
 */
export function computeSingleVarianceChi2(input: {
  sampleStdDev: number;
  nullStdDev: number;
  sampleSize: number;
  alpha?: number;
  tailType?: TailType | number;
  altStdDev?: number;
}): SingleTestResult {
  const s = Math.max(1e-6, Math.abs(finiteOr(input.sampleStdDev, 0.2)));
  const sigma0 = Math.max(1e-6, Math.abs(finiteOr(input.nullStdDev, 0.15)));
  const n = sanitizeSampleSize(input.sampleSize, 2);
  const alpha = sanitizeAlpha(input.alpha ?? 0.05);
  const tailType = sanitizeTail(input.tailType ?? 1);
  const sigma1 = Math.max(1e-6, Math.abs(finiteOr(input.altStdDev ?? s, s)));

  const df = n - 1;
  const stat = (df * s * s) / (sigma0 * sigma0);
  const scale = clamp((sigma1 * sigma1) / (sigma0 * sigma0), 0.05, 20);

  let criticalLow: number | null = null;
  let criticalHigh: number | null = null;
  if (tailType === 0) {
    criticalLow = chiSquareInvCdf(alpha / 2, df);
    criticalHigh = chiSquareInvCdf(1 - alpha / 2, df);
  } else if (tailType === 2) {
    criticalLow = chiSquareInvCdf(alpha, df);
  } else {
    criticalHigh = chiSquareInvCdf(1 - alpha, df);
  }

  const cdf = chiSquareCdf(stat, df);
  const pValue =
    tailType === 1
      ? clamp(1 - cdf, 0, 1)
      : tailType === 2
        ? clamp(cdf, 0, 1)
        : clamp(2 * Math.min(cdf, 1 - cdf), 0, 1);

  let beta = 0;
  if (tailType === 1 && criticalHigh !== null) {
    beta = chiSquareCdf(criticalHigh / scale, df);
  } else if (tailType === 2 && criticalLow !== null) {
    beta = 1 - chiSquareCdf(criticalLow / scale, df);
  } else if (criticalLow !== null && criticalHigh !== null) {
    beta = chiSquareCdf(criticalHigh / scale, df) - chiSquareCdf(criticalLow / scale, df);
  }
  const safeBeta = clamp(beta, 0, 1);

  return {
    family: 1,
    familyLabel: 'Single variance χ² test',
    distribution: 'chi2',
    tailType,
    testStatistic: stat,
    statSymbol: 'χ²',
    df1: df,
    df2: null,
    criticalLow,
    criticalHigh,
    pValue,
    rejectNull: isRejected(stat, criticalLow, criticalHigh),
    alpha,
    beta: safeBeta,
    power: clamp(1 - safeBeta, 0, 1),
    ncp: scale,
    effectSize: sigma1 - sigma0,
    standardError: null,
  };
}

/**
 * 2: Two independent means t-test (computes both pooled and Welch unpooled).
 */
export function computeTwoMeansT(input: {
  mean1: number;
  mean2: number;
  nullDiff?: number;
  stdDev1: number;
  stdDev2: number;
  n1: number;
  n2: number;
  alpha?: number;
  tailType?: TailType | number;
  altDiff?: number;
  usePooled?: boolean;
}): TwoMeansTResult {
  const mean1 = finiteOr(input.mean1, 0);
  const mean2 = finiteOr(input.mean2, 0);
  const nullDiff = finiteOr(input.nullDiff ?? 0, 0);
  const s1 = Math.max(1e-6, Math.abs(finiteOr(input.stdDev1, 0.2)));
  const s2 = Math.max(1e-6, Math.abs(finiteOr(input.stdDev2, 0.2)));
  const n1 = sanitizeSampleSize(input.n1, 2);
  const n2 = sanitizeSampleSize(input.n2, 2);
  const alpha = sanitizeAlpha(input.alpha ?? 0.05);
  const tailType = sanitizeTail(input.tailType ?? 0);
  const diff = mean1 - mean2;
  const altDiff = finiteOr(input.altDiff ?? diff, diff);
  const usePooled = input.usePooled ?? true;

  // Pooled variance estimator
  const dfPooled = n1 + n2 - 2;
  const sp2 = ((n1 - 1) * s1 * s1 + (n2 - 1) * s2 * s2) / dfPooled;
  const sePooled = Math.sqrt(Math.max(1e-12, sp2 * (1 / n1 + 1 / n2)));
  const tPooled = (diff - nullDiff) / sePooled;
  const critPooled = computeTCritical(alpha, dfPooled, tailType);
  const pPooled = computeTPValue(tPooled, dfPooled, tailType);

  // Welch unpooled estimator
  const v1 = (s1 * s1) / n1;
  const v2 = (s2 * s2) / n2;
  const seUnpooled = Math.sqrt(Math.max(1e-12, v1 + v2));
  const denom = (v1 * v1) / Math.max(1, n1 - 1) + (v2 * v2) / Math.max(1, n2 - 1);
  const dfWelch = denom > 0 ? Math.max(1, Math.floor(((v1 + v2) * (v1 + v2)) / denom)) : dfPooled;
  const tUnpooled = (diff - nullDiff) / seUnpooled;
  const critUnpooled = computeTCritical(alpha, dfWelch, tailType);
  const pUnpooled = computeTPValue(tUnpooled, dfWelch, tailType);

  const activeDf = usePooled ? dfPooled : dfWelch;
  const activeSe = usePooled ? sePooled : seUnpooled;
  const activeStat = usePooled ? tPooled : tUnpooled;
  const activeCrit = usePooled ? critPooled : critUnpooled;
  const activeP = usePooled ? pPooled : pUnpooled;
  const ncp = (altDiff - nullDiff) / activeSe;
  const { beta, power } = computeTPower(
    activeCrit.criticalLow,
    activeCrit.criticalHigh,
    activeDf,
    tailType,
    ncp,
  );

  return {
    family: 2,
    familyLabel: usePooled ? 'Two means t-test (pooled)' : 'Two means t-test (Welch)',
    distribution: 't',
    tailType,
    testStatistic: activeStat,
    statSymbol: 't',
    df1: activeDf,
    df2: null,
    criticalLow: activeCrit.criticalLow,
    criticalHigh: activeCrit.criticalHigh,
    pValue: activeP,
    rejectNull: isRejected(activeStat, activeCrit.criticalLow, activeCrit.criticalHigh),
    alpha,
    beta,
    power,
    ncp,
    effectSize: altDiff - nullDiff,
    standardError: activeSe,
    pooled: {
      variance: sp2,
      se: sePooled,
      df: dfPooled,
      tStat: tPooled,
      pValue: pPooled,
      criticalLow: critPooled.criticalLow,
      criticalHigh: critPooled.criticalHigh,
      rejectNull: isRejected(tPooled, critPooled.criticalLow, critPooled.criticalHigh),
    },
    unpooled: {
      se: seUnpooled,
      df: dfWelch,
      tStat: tUnpooled,
      pValue: pUnpooled,
      criticalLow: critUnpooled.criticalLow,
      criticalHigh: critUnpooled.criticalHigh,
      rejectNull: isRejected(tUnpooled, critUnpooled.criticalLow, critUnpooled.criticalHigh),
    },
  };
}

/**
 * 3: Two-variance F-test (df1 = n1 - 1, df2 = n2 - 1).
 */
export function computeTwoVariancesF(input: {
  variance1: number;
  variance2: number;
  n1: number;
  n2: number;
  alpha?: number;
  tailType?: TailType | number;
  altRatio?: number;
}): SingleTestResult {
  const var1 = Math.max(1e-10, Math.abs(finiteOr(input.variance1, 0.0456)));
  const var2 = Math.max(1e-10, Math.abs(finiteOr(input.variance2, 0.0362)));
  const df1 = Math.max(1, sanitizeSampleSize(input.n1, 2) - 1);
  const df2 = Math.max(1, sanitizeSampleSize(input.n2, 2) - 1);
  const alpha = sanitizeAlpha(input.alpha ?? 0.05);
  const tailType = sanitizeTail(input.tailType ?? 1);
  const stat = var1 / var2;
  const altRatio = clamp(finiteOr(input.altRatio ?? stat, stat), 0.1, 10);

  let criticalLow: number | null = null;
  let criticalHigh: number | null = null;
  if (tailType === 0) {
    criticalLow = fDistInvCdf(alpha / 2, df1, df2);
    criticalHigh = fDistInvCdf(1 - alpha / 2, df1, df2);
  } else if (tailType === 2) {
    criticalLow = fDistInvCdf(alpha, df1, df2);
  } else {
    criticalHigh = fDistInvCdf(1 - alpha, df1, df2);
  }

  const cdf = fDistCdf(stat, df1, df2);
  const pValue =
    tailType === 1
      ? clamp(1 - cdf, 0, 1)
      : tailType === 2
        ? clamp(cdf, 0, 1)
        : clamp(2 * Math.min(cdf, 1 - cdf), 0, 1);

  let beta = 0;
  if (tailType === 1 && criticalHigh !== null) {
    beta = fDistCdf(criticalHigh / altRatio, df1, df2);
  } else if (tailType === 2 && criticalLow !== null) {
    beta = 1 - fDistCdf(criticalLow / altRatio, df1, df2);
  } else if (criticalLow !== null && criticalHigh !== null) {
    beta = fDistCdf(criticalHigh / altRatio, df1, df2) - fDistCdf(criticalLow / altRatio, df1, df2);
  }
  const safeBeta = clamp(beta, 0, 1);

  return {
    family: 3,
    familyLabel: 'Two variances F-test',
    distribution: 'f',
    tailType,
    testStatistic: stat,
    statSymbol: 'F',
    df1,
    df2,
    criticalLow,
    criticalHigh,
    pValue,
    rejectNull: isRejected(stat, criticalLow, criticalHigh),
    alpha,
    beta: safeBeta,
    power: clamp(1 - safeBeta, 0, 1),
    ncp: altRatio,
    effectSize: altRatio - 1,
    standardError: null,
  };
}

/**
 * 4: Paired differences t-test (df = n - 1).
 */
export function computePairedT(input: {
  meanDiff: number;
  nullDiff?: number;
  stdDiff: number;
  sampleSize: number;
  alpha?: number;
  tailType?: TailType | number;
  altDiff?: number;
}): SingleTestResult {
  const base = computeSingleMeanT({
    sampleMean: input.meanDiff,
    nullMean: input.nullDiff ?? 0,
    sampleStdDev: input.stdDiff,
    sampleSize: input.sampleSize,
    alpha: input.alpha,
    tailType: input.tailType ?? 0,
    altMean: input.altDiff,
  });

  return {
    ...base,
    family: 4,
    familyLabel: 'Paired differences t-test',
  };
}

/**
 * 5a: Pearson correlation t-test (H0: ρ = 0, df = n - 2).
 */
export function computeCorrelationT(input: {
  r: number;
  sampleSize: number;
  alpha?: number;
  tailType?: TailType | number;
  altR?: number;
}): SingleTestResult {
  const r = clamp(finiteOr(input.r, 0), -0.9999, 0.9999);
  const altR = clamp(finiteOr(input.altR ?? r, r), -0.9999, 0.9999);
  const n = sanitizeSampleSize(input.sampleSize, 3);
  const alpha = sanitizeAlpha(input.alpha ?? 0.05);
  const tailType = sanitizeTail(input.tailType ?? 0);

  const df = n - 2;
  const stat = (r * Math.sqrt(df)) / Math.sqrt(Math.max(1e-12, 1 - r * r));
  const ncp = (altR * Math.sqrt(df)) / Math.sqrt(Math.max(1e-12, 1 - altR * altR));
  const { criticalLow, criticalHigh } = computeTCritical(alpha, df, tailType);
  const pValue = computeTPValue(stat, df, tailType);
  const { beta, power } = computeTPower(criticalLow, criticalHigh, df, tailType, ncp);

  return {
    family: 5,
    familyLabel: 'Correlation t-test',
    distribution: 't',
    tailType,
    testStatistic: stat,
    statSymbol: 't',
    df1: df,
    df2: null,
    criticalLow,
    criticalHigh,
    pValue,
    rejectNull: isRejected(stat, criticalLow, criticalHigh),
    alpha,
    beta,
    power,
    ncp,
    effectSize: altR,
    standardError: Math.sqrt(Math.max(1e-12, 1 - r * r) / df),
  };
}

function assignAverageRanks(values: number[]): number[] {
  const indexed = values.map((v, idx) => ({ v, idx }));
  indexed.sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1]!.v === indexed[i]!.v) {
      j++;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k]!.idx] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

/**
 * 5b: Spearman rank correlation coefficient r_s = 1 - 6 Σd_i² / (n(n² - 1)).
 * Accepts raw observations or pre-ranked arrays of equal length (n >= 3).
 */
export function computeSpearmanRankCorr(x: number[], y: number[]): SpearmanResult {
  const n = Math.min(x.length, y.length);
  if (n < 3) {
    return { rs: 0, sumDSquared: 0, n, df: Math.max(1, n - 2), tStat: 0, pValueTwoTail: 1 };
  }
  const rx = assignAverageRanks(x.slice(0, n).map((v) => finiteOr(v, 0)));
  const ry = assignAverageRanks(y.slice(0, n).map((v) => finiteOr(v, 0)));

  let sumD2 = 0;
  for (let i = 0; i < n; i++) {
    const d = rx[i]! - ry[i]!;
    sumD2 += d * d;
  }

  const rs = clamp(1 - (6 * sumD2) / (n * (n * n - 1)), -1, 1);
  const df = n - 2;
  const rClamped = clamp(rs, -0.9999, 0.9999);
  const tStat = (rClamped * Math.sqrt(df)) / Math.sqrt(Math.max(1e-12, 1 - rClamped * rClamped));
  const pValueTwoTail = computeTPValue(tStat, df, 0);

  return { rs, sumDSquared: sumD2, n, df, tStat, pValueTwoTail };
}

/**
 * 6: Chi-square test of independence with expected counts and standardized residuals.
 */
export function computeChiSquareIndependence(
  observed: number[][] = ETF_CONTINGENCY_OBSERVED,
  rowLabels: string[] = ETF_CONTINGENCY_ROW_LABELS,
  colLabels: string[] = ETF_CONTINGENCY_COL_LABELS,
  alphaInput = 0.05,
): ContingencyTableResult {
  const alpha = sanitizeAlpha(alphaInput);
  const rows = observed.length;
  const cols = observed[0]?.length ?? 0;

  const safeObs = observed.map((row) =>
    row.slice(0, cols).map((val) => Math.max(0, finiteOr(val, 0))),
  );
  const rowTotals = safeObs.map((row) => row.reduce((acc, v) => acc + v, 0));
  const colTotals = Array.from({ length: cols }, (_, c) =>
    safeObs.reduce((acc, row) => acc + (row[c] ?? 0), 0),
  );
  const grandTotal = rowTotals.reduce((acc, v) => acc + v, 0);

  const expected: number[][] = [];
  const stdResiduals: number[][] = [];
  let chiSquare = 0;

  for (let r = 0; r < rows; r++) {
    const expRow: number[] = [];
    const resRow: number[] = [];
    for (let c = 0; c < cols; c++) {
      const obs = safeObs[r]![c]!;
      const exp = grandTotal > 0 ? (rowTotals[r]! * colTotals[c]!) / grandTotal : 0;
      expRow.push(exp);
      if (exp > 0) {
        const resid = (obs - exp) / Math.sqrt(exp);
        resRow.push(resid);
        chiSquare += resid * resid;
      } else {
        resRow.push(0);
      }
    }
    expected.push(expRow);
    stdResiduals.push(resRow);
  }

  const df = Math.max(1, (rows - 1) * (cols - 1));
  const criticalValue = chiSquareInvCdf(1 - alpha, df);
  const pValue = clamp(1 - chiSquareCdf(chiSquare, df), 0, 1);

  return {
    rowLabels: rowLabels.slice(0, rows),
    colLabels: colLabels.slice(0, cols),
    observed: safeObs,
    expected,
    stdResiduals,
    rowTotals,
    colTotals,
    grandTotal,
    df,
    chiSquare,
    criticalValue,
    pValue,
    rejectNull: chiSquare >= criticalValue,
    alpha,
  };
}

function buildCurves(result: SingleTestResult, altScale: number): {
  h0Curve: DensityPoint[];
  hACurve: DensityPoint[];
  xDomain: [number, number];
  yMax: number;
} {
  let xMin: number;
  let xMax: number;

  if (result.distribution === 't') {
    const df = result.df1;
    const spread = Math.max(4, Math.abs(studentTInvCdf(0.997, df)));
    const focusMin = Math.min(-spread, result.testStatistic - 1.2, result.ncp - spread * 0.85);
    const focusMax = Math.max(spread, result.testStatistic + 1.2, result.ncp + spread * 0.85);
    xMin = Math.max(-20, focusMin);
    xMax = Math.min(20, focusMax);
    if (result.testStatistic > xMax) xMax = result.testStatistic + 1;
    if (result.testStatistic < xMin) xMin = result.testStatistic - 1;
  } else if (result.distribution === 'chi2') {
    const df = result.df1;
    const qHi = chiSquareInvCdf(0.995, df);
    const qAltHi = chiSquareInvCdf(0.99, df) * altScale;
    xMin = 0;
    xMax = Math.max(qHi, qAltHi, result.testStatistic * 1.15, (result.criticalHigh ?? 0) * 1.25, 4);
    xMax = Math.min(xMax, Math.max(df * 4, result.testStatistic * 1.2, 60));
  } else {
    const df1 = result.df1;
    const df2 = result.df2 ?? df1;
    const qHi = fDistInvCdf(0.99, df1, df2);
    xMin = 0.01;
    xMax = Math.max(qHi, qHi * altScale, result.testStatistic * 1.2, (result.criticalHigh ?? 0) * 1.25, 2.5);
    xMax = Math.min(xMax, Math.max(6, result.testStatistic * 1.25));
  }

  const step = (xMax - xMin) / (CURVE_SAMPLES - 1);
  const h0Curve: DensityPoint[] = [];
  const hACurve: DensityPoint[] = [];
  let yMax = 0;

  for (let i = 0; i < CURVE_SAMPLES; i++) {
    const x = xMin + i * step;
    let h0 = 0;
    let hA = 0;

    if (result.distribution === 't') {
      h0 = studentTPdf(x, result.df1);
      hA = studentTPdf(x - result.ncp, result.df1);
    } else if (result.distribution === 'chi2') {
      h0 = chiSquarePdf(x, result.df1);
      hA = altScale > 0 ? chiSquarePdf(x / altScale, result.df1) / altScale : h0;
    } else {
      const df2 = result.df2 ?? result.df1;
      h0 = fDistPdf(x, result.df1, df2);
      hA = altScale > 0 ? fDistPdf(x / altScale, result.df1, df2) / altScale : h0;
    }

    const safeH0 = Number.isFinite(h0) ? Math.max(0, h0) : 0;
    const safeHA = Number.isFinite(hA) ? Math.max(0, hA) : 0;
    if (safeH0 > yMax) yMax = safeH0;
    if (safeHA > yMax) yMax = safeHA;

    h0Curve.push({ x, h0: safeH0, hA: safeHA });
    hACurve.push({ x, h0: safeH0, hA: safeHA });
  }

  return {
    h0Curve,
    hACurve,
    xDomain: [xMin, xMax],
    yMax: Math.max(0.05, yMax * 1.16),
  };
}

export function buildPowerGrid(
  params: HypothesisTestingParams,
  result: SingleTestResult,
  contingency: ContingencyTableResult | null,
  gridSize = POWER_GRID_STEPS,
): PowerSensitivityGrid {
  // For χ² Independence (family 6), expose the 3×3 ETF standardized residuals directly in Heatmap2D
  if (result.family === 6 && contingency) {
    const cols = contingency.colLabels.length;
    const rows = contingency.rowLabels.length;
    // Reverse row order so row 0 ('Value') renders at the top of Heatmap2D (higher y = top)
    const values: Array<Array<number | null>> = [];
    let maxAbs = 1;
    for (let yIdx = 0; yIdx < rows; yIdx++) {
      const srcRow = rows - 1 - yIdx;
      const row = contingency.stdResiduals[srcRow]!.map((v) => {
        if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
        return v;
      });
      values.push(row);
    }
    const bound = Math.max(2.5, Math.ceil(maxAbs * 10) / 10);
    return {
      xValues: Array.from({ length: cols }, (_, i) => i),
      yValues: Array.from({ length: rows }, (_, i) => i),
      values,
      minVal: -bound,
      clampedMaxVal: bound,
    };
  }

  const steps = Math.max(6, Math.min(48, Math.round(gridSize)));
  const s = Math.max(1e-4, Math.abs(finiteOr(params.sampleStdDev, 0.1902)));
  const alpha = sanitizeAlpha(params.alpha);
  const tailType = sanitizeTail(params.tailType);

  const effectMax =
    result.family === 5
      ? 0.65
      : result.family === 1 || result.family === 3
        ? 0.16
        : clamp(Math.max(0.12, Math.abs(result.effectSize) * 1.8), 0.1, 0.25);

  const xValues = Array.from(
    { length: steps },
    (_, i) => (effectMax * i) / (steps - 1),
  );
  const nMin = 10;
  const nMax = 200;
  const yValues = Array.from(
    { length: steps },
    (_, i) => Math.round(nMin + ((nMax - nMin) * i) / (steps - 1)),
  );

  const sigma0ForChi2 = Math.max(
    0.005,
    Math.abs(finiteOr(params.secondaryStat, 0.15)) > 0.005
      ? Math.abs(finiteOr(params.secondaryStat, 0.15))
      : 0.15,
  );

  // Precompute critical cutoffs ONCE per sample-size row (eliminates ~24x redundant inverse-CDF solves)
  const values: Array<Array<number | null>> = yValues.map((nVal) => {
    if (result.family === 5) {
      const df = Math.max(1, nVal - 2);
      const { criticalLow, criticalHigh } = computeTCritical(alpha, df, tailType);
      return xValues.map((eff) => {
        const r = clamp(eff, -0.9999, 0.9999);
        const ncp = (r * Math.sqrt(df)) / Math.sqrt(Math.max(1e-12, 1 - r * r));
        return computeTPower(criticalLow, criticalHigh, df, tailType, ncp).power;
      });
    }
    if (result.family === 1) {
      const df = Math.max(1, nVal - 1);
      const critLow =
        tailType === 0
          ? chiSquareInvCdf(alpha / 2, df)
          : tailType === 2
            ? chiSquareInvCdf(alpha, df)
            : null;
      const critHigh =
        tailType === 0
          ? chiSquareInvCdf(1 - alpha / 2, df)
          : tailType === 1
            ? chiSquareInvCdf(1 - alpha, df)
            : null;
      return xValues.map((eff) => {
        const sigma1 = sigma0ForChi2 + eff;
        const scale = clamp((sigma1 * sigma1) / (sigma0ForChi2 * sigma0ForChi2), 0.05, 20);
        let beta = 0;
        if (tailType === 1 && critHigh !== null) {
          beta = chiSquareCdf(critHigh / scale, df);
        } else if (tailType === 2 && critLow !== null) {
          beta = 1 - chiSquareCdf(critLow / scale, df);
        } else if (critLow !== null && critHigh !== null) {
          beta = chiSquareCdf(critHigh / scale, df) - chiSquareCdf(critLow / scale, df);
        }
        return clamp(1 - clamp(beta, 0, 1), 0, 1);
      });
    }
    if (result.family === 3) {
      const df = Math.max(1, nVal - 1);
      const critLow =
        tailType === 0
          ? fDistInvCdf(alpha / 2, df, df)
          : tailType === 2
            ? fDistInvCdf(alpha, df, df)
            : null;
      const critHigh =
        tailType === 0
          ? fDistInvCdf(1 - alpha / 2, df, df)
          : tailType === 1
            ? fDistInvCdf(1 - alpha, df, df)
            : null;
      return xValues.map((eff) => {
        const ratio = clamp(1 + eff * 6, 0.1, 10);
        let beta = 0;
        if (tailType === 1 && critHigh !== null) {
          beta = fDistCdf(critHigh / ratio, df, df);
        } else if (tailType === 2 && critLow !== null) {
          beta = 1 - fDistCdf(critLow / ratio, df, df);
        } else if (critLow !== null && critHigh !== null) {
          beta = fDistCdf(critHigh / ratio, df, df) - fDistCdf(critLow / ratio, df, df);
        }
        return clamp(1 - clamp(beta, 0, 1), 0, 1);
      });
    }

    const df = Math.max(1, nVal - 1);
    const se = s / Math.sqrt(nVal);
    const { criticalLow, criticalHigh } = computeTCritical(alpha, df, tailType);
    return xValues.map((eff) => {
      const ncp = eff / se;
      return computeTPower(criticalLow, criticalHigh, df, tailType, ncp).power;
    });
  });

  return {
    xValues,
    yValues,
    values,
    minVal: 0,
    clampedMaxVal: 1,
  };
}

export function computeHypothesisPowerGrid(
  params: HypothesisTestingParams,
  gridSize = 28,
): PowerSensitivityGrid {
  const computed = computeHypothesisTest(params);
  return buildPowerGrid(params, computed, computed.contingencyTable, gridSize);
}

/**
 * Unified calculator consumed by the CharterPlot visualizer definition.
 */
export function computeHypothesisTest(
  rawParams: HypothesisTestingParams,
): HypothesisTestComputed {
  const params: HypothesisTestingParams = {
    ...DEFAULT_HYPOTHESIS_TESTING_PARAMS,
    ...rawParams,
  };
  const family = sanitizeFamily(params.testFamily);
  const tailType = sanitizeTail(params.tailType);
  const alpha = sanitizeAlpha(params.alpha);
  const sampleMean = finiteOr(params.sampleMean, DEFAULT_HYPOTHESIS_TESTING_PARAMS.sampleMean);
  const nullMean = finiteOr(params.nullMean, DEFAULT_HYPOTHESIS_TESTING_PARAMS.nullMean);
  const sampleStdDev = Math.max(0.001, Math.abs(finiteOr(params.sampleStdDev, DEFAULT_HYPOTHESIS_TESTING_PARAMS.sampleStdDev)));
  const sampleSize = sanitizeSampleSize(params.sampleSize, 3);
  const altMean = finiteOr(params.altMean, DEFAULT_HYPOTHESIS_TESTING_PARAMS.altMean);
  const secondaryStat = finiteOr(params.secondaryStat, DEFAULT_HYPOTHESIS_TESTING_PARAMS.secondaryStat);

  let result: SingleTestResult;
  let contingencyTable: ContingencyTableResult | null = null;
  let twoMeansDetail: TwoMeansTResult | null = null;
  let spearmanSample: SpearmanResult | null = null;
  let altScale = 1;
  let effectLabel = 'Effect |μ₁ − μ₀|';
  let secondaryContextLabel = 'Aux parameter (s₂ / σ₀ / r)';

  switch (family) {
    case 1: {
      const sigma0 = Math.max(0.005, Math.abs(secondaryStat) > 0.005 ? Math.abs(secondaryStat) : 0.15);
      const altSigma = Math.max(0.005, Math.abs(altMean) > 0.005 ? Math.abs(altMean) : sampleStdDev);
      result = computeSingleVarianceChi2({
        sampleStdDev,
        nullStdDev: sigma0,
        sampleSize,
        alpha,
        tailType,
        altStdDev: altSigma,
      });
      altScale = result.ncp;
      effectLabel = 'σ₁ vs σ₀';
      secondaryContextLabel = `σ₀ = ${(sigma0 * 100).toFixed(2)}%`;
      break;
    }
    case 2: {
      const s2 = Math.max(0.005, Math.abs(secondaryStat) > 0.005 ? Math.abs(secondaryStat) : sampleStdDev);
      twoMeansDetail = computeTwoMeansT({
        mean1: sampleMean,
        mean2: nullMean,
        nullDiff: 0,
        stdDev1: sampleStdDev,
        stdDev2: s2,
        n1: sampleSize,
        n2: sampleSize,
        alpha,
        tailType,
        altDiff: altMean - nullMean,
        usePooled: true,
      });
      result = twoMeansDetail;
      effectLabel = 'Effect |μ₁ − μ₂|';
      secondaryContextLabel = `s₂ = ${(s2 * 100).toFixed(2)}%`;
      break;
    }
    case 3: {
      const s2 = Math.max(0.005, Math.abs(secondaryStat) > 0.005 ? Math.abs(secondaryStat) : 0.1903);
      const var1 = sampleStdDev * sampleStdDev;
      const var2 = s2 * s2;
      const altRatio = clamp(var1 / var2, 0.25, 6);
      result = computeTwoVariancesF({
        variance1: var1,
        variance2: var2,
        n1: sampleSize,
        n2: sampleSize,
        alpha,
        tailType,
        altRatio,
      });
      altScale = result.ncp;
      effectLabel = 'Variance ratio σ₁²/σ₂²';
      secondaryContextLabel = `s₂ = ${(s2 * 100).toFixed(2)}% (s₂² = ${var2.toFixed(4)})`;
      break;
    }
    case 4: {
      result = computePairedT({
        meanDiff: sampleMean,
        nullDiff: nullMean,
        stdDiff: sampleStdDev,
        sampleSize,
        alpha,
        tailType,
        altDiff: altMean,
      });
      effectLabel = 'Mean diff |d̄₁ − μ₀|';
      secondaryContextLabel = `Paired s_d = ${(sampleStdDev * 100).toFixed(2)}%`;
      break;
    }
    case 5: {
      const r = clamp(secondaryStat, -0.999, 0.999);
      const altR = clamp(altMean === 0 ? r : altMean, -0.999, 0.999);
      result = computeCorrelationT({
        r,
        sampleSize,
        alpha,
        tailType,
        altR,
      });
      spearmanSample = computeSpearmanRankCorr(
        [1, 2, 3, 4, 5, 6],
        [1, 3, 2, 5, 4, 6],
      );
      effectLabel = 'Correlation |ρ₁|';
      secondaryContextLabel = `Sample r = ${r.toFixed(4)}`;
      break;
    }
    case 6: {
      contingencyTable = computeChiSquareIndependence(
        ETF_CONTINGENCY_OBSERVED,
        ETF_CONTINGENCY_ROW_LABELS,
        ETF_CONTINGENCY_COL_LABELS,
        alpha,
      );
      // Scale alternative slightly above 1 using altMean delta so H_A curve shows shifted power
      altScale = clamp(1 + Math.max(0, Math.abs(altMean - nullMean)) * 12, 1, 5);
      const beta = clamp(chiSquareCdf(contingencyTable.criticalValue / altScale, contingencyTable.df), 0, 1);
      result = {
        family: 6,
        familyLabel: 'χ² test of independence',
        distribution: 'chi2',
        tailType: 1,
        testStatistic: contingencyTable.chiSquare,
        statSymbol: 'χ²',
        df1: contingencyTable.df,
        df2: null,
        criticalLow: null,
        criticalHigh: contingencyTable.criticalValue,
        pValue: contingencyTable.pValue,
        rejectNull: contingencyTable.rejectNull,
        alpha,
        beta,
        power: clamp(1 - beta, 0, 1),
        ncp: altScale,
        effectSize: Math.sqrt(contingencyTable.chiSquare / Math.max(1, contingencyTable.grandTotal)),
        standardError: null,
      };
      effectLabel = 'Std residual (O − E)/√E';
      secondaryContextLabel = `N = ${contingencyTable.grandTotal} ETFs (3×3)`;
      break;
    }
    case 0:
    default: {
      result = computeSingleMeanT({
        sampleMean,
        nullMean,
        sampleStdDev,
        sampleSize,
        alpha,
        tailType,
        altMean,
      });
      effectLabel = 'Effect |μ₁ − μ₀|';
      secondaryContextLabel = `SE = ${((result.standardError ?? 0) * 100).toFixed(2)}%`;
      break;
    }
  }

  const { h0Curve, hACurve, xDomain, yMax } = buildCurves(result, altScale);
  const powerGrid = buildPowerGrid(params, result, contingencyTable);

  return {
    ...result,
    h0Curve,
    hACurve,
    xDomain,
    yMax,
    powerGrid,
    contingencyTable,
    twoMeansDetail,
    spearmanSample,
    effectLabel,
    decisionLabel: result.rejectNull ? 'Reject H₀' : 'Fail to reject H₀',
    secondaryContextLabel,
    altScale,
  };
}
