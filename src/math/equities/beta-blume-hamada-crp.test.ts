import { describe, expect, it } from 'vitest';
import {
  BETA_MODE_BLUME,
  BETA_MODE_CRP,
  BETA_MODE_HAMADA,
  BETA_MODE_IMPLIED_MRP,
  computeBetaBlumeHamadaCrp,
  computeHamadaBetaGrid,
  DEFAULT_BETA_HAMADA_PARAMS,
  type BetaBlumeHamadaParams,
} from './beta-blume-hamada-crp';

describe('beta-blume-hamada-crp math engine (2027 CFA L1 V5 LM 12)', () => {
  it('reproduces Amazon.com Bloomberg adjusted beta (V5 LM 12 Ex. 3 & KC, PDF p. 485)', () => {
    const params: BetaBlumeHamadaParams = {
      ...DEFAULT_BETA_HAMADA_PARAMS,
      mode: BETA_MODE_BLUME,
      rawBeta: 1.241,
      blumeWeight: 0.67,
      corrMarket: 0.636,
      assetVolRatio: 1.241 / 0.636,
    };
    const r = computeBetaBlumeHamadaCrp(params);

    expect(r.blumeWeight1).toBeCloseTo(0.67, 6);
    expect(r.blumeWeight2).toBeCloseTo(0.33, 6);
    expect(r.adjustedBeta).toBeCloseTo(1.16147, 5);
    expect(Number(r.adjustedBeta.toFixed(3))).toBe(1.161);
    expect(r.shrinkageDelta).toBeCloseTo(-0.07953, 5);
    expect(r.covarianceBeta).toBeCloseTo(1.241, 4);
  });

  it('reproduces Biopharma 5-firm comps unlevered beta and Santevie SE relevered beta (V5 LM 12 Case Studies, PDF pp. 490–493)', () => {
    const comps = [
      { beta: 1.58, debt: 20000, mve: 24000, tax: 0.18 },
      { beta: 1.35, debt: 18000, mve: 82000, tax: 0.22 },
      { beta: 1.52, debt: 21000, mve: 33000, tax: 0.15 },
      { beta: 1.29, debt: 5300, mve: 17000, tax: 0.2 },
      { beta: 1.41, debt: 5990, mve: 12000, tax: 0.25 },
    ];
    const avgBeta = comps.reduce((s, c) => s + c.beta, 0) / comps.length;
    const avgDToMve = comps.reduce((s, c) => s + c.debt / c.mve, 0) / comps.length;
    const avgTax = comps.reduce((s, c) => s + c.tax, 0) / comps.length;

    expect(avgBeta).toBeCloseTo(1.43, 4);
    expect(avgDToMve).toBeCloseTo(0.5, 3);
    expect(avgTax).toBeCloseTo(0.2, 4);

    const r = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      mode: BETA_MODE_HAMADA,
      compsBetaLevered: 1.43,
      compsDebtToMve: 0.5,
      compsTaxRate: 0.2,
      targetDebtToMve: 0.6,
      targetTaxRate: 0.25,
    });

    expect(r.compsLeverageFactor).toBeCloseTo(1.4, 6);
    expect(r.firmLeverageFactor).toBeCloseTo(1.45, 6);
    expect(r.betaUnlevered).toBeCloseTo(1.43 / 1.4, 6);
    expect(Number(r.betaUnlevered.toFixed(2))).toBe(1.02);
    expect(r.betaRelevered).toBeCloseTo((1.43 / 1.4) * 1.45, 6);
    expect(Number(r.betaRelevered.toFixed(2))).toBe(1.48);
    // Textbook rounded intermediate check: 1.02 * 1.45 = 1.479
    expect(1.02 * r.firmLeverageFactor).toBeCloseTo(1.479, 4);
    expect(r.hamadaInequalityHolds).toBe(true);
    expect(r.betaUnlevered).toBeLessThanOrEqual(1.43);
    expect(r.betaUnlevered).toBeLessThanOrEqual(r.betaRelevered);
  });

  it('reproduces Ahmet Trading Country Risk Premium CAPM (V5 LM 12 KC, PDF p. 495)', () => {
    const r = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      mode: BETA_MODE_CRP,
      rawBeta: 1.15,
      riskFreeRate: 0.045,
      mrpDeveloped: 0.05,
      sovereignSpread: 0.0275,
      equityBondVolRatio: 2.0,
    });

    expect(r.crp).toBeCloseTo(0.055, 6);
    expect(r.totalMrp).toBeCloseTo(0.105, 6);
    expect(r.expectedReturnCrp).toBeCloseTo(0.16575, 6);
    // Exact half-up rounding of 16.575% matches textbook 16.58% (IEEE 754 0.16575 * 100 = 16.574999999999998)
    expect(Math.round(r.expectedReturnCrp * 10000 + 1e-9) / 100).toBe(16.58);
    expect(r.rfContribution + r.devMrpContribution + r.crpContribution).toBeCloseTo(
      r.expectedReturnCrp,
      10,
    );
  });

  it('reproduces S&P 500 Implied MRP (V5 LM 12 KC, PDF p. 497)', () => {
    const r = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      mode: BETA_MODE_IMPLIED_MRP,
      div0: 71.5,
      marketIndexPrice: 5881.63,
      impliedGrowth: 0.0633,
      riskFreeRate: 0.0458,
    });

    expect(r.div1).toBeCloseTo(71.5 * 1.0633, 6);
    expect(r.expectedMarketReturn).toBeCloseTo(0.076226, 5);
    expect(Number((r.expectedMarketReturn * 100).toFixed(2))).toBe(7.62);
    expect(r.impliedMrp).toBeCloseTo(0.030426, 5);
    expect(Number((r.impliedMrp * 100).toFixed(2))).toBe(3.04);
  });

  it('satisfies Hamada round-trip invariance and Blume boundary identities', () => {
    const roundTrip = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      compsBetaLevered: 1.37,
      compsDebtToMve: 0.85,
      compsTaxRate: 0.22,
      targetDebtToMve: 0.85,
      targetTaxRate: 0.22,
    });
    expect(roundTrip.betaRelevered).toBeCloseTo(1.37, 10);

    const w1 = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      rawBeta: 1.65,
      blumeWeight: 1.0,
    });
    expect(w1.adjustedBeta).toBeCloseTo(1.65, 10);

    const w0 = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      rawBeta: 1.65,
      blumeWeight: 0.0,
    });
    expect(w0.adjustedBeta).toBeCloseTo(1.0, 10);

    const fixedPoint = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      rawBeta: 1.0,
      blumeWeight: 0.42,
    });
    expect(fixedPoint.adjustedBeta).toBeCloseTo(1.0, 10);
  });

  it('computes a Hamada sensitivity grid monotone in D/MVE (increasing) and tax rate (decreasing)', () => {
    const grid = computeHamadaBetaGrid(DEFAULT_BETA_HAMADA_PARAMS, 12);
    expect(grid.xValues).toHaveLength(12);
    expect(grid.yValues).toHaveLength(12);
    expect(grid.values).toHaveLength(12);
    expect(grid.xValues[0]).toBeCloseTo(0, 6);
    expect(grid.xValues[11]).toBeCloseTo(2.5, 6);
    expect(grid.yValues[0]).toBeCloseTo(0, 6);
    expect(grid.yValues[11]).toBeCloseTo(0.45, 6);

    for (let y = 0; y < 12; y++) {
      for (let x = 1; x < 12; x++) {
        const prev = grid.values[y]?.[x - 1] ?? NaN;
        const curr = grid.values[y]?.[x] ?? NaN;
        expect(curr).toBeGreaterThan(prev);
      }
    }

    for (let x = 1; x < 12; x++) {
      for (let y = 1; y < 12; y++) {
        const lowerTax = grid.values[y - 1]?.[x] ?? NaN;
        const higherTax = grid.values[y]?.[x] ?? NaN;
        expect(higherTax).toBeLessThan(lowerTax);
      }
    }

    expect(grid.minVal).toBeCloseTo(1.43 / 1.4, 6);
    expect(grid.clampedMaxVal).toBeCloseTo((1.43 / 1.4) * 3.5, 6);
  });

  it('sanitizes NaN, Infinity, zero denominator, and out-of-range inputs cleanly', () => {
    const r = computeBetaBlumeHamadaCrp({
      ...DEFAULT_BETA_HAMADA_PARAMS,
      mode: Number.NaN,
      compsBetaLevered: Number.POSITIVE_INFINITY,
      compsDebtToMve: -3,
      compsTaxRate: 1.5,
      targetDebtToMve: -1,
      targetTaxRate: 2.0,
      rawBeta: Number.NaN,
      blumeWeight: -0.5,
      marketIndexPrice: 0,
      div0: -10,
      impliedGrowth: Number.NaN,
      sovereignSpread: Number.NEGATIVE_INFINITY,
    });

    expect(Number.isFinite(r.betaUnlevered)).toBe(true);
    expect(Number.isFinite(r.betaRelevered)).toBe(true);
    expect(Number.isFinite(r.adjustedBeta)).toBe(true);
    expect(Number.isFinite(r.expectedReturnCrp)).toBe(true);
    expect(Number.isFinite(r.expectedMarketReturn)).toBe(true);
    expect(Number.isFinite(r.impliedMrp)).toBe(true);
    expect(r.activeMode).toBe(BETA_MODE_HAMADA);
    expect(r.adjustedBeta).toBeCloseTo(1.0, 10);
  });
});
