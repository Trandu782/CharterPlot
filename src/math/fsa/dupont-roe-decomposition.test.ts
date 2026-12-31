import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { getDefaultParams, type VisualizerDefinition } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  AMSTERDAM_MULTI_YEAR_HISTORY,
  ANSON_MULTI_YEAR_HISTORY,
  computeDupontRoe,
  computeDupontRoeGrid,
  DEFAULT_DUPONT_ROE_PARAMS,
  DUPONT_CASE_STUDIES,
  type DupontRoeParams,
} from './dupont-roe-decomposition';
import { dupontRoeDecompositionDefinition } from '@/visualizers/fsa-dupont-roe-decomposition/definition';

describe('dupont-roe-decomposition (2027 CFA L1 V4 LM 11)', () => {
  describe('Curriculum worked examples', () => {
    it('LM 11 Exhibits 32–34 & Ex. 14–15: Anson FY5 (5.92%), Clarence FY5 (9.28%), and Anson FY2–FY5 history', () => {
      // Anson Industries FY5 5-step (Exhibit 34)
      const anson = computeDupontRoe({
        ...DEFAULT_DUPONT_ROE_PARAMS,
        depth: 2,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.0529,
        assetTurnover: 1.11,
        financialLeverage: 1.6,
        comparisonPreset: 0,
      });

      expect(anson.netProfitMargin).toBeCloseTo(0.033327, 5);
      expect(anson.roa).toBeCloseTo(0.036993, 5);
      expect(anson.roe).toBeCloseTo(0.059189, 5);
      expect(anson.roe * 100).toBeCloseTo(5.92, 2);

      // Clarence FY5 3-step baseline (Exhibits 14–15: 4.38% * 1.06 * 2.00 = 9.2856%; PDF rounded 9.28%)
      expect(anson.baseline.netProfitMargin).toBeCloseTo(0.0438, 6);
      expect(anson.baseline.roa).toBeCloseTo(0.046428, 5);
      expect(anson.baseline.financialLeverage).toBeCloseTo(2.0, 6);
      expect(anson.baseline.roe).toBeCloseTo(0.092856, 5);
      expect(Math.abs(anson.baseline.roe - 0.0928)).toBeLessThan(0.0001);
      // Clarence only reported at 3-step depth in source PDF -> honest attribution depth clamp
      expect(anson.attributionDepth).toBe(1);
      expect(anson.attributionFactors).toHaveLength(3);

      // Anson FY2–FY5 2-step & 3-step table (Exhibits 32–33)
      const expectedReported = [-0.0062, 0.0162, 0.0166, 0.0592];
      ANSON_MULTI_YEAR_HISTORY.forEach((row, idx) => {
        const roe2 = row.roa * row.financialLeverage;
        const roe3 = row.netProfitMargin * row.assetTurnover * row.financialLeverage;
        expect(roe2).toBeCloseTo(expectedReported[idx]!, 3);
        expect(Math.abs(roe3 - expectedReported[idx]!)).toBeLessThan(0.0002);
      });
    });

    it('LM 11 Example 16 (Exhibit 35): Amsterdam PLC 2014 (24.72%) to 2017 (9.53%)', () => {
      const amsterdam = computeDupontRoe({
        ...DEFAULT_DUPONT_ROE_PARAMS,
        depth: 2,
        taxBurden: 0.605,
        interestBurden: 0.9749,
        ebitMargin: 0.0756,
        assetTurnover: 0.99,
        financialLeverage: 2.15,
        comparisonPreset: 1,
      });

      // Exact factor products sit within 0.05 pp of rounded PDF headline figures
      expect(amsterdam.baseline.roe).toBeCloseTo(0.247629, 5);
      expect(Math.abs(amsterdam.baseline.roe - 0.2472)).toBeLessThan(0.0006);
      expect(amsterdam.roe).toBeCloseTo(0.09491, 5);
      expect(Math.abs(amsterdam.roe - 0.0953)).toBeLessThan(0.0005);
      expect(amsterdam.attributionMethod).toBe('lmdi-log-additive');
      expect(amsterdam.attributionFactors).toHaveLength(5);

      // Verify all four historical rows from Exhibit 35
      for (const row of AMSTERDAM_MULTI_YEAR_HISTORY) {
        const calc =
          row.taxBurden *
          row.interestBurden *
          row.ebitMargin *
          row.assetTurnover *
          row.financialLeverage;
        expect(Math.abs(calc - row.reportedRoe)).toBeLessThan(0.002);
      }
    });

    it('LM 11 Practice Problem 15: Integra SA FY11 and FY12 both equal 18.90%', () => {
      const integra = computeDupontRoe({
        ...DEFAULT_DUPONT_ROE_PARAMS,
        depth: 2,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.1,
        assetTurnover: 1.5,
        financialLeverage: 2.0,
        comparisonPreset: 2,
      });

      expect(integra.baseline.roe).toBeCloseTo(0.189, 8);
      expect(integra.roe).toBeCloseTo(0.189, 8);
      expect(integra.roeDelta).toBeCloseTo(0, 8);

      const tbContrib = integra.attributionFactors.find((f) => f.key === 'taxBurden')!.contribution;
      const tatContrib = integra.attributionFactors.find((f) => f.key === 'assetTurnover')!.contribution;
      expect(tbContrib).toBeLessThan(0);
      expect(tatContrib).toBeGreaterThan(0);
      expect(tbContrib + tatContrib).toBeCloseTo(0, 8);
    });

    it('LM 11 Practice Problem 16: Company A (26.46%) vs. Company B (26.33%)', () => {
      const coA = computeDupontRoe({
        ...DEFAULT_DUPONT_ROE_PARAMS,
        depth: 2,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.07,
        assetTurnover: 1.5,
        financialLeverage: 4.0,
        comparisonPreset: 3,
      });

      expect(coA.roe).toBeCloseTo(0.2646, 6);
      expect(coA.baseline.roe).toBeCloseTo(0.26325, 6);
      expect(coA.baseline.roe * 100).toBeCloseTo(26.33, 2);

      const levContrib = coA.attributionFactors.find((f) => f.key === 'financialLeverage')!.contribution;
      const emContrib = coA.attributionFactors.find((f) => f.key === 'ebitMargin')!.contribution;
      // Leverage jump (2x -> 4x) is the dominant positive driver offsetting the EBIT margin drop (13% -> 7%)
      expect(levContrib).toBeGreaterThan(0.15);
      expect(emContrib).toBeLessThan(-0.12);
      expect(coA.attributionSum).toBeCloseTo(coA.roeDelta, 10);
    });
  });

  describe('Identities, attribution, and edge cases', () => {
    it('satisfies exact multiplicative identity: 2-step === 3-step === 5-step across regimes', () => {
      const cases: DupontRoeParams[] = [
        DEFAULT_DUPONT_ROE_PARAMS,
        { ...DEFAULT_DUPONT_ROE_PARAMS, ebitMargin: -0.08, financialLeverage: 4.5 },
        { ...DEFAULT_DUPONT_ROE_PARAMS, taxBurden: 1.05, interestBurden: 1.08, ebitMargin: 0.25, assetTurnover: 2.8, financialLeverage: 1.0 },
        { ...DEFAULT_DUPONT_ROE_PARAMS, ebitMargin: 0, financialLeverage: 3.0 },
      ];

      for (const p of cases) {
        const out = computeDupontRoe(p);
        expect(out.roe2Step).toBeCloseTo(out.roe3Step, 12);
        expect(out.roe3Step).toBeCloseTo(out.roe5Step, 12);
        expect(out.roe).toBeCloseTo(out.roe2Step, 12);
      }
    });

    it('magnifies losses symmetrically when EBIT margin is negative and falls back to exact Shapley attribution', () => {
      const lowLev = computeDupontRoe({
        ...DEFAULT_DUPONT_ROE_PARAMS,
        depth: 2,
        comparisonPreset: 2,
        ebitMargin: -0.05,
        financialLeverage: 1.0,
      });
      const highLev = computeDupontRoe({
        ...DEFAULT_DUPONT_ROE_PARAMS,
        depth: 2,
        comparisonPreset: 2,
        ebitMargin: -0.05,
        financialLeverage: 4.0,
      });

      expect(lowLev.isLossMagnification).toBe(false);
      expect(highLev.isLossMagnification).toBe(true);
      expect(highLev.roe).toBeCloseTo(lowLev.roe * 4, 12);
      expect(highLev.roe).toBeLessThan(lowLev.roe);
      expect(highLev.attributionMethod).toBe('linear-shapley');
      expect(highLev.attributionSum).toBeCloseTo(highLev.roeDelta, 10);

      for (const f of highLev.attributionFactors) {
        expect(Number.isFinite(f.contribution)).toBe(true);
      }
    });

    it('attribution contributions sum exactly to roeDelta for all presets and depths', () => {
      for (const study of DUPONT_CASE_STUDIES) {
        for (const depth of [0, 1, 2]) {
          const out = computeDupontRoe({
            ...DEFAULT_DUPONT_ROE_PARAMS,
            ...study.current,
            depth,
            comparisonPreset: study.presetIndex,
          });
          expect(out.attributionSum).toBeCloseTo(out.roeDelta, 10);
          expect(out.attributionFactors.at(-1)!.endRoe).toBeCloseTo(out.roe, 10);
          expect(out.attributionFactors[0]!.startRoe).toBeCloseTo(out.baseline.roe, 10);
        }
      }
    });

    it('guards NaN and out-of-range inputs cleanly', () => {
      const out = computeDupontRoe({
        depth: Number.NaN,
        taxBurden: Number.POSITIVE_INFINITY,
        interestBurden: Number.NaN,
        ebitMargin: Number.NEGATIVE_INFINITY,
        assetTurnover: -2,
        financialLeverage: 0.2,
        comparisonPreset: 99,
      });

      expect(Number.isFinite(out.roe)).toBe(true);
      expect(out.assetTurnover).toBeGreaterThan(0);
      expect(out.financialLeverage).toBeGreaterThanOrEqual(1);
      expect(Number.isFinite(out.attributionSum)).toBe(true);
    });

    it('produces a valid finite (EBIT Margin × Leverage) grid with negative loss magnification', () => {
      const grid = computeDupontRoeGrid(DEFAULT_DUPONT_ROE_PARAMS, 26);
      expect(grid.xValues).toHaveLength(26);
      expect(grid.yValues).toHaveLength(26);
      expect(grid.values).toHaveLength(26);
      expect(grid.values[0]).toHaveLength(26);
      expect(grid.minVal).toBeLessThan(0);
      expect(grid.clampedMaxVal).toBeGreaterThan(0.5);

      for (const row of grid.values) {
        for (const val of row) {
          expect(val).not.toBeNull();
          expect(Number.isFinite(val!)).toBe(true);
        }
      }

      // At lowest EBIT margin (-10%), highest leverage (row 25) is more negative than unlevered (row 0)
      expect(grid.values[25]![0]!).toBeLessThan(grid.values[0]![0]!);
      // At highest EBIT margin (+40%), highest leverage (row 25) is higher than unlevered (row 0)
      expect(grid.values[25]![25]!).toBeGreaterThan(grid.values[0]![25]!);
    });
  });

  describe('Visualizer definition & KaTeX validity', () => {
    it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
      const defaults = getDefaultParams(
        dupontRoeDecompositionDefinition as unknown as VisualizerDefinition<
          DupontRoeParams,
          unknown
        >,
      );
      const scenarios: DupontRoeParams[] = [
        defaults,
        ...dupontRoeDecompositionDefinition.presets.map((preset) => {
          const merged: DupontRoeParams = { ...defaults };
          for (const [k, v] of Object.entries(preset.params)) {
            if (typeof v === 'number') {
              merged[k] = v;
            }
          }
          return canonicalizeParams(
            merged,
            dupontRoeDecompositionDefinition.parameters,
          ) as DupontRoeParams;
        }),
      ];

      for (const params of scenarios) {
        const computed = dupontRoeDecompositionDefinition.compute(params);
        for (const formula of dupontRoeDecompositionDefinition.formulas) {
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

    it('matches linkedVars in formulas[0] with \\htmlData{var=...} tokens in symbolicLatex', () => {
      const f0 = dupontRoeDecompositionDefinition.formulas[0]!;
      const htmlDataVars = new Set(
        Array.from(f0.symbolicLatex.matchAll(/\\htmlData\{var=([^}]+)\}/g)).map((m) => m[1]),
      );
      expect(f0.linkedVars.length).toBeGreaterThan(0);
      for (const lv of f0.linkedVars) {
        expect(htmlDataVars.has(lv.varKey)).toBe(true);
      }
    });
  });
});
