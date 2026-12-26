import { describe, expect, it } from 'vitest';
import {
  computeCurvePriceChangePct,
  computeEffDurGrid,
  computeEffectiveConvexity,
  computeEffectiveDuration,
  computeEffectiveDurationKrd,
  computePortfolioKrd,
  DEFAULT_EFFDUR_KRD_PARAMS,
  EXHIBIT_5_GOV_PORTFOLIO,
} from './effective-duration-krd';

describe('Effective Duration, KRD & Empirical Duration (2027 CFA L1 V6 LM 13)', () => {
  describe('2027 Curriculum Worked Examples', () => {
    it('Example 1 & Example 2 — Callable bond EffDur, EffCon, and asymmetric ±100 bps repricing (V6 LM 13)', () => {
      const pv0 = 101.06;
      const pvPlus = 99.05;
      const pvMinus = 102.891;
      const deltaCurve = 0.0025;

      const effDur = computeEffectiveDuration(pvMinus, pvPlus, pv0, deltaCurve);
      const effCon = computeEffectiveConvexity(pvMinus, pvPlus, pv0, deltaCurve);

      expect(effDur).toBeCloseTo(7.6014, 4);
      expect(effCon).toBeCloseTo(-283.396, 3);

      // Example 2 uses unrounded model EffCon = -285.168 at ±100 bps
      const up100 = computeCurvePriceChangePct(effDur, -285.168, 0.01);
      const down100 = computeCurvePriceChangePct(effDur, -285.168, -0.01);

      expect(up100.totalPctChange).toBeCloseTo(-0.0903, 3);
      expect(down100.totalPctChange).toBeCloseTo(0.0617, 3);
      // Negative convexity makes the +100 bps loss strictly larger in magnitude than the -100 bps gain
      expect(Math.abs(up100.totalPctChange)).toBeGreaterThan(Math.abs(down100.totalPctChange));
    });

    it('Self-Assessment Q2-Q3 — Vivivyu callable bond EffDur and EffCon (V6 LM 13)', () => {
      const effDur = computeEffectiveDuration(103.891, 100.004, 102.208, 0.0025);
      const effCon = computeEffectiveConvexity(103.891, 100.004, 102.208, 0.0025);

      expect(effDur).toBeCloseTo(7.6061, 4);
      expect(effCon).toBeCloseTo(-815.592, 3);
    });

    it('Example 3 — 4-bond KRD non-parallel flattening shift attribution (V6 LM 13)', () => {
      const out = computeEffectiveDurationKrd({
        ...DEFAULT_EFFDUR_KRD_PARAMS,
        mode: 1,
        krdScenario: 0,
        krdShortTiltBps: 0,
        krdLongTiltBps: 0,
      });

      const pctChanges = out.krd.tenors.map((t) => t.pctChange);
      expect(pctChanges).toHaveLength(4);
      expect(pctChanges[0]).toBeCloseTo(0.0014835, 5); // +0.148%
      expect(pctChanges[1]).toBeCloseTo(0.0037075, 5); // +0.371%
      expect(pctChanges[2]).toBeCloseTo(0.0038844, 5); // +0.388%
      expect(pctChanges[3]).toBeCloseTo(0.002982, 5); // +0.298%

      // Bonds B (5Y) and C (10Y) gain the most
      const [p0, p1, p2, p3] = pctChanges as [number, number, number, number];
      expect(p2).toBeGreaterThan(p1);
      expect(p1).toBeGreaterThan(p3);
      expect(p3).toBeGreaterThan(p0);
      expect(out.krd.sumKrd).toBeCloseTo(0.645 + 1.483 + 2.158 + 2.982, 6);
    });

    it('Exhibit 5 — Government bond portfolio market-value-weighted KRD additivity (V6 LM 13)', () => {
      const portfolio = computePortfolioKrd(EXHIBIT_5_GOV_PORTFOLIO);

      expect(portfolio.positions).toHaveLength(3);
      expect(portfolio.positions[0]?.krd).toBeCloseTo(0.711, 3);
      expect(portfolio.positions[1]?.krd).toBeCloseTo(1.675, 3);
      expect(portfolio.positions[2]?.krd).toBeCloseTo(2.981, 3);
      // Rounded Exhibit 5 inputs yield 5.3674 (PDF displays 5.368 from unrounded weights)
      expect(portfolio.sumKrd).toBeCloseTo(5.3674, 4);
      expect(Math.abs(portfolio.sumKrd - 5.368)).toBeLessThan(0.001);
      expect(portfolio.sumKrd).toBeCloseTo(portfolio.portfolioEffDur, 12);
    });
  });

  describe('Analytical Identities & Embedded Option Geometry', () => {
    it('callable negative convexity produces larger downside than upside; putable positive convexity reverses asymmetry', () => {
      const callableOut = computeEffectiveDurationKrd({
        ...DEFAULT_EFFDUR_KRD_PARAMS,
        mode: 0,
        optionType: 0,
        effDur: 7.601,
        effCon: -285,
        curveShiftBps: 100,
      });
      expect(Math.abs(callableOut.embedded.upChange.totalPctChange)).toBeGreaterThan(
        Math.abs(callableOut.embedded.downChange.totalPctChange),
      );
      expect(callableOut.embedded.asymmetryGapPct).toBeGreaterThan(0);

      const putableOut = computeEffectiveDurationKrd({
        ...DEFAULT_EFFDUR_KRD_PARAMS,
        mode: 0,
        optionType: 1,
        initialPrice: 101.0,
        effDur: 6.2,
        effCon: 145,
        curveShiftBps: 100,
      });
      expect(Math.abs(putableOut.embedded.downChange.totalPctChange)).toBeGreaterThan(
        Math.abs(putableOut.embedded.upChange.totalPctChange),
      );
      expect(putableOut.embedded.asymmetryGapPct).toBeLessThan(0);
    });

    it('smooth callable curve has a unique inflection point and caps below call price; putable has strictly positive convexity everywhere', () => {
      const callable = computeEffectiveDurationKrd({
        ...DEFAULT_EFFDUR_KRD_PARAMS,
        mode: 0,
        optionType: 0,
      });
      const cPts = callable.embedded.curvePoints;
      expect(callable.embedded.inflectionYield).not.toBeNull();
      expect(callable.embedded.inflectionPrice).not.toBeNull();
      // Low yields show negative local convexity; high yields show positive local convexity
      expect(cPts[0]?.localConvexity).toBeLessThan(0);
      expect(cPts[cPts.length - 1]?.localConvexity).toBeGreaterThan(0);
      // Callable price never exceeds straight bond price and stays strictly below call strike
      for (const pt of cPts) {
        expect(pt.embeddedPrice).toBeLessThanOrEqual(pt.straightPrice + 1e-9);
        expect(pt.embeddedPrice).toBeLessThanOrEqual(callable.embedded.strikePrice + 1e-6);
        expect(pt.optionValue).toBeGreaterThanOrEqual(0);
      }

      const putable = computeEffectiveDurationKrd({
        ...DEFAULT_EFFDUR_KRD_PARAMS,
        mode: 0,
        optionType: 1,
        initialPrice: 100.8,
        effCon: 160,
      });
      expect(putable.embedded.inflectionYield).toBeNull();
      for (const pt of putable.embedded.curvePoints) {
        expect(pt.localConvexity).toBeGreaterThan(0);
        expect(pt.embeddedPrice).toBeGreaterThanOrEqual(pt.straightPrice - 1e-9);
        expect(pt.embeddedPrice).toBeGreaterThanOrEqual(putable.embedded.strikePrice - 1e-6);
      }
    });

    it('KRD sum equals Effective Duration under any parallel shift', () => {
      const parallelShiftBps = 50;
      const portfolio = computePortfolioKrd(
        EXHIBIT_5_GOV_PORTFOLIO.map((pos) => ({ ...pos, shiftBps: parallelShiftBps })),
      );
      expect(portfolio.sumKrd).toBeCloseTo(portfolio.portfolioEffDur, 12);
      expect(portfolio.totalPctChange).toBeCloseTo(
        -portfolio.portfolioEffDur * (parallelShiftBps / 10000),
        12,
      );
    });

    it('negative benchmark-spread correlation pulls Empirical Duration below Analytical Duration', () => {
      const negCorr = computeEffectiveDurationKrd({
        ...DEFAULT_EFFDUR_KRD_PARAMS,
        mode: 2,
        effDur: 7.5,
        effCon: 60,
        curveShiftBps: -100,
        benchmarkSpreadCorr: -0.7,
        spreadVolRatio: 0.6,
      });
      expect(negCorr.empirical.empiricalDuration).toBeLessThan(
        negCorr.empirical.analyticalDuration,
      );
      expect(negCorr.empirical.empiricalDuration).toBeCloseTo(7.5 * (1 - 0.42), 6);
      // Flight-to-quality drop (-100 bps) triggers positive spread widening (+42 bps)
      expect(negCorr.empirical.impliedSpreadShiftBps).toBeCloseTo(42, 6);
      expect(negCorr.empirical.empiricalPctChange).toBeLessThan(
        negCorr.empirical.analyticalPctChange,
      );

      // Zero correlation restores Empirical Duration === Analytical Duration
      const zeroCorr = computeEffectiveDurationKrd({
        ...DEFAULT_EFFDUR_KRD_PARAMS,
        mode: 2,
        benchmarkSpreadCorr: 0,
      });
      expect(zeroCorr.empirical.empiricalDuration).toBeCloseTo(
        zeroCorr.empirical.analyticalDuration,
        10,
      );
      expect(zeroCorr.empirical.empiricalPctChange).toBeCloseTo(
        zeroCorr.empirical.analyticalPctChange,
        10,
      );
    });
  });

  describe('2D Sensitivity Grids & Edge-Case Guards', () => {
    it('computeEffDurGrid returns valid SensitivityGrid2D dimensions for modes 0, 1, and 2', () => {
      const g0 = computeEffDurGrid({ ...DEFAULT_EFFDUR_KRD_PARAMS, mode: 0 }, 16);
      expect(g0.xValues).toHaveLength(16);
      expect(g0.yValues).toHaveLength(16);
      expect(g0.values).toHaveLength(16);
      expect(g0.values[0]).toHaveLength(16);
      expect(g0.clampedMaxVal).toBeGreaterThan(g0.minVal);

      const g1 = computeEffDurGrid({ ...DEFAULT_EFFDUR_KRD_PARAMS, mode: 1 }, 14);
      expect(g1.mode).toBe(1);
      expect(g1.xValues).toHaveLength(14);
      expect(g1.yValues).toHaveLength(14);
      expect(g1.values[0]?.[0]).toBeGreaterThan(0); // negative short + negative long shift => price gain
      expect(g1.values[13]?.[13]).toBeLessThan(0); // positive short + positive long shift => price loss

      const g2 = computeEffDurGrid({ ...DEFAULT_EFFDUR_KRD_PARAMS, mode: 2 }, 12);
      expect(g2.mode).toBe(2);
      expect(g2.clampedMaxVal).toBeGreaterThan(g2.minVal);
    });

    it('sanitizes NaN, Infinity, zero denominators, and extreme inputs safely', () => {
      expect(computeEffectiveDuration(101, 99, 0, 0.0025)).toBe(0);
      expect(computeEffectiveDuration(101, 99, 100, 0)).toBe(0);
      expect(computeEffectiveDuration(Number.NaN, 99, 100, 0.0025)).toBe(0);
      expect(computeEffectiveConvexity(101, 99, 0, 0.0025)).toBe(0);
      expect(computeEffectiveConvexity(101, 99, 100, Number.POSITIVE_INFINITY)).toBe(0);

      const emptyPortfolio = computePortfolioKrd([]);
      expect(emptyPortfolio.sumKrd).toBe(0);
      expect(emptyPortfolio.portfolioEffDur).toBe(0);

      const badParams = {
        mode: Number.NaN,
        optionType: 99,
        initialPrice: Number.POSITIVE_INFINITY,
        effDur: -50,
        effCon: Number.NaN,
        curveShiftBps: Number.NEGATIVE_INFINITY,
        krdScenario: -5,
        krdShortTiltBps: Number.NaN,
        krdLongTiltBps: 9999,
        benchmarkSpreadCorr: -99,
        spreadVolRatio: -10,
      };

      const out = computeEffectiveDurationKrd(badParams);
      expect(Number.isFinite(out.embedded.activeShockedPrice)).toBe(true);
      expect(Number.isFinite(out.krd.totalPctChange)).toBe(true);
      expect(Number.isFinite(out.empirical.empiricalDuration)).toBe(true);

      const grid = computeEffDurGrid(badParams, Number.NaN);
      expect(grid.xValues.length).toBeGreaterThanOrEqual(4);
      expect(Number.isFinite(grid.minVal)).toBe(true);
      expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
    });
  });
});
