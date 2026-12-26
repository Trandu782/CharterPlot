import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_WACC_LEVERAGE_PARAMS,
  computeWaccLeverage,
  type WaccLeverageOutput,
  type WaccLeverageParams,
} from '@/math/corporate-finance/wacc-leverage';

function fmtPct(val: number, precision = 2): string {
  if (!Number.isFinite(val)) return '0.00\\%';
  return `${(val * 100).toFixed(precision)}\\%`;
}

export const waccLeverageDefinition: VisualizerDefinition<
  WaccLeverageParams,
  WaccLeverageOutput
> = {
  id: 'cf-wacc-operating-financial-leverage',
  slug: 'wacc-operating-financial-leverage',
  schemaVersion: 1,
  title: 'WACC, operating leverage, and financial leverage',
  subtitle:
    'Decompose weighted-average cost of capital into after-tax debt and tax-shield savings, compare book versus market weights, and stress-test ROE and interest coverage across revenue shocks.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 3,
    topicSlug: 'corporate-finance',
    topicTitle: 'Corporate Finance',
    learningModules: [{ number: 6, title: 'Capital Structure' }],
    losKeywords: [
      'WACC',
      'after-tax cost of debt',
      'tax shield',
      'book vs market weights',
      'target debt-to-equity ratio',
      'operating leverage',
      'financial leverage',
      'interest coverage ratio',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'leverageMode',
      label: 'Shock comparison mode',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.leverageMode,
      options: [
        { value: 0, label: 'Operating (FC+ vs FC−)' },
        { value: 1, label: 'Financial (A vs B)' },
      ],
      group: 'View mode',
    },
    {
      id: 'debtWeight',
      label: 'Debt weight',
      symbolLatex: 'w_d',
      varKey: 'wd',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0,
      max: 0.85,
      step: 0.01,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.debtWeight,
      group: 'Capital structure & WACC',
    },
    {
      id: 'preTaxDebtCost',
      label: 'Pre-tax cost of debt',
      symbolLatex: 'r_d',
      varKey: 'rd',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.01,
      max: 0.2,
      step: 0.005,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.preTaxDebtCost,
      group: 'Capital structure & WACC',
    },
    {
      id: 'equityCost',
      label: 'Cost of equity',
      symbolLatex: 'r_e',
      varKey: 're',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.04,
      max: 0.25,
      step: 0.005,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.equityCost,
      group: 'Capital structure & WACC',
    },
    {
      id: 'taxRate',
      label: 'Marginal tax rate',
      symbolLatex: 't',
      varKey: 't',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.taxRate,
      group: 'Capital structure & WACC',
    },
    {
      id: 'sharePrice',
      label: 'Company X share price',
      symbolLatex: 'P',
      varKey: 'price',
      colorRole: 'neutral',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 5,
      max: 60,
      step: 1,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.sharePrice,
      group: 'Market weights probe',
    },
    {
      id: 'operatingLeverage',
      label: 'Operating leverage (FC / TC)',
      symbolLatex: '\\text{OL}',
      varKey: 'ol',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0,
      max: 0.9,
      step: 0.01,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.operatingLeverage,
      group: 'Cost structure & shock',
    },
    {
      id: 'baseSales',
      label: 'Base sales',
      symbolLatex: 'S_0',
      varKey: 'sales',
      colorRole: 'neutral',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 50,
      max: 300,
      step: 10,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.baseSales,
      group: 'Cost structure & shock',
    },
    {
      id: 'baseTotalCosts',
      label: 'Base total costs',
      symbolLatex: 'TC_0',
      varKey: 'tc',
      colorRole: 'neutral',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 20,
      max: 250,
      step: 10,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.baseTotalCosts,
      dynamicBounds: (current) => ({
        max: Math.max(20, Math.min(250, current.baseSales - 5)),
        reason: 'Total costs remain below base sales to preserve positive base EBIT.',
      }),
      group: 'Cost structure & shock',
    },
    {
      id: 'salesShock',
      label: 'Sales / EBIT shock',
      symbolLatex: '\\Delta S',
      varKey: 'shock',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.5,
      max: 0.5,
      step: 0.05,
      defaultValue: DEFAULT_WACC_LEVERAGE_PARAMS.salesShock,
      group: 'Cost structure & shock',
    },
  ],
  formulas: [
    {
      id: 'wacc-tax-shield',
      title: 'Weighted-average cost of capital with interest tax shield',
      symbolicLatex:
        '\\text{WACC} = (1 - \\htmlData{var=t}{t})\\,\\htmlData{var=rd}{r_d}\\,\\htmlData{var=wd}{w_d} + \\htmlData{var=re}{r_e}\\,(1 - \\htmlData{var=wd}{w_d})',
      substitutedLatex: (_params, out) => {
        const oneMinusT = (1 - out.taxRate).toFixed(2);
        return `\\text{WACC} = (${oneMinusT})(${fmtPct(out.preTaxDebtCost, 1)})(${out.debtWeight.toFixed(2)}) + (${fmtPct(out.equityCost, 1)})(${out.equityWeight.toFixed(2)}) = ${fmtPct(out.wacc, 2)}`;
      },
      linkedVars: [
        {
          varKey: 'wd',
          label: 'w_d',
          meaning: 'Debt weight in total capital',
          colorRole: 'accent',
        },
        {
          varKey: 'rd',
          label: 'r_d',
          meaning: 'Pre-tax cost of debt',
          colorRole: 'series-a',
        },
        {
          varKey: 're',
          label: 'r_e',
          meaning: 'Cost of equity capital',
          colorRole: 'series-b',
        },
        {
          varKey: 't',
          label: 't',
          meaning: 'Marginal corporate tax rate',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'leverage-icr',
      title: 'Operating leverage and interest coverage ratio',
      symbolicLatex:
        '\\htmlData{var=ol}{\\text{OL}} = \\frac{\\text{FC}}{\\htmlData{var=tc}{TC_0}}, \\quad \\text{ICR} = \\frac{\\text{EBIT}(\\htmlData{var=shock}{\\Delta S})}{\\text{Interest}}',
      substitutedLatex: (_params, out) => {
        const icrStr =
          out.customAtShock.icr !== null && Number.isFinite(out.customAtShock.icr)
            ? `${out.customAtShock.icr.toFixed(2)}\\text{x}`
            : '\\text{n/a (no debt)}';
        const intStr = out.customInterest.toFixed(2);
        const ebitVal = out.customAtShock.ebit;
        const ebitStr =
          ebitVal < 0 ? `-\\$${Math.abs(ebitVal).toFixed(2)}` : `\\$${ebitVal.toFixed(2)}`;
        return `\\text{OL} = \\frac{\\$${out.baseFixedCosts.toFixed(1)}}{\\$${out.baseTotalCosts.toFixed(0)}} = ${fmtPct(out.operatingLeverage, 1)}, \\quad \\text{ICR} = \\frac{${ebitStr}}{\\$${intStr}} = ${icrStr}`;
      },
      linkedVars: [
        {
          varKey: 'ol',
          label: 'OL',
          meaning: 'Fixed cost share of total costs',
          colorRole: 'series-b',
        },
        {
          varKey: 'tc',
          label: 'TC₀',
          meaning: 'Base total operating costs',
          colorRole: 'neutral',
        },
        {
          varKey: 'shock',
          label: 'ΔS',
          meaning: 'Revenue or EBIT shock',
          colorRole: 'accent',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'wacc',
      label: 'WACC',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.wacc,
      getDeltaLabel: (out) => ({
        text: `Tax shield saves ${(out.taxShieldSaving * 10000).toFixed(0)} bps`,
        tone: out.taxShieldSaving > 0 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'after-tax-debt-cost',
      label: 'After-tax debt cost',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.afterTaxDebtCost,
      getDeltaLabel: (out) => ({
        text: `Pre-tax ${(out.preTaxDebtCost * 100).toFixed(1)}% · shield ${((out.preTaxDebtCost - out.afterTaxDebtCost) * 100).toFixed(2)}%`,
        tone: 'neutral',
      }),
    },
    {
      id: 'de-ratio',
      label: 'Target D/E ratio',
      format: 'ratio',
      precision: 2,
      getValue: (out) => out.deRatio,
      getDeltaLabel: (out) => ({
        text: `OL ${(out.operatingLeverage * 100).toFixed(1)}% · w_d ${(out.debtWeight * 100).toFixed(1)}%`,
        tone: 'neutral',
      }),
    },
    {
      id: 'interest-coverage',
      label: 'Interest coverage',
      format: 'ratio',
      precision: 2,
      getValue: (out) =>
        out.customAtShock.icr === null ? Number.NaN : out.customAtShock.icr,
      getDeltaLabel: (out) => {
        const roePct = (out.customAtShock.roe * 100).toFixed(1);
        if (out.customAtShock.icr === null) {
          return { text: `Unlevered · ROE ${roePct}%`, tone: 'neutral' };
        }
        return {
          text: `Shocked ROE ${roePct}%`,
          tone:
            out.customAtShock.icr < 1
              ? 'negative'
              : out.customAtShock.icr < 3
                ? 'neutral'
                : 'positive',
        };
      },
    },
  ],
  presets: [
    {
      id: 'abc-corp-wacc',
      label: 'ABC Corp 7.23%',
      tag: 'w_d=40% · t=23%',
      params: {
        debtWeight: 0.4,
        preTaxDebtCost: 0.04,
        equityCost: 0.1,
        taxRate: 0.23,
        operatingLeverage: 50 / 70,
        baseSales: 100,
        baseTotalCosts: 70,
        salesShock: 0,
        leverageMode: 0,
      },
      intuitionNote:
        'A 23% corporate tax rate cuts the effective 4.0% debt cost to 3.08%, trimming 37 bps off the pre-tax WACC of 7.60%.',
    },
    {
      id: 'nutry-wacc',
      label: 'Nutry 8.20%',
      tag: 'w_d=30% · t=20%',
      params: {
        debtWeight: 0.3,
        preTaxDebtCost: 0.05,
        equityCost: 0.1,
        taxRate: 0.2,
        sharePrice: 20,
        salesShock: 0,
        leverageMode: 0,
      },
      intuitionNote:
        'With 30% debt at 5% pre-tax and a 20% tax rate, the 4.0% after-tax debt cost combines with 10% equity to yield an 8.20% WACC.',
    },
    {
      id: 'operating-leverage-fc',
      label: 'FirmFC+ vs FirmFC−',
      tag: 'ΔS = −25%',
      params: {
        debtWeight: 0,
        preTaxDebtCost: 0.04,
        equityCost: 0.1,
        taxRate: 0.2,
        operatingLeverage: 50 / 70,
        baseSales: 100,
        baseTotalCosts: 70,
        salesShock: -0.25,
        leverageMode: 0,
      },
      intuitionNote:
        'A 25% sales drop reduces unlevered ROE from 30% to 10% when fixed costs dominate (FirmFC+), compared with 17.5% under a flexible cost base (FirmFC−).',
    },
    {
      id: 'financial-leverage-ab',
      label: 'Firm A vs Firm B',
      tag: 'D=60 · ΔEBIT = −25%',
      params: {
        debtWeight: 0.6,
        preTaxDebtCost: 0.15,
        equityCost: 0.12,
        taxRate: 0.2,
        operatingLeverage: 0.5,
        baseSales: 100,
        baseTotalCosts: 70,
        salesShock: -0.25,
        leverageMode: 1,
      },
      intuitionNote:
        'Heavy debt lifts Firm B base ROE to 52.5% versus 35% for Firm A, yet compresses interest coverage to 2.50x during a 25% operating-income downturn.',
    },
    {
      id: 'company-x-market-weights',
      label: 'Company X $25 market',
      tag: 'P=$25 · w_d=28.6%',
      params: {
        debtWeight: 400 / 1400,
        preTaxDebtCost: 0.05,
        equityCost: 0.1,
        taxRate: 0.2,
        sharePrice: 25,
        salesShock: 0,
        leverageMode: 0,
      },
      intuitionNote:
        'At $25 per share, 40,000 shares carry $1,000k in market equity beside $400k in bonds, lowering the debt weight from 40% book to 28.6% market and raising WACC to 8.29%.',
    },
  ],
  storySteps: [
    {
      id: 'step-wacc-shield',
      stepIndex: 1,
      title: 'Interest deductibility lowers the effective cost of debt',
      body: 'In the WACC bar, the dashed green band shows the tax shield saved because interest expense reduces taxable income. Raising the debt weight or marginal tax rate widens that saving relative to the pre-tax WACC benchmark.',
      params: {
        debtWeight: 0.4,
        preTaxDebtCost: 0.04,
        equityCost: 0.1,
        taxRate: 0.23,
        salesShock: 0,
        leverageMode: 0,
      },
      highlightVarKey: 't',
    },
    {
      id: 'step-market-weights',
      stepIndex: 2,
      title: 'Rising share prices shift capital weights toward equity',
      body: 'Analysts prefer market-value weights over historical book values when computing WACC. Moving Company X from its $600k book equity to a $25 share price lifts equity to $1,000k, pushing debt weight down from 40.0% to 28.6% and raising WACC.',
      params: {
        debtWeight: 400 / 1400,
        preTaxDebtCost: 0.05,
        equityCost: 0.1,
        taxRate: 0.2,
        sharePrice: 25,
        salesShock: 0,
        leverageMode: 0,
      },
      highlightVarKey: 'wd',
    },
    {
      id: 'step-operating-leverage',
      stepIndex: 3,
      title: 'Fixed costs steepen the ROE response to sales swings',
      body: 'Both FirmFC+ and FirmFC− earn 30% ROE at base sales of 100. Because FirmFC+ commits 50 of its 70 costs upfront, a 25% revenue drop leaves only 10% ROE while a 25% gain boosts ROE to 50%.',
      params: {
        debtWeight: 0,
        operatingLeverage: 50 / 70,
        baseSales: 100,
        baseTotalCosts: 70,
        salesShock: -0.25,
        leverageMode: 0,
      },
      highlightVarKey: 'ol',
    },
    {
      id: 'step-financial-leverage',
      stepIndex: 4,
      title: 'Debt magnifies equity returns while compressing coverage',
      body: 'Switching to the Financial mode contrasts Firm A (D=20, Int=2) against Firm B (D=60, Int=9). Firm B achieves a higher ROE across positive operating income yet operates much closer to the ICR = 1.0x distress threshold.',
      params: {
        debtWeight: 0.6,
        preTaxDebtCost: 0.15,
        equityCost: 0.12,
        salesShock: -0.25,
        leverageMode: 1,
      },
      highlightVarKey: 'shock',
    },
    {
      id: 'step-heatmap-cliff',
      stepIndex: 5,
      title: 'Compounded leverage creates a downturn cliff',
      body: 'Switch to the Heatmap view to inspect pre-tax ROE across debt weight and sales shock simultaneously. In the upper-left corner, heavy debt meets falling revenue and equity returns turn sharply negative.',
      params: {
        debtWeight: 0.7,
        preTaxDebtCost: 0.12,
        operatingLeverage: 50 / 70,
        salesShock: -0.35,
        leverageMode: 1,
      },
      highlightVarKey: 'wd',
    },
  ],
  compute: (params) => computeWaccLeverage(params),
};
