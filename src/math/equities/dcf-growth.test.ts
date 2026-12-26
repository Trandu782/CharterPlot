import { describe, expect, it } from 'vitest';
import {
  computeDcfSensitivityGrid,
  computeTwoStageDcf,
  DCF_MIN_SPREAD,
} from './dcf-growth';

describe('dcf-growth golden math', () => {
  it('collapses to exact Gordon Growth Model when highGrowthYears = 0', () => {
    const res = computeTwoStageDcf({
      d0: 4,
      shortTermGrowth: 0.2,
      highGrowthYears: 0,
      longTermGrowth: 0.03,
      requiredReturn: 0.08,
      marketPrice: 80,
    });
    const expectedGgm = (4 * 1.03) / (0.08 - 0.03);
    expect(res.intrinsicValue).toBeCloseTo(expectedGgm, 6);
    expect(res.stage1PvSum).toBeCloseTo(0, 6);
    expect(res.terminalValueShare).toBeCloseTo(1, 6);
  });

  it('produces identical intrinsic value regardless of n when g_s equals g_l', () => {
    const n0 = computeTwoStageDcf({
      d0: 2.5,
      shortTermGrowth: 0.04,
      highGrowthYears: 0,
      longTermGrowth: 0.04,
      requiredReturn: 0.10,
      marketPrice: 50,
    });
    const n5 = computeTwoStageDcf({
      d0: 2.5,
      shortTermGrowth: 0.04,
      highGrowthYears: 5,
      longTermGrowth: 0.04,
      requiredReturn: 0.10,
      marketPrice: 50,
    });
    expect(n5.intrinsicValue).toBeCloseTo(n0.intrinsicValue, 6);
  });

  it('satisfies stage1PvSum + pvTerminalValue === intrinsicValue', () => {
    const res = computeTwoStageDcf({
      d0: 3.2,
      shortTermGrowth: 0.14,
      highGrowthYears: 5,
      longTermGrowth: 0.035,
      requiredReturn: 0.095,
      marketPrice: 88,
    });
    expect(res.stage1PvSum + res.pvTerminalValue).toBeCloseTo(res.intrinsicValue, 6);
  });

  it('recovers marketPrice exactly when plugging impliedConstantGrowth back into GGM', () => {
    const params = {
      d0: 3.2,
      shortTermGrowth: 0.14,
      highGrowthYears: 5,
      longTermGrowth: 0.035,
      requiredReturn: 0.095,
      marketPrice: 88,
    };
    const res = computeTwoStageDcf(params);
    const recoveredPrice =
      (params.d0 * (1 + res.impliedConstantGrowth)) /
      (params.requiredReturn - res.impliedConstantGrowth);
    expect(recoveredPrice).toBeCloseTo(params.marketPrice, 6);
  });

  it('enforces 25 bps domain guardrail when g_l >= r_e', () => {
    const res = computeTwoStageDcf({
      d0: 3,
      shortTermGrowth: 0.12,
      highGrowthYears: 3,
      longTermGrowth: 0.12,
      requiredReturn: 0.08,
      marketPrice: 100,
    });
    expect(res.domainClamped).toBe(true);
    expect(res.effectiveLongTermGrowth).toBeCloseTo(0.08 - DCF_MIN_SPREAD, 6);
    expect(Number.isFinite(res.intrinsicValue)).toBe(true);
  });

  it('shows strict monotonicity in sensitivity grid (higher r_e lowers IV, higher g_l raises IV)', () => {
    const grid = computeDcfSensitivityGrid({
      d0: 3.2,
      shortTermGrowth: 0.14,
      highGrowthYears: 5,
      longTermGrowth: 0.03,
      requiredReturn: 0.10,
      marketPrice: 85,
    }, { gridSize: 12, reMin: 0.08, reMax: 0.14, glMin: 0.01, glMax: 0.06 });

    // Row 0 (g_l = 1%): strictly decreasing across r_e
    const row0 = grid.values[0]!;
    for (let i = 1; i < row0.length; i++) {
      expect(row0[i]!).toBeLessThan(row0[i - 1]!);
    }
    // Last column (r_e = 14%): strictly increasing across g_l
    const lastCol = grid.reValues.length - 1;
    for (let g = 1; g < grid.glValues.length; g++) {
      expect(grid.values[g]![lastCol]!).toBeGreaterThan(grid.values[g - 1]![lastCol]!);
    }
  });
});
