import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_INDEX_WEIGHTING_PARAMS,
  computeIndexWeighting,
  type IndexWeightingParams,
  type IndexWeightingResult,
} from '@/math/quant/index-weighting';

export const indexWeightingDefinition: VisualizerDefinition<
  IndexWeightingParams,
  IndexWeightingResult
> = {
  id: 'qm-index-weighting',
  slug: 'index-weighting-rebalancing',
  schemaVersion: 1,
  title: 'Index weighting and split divisor mechanics',
  subtitle:
    'Compare how the same five-security universe yields different constituent weights, index returns, and split-adjusted divisors across five weighting schemes.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 1,
    topicSlug: 'quantitative-methods',
    topicTitle: 'Quantitative Methods',
    learningModules: [{ number: 3, title: 'Benchmarking Returns' }],
    losKeywords: [
      'float-adjusted market-capitalization weighting',
      'price-weighted index divisor',
      'equal-weighted index rebalancing',
      'price return vs total return',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'chartMode',
      label: 'Display view',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_INDEX_WEIGHTING_PARAMS.chartMode,
      options: [
        { value: 0, label: 'Returns' },
        { value: 1, label: 'Weights' },
      ],
      group: 'View & corporate action',
    },
    {
      id: 'stockASplitRatio',
      label: 'Stock A split ratio',
      symbolLatex: 'k_{\\text{split}}',
      varKey: 'split',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 5,
      step: 1,
      defaultValue: DEFAULT_INDEX_WEIGHTING_PARAMS.stockASplitRatio,
      options: [
        { value: 1, label: '1:1' },
        { value: 2, label: '2:1' },
        { value: 3, label: '3:1' },
        { value: 5, label: '5:1' },
      ],
      group: 'View & corporate action',
    },
    {
      id: 'stockAEndPrice',
      label: 'Stock A ending price',
      symbolLatex: 'P_{A,1}',
      varKey: 'pa1',
      colorRole: 'accent',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 20,
      max: 100,
      step: 1,
      defaultValue: DEFAULT_INDEX_WEIGHTING_PARAMS.stockAEndPrice,
      group: 'Universe scenarios',
    },
    {
      id: 'stockEEndPrice',
      label: 'Stock E ending price (small-cap)',
      symbolLatex: 'P_{E,1}',
      varKey: 'pe1',
      colorRole: 'series-a',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 2,
      max: 25,
      step: 1,
      defaultValue: DEFAULT_INDEX_WEIGHTING_PARAMS.stockEEndPrice,
      group: 'Universe scenarios',
    },
    {
      id: 'stockDFloatFactor',
      label: 'Stock D float factor',
      symbolLatex: 'f_D',
      varKey: 'floatD',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.05,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_INDEX_WEIGHTING_PARAMS.stockDFloatFactor,
      group: 'Universe scenarios',
    },
    {
      id: 'dividendScale',
      label: 'Dividend scale',
      symbolLatex: 's_{\\text{div}}',
      varKey: 'divScale',
      colorRole: 'series-a',
      format: 'ratio',
      precision: 1,
      min: 0,
      max: 2.5,
      step: 0.1,
      defaultValue: DEFAULT_INDEX_WEIGHTING_PARAMS.dividendScale,
      group: 'Universe scenarios',
    },
  ],
  formulas: [
    {
      id: 'index-weighting-core',
      title: 'Float-adjusted cap, price weight, and split divisor adjustment',
      symbolicLatex:
        '\\htmlData{var=floatD}{w_i^{M,\\text{Float}}} = \\frac{f_i Q_i P_i}{\\sum_j f_j Q_j P_j}, \\quad \\htmlData{var=split}{D_{\\text{new}}} = \\frac{\\sum_i P_{i,\\text{post}}}{V_{PRI,\\text{pre}}}',
      substitutedLatex: (_params, c) =>
        `V_{\\text{Float},1} = ${c.schemes.floatCap.value1Price.toFixed(2)}, \\quad D_{PRI} = ${c.schemes.price.divisorEffective.toFixed(2)}, \\quad w_{A,\\text{post}}^{P} = ${((c.schemes.price.postSplitWeights[0] ?? 0) * 100).toFixed(1)}\\%`,
      linkedVars: [
        {
          varKey: 'floatD',
          label: 'w_Float',
          meaning: 'Float-adjusted market-cap weight',
          colorRole: 'accent',
        },
        {
          varKey: 'split',
          label: 'D_new',
          meaning: 'Post-split price-weighted divisor',
          colorRole: 'series-b',
        },
      ],
    },
    {
      id: 'price-total-return',
      title: 'Price return versus total return',
      symbolicLatex:
        '\\text{PR} = \\frac{V_{1,\\text{price}}}{V_0} - 1, \\qquad \\text{TR} = \\frac{V_{1,\\text{price}} + \\htmlData{var=divScale}{Div_1}}{V_0} - 1',
      substitutedLatex: (_params, c) =>
        `\\text{PR}_{\\text{Float}} = ${(c.schemes.floatCap.priceReturn * 100).toFixed(2)}\\%, \\qquad \\text{TR}_{\\text{Float}} = ${(c.schemes.floatCap.totalReturn * 100).toFixed(2)}\\%`,
      linkedVars: [
        {
          varKey: 'divScale',
          label: 'TR − PR',
          meaning: 'Dividend income spread',
          colorRole: 'series-a',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'float-cap-return',
      label: 'Float-cap price return',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.schemes.floatCap.priceReturn,
      getDeltaLabel: (c) => ({
        text: `TR ${(c.schemes.floatCap.totalReturn * 100).toFixed(2)}% (V₁ ${c.schemes.floatCap.value1Total.toFixed(2)})`,
        tone: 'positive',
      }),
    },
    {
      id: 'price-weighted-return',
      label: 'Price-weighted return',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.schemes.price.priceReturn,
      getDeltaLabel: (c) => ({
        text: `TR ${(c.schemes.price.totalReturn * 100).toFixed(2)}% (V₁ ${c.schemes.price.value1Total.toFixed(2)})`,
        tone: c.schemes.price.priceReturn >= 0 ? 'neutral' : 'negative',
      }),
    },
    {
      id: 'equal-weighted-return',
      label: 'Equal-weighted return',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.schemes.equal.priceReturn,
      getDeltaLabel: (c) => ({
        text: `vs Float: ${c.equalVsFloatSpread >= 0 ? '+' : ''}${(c.equalVsFloatSpread * 100).toFixed(2)}%`,
        tone: c.equalVsFloatSpread >= 0 ? 'positive' : 'negative',
      }),
    },
    {
      id: 'price-divisor',
      label: 'Price-weighted divisor',
      format: 'decimal',
      precision: 2,
      getValue: (c) => c.schemes.price.divisorEffective,
      getDeltaLabel: (c) => ({
        text:
          c.splitRatio > 1
            ? `A wt ${((c.schemes.price.initialWeights[0] ?? 0) * 100).toFixed(1)}% → ${((c.schemes.price.postSplitWeights[0] ?? 0) * 100).toFixed(1)}%`
            : 'V₀ anchored at 100.00',
        tone: c.splitRatio > 1 ? 'neutral' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'baseline-universe',
      label: 'Baseline 5-stock universe',
      tag: 'No split',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS },
      intuitionNote:
        'Same five stocks deliver 10.00% price-weighted, 20.91% float-cap, and 22.33% equal-weighted price returns over one period.',
    },
    {
      id: 'split-2-for-1',
      label: 'Stock A 2-for-1 split',
      tag: 'D: 1.50 → 1.25',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS, stockASplitRatio: 2, chartMode: 1 },
      intuitionNote:
        'The divisor falls to 1.25 to hold V_PRI at 100, yet Stock A drops from 33.3% to 20.0% weight while float-cap weights stay unchanged.',
    },
    {
      id: 'small-cap-surge',
      label: 'Small-cap surge',
      tag: 'P_E: $5 → $18',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS, stockEEndPrice: 18, chartMode: 0 },
      intuitionNote:
        'Because Stock E carries 20.0% equal weight versus just 3.3% price weight, a small-cap rally drives wide equal-weighted outperformance.',
    },
    {
      id: 'full-float-d',
      label: 'Full float on Stock D',
      tag: 'f_D: 20% → 100%',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS, stockDFloatFactor: 1.0, chartMode: 1 },
      intuitionNote:
        'Removing the free-float haircut expands Stock D’s weight in the float-cap index, converging it toward full market-cap weighting.',
    },
  ],
  storySteps: [
    {
      id: 'step-same-stocks',
      stepIndex: 1,
      title: 'One universe, five different outcomes',
      body: 'Index methodology determines who dominates performance. On the exact same five stocks, price weighting returns 10.00% while float-adjusted market-cap returns 20.91% and equal weighting reaches 22.33%.',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS, chartMode: 0 },
      highlightVarKey: 'floatD',
    },
    {
      id: 'step-small-cap-tilt',
      stepIndex: 2,
      title: 'Equal weighting amplifies small-cap winners',
      body: 'Stock E starts at only $5 per share, giving it a 3.3% price weight and 10.0% float-cap weight. Equal weighting assigns it 20.0%, so its doubling pushes equal-weighted returns ahead of cap-weighted benchmarks.',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS, stockEEndPrice: 16, chartMode: 0 },
      highlightVarKey: 'pe1',
    },
    {
      id: 'step-split-divisor',
      stepIndex: 3,
      title: 'Splits preserve index level but rewrite price weights',
      body: 'A 2-for-1 split on Stock A forces the price-weighted divisor down from 1.50 to 1.25 so the index stays at 100. Even with zero economic change, Stock A drops from 33.3% to 20.0% weight while float-cap weights do not move.',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS, stockASplitRatio: 2, chartMode: 1 },
      highlightVarKey: 'split',
    },
    {
      id: 'step-dividend-gap',
      stepIndex: 4,
      title: 'Total return always leads price return by dividend yield',
      body: 'Scaling cash dividends upward widens the vertical gap between total return and price return across every weighting method. Income-focused benchmarks diverge most noticeably over long horizons.',
      params: { ...DEFAULT_INDEX_WEIGHTING_PARAMS, dividendScale: 2.0, chartMode: 0 },
      highlightVarKey: 'divScale',
    },
  ],
  compute: (params) => computeIndexWeighting(params),
};
