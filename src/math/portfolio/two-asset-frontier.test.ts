import { describe, expect, it } from 'vitest';
import { computeTwoAssetModel, portfolioStats } from './two-asset-frontier';

const baseParams = {
  return1: 0.10,
  vol1: 0.20,
  return2: 0.06,
  vol2: 0.10,
  correlation: 0.25,
  riskFreeRate: 0.03,
  riskAversion: 4,
  weight1: 0.5,
};

describe('two-asset-frontier golden math', () => {
  it('produces linear portfolio volatility when correlation is +1', () => {
    const params = { ...baseParams, correlation: 1 };
    for (const w1 of [0, 0.25, 0.5, 0.75, 1]) {
      const stats = portfolioStats(w1, params);
      const expectedVol = w1 * params.vol1 + (1 - w1) * params.vol2;
      expect(stats.volatility).toBeCloseTo(expectedVol, 6);
    }
  });

  it('reaches exact zero volatility at the MVP kink when correlation is -1', () => {
    const params = { ...baseParams, correlation: -1 };
    const model = computeTwoAssetModel(params);
    const expectedW1 = params.vol2 / (params.vol1 + params.vol2);
    expect(model.mvp.w1).toBeCloseTo(expectedW1, 5);
    expect(model.mvp.volatility).toBeCloseTo(0, 6);
  });

  it('ensures tangency portfolio Sharpe ratio >= either individual asset Sharpe', () => {
    const model = computeTwoAssetModel(baseParams);
    expect(model.tangency.sharpeRatio).toBeGreaterThanOrEqual(
      model.asset1Point.sharpeRatio - 1e-6,
    );
    expect(model.tangency.sharpeRatio).toBeGreaterThanOrEqual(
      model.asset2Point.sharpeRatio - 1e-6,
    );
  });

  it('matches CAL slope to indifference curve slope at the unconstrained optimal complete portfolio', () => {
    const params = { ...baseParams, riskAversion: 5 };
    const model = computeTwoAssetModel(params);
    // Verify interior solution
    expect(model.optimalComplete.allocationRisky).toBeGreaterThan(0);
    expect(model.optimalComplete.allocationRisky).toBeLessThan(1.8);

    // U* = E(r_C*) - 0.5 * A * sigma_C*^2
    const recomputedU =
      model.optimalComplete.expectedReturn -
      0.5 * params.riskAversion * model.optimalComplete.volatility ** 2;
    expect(model.optimalComplete.utility).toBeCloseTo(recomputedU, 6);

    // Slope of indifference curve dE/dsigma = A * sigma_C* equals Sharpe of tangency portfolio
    expect(model.optimalComplete.slopeAtOptimal).toBeCloseTo(
      model.tangency.sharpeRatio,
      4,
    );
  });

  it('quantifies positive diversification risk reduction when rho < 1', () => {
    const model = computeTwoAssetModel({ ...baseParams, correlation: -0.2, weight1: 0.5 });
    expect(model.diversificationRiskReduction).toBeGreaterThan(0.03);
  });
});
