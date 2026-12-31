import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeDeferredTax,
  DEFAULT_DEFERRED_TAX_PARAMS,
  type DeferredTaxOutput,
  type DeferredTaxParams,
} from '@/math/fsa/deferred-tax-rate-bridge';

function fmtCurrency(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(Math.round(safe)).toLocaleString('en-US')}`;
}

function fmtPct(val: number, decimals = 1): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `${(safe * 100).toFixed(decimals)}\\%`;
}

export const deferredTaxRateBridgeDefinition: VisualizerDefinition<
  DeferredTaxParams,
  DeferredTaxOutput
> = {
  id: 'fsa-deferred-tax-rate-bridge',
  slug: 'deferred-tax-rate-bridge',
  schemaVersion: 1,
  title: 'Deferred tax balances, rate-change shock, and ETR reconciliation',
  subtitle:
    'Trace temporary-difference DTL and DTA humps across book and tax lives, model enacted tax-rate revaluations and valuation allowances, and reconcile statutory to effective and cash tax rates.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      {
        number: 9,
        title: 'Analysis of Income Taxes',
      },
      {
        number: 10,
        title: 'Financial Reporting Quality',
      },
    ],
    losKeywords: [
      'deferred tax liability',
      'deferred tax asset',
      'valuation allowance',
      'enacted tax rate change',
      'effective tax rate',
      'cash tax rate',
      'tax rate reconciliation',
      'temporary difference',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Analysis view',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.mode,
      options: [
        { value: 0, label: 'DTL/DTA Hump' },
        { value: 1, label: 'Multi-J ETR' },
        { value: 2, label: 'Rate & VA Shock' },
        { value: 3, label: 'ETR Waterfall' },
      ],
      group: 'View',
    },
    {
      id: 'assetCost',
      label: 'Depreciable asset cost',
      symbolLatex: 'C',
      varKey: 'cost',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 5000,
      max: 100000,
      step: 1000,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.assetCost,
      group: 'Asset & timing',
    },
    {
      id: 'acctLife',
      label: 'Accounting useful life',
      symbolLatex: 'L_a',
      varKey: 'acctLife',
      colorRole: 'accent',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 3,
      max: 15,
      step: 1,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.acctLife,
      group: 'Asset & timing',
    },
    {
      id: 'taxLife',
      label: 'Tax depreciation life',
      symbolLatex: 'L_t',
      varKey: 'taxLife',
      colorRole: 'series-b',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 2,
      max: 15,
      step: 1,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.taxLife,
      group: 'Asset & timing',
    },
    {
      id: 'taxRateInitial',
      label: 'Initial enacted tax rate',
      symbolLatex: '\\tau_0',
      varKey: 'taxRateInitial',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.05,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.taxRateInitial,
      group: 'Tax rates & allowance',
    },
    {
      id: 'taxRateNew',
      label: 'Enacted rate from Year 3',
      symbolLatex: '\\tau_{\\text{new}}',
      varKey: 'taxRateNew',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.05,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.taxRateNew,
      group: 'Tax rates & allowance',
    },
    {
      id: 'vaFraction',
      label: 'DTA valuation allowance',
      symbolLatex: '\\text{VA}\\%',
      varKey: 'vaFraction',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 1,
      step: 0.05,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.vaFraction,
      group: 'Tax rates & allowance',
    },
    {
      id: 'pbtA',
      label: 'Country A pre-tax income',
      symbolLatex: '\\text{PBT}_A',
      varKey: 'pbtA',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 50,
      max: 500,
      step: 10,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.pbtA,
      group: 'Multi-jurisdiction',
    },
    {
      id: 'rateA',
      label: 'Country A statutory rate',
      symbolLatex: '\\tau_A',
      varKey: 'rateA',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.05,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.rateA,
      group: 'Multi-jurisdiction',
    },
    {
      id: 'pbtB',
      label: 'Country B initial pre-tax income',
      symbolLatex: '\\text{PBT}_B',
      varKey: 'pbtB',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 50,
      max: 500,
      step: 10,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.pbtB,
      group: 'Multi-jurisdiction',
    },
    {
      id: 'rateB',
      label: 'Country B statutory rate',
      symbolLatex: '\\tau_B',
      varKey: 'rateB',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.05,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.rateB,
      group: 'Multi-jurisdiction',
    },
    {
      id: 'growthB',
      label: 'Country B growth rate',
      symbolLatex: 'g_B',
      varKey: 'growthB',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.05,
      max: 0.3,
      step: 0.01,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.growthB,
      group: 'Multi-jurisdiction',
    },
    {
      id: 'deferralFractionB',
      label: 'Country B rolling tax deferral',
      symbolLatex: 'd_B',
      varKey: 'deferralFractionB',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.8,
      step: 0.05,
      defaultValue: DEFAULT_DEFERRED_TAX_PARAMS.deferralFractionB,
      group: 'Multi-jurisdiction',
    },
  ],
  formulas: [
    {
      id: 'income-tax-expense-identity',
      title: 'Income tax expense and deferred tax balance identity',
      symbolicLatex:
        '\\text{Tax Expense} = \\text{Taxes Payable} + \\Delta\\text{DTL} - \\Delta\\text{Net DTA}, \\qquad \\text{DTL/DTA} = \\bigl|\\text{CA}(\\htmlData{var=cost}{C},\\htmlData{var=acctLife}{L_a}) - \\text{TB}(\\htmlData{var=cost}{C},\\htmlData{var=taxLife}{L_t})\\bigr| \\cdot \\htmlData{var=taxRateNew}{\\tau_{\\text{new}}} \\cdot (1 - \\htmlData{var=vaFraction}{\\text{VA}\\%})',
      substitutedLatex: (_p, r) => {
        const y3 = r.year3;
        const pay = fmtCurrency(y3.taxesPayable);
        const dDtl = fmtCurrency(y3.deltaDtl);
        const dDta = fmtCurrency(y3.deltaDta);
        const exp = fmtCurrency(y3.incomeTaxExpense);
        const tauNew = fmtPct(r.taxRateNew);
        const td = fmtCurrency(y3.tempDiff);
        return `\\text{Y3: } ${exp} = ${pay} + (${dDtl}) - (${dDta}), \\qquad \\text{CA}-\\text{TB}=${td},\\; \\tau_{\\text{new}}=${tauNew}`;
      },
      linkedVars: [
        {
          varKey: 'acctLife',
          label: 'Lₐ',
          meaning: 'Accounting straight-line useful life (book carrying amount)',
          colorRole: 'accent',
        },
        {
          varKey: 'taxLife',
          label: 'Lₜ',
          meaning: 'Tax straight-line depreciation life (tax base)',
          colorRole: 'series-b',
        },
        {
          varKey: 'taxRateNew',
          label: 'τ_new',
          meaning: 'Enacted corporate tax rate applied from Year 3',
          colorRole: 'accent',
        },
        {
          varKey: 'vaFraction',
          label: 'VA%',
          meaning: 'Valuation allowance fraction reducing gross DTA',
          colorRole: 'series-b',
        },
        {
          varKey: 'cost',
          label: 'C',
          meaning: 'Initial depreciable asset cost',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'multi-jurisdiction-etr',
      title: 'Multi-jurisdiction weighted ETR and rolling cash tax',
      symbolicLatex:
        '\\text{ETR}_t = \\frac{\\htmlData{var=pbtA}{\\text{PBT}_A}\\,\\htmlData{var=rateA}{\\tau_A} + \\htmlData{var=pbtB}{\\text{PBT}_B}(1+\\htmlData{var=growthB}{g_B})^t\\,\\htmlData{var=rateB}{\\tau_B}}{\\htmlData{var=pbtA}{\\text{PBT}_A} + \\htmlData{var=pbtB}{\\text{PBT}_B}(1+\\htmlData{var=growthB}{g_B})^t}, \\qquad \\text{Cash Tax}_{B,t} = \\text{Tax}_{B,t}(1 - \\htmlData{var=deferralFractionB}{d_B}) + \\text{Def}_{B,t-1}',
      substitutedLatex: (_p, r) => {
        const y0 = r.multiJurisdictionY0;
        const y3 = r.multiJurisdictionY3;
        return `\\text{Y0 ETR } ${fmtPct(y0.etr)} \\to \\text{Y3 ETR } ${fmtPct(y3.etr)}, \\qquad \\text{Y3 Cash Tax } ${fmtPct(y3.cashTaxRateOngoingB)}`;
      },
      linkedVars: [
        {
          varKey: 'pbtA',
          label: 'PBT_A',
          meaning: 'Country A pre-tax income (0% growth)',
          colorRole: 'neutral',
        },
        {
          varKey: 'rateA',
          label: 'τ_A',
          meaning: 'Country A statutory tax rate',
          colorRole: 'series-b',
        },
        {
          varKey: 'pbtB',
          label: 'PBT_B',
          meaning: 'Country B initial pre-tax income',
          colorRole: 'neutral',
        },
        {
          varKey: 'rateB',
          label: 'τ_B',
          meaning: 'Country B statutory tax rate',
          colorRole: 'series-a',
        },
        {
          varKey: 'growthB',
          label: 'g_B',
          meaning: 'Country B annual pre-tax income growth',
          colorRole: 'accent',
        },
        {
          varKey: 'deferralFractionB',
          label: 'd_B',
          meaning: 'Rolling 1-year deferral fraction in Country B',
          colorRole: 'series-a',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'year3-net-deferred-tax',
      label: 'Year-3 net deferred tax (DTL − DTA)',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.year3.netDeferredTax,
      getDeltaLabel: (r) => {
        if (r.regime === 'dtl') {
          return {
            text: `DTL peaks Yr ${r.peakYear} · reverses to $0 at Yr ${r.horizonYears}`,
            tone: 'neutral',
          };
        }
        if (r.regime === 'dta') {
          return {
            text: `Net DTA after ${(r.vaFraction * 100).toFixed(0)}% VA`,
            tone: r.vaFraction > 0 ? 'negative' : 'positive',
          };
        }
        return { text: 'No timing difference', tone: 'neutral' };
      },
    },
    {
      id: 'year3-tax-expense',
      label: 'Year-3 income tax expense',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.year3.incomeTaxExpense,
      getDeltaLabel: (r) => {
        const shock = r.rateShock.revaluationShock;
        if (Math.abs(shock) > 0.5) {
          return {
            text: `Reval shock ${shock >= 0 ? '+' : '-'}$${Math.abs(Math.round(shock)).toLocaleString('en-US')}`,
            tone: shock > 0 ? 'negative' : 'positive',
          };
        }
        return {
          text: `Payable $${Math.round(r.year3.taxesPayable).toLocaleString('en-US')} · ETR ${(r.year3.etr * 100).toFixed(1)}%`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'multi-j-etr-y3',
      label: 'Year-3 multi-jurisdiction ETR',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.multiJurisdictionY3.etr,
      getDeltaLabel: (r) => ({
        text: `Cash tax ${(r.multiJurisdictionY3.cashTaxRateOngoingB * 100).toFixed(1)}% · Y0 ${(r.multiJurisdictionY0.etr * 100).toFixed(1)}%`,
        tone: r.multiJurisdictionY3.etr < r.multiJurisdictionY0.etr ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'recon-effective-rate',
      label: 'Reconciled effective rate (J&J)',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.activeEffectiveRate,
      getDeltaLabel: (r) => ({
        text: `From ${(r.activeStatutoryRate * 100).toFixed(1)}% statutory rate`,
        tone: r.activeEffectiveRate < r.activeStatutoryRate ? 'positive' : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'reston-dtl-hump',
      label: 'Reston Partners DTL hump',
      tag: 'LM 9 Ex. 3 · DTL',
      params: {
        mode: 0,
        assetCost: 20000,
        acctLife: 10,
        taxLife: 7,
        taxRateInitial: 0.3,
        taxRateNew: 0.3,
        vaFraction: 0,
      },
      intuitionNote:
        'Accelerated tax depreciation (7 yrs vs. 10 yrs accounting) creates a DTL rising from $257 in Year 1 to $771 in Year 3, peaking at Year 7 and reversing smoothly to $0 at Year 10.',
    },
    {
      id: 'abc-multi-jurisdiction',
      label: 'Multi-jurisdiction ETR drift',
      tag: 'LM 9 Ex. 4 · ABC',
      params: {
        mode: 1,
        pbtA: 100,
        rateA: 0.4,
        pbtB: 100,
        rateB: 0.1,
        growthB: 0.15,
        deferralFractionB: 0.5,
      },
      intuitionNote:
        'When low-tax Country B (10%) grows at 15% while high-tax Country A (40%) stays flat, the combined ETR drifts from 25% to 22% by Year 3 while rolling deferrals keep cash taxes below ETR.',
    },
    {
      id: 'enacted-rate-cut-va',
      label: 'Rate cut & DTA valuation allowance',
      tag: 'LM 9 & 10 · VA',
      params: {
        mode: 2,
        assetCost: 20000,
        acctLife: 7,
        taxLife: 10,
        taxRateInitial: 0.3,
        taxRateNew: 0.21,
        vaFraction: 0.9,
      },
      intuitionNote:
        'Cutting the enacted rate from 30% to 21% writes down existing DTAs and triggers a one-time tax expense hit, while a 90% valuation allowance leaves only 10% of gross DTA on the balance sheet.',
    },
    {
      id: 'jnj-rate-waterfall',
      label: 'Statutory-to-ETR waterfall',
      tag: 'LM 9 Ex. 5 · J&J',
      params: {
        mode: 3,
        taxRateInitial: 0.3,
        taxRateNew: 0.3,
        vaFraction: 0,
      },
      intuitionNote:
        'International rate differentials (−16.4%) partially offset by US tax on foreign earnings (+6.7%) explain most of the gap from the 21.0% US statutory rate down to an 8.3% effective rate.',
    },
  ],
  storySteps: [
    {
      id: 'step-dtl-hump',
      stepIndex: 1,
      title: 'Why a single asset creates a DTL hump that reverses to zero',
      body: 'When tax depreciation runs faster than book depreciation, carrying amount exceeds tax base and generates a deferred tax liability. For a single asset the DTL climbs until the tax life ends at Year 7, then reverses down to zero at Year 10 as accounting depreciation catches up.',
      params: {
        mode: 0,
        assetCost: 20000,
        acctLife: 10,
        taxLife: 7,
        taxRateInitial: 0.3,
        taxRateNew: 0.3,
        vaFraction: 0,
      },
      highlightVarKey: 'taxLife',
    },
    {
      id: 'step-multi-jurisdiction-drift',
      stepIndex: 2,
      title: 'Growth in low-tax regions pulls ETR and cash tax apart',
      body: 'In a multi-jurisdiction business, the consolidated effective tax rate is a profit-weighted average rather than a simple mean. As Country B expands at 15%, the ETR glides smoothly toward 10%, and an ongoing rolling deferral keeps the cash tax rate persistently beneath the accounting ETR.',
      params: {
        mode: 1,
        pbtA: 100,
        rateA: 0.4,
        pbtB: 100,
        rateB: 0.1,
        growthB: 0.15,
        deferralFractionB: 0.5,
      },
      highlightVarKey: 'growthB',
    },
    {
      id: 'step-rate-change-shock',
      stepIndex: 3,
      title: 'Enacted rate changes revalue the entire temporary difference at once',
      body: 'Under the liability method, an enacted change in the corporate tax rate immediately remeasures the beginning DTL or DTA balance. That one-time revaluation flows directly through Income Tax Expense, disconnecting the enactment-year ETR from the new statutory rate.',
      params: {
        mode: 2,
        assetCost: 20000,
        acctLife: 10,
        taxLife: 7,
        taxRateInitial: 0.3,
        taxRateNew: 0.21,
        vaFraction: 0,
      },
      highlightVarKey: 'taxRateNew',
    },
    {
      id: 'step-statutory-waterfall',
      stepIndex: 4,
      title: 'Reconcile the statutory rate to the reported effective tax rate',
      body: 'Tax footnote reconciliations bridge the home-country statutory rate to the effective rate actually booked on the income statement. Separating permanent items and foreign rate mix from one-off credits helps analysts project sustainable future tax expense.',
      params: {
        mode: 3,
        taxRateInitial: 0.3,
        taxRateNew: 0.3,
        vaFraction: 0,
      },
      highlightVarKey: 'vaFraction',
    },
  ],
  compute: (params) => computeDeferredTax(params),
};
