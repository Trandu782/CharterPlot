import { describe, expect, it } from 'vitest';
import {
  CMBS_PP9_PROPERTIES,
  CMBS_PP9_TRANCHES,
  DEFAULT_MBS_POOL_DSCR_PARAMS,
  RMBS_POOL_PRESETS,
  computeCmbsMetrics,
  computeCmbsPoolSummary,
  computeMbsDscrGrid,
  computeMbsPoolDscr,
  computeMonthlyMortgagePayment,
  computeResidentialUnderwriting,
  computeRmbsPoolMetrics,
} from './mbs-pool-dscr';

describe('mbs-pool-dscr (2027 CFA L1 Volume 6, LM 19)', () => {
  it('reproduces Exhibit 4 EUR 5-loan RMBS pool WAC & WAM', () => {
    const preset = RMBS_POOL_PRESETS[0];
    const metrics = computeRmbsPoolMetrics(preset.loans, 0.0055, preset);

    expect(metrics.totalCurrentBalance).toBe(1149);
    expect(metrics.totalBeginningBalance).toBe(1450);
    // WAC = 37.75 / 1149 = 0.032854656... (3.2855%, rounded 3.29%)
    expect(metrics.wac).toBeCloseTo(0.032855, 5);
    // WAM = 359,304 / 1,149 = 312.71018 months (rounded 313 months)
    expect(metrics.wam).toBeCloseTo(312.71, 2);
    // Pass-through rate after 55 bps servicing fee
    expect(metrics.passThroughRate).toBeCloseTo(metrics.wac - 0.0055, 8);
    expect(metrics.servicingFeeCapped).toBe(false);
  });

  it('reproduces QSet Q1 / Practice Problem 7 CAD 5-loan pool & exam-trap comparisons', () => {
    const preset = RMBS_POOL_PRESETS[1];
    const metrics = computeRmbsPoolMetrics(preset.loans, 0.005, preset);

    expect(metrics.totalCurrentBalance).toBe(1496);
    expect(metrics.totalBeginningBalance).toBe(2000);
    // Current-balance weighted: 4.73% / 236.12 months (PDF: 236 months)
    expect(metrics.wac).toBeCloseTo(0.047313, 5);
    expect(metrics.wam).toBeCloseTo(236.12, 1);
    expect(Math.round(metrics.wam)).toBe(236);
    // Unweighted exam trap: 4.00% / 208 months
    expect(metrics.unweightedWac).toBeCloseTo(0.04, 6);
    expect(metrics.unweightedWam).toBeCloseTo(208, 6);
    // Beginning-balance exam trap: 4.50% / 224 months
    expect(metrics.beginningBalanceWac).toBeCloseTo(0.045, 6);
    expect(metrics.beginningBalanceWam).toBeCloseTo(224, 6);
  });

  it('reproduces Example 3 residential mortgage LTV, monthly payment, and DTI', () => {
    // House 800k, Loan 600k, 4.50% annual, 240 months, Annual Income 141k
    const metrics = computeResidentialUnderwriting({
      propertyValue: 800,
      loanAmount: 600,
      mortgageRate: 0.045,
      amortizationMonths: 240,
      annualIncome: 141,
    });

    expect(metrics.ltv).toBeCloseTo(0.75, 6);
    expect(metrics.isUnderwater).toBe(false);
    // Monthly payment in thousands = 3.79590 (EUR 3,795.90)
    expect(metrics.monthlyPayment * 1000).toBeCloseTo(3795.9, 2);
    // DTI = 3,795.90 / (141,000 / 12) = 32.31%
    expect(metrics.dti).toBeCloseTo(0.323055, 5);
  });

  it('reproduces Example 5 CMBS DSCR and QSet Q2 Warehouse NOI (excluding depreciation)', () => {
    // Example 5: NOI = 7,590,000, DS = 4,717,169 => DSC = 1.61x
    const ex5 = computeCmbsMetrics({
      rentalIncome: 7_590_000,
      cashOpEx: 0,
      replacementReserves: 0,
      annualDebtService: 4_717_169,
    });
    expect(ex5.noi).toBe(7_590_000);
    expect(ex5.dsc).toBeCloseTo(1.609016, 4);
    expect(ex5.isShortfall).toBe(false);

    // QSet Q2 Warehouse: Rent = 60,000, CashOpEx = 9,500 (dep 10,000 excluded), DS = 36,110
    const whse = computeCmbsMetrics({
      rentalIncome: 60_000,
      cashOpEx: 9_500,
      replacementReserves: 0,
      nonCashDepreciation: 10_000,
      annualDebtService: 36_110,
    });
    expect(whse.noi).toBe(50_500);
    expect(whse.nonCashDepreciationExcluded).toBe(10_000);
    expect(whse.dsc).toBeCloseTo(1.3985, 4);
    expect(whse.isShortfall).toBe(false);
  });

  it('reproduces Practice Problems 9–11 3-property CMBS Pool LTV, WAMP, and Tranche WAC', () => {
    const summary = computeCmbsPoolSummary(CMBS_PP9_PROPERTIES, CMBS_PP9_TRANCHES);

    expect(summary.totalFairMarketValue).toBe(110_000_000);
    expect(summary.totalMortgageAmount).toBe(83_000_000);
    expect(summary.totalTranchePrincipal).toBe(83_000_000);
    // Pool LTV = 83 / 110 = 75.45%
    expect(summary.poolLtv).toBeCloseTo(83 / 110, 6);
    expect(summary.poolLtv).toBeCloseTo(0.7545, 4);
    // WAMP = 3.00 / 83 = 3.6145% (3.61%)
    expect(summary.wamp).toBeCloseTo(3.0 / 83, 6);
    expect(summary.wamp).toBeCloseTo(0.0361, 3);
    // Tranche WAC = 2.88 / 83 = 3.4699% (3.47%)
    expect(summary.trancheWac).toBeCloseTo(2.88 / 83, 6);
    expect(summary.trancheWac).toBeCloseTo(0.0347, 4);
    // Excess spread = 14.46 bps
    expect(summary.excessSpread).toBeGreaterThan(0);
    expect(summary.excessSpreadBps).toBeCloseTo(14.458, 2);
  });

  it('flags underwater LTV (> 100%) and DSC shortfall (< 1.0x)', () => {
    const underwater = computeResidentialUnderwriting({
      propertyValue: 500,
      loanAmount: 600,
      mortgageRate: 0.045,
      amortizationMonths: 240,
      annualIncome: 120,
    });
    expect(underwater.ltv).toBeCloseTo(1.2, 6);
    expect(underwater.isUnderwater).toBe(true);
    expect(underwater.homeEquity).toBe(-100);

    const shortfall = computeCmbsMetrics({
      rentalIncome: 4_000,
      cashOpEx: 500,
      replacementReserves: 200,
      annualDebtService: 4_000,
    });
    expect(shortfall.noi).toBe(3_300);
    expect(shortfall.dsc).toBeCloseTo(0.825, 6);
    expect(shortfall.isShortfall).toBe(true);
    expect(shortfall.cushionOrShortfall).toBe(-700);
  });

  it('bounds servicing fee cleanly and handles zero/negative denominators and NaN inputs', () => {
    const preset = RMBS_POOL_PRESETS[0];
    const capped = computeRmbsPoolMetrics(preset.loans, 0.25, preset);
    expect(capped.servicingFeeCapped).toBe(true);
    expect(capped.effectiveServicingFee).toBeCloseTo(capped.wac, 8);
    expect(capped.passThroughRate).toBe(0);

    const negFee = computeRmbsPoolMetrics(preset.loans, -0.01, preset);
    expect(negFee.effectiveServicingFee).toBe(0);
    expect(negFee.passThroughRate).toBeCloseTo(negFee.wac, 8);

    // Zero mortgage rate uses straight-line principal / n
    expect(computeMonthlyMortgagePayment(240, 0, 240)).toBeCloseTo(1, 8);

    // NaN / zero / negative denominators never yield NaN or Infinity
    const sanitized = computeMbsPoolDscr({
      mode: Number.NaN,
      poolPreset: 99,
      servicingFee: Number.NaN,
      propertyValue: 0,
      loanAmount: -100,
      mortgageRate: Number.NaN,
      amortizationMonths: 0,
      annualIncome: -50,
      rentalIncome: Number.NaN,
      cashOpEx: Number.NaN,
      replacementReserves: Number.NaN,
      annualDebtService: 0,
    });

    expect(sanitized.mode).toBe(0);
    expect(sanitized.poolPreset).toBe(0);
    expect(Number.isFinite(sanitized.rmbs.wac)).toBe(true);
    expect(Number.isFinite(sanitized.rmbs.passThroughRate)).toBe(true);
    expect(Number.isFinite(sanitized.underwriting.ltv)).toBe(true);
    expect(Number.isFinite(sanitized.underwriting.dti)).toBe(true);
    expect(Number.isFinite(sanitized.cmbs.dsc)).toBe(true);
  });

  it('builds consistent 2D sensitivity grids for DSC (modes 0/2) and LTV (mode 1)', () => {
    const dscGrid = computeMbsDscrGrid({ ...DEFAULT_MBS_POOL_DSCR_PARAMS, mode: 2 }, 16, 12);
    expect(dscGrid.kind).toBe('dsc');
    expect(dscGrid.xValues).toHaveLength(16);
    expect(dscGrid.yValues).toHaveLength(12);
    expect(dscGrid.values).toHaveLength(12);
    expect(dscGrid.values[0]).toHaveLength(16);
    expect(dscGrid.clampedMaxVal).toBeGreaterThan(dscGrid.minVal);
    // Higher NOI (right) yields higher DSC for fixed debt service
    expect(dscGrid.values[5]![15]!).toBeGreaterThan(dscGrid.values[5]![0]!);

    const ltvGrid = computeMbsDscrGrid({ ...DEFAULT_MBS_POOL_DSCR_PARAMS, mode: 1 }, 14, 10);
    expect(ltvGrid.kind).toBe('ltv');
    expect(ltvGrid.xValues).toHaveLength(14);
    expect(ltvGrid.yValues).toHaveLength(10);
    // Higher property value (right) lowers LTV for fixed loan
    expect(ltvGrid.values[4]![13]!).toBeLessThan(ltvGrid.values[4]![0]!);
    // Higher loan amount (top) raises LTV for fixed property value
    expect(ltvGrid.values[9]![4]!).toBeGreaterThan(ltvGrid.values[0]![4]!);
  });
});
