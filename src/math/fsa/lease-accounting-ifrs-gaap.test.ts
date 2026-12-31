import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { getDefaultParams, type VisualizerDefinition } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import { leaseAccountingIfrsGaapDefinition } from '@/visualizers/fsa-lease-accounting-ifrs-gaap/definition';
import {
  computeLeaseAccounting,
  computeLeaseSensitivityGrid,
  computeOrdinaryAnnuityPv,
  computeYear1FrontLoadGapPct,
  DEFAULT_LEASE_ACCOUNTING_PARAMS,
  type LeaseAccountingParams,
} from './lease-accounting-ifrs-gaap';

describe('lease-accounting-ifrs-gaap (2027 CFA L1 V4 LM 8)', () => {
  describe('Curriculum worked examples', () => {
    it('LM 8 Examples 2 & 3: Proton Enterprises Lessee — IFRS Finance vs. US GAAP Operating', () => {
      // 5-year lease, r = 10%, annual end-of-year PMT = EUR 100,000
      const out = computeLeaseAccounting({
        ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
        perspectiveMode: 0,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      });

      expect(out.initialPv).toBeCloseTo(379078.68, 2);
      expect(Math.round(out.initialPv)).toBe(379079);
      expect(Math.round(out.financeAnnualRouAmort)).toBe(75816);
      expect(out.schedule).toHaveLength(5);

      const y1 = out.schedule[0]!;
      const y2 = out.schedule[1]!;
      const y3 = out.schedule[2]!;
      const y4 = out.schedule[3]!;
      const y5 = out.schedule[4]!;

      // Finance Lease Interest (Y1 / Y2 / Y5)
      expect(Math.round(y1.interestExpense)).toBe(37908);
      expect(Math.round(y2.interestExpense)).toBe(31699);
      expect(Math.round(y3.interestExpense)).toBe(24869);
      expect(Math.round(y4.interestExpense)).toBe(17355);
      expect(Math.round(y5.interestExpense)).toBe(9091);

      // Finance Lease Principal (Y1 / Y2 / Y5)
      expect(Math.round(y1.principalReduction)).toBe(62092);
      expect(Math.round(y2.principalReduction)).toBe(68301);
      expect(Math.round(y5.principalReduction)).toBe(90909);

      // Appendix erratum check (PDF p. 262 prints typo 62,902 for Y1 CFF; true value is -(62,092))
      expect(Math.round(y1.financeCfo)).toBe(-37908);
      expect(Math.round(y1.financeCff)).toBe(-62092);
      expect(y1.financeCfo + y1.financeCff).toBeCloseTo(-100000, 6);

      // Ending Lease Liability (Y1 / Y2 / Y5)
      expect(Math.round(y1.endLiability)).toBe(316987);
      expect(Math.round(y2.endLiability)).toBe(248685);
      expect(y5.endLiability).toBe(0);

      // Finance Ending ROU Asset (Y1 / Y2 / Y5)
      expect(Math.round(y1.endFinanceRou)).toBe(303263);
      expect(Math.round(y2.endFinanceRou)).toBe(227447);
      expect(y5.endFinanceRou).toBe(0);

      // Finance Total P&L Expense (Y1 / Y2 / Y5)
      expect(Math.round(y1.financeTotalExpense)).toBe(113724);
      expect(Math.round(y2.financeTotalExpense)).toBe(107514); // 31,698.65 + 75,815.74 = 107,514.39 (rounded components sum to 107,515)
      expect(y2.financeTotalExpense).toBeCloseTo(107514.39, 1);
      expect(Math.round(y5.financeTotalExpense)).toBe(84907);

      // US GAAP Operating Lease (Y1..Y5)
      for (const row of out.schedule) {
        expect(row.operatingTotalExpense).toBe(100000);
        expect(row.endOperatingRou).toBeCloseTo(row.endLiability, 8);
        expect(row.operatingCfo).toBe(-100000);
        expect(row.operatingCff).toBe(0);
      }

      // Classification probe: 379,079 / 400,000 = 94.77% >= 90%
      expect(out.pvToFvRatio).toBeCloseTo(0.9477, 4);
      expect(out.meetsNinetyPctTest).toBe(true);
    });

    it('LM 8 Example 4: Proton Enterprises Lessor — Finance vs. Operating', () => {
      // Prior carrying value EUR 350,000, SL 5 yrs (70,000/yr), PMT 100,000, r = 10%
      const out = computeLeaseAccounting({
        ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
        perspectiveMode: 1,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      });

      expect(out.isLessor).toBe(true);
      expect(Math.round(out.lessorUpfrontGain)).toBe(29079);
      expect(out.lessorUpfrontGain).toBeCloseTo(29078.68, 2);

      // Finance Lessor Interest Revenue Y1–Y5
      const intRevs = out.schedule.map((r) => Math.round(r.lessorFinanceInterestRevenue));
      expect(intRevs).toEqual([37908, 31699, 24869, 17355, 9091]);

      // Operating Lessor Net PP&E Y1 = 280,000, Rental Revenue = 100,000/yr, Depr = 70,000/yr
      expect(out.lessorOperatingAnnualDepr).toBeCloseTo(70000, 6);
      expect(out.lessorOperatingYear1NetPpe).toBeCloseTo(280000, 6);
      expect(out.schedule[0]!.lessorOperatingRentalRevenue).toBe(100000);
      expect(out.schedule[4]!.lessorOperatingEndPpe).toBe(0);

      // Cumulative Lessor Profit equality: Finance === Operating === n*PMT - CV_0 = 150,000
      expect(out.lessorTotalFinanceProfit).toBeCloseTo(150000, 6);
      expect(out.lessorTotalOperatingProfit).toBeCloseTo(150000, 6);
    });

    it('LM 8 Practice Problem 13: 3-year EUR 19M annual lease liability PV at 10%', () => {
      const out = computeLeaseAccounting({
        ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
        annualPayment: 19_000_000,
        discountRate: 0.1,
        leaseTerm: 3,
      });

      expect(Math.round(out.initialPv)).toBe(47_250_188);
      expect(out.initialPv).toBeCloseTo(47_250_187.83, 2);
    });
  });

  describe('Analytical identities and accounting invariants', () => {
    const testCases: Array<{
      annualPayment: number;
      discountRate: number;
      leaseTerm: number;
    }> = [
      { annualPayment: 100000, discountRate: 0.1, leaseTerm: 5 },
      { annualPayment: 50000, discountRate: 0.04, leaseTerm: 2 },
      { annualPayment: 250000, discountRate: 0.14, leaseTerm: 12 },
      { annualPayment: 15000, discountRate: 0.075, leaseTerm: 15 },
    ];

    it('(a) sum(Principal) === PV_0 and EndLiab_n === 0 across all terms and rates', () => {
      for (const tc of testCases) {
        const out = computeLeaseAccounting({
          ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
          ...tc,
        });
        const sumPrincipal = out.schedule.reduce((acc, r) => acc + r.principalReduction, 0);
        expect(sumPrincipal).toBeCloseTo(out.initialPv, 6);
        expect(out.totalPrincipalOverTerm).toBeCloseTo(out.initialPv, 6);
        expect(out.schedule[out.schedule.length - 1]!.endLiability).toBe(0);
      }
    });

    it('(b) sum(Finance P&L Exp) === sum(Operating P&L Exp) === n * PMT', () => {
      for (const tc of testCases) {
        const out = computeLeaseAccounting({
          ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
          ...tc,
        });
        const expectedTotal = out.leaseTerm * out.annualPayment;
        expect(out.totalFinancePnlExpense).toBeCloseTo(expectedTotal, 6);
        expect(out.totalOperatingPnlExpense).toBeCloseTo(expectedTotal, 6);
        expect(out.totalFinancePnlExpense).toBeCloseTo(out.totalOperatingPnlExpense, 6);
      }
    });

    it('(c) ROU_Op_t === Liab_t for every period t = 0..n', () => {
      for (const tc of testCases) {
        const out = computeLeaseAccounting({
          ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
          ...tc,
        });
        for (const pt of out.balanceTrajectory) {
          expect(pt.operatingRouAsset).toBeCloseTo(pt.leaseLiability, 8);
        }
        for (const row of out.schedule) {
          expect(row.endOperatingRou).toBeCloseTo(row.endLiability, 8);
        }
      }
    });

    it('(d) ROU_Fin_t < Liab_t for 1 <= t <= n-1 when r > 0 and equals cumulative P&L drag', () => {
      for (const tc of testCases) {
        const out = computeLeaseAccounting({
          ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
          ...tc,
        });
        for (const row of out.schedule) {
          if (row.year < out.leaseTerm) {
            expect(row.endFinanceRou).toBeLessThan(row.endLiability);
            expect(row.rouLiabilityWedge).toBeLessThan(0);
          } else {
            expect(row.endFinanceRou).toBe(0);
            expect(row.endLiability).toBe(0);
            expect(row.rouLiabilityWedge).toBe(0);
          }
          // Exact double-entry balance-sheet identity: (ROU_Fin - Liab) === (CumOpExp - CumFinExp)
          expect(row.rouLiabilityWedge).toBeCloseTo(
            row.cumOperatingExpense - row.cumFinanceExpense,
            6,
          );
        }
        expect(out.peakEquityWedge).toBeLessThan(0);
      }
    });

    it('(e) r -> 0 converges smoothly to PV = n * PMT with zero NaN and guards non-finite inputs', () => {
      const zeroRate = computeLeaseAccounting({
        ...DEFAULT_LEASE_ACCOUNTING_PARAMS,
        annualPayment: 100000,
        discountRate: 0,
        leaseTerm: 5,
      });
      expect(zeroRate.initialPv).toBeCloseTo(500000, 8);
      expect(zeroRate.year1PnlFrontLoadGap).toBeCloseTo(0, 8);
      expect(zeroRate.peakEquityWedge).toBeCloseTo(0, 8);
      for (const row of zeroRate.schedule) {
        expect(Number.isFinite(row.financeTotalExpense)).toBe(true);
        expect(row.financeTotalExpense).toBeCloseTo(100000, 8);
        expect(row.endFinanceRou).toBeCloseTo(row.endLiability, 8);
      }

      // Tiny positive rates near Taylor boundary (1e-12, 1e-9, 1e-7) remain continuous and finite
      for (const tinyRate of [1e-12, 1e-9, 1e-8, 1e-7]) {
        const pv = computeOrdinaryAnnuityPv(100000, tinyRate, 5);
        const gap = computeYear1FrontLoadGapPct(tinyRate, 5);
        expect(Number.isFinite(pv)).toBe(true);
        expect(pv).toBeCloseTo(500000, 0);
        expect(Number.isFinite(gap)).toBe(true);
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThan(1e-5);
      }

      // Extreme / non-finite / sub-2 term sanitization
      const malformed = computeLeaseAccounting({
        perspectiveMode: Number.NaN,
        annualPayment: Number.POSITIVE_INFINITY,
        discountRate: -0.5,
        leaseTerm: 0.4, // clamped to integer >= 2
        lessorCarryingValue: -100,
        assetFairValue: 0,
      });
      expect(malformed.leaseTerm).toBe(2);
      expect(malformed.discountRate).toBe(0);
      expect(Number.isFinite(malformed.initialPv)).toBe(true);
      expect(Number.isFinite(malformed.pvToFvRatio)).toBe(true);
      expect(malformed.schedule).toHaveLength(2);
    });
  });

  describe('Sensitivity grid and definition KaTeX integrity', () => {
    it('(f) computeLeaseSensitivityGrid returns finite 2D grid matching schedule gap at integer (r, n)', () => {
      const grid = computeLeaseSensitivityGrid(DEFAULT_LEASE_ACCOUNTING_PARAMS, 26);
      expect(grid.xValues).toHaveLength(26);
      expect(grid.yValues).toHaveLength(26);
      expect(grid.values).toHaveLength(26);
      expect(grid.values[0]).toHaveLength(26);
      expect(Number.isFinite(grid.minVal)).toBe(true);
      expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
      expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

      for (const row of grid.values) {
        for (const cell of row) {
          expect(cell).not.toBeNull();
          expect(Number.isFinite(cell!)).toBe(true);
          expect(cell!).toBeGreaterThanOrEqual(0);
        }
      }

      // Verify exact agreement between closed-form grid metric and full amortization schedule
      const proton = computeLeaseAccounting(DEFAULT_LEASE_ACCOUNTING_PARAMS);
      expect(computeYear1FrontLoadGapPct(0.1, 5)).toBeCloseTo(
        proton.year1PnlFrontLoadGapPct,
        10,
      );
    });

    it('(g) renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
      const def = leaseAccountingIfrsGaapDefinition;
      const defaults = getDefaultParams(
        def as VisualizerDefinition<LeaseAccountingParams, unknown>,
      );
      const scenarios = [
        defaults,
        ...def.presets.map((preset) =>
          canonicalizeParams(
            { ...defaults, ...preset.params } as LeaseAccountingParams,
            def.parameters,
          ),
        ),
      ];

      const paramVarKeys = new Set(def.parameters.map((p) => p.varKey));
      for (const lv of def.formulas[0]!.linkedVars) {
        expect(paramVarKeys.has(lv.varKey)).toBe(true);
      }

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
});
