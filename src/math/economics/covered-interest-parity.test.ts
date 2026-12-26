import { describe, expect, it } from 'vitest';
import {
  CIP_TERM_DAYS,
  DEFAULT_CIP_PARAMS,
  computeCipPointsHeatmap,
  computeCoveredInterestParity,
} from './covered-interest-parity';

describe('computeCoveredInterestParity', () => {
  it('matches 2027 CFA L1 V2 LM 8 12-month CIP and misquoted arbitrage example (PDF pp. 266-267)', () => {
    const out = computeCoveredInterestParity({
      spotRate: 1.6535,
      domesticRate: 0.035,
      foreignRate: 0.05,
      maturityDays: 360,
      quotedForward: 1.69,
      pipScale: 10000,
    });

    expect(out.tau).toBeCloseTo(1, 10);
    expect(out.fairForward).toBeCloseTo(1.67746377, 5);
    expect(out.fairForward).toBeCloseTo(1.6775, 4);
    expect(out.forwardPoints).toBeCloseTo(239.6377, 2);
    expect(Math.round(out.forwardPoints)).toBe(240);

    expect(out.domesticGross).toBeCloseTo(1.035, 6);
    expect(out.hedgedForeignGross).toBeCloseTo(1.027322, 4);
    expect(out.hedgedForeignReturn).toBeCloseTo(0.0273, 4);
    expect(out.arbSpreadBps).toBeCloseTo(76.775, 1);
    expect(Math.round(out.arbSpreadBps)).toBe(77);
    expect(out.arbitrageDirection).toBe('borrow-foreign-invest-domestic');
  });

  it('matches 2027 CFA L1 V2 LM 8 30-day and 180-day swap points nonlinearity (PDF pp. 268-269)', () => {
    const day30 = computeCoveredInterestParity({
      spotRate: 1.6555,
      domesticRate: 0.02,
      foreignRate: 0.03,
      maturityDays: 30,
      quotedForward: 1.6569,
      pipScale: 10000,
    });

    expect(day30.fairForward).toBeCloseTo(1.656877, 4);
    expect(day30.forwardPoints).toBeCloseTo(13.7729, 2);
    expect(Math.round(day30.forwardPoints)).toBe(14);

    const day180 = computeCoveredInterestParity({
      spotRate: 1.6555,
      domesticRate: 0.02,
      foreignRate: 0.03,
      maturityDays: 180,
      quotedForward: 1.6637,
      pipScale: 10000,
    });

    expect(day180.forwardPoints).toBeCloseTo(81.9554, 2);
    expect(Math.round(day180.forwardPoints)).toBe(82);
    // Exact points are strictly below the naive linear scaling ray and below 6 × 14 = 84
    expect(day180.forwardPoints).toBeLessThan(day180.naiveLinearPoints);
    expect(day180.forwardPoints).toBeLessThan(6 * Math.round(day30.forwardPoints));
    expect(day180.nonlinearityGapPoints).toBeLessThan(0);

    const day30HighForeign = computeCoveredInterestParity({
      spotRate: 1.6555,
      domesticRate: 0.02,
      foreignRate: 0.04,
      maturityDays: 30,
      quotedForward: 1.6583,
      pipScale: 10000,
    });

    expect(day30HighForeign.forwardPoints).toBeCloseTo(27.5458, 2);
    expect(Math.round(day30HighForeign.forwardPoints)).toBe(28);
  });

  it('matches 2027 CFA L1 V2 LM 8 Example 2 Q5 GBP/EUR 270-day forward points (PDF pp. 270-271)', () => {
    const out = computeCoveredInterestParity({
      spotRate: 0.8489,
      domesticRate: 0.0137,
      foreignRate: 0.01325,
      maturityDays: 270,
      quotedForward: 0.8486,
      pipScale: 10000,
    });

    expect(out.fairForward).toBeCloseTo(0.848616, 5);
    expect(out.forwardPoints).toBeCloseTo(-2.8359, 2);
    expect(out.forwardPoints).toBeCloseTo(-2.8, 1);
  });

  it('matches 2027 CFA L1 V2 LM 8 Practice Problem 7 JPY/AUD 90-day forward points (PDF pp. 273-274)', () => {
    const out = computeCoveredInterestParity({
      spotRate: 82.42,
      domesticRate: 0.0495,
      foreignRate: 0.0015,
      maturityDays: 90,
      quotedForward: 81.443,
      pipScale: 100,
    });

    expect(out.fairForward).toBeCloseTo(81.443, 3);
    expect(out.forwardPoints).toBeCloseTo(-97.7, 1);
    expect(out.arbitrageDirection).toBe('no-arbitrage');
  });

  it('enforces exact parity invariants and opposite-sign arbitrage direction', () => {
    const par = computeCoveredInterestParity({
      spotRate: 1.25,
      domesticRate: 0.04,
      foreignRate: 0.04,
      maturityDays: 180,
      quotedForward: 1.25,
      pipScale: 10000,
    });

    expect(par.fairForward).toBeCloseTo(1.25, 10);
    expect(par.forwardPoints).toBeCloseTo(0, 10);
    expect(par.forwardPremiumPct).toBeCloseTo(0, 10);
    expect(par.nonlinearityGapPoints).toBeCloseTo(0, 10);
    expect(par.arbSpreadBps).toBeCloseTo(0, 10);
    expect(par.arbitrageDirection).toBe('no-arbitrage');

    const fairOut = computeCoveredInterestParity({
      ...DEFAULT_CIP_PARAMS,
    });
    const exactQuoted = computeCoveredInterestParity({
      ...DEFAULT_CIP_PARAMS,
      quotedForward: fairOut.fairForward,
    });
    expect(exactQuoted.arbSpreadBps).toBeCloseTo(0, 8);
    expect(exactQuoted.arbitrageDirection).toBe('no-arbitrage');

    const cheapForward = computeCoveredInterestParity({
      ...DEFAULT_CIP_PARAMS,
      quotedForward: fairOut.fairForward - 0.02,
    });
    expect(cheapForward.arbSpreadBps).toBeLessThan(-0.5);
    expect(cheapForward.arbitrageDirection).toBe('borrow-domestic-invest-foreign');

    const discount = computeCoveredInterestParity({
      spotRate: 1.25,
      domesticRate: 0.05,
      foreignRate: 0.03,
      maturityDays: 180,
      quotedForward: 1.24,
      pipScale: 10000,
    });
    const premium = computeCoveredInterestParity({
      spotRate: 1.25,
      domesticRate: 0.03,
      foreignRate: 0.05,
      maturityDays: 180,
      quotedForward: 1.26,
      pipScale: 10000,
    });
    expect(discount.forwardPoints).toBeLessThan(0);
    expect(premium.forwardPoints).toBeGreaterThan(0);
  });

  it('produces deterministic term curve and 25x25 heatmap with safe NaN/domain guards', () => {
    const out = computeCoveredInterestParity(DEFAULT_CIP_PARAMS);
    expect(out.termCurve).toHaveLength(CIP_TERM_DAYS.length);
    expect(out.termCurve[0]?.days).toBe(1);
    expect(out.termCurve[out.termCurve.length - 1]?.days).toBe(365);

    const grid = computeCipPointsHeatmap(DEFAULT_CIP_PARAMS, 25);
    expect(grid.xValues).toHaveLength(25);
    expect(grid.yValues).toHaveLength(25);
    expect(grid.values).toHaveLength(25);
    expect(grid.values[0]).toHaveLength(25);
    expect(grid.minVal).toBeLessThan(0);
    expect(grid.clampedMaxVal).toBeGreaterThan(0);
    // Zero differential column (middle index 12) should be exactly 0 points
    for (let yIdx = 0; yIdx < 25; yIdx++) {
      expect(grid.values[yIdx]?.[12]).toBeCloseTo(0, 10);
    }

    const sanitized = computeCoveredInterestParity({
      spotRate: Number.NaN,
      domesticRate: Number.NEGATIVE_INFINITY,
      foreignRate: Number.NaN,
      maturityDays: 0,
      quotedForward: 0,
      pipScale: Number.NaN,
    });
    expect(Number.isFinite(sanitized.fairForward)).toBe(true);
    expect(Number.isFinite(sanitized.forwardPoints)).toBe(true);
    expect(Number.isFinite(sanitized.arbSpreadBps)).toBe(true);
    expect(sanitized.maturityDays).toBe(1);
    expect(sanitized.quotedForward).toBeGreaterThanOrEqual(0.05);
    expect(sanitized.pipScale).toBe(10000);
  });
});
