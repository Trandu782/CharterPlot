import { describe, expect, it } from 'vitest';
import {
  computeFcffFcfeRiSgr,
  computeSgrIsoGrid,
  DEFAULT_FCFF_SGR_PARAMS,
  type FcffFcfeRiSgrParams,
} from './fcff-fcfe-ri-sgr';

describe('FCFF, FCFE, EBITDA, Residual Income & SGR Triad (2027 L1 V5 LM 6)', () => {
  it('reproduces Excelitate FCFE worked example verbatim (LM 6 PDF p. 166)', () => {
    const res = computeFcffFcfeRiSgr({
      ...DEFAULT_FCFF_SGR_PARAMS,
      ni: 4.8,
      dep: 0.7,
      dWc: 4.0, // ΔInv(+2) + ΔAR(+1) - ΔAP(-1) = +4.0M cash outflow
      capEx: 2.0,
      dDebt: 0.6,
    });

    expect(res.cfo).toBeCloseTo(1.5, 6);
    expect(res.fcfe).toBeCloseTo(0.1, 6); // $100,000
  });

  it('reproduces Excelitate FCFF worked example and exact EBITDA equivalence (LM 6 PDF p. 171)', () => {
    const res = computeFcffFcfeRiSgr({
      ...DEFAULT_FCFF_SGR_PARAMS,
      ni: 4.8,
      dep: 0.7,
      dWc: 2.0, // gives CFO = 4.8 + 0.7 - 2.0 = 3.5M
      capEx: 1.5,
      intExpense: 0.84,
      taxRate: 0.2,
    });

    expect(res.cfo).toBeCloseTo(3.5, 6);
    expect(res.afterTaxInterest).toBeCloseTo(0.672, 6);
    expect(res.fcff).toBeCloseTo(2.672, 6); // $2,672,000
    expect(res.ebitda).toBeCloseTo(7.54, 6); // 4.8/0.8 + 0.84 + 0.7
    expect(res.fcffEbitda).toBeCloseTo(2.672, 6);
    expect(res.fcffIdentityDiff).toBeLessThan(1e-10);
  });

  it('reproduces Excelitate Residual Income worked example verbatim (LM 6 PDF p. 178)', () => {
    const res = computeFcffFcfeRiSgr({
      ...DEFAULT_FCFF_SGR_PARAMS,
      ni: 4.8,
      bve: 14.0,
      re: 0.085,
    });

    expect(res.eps).toBeCloseTo(4.8, 6);
    expect(res.equityCharge).toBeCloseTo(1.19, 6);
    expect(res.residualIncome).toBeCloseTo(3.61, 6); // $3.61/share
    expect(res.isValueCreating).toBe(true);
  });

  it('reproduces Swisserv AG SGR Triad worked example verbatim (LM 6 PDF pp. 195–196)', () => {
    const res = computeFcffFcfeRiSgr({
      ...DEFAULT_FCFF_SGR_PARAMS,
      ni: 4.8,
      dep: 0.7,
      dWc: 2.0,
      capEx: 1.5,
      intExpense: 0.84,
      taxRate: 0.2,
      dDebt: 1.12, // DR (9.333 / 23.333 = 40%) * netInv (2.8) = 1.12 -> FCFE = 3.12M
      bve: 14.0,
      totalDebt: 9.333,
      dividends: 2.0,
    });

    expect(res.fcff).toBeCloseTo(2.672, 4);
    expect(res.fcfe).toBeCloseTo(3.12, 4);
    expect(res.nopat).toBeCloseTo(5.472, 4);
    expect(res.totalCapital).toBeCloseTo(23.333, 4);
    expect(res.roe).toBeCloseTo(4.8 / 14.0, 5); // 34.29%
    expect(res.roic).toBeCloseTo(5.472 / 23.333, 5); // 23.45%
    expect(res.divSgr).toBeCloseTo(0.2, 4); // 20.0%
    expect(res.fcfeSgr).toBeCloseTo(0.12, 4); // 12.0%
    expect(res.fcffSgr).toBeCloseTo(0.12, 3); // 12.0% (2.8 / 23.333 = 0.1200017)
  });

  it('satisfies exact analytical bridge identities across arbitrary parameters', () => {
    const sample: FcffFcfeRiSgrParams = {
      ...DEFAULT_FCFF_SGR_PARAMS,
      ni: 7.35,
      dep: 1.85,
      dWc: -0.9,
      capEx: 3.1,
      intExpense: 1.4,
      taxRate: 0.28,
      dDebt: -0.5,
      bve: 22.0,
      totalDebt: 11.0,
    };

    const res = computeFcffFcfeRiSgr(sample);

    expect(res.fcff).toBeCloseTo(res.fcffEbitda, 10);
    expect(res.fcffIdentityDiff).toBeLessThan(1e-10);
    expect(res.fcfe).toBeCloseTo(res.fcfeFromFcff, 10);
    expect(res.fcfeIdentityDiff).toBeLessThan(1e-10);

    // When net debt issuance equals DR * net investment, FCFE equals target-DR FCFE
    const drRes = computeFcffFcfeRiSgr({
      ...sample,
      dDebt: res.targetDrDebtIssuance,
    });
    expect(drRes.fcfe).toBeCloseTo(drRes.fcfeFromTargetDr, 10);
    expect(drRes.drDebtGap).toBeCloseTo(0, 10);
  });

  it('identifies value-destroying negative residual income when ROE < r_e', () => {
    const res = computeFcffFcfeRiSgr({
      ...DEFAULT_FCFF_SGR_PARAMS,
      ni: 1.0,
      bve: 16.0,
      re: 0.12,
    });

    expect(res.eps).toBeCloseTo(1.0, 6);
    expect(res.roe).toBeCloseTo(0.0625, 6);
    expect(res.economicSpread).toBeLessThan(0);
    expect(res.residualIncome).toBeCloseTo(-0.92, 6);
    expect(res.isValueCreating).toBe(false);
  });

  it('produces a valid, strictly monotonic iso-SGR sensitivity grid', () => {
    const grid = computeSgrIsoGrid(DEFAULT_FCFF_SGR_PARAMS, 26);

    expect(grid.xValues).toHaveLength(26);
    expect(grid.yValues).toHaveLength(26);
    expect(grid.values).toHaveLength(26);
    expect(grid.xValues[0]).toBeCloseTo(0.05, 6);
    expect(grid.xValues[25]).toBeCloseTo(0.9, 6);
    expect(grid.yValues[0]).toBeCloseTo(0.04, 6);
    expect(grid.yValues[25]).toBeCloseTo(0.4, 6);
    expect(grid.minVal).toBeCloseTo(0.002, 6);
    expect(grid.clampedMaxVal).toBeCloseTo(0.36, 6);

    for (let y = 0; y < 26; y++) {
      expect(grid.values[y]).toHaveLength(26);
      for (let x = 0; x < 26; x++) {
        const val = grid.values[y]?.[x];
        expect(val).not.toBeNull();
        expect(val).toBeCloseTo((grid.xValues[x] ?? 0) * (grid.yValues[y] ?? 0), 10);
        if (x > 0) {
          expect(val!).toBeGreaterThan(grid.values[y]![x - 1]!);
        }
        if (y > 0) {
          expect(val!).toBeGreaterThan(grid.values[y - 1]![x]!);
        }
      }
    }
  });

  it('sanitizes NaN, Infinity, zero equity, and extreme tax rates safely', () => {
    const res = computeFcffFcfeRiSgr({
      viewMode: Number.NaN,
      ni: Number.NaN,
      dep: Number.POSITIVE_INFINITY,
      dWc: Number.NEGATIVE_INFINITY,
      capEx: -5,
      intExpense: Number.NaN,
      taxRate: 1.5, // clamped to 0.99
      dDebt: Number.NaN,
      bve: 0, // clamped to 0.01
      totalDebt: -10, // clamped to 0
      re: 0, // clamped to 0.001
      dividends: -3, // clamped to 0
    });

    const numericFields = [
      res.cfo,
      res.fcfe,
      res.fcff,
      res.ebitda,
      res.fcffEbitda,
      res.residualIncome,
      res.roe,
      res.roic,
      res.divSgr,
      res.fcfeSgr,
      res.fcffSgr,
    ];
    for (const v of numericFields) {
      expect(Number.isFinite(v)).toBe(true);
    }

    const zeroNi = computeFcffFcfeRiSgr({ ...DEFAULT_FCFF_SGR_PARAMS, ni: 0, intExpense: 0 });
    expect(Number.isFinite(zeroNi.divSgr)).toBe(true);
    expect(Number.isFinite(zeroNi.fcfeSgr)).toBe(true);
    expect(Number.isFinite(zeroNi.fcffSgr)).toBe(true);
    expect(zeroNi.divSgr).toBe(0);
    expect(zeroNi.fcfeSgr).toBe(0);
    expect(zeroNi.fcffSgr).toBe(0);
  });
});
