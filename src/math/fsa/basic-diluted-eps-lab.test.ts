import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { getDefaultParams, type VisualizerDefinition } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import { basicDilutedEpsLabDefinition } from '@/visualizers/fsa-basic-diluted-eps-lab/definition';
import {
  applyRetroactiveStockSplit,
  computeBasicDilutedEps,
  computeBasicDilutedEpsGrid,
  computeBasicEps,
  computeWeightedAverageShares,
  DEFAULT_BASIC_DILUTED_EPS_PARAMS,
  type BasicDilutedEpsParams,
} from './basic-diluted-eps-lab';

describe('basic-diluted-eps-lab (2027 CFA L1 V4 LM 2)', () => {
  describe('Curriculum worked examples (all 5)', () => {
    it('LM 2 Examples 9 & 10: Angler Products Basic EPS + 2-for-1 retroactive split', () => {
      const events = [
        { sharesDelta: 1_000_000, fractionOfYear: 12 / 12 }, // Jan 1
        { sharesDelta: 200_000, fractionOfYear: 9 / 12 }, // Apr 1
        { sharesDelta: -100_000, fractionOfYear: 3 / 12 }, // Oct 1
      ];

      const wtdAvgPreSplit = computeWeightedAverageShares(events, 1);
      expect(wtdAvgPreSplit).toBeCloseTo(1_125_000, 6);

      const basicPreSplit = computeBasicEps(2_500_000, 200_000, wtdAvgPreSplit, 1);
      expect(basicPreSplit).toBeCloseTo(2.044444, 5);
      expect(Number(basicPreSplit.toFixed(2))).toBe(2.04);

      const wtdAvgPostSplit = computeWeightedAverageShares(events, 2);
      expect(wtdAvgPostSplit).toBeCloseTo(2_250_000, 6);
      expect(applyRetroactiveStockSplit(wtdAvgPreSplit, 2)).toBe(2_250_000);

      const outPostSplit = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 0,
        netIncome: 2_500_000,
        preferredDividends: 200_000,
        weightedAvgShares: wtdAvgPreSplit,
        splitFactor: 2,
        optionCount: 0,
      });
      expect(outPostSplit.effectiveShares).toBe(2_250_000);
      expect(outPostSplit.basicEps).toBeCloseTo(1.022222, 5);
      expect(Number(outPostSplit.basicEps.toFixed(2))).toBe(1.02);
    });

    it('LM 2 Examples 11 & 15: Bright-Warm (5:1 dilutive) vs Dim-Cool (3:1 antidilutive)', () => {
      // Example 11: 5:1 conversion ratio (100,000 new shares) -> dilutive
      const dilutive = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 1,
        netIncome: 1_750_000,
        preferredDividends: 200_000,
        weightedAvgShares: 500_000,
        splitFactor: 1,
        convPrefShares: 20_000,
        convPrefRatio: 5,
      });
      expect(dilutive.basicEps).toBeCloseTo(3.1, 6);
      expect(dilutive.convPrefNewShares).toBe(100_000);
      expect(dilutive.tentativeDilutedEps).toBeCloseTo(1_750_000 / 600_000, 6);
      expect(Number(dilutive.reportedDilutedEps.toFixed(2))).toBe(2.92);
      expect(dilutive.hasAntidilutiveExclusion).toBe(false);
      expect(dilutive.breakevenConversionShares).toBeCloseTo(200_000 / 3.1, 4);
      expect(dilutive.breakevenConversionRatio).toBeCloseTo(200_000 / (3.1 * 20_000), 4);

      // Example 15: 3:1 conversion ratio (60,000 new shares) -> antidilutive
      const antidilutive = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 1,
        netIncome: 1_750_000,
        preferredDividends: 200_000,
        weightedAvgShares: 500_000,
        splitFactor: 1,
        convPrefShares: 20_000,
        convPrefRatio: 3,
      });
      expect(antidilutive.basicEps).toBeCloseTo(3.1, 6);
      expect(antidilutive.convPrefNewShares).toBe(60_000);
      expect(antidilutive.tentativeDilutedEps).toBeCloseTo(1_750_000 / 560_000, 6); // 3.125 -> $3.13
      expect(antidilutive.reportedDilutedEps).toBeCloseTo(3.1, 6);
      expect(antidilutive.hasAntidilutiveExclusion).toBe(true);
      expect(antidilutive.dilutionDollars).toBe(0);
    });

    it('LM 2 Example 12: Oppnox convertible debt with 30% tax shield', () => {
      const out = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 2,
        netIncome: 750_000,
        preferredDividends: 0,
        weightedAvgShares: 690_000,
        splitFactor: 1,
        convDebtPar: 50_000,
        convDebtCoupon: 0.06,
        taxRate: 0.3,
        convDebtNewShares: 10_000,
      });

      expect(out.convDebtInterest).toBeCloseTo(3_000, 6);
      expect(out.convDebtAfterTaxInterest).toBeCloseTo(2_100, 6);
      expect(Number(out.basicEps.toFixed(2))).toBe(1.09);
      expect(out.reportedDilutedEps).toBeCloseTo(752_100 / 700_000, 6);
      expect(Number(out.reportedDilutedEps.toFixed(2))).toBe(1.07);
      expect(out.hasAntidilutiveExclusion).toBe(false);
    });

    it('LM 2 Examples 13 & 14: Hihotech Treasury Stock / IFRS options', () => {
      const out = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 0,
        netIncome: 2_300_000,
        preferredDividends: 0,
        weightedAvgShares: 800_000,
        splitFactor: 1,
        optionCount: 30_000,
        exercisePrice: 35,
        avgMarketPrice: 55,
        optionYearFraction: 1,
      });

      expect(out.optionProceeds).toBeCloseTo(1_050_000, 6);
      expect(Math.round(out.optionSharesRepurchased)).toBe(19_091);
      expect(Math.round(out.optionIncrementalShares)).toBe(10_909);
      expect(Number(out.basicEps.toFixed(2))).toBe(2.88);
      expect(out.reportedDilutedEps).toBeCloseTo(2_300_000 / (800_000 + 30_000 - 1_050_000 / 55), 6);
      expect(Number(out.reportedDilutedEps.toFixed(2))).toBe(2.84);
      expect(out.optionsAreItm).toBe(true);
    });

    it('LM 2 Practice Problem Q10: Calvan Water diluted EPS = $5.54', () => {
      // (12M - 0.8M) / (2M + 100k - 80k) = 11.2M / 2.02M = 5.544554... -> $5.54
      const out = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 0,
        netIncome: 12_000_000,
        preferredDividends: 800_000,
        weightedAvgShares: 2_000_000,
        splitFactor: 1,
        optionCount: 100_000,
        exercisePrice: 40,
        avgMarketPrice: 50, // repurchased = 4,000,000 / 50 = 80,000
        optionYearFraction: 1,
      });

      expect(out.optionSharesRepurchased).toBeCloseTo(80_000, 6);
      expect(out.optionIncrementalShares).toBeCloseTo(20_000, 6);
      expect(out.reportedDilutedEps).toBeCloseTo(5.544554, 5);
      expect(Number(out.reportedDilutedEps.toFixed(2))).toBe(5.54);
    });
  });

  describe('Guards, edge cases, and sequential ranking', () => {
    it('enforces OTM options guard (P_avg <= X produces 0 incremental shares)', () => {
      const atm = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 0,
        exercisePrice: 50,
        avgMarketPrice: 50,
      });
      expect(atm.optionsAreItm).toBe(false);
      expect(atm.optionIncrementalShares).toBe(0);
      expect(atm.reportedDilutedEps).toBe(atm.basicEps);

      const otm = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 0,
        exercisePrice: 60,
        avgMarketPrice: 45,
      });
      expect(otm.optionsAreItm).toBe(false);
      expect(otm.optionIncrementalShares).toBe(0);
      expect(otm.reportedDilutedEps).toBe(otm.basicEps);
    });

    it('enforces net-loss antidilution guard across all modes', () => {
      for (const securityMode of [0, 1, 2, 3]) {
        const loss = computeBasicDilutedEps({
          ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
          securityMode,
          netIncome: -500_000,
          preferredDividends: 100_000,
          weightedAvgShares: 1_000_000,
        });
        expect(loss.basicEps).toBeCloseTo(-0.6, 6);
        expect(loss.isNetLossGuardActive).toBe(true);
        expect(loss.reportedDilutedEps).toBe(loss.basicEps);
        expect(loss.reportedDenominator).toBe(loss.effectiveShares);
        expect(loss.dilutionDollars).toBe(0);
      }
    });

    it('ranks securities sequentially by incremental EPS and excludes borderline antidilutive tranches', () => {
      // Options: inc EPS = $0.00
      // Debt: after-tax int = 500,000 * 0.06 * 0.7 = $21,000 / 25,000 sh = $0.84
      // Preferred: div saved = $200,000 / (20,000 * 3.5 = 70,000 sh) = $2.857
      // Basic EPS = (1,750,000 - 200,000) / 500,000 = $3.10
      // After options (~10,909 sh): running EPS ~ $2.987
      // After debt (+21k num, +25k sh): running EPS ~ $2.930
      // Preferred inc EPS ($2.857) < $2.930 -> STILL dilutive!
      const outDil = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 3,
        netIncome: 1_750_000,
        preferredDividends: 200_000,
        weightedAvgShares: 500_000,
        splitFactor: 1,
        optionCount: 30_000,
        exercisePrice: 35,
        avgMarketPrice: 55,
        optionYearFraction: 1,
        convPrefShares: 20_000,
        convPrefRatio: 3.5,
        convDebtPar: 500_000,
        convDebtCoupon: 0.06,
        taxRate: 0.3,
        convDebtNewShares: 25_000,
      });

      const active = outDil.rankedSecurities.filter((s) => s.rank > 0);
      expect(active.map((s) => s.kind)).toEqual(['options', 'conv-debt', 'conv-preferred']);
      expect(active[0]!.isDilutive).toBe(true);
      expect(active[1]!.isDilutive).toBe(true);
      expect(active[2]!.isDilutive).toBe(true);

      // Now test borderline case where preferred inc EPS ($200k / 66k = $3.030) < Basic ($3.10)
      // YET > running EPS after options & debt (~$2.930) -> MUST be excluded sequentially!
      const outBorderline = computeBasicDilutedEps({
        ...DEFAULT_BASIC_DILUTED_EPS_PARAMS,
        securityMode: 3,
        netIncome: 1_750_000,
        preferredDividends: 200_000,
        weightedAvgShares: 500_000,
        splitFactor: 1,
        optionCount: 30_000,
        exercisePrice: 35,
        avgMarketPrice: 55,
        optionYearFraction: 1,
        convPrefShares: 20_000,
        convPrefRatio: 3.3, // 66,000 sh -> inc EPS $3.030
        convDebtPar: 500_000,
        convDebtCoupon: 0.06,
        taxRate: 0.3,
        convDebtNewShares: 25_000,
      });

      const pref = outBorderline.rankedSecurities.find((s) => s.kind === 'conv-preferred')!;
      expect(pref.incrementalEps).toBeLessThan(outBorderline.basicEps);
      expect(pref.isDilutive).toBe(false);
      expect(pref.status).toBe('antidilutive');
      expect(outBorderline.hasAntidilutiveExclusion).toBe(true);
    });

    it('sanitizes NaN/negative/zero inputs without producing NaN or Infinity', () => {
      const bad: BasicDilutedEpsParams = {
        securityMode: Number.NaN,
        netIncome: Number.NaN,
        preferredDividends: -100,
        weightedAvgShares: 0,
        splitFactor: -2,
        optionCount: -10,
        exercisePrice: 0,
        avgMarketPrice: -5,
        optionYearFraction: 5,
        convPrefShares: -50,
        convPrefRatio: -1,
        convDebtPar: -1000,
        convDebtCoupon: -0.5,
        taxRate: 2.0,
        convDebtNewShares: -100,
      };
      const out = computeBasicDilutedEps(bad);
      expect(Number.isFinite(out.basicEps)).toBe(true);
      expect(Number.isFinite(out.reportedDilutedEps)).toBe(true);
      expect(Number.isFinite(out.tentativeDilutedEps)).toBe(true);
      expect(Number.isFinite(out.dilutionBps)).toBe(true);
    });

    it('produces valid SensitivityGrid2D for (avgMarketPrice, exercisePrice) dilution drag', () => {
      const grid = computeBasicDilutedEpsGrid(DEFAULT_BASIC_DILUTED_EPS_PARAMS, 20);
      expect(grid.xValues).toHaveLength(20);
      expect(grid.yValues).toHaveLength(20);
      expect(grid.values).toHaveLength(20);
      expect(grid.minVal).toBe(0);
      expect(grid.clampedMaxVal).toBeGreaterThan(0);

      // OTM cell (P_avg = 5, X = 150) => 0 bps
      expect(grid.values[19]![0]).toBe(0);
      // Deep ITM cell (P_avg = 200, X = 5) => strictly positive drag
      expect(grid.values[0]![19]!).toBeGreaterThan(0);

      // Net-loss grid returns null cells
      const lossGrid = computeBasicDilutedEpsGrid(
        { ...DEFAULT_BASIC_DILUTED_EPS_PARAMS, netIncome: -100_000 },
        10,
      );
      expect(lossGrid.values[0]![9]).toBeNull();
    });
  });

  describe('Definition KaTeX and schema integrity', () => {
    it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
      const defaults = getDefaultParams(
        basicDilutedEpsLabDefinition as unknown as VisualizerDefinition<BasicDilutedEpsParams, unknown>,
      );
      const scenarios: BasicDilutedEpsParams[] = [
        defaults,
        ...basicDilutedEpsLabDefinition.presets.map((preset) =>
          canonicalizeParams(
            { ...defaults, ...preset.params } as BasicDilutedEpsParams,
            basicDilutedEpsLabDefinition.parameters,
          ),
        ),
      ];

      for (const params of scenarios) {
        const computed = basicDilutedEpsLabDefinition.compute(params);
        for (const formula of basicDilutedEpsLabDefinition.formulas) {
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

    it('matches linkedVars with \\htmlData{var=...} keys in symbolicLatex', () => {
      for (const formula of basicDilutedEpsLabDefinition.formulas) {
        const matches = [...formula.symbolicLatex.matchAll(/\\htmlData\{var=([^}]+)\}/g)].map(
          (m) => m[1],
        );
        const symSet = new Set(matches);
        for (const lv of formula.linkedVars) {
          expect(symSet.has(lv.varKey)).toBe(true);
        }
      }
    });
  });
});
