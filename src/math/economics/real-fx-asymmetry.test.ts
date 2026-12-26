import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
  computeRealFxAsymmetry,
  computeRealFxHeatmap,
  computeReciprocalPctChange,
  invertBidOffer,
} from './real-fx-asymmetry';

describe('real-fx-asymmetry (2027 CFA L1 Vol 2 Economics, LM 7)', () => {
  it('matches GBP/EUR real exchange rate worked example (PDF p. 225)', () => {
    const out = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      nominalChange: 0.1,
      foreignInflation: 0.05,
      domesticInflation: 0.02,
    });

    expect(out.exactRealChange).toBeCloseTo(0.1323529412, 6);
    expect(out.approxRealChange).toBeCloseTo(0.13, 6);
    expect(out.approximationError).toBeCloseTo(0.0023529412, 6);
    expect(out.purchasingPowerDirection).toBe('loss');
  });

  it('matches INR/USD 2018 real exchange rate worked example (PDF p. 226)', () => {
    const out = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      nominalChange: 0.067,
      foreignInflation: 0.025,
      domesticInflation: 0.047,
    });

    expect(out.exactRealChange).toBeCloseTo(0.0445797517, 6);
    expect(out.approxRealChange).toBeCloseTo(0.045, 6);
    expect(out.exactRealChange).toBeCloseTo(0.0446, 4);
  });

  it('matches Example 1 Q6 AUD/HKD purchasing power (PDF pp. 227-228)', () => {
    const out = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      nominalChange: 0.05,
      foreignInflation: 0.05,
      domesticInflation: 0.02,
    });

    expect(out.exactRealChange).toBeCloseTo(0.0808823529, 6);
    expect(out.approxRealChange).toBeCloseTo(0.08, 6);
    expect(out.purchasingPowerDirection).toBe('loss');
  });

  it('matches USD/EUR quote inversion asymmetry (PDF p. 238)', () => {
    const nominalChange = 1.2 / 1.15 - 1;
    const out = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      spotInitial: 1.15,
      nominalChange,
    });

    expect(out.spotFinal).toBeCloseTo(1.2, 6);
    expect(out.nominalChange).toBeCloseTo(0.0434782609, 6);
    expect(out.reciprocalChange).toBeCloseTo(-0.0416666667, 6);
    expect(out.reciprocalChange).toBeCloseTo(-0.0417, 4);
    expect(out.asymmetryGap).toBeGreaterThan(0);
  });

  it('matches Example 3 Q2 MXN/USD bid/offer inversion (PDF pp. 238-239)', () => {
    const direct = invertBidOffer(18.858, 18.86);
    expect(direct.bidFd).toBeCloseTo(0.0530222694, 6);
    expect(direct.offerFd).toBeCloseTo(0.0530278927, 6);
    expect(direct.bidFd).toBeCloseTo(0.05302, 5);
    expect(direct.offerFd).toBeCloseTo(0.05303, 5);
    expect(direct.bidFd).toBeLessThan(direct.offerFd);

    const out = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      dealerBid: 18.858,
      bidOfferSpread: 0.002,
    });
    expect(out.offerDf).toBeCloseTo(18.86, 6);
    expect(out.bidFd).toBeCloseTo(direct.bidFd, 10);
    expect(out.offerFd).toBeCloseTo(direct.offerFd, 10);
    expect(out.bidFd).toBeLessThan(out.offerFd);
  });

  it('matches Practice Problem 3 reciprocal appreciation (PDF pp. 256-257)', () => {
    const recip = computeReciprocalPctChange(-0.12);
    expect(recip).toBeCloseTo(0.1363636364, 6);
    expect(recip).toBeCloseTo(0.1364, 4);
  });

  it('satisfies convex asymmetry inequality 1/(1+x) - 1 >= -x for all x > -1', () => {
    const out = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      nominalChange: -0.5,
    });

    expect(out.reciprocalChange).toBeCloseTo(1.0, 6);
    expect(out.naiveSymmetric).toBeCloseTo(0.5, 6);
    expect(out.asymmetryGap).toBeCloseTo(0.5, 6);

    for (const pt of out.asymmetryCurve) {
      expect(pt.reciprocalChange).toBeGreaterThanOrEqual(pt.naiveSymmetric - 1e-12);
      if (Math.abs(pt.nominalChange) < 1e-9) {
        expect(pt.asymmetryGap).toBeCloseTo(0, 10);
      } else {
        expect(pt.asymmetryGap).toBeGreaterThan(0);
      }
    }
  });

  it('enforces the twin deficits identity X - M = (S - I) + (T - G)', () => {
    const deficit = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      privateBalance: 2.0,
      fiscalBalance: -5.0,
    });
    expect(deficit.tradeBalance).toBeCloseTo(-3.0, 10);

    const surplus = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      privateBalance: 4.5,
      fiscalBalance: -1.5,
    });
    expect(surplus.tradeBalance).toBeCloseTo(3.0, 10);

    const balanced = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      privateBalance: 3.0,
      fiscalBalance: -3.0,
    });
    expect(balanced.tradeBalance).toBeCloseTo(0.0, 10);
  });

  it('sanitizes NaN, Infinity, and extreme domain inputs without throwing', () => {
    const out = computeRealFxAsymmetry({
      spotInitial: Number.NaN,
      nominalChange: -1.5,
      foreignInflation: -2.0,
      domesticInflation: Number.POSITIVE_INFINITY,
      dealerBid: -5,
      bidOfferSpread: -0.1,
      privateBalance: Number.NaN,
      fiscalBalance: Number.NEGATIVE_INFINITY,
    });

    expect(Number.isFinite(out.spotInitial)).toBe(true);
    expect(out.spotInitial).toBeGreaterThan(0);
    expect(out.nominalChange).toBeGreaterThan(-1);
    expect(out.foreignInflation).toBeGreaterThan(-1);
    expect(Number.isFinite(out.exactRealChange)).toBe(true);
    expect(Number.isFinite(out.reciprocalChange)).toBe(true);
    expect(out.dealerBid).toBeGreaterThan(0);
    expect(out.bidOfferSpread).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(out.bidFd)).toBe(true);
    expect(Number.isFinite(out.offerFd)).toBe(true);
    expect(Number.isFinite(out.tradeBalance)).toBe(true);
  });

  it('builds a deterministic 25x25 real FX heatmap matching point calculations', () => {
    const gridA = computeRealFxHeatmap(0.02, 25);
    const gridB = computeRealFxHeatmap(0.02, 25);

    expect(gridA.xValues).toHaveLength(25);
    expect(gridA.yValues).toHaveLength(25);
    expect(gridA.values).toHaveLength(25);
    expect(gridA.values[0]).toHaveLength(25);
    expect(gridA.minVal).toBeLessThan(gridA.clampedMaxVal);
    expect(gridA).toEqual(gridB);

    // Verify center-ish cell against computeRealFxAsymmetry
    const xIdx = 12; // nominalChange = 0.10
    const yIdx = 11; // inflationDiff ≈ 0.03333
    const nom = gridA.xValues[xIdx]!;
    const diff = gridA.yValues[yIdx]!;
    const point = computeRealFxAsymmetry({
      ...DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
      nominalChange: nom,
      domesticInflation: 0.02,
      foreignInflation: 0.02 + diff,
    });
    expect(gridA.values[yIdx]![xIdx]).toBeCloseTo(point.exactRealChange, 10);
  });
});
