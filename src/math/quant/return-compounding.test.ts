import { describe, expect, it } from 'vitest';
import {
  computeArithmeticMean,
  computeCompoundedFv,
  computeFxCompoundedReturn,
  computeGeometricMean,
  computeLeveragedReturn,
  computeReturnCompounding,
  DEFAULT_RETURN_COMPOUNDING_PARAMS,
} from './return-compounding';

describe('return-compounding math engine (2027 CFA L1 Vol 1 LM 1 & LM 2)', () => {
  it('reproduces Ørsted A/S pre-tax and after-tax total return (Vol 1 LM 1, PDF pp. 18, 20, 39–41)', () => {
    const result = computeReturnCompounding({
      ...DEFAULT_RETURN_COMPOUNDING_PARAMS,
      initialPrice: 689,
      endingPrice: 1243.5,
      distribution: 10.5,
      txCostPct: 0,
      feePct: 0,
      taxCg: 0.42,
      taxDist: 0.27,
    });

    expect(result.priceReturn).toBeCloseTo(0.80478955, 4);
    expect(result.distributionReturn).toBeCloseTo(0.01523948, 4);
    expect(result.totalReturn).toBeCloseTo(0.82002903, 4);
    expect(result.netAfterTaxReturn).toBeCloseTo(0.47790276, 4);
  });

  it('reproduces Ørsted A/S 7-year arithmetic vs. geometric mean (Vol 1 LM 1, Exhibit 7, PDF pp. 23–24)', () => {
    const returns = [0.2881, 0.313, 0.6037, 0.82, -0.3191, -0.2292, -0.3857];

    expect(computeArithmeticMean(returns)).toBeCloseTo(0.1558, 4);
    expect(computeGeometricMean(returns)).toBeCloseTo(0.0686, 4);
  });

  it('reproduces compounding frequency convergence for PV=1000, r=10%, t=1 (Vol 1 LM 1, Exhibit 10, PDF pp. 27–28)', () => {
    expect(computeCompoundedFv(1000, 0.1, 1, 1)).toBeCloseTo(1100.0, 2);
    expect(computeCompoundedFv(1000, 0.1, 1, 2)).toBeCloseTo(1102.5, 2);
    expect(computeCompoundedFv(1000, 0.1, 1, 4)).toBeCloseTo(1103.81, 2);
    expect(computeCompoundedFv(1000, 0.1, 1, 12)).toBeCloseTo(1104.71, 2);
    expect(computeCompoundedFv(1000, 0.1, 1, 365)).toBeCloseTo(1105.16, 2);
    expect(computeCompoundedFv(1000, 0.1, 1, 0)).toBeCloseTo(1105.17, 2);
  });

  it('reproduces Ørsted A/S leveraged portfolio return (Vol 1 LM 1, PDF pp. 42–43)', () => {
    const result = computeReturnCompounding({
      ...DEFAULT_RETURN_COMPOUNDING_PARAMS,
      initialPrice: 835.2,
      endingPrice: 631.3,
      distribution: 12.5,
      debtToEquity: 1.0,
      costOfDebt: 0.07,
    });

    expect(result.totalReturn).toBeCloseTo(-0.22916667, 4);
    expect(result.leveragedReturn).toBeCloseTo(-0.52833333, 3);
    expect(computeLeveragedReturn(-0.2292, 1.0, 0.07)).toBeCloseTo(-0.5284, 4);
  });

  it('reproduces LM 2 FX compounded return for Ørsted EUR bond in USD (Vol 1 LM 2, Exhibit 3, PDF pp. 64–65)', () => {
    expect(computeFxCompoundedReturn(-0.0291, -0.0691)).toBeCloseTo(-0.096189, 5);
    expect(computeFxCompoundedReturn(-0.0291, 1.1373 / 1.2216 - 1)).toBeCloseTo(-0.0961, 4);
  });

  it('ensures FV(m) increases monotonically and converges to continuous compounding FV(∞)', () => {
    const result = computeReturnCompounding({
      ...DEFAULT_RETURN_COMPOUNDING_PARAMS,
      nominalRate: 0.12,
    });
    const fvs = result.compoundingCurve.map((pt) => pt.fv);
    for (let i = 1; i < fvs.length; i++) {
      expect(fvs[i]).toBeGreaterThanOrEqual(fvs[i - 1]!);
    }
    const last = result.compoundingCurve[result.compoundingCurve.length - 1]!;
    expect(last.isContinuous).toBe(true);
    expect(last.gapToContinuous).toBeCloseTo(0, 10);
  });

  it('preserves the leverage breakeven pivot where r_LP equals r_p at r_p === r_d', () => {
    const rd = 0.065;
    for (const de of [0, 0.5, 1, 2.5, 5]) {
      expect(computeLeveragedReturn(rd, de, rd)).toBeCloseTo(rd, 12);
    }
  });

  it('guards against zero, negative, and NaN inputs without producing NaN outputs', () => {
    const result = computeReturnCompounding({
      initialPrice: 0,
      endingPrice: -10,
      distribution: Number.NaN,
      txCostPct: Number.NaN,
      feePct: -0.05,
      taxCg: 1.5,
      taxDist: Number.NaN,
      inflationRate: -2,
      nominalRate: Number.NaN,
      compoundingFreq: Number.NaN,
      debtToEquity: -1,
      costOfDebt: Number.NaN,
      fxReturn: Number.NaN,
      chartFocus: 0,
    });

    expect(Number.isFinite(result.priceReturn)).toBe(true);
    expect(Number.isFinite(result.totalReturn)).toBe(true);
    expect(Number.isFinite(result.netAfterTaxReturn)).toBe(true);
    expect(Number.isFinite(result.realAfterTaxReturn)).toBe(true);
    expect(Number.isFinite(result.fvAtSelectedM)).toBe(true);
    expect(Number.isFinite(result.leveragedReturn)).toBe(true);
    expect(result.waterfallStages).toHaveLength(9);
    expect(result.heatmapGrid.values).toHaveLength(21);
  });
});
