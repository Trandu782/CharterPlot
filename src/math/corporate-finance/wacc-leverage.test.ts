import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WACC_LEVERAGE_PARAMS,
  FIRM_A,
  FIRM_B,
  FIRM_FC_HIGH,
  FIRM_FC_LOW,
  computeCompanyXWeights,
  computeFinancialLeveragePoint,
  computeOperatingLeveragePoint,
  computeWaccBreakdown,
  computeWaccLeverage,
  deToDebtWeight,
  debtWeightToDe,
} from './wacc-leverage';

describe('WACC, operating leverage & financial leverage (2027 CFA L1 V3 LM 6)', () => {
  it('matches Self-Assessment Q2 — Nutry, Inc. WACC (8.20%)', () => {
    const out = computeWaccLeverage({
      ...DEFAULT_WACC_LEVERAGE_PARAMS,
      debtWeight: 0.3,
      preTaxDebtCost: 0.05,
      equityCost: 0.1,
      taxRate: 0.2,
    });
    expect(out.wacc).toBeCloseTo(0.082, 6);
    expect(out.afterTaxDebtCost).toBeCloseTo(0.04, 6);
    expect(out.taxShieldSaving).toBeCloseTo(0.003, 6);
    expect(out.preTaxWacc - out.taxShieldSaving).toBeCloseTo(out.wacc, 10);
  });

  it('matches Knowledge Check — ABC Corporation WACC (7.232%)', () => {
    const out = computeWaccLeverage({
      ...DEFAULT_WACC_LEVERAGE_PARAMS,
      debtWeight: 0.4,
      preTaxDebtCost: 0.04,
      equityCost: 0.1,
      taxRate: 0.23,
    });
    expect(out.wacc).toBeCloseTo(0.07232, 6);
    expect(out.debtContribution).toBeCloseTo(0.01232, 6);
    expect(out.equityContribution).toBeCloseTo(0.06, 6);
    expect(out.taxShieldSaving).toBeCloseTo(0.00368, 6);
  });

  it('matches Question Set 1 — XYZ tax-rate sensitivity (9.84% vs 9.75%, diff -0.09%)', () => {
    const at20 = computeWaccBreakdown(0.3, 0.06, 0.12, 0.2);
    const at25 = computeWaccBreakdown(0.3, 0.06, 0.12, 0.25);
    expect(at20.wacc).toBeCloseTo(0.0984, 6);
    expect(at25.wacc).toBeCloseTo(0.0975, 6);
    expect(at25.wacc - at20.wacc).toBeCloseTo(-0.0009, 6);
  });

  it('matches Question Set 3–4 — Company X book vs market weights at $20 and $25', () => {
    const at20 = computeCompanyXWeights(20, 0.05, 0.1, 0.2);
    expect(at20.bookDebtWeight).toBeCloseTo(0.4, 6);
    expect(at20.bookEquityWeight).toBeCloseTo(0.6, 6);
    expect(at20.marketDebtWeight).toBeCloseTo(1 / 3, 6);
    expect(at20.marketEquityWeight).toBeCloseTo(2 / 3, 6);
    expect(at20.bookWacc).toBeCloseTo(0.076, 6);
    expect(at20.marketWacc).toBeCloseTo(0.08, 6);

    const at25 = computeCompanyXWeights(25, 0.05, 0.1, 0.2);
    expect(at25.marketEquity).toBeCloseTo(1000, 6);
    expect(at25.marketDebtWeight).toBeCloseTo(400 / 1400, 6);
    expect(at25.marketEquityWeight).toBeCloseTo(1000 / 1400, 6);
    expect(at25.marketWacc).toBeCloseTo(0.08285714, 6);
  });

  it('matches Knowledge Check — Operating Leverage FirmFC+ vs FirmFC− ROE shocks', () => {
    const olHigh = FIRM_FC_HIGH.fixedCosts / FIRM_FC_HIGH.totalCosts;
    const olLow = FIRM_FC_LOW.fixedCosts / FIRM_FC_LOW.totalCosts;

    expect(
      computeOperatingLeveragePoint(-0.25, olHigh, 100, 70, 100).roe,
    ).toBeCloseTo(0.1, 6);
    expect(
      computeOperatingLeveragePoint(0, olHigh, 100, 70, 100).roe,
    ).toBeCloseTo(0.3, 6);
    expect(
      computeOperatingLeveragePoint(0.25, olHigh, 100, 70, 100).roe,
    ).toBeCloseTo(0.5, 6);

    expect(
      computeOperatingLeveragePoint(-0.25, olLow, 100, 70, 100).roe,
    ).toBeCloseTo(0.175, 6);
    expect(
      computeOperatingLeveragePoint(0, olLow, 100, 70, 100).roe,
    ).toBeCloseTo(0.3, 6);
    expect(
      computeOperatingLeveragePoint(0.25, olLow, 100, 70, 100).roe,
    ).toBeCloseTo(0.425, 6);
  });

  it('matches Knowledge Check — Financial Leverage Firm A vs Firm B ICR and ROE', () => {
    const aDown = computeFinancialLeveragePoint(
      -0.25,
      FIRM_A.equity,
      FIRM_A.interest,
      FIRM_A.baseOperatingIncome,
    );
    const aBase = computeFinancialLeveragePoint(
      0,
      FIRM_A.equity,
      FIRM_A.interest,
      FIRM_A.baseOperatingIncome,
    );
    const aUp = computeFinancialLeveragePoint(
      0.25,
      FIRM_A.equity,
      FIRM_A.interest,
      FIRM_A.baseOperatingIncome,
    );

    expect(aBase.icr).toBeCloseTo(15.0, 6);
    expect(aDown.icr).toBeCloseTo(11.25, 6);
    expect(aUp.icr).toBeCloseTo(18.75, 6);
    expect(aBase.roe).toBeCloseTo(0.35, 6);
    expect(aDown.roe).toBeCloseTo(0.25625, 6);
    expect(aUp.roe).toBeCloseTo(0.44375, 6);

    const bDown = computeFinancialLeveragePoint(
      -0.25,
      FIRM_B.equity,
      FIRM_B.interest,
      FIRM_B.baseOperatingIncome,
    );
    const bBase = computeFinancialLeveragePoint(
      0,
      FIRM_B.equity,
      FIRM_B.interest,
      FIRM_B.baseOperatingIncome,
    );
    const bUp = computeFinancialLeveragePoint(
      0.25,
      FIRM_B.equity,
      FIRM_B.interest,
      FIRM_B.baseOperatingIncome,
    );

    expect(bBase.icr).toBeCloseTo(30 / 9, 6);
    expect(bDown.icr).toBeCloseTo(2.5, 6);
    expect(bUp.icr).toBeCloseTo(37.5 / 9, 6);
    expect(bBase.roe).toBeCloseTo(0.525, 6);
    expect(bDown.roe).toBeCloseTo(0.3375, 6);
    expect(bUp.roe).toBeCloseTo(0.7125, 6);
  });

  it('converts target D/E ratios to debt weights and back accurately', () => {
    expect(deToDebtWeight(0.7)).toBeCloseTo(0.4117647, 6);
    expect(deToDebtWeight(1.2)).toBeCloseTo(0.5454545, 6);
    expect(debtWeightToDe(deToDebtWeight(0.7))).toBeCloseTo(0.7, 8);
    expect(debtWeightToDe(deToDebtWeight(1.2))).toBeCloseTo(1.2, 8);
    expect(deToDebtWeight(0)).toBe(0);
    expect(debtWeightToDe(0)).toBe(0);
    expect(debtWeightToDe(1)).toBe(Number.POSITIVE_INFINITY);
  });

  it('produces monotonic shock curves, valid heatmap grid, and NaN/zero-interest guards', () => {
    const out = computeWaccLeverage({
      debtWeight: Number.NaN,
      preTaxDebtCost: Number.POSITIVE_INFINITY,
      equityCost: Number.NaN,
      taxRate: -1,
      sharePrice: Number.NaN,
      operatingLeverage: 2,
      baseSales: Number.NaN,
      baseTotalCosts: Number.NaN,
      salesShock: -5,
      leverageMode: 7,
    });

    expect(Number.isFinite(out.wacc)).toBe(true);
    expect(out.debtWeight).toBe(DEFAULT_WACC_LEVERAGE_PARAMS.debtWeight);
    expect(out.taxRate).toBe(0);
    expect(out.operatingLeverage).toBe(0.9);
    expect(out.salesShock).toBe(-0.5);
    expect(out.leverageMode).toBe(0);
    expect(out.shockSeries.length).toBe(41);

    // Zero-interest guard returns null ICR rather than Infinity/NaN
    const unlevered = computeWaccLeverage({
      ...DEFAULT_WACC_LEVERAGE_PARAMS,
      debtWeight: 0,
    });
    expect(unlevered.customInterest).toBe(0);
    expect(unlevered.customAtShock.icr).toBeNull();
    expect(unlevered.distressShock).toBeNull();

    // Monotonicity: ROE strictly increases with sales shock for positive contribution margin
    for (let i = 1; i < out.shockSeries.length; i++) {
      expect(out.shockSeries[i]!.firmFcHighRoe).toBeGreaterThan(
        out.shockSeries[i - 1]!.firmFcHighRoe,
      );
      expect(out.shockSeries[i]!.firmBRoe).toBeGreaterThan(
        out.shockSeries[i - 1]!.firmBRoe,
      );
    }

    // Heatmap grid integrity
    const grid = out.roeHeatmapGrid;
    expect(grid.values.length).toBe(grid.yValues.length);
    expect(grid.values[0]?.length).toBe(grid.xValues.length);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
    for (const row of grid.values) {
      for (const cell of row) {
        expect(cell).not.toBeNull();
        expect(Number.isFinite(cell!)).toBe(true);
      }
    }
  });
});
