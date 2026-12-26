import { describe, expect, it } from 'vitest';
import {
  BENCHMARK_SHORT_BOND,
  DEFAULT_CREDIT_EL_PARAMS,
  computeCreditExpectedLoss,
  computeCreditRiskAnalytics,
  computeCreditRiskGrid,
  computeSeniorityLadder,
  computeSpreadShockImpact,
  decomposeYieldSpread,
} from './credit-expected-loss';

describe('credit-expected-loss math engine (2027 CFA L1 V6 LM 14 & LM 16)', () => {
  it('Example 2 (LM 14, p. 355): BRWA and VIVU expected loss vs. observed G-spread', () => {
    const brwa = computeCreditExpectedLoss({
      pod: 0.01,
      recoveryRate: 0.2, // LGD = 80%
      expectedExposure: 100,
      observedSpreadBps: 90,
    });
    expect(brwa.lgdPct).toBeCloseTo(0.8, 6);
    expect(brwa.fairCreditSpreadBps).toBeCloseTo(80, 4);
    expect(brwa.excessSpreadBps).toBeCloseTo(10, 4);
    expect(brwa.isFairlyCompensated).toBe(true);

    const vivu = computeCreditExpectedLoss({
      pod: 0.06,
      recoveryRate: 0.5, // LGD = 50%
      expectedExposure: 100,
      observedSpreadBps: 420,
    });
    expect(vivu.lgdPct).toBeCloseTo(0.5, 6);
    expect(vivu.fairCreditSpreadBps).toBeCloseTo(300, 4);
    expect(vivu.excessSpreadBps).toBeCloseTo(120, 4);
    expect(vivu.isFairlyCompensated).toBe(true);
  });

  it('Self-Assessment Q2 (LM 14, pp. 346-347): Loan expected loss in currency', () => {
    const loan = computeCreditExpectedLoss({
      pod: 0.05,
      expectedExposure: 400_000,
      recoveryRate: 0.9,
    });
    expect(loan.lgd).toBeCloseTo(40_000, 4);
    expect(loan.expectedLoss).toBeCloseTo(2_000, 4);
  });

  it('Example 8 (LM 14, p. 377): BRWA 2030 and 2035 downgrade spread-shock %ΔPVFull', () => {
    const bond2030 = computeSpreadShockImpact({
      annModDur: 3.8225,
      annConvexity: 20.2264,
      deltaSpreadBps: 100,
    });
    expect(bond2030.totalPctChange).toBeCloseTo(-0.037214, 5);
    expect(bond2030.durationOnlyPctChange).toBeCloseTo(-0.038225, 6);

    const bond2035 = computeSpreadShockImpact({
      annModDur: 6.57882,
      annConvexity: 58.43082,
      deltaSpreadBps: 220,
    });
    expect(bond2035.totalPctChange).toBeCloseTo(-0.130594, 5);
    expect(bond2035.durationOnlyPctChange).toBeCloseTo(-0.144734, 5);
    expect(bond2035.benchmarkTotalPctChange).toBeCloseTo(
      computeSpreadShockImpact({
        annModDur: BENCHMARK_SHORT_BOND.annModDur,
        annConvexity: BENCHMARK_SHORT_BOND.annConvexity,
        deltaSpreadBps: 220,
      }).totalPctChange,
      8,
    );
  });

  it('LM 16 Seniority EL comparison (p. 433): POD 0.8% across recovery tiers', () => {
    const ladder = computeSeniorityLadder(0.008, 1000, 2);
    expect(ladder).toHaveLength(3);

    const [secured, unsecured, subordinated] = ladder;
    expect(secured).toBeDefined();
    expect(unsecured).toBeDefined();
    expect(subordinated).toBeDefined();
    if (!secured || !unsecured || !subordinated) return;

    expect(secured.recoveryRate).toBeCloseTo(0.58, 6);
    expect(secured.expectedLossDecimal).toBeCloseTo(0.00336, 6);
    expect(secured.expectedLossBps).toBeCloseTo(33.6, 4);

    expect(unsecured.recoveryRate).toBeCloseTo(0.46, 6);
    expect(unsecured.expectedLossDecimal).toBeCloseTo(0.00432, 6);
    expect(unsecured.expectedLossBps).toBeCloseTo(43.2, 4);
    expect(unsecured.isActive).toBe(true);

    expect(subordinated.recoveryRate).toBeCloseTo(0.23, 6);
    expect(subordinated.expectedLossDecimal).toBeCloseTo(0.00616, 6);
    expect(subordinated.expectedLossBps).toBeCloseTo(61.6, 4);

    expect(secured.expectedLossBps).toBeLessThan(unsecured.expectedLossBps);
    expect(unsecured.expectedLossBps).toBeLessThan(subordinated.expectedLossBps);
  });

  it('decomposes yield spread into liquidity spread and credit spread (Example 6)', () => {
    const decomp = decomposeYieldSpread({
      yMid: 0.052,
      yBenchmark: 0.038,
      yBid: 0.053,
      yOffer: 0.051,
    });
    expect(decomp.yieldSpreadBps).toBeCloseTo(140, 4);
    expect(decomp.liquiditySpreadBps).toBeCloseTo(20, 4);
    expect(decomp.creditSpreadBps).toBeCloseTo(120, 4);
    expect(decomp.creditSpread + decomp.liquiditySpread).toBeCloseTo(decomp.yieldSpread, 8);
  });

  it('convexity cushion is strictly positive for nonzero spread shocks', () => {
    const res = computeSpreadShockImpact({
      annModDur: 6.57882,
      annConvexity: 58.43082,
      deltaSpreadBps: 150,
    });
    for (const pt of res.curvePoints) {
      if (Math.abs(pt.deltaSpreadBps) > 1e-6) {
        expect(pt.convexityCushionPct).toBeGreaterThan(0);
        expect(pt.totalPct).toBeGreaterThan(pt.durationOnlyPct);
        expect(pt.benchmarkConvexityCushionPct).toBeGreaterThan(0);
      } else {
        expect(pt.convexityCushionPct).toBeCloseTo(0, 10);
      }
    }
  });

  it('handles NaN, Infinity, and out-of-bounds inputs safely', () => {
    const clampedHigh = computeCreditExpectedLoss({
      pod: 2.5,
      recoveryRate: -0.4,
      expectedExposure: -100,
      observedSpreadBps: Number.NaN,
    });
    expect(clampedHigh.pod).toBe(1);
    expect(clampedHigh.recoveryRate).toBe(0);
    expect(clampedHigh.expectedExposure).toBeGreaterThan(0);
    expect(Number.isFinite(clampedHigh.expectedLoss)).toBe(true);
    expect(clampedHigh.observedSpreadBps).toBe(0);

    const sanitizedAnalytics = computeCreditRiskAnalytics({
      ...DEFAULT_CREDIT_EL_PARAMS,
      mode: Number.NaN,
      seniorityPreset: 3,
      pod: Number.POSITIVE_INFINITY,
      recoveryRate: 0.99,
      annModDur: Number.NaN,
      annConvexity: Number.NaN,
      deltaSpreadBps: Number.NaN,
    });
    expect(sanitizedAnalytics.mode).toBe(0);
    expect(sanitizedAnalytics.seniorityPreset).toBe(3);
    expect(sanitizedAnalytics.effectiveRecoveryRate).toBe(0.23);
    expect(Number.isFinite(sanitizedAnalytics.expectedLoss.fairCreditSpreadBps)).toBe(true);
    expect(Number.isFinite(sanitizedAnalytics.spreadShock.totalPctChange)).toBe(true);
  });

  it('produces valid 2D sensitivity grids for both modes', () => {
    const elGrid = computeCreditRiskGrid({ ...DEFAULT_CREDIT_EL_PARAMS, mode: 0 }, 11, 11);
    expect(elGrid.xValues).toHaveLength(11);
    expect(elGrid.yValues).toHaveLength(11);
    expect(elGrid.values).toHaveLength(11);
    expect(elGrid.minVal).toBeLessThan(elGrid.clampedMaxVal);
    // Higher POD increases EL, higher recovery decreases EL
    expect(elGrid.values[0]?.[10] ?? Number.NaN).toBeGreaterThan(
      elGrid.values[0]?.[0] ?? Number.POSITIVE_INFINITY,
    );
    expect(elGrid.values[10]?.[10] ?? Number.NaN).toBeLessThan(
      elGrid.values[0]?.[10] ?? Number.NEGATIVE_INFINITY,
    );

    const shockGrid = computeCreditRiskGrid({ ...DEFAULT_CREDIT_EL_PARAMS, mode: 1 }, 11, 11);
    expect(shockGrid.xValues).toHaveLength(11);
    expect(shockGrid.yValues).toHaveLength(11);
    expect(shockGrid.minVal).toBeLessThan(0);
    expect(shockGrid.clampedMaxVal).toBeGreaterThan(0);
    // Positive spread widening (top row) hurts long-duration bonds more than short-duration bonds
    expect(shockGrid.values[10]?.[10] ?? Number.NaN).toBeLessThan(
      shockGrid.values[10]?.[0] ?? Number.NEGATIVE_INFINITY,
    );
  });
});
