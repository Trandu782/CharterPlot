import katex from 'katex';
import { describe, expect, it } from 'vitest';
import {
  ACME_BASELINE_CONSTANTS,
  DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
  computeCashFlowBridge,
  computeCommonSizeCashFlow,
  computeDividendsPaid,
  computeEquipmentSaleProceeds,
  type CashFlowBridgeParams,
} from './cash-flow-bridge-fcf';
import { cashFlowBridgeFcfDefinition } from '@/visualizers/fsa-cash-flow-bridge-fcf/definition';

function assertValidKatex(latex: string) {
  expect(() =>
    katex.renderToString(latex, {
      displayMode: true,
      throwOnError: true,
      strict: 'ignore',
      trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
    }),
  ).not.toThrow();
}

describe('cash-flow-bridge-fcf (2027 CFA L1 V4 LM 4 & LM 5)', () => {
  it('verifies Acme Corporation 2018 running case (Direct === Indirect === 2,606, CFI -538, CFF -2,220, FCFF 2,238, FCFE 1,568)', () => {
    // 2027 CFA Level I Volume 4, LM 4 Ex. 11-32 & LM 5 Ex. 3, 5, 7, 8
    // Uses exact implied tax rate 1,139 / 3,349 = 0.3401015...
    const out = computeCashFlowBridge({
      ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
      taxRate: ACME_BASELINE_CONSTANTS.exactTaxRate,
    });

    // Direct method components
    expect(out.direct.cashFromCustomers).toBeCloseTo(23543, 6);
    expect(out.direct.cashPaidToSuppliers).toBeCloseTo(11900, 6);
    expect(out.direct.cashPaidToEmployees).toBeCloseTo(4113, 6);
    expect(out.direct.cashPaidForOtherOpEx).toBeCloseTo(3532, 6);
    expect(out.direct.cashPaidForInterest).toBeCloseTo(258, 6);
    expect(out.direct.cashPaidForTaxes).toBeCloseTo(1134, 6);
    expect(out.direct.cfoReported).toBeCloseTo(2606, 6);

    // Indirect method reconciliation & exact parity
    expect(out.netIncome).toBeCloseTo(2210, 6);
    expect(out.operatingIncome).toBeCloseTo(3390, 6);
    expect(out.ebt).toBeCloseTo(3349, 6);
    expect(out.indirect.cfoReported).toBeCloseTo(2606, 6);
    expect(out.parityGap).toBeCloseTo(0, 10);

    // CFI and corrected CFF (Appendix erratum: -(500 + 600 + 1120) = -2,220, NOT PDF typo -2,120)
    expect(out.cfi).toBeCloseTo(-538, 6);
    expect(out.cffReported).toBeCloseTo(-2220, 6);
    expect(computeDividendsPaid(2876, 2210, 3966)).toBe(1120);
    expect(out.netChangeInCash).toBeCloseTo(-152, 6);

    // Free Cash Flow (LM 5 Ex. 7 & 8)
    expect(out.fcf.fcffFromNi).toBeCloseTo(out.fcf.fcffFromCfo, 8);
    expect(Math.round(out.fcf.fcffFromCfo)).toBe(2238);
    expect(out.fcf.fcfe).toBeCloseTo(1568, 6);

    // Common-size % accrual net revenue (23,598) per Appendix erratum
    expect(out.commonSize.cfoPct * 100).toBeCloseTo(11.04, 2);
    expect(out.commonSize.cfiPct * 100).toBeCloseTo(-2.28, 2);
    expect(out.commonSize.cffPct * 100).toBeCloseTo(-9.41, 2);
    expect(out.commonSize.netChangeInCashPct * 100).toBeCloseTo(-0.64, 2);

    // Earnings quality check
    expect(out.ratios.cfoToNi).toBeCloseTo(2606 / 2210, 6);
    expect(out.qualityStatus).toBe('strong');
  });

  it('verifies LM 4 CFI Q1 & Q2 — Copper Inc. ($16M) and Silverago Inc. ($1M) plus Acme equipment sale ($762)', () => {
    // Copper Inc.: Gain 12M, Depr 8M, CapEx 15M, Eq 100->109, AD 30->36 -> Proceeds $16M
    const copper = computeEquipmentSaleProceeds({
      begEquip: 100,
      capex: 15,
      endEquip: 109,
      begAccumDepr: 30,
      depreciationExpense: 8,
      endAccumDepr: 36,
      gainOrLoss: 12,
    });
    expect(copper.costSold).toBe(6);
    expect(copper.accumDeprSold).toBe(2);
    expect(copper.bookValueSold).toBe(4);
    expect(copper.cashProceeds).toBe(16);

    // Silverago Inc.: Loss 2M, Depr 8M, CapEx 10M, Eq 100->105, AD 40->46 -> Proceeds $1M
    const silverago = computeEquipmentSaleProceeds({
      begEquip: 100,
      capex: 10,
      endEquip: 105,
      begAccumDepr: 40,
      depreciationExpense: 8,
      endAccumDepr: 46,
      gainOrLoss: -2,
    });
    expect(silverago.costSold).toBe(5);
    expect(silverago.accumDeprSold).toBe(2);
    expect(silverago.bookValueSold).toBe(3);
    expect(silverago.cashProceeds).toBe(1);

    // Acme sale proceeds check: BV 557 + Gain 205 = 762
    const acmeSale = computeEquipmentSaleProceeds({
      begEquip: 1057,
      capex: 1300,
      endEquip: 1300,
      begAccumDepr: 500,
      depreciationExpense: 1052,
      endAccumDepr: 1052,
      gainOrLoss: 205,
    });
    expect(acmeSale.bookValueSold).toBe(557);
    expect(acmeSale.cashProceeds).toBe(762);
  });

  it('proves IFRS vs. US GAAP interest reclassification shifts CFO & CFF while leaving FCFF, FCFE, and interest coverage invariant', () => {
    const gaap = computeCashFlowBridge({
      ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
      ifrsInterestInCff: 0,
    });
    const ifrs = computeCashFlowBridge({
      ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
      ifrsInterestInCff: 1,
    });

    // CFO increases by exact cash interest paid; CFF decreases by exact amount
    expect(ifrs.indirect.cfoReported - gaap.indirect.cfoReported).toBeCloseTo(
      DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cashInterestPaid,
      8,
    );
    expect(ifrs.direct.cfoReported).toBeCloseTo(ifrs.indirect.cfoReported, 8);
    expect(ifrs.cffReported - gaap.cffReported).toBeCloseTo(
      -DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cashInterestPaid,
      8,
    );
    expect(ifrs.netChangeInCash).toBeCloseTo(gaap.netChangeInCash, 8);

    // FCFF, FCFE, and cash interest coverage are strictly invariant
    expect(ifrs.fcf.fcffFromCfo).toBeCloseTo(gaap.fcf.fcffFromCfo, 8);
    expect(ifrs.fcf.fcffFromNi).toBeCloseTo(gaap.fcf.fcffFromNi, 8);
    expect(ifrs.fcf.fcffFromCfo).toBeCloseTo(ifrs.fcf.fcffFromNi, 8);
    expect(ifrs.fcf.fcfe).toBeCloseTo(gaap.fcf.fcfe, 8);
    expect(ifrs.ratios.interestCoverage).toBeCloseTo(gaap.ratios.interestCoverage, 8);

    // IFRS classification inflates CFO/NI ratio visually
    expect(ifrs.ratios.cfoToNi).toBeGreaterThan(gaap.ratios.cfoToNi);
  });

  it('flags AP stretching and weak accrual-heavy earnings quality (LM 10 integration)', () => {
    const apStretched = computeCashFlowBridge({
      ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
      deltaAP: 1800,
    });
    expect(apStretched.apStretchFlag).toBe(true);
    expect(apStretched.qualityStatus).toBe('ap-stretched');
    expect(apStretched.indirect.cfoReported).toBeGreaterThan(
      computeCashFlowBridge(DEFAULT_CASH_FLOW_BRIDGE_PARAMS).indirect.cfoReported,
    );

    const weakQuality = computeCashFlowBridge({
      ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
      deltaAR: 1500,
      deltaInventory: 1200,
      deltaAP: -200,
    });
    expect(weakQuality.ratios.cfoToNi).toBeLessThan(0.85);
    expect(weakQuality.qualityStatus).toBe('weak');
  });

  it('maintains Direct-Indirect parity and guards non-finite or zero-denominator inputs', () => {
    const safe = computeCashFlowBridge({
      viewMode: 99,
      ifrsInterestInCff: -3,
      revenue: Number.NaN,
      cogs: Number.POSITIVE_INFINITY,
      depreciation: -50,
      gainOnSale: Number.NaN,
      taxRate: 1.5,
      deltaAR: Number.NaN,
      deltaInventory: Number.NEGATIVE_INFINITY,
      deltaAP: Number.NaN,
      netCapex: -100,
      cashInterestPaid: -20,
      netBorrowing: Number.NaN,
    });
    expect(safe.viewMode).toBe(2);
    expect(safe.isIfrsInterestInCff).toBe(false);
    expect(safe.params.taxRate).toBe(0.75);
    expect(safe.params.depreciation).toBe(0);
    expect(safe.params.netCapex).toBe(0);
    expect(safe.parityGap).toBeCloseTo(0, 10);
    expect(Number.isFinite(safe.ratios.cfoToNi)).toBe(true);

    const zeroRev = computeCommonSizeCashFlow(100, -20, -30, 0);
    expect(zeroRev.cfoPct).toBe(0);
    expect(zeroRev.netChangeInCashPct).toBe(0);

    // Depreciation tax shield intuition: +100 depr increases CFO by t * 100
    const base = computeCashFlowBridge(DEFAULT_CASH_FLOW_BRIDGE_PARAMS);
    const higherDepr = computeCashFlowBridge({
      ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
      depreciation: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.depreciation + 100,
    });
    expect(higherDepr.indirect.cfoReported - base.indirect.cfoReported).toBeCloseTo(
      100 * DEFAULT_CASH_FLOW_BRIDGE_PARAMS.taxRate,
      6,
    );
  });

  it('renders valid KaTeX for all formulas across defaults and every preset and keeps linkedVars aligned', () => {
    const def = cashFlowBridgeFcfDefinition;
    expect(def.id).toBe('fsa-cash-flow-bridge-fcf');
    expect(def.slug).toBe('cash-flow-bridge-fcf');
    expect(def.supportedViews).toEqual(['primary-2d']);
    expect(def.presets.length).toBeGreaterThanOrEqual(4);
    expect(def.storySteps.length).toBe(4);
    expect(def.kpis.length).toBe(4);

    // Check \htmlData{var=...} keys match formulas[0].linkedVars
    const f0 = def.formulas[0]!;
    const htmlVars = [...f0.symbolicLatex.matchAll(/\\htmlData\{var=([^}]+)\}/g)].map((m) => m[1]);
    for (const v of f0.linkedVars) {
      expect(htmlVars).toContain(v.varKey);
    }

    const scenarios: CashFlowBridgeParams[] = [
      DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
      ...def.presets.map(
        (p) => ({ ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS, ...p.params }) as CashFlowBridgeParams,
      ),
    ];

    for (const formula of def.formulas) {
      assertValidKatex(formula.symbolicLatex);
      for (const params of scenarios) {
        const computed = def.compute(params);
        const sub = formula.substitutedLatex(params, computed);
        expect(sub).not.toContain('NaN');
        expect(sub).not.toContain('Infinity');
        assertValidKatex(sub);
      }
    }
  });
});
