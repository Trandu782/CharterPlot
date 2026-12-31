import { describe, expect, it } from 'vitest';
import {
  computeDiscountFactor,
  computeFraConvexityGrid,
  computeFraStirConvexity,
  computeFuturesBpv,
  computeIfrBootstrap,
  computeStirFuturesPrice,
  convertPeriodicity,
  DEFAULT_FRA_STIR_CONVEXITY_PARAMS,
  MIN_DISCOUNT_DENOMINATOR,
} from './fra-stir-convexity';

describe('FRA Pricing, PV Settlement & STIR Futures Convexity Engine (2027 CFA L1 V7 LM 5 & LM 6)', () => {
  it('verifies LM 5 Example 8: Yangzi Bank CNY 3x6 FRA periodicity conversion, IFR bootstrap, and PV settlement', () => {
    // 3m MRR = 1.25% (quarterly), 6m MRR = 1.75% (semiannual)
    const apr4 = convertPeriodicity(0.0175, 2, 4);
    expect(apr4).toBeCloseTo(0.0174619, 6);

    const boot = computeIfrBootstrap(0.0125, 0.0175, 0.25);
    expect(boot.aprConverted).toBeCloseTo(0.0174619, 6);
    expect(boot.bootstrappedIfr).toBeCloseTo(0.0224299, 6);

    // Exact textbook rounded IFR = 2.24299%, Pay-Fixed (Long FRA), Notional = 100M, realized MRR = 2.15%
    const exactTextbook = computeFraStirConvexity({
      mode: 0,
      position: 1, // long-fra-short-fut (Pay-Fixed FRA)
      notional: 100_000_000,
      contractRate: 0.0224299,
      realizedMrr: 0.0215,
      period: 0.25,
    });
    expect(exactTextbook.fraEndNetPayment).toBeCloseTo(-23_247.5, 2);
    expect(exactTextbook.fraPvSettlement).toBeCloseTo(-23_123.21, 2);

    // Full-precision bootstrap mode matches within 0.20 CNY on 100M notional
    const bootstrappedRun = computeFraStirConvexity({
      mode: 1,
      position: 1,
      notional: 100_000_000,
      realizedMrr: 0.0215,
      period: 0.25,
      spotShort: 0.0125,
      spotLong: 0.0175,
    });
    expect(bootstrappedRun.effectiveContractRate).toBeCloseTo(0.0224299, 6);
    expect(Math.abs(bootstrappedRun.fraEndNetPayment - -23_247.5)).toBeLessThan(0.2);
    expect(Math.abs(bootstrappedRun.fraPvSettlement - -23_123.21)).toBeLessThan(0.2);
  });

  it('verifies LM 6 Example 4: Baywhite 1-month MRR futures hedge BPV and cumulative gain', () => {
    // Short futures on $50M notional, Period = 1/12, sold at 98.75 (1.25%), settled at 97.75 (2.25%)
    const bpv = computeFuturesBpv(50_000_000, 1 / 12);
    expect(bpv).toBeCloseTo(416.67, 2);

    const res = computeFraStirConvexity({
      mode: 0,
      position: 1, // long-fra-short-fut (Short STIR Futures)
      notional: 50_000_000,
      contractRate: 0.0125,
      realizedMrr: 0.0225,
      period: 1 / 12,
    });

    expect(res.initialFuturesPrice).toBeCloseTo(98.75, 4);
    expect(res.settlementFuturesPrice).toBeCloseTo(97.75, 4);
    expect(res.bpv).toBeCloseTo(416.67, 2);
    expect(res.futuresPnl).toBeCloseTo(41_666.67, 1);
    expect(Math.round(res.futuresPnl)).toBe(41_667);
  });

  it('verifies LM 6 Example 5: Short FRA vs. Long Futures convexity table across all 4 MRR outcomes', () => {
    const cases = [
      { mrr: 0.0201, expectedFraPv: 497.5, expectedFutures: 500.0 },
      { mrr: 0.0211, expectedFraPv: 248.69, expectedFutures: 250.0 },
      { mrr: 0.0231, expectedFraPv: -248.56, expectedFutures: -250.0 },
      { mrr: 0.0241, expectedFraPv: -497.01, expectedFutures: -500.0 },
    ];

    for (const c of cases) {
      const res = computeFraStirConvexity({
        mode: 0,
        position: 0, // short-fra-long-fut
        notional: 1_000_000,
        contractRate: 0.0221,
        realizedMrr: c.mrr,
        period: 0.25,
      });

      expect(res.bpv).toBeCloseTo(25, 6);
      expect(res.fraPvSettlement).toBeCloseTo(c.expectedFraPv, 2);
      expect(res.futuresPnl).toBeCloseTo(c.expectedFutures, 2);
    }
  });

  it('satisfies analytical convexity identities for Short Receive-Fixed FRA vs. Long STIR Futures', () => {
    const baseIfr = 0.04;
    const period = 1.0; // 1Y tenor makes convexity clearly visible
    const shock = 0.015; // +/- 150 bps

    const down = computeFraStirConvexity({
      mode: 0,
      position: 0,
      notional: 10_000_000,
      contractRate: baseIfr,
      realizedMrr: baseIfr - shock,
      period,
    });
    const up = computeFraStirConvexity({
      mode: 0,
      position: 0,
      notional: 10_000_000,
      contractRate: baseIfr,
      realizedMrr: baseIfr + shock,
      period,
    });

    // Linear futures has zero convexity: symmetric gain and loss cancel exactly
    expect(down.futuresPnl + up.futuresPnl).toBeCloseTo(0, 6);

    // Short receive-fixed FRA PV has strictly positive convexity: gain on -shock exceeds |loss| on +shock
    expect(down.fraPvSettlement + up.fraPvSettlement).toBeGreaterThan(0);

    // For positive MRR, |Futures P&L| > |FRA PV Settlement| for both up and down shocks
    expect(Math.abs(down.futuresPnl)).toBeGreaterThan(Math.abs(down.fraPvSettlement));
    expect(Math.abs(up.futuresPnl)).toBeGreaterThan(Math.abs(up.fraPvSettlement));

    // Down shock: Long Futures gain > Short FRA PV gain
    expect(down.futuresPnl).toBeGreaterThan(down.fraPvSettlement);

    // Tangent-line convexity identity: g(r) > g(r0) + g'(r0)*(r - r0) for all r != r0
    // At r0 = baseIfr, g(r0) = 0 and g'(r0) = -Notional * Period / (1 + baseIfr * Period)
    const tangentSlope = (-10_000_000 * period) / (1 + baseIfr * period);
    const tangentDown = tangentSlope * -shock;
    const tangentUp = tangentSlope * shock;
    expect(down.fraPvSettlement).toBeGreaterThan(tangentDown);
    expect(up.fraPvSettlement).toBeGreaterThan(tangentUp);

    // At zero shock, both settlements are 0 and convexity bias is 0
    const zero = computeFraStirConvexity({
      mode: 0,
      position: 0,
      notional: 10_000_000,
      contractRate: baseIfr,
      realizedMrr: baseIfr,
      period,
    });
    expect(zero.fraPvSettlement).toBeCloseTo(0, 8);
    expect(zero.futuresPnl).toBeCloseTo(0, 8);
    expect(zero.absConvexityBias).toBeCloseTo(0, 8);
  });

  it('supports negative MRR regime where STIR futures quote exceeds 100', () => {
    const quote = computeStirFuturesPrice(-0.0025);
    expect(quote).toBeCloseTo(100.25, 6);
    expect(quote).toBeGreaterThan(100);

    const res = computeFraStirConvexity({
      mode: 0,
      position: 0,
      notional: 10_000_000,
      contractRate: -0.001,
      realizedMrr: -0.0035,
      period: 0.25,
    });

    expect(res.isNegativeRateRegime).toBe(true);
    expect(res.initialFuturesPrice).toBeCloseTo(100.1, 4);
    expect(res.settlementFuturesPrice).toBeCloseTo(100.35, 4);
    expect(res.futuresPnl).toBeGreaterThan(0);
    // When realizedMrr < 0, discount denominator (1 + mrr * period) < 1, so |FRA PV| > |Futures P&L|
    expect(res.discountDenominator).toBeLessThan(1);
    expect(Math.abs(res.fraPvSettlement)).toBeGreaterThan(Math.abs(res.futuresPnl));
  });

  it('guards denominator singularity and sanitizes NaN / Infinity / invalid period inputs', () => {
    // Singularity guard: 1 + (-0.5) * 2.5 = -0.25 -> clamped to MIN_DISCOUNT_DENOMINATOR (0.01)
    const singular = computeFraStirConvexity({
      mode: 0,
      position: 0,
      notional: 1_000_000,
      contractRate: 0.02,
      realizedMrr: -0.5,
      period: 2.5,
    });
    expect(singular.denominatorGuarded).toBe(true);
    expect(singular.discountDenominator).toBe(MIN_DISCOUNT_DENOMINATOR);
    expect(Number.isFinite(singular.fraPvSettlement)).toBe(true);
    expect(Number.isFinite(singular.convexityGap)).toBe(true);

    // Non-finite and non-positive period sanitization
    const sanitized = computeFraStirConvexity({
      mode: Number.NaN,
      position: Number.POSITIVE_INFINITY,
      notional: Number.NaN,
      contractRate: Number.NEGATIVE_INFINITY,
      realizedMrr: Number.NaN,
      period: -5,
      spotShort: Number.NaN,
      spotLong: Number.POSITIVE_INFINITY,
    });
    expect(sanitized.notional).toBe(DEFAULT_FRA_STIR_CONVEXITY_PARAMS.notional);
    expect(sanitized.period).toBeGreaterThan(0);
    expect(Number.isFinite(sanitized.fraPvSettlement)).toBe(true);
    expect(Number.isFinite(sanitized.futuresPnl)).toBe(true);
    expect(sanitized.curve.length).toBeGreaterThan(20);
    expect(sanitized.curve.every((pt) => Number.isFinite(pt.fraPvSettlement))).toBe(true);

    // Discount factor helper guard
    expect(computeDiscountFactor(0.05, 2)).toBeCloseTo(1 / 1.05 ** 2, 8);
    expect(Number.isFinite(computeDiscountFactor(-2, 2))).toBe(true);
  });

  it('computes a well-formed 2D convexity bias grid over (Delta MRR x Tenor)', () => {
    const grid = computeFraConvexityGrid(DEFAULT_FRA_STIR_CONVEXITY_PARAMS, 26);

    expect(grid.xValues).toHaveLength(26);
    expect(grid.yValues).toHaveLength(26);
    expect(grid.values).toHaveLength(26);
    expect(grid.values[0]).toHaveLength(26);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

    // Longer tenor at the same large shock produces strictly larger convexity bias
    const shortTenorLargeShock = grid.values[0]![25]!;
    const longTenorLargeShock = grid.values[25]![25]!;
    expect(shortTenorLargeShock).not.toBeNull();
    expect(longTenorLargeShock).not.toBeNull();
    expect(longTenorLargeShock).toBeGreaterThan(shortTenorLargeShock);

    // Near-zero shock produces near-zero convexity bias
    const midIdx = 12;
    const nearZero = grid.values[25]![midIdx]!;
    expect(nearZero).not.toBeNull();
    expect(nearZero).toBeLessThan(longTenorLargeShock);
  });
});
