import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  DEFAULT_ROIC_PARAMS,
  computeIsoRoicCurve,
  computeRoicMarginTurnover,
  computeValueSpreadGrid,
  type RoicMarginTurnoverParams,
} from './roic-margin-turnover';
import { roicMarginTurnoverDefinition } from '@/visualizers/cf-roic-margin-turnover-tree/definition';

describe('ROIC margin x turnover engine (2027 CFA L1 V3 LM 5)', () => {
  it('matches Example 8 with direct NOPAT (t = 0) and 20% tax equivalent', () => {
    // 2027 CFA Level I V3, LM 5, Example 8: Return on Invested Capital (PDF pp. 161-162)
    const direct = computeRoicMarginTurnover({
      operatingProfit: 24395,
      taxRate: 0,
      sales: 150000,
      beginningIC: 276387,
      endingIC: 282280,
      hurdleRate: 0.1,
    });

    const preTaxEquivalent = computeRoicMarginTurnover({
      operatingProfit: 30493.75,
      taxRate: 0.2,
      sales: 150000,
      beginningIC: 276387,
      endingIC: 282280,
      hurdleRate: 0.1,
    });

    for (const out of [direct, preTaxEquivalent]) {
      expect(out.nopat).toBeCloseTo(24395, 6);
      expect(out.averageIC).toBeCloseTo(279333.5, 6);
      expect(out.roic).toBeCloseTo(0.08733288, 6);
      expect(out.valueSpread).toBeCloseTo(0.08733288 - 0.1, 6);
      expect(out.valueSpreadBps).toBeCloseTo(-126.6712, 2);
      expect(out.economicProfit).toBeCloseTo(24395 - 0.1 * 279333.5, 4);
      expect(out.createsValue).toBe(false);
    }
  });

  it('matches Question Set 5 ROIC with 17% tax rate (PDF p. 165)', () => {
    // 2027 CFA Level I V3, LM 5, QS 5: OP = 3,890, t = 17%, AvgIC = 25,870
    const out = computeRoicMarginTurnover({
      operatingProfit: 3890,
      taxRate: 0.17,
      sales: 28000,
      beginningIC: 9880 + 15090,
      endingIC: 10550 + 16220,
      hurdleRate: 0.1,
    });

    expect(out.averageIC).toBeCloseTo(25870, 6);
    expect(out.nopat).toBeCloseTo(3228.7, 6);
    expect(out.roic).toBeCloseTo(0.12480479, 6);
    expect(out.createsValue).toBe(true);
  });

  it('matches Practice Problem 4 ABC Company ROIC with 22% tax rate (PDF pp. 177-180)', () => {
    // 2027 CFA Level I V3, LM 5, Practice Problem 4: OP = 8,830, t = 22%, AvgIC = 72,510
    const out = computeRoicMarginTurnover({
      operatingProfit: 8830,
      taxRate: 0.22,
      sales: 65000,
      beginningIC: 25040 + 39800 + 6500,
      endingIC: 25910 + 40990 + 6780,
      hurdleRate: 0.1,
    });

    expect(out.averageIC).toBeCloseTo(72510, 6);
    expect(out.nopat).toBeCloseTo(6887.4, 6);
    expect(out.roic).toBeCloseTo(0.09498552, 6);
    expect(out.createsValue).toBe(false);
  });

  it('preserves the exact Margin x Turnover identity and Economic Profit identity', () => {
    const cases: RoicMarginTurnoverParams[] = [
      DEFAULT_ROIC_PARAMS,
      {
        operatingProfit: 12000,
        taxRate: 0.21,
        sales: 320000,
        beginningIC: 74000,
        endingIC: 78000,
        hurdleRate: 0.1,
      },
      {
        operatingProfit: 35000,
        taxRate: 0.18,
        sales: 120000,
        beginningIC: 145000,
        endingIC: 155000,
        hurdleRate: 0.12,
      },
      {
        operatingProfit: 0,
        taxRate: 0.25,
        sales: 50000,
        beginningIC: 100000,
        endingIC: 100000,
        hurdleRate: 0.08,
      },
    ];

    for (const c of cases) {
      const out = computeRoicMarginTurnover(c);
      expect(out.roic).toBeCloseTo(out.afterTaxMargin * out.capitalTurnover, 12);
      expect(out.economicProfit).toBeCloseTo(out.nopat - out.hurdleRate * out.averageIC, 8);
      if (out.capitalTurnover > 0) {
        expect(out.breakevenMargin * out.capitalTurnover).toBeCloseTo(out.hurdleRate, 12);
      }
      if (out.breakevenTurnover !== null) {
        expect(out.afterTaxMargin * out.breakevenTurnover).toBeCloseTo(out.hurdleRate, 12);
      }
    }
  });

  it('generates strictly decreasing iso-ROIC hyperbolas satisfying turnover * margin = target', () => {
    const target = 0.12;
    const curve = computeIsoRoicCurve(target, 5.0, 0.32, 48);
    expect(curve.length).toBe(48);

    for (let i = 0; i < curve.length; i++) {
      const pt = curve[i]!;
      expect(pt.turnover * pt.margin).toBeCloseTo(target, 10);
      if (i > 0) {
        expect(pt.turnover).toBeGreaterThan(curve[i - 1]!.turnover);
        expect(pt.margin).toBeLessThan(curve[i - 1]!.margin);
      }
    }

    // Returns empty when hyperbola lies strictly above visible yMax
    expect(computeIsoRoicCurve(2.0, 5.0, 0.32, 20)).toHaveLength(0);
  });

  it('builds a SensitivityGrid2D-compatible valueSpreadGrid matching Margin * Turnover - hurdleRate', () => {
    const hurdle = 0.1;
    const grid = computeValueSpreadGrid(hurdle, 5.0, 0.32, 20);
    expect(grid.xValues).toHaveLength(20);
    expect(grid.yValues).toHaveLength(20);
    expect(grid.values).toHaveLength(20);
    expect(grid.values[0]).toHaveLength(20);
    expect(grid.minVal).toBeLessThan(grid.clampedMaxVal);

    for (let yIdx = 0; yIdx < grid.yValues.length; yIdx++) {
      for (let xIdx = 0; xIdx < grid.xValues.length; xIdx++) {
        const expected = grid.yValues[yIdx]! * grid.xValues[xIdx]! - hurdle;
        expect(grid.values[yIdx]![xIdx]).toBeCloseTo(expected, 12);
      }
    }
  });

  it('guards against NaN, Infinity, zero sales, zero IC, and out-of-range tax rates', () => {
    const out = computeRoicMarginTurnover({
      operatingProfit: Number.NaN,
      taxRate: 1.5,
      sales: 0,
      beginningIC: -500,
      endingIC: 0,
      hurdleRate: Number.POSITIVE_INFINITY,
    });

    expect(Number.isFinite(out.nopat)).toBe(true);
    expect(Number.isFinite(out.averageIC)).toBe(true);
    expect(Number.isFinite(out.afterTaxMargin)).toBe(true);
    expect(Number.isFinite(out.capitalTurnover)).toBe(true);
    expect(Number.isFinite(out.roic)).toBe(true);
    expect(Number.isFinite(out.valueSpread)).toBe(true);
    expect(Number.isFinite(out.economicProfit)).toBe(true);
    expect(out.averageIC).toBeGreaterThanOrEqual(1);
    expect(out.taxRate).toBeLessThanOrEqual(0.99);
    expect(out.sales).toBeGreaterThanOrEqual(1);
  });

  it('has valid KaTeX and matching varKey linkage across defaults and all presets', () => {
    const def = roicMarginTurnoverDefinition;
    const paramVarKeys = new Set(def.parameters.map((p) => p.varKey));

    for (const linked of def.formulas[0]!.linkedVars) {
      expect(paramVarKeys.has(linked.varKey)).toBe(true);
      expect(def.formulas[0]!.symbolicLatex).toContain(`\\htmlData{var=${linked.varKey}}`);
    }

    const defaults: RoicMarginTurnoverParams = { ...DEFAULT_ROIC_PARAMS };
    const scenarios: RoicMarginTurnoverParams[] = [
      defaults,
      ...def.presets.map((preset) => {
        const merged: Record<string, number> = { ...defaults };
        for (const [k, v] of Object.entries(preset.params)) {
          if (typeof v === 'number') merged[k] = v;
        }
        return canonicalizeParams(merged as RoicMarginTurnoverParams, def.parameters);
      }),
    ];

    for (const params of scenarios) {
      const computed = def.compute(params);
      for (const formula of def.formulas) {
        const symHtml = katex.renderToString(formula.symbolicLatex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
        });
        expect(symHtml.length).toBeGreaterThan(0);

        const subLatex = formula.substitutedLatex(params, computed);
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
