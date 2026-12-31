import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  computeNormalizedRevenueOls,
  computeProformaFcffGrid,
  computeProformaModel,
  computeRemyScenario,
  DEFAULT_PROFORMA_MODEL_PARAMS,
  MIN_DOH_FLOOR,
  type ProformaModelParams,
} from './proforma-model-fcff';
import { proformaModelFcffDefinition } from '@/visualizers/fsa-proforma-model-fcff/definition';

describe('proforma-model-fcff (2027 CFA L1 V4 LM 12)', () => {
  describe('Curriculum worked examples — Rémy Cointreau 3-Statement Model (Exhibits 3–15)', () => {
    it('reproduces Rémy Cointreau Base Case FY21 -> FY22E/FY23E/FY24E IS, BS, Cash & FCFF', () => {
      const out = computeProformaModel(DEFAULT_PROFORMA_MODEL_PARAMS);
      const [fy21, fy22, fy23, fy24] = out.activeScenario.years;

      expect(fy21).toBeDefined();
      expect(fy22).toBeDefined();
      expect(fy23).toBeDefined();
      expect(fy24).toBeDefined();

      // Sales: 1,010 -> 1,095 / 1,181 / 1,275
      expect(fy21!.sales).toBeCloseTo(1010, 0);
      expect(fy22!.sales).toBeCloseTo(1095, 0);
      expect(fy23!.sales).toBeCloseTo(1181, 0);
      expect(fy24!.sales).toBeCloseTo(1275, 0);

      // EBIT: 236 -> 272 / 310 / 352 and margins 24.8% / 26.2% / 27.6%
      expect(fy21!.ebit).toBeCloseTo(236, 0);
      expect(fy22!.ebit).toBeCloseTo(272, 0);
      expect(fy23!.ebit).toBeCloseTo(310, 0);
      expect(fy24!.ebit).toBeCloseTo(352, 0);
      expect(fy22!.ebitMargin).toBeCloseTo(0.248, 2);
      expect(fy23!.ebitMargin).toBeCloseTo(0.262, 2);
      expect(fy24!.ebitMargin).toBeCloseTo(0.276, 2);

      // Net Income: 144 -> 179 / 205 / 234
      expect(fy21!.netIncome).toBeCloseTo(144, 0);
      expect(fy22!.netIncome).toBeCloseTo(179, 0);
      expect(fy23!.netIncome).toBeCloseTo(205, 0);
      expect(fy24!.netIncome).toBeCloseTo(234, 0);

      // Net Working Capital: 1,065 -> 1,000 / 922 / 835
      expect(fy21!.nwc).toBeCloseTo(1065, 0);
      expect(fy22!.nwc).toBeCloseTo(1000, 0);
      expect(Math.abs(fy23!.nwc - 922)).toBeLessThan(1.5);
      expect(Math.abs(fy24!.nwc - 835)).toBeLessThan(1.5);

      // Ending Cash: 201 -> 418 / 671 / 958
      expect(fy21!.cash).toBeCloseTo(201, 0);
      expect(fy22!.cash).toBeCloseTo(418, 0);
      expect(fy23!.cash).toBeCloseTo(671, 0);
      expect(fy24!.cash).toBeCloseTo(958, 0);

      // FCFF: 127 -> 230 / 267 / 300
      expect(fy21!.fcff).toBeCloseTo(127, 0);
      expect(fy22!.fcff).toBeCloseTo(230, 0);
      expect(fy23!.fcff).toBeCloseTo(267, 0);
      expect(fy24!.fcff).toBeCloseTo(300, 0);

      // Exact balance sheet identity in every year
      expect(out.isBalanced).toBe(true);
      expect(out.maxBalanceSheetError).toBeLessThan(1e-6);
    });

    it('reproduces Rémy Alt 1 (FCFF 318 / 133 / 129) and demonstrates the Year-1 WC release paradox', () => {
      const base = computeProformaModel(DEFAULT_PROFORMA_MODEL_PARAMS);
      const alt1 = computeProformaModel({
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        scenarioPreset: 1,
        volumeGrowth: 0.02,
        priceMixGrowth: 0.02,
        annualGmShiftBps: 0,
        dohAnnualChange: 0,
      });

      const [, fy22, fy23, fy24] = alt1.activeScenario.years;
      expect(fy22!.ebitMargin).toBeCloseTo(0.236, 3);
      expect(fy23!.ebitMargin).toBeCloseTo(0.236, 3);
      expect(fy24!.ebitMargin).toBeCloseTo(0.236, 3);
      expect(fy22!.nwcPctSales).toBeCloseTo(0.86, 2);

      // Exhibit 15 Alt 1 FCFF: 318 / 133 / 129
      expect(Math.abs(fy22!.fcff - 318)).toBeLessThan(1.5);
      expect(Math.abs(fy23!.fcff - 133)).toBeLessThan(1.5);
      expect(Math.abs(fy24!.fcff - 129)).toBeLessThan(1.5);

      // Year-1 WC cash release paradox: Alt 1 beats Base in FY22E despite lower growth & margin,
      // then collapses in FY23E–FY24E and trails on cumulative 3-year FCFF
      expect(alt1.fy22Fcff).toBeGreaterThan(base.fy22Fcff);
      expect(alt1.fy23Fcff).toBeLessThan(base.fy23Fcff);
      expect(alt1.fy24Fcff).toBeLessThan(base.fy24Fcff);
      expect(alt1.cumulative3YrFcff).toBeLessThan(base.cumulative3YrFcff);

      expect(alt1.isBalanced).toBe(true);
      expect(alt1.maxBalanceSheetError).toBeLessThan(1e-6);
    });

    it('reproduces Rémy Alt 2 (FCFF 240 / 109 / 105) with 25% EBIT margin and 90% NWC', () => {
      const alt2 = computeProformaModel({
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        scenarioPreset: 2,
        volumeGrowth: 0.06,
        priceMixGrowth: 0.04,
        annualGmShiftBps: 0,
        dohAnnualChange: 0,
      });

      const [, fy22, fy23, fy24] = alt2.activeScenario.years;
      expect(fy22!.ebitMargin).toBeCloseTo(0.25, 3);
      expect(fy23!.ebitMargin).toBeCloseTo(0.25, 3);
      expect(fy24!.ebitMargin).toBeCloseTo(0.25, 3);
      expect(fy22!.nwcPctSales).toBeCloseTo(0.9, 1);

      // Exhibit 15 Alt 2 FCFF: 240 / 109 / 105
      expect(Math.abs(fy22!.fcff - 240)).toBeLessThan(1.5);
      expect(Math.abs(fy23!.fcff - 109)).toBeLessThan(1.5);
      expect(Math.abs(fy24!.fcff - 105)).toBeLessThan(1.5);

      expect(alt2.isBalanced).toBe(true);
      expect(alt2.maxBalanceSheetError).toBeLessThan(1e-6);
    });
  });

  describe('Curriculum worked example — Continental AG Normalized Revenue OLS (Exhibits 33–34)', () => {
    it('reproduces 2011–2024E OLS normalized trend, 2020 trough -15.2%, and corrects 2018 erratum to +6.5%', () => {
      const ols = computeNormalizedRevenueOls();
      expect(ols.points).toHaveLength(14);

      const expectedNormalized = [
        31.8, 33.2, 34.6, 36.0, 37.4, 38.9, 40.3, 41.7, 43.1, 44.5, 45.9, 47.3, 48.7, 50.1,
      ];
      ols.points.forEach((pt, idx) => {
        expect(pt.normalizedRevenue).toBeCloseTo(expectedNormalized[idx]!, 0);
        expect(Math.abs(pt.normalizedRevenue - expectedNormalized[idx]!)).toBeLessThan(0.15);
      });

      // 2020 COVID trough deviation: (37.7 / 44.5) - 1 = -15.26% (Exhibit 33: -15.2%)
      expect(ols.deviation2020TroughPct).toBeCloseTo(-0.1526, 3);

      // Appendix erratum guardrail: 2018 true deviation is (44.4 / 41.7) - 1 = +6.5% (+6.56% unrounded),
      // strictly positive (NOT the source PDF's printed typo -6.6%)
      expect(ols.deviation2018TruePct).toBeGreaterThan(0.06);
      expect(ols.deviation2018TruePct).toBeCloseTo(0.0656, 3);
      expect(ols.normalized2024E).toBeCloseTo(50.1, 1);
      expect(ols.rSquared).toBeGreaterThan(0.65);
    });
  });

  describe('Coupled 3-statement accounting identity & monotonicity invariants', () => {
    it('maintains |Assets - (Liabilities + Equity)| < 1e-6 across varied and extreme slider combinations', () => {
      const scenarios: Array<0 | 1 | 2> = [0, 1, 2];
      const volGrid = [-0.1, 0.0, 0.06, 0.2];
      const gmGrid = [-200, 0, 100, 250];
      const dohGrid = [-250, -150, 0, 150];

      let checkedCount = 0;
      for (const scenarioPreset of scenarios) {
        for (const volumeGrowth of volGrid) {
          for (const annualGmShiftBps of gmGrid) {
            const dohAnnualChange = dohGrid[checkedCount % dohGrid.length]!;
            const res = computeRemyScenario({
              scenarioPreset,
              volumeGrowth,
              priceMixGrowth: checkedCount % 2 === 0 ? 0.04 : -0.05,
              annualGmShiftBps,
              dohAnnualChange,
              capexPctSales: checkedCount % 3 === 0 ? 0.15 : 0.01,
              daPctPriorFa: checkedCount % 2 === 0 ? 0.042 : 0.12,
              taxRate: checkedCount % 2 === 0 ? 0.32 : 0.15,
              dividends: checkedCount % 3 === 0 ? 100 : 0,
              debtInterestRate: checkedCount % 2 === 0 ? 0.017 : 0.1,
            });

            expect(res.isBalanced).toBe(true);
            expect(res.maxBalanceSheetError).toBeLessThan(1e-6);
            for (const yr of res.years) {
              expect(Math.abs(yr.balanceSheetCheck)).toBeLessThan(1e-6);
              expect(Number.isFinite(yr.fcff)).toBe(true);
              expect(Number.isFinite(yr.cash)).toBe(true);
              expect(yr.inventories).toBeGreaterThanOrEqual(0);
              expect(yr.doh).toBeGreaterThanOrEqual(MIN_DOH_FLOOR - 1e-9);
            }
            checkedCount++;
          }
        }
      }
      expect(checkedCount).toBe(48);
    });

    it('satisfies economic monotonicity for margin shift, CapEx intensity, tax rate, and DOH', () => {
      const base = computeProformaModel(DEFAULT_PROFORMA_MODEL_PARAMS);

      const higherGm = computeProformaModel({
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        annualGmShiftBps: 200,
      });
      expect(higherGm.cumulative3YrFcff).toBeGreaterThan(base.cumulative3YrFcff);

      const higherCapex = computeProformaModel({
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        capexPctSales: 0.1,
      });
      expect(higherCapex.cumulative3YrFcff).toBeLessThan(base.cumulative3YrFcff);

      const higherTax = computeProformaModel({
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        taxRate: 0.4,
      });
      expect(higherTax.cumulative3YrFcff).toBeLessThan(base.cumulative3YrFcff);

      const slowerDohReduction = computeProformaModel({
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        dohAnnualChange: 50,
      });
      expect(slowerDohReduction.cumulative3YrFcff).toBeLessThan(base.cumulative3YrFcff);
    });
  });

  describe('Edge-case guards, NaN sanitization, and 2D sensitivity grid', () => {
    it('enforces the positive DOH floor guard against extreme inventory reductions while staying balanced', () => {
      const res = computeRemyScenario({
        scenarioPreset: 0,
        volumeGrowth: 0.06,
        priceMixGrowth: 0.04,
        annualGmShiftBps: 100,
        dohAnnualChange: -600, // 1650 - 1800 = -150 -> clamped to MIN_DOH_FLOOR (30)
        capexPctSales: 0.05,
        daPctPriorFa: 0.042,
        taxRate: 0.32,
        dividends: 10,
        debtInterestRate: 0.017,
      });

      expect(res.dohFloorApplied).toBe(true);
      expect(res.isBalanced).toBe(true);
      expect(res.maxBalanceSheetError).toBeLessThan(1e-6);

      const fy24 = res.years[3]!;
      expect(fy24.doh).toBe(MIN_DOH_FLOOR);
      expect(fy24.inventories).toBeGreaterThan(0);
    });

    it('sanitizes NaN, Infinity, and out-of-range inputs without producing NaN/Infinity', () => {
      const dirtyParams: ProformaModelParams = {
        mode: Number.NaN,
        scenarioPreset: Number.POSITIVE_INFINITY,
        volumeGrowth: Number.NaN,
        priceMixGrowth: Number.NEGATIVE_INFINITY,
        annualGmShiftBps: Number.NaN,
        dohAnnualChange: -9999,
        capexPctSales: -5,
        daPctPriorFa: 99,
        taxRate: Number.NaN,
        dividends: -50,
        debtInterestRate: Number.POSITIVE_INFINITY,
      };

      const out = computeProformaModel(dirtyParams);
      expect(Number.isFinite(out.cumulative3YrFcff)).toBe(true);
      expect(Number.isFinite(out.fy24EndCash)).toBe(true);
      expect(Number.isFinite(out.fy24EbitMargin)).toBe(true);
      expect(out.isBalanced).toBe(true);
      expect(out.maxBalanceSheetError).toBeLessThan(1e-6);
    });

    it('computeProformaFcffGrid produces a valid 26x26 SensitivityGrid2D increasing in margin shift', () => {
      const grid = computeProformaFcffGrid(DEFAULT_PROFORMA_MODEL_PARAMS, 26);

      expect(grid.xValues).toHaveLength(26);
      expect(grid.yValues).toHaveLength(26);
      expect(grid.values).toHaveLength(26);
      expect(grid.values[0]).toHaveLength(26);
      expect(Number.isFinite(grid.minVal)).toBe(true);
      expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
      expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

      for (let yIdx = 0; yIdx < 26; yIdx++) {
        for (let xIdx = 0; xIdx < 26; xIdx++) {
          const v = grid.values[yIdx]?.[xIdx];
          expect(typeof v).toBe('number');
          expect(Number.isFinite(v!)).toBe(true);
        }
      }

      // Higher annual GM shift strictly increases cumulative 3-year FCFF across every growth column
      for (let xIdx = 0; xIdx < 26; xIdx++) {
        const lowGm = grid.values[0]![xIdx]!;
        const highGm = grid.values[25]![xIdx]!;
        expect(highGm).toBeGreaterThan(lowGm);
      }
    });
  });

  describe('VisualizerDefinition schema & KaTeX validity', () => {
    it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
      const defaults: ProformaModelParams = { ...DEFAULT_PROFORMA_MODEL_PARAMS };
      const scenarios: ProformaModelParams[] = [
        defaults,
        ...proformaModelFcffDefinition.presets.map((preset) => {
          const merged: ProformaModelParams = { ...defaults };
          for (const [key, val] of Object.entries(preset.params)) {
            if (typeof val === 'number') {
              merged[key] = val;
            }
          }
          return canonicalizeParams(merged, proformaModelFcffDefinition.parameters);
        }),
      ];

      for (const params of scenarios) {
        const computed = proformaModelFcffDefinition.compute(params);
        for (const formula of proformaModelFcffDefinition.formulas) {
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

      // Verify every linkedVar in formulas[0] matches \htmlData{var=...} in symbolicLatex
      const f0 = proformaModelFcffDefinition.formulas[0]!;
      for (const lv of f0.linkedVars) {
        expect(f0.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}`);
      }
    });
  });
});
