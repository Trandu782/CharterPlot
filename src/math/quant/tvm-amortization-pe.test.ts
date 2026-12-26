import { describe, expect, it } from 'vitest';
import {
  computeJustifiedPe,
  computeLoanAmortization,
  computePerpetuityPv,
  computeTvmAmortizationPe,
  computeZeroCouponImpliedRate,
  computeZeroCouponPv,
  DEFAULT_TVM_AMORTIZATION_PE_PARAMS,
  PE_MIN_SPREAD,
} from './tvm-amortization-pe';

describe('qm-tvm-amortization-pe math engine (2027 CFA L1 Vol 1 LM 4)', () => {
  it('verifies 30-year monthly mortgage worked example (Vol 1 LM 4, pp. 148–149)', () => {
    const loan = computeLoanAmortization(800000, 0.0525, 30, 12);

    expect(loan.totalPeriods).toBe(360);
    expect(loan.periodicRate).toBeCloseTo(0.004375, 8);
    expect(loan.payment).toBeCloseTo(4417.63, 2);

    const month1 = loan.schedule[0];
    expect(month1).toBeDefined();
    expect(month1!.interest).toBeCloseTo(3500.0, 2);
    expect(month1!.principalPaid).toBeCloseTo(917.63, 2);
    expect(month1!.endingBalance).toBeCloseTo(799082.37, 2);

    const month360 = loan.schedule[359];
    expect(month360).toBeDefined();
    expect(month360!.interest).toBeCloseTo(19.24, 2);
    expect(month360!.principalPaid).toBeCloseTo(4398.39, 2);
    expect(month360!.endingBalance).toBeCloseTo(0.0, 6);

    expect(loan.annualSeries).toHaveLength(30);
  });

  it('verifies KB Financial perpetual bond worked example (Vol 1 LM 4, p. 147)', () => {
    const pv = computePerpetuityPv(8.25, 0.0085);
    expect(pv).toBeCloseTo(970.59, 2);
  });

  it('verifies Germany 10-yr negative-yield zero-coupon bond & round-trip return (Vol 1 LM 4, pp. 141–142, 161–162)', () => {
    const pv = computeZeroCouponPv(100, -0.0005, 10);
    expect(pv).toBeCloseTo(100.5, 2);

    const impliedRate = computeZeroCouponImpliedRate(pv, 100, 10);
    expect(impliedRate).toBeCloseTo(-0.0005, 6);
  });

  it('verifies Coca-Cola forward P/E, implied return, and valuation check (Vol 1 LM 4, pp. 167–170)', () => {
    // Implied required return with g = 4%, payout = 70%, market P/E = 28
    const impliedCase = computeJustifiedPe(0.7, 0.09, 0.04, 28);
    expect(impliedCase.impliedRequiredReturn).toBeCloseTo(0.065, 6);

    // Analyst valuation check with r = 9%, g = 4.5%
    const analystCase = computeJustifiedPe(0.7, 0.09, 0.045, 28);
    expect(analystCase.justifiedForwardPe).toBeCloseTo(15.56, 2);
    expect(analystCase.justifiedTrailingPe).toBeCloseTo(16.26, 2);
    expect(analystCase.isOvervalued).toBe(true);
    expect(analystCase.impliedGrowthRate).toBeCloseTo(0.09 - 0.7 / 28, 8);
  });

  it('guards zero-interest loan limit PMT = PV0 / t and monotonic balance decay', () => {
    const zeroLoan = computeLoanAmortization(360000, 0, 30, 12);
    expect(zeroLoan.payment).toBeCloseTo(1000, 6);
    expect(zeroLoan.totalInterest).toBeCloseTo(0, 6);
    expect(zeroLoan.schedule[359]!.endingBalance).toBeCloseTo(0, 6);

    const standardLoan = computeLoanAmortization(800000, 0.0525, 30, 12);
    for (let i = 1; i < standardLoan.schedule.length; i++) {
      expect(standardLoan.schedule[i]!.endingBalance).toBeLessThan(
        standardLoan.schedule[i - 1]!.endingBalance,
      );
      expect(standardLoan.schedule[i]!.interest).toBeLessThan(
        standardLoan.schedule[i - 1]!.interest,
      );
      expect(standardLoan.schedule[i]!.principalPaid).toBeGreaterThan(
        standardLoan.schedule[i - 1]!.principalPaid,
      );
    }
  });

  it('guards r <= g asymptote in Justified P/E and masks forbidden heatmap cells', () => {
    const clamped = computeJustifiedPe(0.7, 0.08, 0.1, 20);
    expect(clamped.wasGrowthClamped).toBe(true);
    expect(clamped.spread).toBeCloseTo(PE_MIN_SPREAD, 8);
    expect(Number.isFinite(clamped.justifiedForwardPe)).toBe(true);

    // Heatmap masks cells where r - g < PE_MIN_SPREAD
    const grid = clamped.heatmapGrid;
    let nullCount = 0;
    let validCount = 0;
    for (let y = 0; y < grid.yValues.length; y++) {
      for (let x = 0; x < grid.xValues.length; x++) {
        const r = grid.xValues[x]!;
        const g = grid.yValues[y]!;
        const cell = grid.values[y]![x];
        if (r - g < PE_MIN_SPREAD) {
          expect(cell).toBeNull();
          nullCount++;
        } else {
          expect(cell).not.toBeNull();
          expect(cell!).toBeCloseTo(0.7 / (r - g), 6);
          validCount++;
        }
      }
    }
    expect(nullCount).toBeGreaterThan(0);
    expect(validCount).toBeGreaterThan(0);
  });

  it('enforces monotonicity of Justified Forward P/E with respect to spread r - g', () => {
    const pe = computeJustifiedPe(0.7, 0.09, 0.045, 28);
    for (let i = 1; i < pe.hyperbolaCurve.length; i++) {
      expect(pe.hyperbolaCurve[i]!.spread).toBeGreaterThan(
        pe.hyperbolaCurve[i - 1]!.spread,
      );
      expect(pe.hyperbolaCurve[i]!.justifiedForwardPe).toBeLessThan(
        pe.hyperbolaCurve[i - 1]!.justifiedForwardPe,
      );
    }
  });

  it('sanitizes NaN/invalid inputs deterministically and guards perpetuity/zero edge cases', () => {
    expect(computePerpetuityPv(10, 0)).toBe(0);
    expect(computePerpetuityPv(10, -0.02)).toBe(0);
    expect(computeZeroCouponImpliedRate(0, 100, 10)).toBe(0);
    expect(computeZeroCouponImpliedRate(100, 100, 0)).toBe(0);

    const sanitized = computeTvmAmortizationPe({
      ...DEFAULT_TVM_AMORTIZATION_PE_PARAMS,
      chartMode: Number.NaN,
      principal: Number.NaN,
      loanAnnualRate: Number.NaN,
      termYears: Number.NaN,
      payoutRatio: Number.NaN,
      requiredReturn: Number.NaN,
      growthRate: Number.NaN,
      marketForwardPe: Number.NaN,
    });

    expect(sanitized.activeChartMode).toBe(0);
    expect(Number.isFinite(sanitized.loan.payment)).toBe(true);
    expect(Number.isFinite(sanitized.pe.justifiedForwardPe)).toBe(true);
    expect(Number.isFinite(sanitized.zeroAndPerpetuity.exampleNegativePv)).toBe(true);
    expect(sanitized.loan.payment).toBeCloseTo(4417.63, 2);
  });
});
