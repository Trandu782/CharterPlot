import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BOND_CASHFLOW_PARAMS,
  computeBondCashflowStructures,
  computeTipsFromCpiLevels,
  type BondCashflowParams,
} from './bond-cashflow-structures';

describe('computeBondCashflowStructures', () => {
  it('matches CFA L1 V6 LM 2 BRWA 5-year 3.2% semiannual bond/loan comparison', () => {
    const base: BondCashflowParams = {
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      mode: 0,
      principal: 300,
      annualRate: 0.032,
      frequency: 2,
      maturityYears: 5,
      balloonShare: 0.5,
    };
    const out = computeBondCashflowStructures(base);

    // Bullet (b = 1)
    expect(out.amortization.bullet.periodicPayment).toBeCloseTo(4.8, 4);
    expect(out.amortization.bullet.finalPayment).toBeCloseTo(304.8, 4);
    expect(out.amortization.bullet.schedule[0]!.scheduledPrincipalPayment).toBeCloseTo(0, 6);
    expect(out.amortization.bullet.schedule[8]!.endingPrincipal).toBeCloseTo(300, 6);
    expect(out.amortization.bullet.schedule[9]!.endingPrincipal).toBeCloseTo(0, 6);

    // Fully amortizing (b = 0)
    const full = out.amortization.fullyAmortizing;
    expect(full.periodicPayment).toBeCloseTo(32.70288, 2);
    expect(full.schedule[0]!.interestPayment).toBeCloseTo(4.8, 2);
    expect(full.schedule[0]!.principalPayment).toBeCloseTo(27.9, 2);
    expect(full.schedule[0]!.endingPrincipal).toBeCloseTo(272.1, 2);
    expect(full.schedule[1]!.interestPayment).toBeCloseTo(4.35, 2);
    expect(full.schedule[1]!.principalPayment).toBeCloseTo(28.35, 2);
    expect(full.schedule[1]!.endingPrincipal).toBeCloseTo(243.75, 2);
    expect(full.schedule[9]!.endingPrincipal).toBeCloseTo(0, 6);

    // Partially amortizing (b = 0.5, balloon = 150)
    const partial = out.amortization.active;
    expect(partial.balloonAmount).toBeCloseTo(150, 4);
    expect(partial.pvBalloon).toBeCloseTo(127.9836, 2);
    expect(partial.amortizedBase).toBeCloseTo(172.0164, 2);
    expect(partial.periodicPayment).toBeCloseTo(18.7514, 2);
    expect(partial.finalPayment).toBeCloseTo(168.7514, 2);
    expect(partial.schedule[9]!.balloonPayment).toBeCloseTo(150, 4);
    expect(partial.schedule[9]!.endingPrincipal).toBeCloseTo(0, 6);
  });

  it('matches CFA L1 V6 LM 2 Example 1 — 30-year 3.5% USD 400,000 mortgage', () => {
    const out = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      mode: 0,
      principal: 400_000,
      annualRate: 0.035,
      frequency: 12,
      maturityYears: 30,
      balloonShare: 0,
    });

    const sched = out.amortization.active.schedule;
    expect(sched).toHaveLength(360);
    expect(out.amortization.active.periodicPayment).toBeCloseTo(1796.18, 2);

    // Month 1
    expect(sched[0]!.interestPayment).toBeCloseTo(1166.67, 2);
    expect(sched[0]!.principalPayment).toBeCloseTo(629.51, 2);
    expect(sched[0]!.endingPrincipal).toBeCloseTo(399_370.49, 2);

    // Month 360
    expect(sched[359]!.interestPayment).toBeCloseTo(5.22, 2);
    expect(sched[359]!.principalPayment).toBeCloseTo(1790.96, 2);
    expect(sched[359]!.endingPrincipal).toBeCloseTo(0, 6);
  });

  it('matches CFA L1 V6 LM 2 Example 2 — TIPS USD 115M CPI 265 to 267.25', () => {
    const exactCpiJump = (267.25 - 265) / 265;

    const direct = computeTipsFromCpiLevels(115_000_000, 0.01, 2, 265, 267.25);
    expect(direct.inflationAdjustment).toBeCloseTo(0.008490566, 6);
    expect(direct.adjustedPrincipal).toBeCloseTo(115_976_415.09, 0);
    expect(direct.periodicInterest).toBeCloseTo(579_882.08, 0);

    const out = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      mode: 1,
      principal: 115_000_000,
      annualRate: 0.01,
      frequency: 2,
      maturityYears: 5,
      cpiChange: exactCpiJump,
    });
    expect(out.tips.firstPeriodInflationAdjustment).toBeCloseTo(0.008490566, 6);
    expect(out.tips.firstPeriodAdjustedPrincipal).toBeCloseTo(115_976_415.09, 0);
    expect(out.tips.firstPeriodInterest).toBeCloseTo(579_882.08, 0);
    expect(out.tips.deflationFloorActive).toBe(false);
  });

  it('matches CFA L1 V6 LM 2 Exhibit 10 — ZTG BioTech convertible bond', () => {
    const out = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      mode: 2,
      principal: 1000,
      conversionPrice: 42,
      sharePrice: 35,
      straightBondFloor: 920,
    });

    const conv = out.convertible;
    expect(conv.conversionRatio).toBeCloseTo(23.8095238, 4);
    expect(conv.conversionValue).toBeCloseTo(833.3333, 2);
    expect(conv.paritySharePrice).toBeCloseTo(42, 6);
    expect(conv.isAboveParity).toBe(false);
    expect(conv.estimatedConvertibleValue).toBeGreaterThan(conv.intrinsicFloorMax);

    // At parity (S = EUR 42)
    const atParity = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      mode: 2,
      principal: 1000,
      conversionPrice: 42,
      sharePrice: 42,
      straightBondFloor: 920,
    });
    expect(atParity.convertible.conversionValue).toBeCloseTo(1000, 4);
    expect(atParity.convertible.isAboveParity).toBe(true);
  });

  it('activates maturity deflation floor when cumulative CPI change is negative', () => {
    const out = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      mode: 1,
      principal: 1000,
      annualRate: 0.02,
      frequency: 2,
      maturityYears: 5,
      cpiChange: -0.015,
    });

    const tips = out.tips;
    expect(tips.deflationFloorActive).toBe(true);
    expect(tips.maturityAdjustedPrincipal).toBeLessThan(1000);
    expect(tips.maturityPrincipalPaid).toBe(1000);
    expect(tips.deflationProtectionAmount).toBeCloseTo(
      1000 - tips.maturityAdjustedPrincipal,
      6,
    );
    // Interim coupons still fall below nominal coupon under deflation
    expect(tips.firstPeriodInterest).toBeLessThan(tips.nominalPeriodicInterest);
  });

  it('collapses balloonShare = 0 to fully amortizing and balloonShare = 1 to bullet', () => {
    const fully = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      balloonShare: 0,
    });
    expect(fully.amortization.active.periodicPayment).toBeCloseTo(
      fully.amortization.fullyAmortizing.periodicPayment,
      8,
    );
    expect(fully.amortization.active.finalPayment).toBeCloseTo(
      fully.amortization.fullyAmortizing.finalPayment,
      8,
    );

    const bullet = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      balloonShare: 1,
    });
    expect(bullet.amortization.active.periodicPayment).toBeCloseTo(
      bullet.amortization.bullet.periodicPayment,
      8,
    );
    expect(bullet.amortization.active.finalPayment).toBeCloseTo(
      bullet.amortization.bullet.finalPayment,
      8,
    );
    // Longer average life & higher total interest for bullet vs fully amortizing
    expect(bullet.amortization.active.totalInterest).toBeGreaterThan(
      fully.amortization.active.totalInterest,
    );
    expect(bullet.amortization.active.averageLifeYears).toBeGreaterThan(
      fully.amortization.active.averageLifeYears,
    );
  });

  it('maintains convexity and floor dominance along the convertible curve', () => {
    const out = computeBondCashflowStructures({
      ...DEFAULT_BOND_CASHFLOW_PARAMS,
      mode: 2,
      principal: 1000,
      conversionPrice: 40,
      sharePrice: 45,
      straightBondFloor: 900,
    });
    const pts = out.convertible.curvePoints;
    expect(pts.length).toBeGreaterThan(20);
    for (const pt of pts) {
      expect(pt.convertibleValue).toBeGreaterThanOrEqual(pt.intrinsicMax - 1e-9);
      expect(Number.isFinite(pt.convertibleValue)).toBe(true);
    }
    // Check discrete convexity (non-negative second differences)
    for (let i = 1; i < pts.length - 1; i++) {
      const secondDiff =
        pts[i + 1]!.convertibleValue -
        2 * pts[i]!.convertibleValue +
        pts[i - 1]!.convertibleValue;
      expect(secondDiff).toBeGreaterThanOrEqual(-1e-6);
    }
  });

  it('guards zero/negative rates, zero conversionPrice, and NaN/Infinity inputs', () => {
    const sanitized = computeBondCashflowStructures({
      mode: Number.NaN,
      principal: Number.POSITIVE_INFINITY,
      annualRate: -0.05,
      frequency: Number.NaN,
      maturityYears: Number.NaN,
      balloonShare: Number.NaN,
      cpiChange: Number.NEGATIVE_INFINITY,
      conversionPrice: 0,
      sharePrice: Number.NaN,
      straightBondFloor: Number.NaN,
    });

    expect(sanitized.mode).toBe(0);
    expect(Number.isFinite(sanitized.amortization.active.periodicPayment)).toBe(true);
    expect(sanitized.amortization.active.totalInterest).toBe(0);
    expect(sanitized.amortization.active.schedule[0]!.endingPrincipal).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(sanitized.tips.firstPeriodAdjustedPrincipal)).toBe(true);
    expect(Number.isFinite(sanitized.convertible.conversionRatio)).toBe(true);
    expect(Number.isFinite(sanitized.convertible.estimatedConvertibleValue)).toBe(true);
  });
});
