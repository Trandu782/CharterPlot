import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { getDefaultParams, type VisualizerDefinition } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  computeBoulderDiscreteSchedule,
  computeMmCostOfEquityFromDE,
  computeMmStaticTradeoff,
  computeMmValueSurfaceGrid,
  computeSolventDebtCeiling,
  DEFAULT_MM_TRADEOFF_PARAMS,
  MM_MIN_RATE_SPREAD,
  type MmTradeoffParams,
} from './mm-static-tradeoff';
import { mmStaticTradeoffDefinition } from '@/visualizers/cf-mm-static-tradeoff-structure/definition';

describe('mm-static-tradeoff (2027 CFA Level I Vol 3 LM 6: Capital Structure)', () => {
  it('reproduces Example 2 (Gerhardt Corporation MM without taxes)', () => {
    const out = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 1,
      preTaxCashFlow: 5000,
      unleveredCost: 0.1,
      debtCost: 0.05,
      taxRate: 0,
      debtIssued: 15000,
      distressScale: 0,
    });

    expect(out.vuNoTax).toBeCloseTo(50000, 6);
    expect(out.vuWithTax).toBeCloseTo(50000, 6);
    expect(out.vlActual).toBeCloseTo(50000, 6);
    expect(out.equityValue).toBeCloseTo(35000, 6);
    expect(out.re).toBeCloseTo(0.1214285714, 6);
    expect(out.wacc).toBeCloseTo(0.1, 6);
    expect(out.perpetualValueFromWacc).toBeCloseTo(out.vlActual, 6);

    // Cash flow valuation check: CF_d / r_d + CF_e / r_e = 50,000
    expect(out.debtCashFlow).toBeCloseTo(750, 6);
    expect(out.equityCashFlow).toBeCloseTo(4250, 6);
    expect(out.debtCashFlow / out.debtCost + out.equityCashFlow / out.re).toBeCloseTo(50000, 6);
  });

  it('reproduces Example 3 (Gerhardt Corporation MM with 25% corporate taxes and r_e invariance)', () => {
    const noTax = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 1,
      preTaxCashFlow: 5000,
      unleveredCost: 0.1,
      debtCost: 0.05,
      taxRate: 0,
      debtIssued: 15000,
      distressScale: 0,
    });

    const withTax = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 2,
      preTaxCashFlow: 5000,
      unleveredCost: 0.1,
      debtCost: 0.05,
      taxRate: 0.25,
      debtIssued: 15000,
      distressScale: 0,
    });

    expect(withTax.vuWithTax).toBeCloseTo(37500, 6);
    expect(withTax.taxShield).toBeCloseTo(3750, 6);
    expect(withTax.vlActual).toBeCloseTo(41250, 6);
    expect(withTax.equityValue).toBeCloseTo(26250, 6);
    expect(withTax.re).toBeCloseTo(0.1214285714, 6);
    // Exact mathematical invariance matching Example 2
    expect(withTax.re).toBeCloseTo(noTax.re, 10);
    expect(withTax.wacc).toBeCloseTo(0.0909090909, 6);
    expect(withTax.perpetualValueFromWacc).toBeCloseTo(withTax.vlActual, 6);
  });

  it('reproduces Question Set 4 (Company Y levered cost of equity without vs with taxes)', () => {
    const reNoTax = computeMmCostOfEquityFromDE(0.1, 0.055, 0.75, 0);
    const reWithTax = computeMmCostOfEquityFromDE(0.1, 0.055, 0.75, 0.25);

    expect(reNoTax).toBeCloseTo(0.13375, 7);
    expect(reWithTax).toBeCloseTo(0.1253125, 7);

    // Cross-check through full model with D chosen to yield D/E = 0.75
    const vuNoTax = 5000 / 0.1;
    const dNoTax = (0.75 / 1.75) * vuNoTax;
    const fullNoTax = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 1,
      preTaxCashFlow: 5000,
      unleveredCost: 0.1,
      debtCost: 0.055,
      taxRate: 0,
      debtIssued: dNoTax,
      distressScale: 0,
    });
    expect(fullNoTax.deRatio).toBeCloseTo(0.75, 6);
    expect(fullNoTax.re).toBeCloseTo(0.13375, 7);

    const vuTax = (5000 * 0.75) / 0.1;
    const dTax = (0.75 * vuTax) / (1 + 0.75 * 0.75);
    const fullWithTax = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 2,
      preTaxCashFlow: 5000,
      unleveredCost: 0.1,
      debtCost: 0.055,
      taxRate: 0.25,
      debtIssued: dTax,
      distressScale: 0,
    });
    expect(fullWithTax.deRatio).toBeCloseTo(0.75, 6);
    expect(fullWithTax.re).toBeCloseTo(0.1253125, 7);
  });

  it('reproduces Practice Problems 1-4 (Boulder, Inc. discrete Static Trade-Off schedule)', () => {
    const schedule = computeBoulderDiscreteSchedule(20);

    expect(schedule.unleveredWacc).toBeCloseTo(0.0933333333, 6);
    expect(schedule.rows.map((r) => Number(r.vlActual.toFixed(1)))).toEqual([
      46.4, 47.8, 49.0, 49.5, 46.5, 42.0,
    ]);
    expect(schedule.optimalDebt).toBe(20);
    expect(schedule.optimalFirmValue).toBeCloseTo(49.5, 6);

    // At D = 15: MM-with-tax shield = +$4.5M (V_L = 49.5), with distress V_L = $49.0M
    const row15 = schedule.rows.find((r) => r.debt === 15);
    expect(row15).toBeDefined();
    expect(row15!.taxShield).toBeCloseTo(4.5, 6);
    expect(row15!.vlMmTax).toBeCloseTo(49.5, 6);
    expect(row15!.vlActual).toBeCloseTo(49.0, 6);

    // Mode 3 integrates Boulder schedule into primary outputs (both $M and $k-scaled slider input)
    const boulderOut = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 3,
      debtIssued: 20000,
    });
    expect(boulderOut.vlActual).toBeCloseTo(49.5, 6);
    expect(boulderOut.optimalDebt).toBe(20);
    expect(boulderOut.optimalFirmValue).toBeCloseTo(49.5, 6);
    expect(boulderOut.unleveredCost).toBeCloseTo(0.0933333333, 6);
  });

  it('reproduces Practice Problem 5 (Plover, Inc. MM with 20% corporate taxes)', () => {
    const out = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 2,
      preTaxCashFlow: 10,
      unleveredCost: 0.08,
      debtCost: 0.045,
      taxRate: 0.2,
      debtIssued: 35,
      distressScale: 0,
    });

    expect(out.vuWithTax).toBeCloseTo(100, 6);
    expect(out.vlActual).toBeCloseTo(107, 6);
    expect(out.equityValue).toBeCloseTo(72, 6);
    expect(out.re).toBeCloseTo(0.0936111111, 6);
    expect(out.wacc).toBeCloseTo(0.0747663551, 6);
    expect(out.perpetualValueFromWacc).toBeCloseTo(out.vlActual, 6);
  });

  it('collapses MM With Taxes and Static Trade-Off identically to MM No Taxes when t = 0 and k = 0', () => {
    const noTax = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 1,
      taxRate: 0,
      distressScale: 0,
    });
    const taxZero = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 2,
      taxRate: 0,
      distressScale: 0,
    });
    const tradeoffZero = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 0,
      taxRate: 0,
      distressScale: 0,
    });

    for (const candidate of [taxZero, tradeoffZero]) {
      expect(candidate.vlActual).toBeCloseTo(noTax.vlActual, 8);
      expect(candidate.equityValue).toBeCloseTo(noTax.equityValue, 8);
      expect(candidate.re).toBeCloseTo(noTax.re, 8);
      expect(candidate.wacc).toBeCloseTo(noTax.wacc, 8);
      expect(candidate.wacc).toBeCloseTo(noTax.unleveredCost, 8);
    }
  });

  it('satisfies perpetual firm value identity V_L === CF*(1 - t) / WACC across MM regimes', () => {
    const testCases: Array<Partial<MmTradeoffParams>> = [
      { viewRegime: 1, preTaxCashFlow: 5000, unleveredCost: 0.1, debtCost: 0.05, taxRate: 0.25, debtIssued: 20000 },
      { viewRegime: 2, preTaxCashFlow: 8000, unleveredCost: 0.12, debtCost: 0.06, taxRate: 0.3, debtIssued: 25000 },
      { viewRegime: 2, preTaxCashFlow: 12000, unleveredCost: 0.09, debtCost: 0.04, taxRate: 0.15, debtIssued: 40000 },
      { viewRegime: 0, preTaxCashFlow: 5000, unleveredCost: 0.1, debtCost: 0.05, taxRate: 0.25, debtIssued: 15000, distressScale: 0 },
    ];

    for (const tc of testCases) {
      const merged = { ...DEFAULT_MM_TRADEOFF_PARAMS, ...tc } as MmTradeoffParams;
      const out = computeMmStaticTradeoff(merged);
      const implied = (out.preTaxCashFlow * (1 - out.effectiveTax)) / out.wacc;
      expect(out.vlActual).toBeCloseTo(implied, 6);
    }
  });

  it('finds the exact global interior maximum D* in Static Trade-Off mode (V_L(D*) >= V_L(D* +- eps))', () => {
    const base = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 0,
      taxRate: 0.25,
      distressScale: 0.12,
      distressConvexity: 3.0,
    });

    expect(base.hasInteriorOptimum).toBe(true);
    // Exact closed form: 37500 * sqrt(0.25 / (0.12 * 3)) = 37500 * (5/6) = 31250
    expect(base.optimalDebt).toBeCloseTo(31250, 6);

    const eps = 25;
    const atOpt = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 0,
      debtIssued: base.optimalDebt,
    });
    const belowOpt = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 0,
      debtIssued: base.optimalDebt - eps,
    });
    const aboveOpt = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 0,
      debtIssued: base.optimalDebt + eps,
    });

    expect(atOpt.vlActual).toBeCloseTo(base.optimalFirmValue, 6);
    expect(atOpt.vlActual).toBeGreaterThan(belowOpt.vlActual);
    expect(atOpt.vlActual).toBeGreaterThan(aboveOpt.vlActual);
  });

  it('guards against insolvency, rate inversion, and non-finite inputs without NaN/Infinity', () => {
    // Extreme debt above solvency boundary
    const extremeDebt = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      viewRegime: 0,
      debtIssued: 9999999,
      distressScale: 0.35,
      distressConvexity: 2.0,
    });
    expect(extremeDebt.debtClamped).toBe(true);
    expect(extremeDebt.equityValue).toBeGreaterThan(0);
    expect(Number.isFinite(extremeDebt.re)).toBe(true);
    expect(Number.isFinite(extremeDebt.wacc)).toBe(true);
    expect(Number.isFinite(extremeDebt.deRatio)).toBe(true);

    // Inverted rates (debtCost >= unleveredCost)
    const invertedRates = computeMmStaticTradeoff({
      ...DEFAULT_MM_TRADEOFF_PARAMS,
      unleveredCost: 0.08,
      debtCost: 0.12,
    });
    expect(invertedRates.ratesClamped).toBe(true);
    expect(invertedRates.unleveredCost - invertedRates.debtCost).toBeGreaterThanOrEqual(
      MM_MIN_RATE_SPREAD - 1e-9,
    );

    // NaN / Infinity inputs sanitized safely
    const garbage = computeMmStaticTradeoff({
      viewRegime: Number.NaN,
      preTaxCashFlow: Number.NaN,
      unleveredCost: Number.POSITIVE_INFINITY,
      debtCost: Number.NEGATIVE_INFINITY,
      taxRate: Number.NaN,
      debtIssued: Number.POSITIVE_INFINITY,
      distressScale: Number.NaN,
      distressConvexity: Number.NaN,
    });
    expect(Number.isFinite(garbage.vlActual)).toBe(true);
    expect(Number.isFinite(garbage.re)).toBe(true);
    expect(Number.isFinite(garbage.wacc)).toBe(true);
    expect(garbage.equityValue).toBeGreaterThan(0);

    // Solvency ceiling helper returns safe bound
    const ceiling = computeSolventDebtCeiling(DEFAULT_MM_TRADEOFF_PARAMS);
    expect(ceiling).toBeGreaterThan(0);
    expect(ceiling).toBeLessThan(DEFAULT_MM_TRADEOFF_PARAMS.preTaxCashFlow / DEFAULT_MM_TRADEOFF_PARAMS.unleveredCost);
  });

  it('builds a valid 2D/3D sensitivity surface grid V_L(D, t) with null insolvent cells', () => {
    const grid = computeMmValueSurfaceGrid(DEFAULT_MM_TRADEOFF_PARAMS, 24);

    expect(grid.xValues).toHaveLength(24);
    expect(grid.yValues).toHaveLength(24);
    expect(grid.values).toHaveLength(24);
    expect(grid.values[0]).toHaveLength(24);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
    expect(grid.insolventCellCount).toBeGreaterThan(0);

    // D = 0 column must always be solvent and equal V_U(t)
    for (let yIdx = 0; yIdx < grid.yValues.length; yIdx++) {
      const t = grid.yValues[yIdx]!;
      const expectedVu = (DEFAULT_MM_TRADEOFF_PARAMS.preTaxCashFlow * (1 - t)) / DEFAULT_MM_TRADEOFF_PARAMS.unleveredCost;
      expect(grid.values[yIdx]![0]).toBeCloseTo(expectedVu, 6);
    }

    // High debt + high tax row must include null insolvent cells where E <= 0
    const highTaxRow = grid.values[grid.values.length - 1]!;
    expect(highTaxRow[highTaxRow.length - 1]).toBeNull();
  });

  it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
    const defaults = getDefaultParams(
      mmStaticTradeoffDefinition as VisualizerDefinition<MmTradeoffParams, unknown>,
    );
    const scenarios = [
      defaults,
      ...mmStaticTradeoffDefinition.presets.map((preset) =>
        canonicalizeParams(
          { ...defaults, ...preset.params } as MmTradeoffParams,
          mmStaticTradeoffDefinition.parameters,
        ),
      ),
    ];

    for (const scenario of scenarios) {
      const computed = mmStaticTradeoffDefinition.compute(scenario);
      for (const formula of mmStaticTradeoffDefinition.formulas) {
        const symHtml = katex.renderToString(formula.symbolicLatex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
        });
        expect(symHtml.length).toBeGreaterThan(0);

        const subLatex = formula.substitutedLatex(scenario, computed);
        expect(subLatex).not.toMatch(/NaN|Infinity|undefined/);
        const subHtml = katex.renderToString(subLatex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
        });
        expect(subHtml.length).toBeGreaterThan(0);
      }
    }
  });
});
