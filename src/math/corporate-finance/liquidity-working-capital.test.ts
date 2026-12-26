import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIQUIDITY_WC_PARAMS,
  computeCrisisLiquidation,
  computeFcf,
  computeLiquidityWorkingCapital,
} from './liquidity-working-capital';

describe('liquidity-working-capital (2027 CFA L1 Vol. 3 LM 4)', () => {
  it('matches Licht Vernieuwend N.V. 20X1 (Exhibit 6 & Knowledge Check)', () => {
    const out = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: 45,
      marketableSecurities: 90,
      receivables: 90,
      inventory: 66,
      prepaids: 15,
      accountsPayable: 140,
      accruedExpenses: 15,
      shortTermDebt: 70,
    });

    expect(out.currentAssets).toBeCloseTo(306, 6);
    expect(out.currentLiabilities).toBeCloseTo(225, 6);
    expect(out.totalWorkingCapital).toBeCloseTo(81, 6);
    expect(out.netWorkingCapital).toBeCloseTo(16, 6);
    expect(out.cashRatio).toBeCloseTo(0.6, 6);
    expect(out.quickRatio).toBeCloseTo(1.0, 6);
    expect(out.currentRatio).toBeCloseTo(1.36, 6);
    // Exact identity: Total WC = Net WC + (Cash + MS - ST Debt)
    expect(out.totalWorkingCapital).toBeCloseTo(
      out.netWorkingCapital + out.netFinancingBalance,
      6,
    );
  });

  it('matches Licht Vernieuwend N.V. 20X2 inventory build (default params)', () => {
    const out = computeLiquidityWorkingCapital(DEFAULT_LIQUIDITY_WC_PARAMS);

    expect(out.currentAssets).toBeCloseTo(335, 6);
    expect(out.currentLiabilities).toBeCloseTo(220, 6);
    expect(out.totalWorkingCapital).toBeCloseTo(115, 6);
    expect(out.netWorkingCapital).toBeCloseTo(65, 6);
    expect(out.cashRatio).toBeCloseTo(0.5, 6);
    expect(out.quickRatio).toBeCloseTo(195 / 220, 6);
    expect(out.quickRatio).toBeCloseTo(0.8864, 4);
    expect(out.currentRatio).toBeCloseTo(335 / 220, 6);
    expect(out.currentRatio).toBeCloseTo(1.5227, 4);
  });

  it('matches Example 3 — Keown Corporation crisis liquidation costs and proceeds', () => {
    const out = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      viewModeTab: 1,
      haircutSecurities: 0.0,
      haircutWorkingAssets: 0.1,
      haircutRealEstate: 0.15,
      haircutSubsidiary: 0.2,
    });

    expect(out.liquidation.totalFairValue).toBeCloseTo(110, 6);
    expect(out.liquidation.totalLiquidationCost).toBeCloseTo(15.5, 6);
    expect(out.liquidation.totalNetProceeds).toBeCloseTo(94.5, 6);
    expect(out.liquidation.overallHaircutPct).toBeCloseTo(15.5 / 110, 6);

    const byId = Object.fromEntries(out.liquidation.items.map((item) => [item.id, item]));
    expect(byId['securities']?.liquidationCost).toBeCloseTo(0, 6);
    expect(byId['securities']?.netProceeds).toBeCloseTo(10, 6);
    expect(byId['working-assets']?.liquidationCost).toBeCloseTo(2, 6);
    expect(byId['working-assets']?.netProceeds).toBeCloseTo(18, 6);
    expect(byId['real-estate']?.liquidationCost).toBeCloseTo(7.5, 6);
    expect(byId['real-estate']?.netProceeds).toBeCloseTo(42.5, 6);
    expect(byId['subsidiary']?.liquidationCost).toBeCloseTo(6, 6);
    expect(byId['subsidiary']?.netProceeds).toBeCloseTo(24, 6);

    // Waterfall ends cleanly at net proceeds
    const last = out.liquidation.items[out.liquidation.items.length - 1]!;
    expect(last.stepEnd).toBeCloseTo(94.5, 6);
  });

  it('sorts crisis liquidation items most-to-least liquid when haircuts change', () => {
    const summary = computeCrisisLiquidation([
      {
        id: 'illiquid',
        label: 'Illiquid asset',
        shortLabel: 'Illiquid',
        fairValue: 40,
        haircut: 0.35,
        baseLiquidityOrder: 0,
      },
      {
        id: 'cash-like',
        label: 'Cash-like',
        shortLabel: 'Cash-like',
        fairValue: 20,
        haircut: 0.02,
        baseLiquidityOrder: 1,
      },
      {
        id: 'mid',
        label: 'Mid asset',
        shortLabel: 'Mid',
        fairValue: 30,
        haircut: 0.12,
        baseLiquidityOrder: 2,
      },
    ]);

    expect(summary.items.map((item) => item.id)).toEqual(['cash-like', 'mid', 'illiquid']);
    expect(summary.totalFairValue).toBeCloseTo(90, 6);
    expect(summary.totalLiquidationCost).toBeCloseTo(0.4 + 3.6 + 14, 6);
    expect(summary.totalNetProceeds).toBeCloseTo(72, 6);
  });

  it('matches Practice Problem 3 quick ratio comparison (Issuers A, B, and C)', () => {
    const issuerA = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: 100,
      marketableSecurities: 20,
      receivables: 300,
      inventory: 0,
      prepaids: 0,
      accountsPayable: 400,
      accruedExpenses: 40,
      shortTermDebt: 0,
    });
    const issuerB = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: 100,
      marketableSecurities: 30,
      receivables: 300,
      inventory: 0,
      prepaids: 0,
      accountsPayable: 400,
      accruedExpenses: 120,
      shortTermDebt: 0,
    });
    const issuerC = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: 120,
      marketableSecurities: 50,
      receivables: 100,
      inventory: 0,
      prepaids: 0,
      accountsPayable: 250,
      accruedExpenses: 50,
      shortTermDebt: 0,
    });

    expect(issuerA.quickRatio).toBeCloseTo(420 / 440, 6);
    expect(issuerA.quickRatio).toBeCloseTo(0.9545, 4);
    expect(issuerB.quickRatio).toBeCloseTo(430 / 520, 6);
    expect(issuerB.quickRatio).toBeCloseTo(0.8269, 4);
    expect(issuerC.quickRatio).toBeCloseTo(270 / 300, 6);
    expect(issuerC.quickRatio).toBeCloseTo(0.9, 4);
    expect(issuerA.quickRatio).toBeGreaterThan(issuerC.quickRatio);
    expect(issuerC.quickRatio).toBeGreaterThan(issuerB.quickRatio);
  });

  it('matches Inditex negative NWC / Sales for 2021 and 2020', () => {
    const inditex2021 = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: 0,
      marketableSecurities: 0,
      receivables: 842,
      inventory: 3042,
      prepaids: 0,
      accountsPayable: 6199,
      accruedExpenses: 0,
      shortTermDebt: 0,
      annualSales: 27716,
    });
    const inditex2020 = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: 0,
      marketableSecurities: 0,
      receivables: 700,
      inventory: 2321,
      prepaids: 0,
      accountsPayable: 4644,
      accruedExpenses: 0,
      shortTermDebt: 0,
      annualSales: 20402,
    });

    expect(inditex2021.netWorkingCapital).toBeCloseTo(-2315, 6);
    expect(inditex2021.nwcToSales).toBeCloseTo(-0.0835, 4);
    expect(inditex2020.netWorkingCapital).toBeCloseTo(-1623, 6);
    expect(inditex2020.nwcToSales).toBeCloseTo(-0.0796, 4);
  });

  it('matches Question Set 2 — Lucor Free Cash Flow', () => {
    expect(computeFcf(1400, 800)).toBeCloseTo(600, 6);
    const out = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cfo: 1400,
      capex: 800,
    });
    expect(out.fcf).toBeCloseTo(600, 6);
  });

  it('matches Question Set 5 — Cash and Quick Ratios', () => {
    const out = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: 200,
      marketableSecurities: 40,
      receivables: 600,
      inventory: 0,
      prepaids: 0,
      accountsPayable: 500,
      accruedExpenses: 50,
      shortTermDebt: 600,
    });

    expect(out.currentLiabilities).toBeCloseTo(1150, 6);
    expect(out.cashRatio).toBeCloseTo(240 / 1150, 6);
    expect(out.cashRatio).toBeCloseTo(0.2087, 4);
    expect(out.quickRatio).toBeCloseTo(840 / 1150, 6);
    expect(out.quickRatio).toBeCloseTo(0.7304, 4);
  });

  it('enforces the Cash <= Quick <= Current ordering invariant across arbitrary non-negative inputs', () => {
    const cases = [
      { cash: 0, marketableSecurities: 0, receivables: 0, inventory: 100, prepaids: 50 },
      { cash: 100, marketableSecurities: 50, receivables: 0, inventory: 0, prepaids: 0 },
      { cash: 25, marketableSecurities: 10, receivables: 40, inventory: 75, prepaids: 15 },
      { cash: 0, marketableSecurities: 0, receivables: 0, inventory: 0, prepaids: 0 },
    ];

    for (const c of cases) {
      const out = computeLiquidityWorkingCapital({
        ...DEFAULT_LIQUIDITY_WC_PARAMS,
        ...c,
        accountsPayable: 100,
        accruedExpenses: 20,
        shortTermDebt: 30,
      });
      expect(out.cashRatio).toBeLessThanOrEqual(out.quickRatio + 1e-12);
      expect(out.quickRatio).toBeLessThanOrEqual(out.currentRatio + 1e-12);
      expect(out.cashRatioComponent + out.receivablesRatioComponent + out.illiquidRatioComponent).toBeCloseTo(
        out.currentRatio,
        10,
      );
    }
  });

  it('guards against zero current liabilities, zero sales, and NaN/negative inputs', () => {
    const zeroCl = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      accountsPayable: 0,
      accruedExpenses: 0,
      shortTermDebt: 0,
    });
    expect(zeroCl.hasZeroLiabilities).toBe(true);
    expect(zeroCl.cashRatio).toBe(0);
    expect(zeroCl.quickRatio).toBe(0);
    expect(zeroCl.currentRatio).toBe(0);
    expect(Number.isFinite(zeroCl.currentRatio)).toBe(true);

    const sanitized = computeLiquidityWorkingCapital({
      ...DEFAULT_LIQUIDITY_WC_PARAMS,
      cash: Number.NaN,
      marketableSecurities: -50,
      receivables: Number.POSITIVE_INFINITY,
      annualSales: 0,
      haircutRealEstate: 1.5,
      haircutSecurities: -0.2,
      cfo: Number.NaN,
      capex: -100,
    });
    expect(sanitized.cash).toBe(DEFAULT_LIQUIDITY_WC_PARAMS.cash);
    expect(sanitized.marketableSecurities).toBe(0);
    expect(sanitized.receivables).toBe(DEFAULT_LIQUIDITY_WC_PARAMS.receivables);
    expect(sanitized.annualSales).toBe(1);
    expect(Number.isFinite(sanitized.nwcToSales)).toBe(true);
    expect(Number.isFinite(sanitized.fcf)).toBe(true);
    expect(sanitized.liquidation.items.every((item) => item.haircut >= 0 && item.haircut <= 0.95)).toBe(true);
  });
});
