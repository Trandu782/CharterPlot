import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeRatioProfile,
  DEFAULT_RATIO_PROFILE_PARAMS,
  type RatioProfileOutput,
  type RatioProfileParams,
} from '@/math/fsa/ratio-profile-ccc-solvency';

export const ratioProfileCccSolvencyDefinition: VisualizerDefinition<
  RatioProfileParams,
  RatioProfileOutput
> = {
  id: 'fsa-ratio-profile-ccc-solvency',
  slug: 'ratio-profile-ccc-solvency',
  schemaVersion: 1,
  title: 'Integrated financial ratio profile',
  subtitle:
    'Evaluate activity, liquidity, solvency, profitability, and common-size trends side by side while stress-testing working-capital, debt, lease, and EBIT shocks.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      { number: 3, title: 'Analyzing Balance Sheets' },
      { number: 11, title: 'Financial Analysis Techniques' },
    ],
    losKeywords: [
      'activity ratios',
      'liquidity ratios',
      'defensive interval ratio',
      'cash conversion cycle',
      'solvency ratios',
      'fixed charge coverage',
      'profitability ratios',
      'common-size balance sheet',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'categoryTab',
      label: 'Diagnostic category',
      symbolLatex: '\\text{Tab}',
      varKey: 'tab',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.categoryTab,
      options: [
        { value: 0, label: 'Liquidity & CCC' },
        { value: 1, label: 'Activity' },
        { value: 2, label: 'Solvency' },
        { value: 3, label: 'Profit. & CS' },
      ],
      group: 'Diagnostic view',
    },
    {
      id: 'casePreset',
      label: 'Case study dataset',
      symbolLatex: '\\text{Case}',
      varKey: 'case',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.casePreset,
      options: [
        { value: 0, label: 'Apple CCC' },
        { value: 1, label: 'Eskom' },
        { value: 2, label: 'Can. Mfg' },
        { value: 3, label: 'SAP BS' },
      ],
      group: 'Diagnostic view',
    },
    {
      id: 'invShock',
      label: 'Inventory shock',
      symbolLatex: '\\Delta\\text{Inv}',
      varKey: 'inv',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.5,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.invShock,
      group: 'Working capital shocks',
    },
    {
      id: 'arShock',
      label: 'Receivables shock',
      symbolLatex: '\\Delta\\text{AR}',
      varKey: 'ar',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.5,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.arShock,
      group: 'Working capital shocks',
    },
    {
      id: 'apShock',
      label: 'Payables shock',
      symbolLatex: '\\Delta\\text{AP}',
      varKey: 'ap',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.5,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.apShock,
      group: 'Working capital shocks',
    },
    {
      id: 'daysInPeriod',
      label: 'Days in period',
      symbolLatex: '\\text{Days}',
      varKey: 'days',
      colorRole: 'neutral',
      unit: 'd',
      format: 'decimal',
      precision: 0,
      min: 360,
      max: 366,
      step: 1,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.daysInPeriod,
      group: 'Working capital shocks',
    },
    {
      id: 'debtShock',
      label: 'Total debt shock',
      symbolLatex: '\\Delta D',
      varKey: 'debt',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.5,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.debtShock,
      group: 'Solvency and earnings shocks',
    },
    {
      id: 'leasePayment',
      label: 'Annual lease payment',
      symbolLatex: 'L_{\\text{pmt}}',
      varKey: 'lease',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 500,
      step: 10,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.leasePayment,
      group: 'Solvency and earnings shocks',
    },
    {
      id: 'ebitShock',
      label: 'EBIT shock',
      symbolLatex: '\\Delta\\text{EBIT}',
      varKey: 'ebit',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.5,
      max: 0.5,
      step: 0.05,
      defaultValue: DEFAULT_RATIO_PROFILE_PARAMS.ebitShock,
      group: 'Solvency and earnings shocks',
    },
  ],
  formulas: [
    {
      id: 'ccc-liquidity-identity',
      title: 'Cash conversion cycle and working-capital days',
      symbolicLatex:
        '\\text{CCC} = \\htmlData{var=inv}{\\text{DOH}} + \\htmlData{var=ar}{\\text{DSO}} - \\htmlData{var=ap}{\\text{DPO}} \\qquad \\bigl(\\htmlData{var=days}{\\text{Days}}\\text{ basis}\\bigr)',
      substitutedLatex: (_p, c) => {
        const l = c.latest;
        const sign = l.ccc < 0 ? '-' : '';
        return `\\text{CCC}_{\\text{${l.label}}} = ${l.doh.toFixed(1)} + ${l.dso.toFixed(1)} - ${l.dpo.toFixed(1)} = ${sign}${Math.abs(l.ccc).toFixed(1)}\\text{ days}`;
      },
      linkedVars: [
        {
          varKey: 'inv',
          label: 'DOH',
          meaning: 'Days of inventory on hand (affected by inventory shock)',
          colorRole: 'accent',
        },
        {
          varKey: 'ar',
          label: 'DSO',
          meaning: 'Days of sales outstanding (affected by receivables shock)',
          colorRole: 'series-a',
        },
        {
          varKey: 'ap',
          label: 'DPO',
          meaning: 'Number of days of payables (affected by payables shock)',
          colorRole: 'series-b',
        },
        {
          varKey: 'days',
          label: 'Days',
          meaning: 'Annual day-count convention (360 to 366 days)',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'solvency-coverage-identity',
      title: 'Fixed charge coverage and leverage',
      symbolicLatex:
        '\\text{FCC} = \\frac{\\htmlData{var=ebit}{\\text{EBIT}} + \\htmlData{var=lease}{L_{\\text{pmt}}}}{\\text{Int.} + \\htmlData{var=lease}{L_{\\text{pmt}}}}, \\qquad \\text{D/E} = \\frac{\\htmlData{var=debt}{\\text{Total Debt}}}{\\text{Equity}}',
      substitutedLatex: (_p, c) => {
        const l = c.latest;
        return `\\text{FCC}_{\\text{${l.label}}} = ${l.fixedChargeCoverage.toFixed(2)}\\text{x (IC }${l.interestCoverage.toFixed(2)}\\text{x)}, \\quad \\text{D/E} = ${l.debtToEquity.toFixed(2)}\\text{x}`;
      },
      linkedVars: [
        {
          varKey: 'ebit',
          label: 'EBIT',
          meaning: 'Earnings before interest and taxes under the EBIT shock',
          colorRole: 'series-a',
        },
        {
          varKey: 'lease',
          label: 'L_pmt',
          meaning: 'Annual fixed lease payment compressing coverage toward 1.0x',
          colorRole: 'series-b',
        },
        {
          varKey: 'debt',
          label: 'Total Debt',
          meaning: 'Sum of short-term and long-term interest-bearing debt',
          colorRole: 'series-b',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'ccc',
      label: 'Cash conversion cycle',
      format: 'decimal',
      precision: 1,
      getValue: (c) => c.latest.ccc,
      getDeltaLabel: (c) => {
        const d = c.cccDelta;
        if (Math.abs(d) > 0.05) {
          const sign = d > 0 ? '+' : '';
          return {
            text: `${sign}${d.toFixed(1)} d vs. base (${c.latest.label})`,
            tone: d < 0 ? 'positive' : 'negative',
          };
        }
        return {
          text: `${c.latest.label} · ${c.daysInPeriod}d basis`,
          tone: c.latest.ccc <= 0 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'current-ratio',
      label: 'Current ratio',
      format: 'ratio',
      precision: 2,
      getValue: (c) => c.latest.currentRatio,
      getDeltaLabel: (c) => ({
        text: `Quick ${c.latest.quickRatio.toFixed(2)}x · Cash ${c.latest.cashRatio.toFixed(2)}x`,
        tone:
          c.currentDelta > 0.01 && c.quickDelta < -0.01
            ? 'negative'
            : c.latest.quickRatio >= 1
              ? 'positive'
              : 'neutral',
      }),
    },
    {
      id: 'debt-to-equity',
      label: 'Debt-to-equity',
      format: 'ratio',
      precision: 2,
      getValue: (c) => c.latest.debtToEquity,
      getDeltaLabel: (c) => ({
        text: `D/A ${(c.latest.debtToAssets * 100).toFixed(1)}% · D/C ${(c.latest.debtToCapital * 100).toFixed(1)}%`,
        tone: c.latest.debtToEquity > c.baselineLatest.debtToEquity + 0.02 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'fixed-charge-cov',
      label: 'Fixed charge coverage',
      format: 'ratio',
      precision: 2,
      getValue: (c) => c.latest.fixedChargeCoverage,
      getDeltaLabel: (c) => {
        const diff = c.coverageCompression;
        if (Math.abs(diff) > 0.01) {
          return {
            text: `${diff.toFixed(2)}x vs. IC ${c.latest.interestCoverage.toFixed(2)}x`,
            tone: diff < 0 ? 'negative' : 'positive',
          };
        }
        return {
          text: `IC ${c.latest.interestCoverage.toFixed(2)}x · Lev ${c.latest.financialLeverage.toFixed(2)}x`,
          tone: c.latest.fixedChargeCoverage >= 2 ? 'positive' : 'negative',
        };
      },
    },
  ],
  presets: [
    {
      id: 'apple-ccc-preset',
      label: 'Apple CCC FY15–17',
      tag: '−76 days',
      params: {
        categoryTab: 0,
        casePreset: 0,
        invShock: 0,
        arShock: 0,
        apShock: 0,
        debtShock: 0,
        leasePayment: 0,
        ebitShock: 0,
        daysInPeriod: 365,
      },
      intuitionNote:
        'Lean outsourced inventory and extended supplier terms drive a widening negative cash conversion cycle from −53 days to −76 days.',
    },
    {
      id: 'eskom-solvency-preset',
      label: 'Eskom solvency FY15–17',
      tag: '2.02x D/E',
      params: {
        categoryTab: 2,
        casePreset: 1,
        invShock: 0,
        arShock: 0,
        apShock: 0,
        debtShock: 0,
        leasePayment: 0,
        ebitShock: 0,
        daysInPeriod: 365,
      },
      intuitionNote:
        'Equity issuance trimmed leverage in FY16 before renewed borrowing pushed debt-to-assets to 50.0% and debt-to-equity to 2.02x in FY17.',
    },
    {
      id: 'canadian-mfg-preset',
      label: 'Canadian Mfg. divergence',
      tag: '2.1x vs 0.8x',
      params: {
        categoryTab: 0,
        casePreset: 2,
        invShock: 0,
        arShock: 0,
        apShock: 0,
        debtShock: 0,
        leasePayment: 0,
        ebitShock: 0,
        daysInPeriod: 365,
      },
      intuitionNote:
        'Headline current liquidity climbs from 1.6x to 2.1x while the quick ratio sinks from 1.0x to 0.8x as inventory days swell from 30 to 55.',
    },
    {
      id: 'sap-bs-preset',
      label: 'SAP balance sheet FY16–17',
      tag: '0.49x cash',
      params: {
        categoryTab: 3,
        casePreset: 3,
        invShock: 0,
        arShock: 0,
        apShock: 0,
        debtShock: 0,
        leasePayment: 0,
        ebitShock: 0,
        daysInPeriod: 365,
      },
      intuitionNote:
        'SAP reduced debt-to-equity from 31.4% to 25.8% and financial leverage from 1.68x to 1.66x, while its cash ratio edged lower from 0.50x to 0.49x.',
    },
  ],
  storySteps: [
    {
      id: 'step-negative-ccc',
      stepIndex: 1,
      title: 'Read supplier financing inside the cash cycle',
      body: 'Apple turns inventory in 9 days and collects receivables in 27 days while paying suppliers over 112 days. The resulting −76 day cycle supplies net working-capital float rather than tying up cash.',
      params: {
        categoryTab: 0,
        casePreset: 0,
        invShock: 0,
        arShock: 0,
        apShock: 0,
        debtShock: 0,
        leasePayment: 0,
        ebitShock: 0,
      },
      highlightVarKey: 'ap',
    },
    {
      id: 'step-current-quick-trap',
      stepIndex: 2,
      title: 'Catch inventory traps with current and quick together',
      body: 'Across FY8 to FY10, Canadian Mfg. shows a rising current ratio alongside a falling quick ratio. Pairing liquidity with activity reveals DOH jumping from 30 to 55 days as less-liquid stock accumulates.',
      params: {
        categoryTab: 0,
        casePreset: 2,
        invShock: 0.35,
        arShock: 0,
        apShock: 0,
        debtShock: 0,
        leasePayment: 0,
        ebitShock: 0,
      },
      highlightVarKey: 'inv',
    },
    {
      id: 'step-eskom-solvency',
      stepIndex: 3,
      title: 'Track debt ratios and lease coverage compression',
      body: 'Eskom lowered leverage in FY16 before debt climbed back to 66.9% of capital in FY17. Adding lease payments to both the numerator and denominator pulls fixed charge coverage down toward 1.0x whenever EBIT exceeds interest.',
      params: {
        categoryTab: 2,
        casePreset: 1,
        debtShock: 0.15,
        leasePayment: 250,
        ebitShock: 0,
      },
      highlightVarKey: 'lease',
    },
    {
      id: 'step-sap-common-size',
      stepIndex: 4,
      title: 'Pair balance-sheet structure with margin quality',
      body: 'Viewing vertical common-size stacks beside operating return ratios keeps balance-sheet risk anchored to earnings capacity. SAP keeps equity dominant while easing short- and long-term debt across FY16 to FY17.',
      params: {
        categoryTab: 3,
        casePreset: 3,
        invShock: 0,
        arShock: 0,
        apShock: 0,
        debtShock: 0,
        leasePayment: 0,
        ebitShock: 0,
      },
      highlightVarKey: 'debt',
    },
  ],
  compute: (params) => computeRatioProfile(params),
};
