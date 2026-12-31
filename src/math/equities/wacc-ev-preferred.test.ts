import { describe, expect, it } from 'vitest';
import {
  computeFinitePreferredPrice,
  computePerpetualPreferredPrice,
  computePreferredPriceGrid,
  computeWaccEvPreferred,
  DEFAULT_WACC_PREFERRED_PARAMS,
  WACC_PREFERRED_MIN_SPREAD,
} from './wacc-ev-preferred';

describe('wacc-ev-preferred (2027 CFA L1 V5 LM 6)', () => {
  it('reproduces Monte Cabrio finite-maturity preferred stock example (LM 6 Eq. 28)', () => {
    const res = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      faceValue: 1000,
      dividendRate: 0.0675,
      maturityYears: 5,
      preferredRequiredReturn: 0.075,
    });

    expect(res.preferred.annualDividend).toBeCloseTo(67.5, 6);
    expect(res.preferred.finiteIntrinsicValue).toBeCloseTo(969.66, 2);
    expect(res.preferred.finiteIntrinsicValue).toBeCloseTo(969.65586, 4);
    expect(res.preferred.finiteIntrinsicValue).toBeLessThan(1000);
  });

  it('reproduces Monte Corsa perpetual preferred stock implied yield (LM 6 Eq. 29)', () => {
    const res = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      faceValue: 1000,
      dividendRate: 0.08,
      preferredMarketPrice: 1020,
    });

    expect(res.preferred.annualDividend).toBeCloseTo(80, 6);
    // 80 / 1020 = 0.07843137... (7.8431% / 7.84%)
    expect(res.preferred.impliedYield).toBeCloseTo(80 / 1020, 8);
    expect(res.preferred.impliedYield * 100).toBeCloseTo(7.8431, 4);
  });

  it('reproduces Belchamp FCFE-FCFF consistency bridge (LM 6 Eq. 24-27)', () => {
    const res = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      fcfe0: 40,
      fcff0: 43,
      fcfeGrowth: 0.02,
      requiredReturn: 0.12,
      marketValueDebt: 104,
      wacc: 0.1056,
    });

    expect(res.parity.ivFcfe).toBeCloseTo(408, 6);
    expect(res.parity.firmValue).toBeCloseTo(512, 6);
    expect(res.parity.waccClamped).toBe(false);
    expect(res.parity.growthClamped).toBe(false);

    // Exact parity check: plugging solved g_fcff back recovers FirmValue
    const gFcff = res.parity.impliedFcffGrowth;
    const recoveredFirmValue =
      (res.parity.fcff0 * (1 + gFcff)) / (res.parity.effectiveWacc - gFcff);
    expect(recoveredFirmValue).toBeCloseTo(res.parity.firmValue, 8);
    expect(res.parity.fcffCheckFirmValue).toBeCloseTo(512, 8);
  });

  it('reproduces MacArthur distress probability weighting (LM 6 KC)', () => {
    const res = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      fcfe0: 250,
      fcfeGrowth: 0.01,
      requiredReturn: 0.1,
      survivalProb: 2 / 3,
      liquidationValue: 0,
    });

    expect(res.distress.ivSurvival).toBeCloseTo(2805.5556, 3);
    expect(res.distress.ivWeighted).toBeCloseTo(1870.3704, 3);
    expect(res.distress.distressProb).toBeCloseTo(1 / 3, 6);
    expect(res.distress.expectedHaircutPct).toBeCloseTo(1 / 3, 6);
  });

  it('satisfies preferred stock analytical identities', () => {
    // When r_p === d_p, both finite and perpetual preferred price equal par FV
    const fv = 1000;
    const dp = 0.065;
    const d = fv * dp;
    for (const n of [1, 5, 15, 50]) {
      expect(computeFinitePreferredPrice(fv, d, dp, n)).toBeCloseTo(fv, 8);
    }
    expect(computePerpetualPreferredPrice(d, dp)).toBeCloseTo(fv, 8);

    // As n grows large, finite preferred converges to perpetual D / r_p
    const rp = 0.085;
    const perp = computePerpetualPreferredPrice(d, rp);
    const finite200 = computeFinitePreferredPrice(fv, d, rp, 200);
    const finite5 = computeFinitePreferredPrice(fv, d, rp, 5);
    expect(Math.abs(finite200 - perp)).toBeLessThan(0.001);
    expect(Math.abs(finite5 - perp)).toBeGreaterThan(Math.abs(finite200 - perp));
  });

  it('recovers FirmValue from solved g_fcff across multiple capital structures', () => {
    const cases = [
      { fcfe0: 25, fcff0: 32, fcfeGrowth: 0.03, requiredReturn: 0.11, wacc: 0.085, marketValueDebt: 200 },
      { fcfe0: 80, fcff0: 95, fcfeGrowth: 0.015, requiredReturn: 0.135, wacc: 0.11, marketValueDebt: 350 },
      { fcfe0: 50, fcff0: 50, fcfeGrowth: 0.04, requiredReturn: 0.1, wacc: 0.1, marketValueDebt: 0 },
    ];

    for (const c of cases) {
      const res = computeWaccEvPreferred({ ...DEFAULT_WACC_PREFERRED_PARAMS, ...c });
      const g = res.parity.impliedFcffGrowth;
      const recovered = (c.fcff0 * (1 + g)) / (res.parity.effectiveWacc - g);
      expect(recovered).toBeCloseTo(res.parity.firmValue, 7);
    }
  });

  it('clamps WACC <= r_e and enforces minimum growth spread', () => {
    const res = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      requiredReturn: 0.1,
      wacc: 0.14,
      fcfeGrowth: 0.11,
    });

    expect(res.parity.waccClamped).toBe(true);
    expect(res.parity.effectiveWacc).toBeCloseTo(0.1, 8);
    expect(res.parity.growthClamped).toBe(true);
    expect(res.parity.effectiveFcfeGrowth).toBeCloseTo(0.1 - WACC_PREFERRED_MIN_SPREAD, 8);
    expect(res.parity.spreadBps).toBeCloseTo(WACC_PREFERRED_MIN_SPREAD * 10000, 6);
    expect(Number.isFinite(res.parity.ivFcfe)).toBe(true);
  });

  it('produces exact endpoints for distress probability linear interpolation', () => {
    const p0 = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      survivalProb: 0,
      liquidationValue: 250,
    });
    const pHalf = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      survivalProb: 0.5,
      liquidationValue: 250,
    });
    const p1 = computeWaccEvPreferred({
      ...DEFAULT_WACC_PREFERRED_PARAMS,
      survivalProb: 1,
      liquidationValue: 250,
    });

    expect(p0.distress.ivWeighted).toBeCloseTo(250, 8);
    expect(p1.distress.ivWeighted).toBeCloseTo(p1.distress.ivSurvival, 8);
    expect(pHalf.distress.ivWeighted).toBeCloseTo(
      (250 + p1.distress.ivSurvival) / 2,
      8,
    );
  });

  it('generates a valid, deterministic preferred price grid', () => {
    const gridA = computePreferredPriceGrid(DEFAULT_WACC_PREFERRED_PARAMS, 26);
    const gridB = computePreferredPriceGrid(DEFAULT_WACC_PREFERRED_PARAMS, 26);

    expect(gridA).toEqual(gridB);
    expect(gridA.xValues).toHaveLength(26);
    expect(gridA.yValues).toHaveLength(26);
    expect(gridA.values).toHaveLength(26);
    expect(gridA.xValues[0]).toBeCloseTo(0.02, 6);
    expect(gridA.xValues[25]).toBeCloseTo(0.16, 6);
    expect(gridA.yValues[0]).toBe(1);
    expect(gridA.yValues[25]).toBe(50);
    expect(gridA.clampedMaxVal).toBeGreaterThan(gridA.minVal);

    for (const row of gridA.values) {
      expect(row).toHaveLength(26);
      for (const cell of row) {
        expect(cell).not.toBeNull();
        expect(Number.isFinite(cell!)).toBe(true);
        expect(cell!).toBeGreaterThan(0);
      }
    }

    // Price strictly decreases as r_p increases for fixed maturity
    const midRow = gridA.values[10]!;
    expect(midRow[0]!).toBeGreaterThan(midRow[25]!);
  });

  it('sanitizes NaN, Infinity, and zero-denominator edge inputs', () => {
    const res = computeWaccEvPreferred({
      viewMode: Number.NaN,
      faceValue: Number.NaN,
      dividendRate: Number.POSITIVE_INFINITY,
      preferredRequiredReturn: 0,
      maturityYears: -5,
      preferredMarketPrice: 0,
      fcfe0: Number.NaN,
      fcff0: 0,
      fcfeGrowth: Number.POSITIVE_INFINITY,
      requiredReturn: 0,
      wacc: Number.NEGATIVE_INFINITY,
      marketValueDebt: -10,
      survivalProb: 1.5,
      liquidationValue: Number.NaN,
    });

    expect(Number.isFinite(res.preferred.finiteIntrinsicValue)).toBe(true);
    expect(Number.isFinite(res.preferred.perpetualIntrinsicValue)).toBe(true);
    expect(Number.isFinite(res.preferred.impliedYield)).toBe(true);
    expect(Number.isFinite(res.parity.ivFcfe)).toBe(true);
    expect(Number.isFinite(res.parity.firmValue)).toBe(true);
    expect(Number.isFinite(res.parity.impliedFcffGrowth)).toBe(true);
    expect(Number.isFinite(res.distress.ivWeighted)).toBe(true);
    expect(res.distress.survivalProb).toBe(1);
    expect(res.parity.marketValueDebt).toBe(0);
  });
});
