import { describe, expect, it } from 'vitest';
import katex from 'katex';
import type { VisualizerDefinition } from '@/engine/schema';
import { getDefaultParams } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  computeDeferredTax,
  computeDeferredTaxGrid,
  computeDtaValuationAllowance,
  computeMultiJurisdictionEtr,
  computeStandaloneEtrAndCashTax,
  DEFAULT_DEFERRED_TAX_PARAMS,
  type DeferredTaxParams,
} from './deferred-tax-rate-bridge';
import { deferredTaxRateBridgeDefinition } from '@/visualizers/fsa-deferred-tax-rate-bridge/definition';

describe('deferred-tax-rate-bridge (2027 CFA L1 V4 LM 9 & 10)', () => {
  describe('Curriculum worked examples (all 6)', () => {
    it('LM 9 Example 3 — Reston Partners 3-yr DTL 257/514/771, Taxes Payable 1,153/4,327/7,753, Tax Exp 1,410/4,584/8,010', () => {
      const out = computeDeferredTax({
        ...DEFAULT_DEFERRED_TAX_PARAMS,
        mode: 0,
        assetCost: 20000,
        acctLife: 10,
        taxLife: 7,
        taxRateInitial: 0.3,
        taxRateNew: 0.3,
        vaFraction: 0,
      });

      const y1 = out.schedule[1]!;
      const y2 = out.schedule[2]!;
      const y3 = out.schedule[3]!;

      // Temporary differences
      expect(y1.tempDiff).toBeCloseTo(20000 / 7 - 2000, 4);
      expect(y2.tempDiff).toBeCloseTo(2 * (20000 / 7 - 2000), 4);
      expect(y3.tempDiff).toBeCloseTo(3 * (20000 / 7 - 2000), 4);

      // DTL balances (rounding to GBP 257 / 514 / 771)
      expect(Math.round(y1.dtl)).toBe(257);
      expect(Math.round(y2.dtl)).toBe(514);
      expect(Math.round(y3.dtl)).toBe(771);

      // Taxes payable (rounding to GBP 1,153 / 4,327 / 7,753)
      expect(Math.round(y1.taxesPayable)).toBe(1153);
      expect(Math.round(y2.taxesPayable)).toBe(4327);
      expect(Math.round(y3.taxesPayable)).toBe(7753);

      // Income tax expense (exact 30% * PBT = 1,410 / 4,584 / 8,010)
      expect(y1.incomeTaxExpense).toBeCloseTo(1410, 6);
      expect(y2.incomeTaxExpense).toBeCloseTo(4584, 6);
      expect(y3.incomeTaxExpense).toBeCloseTo(8010, 6);

      // PAT
      expect(y1.pat).toBeCloseTo(3290, 6);
      expect(y2.pat).toBeCloseTo(10696, 6);
      expect(y3.pat).toBeCloseTo(18690, 6);
    });

    it('LM 9 Example 4 — ABC Corp ETR 25%/24%/23%/22%, Q2 Cash Tax 15% Y0, Q3 Cash Tax 23% Y0', () => {
      const out = computeDeferredTax({
        ...DEFAULT_DEFERRED_TAX_PARAMS,
        mode: 1,
        pbtA: 100,
        rateA: 0.4,
        pbtB: 100,
        rateB: 0.1,
        growthB: 0.15,
        deferralFractionB: 0.5,
      });

      const [y0, y1, y2, y3] = out.multiJurisdiction;
      expect(y0!.totalPbt).toBeCloseTo(200, 4);
      expect(y1!.totalPbt).toBeCloseTo(215, 4);
      expect(y2!.totalPbt).toBeCloseTo(232.25, 4);
      expect(y3!.totalPbt).toBeCloseTo(252.0875, 4);

      expect(Math.round(y0!.etr * 100)).toBe(25);
      expect(Math.round(y1!.etr * 100)).toBe(24);
      expect(Math.round(y2!.etr * 100)).toBe(23);
      expect(Math.round(y3!.etr * 100)).toBe(22);

      // Q2: one-time 50% deferral in A -> 15% Y0, then 24%/23%/22%
      expect(y0!.cashTaxRateOneTimeA).toBeCloseTo(0.15, 6);
      expect(Math.round(y1!.cashTaxRateOneTimeA * 100)).toBe(24);
      expect(Math.round(y2!.cashTaxRateOneTimeA * 100)).toBe(23);
      expect(Math.round(y3!.cashTaxRateOneTimeA * 100)).toBe(22);

      // Q3: ongoing rolling 50% deferral in B -> 22.5% (~23%) Y0, then 24%/23%/22%
      expect(Math.round(y0!.cashTaxRateOngoingB * 100)).toBe(23);
      expect(Math.round(y1!.cashTaxRateOngoingB * 100)).toBe(24);
      expect(Math.round(y2!.cashTaxRateOngoingB * 100)).toBe(23);
      expect(Math.round(y3!.cashTaxRateOngoingB * 100)).toBe(22);
    });

    it('LM 9 Example 5 — Johnson & Johnson 2021 ETR reconciliation 21.0% -> 8.3%', () => {
      const out = computeDeferredTax({
        ...DEFAULT_DEFERRED_TAX_PARAMS,
        mode: 3,
      });

      const wf = out.jnjWaterfall;
      expect(wf[0]!.value).toBeCloseTo(0.21, 6);
      expect(wf[wf.length - 1]!.value).toBeCloseTo(0.083, 6);
      expect(out.activeEffectiveRate).toBeCloseTo(0.083, 6);
    });

    it('LM 9 QS Walmart FY22 — ETR 25.4% and Cash Tax Rate 29.5%', () => {
      const res = computeStandaloneEtrAndCashTax(18696, 4756, 5515);
      expect(res.etr).toBeCloseTo(0.254386, 4);
      expect(res.cashTaxRate).toBeCloseTo(0.294983, 4);
      expect(res.etr * 100).toBeCloseTo(25.4, 1);
      expect(res.cashTaxRate * 100).toBeCloseTo(29.5, 1);
    });

    it('LM 9 PP 5 — Jamison Corp combined ETR 22.8%', () => {
      const res = computeMultiJurisdictionEtr([
        { label: 'US', pbt: 2_000_000, taxRate: 0.21 },
        { label: 'Jurisdiction B', pbt: 500_000, taxRate: 0.19 },
        { label: 'Jurisdiction C', pbt: 750_000, taxRate: 0.3 },
      ]);
      expect(res.totalPbt).toBeCloseTo(3_250_000, 4);
      expect(res.combinedEtr).toBeCloseTo(0.227692, 5);
      expect(res.combinedEtr * 100).toBeCloseTo(22.8, 1);
    });

    it('LM 10 DTA Valuation Allowance — €250M gross / €225M VA / €25M net', () => {
      const res = computeDtaValuationAllowance(1000, 100, 0.25);
      expect(res.grossDta).toBeCloseTo(250, 6);
      expect(res.valuationAllowance).toBeCloseTo(225, 6);
      expect(res.netDta).toBeCloseTo(25, 6);
      expect(res.vaFraction).toBeCloseTo(0.9, 6);
    });
  });

  describe('Accounting invariants, hump reversal, and rate-change shock', () => {
    it('enforces exact Appendix erratum identity Tax Expense = Taxes Payable + ΔDTL − ΔDTA across regimes', () => {
      const cases: DeferredTaxParams[] = [
        DEFAULT_DEFERRED_TAX_PARAMS,
        { ...DEFAULT_DEFERRED_TAX_PARAMS, acctLife: 10, taxLife: 7, taxRateNew: 0.21 },
        { ...DEFAULT_DEFERRED_TAX_PARAMS, acctLife: 7, taxLife: 10, taxRateNew: 0.21, vaFraction: 0.9 },
        { ...DEFAULT_DEFERRED_TAX_PARAMS, acctLife: 8, taxLife: 8, taxRateNew: 0.35 },
      ];

      for (const params of cases) {
        const out = computeDeferredTax(params);
        expect(out.maxIdentityResidual).toBeLessThan(1e-8);
        for (const row of out.schedule.slice(1)) {
          expect(row.incomeTaxExpense).toBeCloseTo(
            row.taxesPayable + row.deltaDtl - row.deltaDta,
            8,
          );
        }
      }
    });

    it('reverses DTL hump smoothly to 0 at max(L_acct, L_tax)', () => {
      const out = computeDeferredTax({
        ...DEFAULT_DEFERRED_TAX_PARAMS,
        acctLife: 10,
        taxLife: 7,
      });

      expect(out.regime).toBe('dtl');
      expect(out.peakYear).toBe(7);
      expect(out.horizonYears).toBe(10);
      expect(out.peakDtl).toBeGreaterThan(0);

      const finalRow = out.schedule[out.schedule.length - 1]!;
      expect(finalRow.year).toBe(10);
      expect(finalRow.acctCarrying).toBe(0);
      expect(finalRow.taxBase).toBe(0);
      expect(finalRow.dtl).toBe(0);
      expect(finalRow.netDeferredTax).toBe(0);
      expect(out.cumulativeTaxExpense).toBeCloseTo(out.cumulativeTaxesPayable, 6);
    });

    it('computes one-time enacted rate-change jump in Year 3 and DTA VA write-down', () => {
      const dtlCut = computeDeferredTax({
        ...DEFAULT_DEFERRED_TAX_PARAMS,
        mode: 2,
        acctLife: 10,
        taxLife: 7,
        taxRateInitial: 0.3,
        taxRateNew: 0.21,
        vaFraction: 0,
      });

      const priorTd = dtlCut.schedule[2]!.tempDiff;
      const expectedShock = priorTd * (0.21 - 0.3);
      expect(dtlCut.rateShock.revaluationShock).toBeCloseTo(expectedShock, 6);
      expect(dtlCut.rateShock.revaluationShock).toBeLessThan(0);
      expect(dtlCut.year3.incomeTaxExpense).toBeCloseTo(
        dtlCut.year3.pbt * 0.21 + expectedShock,
        6,
      );

      const dtaVa = computeDeferredTax({
        ...DEFAULT_DEFERRED_TAX_PARAMS,
        mode: 2,
        acctLife: 7,
        taxLife: 10,
        taxRateInitial: 0.3,
        taxRateNew: 0.21,
        vaFraction: 0.9,
      });
      expect(dtaVa.regime).toBe('dta');
      expect(dtaVa.rateShock.yearValuationAllowance).toBeCloseTo(
        dtaVa.rateShock.yearGrossDta * 0.9,
        6,
      );
      expect(dtaVa.rateShock.yearNetDta).toBeCloseTo(
        dtaVa.rateShock.yearGrossDta * 0.1,
        6,
      );
      // Cutting rate on a DTA produces a positive shock (higher tax expense)
      expect(dtaVa.rateShock.revaluationShock).toBeGreaterThan(0);
    });

    it('produces valid 2D sensitivity grid with DTL positive when L_tax < L_acct and DTA negative when L_tax > L_acct', () => {
      const grid = computeDeferredTaxGrid(DEFAULT_DEFERRED_TAX_PARAMS, 16);
      expect(grid.xValues.length).toBe(16);
      expect(grid.yValues.length).toBe(14);
      expect(grid.minVal).toBeLessThan(0);
      expect(grid.clampedMaxVal).toBeGreaterThan(0);

      // Row for taxLife = 2 (< acctLife = 10) must be positive DTL
      const dtlRow = grid.values[0]!;
      expect(dtlRow[dtlRow.length - 1]!).toBeGreaterThan(dtlRow[0]!);

      // Row for taxLife = 15 (> acctLife = 10) must be negative Net DTA
      const dtaRow = grid.values[grid.values.length - 1]!;
      expect(dtaRow[0]!).toBeLessThan(0);
    });

    it('sanitizes NaN/Infinity inputs deterministically', () => {
      const out = computeDeferredTax({
        ...DEFAULT_DEFERRED_TAX_PARAMS,
        mode: Number.NaN,
        assetCost: Number.POSITIVE_INFINITY,
        acctLife: Number.NaN,
        taxLife: -5,
        taxRateInitial: Number.NaN,
        taxRateNew: Number.NEGATIVE_INFINITY,
        vaFraction: 5,
      });

      expect(Number.isFinite(out.year3.incomeTaxExpense)).toBe(true);
      expect(Number.isFinite(out.year3.netDeferredTax)).toBe(true);
      expect(Number.isFinite(out.multiJurisdictionY3.etr)).toBe(true);
      expect(out.maxIdentityResidual).toBeLessThan(1e-8);
    });
  });

  describe('VisualizerDefinition & KaTeX validity', () => {
    it('renders valid KaTeX for symbolic and substituted formulas across defaults and all presets', () => {
      const def = deferredTaxRateBridgeDefinition;
      const defaults = getDefaultParams(
        def as VisualizerDefinition<DeferredTaxParams, unknown>,
      );

      const paramSets: DeferredTaxParams[] = [
        defaults,
        ...def.presets.map((preset) => {
          const merged: DeferredTaxParams = { ...defaults };
          for (const [key, value] of Object.entries(preset.params)) {
            if (typeof value === 'number') {
              merged[key] = value;
            }
          }
          return canonicalizeParams(merged, def.parameters);
        }),
      ];

      for (const params of paramSets) {
        const computed = def.compute(params);
        for (const formula of def.formulas) {
          const symHtml = katex.renderToString(formula.symbolicLatex, {
            trust: true,
            strict: false,
            throwOnError: true,
          });
          expect(symHtml.length).toBeGreaterThan(0);

          const subLatex = formula.substitutedLatex(params, computed);
          expect(subLatex).not.toMatch(/NaN|Infinity|undefined/);
          const subHtml = katex.renderToString(subLatex, {
            trust: true,
            strict: false,
            throwOnError: true,
          });
          expect(subHtml.length).toBeGreaterThan(0);
        }
      }
    });

    it('matches linked varKeys to symbolicLatex \\htmlData attributes', () => {
      const def = deferredTaxRateBridgeDefinition;
      for (const formula of def.formulas) {
        const matches = [...formula.symbolicLatex.matchAll(/\\htmlData\{var=([^}]+)\}/g)];
        const linkedSet = new Set(formula.linkedVars.map((v) => v.varKey));
        for (const m of matches) {
          expect(linkedSet.has(m[1]!)).toBe(true);
        }
      }
      expect(def.presets.length).toBeGreaterThanOrEqual(4);
      expect(def.storySteps.length).toBe(4);
      expect(def.kpis.length).toBe(4);
    });
  });
});
