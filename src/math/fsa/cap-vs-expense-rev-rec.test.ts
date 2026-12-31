import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  computeCapitalizedInterestAdjustment,
  computeCapVsExpense,
  computeCapVsExpenseGrid,
  computeOngoingCapExSchedule,
  computePercentageOfCompletion,
  computePrincipalVsAgent,
  computeSoftwareDevAdjustment,
  DEFAULT_CAP_VS_EXPENSE_PARAMS,
  JHH_SOFTWARE_DEFAULT,
  MELCO_CAP_INTEREST_DEFAULT,
  type CapVsExpenseParams,
} from './cap-vs-expense-rev-rec';
import { capVsExpenseRevRecDefinition } from '@/visualizers/fsa-cap-vs-expense-rev-rec/definition';

describe('cap-vs-expense-rev-rec (2027 CFA L1 V4 LM 2 & LM 3)', () => {
  describe('Curriculum worked examples (LM 2 Examples 1, 3, 4, 5, 6)', () => {
    it('LM 2 Example 3: CAP Inc. vs. NOW Inc. single-purchase schedule', () => {
      const out = computeCapVsExpense({
        ...DEFAULT_CAP_VS_EXPENSE_PARAMS,
        mode: 0,
        initialEquity: 1000,
        annualRevenue: 1500,
        annualOpEx: 500,
        capexCost: 900,
        usefulLife: 3,
        taxRate: 0.3,
      });

      expect(out.singleYears).toHaveLength(3);
      const [y1, y2, y3] = out.singleYears;

      // CAP Inc.
      expect(y1!.capNetIncome).toBeCloseTo(490, 6);
      expect(y2!.capNetIncome).toBeCloseTo(490, 6);
      expect(y3!.capNetIncome).toBeCloseTo(490, 6);
      expect(out.cumulativeCapNi).toBeCloseTo(1470, 6);

      expect(y1!.capCfo).toBeCloseTo(790, 6);
      expect(y2!.capCfo).toBeCloseTo(790, 6);
      expect(y3!.capCfo).toBeCloseTo(790, 6);
      expect(y1!.capCfi).toBeCloseTo(-900, 6);
      expect(y2!.capCfi).toBeCloseTo(0, 6);
      expect(y3!.capCfi).toBeCloseTo(0, 6);

      expect(y1!.capRoe).toBeCloseTo(490 / 1245, 6);
      expect(y2!.capRoe).toBeCloseTo(490 / 1735, 6);
      expect(y3!.capRoe).toBeCloseTo(490 / 2225, 6);
      expect(y1!.capNpm).toBeCloseTo(490 / 1500, 6);

      // NOW Inc.
      expect(y1!.expNetIncome).toBeCloseTo(70, 6);
      expect(y2!.expNetIncome).toBeCloseTo(700, 6);
      expect(y3!.expNetIncome).toBeCloseTo(700, 6);
      expect(out.cumulativeExpNi).toBeCloseTo(1470, 6);

      expect(y1!.expCfo).toBeCloseTo(70, 6);
      expect(y2!.expCfo).toBeCloseTo(700, 6);
      expect(y3!.expCfo).toBeCloseTo(700, 6);
      expect(y1!.expCfi).toBe(0);

      expect(y1!.expRoe).toBeCloseTo(70 / 1035, 6);
      expect(y2!.expRoe).toBeCloseTo(700 / 1420, 6);
      expect(y3!.expRoe).toBeCloseTo(700 / 2120, 6);
      expect(y1!.expNpm).toBeCloseTo(70 / 1500, 6);
      expect(y2!.expNpm).toBeCloseTo(700 / 1500, 6);

      // Exact cumulative reconciliation (NI and Ending Cash match; CFO diff = CapEx)
      expect(out.cumulativeCapNi).toBeCloseTo(out.cumulativeExpNi, 6);
      expect(y3!.capEndCash).toBeCloseTo(2470, 6);
      expect(y3!.expEndCash).toBeCloseTo(2470, 6);
      expect(out.cumulativeCapCfo - out.cumulativeExpCfo).toBeCloseTo(900, 6);
      // Year-1 CFO delta identity: C(1 - t) + D * t
      expect(y1!.cfoDelta).toBeCloseTo(900 * 0.7 + 300 * 0.3, 6);
    });

    it('LM 2 Example 4: Ongoing £300/yr computer purchases converge at Year L = 3', () => {
      const rows = computeOngoingCapExSchedule(300, 3, 0, 0.3, 4);
      expect(rows[0]!.preTaxDiff).toBeCloseTo(200, 6);
      expect(rows[1]!.preTaxDiff).toBeCloseTo(100, 6);
      expect(rows[2]!.preTaxDiff).toBeCloseTo(0, 6);
      expect(rows[3]!.preTaxDiff).toBeCloseTo(0, 6);
    });

    it('LM 2 Example 5: Melco Resorts capitalized interest coverage and CFO growth', () => {
      const res = computeCapitalizedInterestAdjustment(MELCO_CAP_INTEREST_DEFAULT);
      expect(res.unadjustedCoverage).toBeCloseTo(2.3733, 3);
      expect(res.adjustedCoverage).toBeCloseTo(2.1382, 3);
      expect(res.unadjustedCfoGrowth).toBeCloseTo(0.003775, 4);
      expect(res.adjustedCfoGrowth).toBeCloseTo(-0.003612, 4);
    });

    it('LM 2 Example 6: JHH Software 2018 capitalization adjustment multiples', () => {
      const res = computeSoftwareDevAdjustment(JHH_SOFTWARE_DEFAULT);
      expect(res.effectiveTaxRate).toBeCloseTo(3825 / 13317, 6);
      expect(res.reportedOi).toBeCloseTo(13317, 4);
      expect(res.adjustedOi).toBeCloseTo(9317, 4);
      expect(res.reportedNi).toBeCloseTo(9492, 4);
      expect(res.adjustedNi).toBeCloseTo(6640.93, 1);
      expect(res.reportedEps).toBeCloseTo(1.4, 2);
      expect(res.adjustedEps).toBeCloseTo(0.98, 2);
      expect(res.reportedCfo).toBeCloseTo(15007, 4);
      expect(res.adjustedCfo).toBeCloseTo(9007, 4);
      expect(res.reportedEbitda).toBeCloseTo(17517, 4);
      expect(res.adjustedEbitda).toBeCloseTo(11517, 4);
      expect(res.reportedPe).toBeCloseTo(30.0, 1);
      expect(res.adjustedPe).toBeCloseTo(42.9, 1);
      expect(res.reportedPcfo).toBeCloseTo(19.0, 1);
      expect(res.adjustedPcfo).toBeCloseTo(31.6, 1);
      expect(res.reportedEvEbitda).toBeCloseTo(16.3, 1);
      expect(res.adjustedEvEbitda).toBeCloseTo(24.7, 1);
    });

    it('LM 2 Example 1: AVI % of completion and MegaDigital principal vs. agent', () => {
      const poc = computePercentageOfCompletion(10, 7, [4.2, 3.3], 7.5);
      expect(poc[0]!.percentComplete).toBeCloseTo(0.6, 6);
      expect(poc[0]!.pocPeriodRevenue).toBeCloseTo(6.0, 6);
      expect(poc[0]!.pocPeriodProfit).toBeCloseTo(1.8, 6);
      expect(poc[0]!.ccPeriodRevenue).toBe(0);

      expect(poc[1]!.percentComplete).toBeCloseTo(1.0, 6);
      expect(poc[1]!.pocPeriodRevenue).toBeCloseTo(4.0, 6);
      expect(poc[1]!.pocPeriodProfit).toBeCloseTo(0.7, 6);
      expect(poc[1]!.pocCumProfit).toBeCloseTo(2.5, 6);
      expect(poc[1]!.ccCumProfit).toBeCloseTo(2.5, 6);

      const pva = computePrincipalVsAgent(100, 70, 10);
      expect(pva.principalGrossMargin).toBeCloseTo(0.3, 6);
      expect(pva.principalNetMargin).toBeCloseTo(0.2, 6);
      expect(pva.agentGrossMargin).toBeCloseTo(1.0, 6);
      expect(pva.agentNetMargin).toBeCloseTo(20 / 30, 6);
    });
  });

  describe('Edge cases, invariants & sanitization', () => {
    it('handles tax = 0% identically without distorting pre-tax cash flows', () => {
      const out = computeCapVsExpense({
        ...DEFAULT_CAP_VS_EXPENSE_PARAMS,
        taxRate: 0,
      });
      const y1 = out.singleYears[0]!;
      expect(y1.capTax).toBe(0);
      expect(y1.expTax).toBe(0);
      expect(y1.niDelta).toBeCloseTo(900 - 300, 6);
      expect(y1.cfoDelta).toBeCloseTo(900, 6);
      expect(out.cumulativeCapNi).toBeCloseTo(out.cumulativeExpNi, 6);
    });

    it('keeps ongoing pre-tax profit inflation strictly positive forever when g_C > 0', () => {
      const out = computeCapVsExpense({
        ...DEFAULT_CAP_VS_EXPENSE_PARAMS,
        mode: 1,
        capexCost: 300,
        usefulLife: 3,
        capexGrowth: 0.1,
      });
      expect(out.ongoingConvergenceYear).toBeNull();
      for (const row of out.ongoingYears) {
        expect(row.preTaxDiff).toBeGreaterThan(0);
      }
    });

    it('sanitizes NaN / Infinity inputs gracefully without producing non-finite outputs', () => {
      const out = computeCapVsExpense({
        mode: Number.NaN,
        initialEquity: Number.POSITIVE_INFINITY,
        annualRevenue: Number.NaN,
        annualOpEx: Number.NEGATIVE_INFINITY,
        capexCost: Number.NaN,
        usefulLife: Number.NaN,
        taxRate: Number.POSITIVE_INFINITY,
        capexGrowth: Number.NaN,
        capDevCost: Number.NaN,
        contractPrice: Number.NaN,
        estimatedCost: Number.NaN,
      });
      expect(Number.isFinite(out.year1RoeDelta)).toBe(true);
      expect(Number.isFinite(out.year1CfoDelta)).toBe(true);
      expect(Number.isFinite(out.cumulativeCapNi)).toBe(true);
      expect(Number.isFinite(out.softwareDev.adjustedPe)).toBe(true);
    });

    it('produces a valid finite SensitivityGrid2D over (taxRate, usefulLife)', () => {
      const grid = computeCapVsExpenseGrid(DEFAULT_CAP_VS_EXPENSE_PARAMS, 15, 9);
      expect(grid.xValues).toHaveLength(15);
      expect(grid.yValues).toHaveLength(9);
      expect(grid.values).toHaveLength(9);
      expect(grid.values[0]).toHaveLength(15);
      expect(Number.isFinite(grid.minVal)).toBe(true);
      expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
      expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

      for (const row of grid.values) {
        for (const cell of row) {
          expect(cell).not.toBeNull();
          expect(Number.isFinite(cell!)).toBe(true);
        }
      }

      // Higher useful life stretches Cap vs Expense Year-1 NI gap, so delta increases with L at fixed tax rate
      const midTaxIdx = 7;
      expect(grid.values[8]![midTaxIdx]!).toBeGreaterThan(grid.values[0]![midTaxIdx]!);
    });
  });

  describe('Definition & KaTeX formula validity', () => {
    it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
      const defaults: CapVsExpenseParams = { ...DEFAULT_CAP_VS_EXPENSE_PARAMS };
      const scenarios: CapVsExpenseParams[] = [
        defaults,
        ...capVsExpenseRevRecDefinition.presets.map((preset) => {
          const merged = { ...defaults, ...preset.params } as CapVsExpenseParams;
          return canonicalizeParams(
            merged,
            capVsExpenseRevRecDefinition.parameters,
          );
        }),
      ];

      for (const params of scenarios) {
        const computed = capVsExpenseRevRecDefinition.compute(params);
        for (const formula of capVsExpenseRevRecDefinition.formulas) {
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
});
