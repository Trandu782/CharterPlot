import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeDupontRoe,
  DEFAULT_DUPONT_ROE_PARAMS,
  type DupontRoeOutput,
  type DupontRoeParams,
} from '@/math/fsa/dupont-roe-decomposition';

export const dupontRoeDecompositionDefinition: VisualizerDefinition<
  DupontRoeParams,
  DupontRoeOutput
> = {
  id: 'fsa-dupont-roe-decomposition',
  slug: 'dupont-roe-decomposition',
  schemaVersion: 1,
  title: 'DuPont ROE decomposition and leverage surface',
  subtitle:
    'Dissect return on equity into tax burden, interest burden, operating margin, asset turnover, and financial leverage, then attribute peer variance and inspect loss magnification.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      {
        number: 11,
        title: 'Financial Analysis Techniques',
      },
    ],
    losKeywords: [
      'DuPont analysis',
      'two-step decomposition',
      'three-step decomposition',
      'five-step extended DuPont',
      'tax burden',
      'interest burden',
      'EBIT margin',
      'total asset turnover',
      'financial leverage',
      'return on equity',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d', 'surface-3d'],
  parameters: [
    {
      id: 'depth',
      label: 'Decomposition depth',
      symbolLatex: 'k',
      varKey: 'depth',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_DUPONT_ROE_PARAMS.depth,
      options: [
        { value: 0, label: '2-Step' },
        { value: 1, label: '3-Step' },
        { value: 2, label: '5-Step' },
      ],
      group: 'Model configuration',
    },
    {
      id: 'comparisonPreset',
      label: 'Baseline comparison',
      symbolLatex: '\\text{Ref}',
      varKey: 'ref',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_DUPONT_ROE_PARAMS.comparisonPreset,
      options: [
        { value: 0, label: 'Anson/Clarence' },
        { value: 1, label: 'Amsterdam' },
        { value: 2, label: 'Integra' },
        { value: 3, label: 'Co. A/B' },
      ],
      group: 'Model configuration',
    },
    {
      id: 'taxBurden',
      label: 'Tax burden (NI / EBT)',
      symbolLatex: '\\text{TB}',
      varKey: 'tb',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0.4,
      max: 1.1,
      step: 0.01,
      defaultValue: DEFAULT_DUPONT_ROE_PARAMS.taxBurden,
      group: 'Profitability and financing',
    },
    {
      id: 'interestBurden',
      label: 'Interest burden (EBT / EBIT)',
      symbolLatex: '\\text{IB}',
      varKey: 'ib',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0.2,
      max: 1.1,
      step: 0.01,
      defaultValue: DEFAULT_DUPONT_ROE_PARAMS.interestBurden,
      group: 'Profitability and financing',
    },
    {
      id: 'ebitMargin',
      label: 'EBIT margin (EBIT / Revenue)',
      symbolLatex: '\\text{EM}',
      varKey: 'em',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.1,
      max: 0.4,
      step: 0.005,
      defaultValue: DEFAULT_DUPONT_ROE_PARAMS.ebitMargin,
      group: 'Profitability and financing',
    },
    {
      id: 'assetTurnover',
      label: 'Total asset turnover',
      symbolLatex: '\\text{TAT}',
      varKey: 'tat',
      colorRole: 'series-a',
      unit: 'x',
      format: 'ratio',
      precision: 2,
      min: 0.2,
      max: 4.0,
      step: 0.05,
      defaultValue: DEFAULT_DUPONT_ROE_PARAMS.assetTurnover,
      group: 'Efficiency and leverage',
    },
    {
      id: 'financialLeverage',
      label: 'Financial leverage (Assets / Equity)',
      symbolLatex: '\\text{Lev}',
      varKey: 'lev',
      colorRole: 'series-b',
      unit: 'x',
      format: 'ratio',
      precision: 2,
      min: 1.0,
      max: 6.0,
      step: 0.05,
      defaultValue: DEFAULT_DUPONT_ROE_PARAMS.financialLeverage,
      group: 'Efficiency and leverage',
    },
  ],
  formulas: [
    {
      id: 'dupont-5step-identity',
      title: 'Five-step extended DuPont equation',
      symbolicLatex:
        '\\text{ROE} = \\htmlData{var=tb}{\\frac{\\text{NI}}{\\text{EBT}}} \\times \\htmlData{var=ib}{\\frac{\\text{EBT}}{\\text{EBIT}}} \\times \\htmlData{var=em}{\\frac{\\text{EBIT}}{\\text{Rev}}} \\times \\htmlData{var=tat}{\\frac{\\text{Rev}}{\\text{Avg. TA}}} \\times \\htmlData{var=lev}{\\frac{\\text{Avg. TA}}{\\text{Avg. SE}}}',
      substitutedLatex: (_p, r) => {
        const roePct = (r.roe * 100).toFixed(2);
        const roaPct = (r.roa * 100).toFixed(2);
        const npmPct = (r.netProfitMargin * 100).toFixed(2);
        const emPct = (r.ebitMargin * 100).toFixed(2);
        if (r.depth === 0) {
          return `\\text{ROE} = ${roaPct}\\% \\times ${r.financialLeverage.toFixed(2)} = ${roePct}\\%`;
        }
        if (r.depth === 1) {
          return `\\text{ROE} = ${npmPct}\\% \\times ${r.assetTurnover.toFixed(2)} \\times ${r.financialLeverage.toFixed(2)} = ${roePct}\\%`;
        }
        return `\\text{ROE} = ${r.taxBurden.toFixed(2)} \\times ${r.interestBurden.toFixed(2)} \\times ${emPct}\\% \\times ${r.assetTurnover.toFixed(2)} \\times ${r.financialLeverage.toFixed(2)} = ${roePct}\\%`;
      },
      linkedVars: [
        { varKey: 'tb', label: 'TB', meaning: 'Tax burden: share of pretax profit retained after taxes (1 − ETR)', colorRole: 'neutral' },
        { varKey: 'ib', label: 'IB', meaning: 'Interest burden: share of EBIT retained after financing costs', colorRole: 'neutral' },
        { varKey: 'em', label: 'EM', meaning: 'EBIT margin: operating profitability per unit of revenue', colorRole: 'accent' },
        { varKey: 'tat', label: 'TAT', meaning: 'Total asset turnover: revenue generated per unit of average assets', colorRole: 'series-a' },
        { varKey: 'lev', label: 'Lev', meaning: 'Financial leverage: average total assets divided by average equity', colorRole: 'series-b' },
      ],
    },
    {
      id: 'dupont-nested-hierarchy',
      title: 'Two-step and three-step nested rollup',
      symbolicLatex:
        '\\text{ROE} = \\underbrace{\\underbrace{\\bigl(\\htmlData{var=tb}{\\text{TB}} \\cdot \\htmlData{var=ib}{\\text{IB}} \\cdot \\htmlData{var=em}{\\text{EM}}\\bigr)}_{\\text{Net Profit Margin}} \\times \\htmlData{var=tat}{\\text{TAT}}}_{\\text{ROA}} \\times \\htmlData{var=lev}{\\text{Lev}}',
      substitutedLatex: (_p, r) => {
        const npmPct = (r.netProfitMargin * 100).toFixed(2);
        const roaPct = (r.roa * 100).toFixed(2);
        const roePct = (r.roe * 100).toFixed(2);
        const vsBase = (r.roeDelta * 100).toFixed(2);
        const sign = r.roeDelta >= 0 ? '+' : '';
        return `\\text{NPM} = ${npmPct}\\%, \\quad \\text{ROA} = ${roaPct}\\%, \\quad \\text{ROE} = ${roePct}\\% \\quad (\\Delta = ${sign}${vsBase}\\text{ pp vs. baseline})`;
      },
      linkedVars: [
        { varKey: 'tb', label: 'TB', meaning: 'Tax burden', colorRole: 'neutral' },
        { varKey: 'ib', label: 'IB', meaning: 'Interest burden', colorRole: 'neutral' },
        { varKey: 'em', label: 'EM', meaning: 'EBIT margin', colorRole: 'accent' },
        { varKey: 'tat', label: 'TAT', meaning: 'Total asset turnover', colorRole: 'series-a' },
        { varKey: 'lev', label: 'Lev', meaning: 'Financial leverage', colorRole: 'series-b' },
      ],
    },
  ],
  kpis: [
    {
      id: 'roe',
      label: 'Return on equity (ROE)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.roe,
      getDeltaLabel: (r) => {
        const pp = r.roeDelta * 100;
        const sign = pp >= 0 ? '+' : '';
        return {
          text: `${sign}${pp.toFixed(2)} pp vs. ${r.caseStudy.baselineLabel}`,
          tone:
            Math.abs(pp) < 0.005 ? 'neutral' : pp > 0 ? 'positive' : 'negative',
        };
      },
    },
    {
      id: 'roa',
      label: 'Return on assets (ROA)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.roa,
      getDeltaLabel: (r) => ({
        text: `Unlevered ROE (at 1.00x) · NPM ${(r.netProfitMargin * 100).toFixed(2)}%`,
        tone: r.roa > 0 ? 'positive' : r.roa < 0 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'npm',
      label: 'Net profit margin',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.netProfitMargin,
      getDeltaLabel: (r) => ({
        text: `Implied ETR ${(r.impliedTaxRate * 100).toFixed(1)}% · EBIT ${(r.ebitMargin * 100).toFixed(2)}%`,
        tone: r.isLossMagnification ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'leverage',
      label: 'Financial leverage',
      format: 'ratio',
      precision: 2,
      getValue: (r) => r.financialLeverage,
      getDeltaLabel: (r) => {
        const spread = r.leverageContributionToLevel * 100;
        const sign = spread >= 0 ? '+' : '';
        if (Math.abs(r.financialLeverage - 1) < 1e-4) {
          return { text: 'All-equity balance sheet (ROE = ROA)', tone: 'neutral' };
        }
        return {
          text: `Leverage spread ${sign}${spread.toFixed(2)} pp`,
          tone: r.isLossMagnification ? 'negative' : spread > 0 ? 'positive' : 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'anson-fy5-vs-clarence',
      label: 'Anson FY5 vs. Clarence',
      tag: '5.92% vs 9.29%',
      params: {
        depth: 2,
        comparisonPreset: 0,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.0529,
        assetTurnover: 1.11,
        financialLeverage: 1.6,
      },
      intuitionNote:
        'Anson trails Clarence on ROE because lower net profit margin and lower leverage outweigh Anson’s slightly stronger asset turnover.',
    },
    {
      id: 'amsterdam-2017-vs-2014',
      label: 'Amsterdam 2017 vs. 2014',
      tag: '9.49% vs 24.76%',
      params: {
        depth: 2,
        comparisonPreset: 1,
        taxBurden: 0.605,
        interestBurden: 0.9749,
        ebitMargin: 0.0756,
        assetTurnover: 0.99,
        financialLeverage: 2.15,
      },
      intuitionNote:
        'With leverage and interest burden essentially unchanged, falling EBIT margin and asset turnover drove almost the entire multi-year ROE contraction.',
    },
    {
      id: 'integra-fy12-offset',
      label: 'Integra SA FY12 offset',
      tag: '18.90% flat',
      params: {
        depth: 2,
        comparisonPreset: 2,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.1,
        assetTurnover: 1.5,
        financialLeverage: 2.0,
      },
      intuitionNote:
        'Headline ROE stayed unchanged at 18.90%, masking a higher tax rate that exactly neutralized an improvement in total asset turnover.',
    },
    {
      id: 'company-a-leverage-boost',
      label: 'Company A vs. B leverage',
      tag: '26.46% vs 26.33%',
      params: {
        depth: 2,
        comparisonPreset: 3,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.07,
        assetTurnover: 1.5,
        financialLeverage: 4.0,
      },
      intuitionNote:
        'Company A achieves virtually the same ROE as Company B despite a much thinner operating margin solely by doubling financial leverage from 2.0x to 4.0x.',
    },
  ],
  storySteps: [
    {
      id: 'step-5step-tree',
      stepIndex: 1,
      title: 'Read the five-step tree from operations to equity return',
      body: 'Start at the left leaves of the DuPont tree to isolate tax policy, financing burden, and core EBIT margin into net profit margin. Multiply by total asset turnover to arrive at ROA, then scale by financial leverage to obtain ROE.',
      params: {
        depth: 2,
        comparisonPreset: 0,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.0529,
        assetTurnover: 1.11,
        financialLeverage: 1.6,
      },
      highlightVarKey: 'em',
    },
    {
      id: 'step-flat-roe-mask',
      stepIndex: 2,
      title: 'Unchanged headline ROE can hide offsetting drivers',
      body: 'Comparing Integra SA across two fiscal years yields the exact same 18.90% ROE. The attribution waterfall reveals why: stronger asset efficiency added return while a lower tax burden removed the same amount.',
      params: {
        depth: 2,
        comparisonPreset: 2,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.1,
        assetTurnover: 1.5,
        financialLeverage: 2.0,
      },
      highlightVarKey: 'tat',
    },
    {
      id: 'step-leverage-illusion',
      stepIndex: 3,
      title: 'Leverage can replicate peer ROE without operational strength',
      body: 'Company A posts a 7.00% EBIT margin versus Company B’s 13.00%, yet finishes slightly ahead in ROE at 26.46%. Doubling assets-to-equity to 4.0x substitutes balance-sheet risk for operating profitability.',
      params: {
        depth: 2,
        comparisonPreset: 3,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: 0.07,
        assetTurnover: 1.5,
        financialLeverage: 4.0,
      },
      highlightVarKey: 'lev',
    },
    {
      id: 'step-loss-magnification',
      stepIndex: 4,
      title: 'Financial leverage magnifies negative EBIT symmetrically',
      body: 'Push EBIT margin below zero or open the 2D Heatmap and 3D Surface tabs to observe the zero-ROE hinge. Because leverage multiplies ROA, higher debt amplifies equity losses just as aggressively as it boosts gains.',
      params: {
        depth: 2,
        comparisonPreset: 2,
        taxBurden: 0.7,
        interestBurden: 0.9,
        ebitMargin: -0.05,
        assetTurnover: 1.5,
        financialLeverage: 4.0,
      },
      highlightVarKey: 'lev',
    },
  ],
  compute: (params) => computeDupontRoe(params),
};
