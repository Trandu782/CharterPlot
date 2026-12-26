import { describe, expect, it } from 'vitest';
import {
  computeHorizonImmunization,
  computeHorizonYield,
  computeHorizonYieldGrid,
  computeMacaulayDurationCashflow,
  computeMacaulayDurationClosedForm,
  DEFAULT_HORIZON_IMMUNIZATION_PARAMS,
} from './horizon-immunization';

describe('Horizon yield & Macaulay immunization (2027 CFA L1 V6 LM 10)', () => {
  it('matches BRWA 10Y 6.2% annual worked examples (Examples 1–5 & Exhibit 1)', () => {
    const macDur0 = computeMacaulayDurationCashflow(0.062, 0.062, 10, 1, 0);
    const macDur0Closed = computeMacaulayDurationClosedForm(0.062, 0.062, 10, 1, 0);
    expect(macDur0).toBeCloseTo(7.7429, 4);
    expect(macDur0Closed).toBeCloseTo(7.7429, 4);

    // Example 5: 57/360 fractional period elapsed
    const macDurFrac = computeMacaulayDurationCashflow(0.062, 0.062, 10, 1, 57 / 360);
    const macDurFracClosed = computeMacaulayDurationClosedForm(0.062, 0.062, 10, 1, 57 / 360);
    expect(macDurFrac).toBeCloseTo(7.5845, 4);
    expect(macDurFracClosed).toBeCloseTo(7.5845, 4);

    // Baywhite (H = 4, Gap = +3.74): price-risk dominated
    const bayUp = computeHorizonYield(0.062, 0.062, 0.072, 10, 1, 4);
    expect(bayUp.fvCoupons).toBeCloseTo(27.609, 3);
    expect(bayUp.salePrice).toBeCloseTo(95.263, 3);
    expect(bayUp.realizedHorizonYield).toBeCloseTo(0.0528, 3);

    const bayDown = computeHorizonYield(0.062, 0.062, 0.052, 10, 1, 4);
    expect(bayDown.fvCoupons).toBeCloseTo(26.802, 3);
    expect(bayDown.salePrice).toBeCloseTo(105.043, 3);
    expect(bayDown.realizedHorizonYield).toBeCloseTo(0.0716, 3);

    // Hightest (H = 8, Gap = -0.26): immunized near MacDur
    const highUp = computeHorizonYield(0.062, 0.062, 0.072, 10, 1, 8);
    const highDown = computeHorizonYield(0.062, 0.062, 0.052, 10, 1, 8);
    expect(highUp.realizedHorizonYield).toBeCloseTo(0.0624, 3);
    expect(highDown.realizedHorizonYield).toBeCloseTo(0.0617, 3);

    // VFO (H = 10, Gap = -2.26): reinvestment-risk dominated
    const vfoUp = computeHorizonYield(0.062, 0.062, 0.072, 10, 1, 10);
    const vfoDown = computeHorizonYield(0.062, 0.062, 0.052, 10, 1, 10);
    expect(vfoUp.fvCoupons).toBeCloseTo(86.475, 3);
    expect(vfoUp.realizedHorizonYield).toBeCloseTo(0.0643, 3);
    expect(vfoDown.fvCoupons).toBeCloseTo(78.715, 3);
    expect(vfoDown.realizedHorizonYield).toBeCloseTo(0.0598, 3);
  });

  it('matches Romania 30Y 5.61% annual Knowledge Check (±50 bps)', () => {
    const macDur = computeMacaulayDurationClosedForm(0.0561, 0.0561, 30, 1, 0);
    expect(macDur).toBeCloseTo(15.16, 2);

    // Fyleton (H = 15, immunized)
    const h15Up = computeHorizonYield(0.0561, 0.0561, 0.0611, 30, 1, 15);
    const h15Down = computeHorizonYield(0.0561, 0.0561, 0.0511, 30, 1, 15);
    expect(h15Up.realizedHorizonYield).toBeCloseTo(0.05613, 4);
    expect(h15Down.realizedHorizonYield).toBeCloseTo(0.05624, 4);

    // Rook Point (H = 5, price-risk dominated)
    const h5Up = computeHorizonYield(0.0561, 0.0561, 0.0611, 30, 1, 5);
    const h5Down = computeHorizonYield(0.0561, 0.0561, 0.0511, 30, 1, 5);
    expect(h5Up.realizedHorizonYield).toBeCloseTo(0.04626, 4);
    expect(h5Down.realizedHorizonYield).toBeCloseTo(0.06659, 4);

    // Amy (H = 30, reinvestment-risk dominated)
    const h30Up = computeHorizonYield(0.0561, 0.0561, 0.0611, 30, 1, 30);
    const h30Down = computeHorizonYield(0.0561, 0.0561, 0.0511, 30, 1, 30);
    expect(h30Up.realizedHorizonYield).toBeCloseTo(0.05861, 4);
    expect(h30Down.realizedHorizonYield).toBeCloseTo(0.05367, 4);
  });

  it('matches negative-yield 5Y 0.50% annual Macaulay Duration (QSet Q3–Q4)', () => {
    const t0Cf = computeMacaulayDurationCashflow(0.005, -0.002, 5, 1, 0);
    const t0Closed = computeMacaulayDurationClosedForm(0.005, -0.002, 5, 1, 0);
    expect(t0Cf).toBeCloseTo(4.9515, 4);
    expect(t0Closed).toBeCloseTo(4.9515, 4);

    const frac = 91 / 360;
    const tFracCf = computeMacaulayDurationCashflow(0.005, -0.002, 5, 1, frac);
    const tFracClosed = computeMacaulayDurationClosedForm(0.005, -0.002, 5, 1, frac);
    expect(tFracCf).toBeCloseTo(4.6987, 4);
    expect(tFracClosed).toBeCloseTo(4.6987, 4);
  });

  it('satisfies Equation (2) === Equation (3) across positive, zero, negative yields and zero-coupon bonds', () => {
    const cases = [
      { c: 0.062, y: 0.062, T: 10, m: 1, frac: 0 },
      { c: 0.05, y: 0.0, T: 8, m: 2, frac: 0.35 },
      { c: 0.05, y: 1e-8, T: 8, m: 2, frac: 0.2 },
      { c: 0.04, y: -0.008, T: 12, m: 2, frac: 0.6 },
      { c: 0.0, y: 0.05, T: 15, m: 2, frac: 0.25 },
      { c: 0.0, y: 0.0, T: 7, m: 1, frac: 0.4 },
      { c: 0.0, y: -0.005, T: 5, m: 1, frac: 0.5 },
      { c: 0.11, y: 0.03, T: 30, m: 2, frac: 0.9 },
    ];

    for (const tc of cases) {
      const eq2 = computeMacaulayDurationCashflow(tc.c, tc.y, tc.T, tc.m, tc.frac);
      const eq3 = computeMacaulayDurationClosedForm(tc.c, tc.y, tc.T, tc.m, tc.frac);
      expect(eq3).toBeCloseTo(eq2, 8);
    }
  });

  it('enforces zero sale price risk when H === T and produces valid grid/domain guards', () => {
    const atMaturity = computeHorizonImmunization({
      ...DEFAULT_HORIZON_IMMUNIZATION_PARAMS,
      horizonYears: 10,
      yieldShockBps: 250,
    });
    expect(atMaturity.activeShock.salePrice).toBeCloseTo(100, 10);
    expect(atMaturity.capitalGainLoss).toBeCloseTo(0, 10);
    expect(atMaturity.reinvestmentGainLoss).toBeGreaterThan(0);
    expect(atMaturity.riskRegime).toBe('reinvestment-risk');

    // Sanitize NaN and out-of-range inputs cleanly
    const guarded = computeHorizonImmunization({
      couponRate: Number.NaN,
      initialYtm: -0.99,
      maturityYears: 5,
      frequency: 2,
      horizonYears: 20, // clamped to 5
      yieldShockBps: Number.POSITIVE_INFINITY,
      fractionalPeriod: -2,
    });
    expect(Number.isFinite(guarded.macDurCashflow)).toBe(true);
    expect(Number.isFinite(guarded.macDurClosedForm)).toBe(true);
    expect(guarded.horizonYears).toBe(5);
    expect(guarded.fractionalPeriod).toBe(0);

    // Grid dimensions and finite values
    const grid = computeHorizonYieldGrid(DEFAULT_HORIZON_IMMUNIZATION_PARAMS, 25);
    expect(grid.xValues).toHaveLength(10);
    expect(grid.yValues).toHaveLength(25);
    expect(grid.values).toHaveLength(25);
    expect(grid.values[0]).toHaveLength(10);
    expect(Number.isFinite(grid.minVal)).toBe(true);
    expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
  });
});
