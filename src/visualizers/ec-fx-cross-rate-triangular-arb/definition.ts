import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeFxCrossRate,
  DEFAULT_FX_CROSS_RATE_PARAMS,
  type FxCrossRateOutput,
  type FxCrossRateParams,
} from '@/math/economics/fx-cross-rate';

export const fxCrossRateDefinition: VisualizerDefinition<
  FxCrossRateParams,
  FxCrossRateOutput
> = {
  id: 'ec-fx-cross-rate-triangular-arb',
  slug: 'fx-cross-rate-triangular-arb',
  schemaVersion: 1,
  title: 'FX cross-rate calculator and triangular arbitrage loop',
  subtitle:
    'Cancel a pivot currency across two spot quotes to derive the implied cross-rate and trace riskless triangular arbitrage whenever a dealer quote diverges.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 2,
    topicSlug: 'economics',
    topicTitle: 'Economics',
    learningModules: [
      { number: 8, title: 'Exchange Rate Calculations' },
    ],
    losKeywords: [
      'cross-rate',
      'triangular arbitrage',
      'base currency',
      'price currency',
      'pivot currency',
      'spot exchange rate',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'quoteMode',
      label: 'Quote convention',
      symbolLatex: '\\text{mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_FX_CROSS_RATE_PARAMS.quoteMode,
      options: [
        { value: 0, label: 'Direct multiply' },
        { value: 1, label: 'Invert leg 1' },
      ],
      group: 'Cross-rate setup',
    },
    {
      id: 'leg1Spot',
      label: 'Leg 1 spot rate',
      symbolLatex: 'S_1',
      varKey: 's1',
      colorRole: 'accent',
      format: 'decimal',
      precision: 4,
      min: 0.01,
      max: 300,
      step: 0.0001,
      defaultValue: DEFAULT_FX_CROSS_RATE_PARAMS.leg1Spot,
      group: 'Cross-rate setup',
    },
    {
      id: 'leg2Spot',
      label: 'Leg 2 spot rate',
      symbolLatex: 'S_2',
      varKey: 's2',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 4,
      min: 0.01,
      max: 300,
      step: 0.01,
      defaultValue: DEFAULT_FX_CROSS_RATE_PARAMS.leg2Spot,
      group: 'Cross-rate setup',
    },
    {
      id: 'dealerCross',
      label: 'Dealer cross-rate quote',
      symbolLatex: 'Q_{\\text{dealer}}',
      varKey: 'qd',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 4,
      min: 0.01,
      max: 500,
      step: 0.01,
      defaultValue: DEFAULT_FX_CROSS_RATE_PARAMS.dealerCross,
      group: 'Dealer quote & size',
    },
    {
      id: 'notionalBase',
      label: 'Base notional (A)',
      symbolLatex: 'N_{\\text{base}}',
      varKey: 'nBase',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1000,
      max: 10000000,
      step: 10000,
      defaultValue: DEFAULT_FX_CROSS_RATE_PARAMS.notionalBase,
      group: 'Dealer quote & size',
    },
  ],
  formulas: [
    {
      id: 'fx-cross-rate-arb',
      title: 'Implied cross-rate and triangular arbitrage profit',
      symbolicLatex:
        'Q_{\\text{implied}} = \\htmlData{var=s1}{S_1}^{\\htmlData{var=mode}{\\pm 1}} \\times \\htmlData{var=s2}{S_2} \\qquad \\Pi_{\\text{arb}} = \\htmlData{var=nBase}{N_{\\text{base}}} \\left|\\htmlData{var=qd}{Q_{\\text{dealer}}} - Q_{\\text{implied}}\\right|',
      substitutedLatex: (_params, c) => {
        const leg1Term =
          c.quoteMode === 0
            ? `${c.leg1Spot.toFixed(4)}`
            : `(${c.leg1Spot.toFixed(4)})^{-1}`;
        return `Q_{\\text{implied}} = ${leg1Term} \\times ${c.leg2Spot.toFixed(4)} = ${c.impliedCross.toFixed(4)} \\qquad \\Pi_{\\text{arb}} = ${Math.round(c.notionalBase).toLocaleString('en-US')} \\times |${c.dealerCross.toFixed(4)} - ${c.impliedCross.toFixed(4)}| = ${c.arbProfitPriceCcy.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\\;\\text{C}`;
      },
      linkedVars: [
        {
          varKey: 'mode',
          label: '±1',
          meaning: 'Multiply (+1) or invert leg 1 (−1)',
          colorRole: 'neutral',
        },
        {
          varKey: 's1',
          label: 'S₁',
          meaning: 'Leg 1 spot rate (C/B or A/B)',
          colorRole: 'accent',
        },
        {
          varKey: 's2',
          label: 'S₂',
          meaning: 'Leg 2 spot rate (B/A or C/B)',
          colorRole: 'series-a',
        },
        {
          varKey: 'qd',
          label: 'Q_dealer',
          meaning: 'Direct dealer cross-rate (C/A)',
          colorRole: 'series-b',
        },
        {
          varKey: 'nBase',
          label: 'N_base',
          meaning: 'Base currency A notional traded',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'fx-mispricing-spread',
      title: 'Dealer mispricing and percentage arbitrage yield',
      symbolicLatex:
        '\\Delta Q = Q_{\\text{dealer}} - Q_{\\text{implied}}, \\qquad \\text{Spread (bps)} = \\frac{\\Delta Q}{Q_{\\text{implied}}} \\times 10{,}000',
      substitutedLatex: (_params, c) => {
        const sign = c.mispricing >= 0 ? '+' : '';
        const bpsSign = c.mispricingBps >= 0 ? '+' : '';
        return `\\Delta Q = ${c.dealerCross.toFixed(4)} - ${c.impliedCross.toFixed(4)} = ${sign}${c.mispricing.toFixed(4)}\\;\\text{C/A} \\qquad \\text{Spread} = ${bpsSign}${c.mispricingBps.toFixed(2)}\\;\\text{bps}`;
      },
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'implied-cross',
      label: 'Implied cross-rate',
      format: 'decimal',
      precision: 4,
      getValue: (c) => c.impliedCross,
      getDeltaLabel: (c) => ({
        text: c.quoteMode === 0 ? 'C/B × B/A = C/A' : '(A/B)⁻¹ × C/B = C/A',
        tone: 'neutral',
      }),
    },
    {
      id: 'dealer-cross',
      label: 'Dealer quote',
      format: 'decimal',
      precision: 4,
      getValue: (c) => c.dealerCross,
      getDeltaLabel: (c) => ({
        text: c.isNoArbitrage
          ? 'Aligned with implied'
          : c.mispricing > 0
            ? 'Overprices base A'
            : 'Underprices base A',
        tone: c.isNoArbitrage ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'mispricing-spread',
      label: 'Mispricing spread',
      format: 'bps',
      precision: 2,
      getValue: (c) => c.mispricingBps,
      getDeltaLabel: (c) => {
        const sign = c.mispricing >= 0 ? '+' : '';
        return {
          text: `${sign}${c.mispricing.toFixed(4)} C/A`,
          tone: c.isNoArbitrage ? 'neutral' : 'positive',
        };
      },
    },
    {
      id: 'arb-profit',
      label: 'Riskless arb profit',
      format: 'decimal',
      precision: 2,
      getValue: (c) => c.arbProfitPriceCcy,
      getDeltaLabel: (c) => ({
        text: c.isNoArbitrage
          ? 'No-arbitrage equilibrium'
          : `${(c.arbProfitPct * 100).toFixed(3)}% in price ccy C`,
        tone: c.isNoArbitrage ? 'neutral' : 'positive',
      }),
    },
  ],
  presets: [
    {
      id: 'jpy-cad-arb',
      label: 'JPY/CAD triangular arbitrage',
      tag: '86.20 vs 85.98',
      params: {
        quoteMode: 1,
        leg1Spot: 1.302,
        leg2Spot: 111.94,
        dealerCross: 86.2,
        notionalBase: 1_000_000,
      },
      intuitionNote:
        'Inverting CAD/USD puts USD in the numerator to cancel JPY/USD, exposing a dealer quote 26 bps rich.',
    },
    {
      id: 'zar-sek-arb',
      label: 'ZAR/SEK practice arbitrage',
      tag: '1.1210 vs 1.1168',
      params: {
        quoteMode: 1,
        leg1Spot: 0.9149,
        leg2Spot: 1.0218,
        dealerCross: 1.121,
        notionalBase: 1_000_000,
      },
      intuitionNote:
        'Dividing CNY/SEK by CNY/ZAR sets the synthetic rate at 1.1168; selling SEK to the dealer at 1.1210 locks in ZAR 4,156.63.',
    },
    {
      id: 'cad-eur-fair',
      label: 'CAD/EUR direct multiply (fair)',
      tag: '1.5235 fair',
      params: {
        quoteMode: 0,
        leg1Spot: 1.302,
        leg2Spot: 1.1701,
        dealerCross: 1.5235,
        notionalBase: 1_000_000,
      },
      intuitionNote:
        'When the pivot already sits opposite across both quotes, direct multiplication cancels it with near-zero spread.',
    },
    {
      id: 'dealer-underpriced',
      label: 'Dealer underpriced reverse loop',
      tag: '85.75 vs 85.98',
      params: {
        quoteMode: 1,
        leg1Spot: 1.302,
        leg2Spot: 111.94,
        dealerCross: 85.75,
        notionalBase: 1_000_000,
      },
      intuitionNote:
        'When a dealer quotes below the synthetic cross-rate, the profitable loop reverses to buy base A from the dealer.',
    },
  ],
  storySteps: [
    {
      id: 'step-invert-pivot',
      stepIndex: 1,
      title: 'Align the pivot currency so it cancels',
      body: 'To derive a cross-rate C/A from two spot quotes sharing pivot B, B must appear once in the numerator and once in the denominator. Here both legs are quoted over USD, so inverting CAD/USD flips USD into position.',
      params: {
        quoteMode: 1,
        leg1Spot: 1.302,
        leg2Spot: 111.94,
        dealerCross: 86.2,
        notionalBase: 1_000_000,
      },
      highlightVarKey: 'mode',
    },
    {
      id: 'step-sell-rich-dealer',
      stepIndex: 2,
      title: 'Sell the overpriced base directly to the dealer',
      body: 'The dealer quotes 86.20 while the synthetic cross-rate is 85.9754. Selling 1,000,000 units of base A directly to the dealer collects more price currency C than it costs to rebuild A through pivot B.',
      params: {
        quoteMode: 1,
        leg1Spot: 1.302,
        leg2Spot: 111.94,
        dealerCross: 86.2,
        notionalBase: 1_000_000,
      },
      highlightVarKey: 'qd',
    },
    {
      id: 'step-reverse-loop',
      stepIndex: 3,
      title: 'Underpriced quotes reverse the arbitrage loop',
      body: 'Drop the dealer quote to 85.75 and every arrow on the triangle reverses. Now the trader buys base A cheaply from the dealer and sells A back into pivot B and price currency C at the higher implied rate.',
      params: {
        quoteMode: 1,
        leg1Spot: 1.302,
        leg2Spot: 111.94,
        dealerCross: 85.75,
        notionalBase: 1_000_000,
      },
      highlightVarKey: 's2',
    },
    {
      id: 'step-direct-multiply',
      stepIndex: 4,
      title: 'Direct multiplication leaves no riskless profit',
      body: 'When spot quotes already place pivot B opposite (C/B and B/A), multiply S₁ and S₂ directly without inverting. A dealer quoting 1.5235 aligns closely with 1.5234702, closing the arbitrage cycle.',
      params: {
        quoteMode: 0,
        leg1Spot: 1.302,
        leg2Spot: 1.1701,
        dealerCross: 1.5235,
        notionalBase: 1_000_000,
      },
      highlightVarKey: 's1',
    },
  ],
  compute: (params) => computeFxCrossRate(params),
};
