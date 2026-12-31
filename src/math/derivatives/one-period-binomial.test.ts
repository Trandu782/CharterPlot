import { describe, expect, it } from 'vitest';
import {
  computeBinomialGrid,
  computeOnePeriodBinomial,
  DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS,
  type OnePeriodBinomialParams,
} from './one-period-binomial';

describe('One-Period Binomial Option Pricing (2027 CFA L1 V7 LM 10)', () => {
  it('matches LM 10 Main Text Example — Euro Call Option (S0=80, X=100, Ru=1.375, Rd=0.75, r=5%)', () => {
    const out = computeOnePeriodBinomial({
      optionType: 0,
      spotPrice: 80,
      exercisePrice: 100,
      upReturn: 1.375,
      downReturn: 0.75,
      riskFreeRate: 0.05,
      realWorldUpProb: 0.5,
    });

    expect(out.isNoArbitrageValid).toBe(true);
    expect(out.spotUp).toBeCloseTo(110, 6);
    expect(out.spotDown).toBeCloseTo(60, 6);
    expect(out.callUp).toBeCloseTo(10, 6);
    expect(out.callDown).toBeCloseTo(0, 6);
    expect(out.hedgeRatio).toBeCloseTo(0.2, 6);
    expect(out.hedgedPortfolioUp).toBeCloseTo(12, 6);
    expect(out.hedgedPortfolioDown).toBeCloseTo(12, 6);
    expect(out.hedgedPortfolioValueT0).toBeCloseTo(11.428571, 4);
    expect(out.riskNeutralProb).toBeCloseTo(0.48, 6);
    expect(out.callPrice).toBeCloseTo(4.571429, 4);
    expect(out.optionPriceReplication).toBeCloseTo(out.optionPriceRiskNeutral, 10);
  });

  it('matches LM 10 Examples 1 & 2 — Hightest Capital 20% move Call & Put and Put-Call Parity', () => {
    const callOut = computeOnePeriodBinomial({
      optionType: 0,
      spotPrice: 50,
      exercisePrice: 55,
      upReturn: 1.2,
      downReturn: 0.8,
      riskFreeRate: 0.05,
      realWorldUpProb: 0.5,
    });

    expect(callOut.isNoArbitrageValid).toBe(true);
    expect(callOut.hedgeRatio).toBeCloseTo(0.25, 6);
    expect(callOut.hedgedPortfolioValueT1).toBeCloseTo(10.0, 6);
    expect(callOut.hedgedPortfolioValueT0).toBeCloseTo(9.52381, 4);
    expect(callOut.riskNeutralProb).toBeCloseTo(0.625, 6);
    expect(callOut.callPrice).toBeCloseTo(2.97619, 4);
    expect(callOut.putPrice).toBeCloseTo(5.357143, 4);
    expect(callOut.protectivePutValue).toBeCloseTo(callOut.fiduciaryCallValue, 10);
    expect(50 + callOut.putPrice).toBeCloseTo(callOut.callPrice + 55 / 1.05, 10);

    const putOut = computeOnePeriodBinomial({
      optionType: 1,
      spotPrice: 50,
      exercisePrice: 55,
      upReturn: 1.2,
      downReturn: 0.8,
      riskFreeRate: 0.05,
      realWorldUpProb: 0.5,
    });

    expect(putOut.optionPrice).toBeCloseTo(5.357143, 4);
    expect(putOut.optionPriceReplication).toBeCloseTo(putOut.optionPriceRiskNeutral, 10);
    expect(putOut.hedgedPortfolioUp).toBeCloseTo(putOut.hedgedPortfolioDown, 10);
  });

  it('matches LM 10 Examples 1 & 2 — Hightest Capital 40% move Call & Put', () => {
    const out = computeOnePeriodBinomial({
      optionType: 0,
      spotPrice: 50,
      exercisePrice: 55,
      upReturn: 1.4,
      downReturn: 0.6,
      riskFreeRate: 0.05,
      realWorldUpProb: 0.5,
    });

    expect(out.isNoArbitrageValid).toBe(true);
    expect(out.hedgeRatio).toBeCloseTo(0.375, 6);
    expect(out.hedgedPortfolioValueT1).toBeCloseTo(11.25, 6);
    expect(out.riskNeutralProb).toBeCloseTo(0.5625, 6);
    expect(out.callPrice).toBeCloseTo(8.035714, 4);
    expect(out.putPrice).toBeCloseTo(10.416667, 4);
    expect(out.protectivePutValue).toBeCloseTo(out.fiduciaryCallValue, 10);
  });

  it('matches LM 10 Risk Neutrality Q5 — Negative Risk-Free Rate JPY Put (r = -0.20%)', () => {
    const out = computeOnePeriodBinomial({
      optionType: 1,
      spotPrice: 8000,
      exercisePrice: 7950,
      upReturn: 1.05,
      downReturn: 0.85,
      riskFreeRate: -0.002,
      realWorldUpProb: 0.5,
    });

    expect(out.isNoArbitrageValid).toBe(true);
    expect(out.riskNeutralProb).toBeCloseTo(0.74, 6);
    expect(out.riskNeutralDownProb).toBeCloseTo(0.26, 6);
    expect(out.putUp).toBeCloseTo(0, 6);
    expect(out.putDown).toBeCloseTo(1150, 6);
    expect(out.putPrice).toBeCloseTo(299.5992, 2);
    expect(out.optionPriceReplication).toBeCloseTo(out.optionPriceRiskNeutral, 10);
    expect(out.hedgedPortfolioUp).toBeCloseTo(out.hedgedPortfolioDown, 10);
  });

  it('enforces exact mathematical identities: replication === risk-neutral, V1u === V1d, and put-call parity', () => {
    const cases: OnePeriodBinomialParams[] = [
      { ...DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS, optionType: 0 },
      { ...DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS, optionType: 1 },
      {
        optionType: 0,
        spotPrice: 120,
        exercisePrice: 115,
        upReturn: 1.25,
        downReturn: 0.82,
        riskFreeRate: 0.03,
        realWorldUpProb: 0.7,
      },
      {
        optionType: 1,
        spotPrice: 120,
        exercisePrice: 115,
        upReturn: 1.25,
        downReturn: 0.82,
        riskFreeRate: -0.005,
        realWorldUpProb: 0.25,
      },
    ];

    for (const c of cases) {
      const out = computeOnePeriodBinomial(c);
      expect(out.isNoArbitrageValid).toBe(true);
      expect(out.optionPriceReplication).toBeCloseTo(out.optionPriceRiskNeutral, 10);
      expect(out.valuationDifference).toBeLessThan(1e-10);
      expect(out.hedgedPortfolioUp).toBeCloseTo(out.hedgedPortfolioDown, 10);
      expect(out.parityResidual).toBeLessThan(1e-10);
      expect(out.riskNeutralExpectedSpot).toBeCloseTo(out.spotPrice * (1 + out.riskFreeRate), 10);
    }
  });

  it('enforces strict real-world probability q-invariance across q in [0.05, 0.95]', () => {
    const base = computeOnePeriodBinomial({
      ...DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS,
      realWorldUpProb: 0.5,
    });

    const qValues = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
    let prevExpectedPayoff = -Infinity;

    for (const q of qValues) {
      const out = computeOnePeriodBinomial({
        ...DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS,
        realWorldUpProb: q,
      });

      expect(out.callPrice).toBe(base.callPrice);
      expect(out.putPrice).toBe(base.putPrice);
      expect(out.optionPrice).toBe(base.optionPrice);
      expect(out.hedgeRatio).toBe(base.hedgeRatio);
      expect(out.riskNeutralProb).toBe(base.riskNeutralProb);
      expect(out.hedgedPortfolioValueT1).toBe(base.hedgedPortfolioValueT1);

      // Real-world expected payoff strictly increases with q for a call with c_1^u > c_1^d
      expect(out.realWorldExpectedPayoff).toBeGreaterThan(prevExpectedPayoff);
      prevExpectedPayoff = out.realWorldExpectedPayoff;
    }
  });

  it('flags no-arbitrage violations cleanly and emits null cells in computeBinomialGrid', () => {
    // Violation: R_u <= 1 + r
    const violatedUp = computeOnePeriodBinomial({
      ...DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS,
      upReturn: 1.03,
      downReturn: 0.8,
      riskFreeRate: 0.05,
    });
    expect(violatedUp.isNoArbitrageValid).toBe(false);
    expect(violatedUp.noArbitrageViolationReason).toBeTruthy();
    expect(Number.isFinite(violatedUp.optionPrice)).toBe(true);

    // Violation: R_d >= 1 + r
    const violatedDown = computeOnePeriodBinomial({
      ...DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS,
      upReturn: 1.3,
      downReturn: 1.06,
      riskFreeRate: 0.05,
    });
    expect(violatedDown.isNoArbitrageValid).toBe(false);
    expect(violatedDown.noArbitrageViolationReason).toBeTruthy();

    // Grid check: default params have mid = 1.00, r = 0.05 -> spreads <= 0.10 violate R_u > 1.05
    const grid = computeBinomialGrid(DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS, 20);
    expect(grid.xValues).toHaveLength(20);
    expect(grid.yValues).toHaveLength(20);
    expect(grid.values).toHaveLength(20);

    let nullCount = 0;
    let validCount = 0;
    for (let y = 0; y < grid.yValues.length; y++) {
      for (let x = 0; x < grid.xValues.length; x++) {
        const cell = grid.values[y]![x];
        if (cell === null) {
          nullCount++;
        } else {
          expect(Number.isFinite(cell)).toBe(true);
          expect(cell).toBeGreaterThanOrEqual(0);
          validCount++;
        }
      }
    }
    expect(nullCount).toBeGreaterThan(0);
    expect(validCount).toBeGreaterThan(0);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
  });

  it('sanitizes NaN and Infinity inputs safely without producing NaN outputs', () => {
    const out = computeOnePeriodBinomial({
      optionType: Number.NaN,
      spotPrice: Number.NaN,
      exercisePrice: Number.POSITIVE_INFINITY,
      upReturn: Number.NaN,
      downReturn: Number.NEGATIVE_INFINITY,
      riskFreeRate: Number.NaN,
      realWorldUpProb: Number.NaN,
    });

    expect(out.isNoArbitrageValid).toBe(true);
    expect(Number.isFinite(out.optionPrice)).toBe(true);
    expect(Number.isFinite(out.callPrice)).toBe(true);
    expect(Number.isFinite(out.putPrice)).toBe(true);
    expect(Number.isFinite(out.hedgeRatio)).toBe(true);
    expect(Number.isFinite(out.riskNeutralProb)).toBe(true);
  });
});
