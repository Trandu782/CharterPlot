import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeLeaseAccounting,
  DEFAULT_LEASE_ACCOUNTING_PARAMS,
  type LeaseAccountingOutput,
  type LeaseAccountingParams,
} from '@/math/fsa/lease-accounting-ifrs-gaap';

function fmtCurrencyLatex(value: number): string {
  const sign = value < 0 ? '-' : '';
  const rounded = Math.round(Math.abs(value)).toLocaleString('en-US');
  return `${sign}\\$${rounded}`;
}

export const leaseAccountingIfrsGaapDefinition: VisualizerDefinition<
  LeaseAccountingParams,
  LeaseAccountingOutput
> = {
  id: 'fsa-lease-accounting-ifrs-gaap',
  slug: 'lease-accounting-ifrs-gaap',
  schemaVersion: 1,
  title: 'Lease accounting: IFRS finance vs. US GAAP operating',
  subtitle:
    'Compare effective-interest amortization, right-of-use asset divergence, P&L front-loading crossover, CFO/CFF cash splits, and lessor profit recognition across IFRS and US GAAP.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      {
        number: 8,
        title: 'Topics in Long-Term Liabilities and Equity',
      },
    ],
    losKeywords: [
      'lease accounting',
      'IFRS finance lease',
      'US GAAP operating lease',
      'right-of-use asset',
      'lease liability amortization',
      'front-loaded lease expense',
      'CFO vs CFF reclassification',
      'lessor accounting',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'perspectiveMode',
      label: 'Reporting perspective',
      symbolLatex: '\\text{Role}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_LEASE_ACCOUNTING_PARAMS.perspectiveMode,
      options: [
        { value: 0, label: 'Lessee' },
        { value: 1, label: 'Lessor' },
      ],
      group: 'Lease terms',
    },
    {
      id: 'annualPayment',
      label: 'Annual lease payment (PMT)',
      symbolLatex: '\\text{PMT}',
      varKey: 'pmt',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 10000,
      max: 500000,
      step: 5000,
      defaultValue: DEFAULT_LEASE_ACCOUNTING_PARAMS.annualPayment,
      group: 'Lease terms',
    },
    {
      id: 'discountRate',
      label: 'Implicit / borrowing rate (r)',
      symbolLatex: 'r',
      varKey: 'rate',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.005,
      max: 0.2,
      step: 0.005,
      defaultValue: DEFAULT_LEASE_ACCOUNTING_PARAMS.discountRate,
      dynamicBounds: () => ({
        min: 0.005,
        reason:
          'Requires r >= 0.5% to observe effective-interest front-loading separation from straight-line operating expense',
      }),
      group: 'Lease terms',
    },
    {
      id: 'leaseTerm',
      label: 'Lease term (n)',
      symbolLatex: 'n',
      varKey: 'term',
      colorRole: 'series-a',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 2,
      max: 15,
      step: 1,
      defaultValue: DEFAULT_LEASE_ACCOUNTING_PARAMS.leaseTerm,
      group: 'Lease terms',
    },
    {
      id: 'assetFairValue',
      label: 'Underlying asset fair value (FV)',
      symbolLatex: '\\text{FV}',
      varKey: 'fv',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 50000,
      max: 4000000,
      step: 10000,
      defaultValue: DEFAULT_LEASE_ACCOUNTING_PARAMS.assetFairValue,
      dynamicBounds: (curr) => ({
        min: Math.max(50000, Math.round(curr.annualPayment * 0.5)),
        reason: 'Asset fair value must remain above half of a single annual lease payment',
      }),
      group: 'Classification & lessor asset',
    },
    {
      id: 'lessorCarryingValue',
      label: 'Lessor pre-lease carrying value (CV₀)',
      symbolLatex: '\\text{CV}_0',
      varKey: 'cv0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 50000,
      max: 2000000,
      step: 10000,
      defaultValue: DEFAULT_LEASE_ACCOUNTING_PARAMS.lessorCarryingValue,
      dynamicBounds: (curr) => ({
        max: Math.min(2000000, Math.max(50000, curr.assetFairValue)),
        reason: 'Pre-lease carrying value is bounded at or below underlying asset fair value',
      }),
      group: 'Classification & lessor asset',
    },
  ],
  formulas: [
    {
      id: 'lease-pv-and-expense',
      title: 'Initial recognition and Year-1 Finance vs. Operating expense',
      symbolicLatex:
        '\\text{PV}_0 = \\htmlData{var=pmt}{\\text{PMT}} \\cdot \\frac{1 - (1 + \\htmlData{var=rate}{r})^{-\\htmlData{var=term}{n}}}{\\htmlData{var=rate}{r}}, \\qquad \\text{Exp}_1^{\\text{Fin}} = \\htmlData{var=rate}{r}\\cdot \\text{PV}_0 + \\frac{\\text{PV}_0}{\\htmlData{var=term}{n}} \\;\\;\\text{vs.}\\;\\; \\text{Exp}_1^{\\text{Op}} = \\htmlData{var=pmt}{\\text{PMT}}',
      substitutedLatex: (_p, r) => {
        const pmtStr = fmtCurrencyLatex(r.annualPayment);
        const pvStr = fmtCurrencyLatex(r.initialPv);
        const rateStr = r.discountRate.toFixed(3);
        const pvFormula =
          r.discountRate < 1e-8
            ? `\\text{PV}_0 = ${r.leaseTerm} \\times ${pmtStr} = ${pvStr}`
            : `\\text{PV}_0 = ${pmtStr} \\cdot \\frac{1 - (1 + ${rateStr})^{-${r.leaseTerm}}}{${rateStr}} = ${pvStr}`;
        if (r.isLessor) {
          const intStr = fmtCurrencyLatex(r.year1Interest);
          const opProfStr = fmtCurrencyLatex(r.lessorOperatingAnnualProfit);
          return `${pvFormula}, \\qquad \\text{IntRev}_1^{\\text{Fin}} = ${intStr} \\;\\;\\text{vs.}\\;\\; \\text{NetOp}_1 = ${opProfStr}`;
        }
        const intStr = fmtCurrencyLatex(r.year1Interest);
        const amortStr = fmtCurrencyLatex(r.financeAnnualRouAmort);
        const finExpStr = fmtCurrencyLatex(r.year1FinanceTotalExpense);
        return `${pvFormula}, \\qquad \\text{Exp}_1^{\\text{Fin}} = ${intStr} + ${amortStr} = ${finExpStr} \\;\\;\\text{vs.}\\;\\; ${pmtStr}`;
      },
      linkedVars: [
        {
          varKey: 'pmt',
          label: 'PMT',
          meaning: 'Annual end-of-year lease payment',
          colorRole: 'accent',
        },
        {
          varKey: 'rate',
          label: 'r',
          meaning: 'Implicit or incremental borrowing rate',
          colorRole: 'series-b',
        },
        {
          varKey: 'term',
          label: 'n',
          meaning: 'Lease term in years',
          colorRole: 'series-a',
        },
        {
          varKey: 'fv',
          label: 'FV',
          meaning: 'Underlying asset fair value (90% finance test)',
          colorRole: 'neutral',
        },
        {
          varKey: 'cv0',
          label: 'CV₀',
          meaning: 'Lessor carrying value prior to commencement',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'lease-cash-flow-lessor',
      title: 'Lessee cash flow reclassification and Lessor upfront gain',
      symbolicLatex:
        '\\text{CFO}_1^{\\text{Fin}} = -\\htmlData{var=rate}{r}\\cdot \\text{PV}_0, \\quad \\text{CFF}_1^{\\text{Fin}} = -(\\htmlData{var=pmt}{\\text{PMT}} - \\text{Int}_1), \\qquad \\text{Gain}_0^{\\text{Lessor}} = \\text{PV}_0 - \\htmlData{var=cv0}{\\text{CV}_0}, \\quad \\frac{\\text{PV}_0}{\\htmlData{var=fv}{\\text{FV}}}',
      substitutedLatex: (_p, r) => {
        const cfoStr = fmtCurrencyLatex(-r.year1Interest);
        const cffStr = fmtCurrencyLatex(-r.year1Principal);
        const gainStr = fmtCurrencyLatex(r.lessorUpfrontGain);
        const ratioPct = (r.pvToFvRatio * 100).toFixed(1);
        if (r.isLessor) {
          const pvStr = fmtCurrencyLatex(r.initialPv);
          const cvStr = fmtCurrencyLatex(r.lessorCarryingValue);
          return `\\text{Gain}_0^{\\text{Lessor}} = ${pvStr} - ${cvStr} = ${gainStr}, \\qquad \\frac{\\text{PV}_0}{\\text{FV}} = ${ratioPct}\\%, \\qquad \\text{Depr}_{\\text{Op}} = ${fmtCurrencyLatex(r.lessorOperatingAnnualDepr)}/\\text{yr}`;
        }
        return `\\text{CFO}_1^{\\text{Fin}} = ${cfoStr}, \\quad \\text{CFF}_1^{\\text{Fin}} = ${cffStr} \\;\\;(\\text{Op: } ${fmtCurrencyLatex(-r.annualPayment)}\\text{ CFO},\\; \\$0\\text{ CFF}), \\qquad \\frac{\\text{PV}_0}{\\text{FV}} = ${ratioPct}\\%`;
      },
      linkedVars: [
        {
          varKey: 'pmt',
          label: 'PMT',
          meaning: 'Annual cash outflow split across CFO and CFF',
          colorRole: 'accent',
        },
        {
          varKey: 'rate',
          label: 'r',
          meaning: 'Effective interest rate determining CFO portion',
          colorRole: 'series-b',
        },
        {
          varKey: 'cv0',
          label: 'CV₀',
          meaning: 'Lessor derecognized PP&E carrying amount',
          colorRole: 'neutral',
        },
        {
          varKey: 'fv',
          label: 'FV',
          meaning: 'Fair value benchmark for classification test',
          colorRole: 'neutral',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'initial-lease-pv',
      label: 'Initial lease PV',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.initialPv,
      getDeltaLabel: (r) => ({
        text: `${(r.pvToFvRatio * 100).toFixed(1)}% of FV · ${r.meetsNinetyPctTest ? 'Finance (>=90%)' : 'Below 90% probe'}`,
        tone: r.meetsNinetyPctTest ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'year1-pnl-gap',
      label: 'Y1 expense gap (or Lessor gain)',
      format: 'currency',
      precision: 0,
      getValue: (r) => (r.isLessor ? r.lessorUpfrontGain : r.year1PnlFrontLoadGap),
      getDeltaLabel: (r) => {
        if (r.isLessor) {
          return {
            text: `Upfront gain at t = 0 · Total profit $${Math.round(r.lessorTotalFinanceProfit).toLocaleString('en-US')}`,
            tone: r.lessorUpfrontGain >= 0 ? 'positive' : 'negative',
          };
        }
        return {
          text: `+${(r.year1PnlFrontLoadGapPct * 100).toFixed(1)}% of PMT · Crosses Yr ${r.crossoverYear.toFixed(1)}`,
          tone: r.year1PnlFrontLoadGap > 0.5 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'year1-cfo-shift',
      label: 'Y1 CFO boost (or Fin. interest)',
      format: 'currency',
      precision: 0,
      getValue: (r) => (r.isLessor ? r.year1Interest : r.year1CfoBoost),
      getDeltaLabel: (r) => {
        if (r.isLessor) {
          return {
            text: `Fin Int Rev vs. Op Net $${Math.round(r.lessorOperatingAnnualProfit).toLocaleString('en-US')}`,
            tone: 'neutral',
          };
        }
        return {
          text: `CFF -$${Math.round(r.year1Principal).toLocaleString('en-US')} · EBITDA +$${Math.round(r.year1EbitdaBoost).toLocaleString('en-US')}`,
          tone: r.year1CfoBoost > 0 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'peak-rou-wedge',
      label: 'Peak ROU–Liability wedge',
      format: 'currency',
      precision: 0,
      getValue: (r) =>
        r.isLessor
          ? r.year1EndLiability - r.lessorOperatingYear1NetPpe
          : r.peakEquityWedge,
      getDeltaLabel: (r) => {
        if (r.isLessor) {
          return {
            text: `Y1 Fin Rec vs. Op Net PP&E ($${Math.round(r.lessorOperatingYear1NetPpe).toLocaleString('en-US')})`,
            tone: 'neutral',
          };
        }
        return {
          text: `Yr ${r.peakEquityWedgeYear} equity drag · Operating = $0`,
          tone: r.peakEquityWedge < -0.5 ? 'negative' : 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'lessee-standard-5yr',
      label: '5-year lessee baseline (10%)',
      tag: 'PV $379k · +13.7% Y1',
      params: {
        perspectiveMode: 0,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      },
      intuitionNote:
        'At 10% over 5 years, Finance lease expense starts $13,724 above Operating expense in Year 1, crosses below after Year 3, and reclassifies $62,092 of Year-1 outflow from CFO to CFF.',
    },
    {
      id: 'lessor-finance-vs-operating',
      label: 'Lessor sales-type vs. operating',
      tag: 'Gain $29k · Y1 PP&E $280k',
      params: {
        perspectiveMode: 1,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      },
      intuitionNote:
        'A Finance lessor derecognizes the $350,000 asset for a $379,079 lease receivable to book a $29,079 upfront gain plus declining interest revenue, matching total Operating profit over 5 years.',
    },
    {
      id: 'long-term-high-rate-frontload',
      label: 'Long-term high-rate lease',
      tag: '12 yrs · 12% · Heavy drag',
      params: {
        perspectiveMode: 0,
        annualPayment: 150000,
        discountRate: 0.12,
        leaseTerm: 12,
        lessorCarryingValue: 800000,
        assetFairValue: 1000000,
      },
      intuitionNote:
        'Extending maturity to 12 years at 12% steepens the effective-interest curve, widening Year-1 P&L front-loading to +25.9% of PMT and deepening the mid-lease ROU-to-Liability equity wedge.',
    },
    {
      id: 'short-low-rate-operating-probe',
      label: 'Short low-rate operating probe',
      tag: '3 yrs · 4% · PV/FV 62%',
      params: {
        perspectiveMode: 0,
        annualPayment: 100000,
        discountRate: 0.04,
        leaseTerm: 3,
        lessorCarryingValue: 300000,
        assetFairValue: 450000,
      },
      intuitionNote:
        'A short 3-year lease at 4% brings PV to 61.7% of fair value (below the 90% threshold) and shrinks Year-1 front-loading to just +3.6% of PMT as the two schedules converge.',
    },
  ],
  storySteps: [
    {
      id: 'step-front-loading-crossover',
      stepIndex: 1,
      title: 'Finance leases front-load P&L expense before crossing below Operating',
      body: 'Under IFRS (and US GAAP finance leases), combining declining effective interest with straight-line ROU amortization makes early-year total expense exceed the cash lease payment. After mid-lease, finance expense drops below the flat US GAAP operating expense so both methods sum identically to n times PMT.',
      params: {
        perspectiveMode: 0,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      },
      activeOverlays: ['pnl-crossover'],
      highlightVarKey: 'rate',
    },
    {
      id: 'step-rou-liability-wedge',
      stepIndex: 2,
      title: 'Straight-line ROU amortization opens a temporary equity drag',
      body: 'Because a Finance ROU asset amortizes in a straight line while the lease liability amortizes slowly in early years, the Finance ROU balance falls below the liability from Year 1 through Year n minus 1. Under US GAAP operating leases, ROU amortization is plugged to match principal repayment, keeping ROU equal to the liability throughout.',
      params: {
        perspectiveMode: 0,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      },
      activeOverlays: ['rou-wedge'],
      highlightVarKey: 'term',
    },
    {
      id: 'step-cfo-cff-reclassification',
      stepIndex: 3,
      title: 'Identical total cash outflow splits differently across CFO and CFF',
      body: 'Both standards record the exact same total cash outflow of minus PMT each year, but a Finance lease places only interest inside CFO and classifies principal repayment inside CFF. That reclassification boosts Finance lessee CFO, cash flow per share, EBIT, and EBITDA relative to a US GAAP operating lease.',
      params: {
        perspectiveMode: 0,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      },
      activeOverlays: ['cash-split'],
      highlightVarKey: 'pmt',
    },
    {
      id: 'step-lessor-profit-timing',
      stepIndex: 4,
      title: 'Lessor classification shifts profit timing without changing total profit',
      body: 'Switching to the Lessor perspective contrasts a Finance lessor—which books an immediate gain of PV minus carrying value at commencement followed by declining interest revenue—against an Operating lessor retaining PP&E and recognizing steady rental revenue minus depreciation. Cumulative profit equals n times PMT minus CV₀ under both methods.',
      params: {
        perspectiveMode: 1,
        annualPayment: 100000,
        discountRate: 0.1,
        leaseTerm: 5,
        lessorCarryingValue: 350000,
        assetFairValue: 400000,
      },
      activeOverlays: ['pnl-crossover'],
      highlightVarKey: 'cv0',
    },
  ],
  compute: (params) => computeLeaseAccounting(params),
};
