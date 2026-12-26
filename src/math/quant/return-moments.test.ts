import { describe, expect, it } from 'vitest';
import {
  computeCovarianceCorrelation,
  computeReturnMoments,
  computeSampleStats,
  DEFAULT_RETURN_MOMENTS_PARAMS,
  scaleVolatilityByRootTime,
} from './return-moments';

describe('return-moments math engine (CFA L1 2027 V1 LM 5)', () => {
  it('verifies Target Downside Deviation Case Study (V1 LM 5, PDF pp. 246–247)', () => {
    const monthlyReturns = [
      0.05, 0.03, -0.01, -0.04, 0.04, 0.02, 0.0, 0.04, 0.03, 0.0, 0.06, 0.05,
    ];
    const stats = computeSampleStats(monthlyReturns, 0.03);

    expect(stats.n).toBe(12);
    // Deviations <= 3%: 0, -4, -7, -1, -3, 0, -3 -> sum of squares = 84 (%^2)
    // Denominator is n - 1 = 11 -> sqrt(84/11) = 2.763397...%
    const expected = Math.sqrt(84 / 11) / 100;
    expect(stats.targetDownsideDeviation).toBeCloseTo(expected, 6);
    expect(stats.targetDownsideDeviation * 100).toBeCloseTo(2.7634, 4);
    expect(stats.belowTargetCount).toBe(7);
  });

  it('verifies Practice Problems 6–8 sample vs population std dev & s_Target (V1 LM 5, PDF pp. 252, 256–257)', () => {
    const returns = [
      0.045, 0.06, 0.015, -0.02, 0.0, 0.045, 0.035, 0.025, 0.055, 0.04,
    ];
    const stats = computeSampleStats(returns, 0.02);

    expect(stats.n).toBe(10);
    expect(stats.mean).toBeCloseTo(0.03, 6);
    expect(stats.median).toBeCloseTo(0.0375, 6);
    expect(stats.sampleStdDev).toBeCloseTo(0.02527625, 6);
    expect(stats.sampleStdDev * 100).toBeCloseTo(2.53, 2);
    expect(stats.popStdDev * 100).toBeCloseTo(2.4, 2);
    // Below 2.0%: -2.0%, 0.0%, 1.5% -> (-4)^2 + (-2)^2 + (-0.5)^2 = 20.25 -> sqrt(20.25/9) = 1.50%
    expect(stats.targetDownsideDeviation).toBeCloseTo(0.015, 6);
    expect(stats.belowTargetCount).toBe(3);
  });

  it('verifies Coefficient of Variation sector comparison (Question Set 4 Q4, V1 LM 5, PDF pp. 248–249)', () => {
    const cvUtilities = 0.0123 / 0.021;
    const cvMaterials = 0.0135 / 0.0125;
    const cvIndustrials = 0.0152 / 0.0301;

    expect(cvUtilities).toBeCloseTo(0.5857, 3);
    expect(cvMaterials).toBeCloseTo(1.08, 4);
    expect(cvIndustrials).toBeCloseTo(0.505, 3);

    // Check computeSampleStats.cv matches s / mean definition
    const stats = computeSampleStats([0.01, 0.02, 0.03, 0.04, 0.05], 0.02);
    expect(stats.cv).toBeCloseTo(stats.sampleStdDev / stats.mean, 10);
  });

  it('satisfies sample s > population sigma for non-constant samples', () => {
    const stats = computeSampleStats([0.01, -0.02, 0.05, 0.03, 0.0], 0.01);
    expect(stats.sampleStdDev).toBeGreaterThan(stats.popStdDev);
    expect(stats.sampleStdDev / stats.popStdDev).toBeCloseTo(Math.sqrt(5 / 4), 10);
  });

  it('keeps s_Target monotonically increasing in target return B', () => {
    const returns = [0.05, 0.03, -0.01, -0.04, 0.04, 0.02, 0.0, 0.04, 0.03, 0.0, 0.06, 0.05];
    const targets = [-0.05, -0.02, 0.0, 0.02, 0.03, 0.05, 0.08];
    const values = targets.map((b) => computeSampleStats(returns, b).targetDownsideDeviation);

    for (let i = 1; i < values.length; i++) {
      expect(values[i]!).toBeGreaterThanOrEqual(values[i - 1]!);
    }
    expect(values[0]).toBe(0);
  });

  it('preserves median under extreme tail shock while mean and s move sharply', () => {
    const base = computeReturnMoments({
      ...DEFAULT_RETURN_MOMENTS_PARAMS,
      datasetPreset: 0,
      outlierShock: -0.04,
    });
    const shocked = computeReturnMoments({
      ...DEFAULT_RETURN_MOMENTS_PARAMS,
      datasetPreset: 0,
      outlierShock: -0.35,
    });

    expect(shocked.stats.median).toBeCloseTo(base.stats.median, 10);
    expect(shocked.stats.mean).toBeLessThan(base.stats.mean);
    expect(shocked.stats.sampleStdDev).toBeGreaterThan(base.stats.sampleStdDev);
    // Tukey fence should flag -35% as an outlier
    expect(shocked.stats.outliers).toContain(-0.35);
    // MAD and Median AD move far less than sample s
    const deltaS = shocked.stats.sampleStdDev - base.stats.sampleStdDev;
    const deltaMedianAd = Math.abs(shocked.stats.medianAd - base.stats.medianAd);
    expect(deltaMedianAd).toBeLessThan(deltaS * 0.2);
  });

  it('computes covariance, correlation, and sqrt(T) scaling accurately', () => {
    const xs = [1, 2, 3, 4, 5];
    const ys = [2, 4, 6, 8, 10];
    const covCorr = computeCovarianceCorrelation(xs, ys);
    expect(covCorr.popCovariance).toBeCloseTo(4, 10);
    expect(covCorr.sampleCovariance).toBeCloseTo(5, 10);
    expect(covCorr.correlation).toBeCloseTo(1, 10);

    expect(scaleVolatilityByRootTime(0.01, 252)).toBeCloseTo(0.01 * Math.sqrt(252), 10);
    expect(scaleVolatilityByRootTime(0.01, 1)).toBeCloseTo(0.01, 10);
    expect(scaleVolatilityByRootTime(0.01, 0)).toBe(0);
    expect(scaleVolatilityByRootTime(-0.05, 22)).toBe(0);
  });

  it('handles empty, single-element, and non-finite inputs safely', () => {
    const empty = computeSampleStats([], 0.02);
    expect(empty.n).toBe(0);
    expect(Number.isNaN(empty.mean)).toBe(true);

    const single = computeSampleStats([0.05, Number.NaN, Number.POSITIVE_INFINITY], 0.02);
    expect(single.n).toBe(1);
    expect(single.mean).toBeCloseTo(0.05, 10);
    expect(single.sampleStdDev).toBe(0);
    expect(single.targetDownsideDeviation).toBe(0);

    const res = computeReturnMoments({
      ...DEFAULT_RETURN_MOMENTS_PARAMS,
      targetReturn: Number.NaN,
      outlierShock: Number.NaN,
      shapeSkew: Number.NaN,
      shapeExcessKurt: Number.NaN,
      horizonDays: -5,
    });
    expect(Number.isFinite(res.stats.mean)).toBe(true);
    expect(Number.isFinite(res.stats.targetDownsideDeviation)).toBe(true);
    expect(res.horizonDays).toBe(1);
    expect(res.densityCurve.every((p) => p.shapedDensity >= 0 && p.normalDensity >= 0)).toBe(true);
  });

  it('collapses shaped overlay identically to Normal when skew = 0 and excessKurt = 0', () => {
    const res = computeReturnMoments({
      ...DEFAULT_RETURN_MOMENTS_PARAMS,
      shapeSkew: 0,
      shapeExcessKurt: 0,
    });
    for (const pt of res.densityCurve) {
      expect(pt.shapedDensity).toBeCloseTo(pt.normalDensity, 2);
    }
  });
});
