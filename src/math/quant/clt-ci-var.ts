/**
 * Pure TypeScript math engine for CFA Level I Volume 1, Learning Module 7:
 * Central Limit Theorem (CLT), Confidence Intervals, and Parametric VaR.
 *
 * Zero React, DOM, window, or Next.js dependencies.
 */

import { normalCdf, normalInvCdf, normalPdf } from './distributions-core';

export interface CltCiVarParams {
  [key: string]: number;
  /** 0 = CLT & Confidence Interval, 1 = Parametric VaR Tail */
  chartFocus: number;
  /** Sample mean return (decimal, e.g. 0.0049 for 0.49%) */
  sampleMean: number;
  /** Population or sample standard deviation (decimal, e.g. 0.0438 for 4.38%) */
  stdDev: number;
  /** Sample size n >= 2 */
  sampleSize: number;
  /** Confidence level (1 - alpha), e.g. 0.90, 0.95, 0.99 */
  confidenceLevel: number;
  /** Portfolio value P in currency units (for VaR) */
  portfolioValue: number;
}

export const DEFAULT_CLT_CI_VAR_PARAMS: CltCiVarParams = {
  chartFocus: 0,
  sampleMean: 0.0049,
  stdDev: 0.0438,
  sampleSize: 408,
  confidenceLevel: 0.95,
  portfolioValue: 10_000_000,
};

export interface CltCurvePoint {
  x: number;
  samplingDensity: number;
  populationDensity: number;
}

export interface VarCurvePoint {
  x: number;
  pnlCurrency: number;
  density: number;
}

export interface SeDecayPoint {
  n: number;
  se: number;
  moe: number;
}

export interface CltCiVarResult {
  chartFocus: 0 | 1;
  sampleMean: number;
  stdDev: number;
  sampleSize: number;
  confidenceLevel: number;
  alpha: number;
  portfolioValue: number;

  // CLT & Confidence Interval
  se: number;
  zTwoTail: number;
  moe: number;
  ciLower: number;
  ciUpper: number;
  ciWidth: number;
  containsZero: boolean;
  cltRuleOfThumbMet: boolean;

  // Parametric VaR (one-tailed, zero-mean normal per CFA Eq. 5)
  zOneTail: number;
  varPct: number;
  varCurrency: number;
  varLossReturnCutoff: number;
  varLossCurrency: number;
  leftTailProbCheck: number;

  // Curve data
  samplingCurve: CltCurvePoint[];
  varCurve: VarCurvePoint[];
  seDecayCurve: SeDecayPoint[];
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Parametric Value at Risk (CFA Level I, Vol 1, LM 7, Eq. 5):
 *   VaR = Z * sigma * P
 *
 * Accepts an explicit zCritical (e.g. CFA rounded 2.33 for 99% or exact normalInvCdf(0.99)).
 */
export function computeParametricVar(
  portfolioValue: number,
  sigma: number,
  zCritical: number,
): number {
  const safeP = Math.max(0, finiteOr(portfolioValue, 0));
  const safeSigma = Math.max(0, finiteOr(sigma, 0));
  const safeZ = Math.max(0, finiteOr(zCritical, 0));
  return safeZ * safeSigma * safeP;
}

/**
 * Computes CLT sampling distribution statistics, two-tailed confidence interval,
 * one-tailed parametric VaR, and deterministic curve arrays for plotting.
 */
export function computeCltCiVar(params: CltCiVarParams): CltCiVarResult {
  const chartFocus: 0 | 1 = finiteOr(params.chartFocus, 0) >= 0.5 ? 1 : 0;
  const sampleMean = finiteOr(params.sampleMean, DEFAULT_CLT_CI_VAR_PARAMS.sampleMean);
  const stdDev = Math.max(1e-4, finiteOr(params.stdDev, DEFAULT_CLT_CI_VAR_PARAMS.stdDev));
  const sampleSize = Math.max(
    2,
    Math.min(10_000, Math.round(finiteOr(params.sampleSize, DEFAULT_CLT_CI_VAR_PARAMS.sampleSize))),
  );
  const rawConf = finiteOr(params.confidenceLevel, DEFAULT_CLT_CI_VAR_PARAMS.confidenceLevel);
  const confidenceLevel = Math.min(0.9999, Math.max(0.5, rawConf));
  const portfolioValue = Math.max(
    1_000,
    finiteOr(params.portfolioValue, DEFAULT_CLT_CI_VAR_PARAMS.portfolioValue),
  );

  const alpha = 1 - confidenceLevel;

  // CLT standard error and two-tailed confidence interval
  const se = stdDev / Math.sqrt(sampleSize);
  const zTwoTail = normalInvCdf(1 - alpha / 2);
  const moe = zTwoTail * se;
  const ciLower = sampleMean - moe;
  const ciUpper = sampleMean + moe;
  const ciWidth = 2 * moe;
  const containsZero = ciLower <= 0 && ciUpper >= 0;
  const cltRuleOfThumbMet = sampleSize >= 30;

  // Parametric VaR (zero-mean normal, one-tailed left alpha cutoff)
  const zOneTail = normalInvCdf(confidenceLevel);
  const varPct = zOneTail * stdDev;
  const varCurrency = computeParametricVar(portfolioValue, stdDev, zOneTail);
  const varLossReturnCutoff = -varPct;
  const varLossCurrency = -varCurrency;
  const leftTailProbCheck = normalCdf(varLossReturnCutoff, 0, stdDev);

  // Sampling distribution curve over [sampleMean - 4.2*SE, sampleMean + 4.2*SE]
  const samplingPoints = 121;
  const sMin = sampleMean - 4.2 * se;
  const sMax = sampleMean + 4.2 * se;
  const samplingCurve: CltCurvePoint[] = [];
  for (let i = 0; i < samplingPoints; i++) {
    const x = sMin + ((sMax - sMin) * i) / (samplingPoints - 1);
    samplingCurve.push({
      x,
      samplingDensity: normalPdf(x, sampleMean, se),
      populationDensity: normalPdf(x, sampleMean, stdDev),
    });
  }

  // Zero-mean normal return / P&L curve for VaR over [-3.6*sigma, +3.6*sigma]
  const varPoints = 121;
  const vMin = -3.6 * stdDev;
  const vMax = 3.6 * stdDev;
  const varCurve: VarCurvePoint[] = [];
  for (let i = 0; i < varPoints; i++) {
    const x = vMin + ((vMax - vMin) * i) / (varPoints - 1);
    varCurve.push({
      x,
      pnlCurrency: x * portfolioValue,
      density: normalPdf(x, 0, stdDev),
    });
  }

  // SE decay curve over n = 5..500 showing 1/sqrt(n) diminishing returns
  const decayMinN = 5;
  const decayMaxN = 500;
  const decayPoints = 100;
  const seDecayCurve: SeDecayPoint[] = [];
  for (let i = 0; i < decayPoints; i++) {
    const n = Math.round(decayMinN + ((decayMaxN - decayMinN) * i) / (decayPoints - 1));
    const nSe = stdDev / Math.sqrt(n);
    seDecayCurve.push({
      n,
      se: nSe,
      moe: zTwoTail * nSe,
    });
  }

  return {
    chartFocus,
    sampleMean,
    stdDev,
    sampleSize,
    confidenceLevel,
    alpha,
    portfolioValue,
    se,
    zTwoTail,
    moe,
    ciLower,
    ciUpper,
    ciWidth,
    containsZero,
    cltRuleOfThumbMet,
    zOneTail,
    varPct,
    varCurrency,
    varLossReturnCutoff,
    varLossCurrency,
    leftTailProbCheck,
    samplingCurve,
    varCurve,
    seDecayCurve,
  };
}
