/**
 * Pure deterministic Simple Linear Regression, ANOVA, Prediction Intervals,
 * Log Functional Forms, and CAPM Beta engine for CFA Level I Volume 1 LM 10.
 *
 * Zero React, DOM, window, or Next.js dependencies.
 */

import { fDistCdf, studentTCdf, studentTInvCdf } from './distributions-core';

export type RegressionFunctionalForm = 0 | 1 | 2 | 3;
// 0 = Linear (Y vs X), 1 = Log-Lin (ln Y vs X), 2 = Lin-Log (Y vs ln X), 3 = Log-Log (ln Y vs ln X)

export type RegressionDatasetPreset = 0 | 1 | 2 | 3;
// 0 = GDP vs Inflation (n=20), 1 = Swiss Log-Lin (n=34), 2 = LVMH CAPM (n=104), 3 = Leverage & Outliers (n=18)

export interface SimpleLinearRegressionParams {
  datasetPreset: number;
  functionalForm: number;
  forecastX: number;
  alpha: number;
  nullSlope: number;
  outlierShift: number;
  [key: string]: number;
}

export const DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS: SimpleLinearRegressionParams = {
  datasetPreset: 0,
  functionalForm: 0,
  forecastX: 4.0,
  alpha: 0.05,
  nullSlope: 0.0,
  outlierShift: 0.0,
};

export interface RegressionPoint {
  x: number;
  y: number;
  label?: string;
}

export interface TransformedPoint {
  index: number;
  rawX: number;
  rawY: number;
  x: number;
  y: number;
  yHat: number;
  residual: number;
  leverage: number;
  isHighLeverage: boolean;
  label?: string;
}

export interface PredictionBandPoint {
  x: number;
  yHat: number;
  lower: number;
  upper: number;
  seForecast: number;
}

export interface HypothesisTestResult {
  estimate: number;
  hypothesized: number;
  se: number;
  df: number;
  tStat: number;
  tCrit: number;
  pValue: number;
  ciLower: number;
  ciUpper: number;
  rejectNull: boolean;
}

export interface OlsOptions {
  functionalForm?: RegressionFunctionalForm;
  forecastX?: number;
  alpha?: number;
  nullSlope?: number;
  nullIntercept?: number;
}

export interface OlsSummaryInput {
  n: number;
  xBar: number;
  yBar: number;
  sxy: number;
  sxx: number;
  sst: number;
  forecastX?: number;
  alpha?: number;
  nullSlope?: number;
  nullIntercept?: number;
}

export interface OlsResult {
  valid: boolean;
  n: number;
  df: number;
  functionalForm: RegressionFunctionalForm;
  droppedCount: number;
  xBar: number;
  yBar: number;
  sxx: number;
  sxy: number;
  sst: number;
  b1: number;
  b0: number;
  ssr: number;
  sse: number;
  r2: number;
  correlation: number;
  msr: number;
  mse: number;
  fStat: number;
  fPValue: number;
  see: number;
  seB1: number;
  tB1: number;
  pB1: number;
  ciB1: [number, number];
  rejectB1: boolean;
  seB0: number;
  tB0: number;
  pB0: number;
  ciB0: [number, number];
  rejectB0: boolean;
  tCrit: number;
  alpha: number;
  nullSlope: number;
  nullIntercept: number;
  forecastX: number;
  forecastXT: number;
  yHatF: number;
  sf: number;
  piLower: number;
  piUpper: number;
  backTransformedYHatF: number | null;
  backTransformedPiLower: number | null;
  backTransformedPiUpper: number | null;
  points: TransformedPoint[];
  bandPoints: PredictionBandPoint[];
  xDomain: [number, number];
  yDomain: [number, number];
  highLeverageIndex: number;
}

/**
 * Structurally compatible with SensitivityGrid2D in Heatmap2D.tsx while keeping
 * this module strictly free of React / UI imports.
 */
export interface SseGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // indexed as values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface DatasetMetadata {
  preset: RegressionDatasetPreset;
  name: string;
  xLabel: string;
  yLabel: string;
  xUnit: string;
  yUnit: string;
  outlierUnitScale: number;
  points: RegressionPoint[];
}

export interface SimpleLinearRegressionOutput {
  datasetName: string;
  xLabel: string;
  yLabel: string;
  transformedXLabel: string;
  transformedYLabel: string;
  xUnit: string;
  yUnit: string;
  outlierShiftApplied: number;
  ols: OlsResult;
  sseHeatmapGrid: SseGrid2D;
}

const EPS = 1e-12;

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFunctionalForm(raw: number): RegressionFunctionalForm {
  const rounded = Math.round(sanitizeFinite(raw, 0));
  if (rounded === 1 || rounded === 2 || rounded === 3) return rounded;
  return 0;
}

function sanitizeDatasetPreset(raw: number): RegressionDatasetPreset {
  const rounded = Math.round(sanitizeFinite(raw, 0));
  if (rounded === 1 || rounded === 2 || rounded === 3) return rounded;
  return 0;
}

function transformX(x: number, form: RegressionFunctionalForm): number {
  return form === 2 || form === 3 ? Math.log(x) : x;
}

function transformY(y: number, form: RegressionFunctionalForm): number {
  return form === 1 || form === 3 ? Math.log(y) : y;
}

function buildTransformedAxisLabels(
  xLabel: string,
  yLabel: string,
  form: RegressionFunctionalForm,
): { transformedXLabel: string; transformedYLabel: string } {
  switch (form) {
    case 1:
      return { transformedXLabel: xLabel, transformedYLabel: `ln(${yLabel})` };
    case 2:
      return { transformedXLabel: `ln(${xLabel})`, transformedYLabel: yLabel };
    case 3:
      return {
        transformedXLabel: `ln(${xLabel})`,
        transformedYLabel: `ln(${yLabel})`,
      };
    case 0:
    default:
      return { transformedXLabel: xLabel, transformedYLabel: yLabel };
  }
}

/**
 * Deterministic helper that builds an n-point (x, y) dataset reproducing exact
 * OLS summary moments (xBar, yBar, sxx, sxy, sst) via Gram-Schmidt orthogonalization.
 */
function buildExactOlsDataset(params: {
  n: number;
  rawX: readonly number[];
  rawR: readonly number[];
  xBar: number;
  yBar: number;
  sxx: number;
  sxy: number;
  sst: number;
  exponentiateY?: boolean;
  labelPrefix: string;
}): RegressionPoint[] {
  const { n, rawX, rawR, xBar, yBar, sxx, sxy, sst, exponentiateY = false, labelPrefix } = params;

  const meanRawX = rawX.reduce((acc, v) => acc + v, 0) / n;
  const centeredX = rawX.map((v) => v - meanRawX);
  const rawSxx = centeredX.reduce((acc, d) => acc + d * d, 0);
  const xScale = rawSxx > EPS ? Math.sqrt(sxx / rawSxx) : 0;
  const dx = centeredX.map((d) => d * xScale);
  const xs = dx.map((d) => xBar + d);

  const b1 = sxx > EPS ? sxy / sxx : 0;
  const b0 = yBar - b1 * xBar;
  const ssr = b1 * sxy;
  const sse = Math.max(0, sst - ssr);

  // Orthogonalize residual basis against constant vector and dx
  const meanRawR = rawR.reduce((acc, v) => acc + v, 0) / n;
  const rCentered = rawR.map((v) => v - meanRawR);
  const dotRX = rCentered.reduce((acc, r, i) => acc + r * (dx[i] ?? 0), 0);
  const proj = sxx > EPS ? dotRX / sxx : 0;
  const rOrtho = rCentered.map((r, i) => r - proj * (dx[i] ?? 0));
  const rawSse = rOrtho.reduce((acc, r) => acc + r * r, 0);
  const rScale = rawSse > EPS && sse > 0 ? Math.sqrt(sse / rawSse) : 0;

  return xs.map((x, i) => {
    const linY = b0 + b1 * x + (rOrtho[i] ?? 0) * rScale;
    return {
      x,
      y: exponentiateY ? Math.exp(linY) : linY,
      label: `${labelPrefix} ${i + 1}`,
    };
  });
}

/**
 * Deterministic sinusoidal residual pattern (zero RNG, smooth & realistic).
 */
function deterministicResidualPattern(n: number, phase = 0.7): number[] {
  return Array.from({ length: n }, (_, i) => {
    const u = i + 1;
    return Math.sin(u * 1.9 + phase) * 0.8 + Math.cos(u * 3.1 - phase) * 0.5;
  });
}

/**
 * Preset 0: Real GDP Growth vs Inflation (CFA V1 LM 10, Exhibits 2, 11, 13).
 * Exact summary stats: n=20, xBar=2.63, yBar=4.92, sxx=49.10, sxy=62.13, sst=122.37.
 * All (x, y) strictly positive so all 4 functional forms remain valid.
 */
const GDP_INFLATION_RAW_X = [
  0.5, 0.75, 0.95, 1.15, 1.4, 1.7, 1.9, 2.1, 2.3, 2.5,
  2.7, 2.9, 3.1, 3.4, 3.7, 4.0, 4.4, 4.8, 5.2, 5.8,
] as const;

const GDP_INFLATION_RAW_R = [
  1.1, 0.4, -0.5, 1.6, -0.3, 0.9, -1.7, 0.8, -0.8, 1.5,
  -1.9, 0.6, 1.2, -1.1, 0.7, -1.5, 1.9, -1.0, 0.5, -1.2,
] as const;

const DATASET_GDP_INFLATION: RegressionPoint[] = buildExactOlsDataset({
  n: 20,
  rawX: GDP_INFLATION_RAW_X,
  rawR: GDP_INFLATION_RAW_R,
  xBar: 2.63,
  yBar: 4.92,
  sxx: 49.1,
  sxy: 62.13,
  sst: 122.37,
  labelPrefix: 'Obs',
});

/**
 * Preset 1: Swiss Companies Log-Lin (CFA V1 LM 10, Exhibit 26).
 * Exact log-lin fit: ln(MktCap) = 0.5987 + 0.2951 * X, n=34, df=32,
 * SSR=102.9152, SSE=2.2152, SST=105.1304, s_e=0.2631, X_f=2 -> CHF 3.2835B.
 */
const SWISS_X_BAR = 11.5;
const SWISS_B0 = 0.5987;
const SWISS_B1 = 0.2951;
const SWISS_SSR = 102.9152;
const SWISS_SSE = 2.2152;
const SWISS_SXX = SWISS_SSR / (SWISS_B1 * SWISS_B1);
const SWISS_SXY = SWISS_B1 * SWISS_SXX;
const SWISS_Y_BAR = SWISS_B0 + SWISS_B1 * SWISS_X_BAR;

const SWISS_RAW_X = Array.from({ length: 34 }, (_, i) => {
  const t = i / 33;
  // Mild curvature spacing across positive revenue/scale factor
  return 1 + t * 18 + 0.45 * Math.sin(i * 1.1);
});

const DATASET_SWISS_LOG_LIN: RegressionPoint[] = buildExactOlsDataset({
  n: 34,
  rawX: SWISS_RAW_X,
  rawR: deterministicResidualPattern(34, 1.3),
  xBar: SWISS_X_BAR,
  yBar: SWISS_Y_BAR,
  sxx: SWISS_SXX,
  sxy: SWISS_SXY,
  sst: SWISS_SSR + SWISS_SSE,
  exponentiateY: true,
  labelPrefix: 'Co.',
});

/**
 * Preset 2: LVMH CAPM Beta Regression (CFA V1 LM 10, Exhibits 27 & 29).
 * Exact OLS fit: n=104, df=102, SSR=0.108622, SSE=0.041994, SST=0.150616,
 * b1=1.3684, seB1=0.08425, t=16.243.
 */
const LVMH_B1 = 1.3684;
const LVMH_SSR = 0.108622;
const LVMH_SST = 0.150616;
const LVMH_SXX = LVMH_SSR / (LVMH_B1 * LVMH_B1);
const LVMH_SXY = LVMH_B1 * LVMH_SXX;
const LVMH_X_BAR = 0.008;
const LVMH_Y_BAR = 0.0115;

const LVMH_RAW_X = Array.from({ length: 104 }, (_, i) => {
  // Realistic symmetric monthly excess market return spacing
  const u = (i - 51.5) / 51.5;
  return u * 0.042 + 0.008 * Math.sin(i * 0.73);
});

const DATASET_LVMH_CAPM: RegressionPoint[] = buildExactOlsDataset({
  n: 104,
  rawX: LVMH_RAW_X,
  rawR: deterministicResidualPattern(104, 0.4),
  xBar: LVMH_X_BAR,
  yBar: LVMH_Y_BAR,
  sxx: LVMH_SXX,
  sxy: LVMH_SXY,
  sst: LVMH_SST,
  labelPrefix: 'Mo.',
});

/**
 * Preset 3: Leverage & Outlier Sensitivity (n=18, strictly positive).
 * Clean linear core across X in [1.0, 5.2] plus one high-leverage observation at X = 8.2.
 */
const LEVERAGE_RAW_X = [
  1.0, 1.3, 1.5, 1.8, 2.0, 2.3, 2.5, 2.8, 3.0,
  3.3, 3.5, 3.8, 4.0, 4.3, 4.6, 4.9, 5.2, 8.2,
] as const;

const LEVERAGE_RAW_R = [
  0.3, -0.4, 0.2, 0.5, -0.3, -0.5, 0.4, -0.2, 0.1,
  0.6, -0.4, 0.3, -0.5, 0.2, -0.3, 0.4, -0.2, 0.0,
] as const;

const DATASET_LEVERAGE: RegressionPoint[] = LEVERAGE_RAW_X.map((x, i) => ({
  x,
  y: Math.max(0.5, 2.0 + 0.9 * x + (LEVERAGE_RAW_R[i] ?? 0)),
  label: i === LEVERAGE_RAW_X.length - 1 ? 'Leverage pt' : `Obs ${i + 1}`,
}));

export function getRegressionDataset(presetInput: number): DatasetMetadata {
  const preset = sanitizeDatasetPreset(presetInput);
  switch (preset) {
    case 1:
      return {
        preset: 1,
        name: 'Swiss companies (Log-Lin)',
        xLabel: 'Scale factor (X)',
        yLabel: 'Market cap (CHF B)',
        xUnit: '',
        yUnit: 'B',
        outlierUnitScale: 1,
        points: DATASET_SWISS_LOG_LIN,
      };
    case 2:
      return {
        preset: 2,
        name: 'LVMH CAPM excess returns',
        xLabel: 'Market excess return (Zₘ)',
        yLabel: 'LVMH excess return (Zᵢ)',
        xUnit: '',
        yUnit: '',
        outlierUnitScale: 0.01,
        points: DATASET_LVMH_CAPM,
      };
    case 3:
      return {
        preset: 3,
        name: 'Leverage & outlier sandbox',
        xLabel: 'Factor exposure (X)',
        yLabel: 'Asset return (Y, %)',
        xUnit: '',
        yUnit: '%',
        outlierUnitScale: 1,
        points: DATASET_LEVERAGE,
      };
    case 0:
    default:
      return {
        preset: 0,
        name: 'Real GDP growth vs. inflation',
        xLabel: 'Real GDP growth (%)',
        yLabel: 'Inflation rate (%)',
        xUnit: '%',
        yUnit: '%',
        outlierUnitScale: 1,
        points: DATASET_GDP_INFLATION,
      };
  }
}

/**
 * Exact two-sided Student's t hypothesis test & confidence interval helper.
 * Matches CFA Level I Volume 1 LM 10 Eqs. 16–19.
 */
export function computeSlopeInference(input: {
  estimate: number;
  se: number;
  hypothesized?: number;
  df: number;
  alpha?: number;
}): HypothesisTestResult {
  const estimate = sanitizeFinite(input.estimate, 0);
  const se = Math.max(0, sanitizeFinite(input.se, 0));
  const hypothesized = sanitizeFinite(input.hypothesized ?? 0, 0);
  const df = Math.max(1, Math.floor(sanitizeFinite(input.df, 1)));
  const alpha = clamp(sanitizeFinite(input.alpha ?? 0.05, 0.05), 0.001, 0.5);

  const tCrit = studentTInvCdf(1 - alpha / 2, df);
  const tStat = se > EPS ? (estimate - hypothesized) / se : estimate === hypothesized ? 0 : Infinity;
  const pValue = Number.isFinite(tStat)
    ? clamp(2 * (1 - studentTCdf(Math.abs(tStat), df)), 0, 1)
    : 0;
  const ciLower = estimate - tCrit * se;
  const ciUpper = estimate + tCrit * se;
  const rejectNull = Math.abs(tStat) > tCrit;

  return {
    estimate,
    hypothesized,
    se,
    df,
    tStat,
    tCrit,
    pValue,
    ciLower,
    ciUpper,
    rejectNull,
  };
}

/**
 * Pure OLS & ANOVA computation directly from CFA textbook summary statistics.
 */
export function computeOlsFromSummaryStats(input: OlsSummaryInput): Omit<
  OlsResult,
  'points' | 'bandPoints' | 'xDomain' | 'yDomain' | 'highLeverageIndex' | 'droppedCount' | 'functionalForm'
> {
  const n = Math.max(3, Math.floor(sanitizeFinite(input.n, 3)));
  const df = n - 2;
  const xBar = sanitizeFinite(input.xBar, 0);
  const yBar = sanitizeFinite(input.yBar, 0);
  const sxx = Math.max(0, sanitizeFinite(input.sxx, 0));
  const sxy = sanitizeFinite(input.sxy, 0);
  const sst = Math.max(0, sanitizeFinite(input.sst, 0));
  const alpha = clamp(sanitizeFinite(input.alpha ?? 0.05, 0.05), 0.001, 0.5);
  const nullSlope = sanitizeFinite(input.nullSlope ?? 0, 0);
  const nullIntercept = sanitizeFinite(input.nullIntercept ?? 0, 0);
  const forecastX = sanitizeFinite(input.forecastX ?? xBar, xBar);

  if (sxx <= EPS) {
    return {
      valid: false,
      n,
      df,
      xBar,
      yBar,
      sxx: 0,
      sxy: 0,
      sst,
      b1: 0,
      b0: yBar,
      ssr: 0,
      sse: sst,
      r2: 0,
      correlation: 0,
      msr: 0,
      mse: sst / df,
      fStat: 0,
      fPValue: 1,
      see: Math.sqrt(Math.max(0, sst / df)),
      seB1: 0,
      tB1: 0,
      pB1: 1,
      ciB1: [0, 0],
      rejectB1: false,
      seB0: Math.sqrt(Math.max(0, sst / df / n)),
      tB0: 0,
      pB0: 1,
      ciB0: [yBar, yBar],
      rejectB0: false,
      tCrit: studentTInvCdf(1 - alpha / 2, df),
      alpha,
      nullSlope,
      nullIntercept,
      forecastX,
      forecastXT: forecastX,
      yHatF: yBar,
      sf: Math.sqrt(Math.max(0, (sst / df) * (1 + 1 / n))),
      piLower: yBar,
      piUpper: yBar,
      backTransformedYHatF: null,
      backTransformedPiLower: null,
      backTransformedPiUpper: null,
    };
  }

  const b1 = sxy / sxx;
  const b0 = yBar - b1 * xBar;
  const rawSsr = b1 * sxy;
  const ssr = clamp(rawSsr, 0, Math.max(rawSsr, sst));
  const sse = Math.max(0, sst - ssr);
  const r2 = sst > EPS ? clamp(ssr / sst, 0, 1) : 0;
  const correlation = Math.sign(b1) * Math.sqrt(Math.max(0, r2));

  const msr = ssr; // df_reg = 1
  const mse = sse / df;
  const see = Math.sqrt(Math.max(0, mse));
  const fStat = mse > EPS ? msr / mse : msr > EPS ? Infinity : 0;
  const fPValue = Number.isFinite(fStat)
    ? clamp(1 - fDistCdf(fStat, 1, df), 0, 1)
    : 0;

  const seB1 = see / Math.sqrt(sxx);
  const seB0 = see * Math.sqrt(1 / n + (xBar * xBar) / sxx);

  const infB1 = computeSlopeInference({
    estimate: b1,
    se: seB1,
    hypothesized: nullSlope,
    df,
    alpha,
  });
  const infB0 = computeSlopeInference({
    estimate: b0,
    se: seB0,
    hypothesized: nullIntercept,
    df,
    alpha,
  });

  const yHatF = b0 + b1 * forecastX;
  const sf = see * Math.sqrt(1 + 1 / n + ((forecastX - xBar) * (forecastX - xBar)) / sxx);
  const piLower = yHatF - infB1.tCrit * sf;
  const piUpper = yHatF + infB1.tCrit * sf;

  return {
    valid: true,
    n,
    df,
    xBar,
    yBar,
    sxx,
    sxy,
    sst,
    b1,
    b0,
    ssr,
    sse,
    r2,
    correlation,
    msr,
    mse,
    fStat,
    fPValue,
    see,
    seB1,
    tB1: infB1.tStat,
    pB1: infB1.pValue,
    ciB1: [infB1.ciLower, infB1.ciUpper],
    rejectB1: infB1.rejectNull,
    seB0,
    tB0: infB0.tStat,
    pB0: infB0.pValue,
    ciB0: [infB0.ciLower, infB0.ciUpper],
    rejectB0: infB0.rejectNull,
    tCrit: infB1.tCrit,
    alpha,
    nullSlope,
    nullIntercept,
    forecastX,
    forecastXT: forecastX,
    yHatF,
    sf,
    piLower,
    piUpper,
    backTransformedYHatF: null,
    backTransformedPiLower: null,
    backTransformedPiUpper: null,
  };
}

/**
 * Exact sum of squared errors SSE(b0, b1) = Σ (y_i - (b0 + b1 * x_i))^2.
 */
export function computeSseAt(
  points: ReadonlyArray<{ x: number; y: number }>,
  b0: number,
  b1: number,
): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!pt) continue;
    const err = pt.y - (b0 + b1 * pt.x);
    sum += err * err;
  }
  return sum;
}

/**
 * Builds an odd-sized grid of SSE(b0, b1) centered exactly on the OLS optimum
 * (b0Hat, b1Hat) so the center cell attains the global minimum SSE.
 */
export function buildSseHeatmapGrid(
  points: ReadonlyArray<{ x: number; y: number }>,
  b0Hat: number,
  b1Hat: number,
  seB0: number,
  seB1: number,
  gridSize = 31,
): SseGrid2D {
  const oddSize = gridSize % 2 === 1 ? Math.max(5, gridSize) : Math.max(5, gridSize + 1);
  const half = Math.floor(oddSize / 2);

  const fallbackB0 = Math.max(0.25, Math.abs(b0Hat) * 0.45);
  const fallbackB1 = Math.max(0.25, Math.abs(b1Hat) * 0.45);
  const spanB0 = Math.max(seB0 * 3.5, fallbackB0 * 0.2, 1e-4);
  const spanB1 = Math.max(seB1 * 3.5, fallbackB1 * 0.2, 1e-4);

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < oddSize; i++) {
    const t = (i - half) / half; // strictly -1 ... 0 ... +1
    xValues.push(b0Hat + t * spanB0);
    yValues.push(b1Hat + t * spanB1);
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Infinity;
  let maxVal = -Infinity;

  for (let yIdx = 0; yIdx < oddSize; yIdx++) {
    const b1 = yValues[yIdx] ?? b1Hat;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < oddSize; xIdx++) {
      const b0 = xValues[xIdx] ?? b0Hat;
      const sse = computeSseAt(points, b0, b1);
      if (Number.isFinite(sse)) {
        row.push(sse);
        if (sse < minVal) minVal = sse;
        if (sse > maxVal) maxVal = sse;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal)) {
    minVal = 0;
    maxVal = 1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal > minVal ? maxVal : minVal + 1,
  };
}

/**
 * Full OLS regression engine on raw (x, y) data with optional log transformations,
 * prediction interval band generation, and non-positive domain guards.
 */
export function computeOlsFromData(
  rawPoints: ReadonlyArray<RegressionPoint>,
  options?: OlsOptions,
): OlsResult {
  const functionalForm = sanitizeFunctionalForm(options?.functionalForm ?? 0);
  const alpha = clamp(sanitizeFinite(options?.alpha ?? 0.05, 0.05), 0.001, 0.5);
  const nullSlope = sanitizeFinite(options?.nullSlope ?? 0, 0);
  const nullIntercept = sanitizeFinite(options?.nullIntercept ?? 0, 0);

  const needsLogX = functionalForm === 2 || functionalForm === 3;
  const needsLogY = functionalForm === 1 || functionalForm === 3;

  const validRaw: Array<{ index: number; rawX: number; rawY: number; x: number; y: number; label?: string }> = [];
  let droppedCount = 0;

  for (let i = 0; i < rawPoints.length; i++) {
    const pt = rawPoints[i];
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
      droppedCount += 1;
      continue;
    }
    if ((needsLogX && pt.x <= 0) || (needsLogY && pt.y <= 0)) {
      droppedCount += 1;
      continue;
    }
    const tx = transformX(pt.x, functionalForm);
    const ty = transformY(pt.y, functionalForm);
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
      droppedCount += 1;
      continue;
    }
    validRaw.push({ index: i, rawX: pt.x, rawY: pt.y, x: tx, y: ty, label: pt.label });
  }

  const n = validRaw.length;
  if (n < 3) {
    const fallbackX = sanitizeFinite(options?.forecastX ?? 0, 0);
    return {
      valid: false,
      n,
      df: Math.max(0, n - 2),
      functionalForm,
      droppedCount,
      xBar: 0,
      yBar: 0,
      sxx: 0,
      sxy: 0,
      sst: 0,
      b1: 0,
      b0: 0,
      ssr: 0,
      sse: 0,
      r2: 0,
      correlation: 0,
      msr: 0,
      mse: 0,
      fStat: 0,
      fPValue: 1,
      see: 0,
      seB1: 0,
      tB1: 0,
      pB1: 1,
      ciB1: [0, 0],
      rejectB1: false,
      seB0: 0,
      tB0: 0,
      pB0: 1,
      ciB0: [0, 0],
      rejectB0: false,
      tCrit: 0,
      alpha,
      nullSlope,
      nullIntercept,
      forecastX: fallbackX,
      forecastXT: fallbackX,
      yHatF: 0,
      sf: 0,
      piLower: 0,
      piUpper: 0,
      backTransformedYHatF: null,
      backTransformedPiLower: null,
      backTransformedPiUpper: null,
      points: [],
      bandPoints: [],
      xDomain: [0, 1],
      yDomain: [0, 1],
      highLeverageIndex: -1,
    };
  }

  const xBar = validRaw.reduce((acc, p) => acc + p.x, 0) / n;
  const yBar = validRaw.reduce((acc, p) => acc + p.y, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let sst = 0;
  for (const p of validRaw) {
    const dx = p.x - xBar;
    const dy = p.y - yBar;
    sxx += dx * dx;
    sxy += dx * dy;
    sst += dy * dy;
  }

  // Transform forecastX safely if log-X form is active
  const rawForecastX = sanitizeFinite(options?.forecastX ?? xBar, xBar);
  const forecastXT = needsLogX
    ? rawForecastX > 0
      ? Math.log(rawForecastX)
      : xBar
    : rawForecastX;
  const effectiveForecastRawX = needsLogX && rawForecastX <= 0 ? Math.exp(xBar) : rawForecastX;

  const summary = computeOlsFromSummaryStats({
    n,
    xBar,
    yBar,
    sxy,
    sxx,
    sst,
    forecastX: forecastXT,
    alpha,
    nullSlope,
    nullIntercept,
  });

  // Compute point-level residuals & leverage, identify highest-leverage point
  let highLeverageIndex = 0;
  let maxLeverage = -1;
  const points: TransformedPoint[] = validRaw.map((p, idx) => {
    const yHat = summary.b0 + summary.b1 * p.x;
    const residual = p.y - yHat;
    const leverage = sxx > EPS ? 1 / n + ((p.x - xBar) * (p.x - xBar)) / sxx : 1 / n;
    if (leverage > maxLeverage) {
      maxLeverage = leverage;
      highLeverageIndex = idx;
    }
    return {
      index: p.index,
      rawX: p.rawX,
      rawY: p.rawY,
      x: p.x,
      y: p.y,
      yHat,
      residual,
      leverage,
      isHighLeverage: false,
      label: p.label,
    };
  });
  const highLevPt = points[highLeverageIndex];
  if (highLevPt) {
    highLevPt.isHighLeverage = true;
  }

  // Build x-domain covering data and forecast point with breathing room
  const xs = points.map((p) => p.x);
  const dataMinX = Math.min(...xs);
  const dataMaxX = Math.max(...xs);
  const dataSpanX = Math.max(1e-4, dataMaxX - dataMinX);

  // Clamp extreme forecast extrapolation out of view only if wildly far (>1.5x span)
  const plotForecastX = clamp(
    forecastXT,
    dataMinX - dataSpanX * 1.15,
    dataMaxX + dataSpanX * 1.15,
  );
  const xMin = Math.min(dataMinX, plotForecastX) - dataSpanX * 0.08;
  const xMax = Math.max(dataMaxX, plotForecastX) + dataSpanX * 0.08;

  // Build smooth hyperbolic prediction interval band across xDomain
  const bandSteps = 60;
  const bandPoints: PredictionBandPoint[] = [];
  for (let i = 0; i <= bandSteps; i++) {
    const x = xMin + ((xMax - xMin) * i) / bandSteps;
    const yHat = summary.b0 + summary.b1 * x;
    const seForecast =
      sxx > EPS
        ? summary.see * Math.sqrt(1 + 1 / n + ((x - xBar) * (x - xBar)) / sxx)
        : summary.see * Math.sqrt(1 + 1 / n);
    bandPoints.push({
      x,
      yHat,
      lower: yHat - summary.tCrit * seForecast,
      upper: yHat + summary.tCrit * seForecast,
      seForecast,
    });
  }

  const allYValues = [
    ...points.map((p) => p.y),
    ...bandPoints.map((b) => b.lower),
    ...bandPoints.map((b) => b.upper),
  ];
  const minY = Math.min(...allYValues);
  const maxY = Math.max(...allYValues);
  const ySpan = Math.max(1e-4, maxY - minY);
  const yPad = ySpan * 0.1;

  const backTransformedYHatF = needsLogY ? Math.exp(summary.yHatF) : null;
  const backTransformedPiLower = needsLogY ? Math.exp(summary.piLower) : null;
  const backTransformedPiUpper = needsLogY ? Math.exp(summary.piUpper) : null;

  return {
    ...summary,
    functionalForm,
    droppedCount,
    forecastX: effectiveForecastRawX,
    forecastXT,
    backTransformedYHatF,
    backTransformedPiLower,
    backTransformedPiUpper,
    points,
    bandPoints,
    xDomain: [xMin, xMax],
    yDomain: [minY - yPad, maxY + yPad],
    highLeverageIndex,
  };
}

/**
 * Unified visualizer entry point invoked by VisualizerDefinition.compute().
 */
export function computeSimpleLinearRegression(
  rawParams: SimpleLinearRegressionParams,
): SimpleLinearRegressionOutput {
  const dataset = getRegressionDataset(rawParams.datasetPreset);
  const functionalForm = sanitizeFunctionalForm(rawParams.functionalForm);
  const alpha = clamp(sanitizeFinite(rawParams.alpha, 0.05), 0.01, 0.1);
  const nullSlope = sanitizeFinite(rawParams.nullSlope, 0);
  const outlierShiftRaw = clamp(sanitizeFinite(rawParams.outlierShift, 0), -10, 10);
  const outlierShiftApplied = outlierShiftRaw * dataset.outlierUnitScale;

  // Identify highest-leverage point in the unperturbed dataset so shifting is stable
  const basePoints = dataset.points;
  const meanX = basePoints.reduce((acc, p) => acc + p.x, 0) / Math.max(1, basePoints.length);
  let targetIdx = 0;
  let maxDist = -1;
  for (let i = 0; i < basePoints.length; i++) {
    const dist = Math.abs((basePoints[i]?.x ?? 0) - meanX);
    if (dist > maxDist) {
      maxDist = dist;
      targetIdx = i;
    }
  }

  const needsLogY = functionalForm === 1 || functionalForm === 3;
  const perturbedPoints: RegressionPoint[] = basePoints.map((p, idx) =>
    idx === targetIdx && outlierShiftApplied !== 0
      ? {
          ...p,
          y: Math.max(
            dataset.preset === 1 || (needsLogY && dataset.preset !== 2) ? 0.05 : -100,
            p.y + outlierShiftApplied,
          ),
        }
      : p,
  );

  const ols = computeOlsFromData(perturbedPoints, {
    functionalForm,
    forecastX: rawParams.forecastX,
    alpha,
    nullSlope,
    nullIntercept: 0,
  });

  const sseHeatmapGrid = buildSseHeatmapGrid(
    ols.points.map((p) => ({ x: p.x, y: p.y })),
    ols.b0,
    ols.b1,
    ols.seB0,
    ols.seB1,
    21,
  );

  const { transformedXLabel, transformedYLabel } = buildTransformedAxisLabels(
    dataset.xLabel,
    dataset.yLabel,
    functionalForm,
  );

  return {
    datasetName: dataset.name,
    xLabel: dataset.xLabel,
    yLabel: dataset.yLabel,
    transformedXLabel,
    transformedYLabel,
    xUnit: dataset.xUnit,
    yUnit: dataset.yUnit,
    outlierShiftApplied,
    ols,
    sseHeatmapGrid,
  };
}

/**
 * Off-thread helper for high-resolution SSE(b0, b1) loss heatmaps.
 */
export function computeRegressionSseGrid(
  rawParams: SimpleLinearRegressionParams,
  gridSize = 35,
): SseGrid2D {
  const out = computeSimpleLinearRegression(rawParams);
  return buildSseHeatmapGrid(
    out.ols.points.map((p) => ({ x: p.x, y: p.y })),
    out.ols.b0,
    out.ols.b1,
    out.ols.seB0,
    out.ols.seB1,
    gridSize,
  );
}
