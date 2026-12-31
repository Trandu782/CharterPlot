import { describe, expect, it } from 'vitest';
import {
  computeForwardMtmGrid,
  computeForwardMtmLifecycle,
  DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS,
  type ForwardMtmLifecycleParams,
} from './forward-mtm-lifecycle';

describe('computeForwardMtmLifecycle — 2027 CFA Level I Vol. 7 LM 5', () => {
  it('verifies LM 5 Example 3: VFO Biomian short forward MTM at r=4% and r=8%', () => {
    const baseAt4Pct: ForwardMtmLifecycleParams = {
      ...DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS,
      mode: 0, // short-equity
      forwardPrice: 300.84,
      spotPrice: 285,
      riskFreeRate: 0.04,
      tenor: 0.5,
      elapsedTime: 0.25,
      pvIncome: 0,
      pvCost: 0,
      notional: 1,
    };

    const res4 = computeForwardMtmLifecycle(baseAt4Pct);
    expect(res4.mtmValue).toBeCloseTo(12.90, 2);
    expect(res4.moneynessStatus).toBe('gain');

    const res8 = computeForwardMtmLifecycle({
      ...baseAt4Pct,
      riskFreeRate: 0.08,
    });
    expect(res8.mtmValue).toBeCloseTo(10.11, 2);
    expect(res8.moneynessStatus).toBe('gain');

    // Doubling the risk-free rate lowers short forward MTM gain by ~2.80 (PDF rounded 2.79)
    expect(res4.mtmValue - res8.mtmValue).toBeCloseTo(2.7976, 3);
  });

  it('verifies LM 5 Example 4: Hightest Unilever breakeven spot price with remaining dividend', () => {
    const remainingTime = 2 / 12;
    const r = 0.05;
    const remainingDividend = 0.3;
    const pvRemainingDiv = remainingDividend * Math.pow(1 + r, -remainingTime);

    expect(pvRemainingDiv).toBeCloseTo(0.2976, 4);

    const res = computeForwardMtmLifecycle({
      mode: 1, // long-equity
      forwardPrice: 50.6311,
      spotPrice: 50.5186,
      riskFreeRate: r,
      foreignRate: 0,
      tenor: 0.5,
      elapsedTime: 4 / 12,
      pvIncome: pvRemainingDiv,
      pvCost: 0,
      notional: 1,
    });

    expect(res.pvForwardPrice).toBeCloseTo(50.221, 3);
    expect(res.breakevenSpot).toBeCloseTo(50.5186, 3);
    expect(res.mtmValue).toBeCloseTo(0, 3);
  });

  it('verifies LM 5 Example 5: Rook Point USD/EUR FX forward MTM', () => {
    const res = computeForwardMtmLifecycle({
      mode: 2, // long-fx
      forwardPrice: 1.201,
      spotPrice: 1.192,
      riskFreeRate: 0.0075, // r_d (USD, price currency)
      foreignRate: -0.0025, // r_f (EUR, base currency)
      tenor: 1.0,
      elapsedTime: 0,
      pvIncome: 0,
      pvCost: 0,
      notional: 1_000_000,
    });

    expect(res.mtmValue).toBeCloseTo(0.00295, 5);
    expect(res.mtmTotalValue).toBeCloseTo(2950.15, 2);
    expect(res.moneynessStatus).toBe('gain');
  });

  it('enforces V_0(T) = 0 at fair no-arbitrage forward price', () => {
    const s0 = 100;
    const r = 0.06;
    const T = 2;
    const fairF0 = s0 * Math.pow(1 + r, T);

    const longRes = computeForwardMtmLifecycle({
      mode: 1,
      forwardPrice: fairF0,
      spotPrice: s0,
      riskFreeRate: r,
      foreignRate: 0,
      tenor: T,
      elapsedTime: 0,
      pvIncome: 0,
      pvCost: 0,
      notional: 1,
    });
    const shortRes = computeForwardMtmLifecycle({
      ...DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS,
      mode: 0,
      forwardPrice: fairF0,
      spotPrice: s0,
      riskFreeRate: r,
      tenor: T,
      elapsedTime: 0,
    });

    expect(longRes.mtmValue).toBeCloseTo(0, 10);
    expect(shortRes.mtmValue).toBeCloseTo(0, 10);
    expect(longRes.moneynessStatus).toBe('breakeven');
  });

  it('enforces V_T(T) = S_T - F_0 at maturity regardless of interest rate', () => {
    const f0 = 300;
    const sT = 325;

    const longLowR = computeForwardMtmLifecycle({
      mode: 1,
      forwardPrice: f0,
      spotPrice: sT,
      riskFreeRate: -0.015,
      foreignRate: 0,
      tenor: 1.5,
      elapsedTime: 1.5,
      pvIncome: 0,
      pvCost: 0,
      notional: 1,
    });
    const longHighR = computeForwardMtmLifecycle({
      mode: 1,
      forwardPrice: f0,
      spotPrice: sT,
      riskFreeRate: 0.12,
      foreignRate: 0,
      tenor: 1.5,
      elapsedTime: 1.5,
      pvIncome: 0,
      pvCost: 0,
      notional: 1,
    });

    expect(longLowR.mtmValue).toBeCloseTo(sT - f0, 10);
    expect(longHighR.mtmValue).toBeCloseTo(sT - f0, 10);
    expect(longHighR.pvForwardPrice).toBeCloseTo(f0, 10);
  });

  it('satisfies rate-shock directionality: higher r helps long and hurts short', () => {
    const common = {
      forwardPrice: 250,
      spotPrice: 245,
      foreignRate: 0,
      tenor: 1.0,
      elapsedTime: 0.25,
      pvIncome: 0,
      pvCost: 0,
      notional: 1,
    };

    const longLow = computeForwardMtmLifecycle({ ...common, mode: 1, riskFreeRate: 0.02 });
    const longHigh = computeForwardMtmLifecycle({ ...common, mode: 1, riskFreeRate: 0.07 });
    expect(longHigh.mtmValue).toBeGreaterThan(longLow.mtmValue);
    expect(longLow.rateShockDeltaMtm).toBeGreaterThan(0);

    const shortLow = computeForwardMtmLifecycle({ ...common, mode: 0, riskFreeRate: 0.02 });
    const shortHigh = computeForwardMtmLifecycle({ ...common, mode: 0, riskFreeRate: 0.07 });
    expect(shortHigh.mtmValue).toBeLessThan(shortLow.mtmValue);
    expect(shortLow.rateShockDeltaMtm).toBeLessThan(0);
  });

  it('clamps elapsed time to [0, T] and sanitizes negative/NaN inputs', () => {
    const clampedHigh = computeForwardMtmLifecycle({
      mode: 0,
      forwardPrice: 100,
      spotPrice: 95,
      riskFreeRate: 0.04,
      foreignRate: 0,
      tenor: 0.5,
      elapsedTime: 5.0,
      pvIncome: 0,
      pvCost: 0,
      notional: 1,
    });
    expect(clampedHigh.elapsedTime).toBe(0.5);
    expect(clampedHigh.remainingTime).toBe(0);
    expect(clampedHigh.mtmValue).toBeCloseTo(5, 10);

    const clampedLow = computeForwardMtmLifecycle({
      mode: 0,
      forwardPrice: 100,
      spotPrice: 95,
      riskFreeRate: -0.02,
      foreignRate: 0,
      tenor: 0.5,
      elapsedTime: -1.0,
      pvIncome: 0,
      pvCost: 0,
      notional: 1,
    });
    expect(clampedLow.elapsedTime).toBe(0);
    expect(clampedLow.remainingTime).toBe(0.5);
    expect(Number.isFinite(clampedLow.mtmValue)).toBe(true);

    const sanitized = computeForwardMtmLifecycle({
      mode: Number.NaN,
      forwardPrice: Number.NaN,
      spotPrice: Number.POSITIVE_INFINITY,
      riskFreeRate: Number.NaN,
      foreignRate: Number.NaN,
      tenor: Number.NaN,
      elapsedTime: Number.NaN,
      pvIncome: -10,
      pvCost: Number.NaN,
      notional: Number.NaN,
    });
    expect(Number.isFinite(sanitized.mtmValue)).toBe(true);
    expect(Number.isFinite(sanitized.pvForwardPrice)).toBe(true);
    expect(sanitized.pvIncome).toBe(0);
    expect(sanitized.lifecycleCurve.length).toBeGreaterThan(10);
  });

  it('produces a valid finite sensitivity grid over (elapsedTime × spotPrice)', () => {
    const grid = computeForwardMtmGrid(DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS, 20);
    expect(grid.xValues).toHaveLength(20);
    expect(grid.yValues).toHaveLength(20);
    expect(grid.values).toHaveLength(20);
    expect(grid.values[0]).toHaveLength(20);
    expect(grid.xValues[0]).toBe(0);
    expect(grid.xValues[19]).toBeCloseTo(DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.tenor, 10);
    expect(Number.isFinite(grid.minVal)).toBe(true);
    expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

    for (const row of grid.values) {
      for (const cell of row) {
        expect(cell).not.toBeNull();
        expect(Number.isFinite(cell)).toBe(true);
      }
    }
  });
});
