import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
  computeDebtEquityPayoff,
  computeDebtPayoff,
  computeEquityPayoff,
} from './debt-equity-payoff';

describe('debt-equity-payoff (CFA L1 V3 LM 2: Investors and Other Stakeholders)', () => {
  it('matches Example 1: equity vs 75% debt financing across base, +20%, and -20% shocks', () => {
    const base = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      totalAssets: 100,
      debtShare: 0.75,
      debtRate: 0.2,
      baseRevenue: 100,
      fixedOpEx: 70,
      revenueShock: 0,
    });
    expect(base.debt).toBeCloseTo(75, 6);
    expect(base.equity).toBeCloseTo(25, 6);
    expect(base.interestExpense).toBeCloseTo(15, 6);
    expect(base.allEquityNetIncome).toBeCloseTo(30, 6);
    expect(base.allEquityRoe).toBeCloseTo(0.3, 6);
    expect(base.leveredNetIncome).toBeCloseTo(15, 6);
    expect(base.leveredRoe).toBeCloseTo(0.6, 6);

    const up20 = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      totalAssets: 100,
      debtShare: 0.75,
      debtRate: 0.2,
      baseRevenue: 100,
      fixedOpEx: 70,
      revenueShock: 0.2,
    });
    expect(up20.shockedRevenue).toBeCloseTo(120, 6);
    expect(up20.allEquityNetIncome).toBeCloseTo(50, 6);
    expect(up20.allEquityRoe).toBeCloseTo(0.5, 6);
    expect(up20.leveredNetIncome).toBeCloseTo(35, 6);
    expect(up20.leveredRoe).toBeCloseTo(1.4, 6);

    const down20 = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      totalAssets: 100,
      debtShare: 0.75,
      debtRate: 0.2,
      baseRevenue: 100,
      fixedOpEx: 70,
      revenueShock: -0.2,
    });
    expect(down20.shockedRevenue).toBeCloseTo(80, 6);
    expect(down20.allEquityNetIncome).toBeCloseTo(10, 6);
    expect(down20.allEquityRoe).toBeCloseTo(0.1, 6);
    expect(down20.leveredNetIncome).toBeCloseTo(-5, 6);
    expect(down20.leveredRoe).toBeCloseTo(-0.2, 6);
  });

  it('matches Example 2: financing choice comparing Issue Shares, Borrow, and Cash on Hand', () => {
    const out = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      mode: 1,
      totalAssets: 100,
      debtShare: 0,
      debtRate: 0.2,
      baseRevenue: 100,
      fixedOpEx: 70,
      initialCash: 30,
      newInvestment: 20,
      investmentReturn: 0.3,
    });

    const { issueShares, borrow, cash, newRevenue, newEbit } = out.financingChoices;
    expect(newRevenue).toBeCloseTo(106, 6);
    expect(newEbit).toBeCloseTo(36, 6);

    expect(issueShares.equity).toBeCloseTo(120, 6);
    expect(issueShares.netIncome).toBeCloseTo(36, 6);
    expect(issueShares.roe).toBeCloseTo(0.3, 6);

    expect(borrow.debt).toBeCloseTo(20, 6);
    expect(borrow.equity).toBeCloseTo(100, 6);
    expect(borrow.incrementalInterest).toBeCloseTo(4, 6);
    expect(borrow.netIncome).toBeCloseTo(32, 6);
    expect(borrow.roe).toBeCloseTo(0.32, 6);

    expect(cash.cashRemaining).toBeCloseTo(10, 6);
    expect(cash.equity).toBeCloseTo(100, 6);
    expect(cash.netIncome).toBeCloseTo(36, 6);
    expect(cash.roe).toBeCloseTo(0.36, 6);
    expect(cash.feasible).toBe(true);
  });

  it('matches Practice Problems 1-2: 80% debt financing on 200 total assets', () => {
    const base = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      totalAssets: 200,
      debtShare: 0.8,
      debtRate: 0.2,
      baseRevenue: 200,
      fixedOpEx: 140,
      revenueShock: 0,
    });
    expect(base.debt).toBeCloseTo(160, 6);
    expect(base.equity).toBeCloseTo(40, 6);
    expect(base.interestExpense).toBeCloseTo(32, 6);
    expect(base.allEquityRoe).toBeCloseTo(0.3, 6);
    expect(base.leveredNetIncome).toBeCloseTo(28, 6);
    expect(base.leveredRoe).toBeCloseTo(0.7, 6);

    const up20 = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      totalAssets: 200,
      debtShare: 0.8,
      debtRate: 0.2,
      baseRevenue: 200,
      fixedOpEx: 140,
      revenueShock: 0.2,
    });
    expect(up20.allEquityRoe).toBeCloseTo(0.5, 6);
    expect(up20.leveredNetIncome).toBeCloseTo(68, 6);
    expect(up20.leveredRoe).toBeCloseTo(1.7, 6);

    const down20 = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      totalAssets: 200,
      debtShare: 0.8,
      debtRate: 0.2,
      baseRevenue: 200,
      fixedOpEx: 140,
      revenueShock: -0.2,
    });
    expect(down20.allEquityRoe).toBeCloseTo(0.1, 6);
    expect(down20.leveredNetIncome).toBeCloseTo(-12, 6);
    expect(down20.leveredRoe).toBeCloseTo(-0.3, 6);
  });

  it('preserves payoff additivity max(V-D, 0) + min(V, D) = V and solvency threshold V = D', () => {
    const out = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      totalAssets: 100,
      debtShare: 0.75,
      firmValueProbe: 60,
    });
    expect(out.isSolvent).toBe(false);
    expect(out.equityPayoff).toBeCloseTo(0, 6);
    expect(out.debtPayoff).toBeCloseTo(60, 6);
    expect(out.totalPayoff).toBeCloseTo(60, 6);

    for (const pt of out.payoffCurve) {
      expect(pt.equityPayoff).toBeGreaterThanOrEqual(0);
      expect(pt.debtPayoff).toBeLessThanOrEqual(out.debt + 1e-9);
      expect(pt.equityPayoff + pt.debtPayoff).toBeCloseTo(pt.firmValue, 6);
      expect(pt.isSolvent).toBe(pt.firmValue >= out.debt);
    }

    expect(computeEquityPayoff(125, 75) + computeDebtPayoff(125, 75)).toBeCloseTo(125, 6);
    expect(computeEquityPayoff(75, 75)).toBeCloseTo(0, 6);
    expect(computeDebtPayoff(75, 75)).toBeCloseTo(75, 6);
  });

  it('satisfies leverage identity ROE_L = ROA + (ROA - r_d)(D/E) and breakeven crossover ROA = r_d', () => {
    const base = computeDebtEquityPayoff(DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS);
    expect(base.leveredRoe).toBeCloseTo(base.leveredRoeIdentity, 10);

    // At breakevenShock, ROA equals r_d, so levered ROE equals all-equity ROE equals r_d
    const atBreakeven = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      revenueShock: base.breakevenShock,
    });
    expect(atBreakeven.roa).toBeCloseTo(atBreakeven.debtRate, 6);
    expect(atBreakeven.allEquityRoe).toBeCloseTo(atBreakeven.debtRate, 6);
    expect(atBreakeven.leveredRoe).toBeCloseTo(atBreakeven.debtRate, 6);
    expect(atBreakeven.leverageEffect).toBeCloseTo(0, 6);

    // At zeroRoeLeveredShock, levered net income and ROE hit zero
    const atZeroRoe = computeDebtEquityPayoff({
      ...DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
      revenueShock: base.zeroRoeLeveredShock,
    });
    expect(atZeroRoe.leveredNetIncome).toBeCloseTo(0, 6);
    expect(atZeroRoe.leveredRoe).toBeCloseTo(0, 6);
  });

  it('sanitizes non-finite inputs, extreme bounds, and cash shortfalls without NaN/Infinity', () => {
    const sanitized = computeDebtEquityPayoff({
      mode: Number.NaN,
      totalAssets: Number.POSITIVE_INFINITY,
      debtShare: 0.99,
      debtRate: -0.5,
      baseRevenue: Number.NaN,
      fixedOpEx: -10,
      revenueShock: 5,
      firmValueProbe: -25,
      newInvestment: 90,
      investmentReturn: Number.NaN,
      initialCash: 10,
    });

    expect(Number.isFinite(sanitized.equityPayoff)).toBe(true);
    expect(Number.isFinite(sanitized.debtPayoff)).toBe(true);
    expect(Number.isFinite(sanitized.leveredRoe)).toBe(true);
    expect(Number.isFinite(sanitized.allEquityRoe)).toBe(true);
    expect(Number.isFinite(sanitized.breakevenShock)).toBe(true);
    expect(Number.isFinite(sanitized.zeroRoeLeveredShock)).toBe(true);
    expect(sanitized.debtShare).toBeLessThanOrEqual(0.9);
    expect(sanitized.debtRate).toBeGreaterThanOrEqual(0);
    expect(sanitized.revenueShock).toBeLessThanOrEqual(0.5);
    expect(sanitized.firmValueProbe).toBe(0);
    expect(sanitized.financingChoices.cash.feasible).toBe(false);
    expect(sanitized.financingChoices.cashShortfall).toBeCloseTo(80, 6);
  });
});
