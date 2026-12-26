import { describe, expect, it } from 'vitest';
import {
  DISTRIBUTION_FAMILY,
  DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS,
  computeBinomialPriceTree,
  computeFinanceDistributions,
  computeLogNormalGbm,
  computePoissonDefaultHazard,
  logisticCdf,
  logisticPdf,
  type FinanceDistributionsParams,
} from './finance-distributions';

function withParams(
  overrides: Partial<FinanceDistributionsParams>,
) {
  return computeFinanceDistributions({
    ...DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS,
    ...overrides,
  } as FinanceDistributionsParams);
}

describe('finance-distributions (CFA L1 2027 Vol 1 LM 6)', () => {
  describe('worked example 1: Binomial stock price tree (Exhibit 10)', () => {
    it('computes exact terminal nodes for S0=100, u=1.1, d=0.9, n=3', () => {
      const tree = computeBinomialPriceTree(100, 1.1, 0.9, 3, 0.5);
      expect(tree.terminalPrices).toHaveLength(4);
      expect(tree.terminalPrices[0]).toBeCloseTo(133.1, 4);
      expect(tree.terminalPrices[1]).toBeCloseTo(108.9, 4);
      expect(tree.terminalPrices[2]).toBeCloseTo(89.1, 4);
      expect(tree.terminalPrices[3]).toBeCloseTo(72.9, 4);

      const probSum = tree.terminalNodes.reduce((acc, node) => acc + node.probability, 0);
      expect(probSum).toBeCloseTo(1, 10);
    });
  });

  describe('worked example 2: Poisson corporate default hazard', () => {
    it('matches lambda=0.02, t=1 default probability and expected time to default', () => {
      const hazard = computePoissonDefaultHazard(0.02, 1);
      expect(hazard.probDefault).toBeCloseTo(1 - Math.exp(-0.02), 8);
      expect(hazard.probDefault).toBeCloseTo(0.0198013, 5);
      expect(hazard.probNoDefault).toBeCloseTo(0.9801987, 5);
      expect(hazard.expectedTimeToDefault).toBeCloseTo(50, 8);
    });

    it('matches lambda=0.03, t=5 default probability (Practice Problem 5)', () => {
      const hazard = computePoissonDefaultHazard(0.03, 5);
      expect(hazard.probDefault).toBeCloseTo(1 - Math.exp(-0.15), 8);
      expect(hazard.probDefault).toBeCloseTo(0.139292, 4);
      expect(hazard.probNoDefault).toBeCloseTo(1 - hazard.probDefault, 10);
    });
  });

  describe('worked example 3: Log-Normal GBM asset price', () => {
    it('matches Case Study S0=100, mu=8%, sigma=20%, T=1', () => {
      const gbm = computeLogNormalGbm(100, 0.08, 0.2, 1);
      expect(gbm.expectedLnSt).toBeCloseTo(4.66517, 4);
      expect(gbm.medianSt).toBeCloseTo(106.18365, 2);
      expect(gbm.meanSt).toBeCloseTo(100 * Math.exp(0.08), 6);
      expect(gbm.sigmaT).toBeCloseTo(0.2, 8);
    });

    it('matches KC Q3 S0=50, mu=10%, sigma=15%, T=2', () => {
      const gbm = computeLogNormalGbm(50, 0.1, 0.15, 2);
      expect(gbm.expectedLnSt).toBeCloseTo(4.08952, 4);
      expect(gbm.medianSt).toBeCloseTo(59.7116, 2);
      expect(gbm.meanSt).toBeCloseTo(50 * Math.exp(0.2), 6);
      expect(gbm.sigmaT).toBeCloseTo(0.15 * Math.sqrt(2), 6);
    });
  });

  describe('exact moment formulas across all 7 families (Exhibits 18–19)', () => {
    it('Discrete Uniform: matches mean, variance, skewness, excess kurtosis', () => {
      const n = 10;
      const res = withParams({ family: DISTRIBUTION_FAMILY.DISCRETE_UNIFORM, binomialN: n });
      expect(res.isDiscrete).toBe(true);
      expect(res.mean).toBeCloseTo((1 + n) / 2, 8);
      expect(res.variance).toBeCloseTo((n * n - 1) / 12, 8);
      expect(res.skewness).toBeCloseTo(0, 10);
      expect(res.excessKurtosis).toBeCloseTo((-6 * (n * n + 1)) / (5 * (n * n - 1)), 8);
      const pmfSum = res.curve.reduce((s, p) => s + p.density, 0);
      expect(pmfSum).toBeCloseTo(1, 10);
    });

    it('Binomial: matches mean, variance, skewness, excess kurtosis and sums to 1', () => {
      const n = 12;
      const p = 0.35;
      const res = withParams({
        family: DISTRIBUTION_FAMILY.BINOMIAL,
        binomialN: n,
        binomialP: p,
      });
      expect(res.isDiscrete).toBe(true);
      expect(res.mean).toBeCloseTo(n * p, 8);
      expect(res.variance).toBeCloseTo(n * p * (1 - p), 8);
      expect(res.skewness).toBeCloseTo((1 - 2 * p) / Math.sqrt(n * p * (1 - p)), 8);
      expect(res.excessKurtosis).toBeCloseTo((1 - 6 * p * (1 - p)) / (n * p * (1 - p)), 8);
      const pmfSum = res.curve.reduce((s, pt) => s + pt.density, 0);
      expect(pmfSum).toBeCloseTo(1, 8);
      expect(res.binomialTree).not.toBeNull();
    });

    it('Poisson: matches mean, variance, skewness, excess kurtosis and hazard fields', () => {
      const lambda = 0.08;
      const t = 5;
      const rate = lambda * t;
      const res = withParams({
        family: DISTRIBUTION_FAMILY.POISSON,
        poissonLambda: lambda,
        horizonT: t,
      });
      expect(res.isDiscrete).toBe(true);
      expect(res.mean).toBeCloseTo(rate, 8);
      expect(res.variance).toBeCloseTo(rate, 8);
      expect(res.skewness).toBeCloseTo(1 / Math.sqrt(rate), 8);
      expect(res.excessKurtosis).toBeCloseTo(1 / rate, 8);
      expect(res.defaultHazard?.probDefault).toBeCloseTo(1 - Math.exp(-rate), 8);
      const pmfSum = res.curve.reduce((s, pt) => s + pt.density, 0);
      expect(pmfSum).toBeCloseTo(1, 4);
    });

    it('Continuous Uniform: Kurt_E = -1.2 and matches variance', () => {
      const res = withParams({
        family: DISTRIBUTION_FAMILY.CONTINUOUS_UNIFORM,
        locationMu: 0.05,
        scaleSigma: 0.12,
      });
      expect(res.isDiscrete).toBe(false);
      expect(res.mean).toBeCloseTo(0.05, 8);
      expect(res.stdDev).toBeCloseTo(0.12, 8);
      expect(res.skewness).toBeCloseTo(0, 10);
      expect(res.excessKurtosis).toBeCloseTo(-1.2, 10);
    });

    it('Normal: 68.27% within [-1σ, +1σ] and Kurt_E = 0', () => {
      const res = withParams({
        family: DISTRIBUTION_FAMILY.NORMAL,
        locationMu: 0.08,
        scaleSigma: 0.2,
        lowerZ: -1,
        upperZ: 1,
      });
      expect(res.mean).toBeCloseTo(0.08, 8);
      expect(res.stdDev).toBeCloseTo(0.2, 8);
      expect(res.skewness).toBeCloseTo(0, 10);
      expect(res.excessKurtosis).toBeCloseTo(0, 10);
      expect(res.intervalProbability).toBeCloseTo(0.682689, 5);
    });

    it('Log-Normal: right-skewed, mean > median, zero-price floor, normal overlay present', () => {
      const res = withParams({
        family: DISTRIBUTION_FAMILY.LOG_NORMAL,
        spotS0: 100,
        locationMu: 0.08,
        scaleSigma: 0.2,
        horizonT: 1,
      });
      expect(res.hasNormalOverlay).toBe(true);
      expect(res.domainMin).toBe(0);
      expect(res.skewness).toBeGreaterThan(0);
      expect(res.gbm).not.toBeNull();
      expect(res.mean).toBeGreaterThan(res.gbm!.medianSt);
      expect(res.curve[0]?.density).toBe(0);
      expect(res.curve[0]?.normalRefDensity).not.toBeNull();
    });

    it('Logistic: sigma^2 = s^2 * pi^2 / 3, Kurt_E = 1.2, heavier tails than Normal', () => {
      const s = 0.2;
      const res = withParams({
        family: DISTRIBUTION_FAMILY.LOGISTIC,
        locationMu: 0.08,
        scaleSigma: s,
      });
      expect(res.hasNormalOverlay).toBe(true);
      expect(res.mean).toBeCloseTo(0.08, 8);
      expect(res.variance).toBeCloseTo((s * s * Math.PI * Math.PI) / 3, 8);
      expect(res.skewness).toBeCloseTo(0, 10);
      expect(res.excessKurtosis).toBeCloseTo(1.2, 10);

      // Verify symmetry and CDF = 0.5 at mean
      expect(logisticCdf(0.08, 0.08, s)).toBeCloseTo(0.5, 10);
      expect(logisticPdf(0.08 + 0.5, 0.08, s)).toBeCloseTo(logisticPdf(0.08 - 0.5, 0.08, s), 10);
    });
  });

  describe('monotonic CDF, interval invariants, and NaN/domain guards', () => {
    it('maintains monotonic non-decreasing CDF and exact F(b) - F(a) across all 7 families', () => {
      for (let family = 0; family <= 6; family++) {
        const res = withParams({ family, lowerZ: -1.5, upperZ: 1.25 });
        expect(res.intervalProbability).toBeCloseTo(res.cdfUpper - res.cdfLower, 10);
        expect(res.intervalProbability).toBeGreaterThanOrEqual(0);
        expect(res.intervalProbability).toBeLessThanOrEqual(1);
        for (let i = 1; i < res.curve.length; i++) {
          expect(res.curve[i]!.cdf).toBeGreaterThanOrEqual(res.curve[i - 1]!.cdf - 1e-12);
        }
      }
    });

    it('sanitizes NaN, Infinity, inverted bounds, and out-of-range inputs safely', () => {
      const res = computeFinanceDistributions({
        family: Number.NaN,
        locationMu: Number.POSITIVE_INFINITY,
        scaleSigma: -5,
        binomialN: Number.NaN,
        binomialP: 2.5,
        poissonLambda: -1,
        horizonT: 0,
        spotS0: -100,
        lowerZ: 2,
        upperZ: -2,
      });
      expect(Number.isFinite(res.mean)).toBe(true);
      expect(Number.isFinite(res.stdDev)).toBe(true);
      expect(Number.isFinite(res.intervalProbability)).toBe(true);
      expect(res.intervalLower).toBeLessThanOrEqual(res.intervalUpper);
    });
  });
});
