import { describe, expect, it } from 'vitest';
import {
  buildDiversificationHeatmapGrid,
  computeCapmSml,
  computeDiversificationCapm,
  computeMultiPeriodDrift,
  computeNAssetVariance,
  DEFAULT_DIVERSIFICATION_CAPM_PARAMS,
} from './diversification-capm';

describe('diversification-capm math engine', () => {
  describe('2027 CFA Vol 1 LM 8 worked examples', () => {
    it('matches Example 9: N-Asset Diversification (sigma=20%, rhoBar=0.30, N=50)', () => {
      const res = computeNAssetVariance(50, 0.2, 0.3);

      // Portfolio variance = 0.04/50 + (49/50)*0.30*0.04 = 0.01256
      expect(res.portfolioVariance).toBeCloseTo(0.01256, 6);
      expect(res.portfolioVol).toBeCloseTo(0.1121, 4);

      // Asymptotic systematic floor = 0.30 * 0.04 = 0.0120
      expect(res.systematicVariance).toBeCloseTo(0.012, 6);
      expect(res.systematicVol).toBeCloseTo(0.1095, 4);
      expect(res.unsystematicVol).toBeGreaterThan(0);
      expect(res.unsystematicRiskShare).toBeGreaterThan(0);
      expect(res.unsystematicRiskShare).toBeLessThan(0.05);
    });

    it('matches Example 2: Multi-Period Portfolio Drift (w=[0.5,0.5], 3 periods)', () => {
      const res = computeMultiPeriodDrift(
        [0.5, 0.5],
        [
          [0.2, -0.1, 0.25],
          [0.05, 0.15, -0.05],
        ],
      );

      expect(res.endingWeights[0]).toBeCloseTo(0.5406, 4);
      expect(res.endingWeights[1]).toBeCloseTo(0.4594, 4);
      expect(res.cumulativeReturn).toBeCloseTo(0.2486, 4);
      expect(res.geometricMean).toBeCloseTo(0.0768, 4);
      expect(res.arithmeticMean).toBeCloseTo(0.0778, 4);
      expect(res.snapshots).toHaveLength(4);
      expect(res.snapshots[3]?.weightsAfter[0]).toBeCloseTo(res.endingWeights[0]!, 8);
    });

    it('matches Knowledge Check: CML, Beta, CAPM and Market Sharpe', () => {
      const res = computeCapmSml({
        riskFreeRate: 0.02,
        marketReturn: 0.08,
        marketVol: 0.15,
        securityVol: 0.1,
        assetMarketCorr: 1.0,
        forecastReturn: 0.06,
      });

      expect(res.marketSharpe).toBeCloseTo(0.4, 6);
      expect(res.cmlReturn(0.1)).toBeCloseTo(0.06, 6);
      expect(res.beta).toBeCloseTo(0.6667, 4);
      expect(res.capmReturn).toBeCloseTo(0.06, 6);
      expect(res.alpha).toBeCloseTo(0, 6);
    });

    it('matches Example 17: LVMH CAPM expected return', () => {
      // Back out correlation that yields beta = 0.939 when sigmaI = sigmaM
      const res = computeCapmSml({
        riskFreeRate: 0.0256,
        marketReturn: 0.09577,
        marketVol: 0.2,
        securityVol: 0.2,
        assetMarketCorr: 0.939,
        forecastReturn: 0.09149,
      });

      expect(res.beta).toBeCloseTo(0.939, 6);
      expect(res.capmReturn).toBeCloseTo(0.09149, 5);
    });
  });

  describe('invariants and edge-case guards', () => {
    it('satisfies sigmaP(1) === sigma and strict decrease toward sigmaInf when rhoBar < 1', () => {
      const single = computeNAssetVariance(1, 0.24, 0.25);
      expect(single.portfolioVol).toBeCloseTo(0.24, 8);

      const curve = single.decayCurve;
      expect(curve).toHaveLength(100);
      for (let i = 1; i < curve.length; i++) {
        expect(curve[i]!.portfolioVol).toBeLessThan(curve[i - 1]!.portfolioVol);
        expect(curve[i]!.portfolioVol).toBeGreaterThan(single.systematicVol);
      }
    });

    it('remains flat at sigma when average correlation rhoBar === 1', () => {
      const res = computeNAssetVariance(50, 0.2, 1.0);
      expect(res.portfolioVol).toBeCloseTo(0.2, 8);
      expect(res.systematicVol).toBeCloseTo(0.2, 8);
      expect(res.unsystematicVol).toBeCloseTo(0, 8);
      expect(res.unsystematicRiskShare).toBeCloseTo(0, 8);
    });

    it('gives CAPM === marketReturn when beta === 1', () => {
      const res = computeCapmSml({
        riskFreeRate: 0.03,
        marketReturn: 0.09,
        marketVol: 0.16,
        securityVol: 0.16,
        assetMarketCorr: 1.0,
        forecastReturn: 0.11,
      });
      expect(res.beta).toBeCloseTo(1, 8);
      expect(res.capmReturn).toBeCloseTo(0.09, 8);
      expect(res.alpha).toBeCloseTo(0.02, 8);
    });

    it('builds a valid 2D heatmap grid across N and rhoBar', () => {
      const grid = buildDiversificationHeatmapGrid(0.2);
      expect(grid.xValues[0]).toBe(1);
      expect(grid.xValues[grid.xValues.length - 1]).toBe(100);
      expect(grid.yValues[0]).toBe(0);
      expect(grid.yValues[grid.yValues.length - 1]).toBe(1);
      expect(grid.values.length).toBe(grid.yValues.length);
      expect(grid.values[0]?.length).toBe(grid.xValues.length);
      expect(grid.clampedMaxVal).toBeCloseTo(0.2, 6);
      // At N=100, rhoBar=0: sigmaP = 0.2 / 10 = 0.02
      expect(grid.values[0]?.[grid.xValues.length - 1]).toBeCloseTo(0.02, 6);
    });

    it('sanitizes NaN/out-of-range inputs without throwing or returning NaN', () => {
      const res = computeDiversificationCapm({
        ...DEFAULT_DIVERSIFICATION_CAPM_PARAMS,
        workspaceMode: 99,
        numAssets: Number.NaN,
        assetVol: -0.5,
        avgCorr: 2.0,
        marketVol: 0,
        assetMarketCorr: Number.POSITIVE_INFINITY,
        forecastReturn: Number.NaN,
      });

      expect(res.workspaceMode).toBe(0);
      expect(Number.isFinite(res.diversification.portfolioVol)).toBe(true);
      expect(Number.isFinite(res.diversification.systematicVol)).toBe(true);
      expect(Number.isFinite(res.capm.beta)).toBe(true);
      expect(Number.isFinite(res.capm.capmReturn)).toBe(true);
      expect(Number.isFinite(res.capm.alpha)).toBe(true);
      expect(Number.isFinite(res.drift.cumulativeReturn)).toBe(true);
    });
  });
});
