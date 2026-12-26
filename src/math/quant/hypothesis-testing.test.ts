import { describe, expect, it } from 'vitest';
import { canonicalizeParams } from '@/engine/url-codec';
import { hypothesisTestingDefinition } from '@/visualizers/qm-hypothesis-testing-power/definition';
import {
  buildPowerGrid,
  computeChiSquareIndependence,
  computeCorrelationT,
  computeHypothesisPowerGrid,
  computeHypothesisTest,
  computePairedT,
  computeSingleMeanT,
  computeSingleVarianceChi2,
  computeSpearmanRankCorr,
  computeTwoMeansT,
  computeTwoVariancesF,
  DEFAULT_HYPOTHESIS_TESTING_PARAMS,
  ETF_CONTINGENCY_OBSERVED,
} from './hypothesis-testing';

describe('Hypothesis Testing & Power Suite (2027 CFA L1 V1 LM 7)', () => {
  it('matches Worked Example 1: MSCI World Value Single-Mean t-Test (Exhibit 15, PDF pp. 346-350, 365)', () => {
    const res5 = computeSingleMeanT({
      sampleMean: 0.0717,
      nullMean: 0,
      sampleStdDev: 0.1902,
      sampleSize: 44,
      alpha: 0.05,
      tailType: 1,
      altMean: 0.08,
    });
    expect(res5.df1).toBe(43);
    expect(res5.testStatistic).toBeCloseTo(2.5006, 3);
    expect(res5.criticalHigh).toBeCloseTo(1.6811, 3);
    expect(res5.criticalLow).toBeNull();
    expect(res5.pValue).toBeCloseTo(0.0081, 3);
    expect(res5.rejectNull).toBe(true);

    const res1 = computeSingleMeanT({
      sampleMean: 0.0717,
      nullMean: 0,
      sampleStdDev: 0.1902,
      sampleSize: 44,
      alpha: 0.01,
      tailType: 1,
    });
    expect(res1.criticalHigh).toBeCloseTo(2.4163, 3);
    expect(res1.rejectNull).toBe(true);
  });

  it('matches Worked Example 2: MSCI Growth vs Value F-Test & Paired t-Test (PDF pp. 357-361)', () => {
    const fRes = computeTwoVariancesF({
      variance1: 0.0456,
      variance2: 0.0362,
      n1: 44,
      n2: 44,
      alpha: 0.05,
      tailType: 1,
    });
    expect(fRes.df1).toBe(43);
    expect(fRes.df2).toBe(43);
    expect(fRes.testStatistic).toBeCloseTo(1.2597, 3);
    expect(fRes.criticalHigh).toBeCloseTo(1.6607, 3);
    expect(fRes.rejectNull).toBe(false);

    const pairedRes = computePairedT({
      meanDiff: 0.0164,
      nullDiff: 0,
      stdDiff: 0.1062,
      sampleSize: 44,
      alpha: 0.05,
      tailType: 0,
    });
    expect(pairedRes.df1).toBe(43);
    expect(pairedRes.testStatistic).toBeCloseTo(1.0243, 3);
    expect(pairedRes.criticalLow).toBeCloseTo(-2.0167, 3);
    expect(pairedRes.criticalHigh).toBeCloseTo(2.0167, 3);
    expect(pairedRes.rejectNull).toBe(false);
  });

  it('matches Worked Example 3: European Funds Pearson Correlation t-Test (PDF pp. 363-364)', () => {
    const weak = computeCorrelationT({
      r: 0.3102,
      sampleSize: 36,
      alpha: 0.05,
      tailType: 0,
    });
    expect(weak.df1).toBe(34);
    expect(weak.testStatistic).toBeCloseTo(1.903, 2);
    expect(weak.criticalHigh).toBeCloseTo(2.032, 2);
    expect(weak.rejectNull).toBe(false);

    const strong = computeCorrelationT({
      r: 0.9231,
      sampleSize: 36,
      alpha: 0.05,
      tailType: 0,
    });
    expect(strong.df1).toBe(34);
    expect(strong.testStatistic).toBeCloseTo(13.997, 2);
    expect(strong.rejectNull).toBe(true);
  });

  it('matches Worked Example 4: ETF Size vs Style 3x3 χ² Independence (Exhibits 33-36, PDF pp. 377-380)', () => {
    const table = computeChiSquareIndependence(ETF_CONTINGENCY_OBSERVED);
    expect(table.grandTotal).toBe(1594);
    expect(table.df).toBe(4);
    expect(table.chiSquare).toBeCloseTo(32.07, 1);
    expect(table.criticalValue).toBeCloseTo(9.49, 2);
    expect(table.rejectNull).toBe(true);

    // Medium Growth [row=1, col=1] = +3.69, Large Growth [row=1, col=2] = -2.72
    expect(table.stdResiduals[1]![1]).toBeCloseTo(3.69, 2);
    expect(table.stdResiduals[1]![2]).toBeCloseTo(-2.72, 2);

    const table1pct = computeChiSquareIndependence(
      ETF_CONTINGENCY_OBSERVED,
      undefined,
      undefined,
      0.01,
    );
    expect(table1pct.criticalValue).toBeCloseTo(13.28, 2);
    expect(table1pct.rejectNull).toBe(true);
  });

  it('computes Spearman rank correlation and two-means pooled/unpooled correctly', () => {
    const spPerfect = computeSpearmanRankCorr([10, 20, 30, 40, 50], [1, 2, 3, 4, 5]);
    expect(spPerfect.rs).toBeCloseTo(1, 6);
    expect(spPerfect.sumDSquared).toBe(0);

    const spReverse = computeSpearmanRankCorr([10, 20, 30, 40, 50], [5, 4, 3, 2, 1]);
    expect(spReverse.rs).toBeCloseTo(-1, 6);

    const twoMeans = computeTwoMeansT({
      mean1: 0.08,
      mean2: 0.04,
      stdDev1: 0.15,
      stdDev2: 0.12,
      n1: 30,
      n2: 25,
      alpha: 0.05,
      tailType: 0,
      usePooled: true,
    });
    expect(twoMeans.pooled.df).toBe(53);
    expect(twoMeans.unpooled.df).toBeLessThanOrEqual(53);
    expect(Number.isFinite(twoMeans.pooled.tStat)).toBe(true);
    expect(Number.isFinite(twoMeans.unpooled.tStat)).toBe(true);
  });

  it('satisfies statistical power invariants and single-variance χ² null identity', () => {
    // Power === alpha when H_A === H_0 across all tail types
    for (const tailType of [0, 1, 2] as const) {
      const nullT = computeSingleMeanT({
        sampleMean: 0,
        nullMean: 0,
        sampleStdDev: 0.2,
        sampleSize: 40,
        alpha: 0.05,
        tailType,
        altMean: 0,
      });
      expect(nullT.power).toBeCloseTo(0.05, 6);
      expect(nullT.beta).toBeCloseTo(0.95, 6);
    }

    const nullChi2 = computeSingleVarianceChi2({
      sampleStdDev: 0.2,
      nullStdDev: 0.2,
      sampleSize: 30,
      alpha: 0.05,
      tailType: 1,
      altStdDev: 0.2,
    });
    expect(nullChi2.power).toBeCloseTo(0.05, 6);

    const nullF = computeTwoVariancesF({
      variance1: 0.04,
      variance2: 0.04,
      n1: 30,
      n2: 30,
      alpha: 0.05,
      tailType: 1,
      altRatio: 1,
    });
    expect(nullF.power).toBeCloseTo(0.05, 6);

    // Monotonicity: Power increases with n, alpha, and |mu1 - mu0|
    const base = computeSingleMeanT({
      sampleMean: 0.06,
      nullMean: 0,
      sampleStdDev: 0.2,
      sampleSize: 30,
      alpha: 0.05,
      tailType: 1,
      altMean: 0.06,
    });
    const moreN = computeSingleMeanT({
      sampleMean: 0.06,
      nullMean: 0,
      sampleStdDev: 0.2,
      sampleSize: 90,
      alpha: 0.05,
      tailType: 1,
      altMean: 0.06,
    });
    const moreAlpha = computeSingleMeanT({
      sampleMean: 0.06,
      nullMean: 0,
      sampleStdDev: 0.2,
      sampleSize: 30,
      alpha: 0.1,
      tailType: 1,
      altMean: 0.06,
    });
    const moreEffect = computeSingleMeanT({
      sampleMean: 0.06,
      nullMean: 0,
      sampleStdDev: 0.2,
      sampleSize: 30,
      alpha: 0.05,
      tailType: 1,
      altMean: 0.12,
    });
    expect(moreN.power).toBeGreaterThan(base.power);
    expect(moreAlpha.power).toBeGreaterThan(base.power);
    expect(moreEffect.power).toBeGreaterThan(base.power);
  });

  it('guards NaN, zero stdDev, and small sample sizes across all 7 families', () => {
    for (let family = 0; family <= 6; family++) {
      const res = computeHypothesisTest({
        ...DEFAULT_HYPOTHESIS_TESTING_PARAMS,
        testFamily: family,
      });
      expect(Number.isFinite(res.testStatistic)).toBe(true);
      expect(Number.isFinite(res.pValue)).toBe(true);
      expect(res.pValue).toBeGreaterThanOrEqual(0);
      expect(res.pValue).toBeLessThanOrEqual(1);
      expect(res.power).toBeGreaterThanOrEqual(0);
      expect(res.power).toBeLessThanOrEqual(1);
      expect(res.h0Curve.length).toBeGreaterThan(10);
      expect(res.powerGrid.values.length).toBeGreaterThan(0);
    }

    const sanitized = computeHypothesisTest({
      testFamily: Number.NaN,
      tailType: 99,
      alpha: -5,
      sampleMean: Number.NaN,
      nullMean: Number.POSITIVE_INFINITY,
      sampleStdDev: 0,
      sampleSize: 1,
      altMean: Number.NaN,
      secondaryStat: 1.5,
    });
    expect(Number.isFinite(sanitized.testStatistic)).toBe(true);
    expect(Number.isFinite(sanitized.pValue)).toBe(true);
    expect(Number.isFinite(sanitized.power)).toBe(true);
    expect(sanitized.df1).toBeGreaterThanOrEqual(1);
  });

  it('verifies analytical identities, row-cached power grid parity, and dynamicBounds', () => {
    // 1. Chi-square identity: sum(stdResiduals^2) === chiSquare & sum(expected) === grandTotal
    const chi = computeChiSquareIndependence(ETF_CONTINGENCY_OBSERVED);
    const sumSqResid = chi.stdResiduals.flat().reduce((acc, z) => acc + z * z, 0);
    const sumExpected = chi.expected.flat().reduce((acc, e) => acc + e, 0);
    expect(sumSqResid).toBeCloseTo(chi.chiSquare, 10);
    expect(sumExpected).toBeCloseTo(chi.grandTotal, 8);

    // 2. Decision equivalence: pValue < alpha <=> rejectNull across all tail types
    for (const tailType of [0, 1, 2] as const) {
      for (const sampleMean of [-0.09, -0.02, 0.01, 0.09]) {
        const tRes = computeSingleMeanT({
          sampleMean,
          nullMean: 0,
          sampleStdDev: 0.18,
          sampleSize: 40,
          alpha: 0.05,
          tailType,
        });
        expect(tRes.rejectNull).toBe(tRes.pValue <= tRes.alpha + 1e-12);
      }
    }

    // 3. Row-cached buildPowerGrid matches direct pointwise computeSingleMeanT
    const grid = computeHypothesisPowerGrid(DEFAULT_HYPOTHESIS_TESTING_PARAMS, 12);
    expect(grid.xValues).toHaveLength(12);
    expect(grid.yValues).toHaveLength(12);
    const sampleEff = grid.xValues[6]!;
    const sampleN = grid.yValues[5]!;
    const directPower = computeSingleMeanT({
      sampleMean: sampleEff,
      nullMean: 0,
      sampleStdDev: DEFAULT_HYPOTHESIS_TESTING_PARAMS.sampleStdDev,
      sampleSize: sampleN,
      alpha: DEFAULT_HYPOTHESIS_TESTING_PARAMS.alpha,
      tailType: DEFAULT_HYPOTHESIS_TESTING_PARAMS.tailType,
      altMean: sampleEff,
    }).power;
    expect(grid.values[5]![6]).toBeCloseTo(directPower, 10);
    expect(buildPowerGrid(DEFAULT_HYPOTHESIS_TESTING_PARAMS, computeHypothesisTest(DEFAULT_HYPOTHESIS_TESTING_PARAMS), null, 12).values[5]![6]).toBeCloseTo(directPower, 10);

    // 4. dynamicBounds: correlation preset preserves altMean = 0.55; χ² ind locks tailType = 1; variance tests keep secondaryStat >= 0.01
    const corrCanon = canonicalizeParams(
      { ...DEFAULT_HYPOTHESIS_TESTING_PARAMS, testFamily: 5, altMean: 0.55 },
      hypothesisTestingDefinition.parameters,
    );
    expect(corrCanon.altMean).toBeCloseTo(0.55, 6);

    const chiCanon = canonicalizeParams(
      { ...DEFAULT_HYPOTHESIS_TESTING_PARAMS, testFamily: 6, tailType: 2 },
      hypothesisTestingDefinition.parameters,
    );
    expect(chiCanon.tailType).toBe(1);

    const varCanon = canonicalizeParams(
      { ...DEFAULT_HYPOTHESIS_TESTING_PARAMS, testFamily: 1, secondaryStat: -0.5 },
      hypothesisTestingDefinition.parameters,
    );
    expect(varCanon.secondaryStat).toBeGreaterThanOrEqual(0.01);
  });
});
