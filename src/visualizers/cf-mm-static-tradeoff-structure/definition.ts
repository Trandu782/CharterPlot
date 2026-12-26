import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeMmStaticTradeoff,
  computeSolventDebtCeiling,
  DEFAULT_MM_TRADEOFF_PARAMS,
  MM_MIN_RATE_SPREAD,
  type MmStaticTradeoffOutput,
  type MmTradeoffParams,
} from '@/math/corporate-finance/mm-static-tradeoff';

function formatLatexCurrency(value: number, isMillions: boolean): string {
  if (!Number.isFinite(value)) return '\\$0';
  if (isMillions) {
    return `\\$${value.toFixed(1)}\\text{M}`;
  }
  const rounded = Math.round(value);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '{,}');
  return `${rounded < 0 ? '-' : ''}\\$${absFormatted}`;
}

export const mmStaticTradeoffDefinition: VisualizerDefinition<
  MmTradeoffParams,
  MmStaticTradeoffOutput
> = {
  id: 'cf-mm-static-tradeoff-structure',
  slug: 'mm-static-tradeoff-structure',
  schemaVersion: 1,
  title: 'Modigliani–Miller propositions and static trade-off structure',
  subtitle:
    'Trace how corporate tax shields and convex financial distress costs bend firm value and WACC across leverage regimes, discrete schedules, and the 3D (D, t) value arch.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 3,
    topicSlug: 'corporate-finance',
    topicTitle: 'Corporate Finance',
    learningModules: [{ number: 6, title: 'Capital Structure' }],
    losKeywords: [
      'Modigliani-Miller Proposition I',
      'Modigliani-Miller Proposition II',
      'interest tax shield',
      'static trade-off theory',
      'optimal capital structure',
      'costs of financial distress',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d', 'surface-3d'],
  parameters: [
    {
      id: 'viewRegime',
      label: 'Capital structure regime',
      symbolLatex: '\\text{Mode}',
      varKey: 'regime',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.viewRegime,
      options: [
        { value: 0, label: 'Static Trade-Off' },
        { value: 1, label: 'MM No Taxes' },
        { value: 2, label: 'MM With Taxes' },
        { value: 3, label: 'Boulder' },
      ],
      group: 'Regime',
    },
    {
      id: 'preTaxCashFlow',
      label: 'Pre-tax perpetual cash flow (CF)',
      symbolLatex: 'CF',
      varKey: 'cf',
      colorRole: 'neutral',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 1000,
      max: 20000,
      step: 500,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.preTaxCashFlow,
      group: 'Cash flows & rates',
    },
    {
      id: 'unleveredCost',
      label: 'Unlevered cost of capital (r₀)',
      symbolLatex: 'r_0',
      varKey: 'r0',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.05,
      max: 0.2,
      step: 0.005,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.unleveredCost,
      dynamicBounds: (curr) => ({
        min: curr.debtCost + MM_MIN_RATE_SPREAD,
        reason:
          curr.unleveredCost <= curr.debtCost + 0.01
            ? 'Kept at least 50 bps above pre-tax debt cost r_d so equity carries a positive risk premium over debt.'
            : undefined,
      }),
      group: 'Cash flows & rates',
    },
    {
      id: 'debtCost',
      label: 'Pre-tax cost of debt (r_d)',
      symbolLatex: 'r_d',
      varKey: 'rd',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.01,
      max: 0.15,
      step: 0.005,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.debtCost,
      dynamicBounds: (curr) => ({
        max: curr.unleveredCost - MM_MIN_RATE_SPREAD,
        reason:
          curr.debtCost >= curr.unleveredCost - 0.01
            ? 'Kept at least 50 bps below unlevered cost r₀ because debt has senior claim priority.'
            : undefined,
      }),
      group: 'Cash flows & rates',
    },
    {
      id: 'taxRate',
      label: 'Corporate tax rate (t)',
      symbolLatex: 't',
      varKey: 't',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.taxRate,
      group: 'Taxes & debt',
    },
    {
      id: 'debtIssued',
      label: 'Debt issued (D)',
      symbolLatex: 'D',
      varKey: 'd',
      colorRole: 'accent',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 50000,
      step: 500,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.debtIssued,
      dynamicBounds: (curr) => {
        const maxD = computeSolventDebtCeiling(curr);
        return {
          max: maxD,
          reason:
            curr.debtIssued >= maxD * 0.92
              ? 'Capped strictly below the equity-solvency boundary so E = V_L − D remains positive.'
              : undefined,
        };
      },
      group: 'Taxes & debt',
    },
    {
      id: 'distressScale',
      label: 'Distress cost scale (k)',
      symbolLatex: 'k',
      varKey: 'k',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: 0,
      max: 0.4,
      step: 0.01,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.distressScale,
      group: 'Financial distress',
    },
    {
      id: 'distressConvexity',
      label: 'Distress convexity (γ)',
      symbolLatex: '\\gamma',
      varKey: 'gamma',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 1.5,
      max: 5.0,
      step: 0.25,
      defaultValue: DEFAULT_MM_TRADEOFF_PARAMS.distressConvexity,
      group: 'Financial distress',
    },
  ],
  formulas: [
    {
      id: 'mm-prop-1-tradeoff',
      title: 'Firm value and static trade-off (MM Proposition I)',
      symbolicLatex:
        'V_L = \\frac{\\htmlData{var=cf}{CF}(1-\\htmlData{var=t}{t})}{\\htmlData{var=r0}{r_0}} + \\htmlData{var=t}{t}\\htmlData{var=d}{D} - \\htmlData{var=k}{k}\\,V_U\\!\\left(\\frac{\\htmlData{var=d}{D}}{V_U}\\right)^{\\htmlData{var=gamma}{\\gamma}}',
      substitutedLatex: (_p, r) => {
        const isBoulder = r.viewRegime === 3;
        const vuStr = formatLatexCurrency(r.vuWithTax, isBoulder);
        const tsStr = formatLatexCurrency(r.taxShield, isBoulder);
        const distStr = formatLatexCurrency(r.pvDistress, isBoulder);
        const vlStr = formatLatexCurrency(r.vlActual, isBoulder);
        return `V_L = ${vuStr} + ${tsStr} - ${distStr} = ${vlStr}`;
      },
      linkedVars: [
        { varKey: 'd', label: 'D', meaning: 'Debt issued', colorRole: 'accent' },
        { varKey: 't', label: 't', meaning: 'Corporate tax rate', colorRole: 'series-b' },
        { varKey: 'r0', label: 'r₀', meaning: 'Unlevered cost of capital', colorRole: 'series-a' },
        { varKey: 'k', label: 'k', meaning: 'Distress scale', colorRole: 'series-b' },
        { varKey: 'gamma', label: 'γ', meaning: 'Distress convexity', colorRole: 'neutral' },
        { varKey: 'cf', label: 'CF', meaning: 'Pre-tax perpetual cash flow', colorRole: 'neutral' },
      ],
    },
    {
      id: 'mm-prop-2-wacc',
      title: 'Cost of levered equity and WACC (MM Proposition II)',
      symbolicLatex:
        'r_e = \\htmlData{var=r0}{r_0} + (\\htmlData{var=r0}{r_0} - \\htmlData{var=rd}{r_d})(1 - \\htmlData{var=t}{t})\\frac{\\htmlData{var=d}{D}}{E}, \\quad r_{\\text{WACC}} = \\frac{\\htmlData{var=d}{D}}{V_L}\\htmlData{var=rd}{r_d}(1-\\htmlData{var=t}{t}) + \\frac{E}{V_L}r_e',
      substitutedLatex: (_p, r) =>
        `r_e = ${(r.unleveredCost * 100).toFixed(2)}\\% + (${((r.unleveredCost - r.debtCost) * 100).toFixed(2)}\\%)(${(1 - r.effectiveTax).toFixed(2)})(${r.deRatio.toFixed(3)}) = ${(r.re * 100).toFixed(2)}\\%, \\quad r_{\\text{WACC}} = ${(r.wacc * 100).toFixed(2)}\\%`,
      linkedVars: [
        { varKey: 'r0', label: 'r₀', meaning: 'Unlevered cost of capital', colorRole: 'series-a' },
        { varKey: 'rd', label: 'r_d', meaning: 'Pre-tax cost of debt', colorRole: 'neutral' },
        { varKey: 't', label: 't', meaning: 'Corporate tax rate', colorRole: 'series-b' },
        { varKey: 'd', label: 'D', meaning: 'Debt issued', colorRole: 'accent' },
      ],
    },
  ],
  kpis: [
    {
      id: 'firm-value-vl',
      label: 'Levered firm value (Vₗ)',
      format: 'currency',
      precision: 1,
      getValue: (r) => r.vlActual,
      getDeltaLabel: (r) => {
        const unit = r.viewRegime === 3 ? 'M' : '';
        const diff = r.netValueGain;
        const sign = diff > 0 ? '+' : diff < 0 ? '-' : '';
        return {
          text: `${sign}$${Math.abs(diff).toFixed(r.viewRegime === 3 ? 1 : 0)}${unit} vs Vᵤ`,
          tone: diff > 0.01 ? 'positive' : diff < -0.01 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'optimal-debt',
      label: 'Optimal debt (D*)',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.optimalDebt,
      getDeltaLabel: (r) => {
        if (r.viewRegime === 1) {
          return { text: 'Irrelevant without taxes', tone: 'neutral' };
        }
        if (r.viewRegime === 2) {
          return {
            text: `Tax shield +$${Math.round(r.taxShield).toLocaleString('en-US')}`,
            tone: 'positive',
          };
        }
        const unit = r.viewRegime === 3 ? 'M' : '';
        return {
          text: `Peak Vₗ* $${r.optimalFirmValue.toFixed(r.viewRegime === 3 ? 1 : 0)}${unit}`,
          tone: 'positive',
        };
      },
    },
    {
      id: 'levered-equity-cost',
      label: 'Levered equity cost (rₑ)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.re,
      getDeltaLabel: (r) => ({
        text: `D/E ${r.deRatio.toFixed(2)}x · No-tax ${(r.reNoTaxAtCurrentDe * 100).toFixed(2)}%`,
        tone: 'neutral',
      }),
    },
    {
      id: 'wacc',
      label: 'Weighted-avg cost (WACC)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.wacc,
      getDeltaLabel: (r) => {
        const deltaBps = (r.wacc - r.unleveredCost) * 10000;
        const sign = deltaBps > 0 ? '+' : '';
        return {
          text: `${sign}${deltaBps.toFixed(0)} bps vs r₀`,
          tone: deltaBps < -1 ? 'positive' : deltaBps > 1 ? 'negative' : 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'static-tradeoff-interior',
      label: 'Static Trade-Off interior optimum',
      tag: 'D* = $31,250',
      params: {
        viewRegime: 0,
        preTaxCashFlow: 5000,
        unleveredCost: 0.1,
        debtCost: 0.05,
        taxRate: 0.25,
        debtIssued: 15000,
        distressScale: 0.12,
        distressConvexity: 3.0,
      },
      intuitionNote:
        'Convex financial distress costs eventually overtake the linear interest tax shield, producing an interior optimal debt level D* where marginal tax benefit equals marginal distress cost.',
    },
    {
      id: 'gerhardt-ex2-no-tax',
      label: 'Gerhardt Ex 2 (MM No Taxes)',
      tag: 't = 0%, WACC 10%',
      params: {
        viewRegime: 1,
        preTaxCashFlow: 5000,
        unleveredCost: 0.1,
        debtCost: 0.05,
        taxRate: 0.0,
        debtIssued: 15000,
        distressScale: 0.0,
        distressConvexity: 3.0,
      },
      intuitionNote:
        'Without taxes or distress costs, issuing $15,000 of 5% debt leaves total firm value fixed at $50,000 because rₑ rises from 10.00% to 12.14%, offsetting cheaper debt weight exactly.',
    },
    {
      id: 'gerhardt-ex3-with-tax',
      label: 'Gerhardt Ex 3 (MM With Taxes)',
      tag: 't = 25%, Vₗ $41,250',
      params: {
        viewRegime: 2,
        preTaxCashFlow: 5000,
        unleveredCost: 0.1,
        debtCost: 0.05,
        taxRate: 0.25,
        debtIssued: 15000,
        distressScale: 0.0,
        distressConvexity: 3.0,
      },
      intuitionNote:
        'Adding a 25% tax rate lowers Vᵤ to $37,500 while adding a $3,750 tax shield (Vₗ = $41,250) and pulling WACC down to 9.09%, yet rₑ remains invariant at 12.14%.',
    },
    {
      id: 'boulder-discrete-schedule',
      label: 'Boulder discrete schedule (PP 1–4)',
      tag: 'D* = $20M, Vₗ* $49.5M',
      params: {
        viewRegime: 3,
        preTaxCashFlow: 6000,
        unleveredCost: 0.093333,
        debtCost: 0.055,
        taxRate: 0.3,
        debtIssued: 20000,
        distressScale: 0.12,
        distressConvexity: 3.0,
      },
      intuitionNote:
        'Across Boulder discrete debt tiers from $5M to $30M, firm value climbs to a peak of $49.5M at $20M of debt before rising distress costs erase the tax shield.',
    },
    {
      id: 'plover-pp5-tax-recap',
      label: 'Plover recapitalization (PP 5)',
      tag: 't = 20%, WACC 7.48%',
      params: {
        viewRegime: 2,
        preTaxCashFlow: 10000,
        unleveredCost: 0.08,
        debtCost: 0.045,
        taxRate: 0.2,
        debtIssued: 35000,
        distressScale: 0.0,
        distressConvexity: 3.0,
      },
      intuitionNote:
        'Scaled in thousands for a €10M pre-tax cash flow firm (Vᵤ = €100M), issuing €35M of debt at 4.5% lifts Vₗ to €107M, raises rₑ to 9.36%, and compresses WACC from 8.00% to 7.48%.',
    },
  ],
  storySteps: [
    {
      id: 'step-mm-no-tax',
      stepIndex: 1,
      title: 'Without taxes, leverage rearranges risk rather than value',
      body: 'In a frictionless market, substituting cheaper debt for equity pushes up the required return on remaining equity at the exact rate needed to hold WACC constant at r₀. Total firm value stays flat at Vᵤ regardless of D.',
      params: {
        viewRegime: 1,
        preTaxCashFlow: 5000,
        unleveredCost: 0.1,
        debtCost: 0.05,
        taxRate: 0.0,
        debtIssued: 15000,
      },
      highlightVarKey: 'r0',
    },
    {
      id: 'step-mm-tax-shield',
      stepIndex: 2,
      title: 'Tax-deductible interest creates a value wedge tD',
      body: 'Once interest expense shields taxable income, each dollar of perpetual debt adds t dollars to firm value. In the top panel, the (1 − t) factor flattens the levered equity slope and bends WACC downward.',
      params: {
        viewRegime: 2,
        preTaxCashFlow: 5000,
        unleveredCost: 0.1,
        debtCost: 0.05,
        taxRate: 0.25,
        debtIssued: 15000,
      },
      highlightVarKey: 't',
    },
    {
      id: 'step-re-invariance',
      stepIndex: 3,
      title: 'Notice how Gerhardt equity cost stays identical at 12.14%',
      body: 'Although introducing a 25% corporate tax raises D/E from 0.43x to 0.57x, multiplying by (1 − t) = 0.75 restores the exact same effective leverage factor (3/7). Levered equity cost stays unchanged while WACC drops to 9.09%.',
      params: {
        viewRegime: 2,
        preTaxCashFlow: 5000,
        unleveredCost: 0.1,
        debtCost: 0.05,
        taxRate: 0.25,
        debtIssued: 15000,
      },
      highlightVarKey: 'd',
    },
    {
      id: 'step-static-tradeoff',
      stepIndex: 4,
      title: 'Financial distress bends firm value into a humped arch',
      body: 'Direct bankruptcy expenses and indirect distress losses accelerate nonlinearly as leverage rises. Optimal debt D* sits where the slope of the distress curve matches the tax rate t, pinning the crest of Vₗ.',
      params: {
        viewRegime: 0,
        preTaxCashFlow: 5000,
        unleveredCost: 0.1,
        debtCost: 0.05,
        taxRate: 0.25,
        debtIssued: 31250,
        distressScale: 0.12,
        distressConvexity: 3.0,
      },
      highlightVarKey: 'k',
    },
    {
      id: 'step-boulder-and-surface',
      stepIndex: 5,
      title: 'Compare discrete corporate tiers and inspect the 3D arch',
      body: 'Switch to the Boulder discrete schedule to examine stepwise distress jumps peaking at D* = $20M ($49.5M firm value). Then open the Heatmap or 3D Surface tab to see how the optimal debt ridge shifts across (D, t) and meets the insolvent boundary.',
      params: {
        viewRegime: 3,
        debtIssued: 20000,
      },
      highlightVarKey: 'gamma',
    },
  ],
  compute: (params) => computeMmStaticTradeoff(params),
};
