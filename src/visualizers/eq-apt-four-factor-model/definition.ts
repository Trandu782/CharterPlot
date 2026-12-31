import type { VisualizerDefinition } from '@/engine/schema';
import {
  APT_FOUR_FACTOR_VIEW_MODES,
  computeAptFourFactor,
  DEFAULT_APT_FOUR_FACTOR_PARAMS,
  type AptFourFactorParams,
  type AptFourFactorResult,
} from '@/math/equities/apt-four-factor';

function fmt(n: number, decimals = 2): string {
  return Number.isFinite(n) ? n.toFixed(decimals) : '0.00';
}

function fmtSignedPct(decimalValue: number, decimals = 2): string {
  if (!Number.isFinite(decimalValue)) return '0.00\\%';
  const pct = decimalValue * 100;
  const sign = pct >= 0 ? '+' : '-';
  return `${sign}${Math.abs(pct).toFixed(decimals)}\\%`;
}

function fmtSignedBps(decimalValue: number): string {
  if (!Number.isFinite(decimalValue)) return '0 bps';
  const bps = decimalValue * 10000;
  const sign = bps > 0 ? '+' : '';
  return `${sign}${bps.toFixed(0)} bps`;
}

export const aptFourFactorDefinition: VisualizerDefinition<
  AptFourFactorParams,
  AptFourFactorResult
> = {
  id: 'eq-apt-four-factor-model',
  slug: 'apt-four-factor-model',
  schemaVersion: 1,
  title: 'APT and four-factor cost-of-equity attribution',
  subtitle:
    'Decompose required equity return across market, size, value, and momentum factor premiums to see why style exposures pull cost of equity away from single-factor CAPM.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 5,
    topicSlug: 'equities',
    topicTitle: 'Equities',
    learningModules: [
      {
        number: 12,
        title:
          'The Capital Asset Pricing Model, Market Model, and Other Factor-Based Equity Models',
      },
    ],
    losKeywords: [
      'arbitrage pricing theory',
      'four-factor model',
      'SMB',
      'HML',
      'UMD',
      'cost of equity attribution',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'viewMode',
      label: 'Chart view',
      symbolLatex: '\\text{View}',
      varKey: 'view',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.viewMode,
      options: [
        { value: APT_FOUR_FACTOR_VIEW_MODES.WATERFALL, label: 'Cost waterfall' },
        {
          value: APT_FOUR_FACTOR_VIEW_MODES.BETAS_PEERS,
          label: 'Factor betas & peers',
        },
      ],
      group: 'Display',
    },
    {
      id: 'rf',
      label: 'Risk-free rate (r_f)',
      symbolLatex: 'r_f',
      varKey: 'rf',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.1,
      step: 0.001,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.rf,
      group: 'Risk-free baseline',
    },
    {
      id: 'betaMkt',
      label: 'Market beta',
      symbolLatex: '\\beta_{\\text{Mkt}}',
      varKey: 'bmkt',
      colorRole: 'accent',
      format: 'decimal',
      precision: 2,
      min: 0.2,
      max: 2.5,
      step: 0.01,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.betaMkt,
      group: 'Factor betas',
    },
    {
      id: 'betaSmb',
      label: 'Size beta (SMB)',
      symbolLatex: '\\beta_{\\text{SMB}}',
      varKey: 'bsmb',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: -1.5,
      max: 4.0,
      step: 0.01,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.betaSmb,
      group: 'Factor betas',
    },
    {
      id: 'betaHml',
      label: 'Value beta (HML)',
      symbolLatex: '\\beta_{\\text{HML}}',
      varKey: 'bhml',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 2,
      min: -2.0,
      max: 2.0,
      step: 0.01,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.betaHml,
      group: 'Factor betas',
    },
    {
      id: 'betaUmd',
      label: 'Momentum beta (UMD)',
      symbolLatex: '\\beta_{\\text{UMD}}',
      varKey: 'bumd',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: -1.5,
      max: 1.5,
      step: 0.01,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.betaUmd,
      group: 'Factor betas',
    },
    {
      id: 'monthlyPremMkt',
      label: 'Monthly market premium',
      symbolLatex: 'E(r_m - r_f)_m',
      varKey: 'pmkt',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.015,
      step: 0.0001,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremMkt,
      group: 'Monthly factor premiums',
    },
    {
      id: 'monthlyPremSmb',
      label: 'Monthly size premium (SMB)',
      symbolLatex: 'E(\\text{SMB})_m',
      varKey: 'psmb',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.005,
      max: 0.01,
      step: 0.0001,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremSmb,
      group: 'Monthly factor premiums',
    },
    {
      id: 'monthlyPremHml',
      label: 'Monthly value premium (HML)',
      symbolLatex: 'E(\\text{HML})_m',
      varKey: 'phml',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.005,
      max: 0.01,
      step: 0.0001,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremHml,
      group: 'Monthly factor premiums',
    },
    {
      id: 'monthlyPremUmd',
      label: 'Monthly momentum premium (UMD)',
      symbolLatex: 'E(\\text{UMD})_m',
      varKey: 'pumd',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.005,
      max: 0.015,
      step: 0.0001,
      defaultValue: DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremUmd,
      group: 'Monthly factor premiums',
    },
  ],
  formulas: [
    {
      id: 'four-factor-model',
      title: 'Four-factor cost of equity (Eq. 13)',
      symbolicLatex:
        'E[r_i] = \\htmlData{var=rf}{r_f} + \\htmlData{var=bmkt}{\\beta_{\\text{Mkt}}}E(r_m-r_f) + \\htmlData{var=bsmb}{\\beta_{\\text{SMB}}}E(\\text{SMB}) + \\htmlData{var=bhml}{\\beta_{\\text{HML}}}E(\\text{HML}) + \\htmlData{var=bumd}{\\beta_{\\text{UMD}}}E(\\text{UMD})',
      substitutedLatex: (_p, r) =>
        `E[r_i] = ${fmt(r.rf * 100, 2)}\\% ${fmtSignedPct(r.marketContrib, 2)} ${fmtSignedPct(r.sizeContrib, 2)} ${fmtSignedPct(r.valueContrib, 2)} ${fmtSignedPct(r.momentumContrib, 2)} = ${fmt(r.fourFactorExpectedReturn * 100, 2)}\\%`,
      linkedVars: [
        { varKey: 'rf', label: 'r_f', meaning: 'Risk-free rate', colorRole: 'neutral' },
        {
          varKey: 'bmkt',
          label: 'β_Mkt',
          meaning: 'Market beta',
          colorRole: 'accent',
        },
        {
          varKey: 'bsmb',
          label: 'β_SMB',
          meaning: 'Size sensitivity',
          colorRole: 'series-b',
        },
        {
          varKey: 'bhml',
          label: 'β_HML',
          meaning: 'Value sensitivity',
          colorRole: 'series-a',
        },
        {
          varKey: 'bumd',
          label: 'β_UMD',
          meaning: 'Momentum sensitivity',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'apt-annualization',
      title: 'General APT and annualized factor premiums (Eq. 12)',
      symbolicLatex:
        'E[r_i] = \\htmlData{var=rf}{r_f} + \\sum_{k=1}^{K} \\beta_{i,k}\\bigl(12 \\cdot E(f_k)_m\\bigr), \\quad E(f)_m = [\\htmlData{var=pmkt}{\\text{Mkt}},\\,\\htmlData{var=psmb}{\\text{SMB}},\\,\\htmlData{var=phml}{\\text{HML}},\\,\\htmlData{var=pumd}{\\text{UMD}}]',
      substitutedLatex: (_p, r) =>
        `\\text{Annual } E(f) = [${fmt(r.annualPremMkt * 100, 2)}\\%,\\,${fmt(r.annualPremSmb * 100, 2)}\\%,\\,${fmt(r.annualPremHml * 100, 2)}\\%,\\,${fmt(r.annualPremUmd * 100, 2)}\\%], \\quad \\text{CAPM} = ${fmt(r.capmExpectedReturn * 100, 2)}\\%`,
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'four-factor-er',
      label: 'Four-factor E[r]',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.fourFactorExpectedReturn,
      getDeltaLabel: (r) => ({
        text: `${fmtSignedBps(r.styleOffsetTotal)} vs CAPM`,
        tone:
          Math.abs(r.styleOffsetTotal) < 1e-6
            ? 'neutral'
            : r.styleOffsetTotal < 0
              ? 'positive'
              : 'negative',
      }),
    },
    {
      id: 'capm-er',
      label: 'Single-factor CAPM',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.capmExpectedReturn,
      getDeltaLabel: (r) => ({
        text: `r_f + ${fmt(r.marketContrib * 100, 2)}% market`,
        tone: 'neutral',
      }),
    },
    {
      id: 'style-offset',
      label: 'Net style offset',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.styleOffsetTotal,
      getDeltaLabel: (r) => ({
        text: `SMB ${fmtSignedPct(r.sizeContrib, 2).replace('\\%', '%')} · HML ${fmtSignedPct(r.valueContrib, 2).replace('\\%', '%')}`,
        tone:
          Math.abs(r.styleOffsetTotal) < 1e-6
            ? 'neutral'
            : r.styleOffsetTotal < 0
              ? 'positive'
              : 'negative',
      }),
    },
    {
      id: 'annual-mrp',
      label: 'Market risk premium',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.annualPremMkt,
      getDeltaLabel: (r) => ({
        text: `12 × ${fmt(r.monthlyPremMkt * 100, 2)}% monthly`,
        tone: 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'nvda-exhibit-10',
      label: 'NVDA (Exhibit 10)',
      tag: '11.13% vs 18.68%',
      params: {
        rf: 0.056,
        betaMkt: 1.58,
        betaSmb: -0.34,
        betaHml: -1.17,
        betaUmd: -0.27,
        monthlyPremMkt: 0.0069,
        monthlyPremSmb: 0.0018,
        monthlyPremHml: 0.0034,
        monthlyPremUmd: 0.0063,
      },
      intuitionNote:
        'Large-cap, deep-growth, and negative momentum exposures strip 755 bps off NVDA single-factor CAPM cost of equity.',
    },
    {
      id: 'aapl-large-growth',
      label: 'AAPL (Large growth)',
      tag: '14.72%',
      params: {
        rf: 0.056,
        betaMkt: 1.36,
        betaSmb: -0.4,
        betaHml: -0.46,
        betaUmd: 0.08,
        monthlyPremMkt: 0.0069,
        monthlyPremSmb: 0.0018,
        monthlyPremHml: 0.0034,
        monthlyPremUmd: 0.0063,
      },
      intuitionNote:
        'A modest positive momentum tilt partially offsets large-cap and growth discounts, keeping four-factor E[r] closer to CAPM.',
    },
    {
      id: 'msft-defensive-tech',
      label: 'MSFT (Defensive tech)',
      tag: '10.56%',
      params: {
        rf: 0.056,
        betaMkt: 0.96,
        betaSmb: -0.58,
        betaHml: -0.48,
        betaUmd: 0.03,
        monthlyPremMkt: 0.0069,
        monthlyPremSmb: 0.0018,
        monthlyPremHml: 0.0034,
        monthlyPremUmd: 0.0063,
      },
      intuitionNote:
        'Sub-unit market beta plus the strongest large-cap tilt in Exhibit 9 produces the lowest required equity return at 10.56%.',
    },
    {
      id: 'mstr-high-beta-small',
      label: 'MSTR (High-beta small tilt)',
      tag: '19.35%',
      params: {
        rf: 0.056,
        betaMkt: 1.86,
        betaSmb: 3.21,
        betaHml: -1.01,
        betaUmd: -0.59,
        monthlyPremMkt: 0.0069,
        monthlyPremSmb: 0.0018,
        monthlyPremHml: 0.0034,
        monthlyPremUmd: 0.0063,
      },
      intuitionNote:
        'An extreme +3.21 SMB loading adds 693 bps of small-cap risk premium, largely neutralized by growth and contrarian offsets.',
    },
  ],
  storySteps: [
    {
      id: 'step-nvda-gap',
      stepIndex: 1,
      title: 'Style exposures drive a wide gap below CAPM',
      body: 'Under single-factor CAPM, NVDA requires 18.68% solely from its 1.58 market beta. Adding size, value, and momentum pulls required return down by 755 bps to 11.13%.',
      params: {
        viewMode: APT_FOUR_FACTOR_VIEW_MODES.WATERFALL,
        rf: 0.056,
        betaMkt: 1.58,
        betaSmb: -0.34,
        betaHml: -1.17,
        betaUmd: -0.27,
      },
      highlightVarKey: 'bhml',
    },
    {
      id: 'step-capm-collapse',
      stepIndex: 2,
      title: 'Zero style betas collapse the model to CAPM',
      body: 'When SMB, HML, and UMD sensitivities all equal zero, the four-factor bar meets the dashed CAPM line identically and the net style offset disappears.',
      params: {
        viewMode: APT_FOUR_FACTOR_VIEW_MODES.WATERFALL,
        betaMkt: 1.58,
        betaSmb: 0,
        betaHml: 0,
        betaUmd: 0,
      },
      highlightVarKey: 'bmkt',
    },
    {
      id: 'step-mstr-small-cap',
      stepIndex: 3,
      title: 'Compare factor profiles across Exhibit 9 peers',
      body: 'Switch to Factor betas and peers to contrast large-cap tech against MSTR. Its +3.21 small-cap loading adds nearly 7 percentage points before growth and momentum offsets pull it back to 19.35%.',
      params: {
        viewMode: APT_FOUR_FACTOR_VIEW_MODES.BETAS_PEERS,
        betaMkt: 1.86,
        betaSmb: 3.21,
        betaHml: -1.01,
        betaUmd: -0.59,
      },
      highlightVarKey: 'bsmb',
    },
    {
      id: 'step-premium-sensitivity',
      stepIndex: 4,
      title: 'Factor premiums scale linearly by beta',
      body: 'Because monthly risk premiums are annualized by multiplying by 12, shifting the expected value or momentum premium changes required return fastest for stocks with the largest absolute style tilts.',
      params: {
        viewMode: APT_FOUR_FACTOR_VIEW_MODES.WATERFALL,
        betaMkt: 1.58,
        betaSmb: -0.34,
        betaHml: -1.17,
        betaUmd: -0.27,
        monthlyPremHml: 0.0034,
        monthlyPremUmd: 0.0063,
      },
      highlightVarKey: 'bumd',
    },
  ],
  compute: (params) => computeAptFourFactor(params),
};
