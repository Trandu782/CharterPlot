import { describe, expect, it } from 'vitest';
import {
  buildBenchmarkSpotCurve,
  computeInterpolatedGSpread,
  computeYieldSpreads,
  computeYieldSpreadsGrid,
  DEFAULT_YIELD_SPREADS_PARAMS,
  priceBondWithSpotAndZSpread,
  solveBondYtm,
  solveZSpread,
} from './yield-spreads';

describe('Fixed-Rate Yield Spreads (2027 CFA L1 Vol. 6, LM 7)', () => {
  it('reproduces QWE PP 2–4 (3Y 2.25% annual at 98.70, exact spots [0.899%, 1.260%, 1.904%])', () => {
    const spots = [0.00899, 0.0126, 0.01904];
    const pv = 98.7;
    const coupon = 0.0225;
    const swapRate = 0.0184;

    const ytm = solveBondYtm(pv, coupon, 3, 1);
    const gSpreadBps = (ytm - spots[2]!) * 10000;
    const iSpreadBps = (ytm - swapRate) * 10000;
    const zSpread = solveZSpread(pv, spots, coupon, 1);
    const zSpreadBps = zSpread * 10000;

    // 2027 CFA L1 V6 LM 7 Practice Problems 2–4 ground truth:
    // YTM = 2.707%, G-spread = 80.3 bps, I-spread = 86.7 bps, Z-spread = 82.03 bps
    expect(ytm).toBeCloseTo(0.027072, 4);
    expect(gSpreadBps).toBeCloseTo(80.3, 1);
    expect(iSpreadBps).toBeCloseTo(86.7, 1);
    expect(zSpreadBps).toBeCloseTo(82.03, 1);

    // Exact round-trip repricing check
    const repriced = priceBondWithSpotAndZSpread(spots, coupon, zSpread, 1);
    expect(Math.abs(repriced - pv)).toBeLessThan(1e-8);
  });

  it('reproduces Question Set Q2 — Mexican 3Y 5.5% annual bond priced with Z = 378 bps', () => {
    const spots = [0.0298, 0.0348, 0.04];
    const coupon = 0.055;
    const zSpread = 0.0378;

    const pv = priceBondWithSpotAndZSpread(spots, coupon, zSpread, 1);
    // 2027 CFA L1 V6 LM 7 Question Set Q2: PV = 94.1956 (94.20)
    expect(pv).toBeCloseTo(94.1956, 4);

    // Solving Z-spread back from PV recovers 378 bps exactly
    const solvedZ = solveZSpread(pv, spots, coupon, 1);
    expect(Math.abs(solvedZ - zSpread)).toBeLessThan(1e-10);
  });

  it('reproduces Example 7 — Russian Federation 24Y 5.25% semiannual interpolated G-spread', () => {
    const ytm = solveBondYtm(123.5, 0.0525, 24, 2);
    const interp = computeInterpolatedGSpread({
      ytm,
      targetMaturity: 24,
      shortTenor: 20,
      longTenor: 30,
      shortYield: 0.02,
      longYield: 0.0225,
    });

    // 2027 CFA L1 V6 LM 7 Example 7 ground truth:
    // w20 = 60%, w30 = 40%, r24 = 2.10%, YTM = 3.756%, G-spread = 165.6 bps
    expect(interp.weightShort).toBeCloseTo(0.6, 8);
    expect(interp.weightLong).toBeCloseTo(0.4, 8);
    expect(interp.interpolatedBenchmarkYield).toBeCloseTo(0.021, 8);
    expect(ytm).toBeCloseTo(0.037555, 4);
    expect(interp.gSpreadBps).toBeCloseTo(165.6, 1);

    // Also verify end-to-end via computeYieldSpreads in mode = 1
    const full = computeYieldSpreads({
      ...DEFAULT_YIELD_SPREADS_PARAMS,
      mode: 1,
      marketPrice: 123.5,
      couponRate: 0.0525,
      maturityYears: 24,
      frequency: 2,
      benchShortTenor: 20,
      benchLongTenor: 30,
      benchShortYield: 0.02,
      benchLongYield: 0.0225,
    });
    expect(full.benchmarkYield).toBeCloseTo(0.021, 8);
    expect(full.ytm).toBeCloseTo(0.037555, 4);
    expect(full.gSpreadBps).toBeCloseTo(165.6, 1);
  });

  it('enforces flat spot curve identity: Z-spread === G-spread to < 1e-6', () => {
    for (const frequency of [1, 2] as const) {
      const out = computeYieldSpreads({
        ...DEFAULT_YIELD_SPREADS_PARAMS,
        mode: 0,
        marketPrice: 95.4,
        couponRate: 0.045,
        maturityYears: 7,
        frequency,
        spotBase1Y: 0.032,
        spotSlope: 0,
      });

      expect(out.curveShapeLabel).toBe('Flat');
      expect(Math.abs(out.zSpread - out.gSpread)).toBeLessThan(1e-6);
      expect(Math.abs(out.zMinusGBps)).toBeLessThan(1e-2);
    }
  });

  it('maintains Z-spread round-trip repricing accuracy (< 1e-8) across normal and inverted curves', () => {
    const scenarios = [
      { spotBase1Y: 0.01, spotSlope: 0.04, couponRate: 0.06, marketPrice: 104.25, maturityYears: 8, frequency: 1 },
      { spotBase1Y: 0.055, spotSlope: -0.025, couponRate: 0.04, marketPrice: 93.1, maturityYears: 6, frequency: 2 },
      { spotBase1Y: -0.005, spotSlope: 0.015, couponRate: 0.0, marketPrice: 92.8, maturityYears: 5, frequency: 1 },
    ];

    for (const s of scenarios) {
      const spots = buildBenchmarkSpotCurve(
        s.spotBase1Y,
        s.spotSlope,
        s.maturityYears,
        s.frequency as 1 | 2,
      );
      const z = solveZSpread(s.marketPrice, spots, s.couponRate, s.frequency);
      const repriced = priceBondWithSpotAndZSpread(
        spots,
        s.couponRate,
        z,
        s.frequency,
      );
      expect(Math.abs(repriced - s.marketPrice)).toBeLessThan(1e-8);
    }
  });

  it('satisfies OAS = Z-spread - optionCost for callable and putable bonds', () => {
    const callable = computeYieldSpreads({
      ...DEFAULT_YIELD_SPREADS_PARAMS,
      optionCostBps: 35,
    });
    expect(callable.oasBps).toBeCloseTo(callable.zSpreadBps - 35, 8);
    expect(callable.oas).toBeCloseTo(callable.zSpread - 0.0035, 10);
    expect(callable.oasBps).toBeLessThan(callable.zSpreadBps);

    const putable = computeYieldSpreads({
      ...DEFAULT_YIELD_SPREADS_PARAMS,
      optionCostBps: -20,
    });
    expect(putable.oasBps).toBeCloseTo(putable.zSpreadBps + 20, 8);
    expect(putable.oasBps).toBeGreaterThan(putable.zSpreadBps);
  });

  it('guards NaN inputs and discounting asymptotes in pricing, solver, and 2D grid', () => {
    // Direct asymptote guard in priceBondWithSpotAndZSpread: 1 + z_t + Z <= 0.01
    expect(
      Number.isNaN(priceBondWithSpotAndZSpread([0.01, 0.02], 0.03, -1.005, 1)),
    ).toBe(true);
    expect(
      Number.isNaN(priceBondWithSpotAndZSpread([], 0.03, 0.01, 1)),
    ).toBe(true);

    // NaN / non-finite sanitization in computeYieldSpreads
    const sanitized = computeYieldSpreads({
      ...DEFAULT_YIELD_SPREADS_PARAMS,
      marketPrice: Number.NaN,
      couponRate: Number.POSITIVE_INFINITY,
      spotBase1Y: Number.NaN,
      optionCostBps: Number.NaN,
    });
    expect(Number.isFinite(sanitized.ytm)).toBe(true);
    expect(Number.isFinite(sanitized.zSpreadBps)).toBe(true);
    expect(Number.isFinite(sanitized.oasBps)).toBe(true);

    // Normal 2D heatmap grid: monotonic decrease in price as shift or Z-spread rises
    const grid = computeYieldSpreadsGrid(DEFAULT_YIELD_SPREADS_PARAMS, 16);
    expect(grid.xValues).toHaveLength(16);
    expect(grid.yValues).toHaveLength(16);
    expect(grid.values).toHaveLength(16);
    const pLowShiftLowZ = grid.values[0]?.[0];
    const pHighShiftLowZ = grid.values[0]?.[15];
    const pLowShiftHighZ = grid.values[15]?.[0];
    expect(pLowShiftLowZ).not.toBeNull();
    expect(pHighShiftLowZ).not.toBeNull();
    expect(pLowShiftHighZ).not.toBeNull();
    expect(pLowShiftLowZ!).toBeGreaterThan(pHighShiftLowZ!);
    expect(pLowShiftLowZ!).toBeGreaterThan(pLowShiftHighZ!);

    // Extreme negative spot base triggers null cells where 1 + z_t + shift + Z <= 0.01
    const guardedGrid = computeYieldSpreadsGrid(
      {
        ...DEFAULT_YIELD_SPREADS_PARAMS,
        spotBase1Y: -0.97,
        spotSlope: 0,
      },
      12,
    );
    const hasNullCell = guardedGrid.values.some((row) =>
      row.some((cell) => cell === null),
    );
    expect(hasNullCell).toBe(true);
  });
});
