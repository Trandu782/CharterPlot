import { describe, expect, it } from 'vitest';
import {
  computeRepoMarginAnalytics,
  computeRepoMarginGrid,
  DEFAULT_REPO_MARGIN_PARAMS,
} from './repo-margin-mechanics';

describe('repo-margin-mechanics (2027 CFA L1 V6 LM 4)', () => {
  it('matches the 30-day USD 100M US Treasury repo worked example (Exhibit 4 & Knowledge Check)', () => {
    const result = computeRepoMarginAnalytics({
      mode: 0,
      securityPrice0: 100,
      initialMargin: 1.02,
      repoRate: 0.0025,
      repoTermDays: 30,
      elapsedDays: 5,
      dayCountBasis: 360,
      collateralPriceRatio: 1.03,
    });

    expect(result.purchasePrice0).toBeCloseTo(98_039_215.69, 2);
    expect(result.selfFundedGap).toBeCloseTo(1_960_784.31, 2);
    expect(result.haircut).toBeCloseTo(1 - 1 / 1.02, 8);
    expect(result.haircut * 100).toBeCloseTo(1.9608, 4);
    expect(result.repurchasePriceT).toBeCloseTo(98_059_640.52, 2);
    expect(result.purchasePriceT).toBeCloseTo(98_042_619.83, 2);
    expect(result.variationMargin).toBeCloseTo(-2_996_527.78, 2);
    expect(result.marginStatus).toBe('release');
    // Face value to release: |VM| / 1.03 = 2,909,250.27 (~2.91M)
    expect(result.collateralActionFaceValue).toBeCloseTo(2_909_250.27, 2);
    expect(result.collateralActionFaceValueM).toBeCloseTo(2.91, 2);
    expect(result.breakevenCollateralPrice).toBeCloseTo(100_003_472.22, 2);
  });

  it('matches the reverse-repo short-sale worked example at 99% buyback (LM 4, PDF p. 103)', () => {
    const result = computeRepoMarginAnalytics({
      mode: 1,
      securityPrice0: 100,
      initialMargin: 1.0,
      repoRate: 0.0025,
      repoTermDays: 30,
      elapsedDays: 30,
      dayCountBasis: 360,
      collateralPriceRatio: 0.99,
    });

    expect(result.purchasePrice0).toBeCloseTo(100_000_000, 2);
    expect(result.haircut).toBeCloseTo(0, 10);
    expect(result.repurchasePriceT).toBeCloseTo(100_020_833.33, 2);
    expect(result.reverseRepoProfit).toBeCloseTo(1_020_833.33, 2);
    expect(result.breakevenShortPriceRatio).toBeCloseTo(
      1 + (0.0025 * 30) / 360,
      8,
    );
  });

  it('handles negative special repo rates in reverse-repo short sales', () => {
    const result = computeRepoMarginAnalytics({
      mode: 1,
      securityPrice0: 100,
      initialMargin: 1.0,
      repoRate: -0.012,
      repoTermDays: 30,
      elapsedDays: 30,
      dayCountBasis: 360,
      collateralPriceRatio: 1.0,
    });

    // At -1.20% for 30/360 days, repo interest is -$100,000
    expect(result.totalRepoInterest).toBeCloseTo(-100_000, 2);
    expect(result.repurchasePriceT).toBeCloseTo(99_900_000, 2);
    expect(result.reverseRepoProfit).toBeCloseTo(-100_000, 2);
    expect(result.breakevenShortPriceRatio).toBeCloseTo(0.999, 6);
  });

  it('triggers a margin call when collateral value drops below required margin', () => {
    const result = computeRepoMarginAnalytics({
      mode: 0,
      securityPrice0: 100,
      initialMargin: 1.02,
      repoRate: 0.0025,
      repoTermDays: 30,
      elapsedDays: 15,
      dayCountBasis: 360,
      collateralPriceRatio: 0.96,
    });

    expect(result.variationMargin).toBeGreaterThan(0);
    expect(result.marginStatus).toBe('call');
    expect(result.variationMargin).toBeCloseTo(4_010_416.67, 2);
    expect(result.collateralActionFaceValue).toBeCloseTo(4_010_416.67 / 0.96, 1);
  });

  it('enforces IM = 1.00 => haircut = 0 and clamps elapsedDays to [1, repoTermDays]', () => {
    const clampedHigh = computeRepoMarginAnalytics({
      ...DEFAULT_REPO_MARGIN_PARAMS,
      initialMargin: 0.85,
      repoTermDays: 14,
      elapsedDays: 60,
    });
    expect(clampedHigh.initialMargin).toBe(1);
    expect(clampedHigh.haircut).toBe(0);
    expect(clampedHigh.elapsedDays).toBe(14);
    expect(clampedHigh.purchasePriceT).toBeCloseTo(clampedHigh.repurchasePriceT, 6);

    const clampedLow = computeRepoMarginAnalytics({
      ...DEFAULT_REPO_MARGIN_PARAMS,
      repoTermDays: 30,
      elapsedDays: -5,
    });
    expect(clampedLow.elapsedDays).toBe(1);
  });

  it('sanitizes non-finite (NaN/Infinity) and invalid zero/negative collateral ratios', () => {
    const sanitized = computeRepoMarginAnalytics({
      mode: Number.NaN,
      securityPrice0: Number.POSITIVE_INFINITY,
      initialMargin: Number.NaN,
      repoRate: Number.NaN,
      repoTermDays: Number.NaN,
      elapsedDays: Number.NaN,
      dayCountBasis: Number.NaN,
      collateralPriceRatio: -0.5,
    });

    expect(Number.isFinite(sanitized.purchasePrice0)).toBe(true);
    expect(Number.isFinite(sanitized.variationMargin)).toBe(true);
    expect(Number.isFinite(sanitized.collateralActionFaceValue)).toBe(true);
    expect(sanitized.mode).toBe(0);
    expect(sanitized.dayCountBasis).toBe(360);
    expect(sanitized.collateralPriceRatio).toBe(0.01);
  });

  it('produces a deterministic 2D Variation Margin grid matching analytics at the active point', () => {
    const gridA = computeRepoMarginGrid(DEFAULT_REPO_MARGIN_PARAMS, 31, 21);
    const gridB = computeRepoMarginGrid(DEFAULT_REPO_MARGIN_PARAMS, 31, 21);
    expect(gridA).toEqual(gridB);

    expect(gridA.xValues).toHaveLength(31);
    expect(gridA.yValues).toHaveLength(21);
    expect(gridA.values).toHaveLength(21);
    expect(gridA.values[0]).toHaveLength(31);
    expect(gridA.minVal).toBeLessThan(0);
    expect(gridA.clampedMaxVal).toBeGreaterThan(0);

    // Higher IM (top rows) demands more collateral -> higher VM for fixed price ratio
    expect(gridA.values[20]![15]!).toBeGreaterThan(gridA.values[0]![15]!);
    // Higher collateral price % (right cols) reduces VM for fixed IM
    expect(gridA.values[10]![30]!).toBeLessThan(gridA.values[10]![0]!);

    // Exact point check using matching coordinates
    const analytics = computeRepoMarginAnalytics(DEFAULT_REPO_MARGIN_PARAMS);
    const exactGrid = computeRepoMarginGrid(
      { ...DEFAULT_REPO_MARGIN_PARAMS, collateralPriceRatio: 1.0, initialMargin: 1.0 },
      3,
      3,
    );
    expect(exactGrid.xValues[1]).toBeCloseTo(1.0, 6);
    expect(exactGrid.yValues[0]).toBeCloseTo(1.0, 6);
    const atOrigin = computeRepoMarginAnalytics({
      ...DEFAULT_REPO_MARGIN_PARAMS,
      collateralPriceRatio: 1.0,
      initialMargin: 1.0,
    });
    expect(exactGrid.values[0]![1]).toBeCloseTo(atOrigin.variationMarginM, 6);
    expect(Number.isFinite(analytics.variationMarginM)).toBe(true);
  });

  it('respects ACT/365 vs ACT/360 day-count conventions', () => {
    const base = {
      mode: 0,
      securityPrice0: 100,
      initialMargin: 1.02,
      repoRate: 0.04,
      repoTermDays: 30,
      elapsedDays: 30,
      collateralPriceRatio: 1.0,
    };
    const act360 = computeRepoMarginAnalytics({ ...base, dayCountBasis: 360 });
    const act365 = computeRepoMarginAnalytics({ ...base, dayCountBasis: 365 });

    expect(act360.totalRepoInterest).toBeGreaterThan(act365.totalRepoInterest);
    expect(act360.totalRepoInterest / act365.totalRepoInterest).toBeCloseTo(365 / 360, 6);
  });
});
