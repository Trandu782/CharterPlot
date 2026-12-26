import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MARKET_CONCENTRATION_PARAMS,
  computeConcentrationFromSales,
  computeMarketConcentration,
} from './market-concentration';

describe('computeMarketConcentration — 2027 CFA L1 Vol 2 LM 1 (Market Structures)', () => {
  it('matches the 8-producer Merger Box example pre- and post-merger (PDF pp. 50–51)', () => {
    // Default params correspond to [35, 25, 20, 10, 2.5, 2.5, 2.5, 2.5] with N = 3.
    const preResult = computeMarketConcentration({
      ...DEFAULT_MARKET_CONCENTRATION_PARAMS,
      mergerMode: 0,
      topN: 3,
      measureMode: 0,
    });

    expect(preResult.isValid).toBe(true);
    expect(preResult.pre.firmCount).toBe(8);
    expect(preResult.pre.crN).toBeCloseTo(0.8, 6);
    expect(preResult.pre.hhiTopN).toBeCloseTo(0.225, 6);
    expect(preResult.pre.hhiFull).toBeCloseTo(0.2375, 6);
    expect(preResult.merger.applied).toBe(false);
    expect(preResult.activeDeltaHhi).toBeCloseTo(0, 10);

    // Pre-merger CR_4 check
    const preCr4 = computeMarketConcentration({
      ...DEFAULT_MARKET_CONCENTRATION_PARAMS,
      mergerMode: 0,
      topN: 4,
    });
    expect(preCr4.pre.crN).toBeCloseTo(0.9, 6);

    // Post-merger: #1 (35%) + #2 (25%) = 60%
    const postTop3 = computeMarketConcentration({
      ...DEFAULT_MARKET_CONCENTRATION_PARAMS,
      mergerMode: 1,
      topN: 3,
      measureMode: 0,
    });

    expect(postTop3.merger.applied).toBe(true);
    expect(postTop3.post.firmCount).toBe(7);
    expect(postTop3.post.firms[0]?.share).toBeCloseTo(0.6, 6);
    expect(postTop3.post.firms[0]?.isMerged).toBe(true);
    expect(postTop3.post.crN).toBeCloseTo(0.9, 6);
    expect(postTop3.post.hhiTopN).toBeCloseTo(0.41, 6);
    expect(postTop3.post.hhiFull).toBeCloseTo(0.4125, 6);
    expect(postTop3.merger.exactDeltaHhiFull).toBeCloseTo(2 * 0.35 * 0.25, 10);
    expect(postTop3.merger.deltaHhiFull).toBeCloseTo(0.175, 10);
    // Top-3 HHI jumps by 0.185 = 0.175 (cross-term) + 0.010 (10% firm entering Top 3)
    expect(postTop3.merger.deltaHhiTopN).toBeCloseTo(0.185, 6);
    expect(postTop3.merger.topNBoundaryEffect).toBeCloseTo(0.01, 6);

    const postTop4 = computeMarketConcentration({
      ...DEFAULT_MARKET_CONCENTRATION_PARAMS,
      mergerMode: 1,
      topN: 4,
    });
    expect(postTop4.post.crN).toBeCloseTo(0.925, 6);
  });

  it('matches Example 4 — 10 equal suppliers at 10% each, N = 4 (PDF p. 51)', () => {
    const result = computeMarketConcentration({
      share1: 10,
      share2: 10,
      share3: 10,
      share4: 10,
      fringeTotal: 60,
      fringeCount: 6,
      topN: 4,
      mergerMode: 0,
      measureMode: 1,
    });

    expect(result.isValid).toBe(true);
    expect(result.pre.firmCount).toBe(10);
    expect(result.pre.crN).toBeCloseTo(0.4, 6);
    expect(result.pre.hhiTopN).toBeCloseTo(0.04, 6);
    expect(result.pre.hhiFull).toBeCloseTo(0.1, 6);
    expect(result.effectiveFirmsPre).toBeCloseTo(10, 6);
    expect(result.pre.effectiveFirmsFull).toBeCloseTo(10, 6);
  });

  it('matches Question Set Q1–Q2 — sales normalization [300, 250, 200, 150, 100, 50] (PDF pp. 51–52)', () => {
    const sales = [300, 250, 200, 150, 100, 50];
    const result = computeConcentrationFromSales(sales, 4, null, 0);

    expect(result.isValid).toBe(true);
    expect(result.pre.totalRaw).toBeCloseTo(1050, 6);
    expect(result.pre.crN).toBeCloseTo(900 / 1050, 6);
    expect(result.pre.crN).toBeCloseTo(0.857143, 5);
    // Unsorted sales must produce identical concentration metrics
    const unsorted = computeConcentrationFromSales([50, 200, 300, 100, 250, 150], 4, null, 0);
    expect(unsorted.pre.crN).toBeCloseTo(result.pre.crN, 10);
    expect(unsorted.pre.hhiFull).toBeCloseTo(result.pre.hhiFull, 10);
  });

  it('matches Question Set Q3 — [35, 25, 20, 10, 10] gives HHI_3 = 0.225 (PDF p. 52)', () => {
    const result = computeConcentrationFromSales([35, 25, 20, 10, 10], 3, null, 0);

    expect(result.isValid).toBe(true);
    expect(result.pre.crN).toBeCloseTo(0.8, 6);
    expect(result.pre.hhiTopN).toBeCloseTo(0.225, 6);
    expect(result.pre.hhiFull).toBeCloseTo(0.245, 6);
  });

  it('satisfies exact algebraic merger identity (s_i + s_j)^2 - (s_i^2 + s_j^2) = 2 s_i s_j for all modes', () => {
    for (const mergerMode of [1, 2, 3] as const) {
      const result = computeMarketConcentration({
        share1: 42,
        share2: 24,
        share3: 18,
        share4: 9,
        fringeTotal: 7,
        fringeCount: 3,
        topN: 3,
        mergerMode,
        measureMode: 1,
      });

      expect(result.merger.applied).toBe(true);
      const { shareA, shareB, exactDeltaHhiFull, deltaHhiFull } = result.merger;
      const lhs = (shareA + shareB) ** 2 - (shareA ** 2 + shareB ** 2);
      expect(lhs).toBeCloseTo(2 * shareA * shareB, 12);
      expect(exactDeltaHhiFull).toBeCloseTo(2 * shareA * shareB, 12);
      expect(deltaHhiFull).toBeCloseTo(exactDeltaHhiFull, 12);

      // Merged firm breakdown reconciles to squared combined share
      const mergedFirm = result.post.firms.find((f) => f.isMerged);
      expect(mergedFirm).toBeDefined();
      expect((mergedFirm?.baseShareSq ?? 0) + (mergedFirm?.crossTermSq ?? 0)).toBeCloseTo(
        mergedFirm?.shareSq ?? 0,
        12,
      );
    }
  });

  it('handles edge cases: all-zero guard, single monopoly HHI = 1, and NaN sanitization', () => {
    const zeroResult = computeMarketConcentration({
      share1: 0,
      share2: 0,
      share3: 0,
      share4: 0,
      fringeTotal: 0,
      fringeCount: 4,
      topN: 3,
      mergerMode: 1,
      measureMode: 1,
    });
    expect(zeroResult.isValid).toBe(false);
    expect(zeroResult.pre.crN).toBe(0);
    expect(zeroResult.activeHhiPre).toBe(0);
    expect(zeroResult.effectiveFirmsPre).toBe(0);
    expect(Number.isFinite(zeroResult.activeDeltaHhi)).toBe(true);

    const monopoly = computeMarketConcentration({
      share1: 100,
      share2: 0,
      share3: 0,
      share4: 0,
      fringeTotal: 0,
      fringeCount: 0,
      topN: 3,
      mergerMode: 1,
      measureMode: 1,
    });
    expect(monopoly.isValid).toBe(true);
    expect(monopoly.pre.firmCount).toBe(1);
    expect(monopoly.pre.crN).toBeCloseTo(1, 10);
    expect(monopoly.pre.hhiFull).toBeCloseTo(1, 10);
    expect(monopoly.effectiveFirmsPre).toBeCloseTo(1, 10);
    expect(monopoly.merger.applied).toBe(false);

    const nanSanitized = computeMarketConcentration({
      share1: Number.NaN,
      share2: Number.POSITIVE_INFINITY,
      share3: -15,
      share4: 10,
      fringeTotal: Number.NaN,
      fringeCount: Number.NaN,
      topN: Number.NaN,
      mergerMode: 99,
      measureMode: -1,
    });
    expect(Number.isFinite(nanSanitized.pre.crN)).toBe(true);
    expect(Number.isFinite(nanSanitized.pre.hhiTopN)).toBe(true);
    expect(Number.isFinite(nanSanitized.pre.hhiFull)).toBe(true);
    expect(nanSanitized.mergerMode).toBe(3);
    expect(nanSanitized.measureMode).toBe(0);
  });
});
