import { describe, expect, it } from 'vitest';
import { computeBondAnalytics, normalizeFrequency, priceBond } from './bond-pricing';

describe('bond-pricing golden math', () => {
  it('prices a par bond exactly at par when coupon equals YTM', () => {
    const pvAnnual = priceBond(0.06, 0.06, 5, 1, 100);
    const pvSemi = priceBond(0.055, 0.055, 10, 2, 100);
    expect(pvAnnual).toBeCloseTo(100, 6);
    expect(pvSemi).toBeCloseTo(100, 6);
  });

  it('sets Macaulay duration equal to maturity for a zero-coupon bond', () => {
    const analytics = computeBondAnalytics({
      couponRate: 0,
      ytm: 0.05,
      maturityYears: 15,
      frequency: 2,
      yieldShockBps: 100,
      parValue: 100,
    });
    expect(analytics.macaulayDuration).toBeCloseTo(15, 6);
    expect(analytics.modifiedDuration).toBeCloseTo(15 / 1.025, 6);
    // Zero-coupon annual convexity = T * (T + 1/m) / (1 + y/m)^2
    const expectedConvexity = (15 * 15.5) / (1.025 * 1.025);
    expect(analytics.convexity).toBeCloseTo(expectedConvexity, 5);
  });

  it('handles negative yields accurately and preserves positive convexity', () => {
    const analytics = computeBondAnalytics({
      couponRate: 0.005,
      ytm: -0.005,
      maturityYears: 10,
      frequency: 1,
      yieldShockBps: -100,
      parValue: 100,
    });
    // Negative yield means bond trades above par + undiscounted coupons sum (105)
    expect(analytics.price).toBeGreaterThan(105);
    expect(analytics.convexity).toBeGreaterThan(0);
    expect(analytics.exactShockedPrice).toBeGreaterThan(analytics.durationOnlyPrice);
    expect(analytics.convexityDollarGain).toBeGreaterThan(0);
  });

  it('matches analytical Modified Duration and Convexity against finite-difference approximations', () => {
    const analytics = computeBondAnalytics({
      couponRate: 0.07,
      ytm: 0.05,
      maturityYears: 12,
      frequency: 2,
      yieldShockBps: 150,
      parValue: 100,
    });
    expect(Math.abs(analytics.approxModDur - analytics.modifiedDuration)).toBeLessThan(1e-3);
    expect(Math.abs(analytics.approxConvexity - analytics.convexity)).toBeLessThan(1e-2);
  });

  it('satisfies exact price >= tangent price on both rate hikes and cuts', () => {
    for (const shock of [-300, -150, -50, 50, 150, 300]) {
      const a = computeBondAnalytics({
        couponRate: 0.04,
        ytm: 0.06,
        maturityYears: 20,
        frequency: 2,
        yieldShockBps: shock,
        parValue: 100,
      });
      expect(a.exactShockedPrice).toBeGreaterThanOrEqual(a.durationOnlyPrice - 1e-9);
    }
  });

  it('handles zero yield cleanly without division by zero', () => {
    const pv = priceBond(0.04, 0, 5, 1, 100);
    expect(pv).toBeCloseTo(120, 6);
  });

  it('supports fractional maturity periods cleanly', () => {
    const pv = priceBond(0.06, 0.06, 2.5, 2, 100);
    expect(pv).toBeCloseTo(100, 6);
  });

  it('prices quarterly and monthly par bonds exactly at par', () => {
    expect(priceBond(0.06, 0.06, 5, 4, 100)).toBeCloseTo(100, 6);
    expect(priceBond(0.048, 0.048, 10, 12, 100)).toBeCloseTo(100, 6);
    expect(priceBond(0.06, 0.06, 2.25, 4, 100)).toBeCloseTo(100, 6);
  });

  it('matches analytical vs. finite-difference duration and convexity for quarterly and monthly bonds', () => {
    for (const frequency of [4, 12]) {
      const analytics = computeBondAnalytics({
        couponRate: 0.055,
        ytm: 0.045,
        maturityYears: 10,
        frequency,
        yieldShockBps: 100,
        parValue: 100,
      });
      expect(Math.abs(analytics.approxModDur - analytics.modifiedDuration)).toBeLessThan(1e-3);
      expect(Math.abs(analytics.approxConvexity - analytics.convexity)).toBeLessThan(1e-2);
      expect(analytics.exactShockedPrice).toBeGreaterThanOrEqual(analytics.durationOnlyPrice - 1e-9);
    }
  });

  it('matches zero-coupon analytical convexity for quarterly and monthly compounding', () => {
    for (const frequency of [4, 12]) {
      const ytm = 0.06;
      const T = 10;
      const analytics = computeBondAnalytics({
        couponRate: 0,
        ytm,
        maturityYears: T,
        frequency,
        yieldShockBps: 100,
        parValue: 100,
      });
      const gross = 1 + ytm / frequency;
      const expectedConvexity = (T * (T + 1 / frequency)) / (gross * gross);
      expect(analytics.macaulayDuration).toBeCloseTo(T, 6);
      expect(analytics.modifiedDuration).toBeCloseTo(T / gross, 6);
      expect(analytics.convexity).toBeCloseTo(expectedConvexity, 5);
    }
  });

  it('normalizes invalid frequencies to semiannual (2) and rounds positive integers', () => {
    expect(normalizeFrequency(1)).toBe(1);
    expect(normalizeFrequency(2)).toBe(2);
    expect(normalizeFrequency(4)).toBe(4);
    expect(normalizeFrequency(12)).toBe(12);
    expect(normalizeFrequency(3.6)).toBe(4);
    expect(normalizeFrequency(0)).toBe(2);
    expect(normalizeFrequency(-4)).toBe(2);
    expect(normalizeFrequency(Number.NaN)).toBe(2);
  });
});
