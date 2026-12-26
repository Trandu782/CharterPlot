import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_REAL_FX_ASYMMETRY_PARAMS,
  computeRealFxAsymmetry,
  type RealFxAsymmetryOutput,
  type RealFxAsymmetryParams,
} from '@/math/economics/real-fx-asymmetry';

function fmtSignedPct(val: number, precision = 2): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val >= 0 ? '+' : '-';
  return `${sign}${Math.abs(val * 100).toFixed(precision)}\\%`;
}

function fmtSignedBalance(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${Math.abs(val).toFixed(1)}\\%`;
}

export const realFxAsymmetryDefinition: VisualizerDefinition<
  RealFxAsymmetryParams,
  RealFxAsymmetryOutput
> = {
  id: 'ec-real-fx-quote-asymmetry',
  slug: 'real-fx-quote-asymmetry',
  schemaVersion: 1,
  title: 'Real exchange rate, quote inversion and twin deficits',
  subtitle:
    'Separate exact real FX changes from linear inflation approximations, map convex reciprocal quote asymmetry, flip two-sided dealer quotes, and balance trade against private and fiscal saving.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 2,
    topicSlug: 'economics',
    topicTitle: 'Economics',
    learningModules: [
      { number: 7, title: 'Capital Flows and the FX Market' },
    ],
    losKeywords: [
      'real exchange rate',
      'nominal exchange rate',
      'inflation differential',
      'quote inversion',
      'bid-offer spread',
      'twin deficits',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'spotInitial',
      label: 'Initial spot rate (d/f)',
      symbolLatex: 'S_{d/f,0}',
      varKey: 's0',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 4,
      min: 0.05,
      max: 200,
      step: 0.001,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.spotInitial,
      group: 'Nominal & real FX',
    },
    {
      id: 'nominalChange',
      label: 'Nominal spot change (d/f)',
      symbolLatex: '\\%\\Delta S_{d/f}',
      varKey: 'ds',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.5,
      max: 1.0,
      step: 0.005,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.nominalChange,
      group: 'Nominal & real FX',
    },
    {
      id: 'foreignInflation',
      label: 'Foreign inflation',
      symbolLatex: '\\%\\Delta P_f',
      varKey: 'pf',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.05,
      max: 0.4,
      step: 0.0025,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.foreignInflation,
      group: 'Nominal & real FX',
    },
    {
      id: 'domesticInflation',
      label: 'Domestic inflation',
      symbolLatex: '\\%\\Delta P_d',
      varKey: 'pd',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.05,
      max: 0.4,
      step: 0.0025,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.domesticInflation,
      group: 'Nominal & real FX',
    },
    {
      id: 'dealerBid',
      label: 'Dealer bid (d/f)',
      symbolLatex: '\\text{Bid}_{d/f}',
      varKey: 'bid',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 4,
      min: 0.05,
      max: 200,
      step: 0.001,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.dealerBid,
      group: 'Two-sided quote flip',
    },
    {
      id: 'bidOfferSpread',
      label: 'Bid–offer spread (d/f)',
      symbolLatex: '\\text{spread}',
      varKey: 'spread',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 4,
      min: 0.0001,
      max: 0.05,
      step: 0.0001,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.bidOfferSpread,
      group: 'Two-sided quote flip',
    },
    {
      id: 'privateBalance',
      label: 'Private saving balance (S − I)',
      symbolLatex: 'S - I',
      varKey: 'si',
      colorRole: 'series-a',
      unit: '%',
      format: 'decimal',
      precision: 1,
      min: -15,
      max: 15,
      step: 0.5,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.privateBalance,
      group: 'Twin deficits (% GDP)',
    },
    {
      id: 'fiscalBalance',
      label: 'Fiscal balance (T − G)',
      symbolLatex: 'T - G',
      varKey: 'tg',
      colorRole: 'series-b',
      unit: '%',
      format: 'decimal',
      precision: 1,
      min: -15,
      max: 15,
      step: 0.5,
      defaultValue: DEFAULT_REAL_FX_ASYMMETRY_PARAMS.fiscalBalance,
      group: 'Twin deficits (% GDP)',
    },
  ],
  formulas: [
    {
      id: 'real-fx-change',
      title: 'Exact vs. linear real exchange rate change',
      symbolicLatex:
        '\\%\\Delta R_{d/f} = \\left(1 + \\htmlData{var=ds}{\\%\\Delta S_{d/f}}\\right)\\frac{1 + \\htmlData{var=pf}{\\%\\Delta P_f}}{1 + \\htmlData{var=pd}{\\%\\Delta P_d}} - 1 \\approx \\htmlData{var=ds}{\\%\\Delta S_{d/f}} + \\htmlData{var=pf}{\\%\\Delta P_f} - \\htmlData{var=pd}{\\%\\Delta P_d}',
      substitutedLatex: (_params, out) =>
        `\\%\\Delta R_{d/f} = (${(1 + out.nominalChange).toFixed(4)})\\frac{${(1 + out.foreignInflation).toFixed(4)}}{${(1 + out.domesticInflation).toFixed(4)}} - 1 = ${fmtSignedPct(out.exactRealChange, 2)} \\quad (\\text{approx } ${fmtSignedPct(out.approxRealChange, 2)})`,
      linkedVars: [
        { varKey: 'ds', label: '%ΔS', meaning: 'Nominal spot rate change (d/f)', colorRole: 'accent' },
        { varKey: 'pf', label: '%ΔP_f', meaning: 'Foreign price inflation', colorRole: 'series-a' },
        { varKey: 'pd', label: '%ΔP_d', meaning: 'Domestic price inflation', colorRole: 'series-b' },
      ],
    },
    {
      id: 'inversion-and-identity',
      title: 'Quote inversion, bid–offer flip and twin deficits',
      symbolicLatex:
        '\\%\\Delta S_{f/d} = \\frac{1}{1 + \\htmlData{var=ds}{\\%\\Delta S_{d/f}}} - 1, \\quad \\text{Bid}_{f/d} = \\frac{1}{\\htmlData{var=bid}{\\text{Bid}_{d/f}} + \\htmlData{var=spread}{\\text{spread}}}, \\quad X - M = (\\htmlData{var=si}{S - I}) + (\\htmlData{var=tg}{T - G})',
      substitutedLatex: (_params, out) =>
        `\\%\\Delta S_{f/d} = ${fmtSignedPct(out.reciprocalChange, 2)}, \\quad \\text{Bid}_{f/d} = ${out.bidFd.toFixed(5)} < ${out.offerFd.toFixed(5)}, \\quad X - M = ${fmtSignedBalance(out.tradeBalance)}`,
      linkedVars: [
        { varKey: 's0', label: 'S₀', meaning: 'Initial spot rate (d/f)', colorRole: 'neutral' },
        { varKey: 'bid', label: 'Bid', meaning: 'Dealer bid quote (d/f)', colorRole: 'neutral' },
        { varKey: 'spread', label: 'spread', meaning: 'Dealer bid–offer spread', colorRole: 'neutral' },
        { varKey: 'si', label: 'S−I', meaning: 'Private saving minus investment (% GDP)', colorRole: 'series-a' },
        { varKey: 'tg', label: 'T−G', meaning: 'Government fiscal balance (% GDP)', colorRole: 'series-b' },
      ],
    },
  ],
  kpis: [
    {
      id: 'exact-real-fx',
      label: 'Exact real FX ΔR',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.exactRealChange,
      getDeltaLabel: (out) => ({
        text: `Approx ${(out.approxRealChange * 100).toFixed(2)}% · err ${(out.approximationError * 10000).toFixed(1)} bps`,
        tone:
          out.purchasingPowerDirection === 'gain'
            ? 'positive'
            : out.purchasingPowerDirection === 'loss'
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'reciprocal-change',
      label: 'Reciprocal Δ(1/S)',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.reciprocalChange,
      getDeltaLabel: (out) => ({
        text: `Gap vs −%ΔS: +${(out.asymmetryGap * 100).toFixed(2)}%`,
        tone: out.asymmetryGap > 0.01 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'inverted-bid-offer',
      label: 'Inverted bid–offer',
      format: 'decimal',
      precision: 5,
      getValue: (out) => out.bidFd,
      getDeltaLabel: (out) => ({
        text: `Offer ${out.offerFd.toFixed(5)} (bid < offer)`,
        tone: 'neutral',
      }),
    },
    {
      id: 'trade-balance',
      label: 'Trade balance X−M',
      format: 'decimal',
      precision: 1,
      getValue: (out) => out.tradeBalance,
      getDeltaLabel: (out) => ({
        text: `% GDP · (${out.privateBalance >= 0 ? '+' : ''}${out.privateBalance.toFixed(1)}) + (${out.fiscalBalance >= 0 ? '+' : ''}${out.fiscalBalance.toFixed(1)})`,
        tone:
          out.tradeBalance > 0
            ? 'positive'
            : out.tradeBalance < 0
              ? 'negative'
              : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'gbp-eur-real-baseline',
      label: 'GBP/EUR real FX baseline',
      tag: '+10% · +5% / +2%',
      params: {
        spotInitial: 1.15,
        nominalChange: 0.1,
        foreignInflation: 0.05,
        domesticInflation: 0.02,
        dealerBid: 18.858,
        bidOfferSpread: 0.002,
        privateBalance: 2.0,
        fiscalBalance: -5.0,
      },
      intuitionNote:
        'A 10% nominal rise combined with higher foreign inflation lifts exact real FX by +13.24%, slightly above the +13.00% linear sum.',
    },
    {
      id: 'inr-usd-inflation-offset',
      label: 'INR/USD 2018 inflation offset',
      tag: '+6.7% · +2.5% / +4.7%',
      params: {
        spotInitial: 68.4,
        nominalChange: 0.067,
        foreignInflation: 0.025,
        domesticInflation: 0.047,
        dealerBid: 68.38,
        bidOfferSpread: 0.02,
        privateBalance: 1.5,
        fiscalBalance: -3.5,
      },
      intuitionNote:
        'Faster domestic inflation partially offsets nominal depreciation, pulling the exact real change down from +6.70% to +4.46%.',
    },
    {
      id: 'usd-eur-mxn-quote-flip',
      label: 'USD/EUR & MXN/USD quote flip',
      tag: '1.15 → 1.20 · 18.858–18.860',
      params: {
        spotInitial: 1.15,
        nominalChange: 1.2 / 1.15 - 1,
        foreignInflation: 0.02,
        domesticInflation: 0.02,
        dealerBid: 18.858,
        bidOfferSpread: 0.002,
        privateBalance: 3.0,
        fiscalBalance: -3.0,
      },
      intuitionNote:
        'A +4.35% appreciation of the base currency matches a −4.17% drop in the price currency, while inverting MXN/USD swaps bid and offer diagonally.',
    },
    {
      id: 'crash-asymmetry-twin-deficit',
      label: 'Severe −50% crash & twin deficit',
      tag: '−50% → +100% · X−M −7%',
      params: {
        spotInitial: 1.2,
        nominalChange: -0.5,
        foreignInflation: 0.08,
        domesticInflation: 0.02,
        dealerBid: 18.858,
        bidOfferSpread: 0.025,
        privateBalance: -1.0,
        fiscalBalance: -6.0,
      },
      intuitionNote:
        'Convex inversion makes a 50% slide require a full 100% rebound to restore parity, while simultaneous private and fiscal deficits widen the external gap to −7.0% of GDP.',
    },
  ],
  storySteps: [
    {
      id: 'step-real-fx-error',
      stepIndex: 1,
      title: 'Multiplicative compounding separates exact from approximate real FX',
      body: 'Adding nominal depreciation and the inflation differential gives a quick estimate, but cross-product terms grow noticeably during large FX swings or inflation gaps. Rising R_{d/f} means foreign goods become costlier in domestic terms.',
      params: {
        nominalChange: 0.1,
        foreignInflation: 0.05,
        domesticInflation: 0.02,
      },
      highlightVarKey: 'ds',
    },
    {
      id: 'step-inflation-offset',
      stepIndex: 2,
      title: 'Higher domestic inflation absorbs nominal depreciation',
      body: 'When domestic prices climb faster than foreign prices, the real exchange rate shifts by less than the nominal spot move. Switch to the heatmap view to see where exact curvature diverges from simple addition.',
      params: {
        nominalChange: 0.067,
        foreignInflation: 0.025,
        domesticInflation: 0.047,
      },
      highlightVarKey: 'pd',
    },
    {
      id: 'step-convex-asymmetry',
      stepIndex: 3,
      title: 'Reciprocal percentage moves bow strictly above the symmetric line',
      body: 'Because 1/(1 + x) − 1 is convex, the inverse currency always outperforms a naive sign flip. Losing 50% of base-currency value means the counter-currency has doubled by +100%.',
      params: {
        spotInitial: 1.15,
        nominalChange: -0.5,
        dealerBid: 18.858,
        bidOfferSpread: 0.002,
      },
      highlightVarKey: 'bid',
    },
    {
      id: 'step-twin-deficits',
      stepIndex: 4,
      title: 'Trade balances mirror combined private and fiscal saving',
      body: 'In the national income identity X − M = (S − I) + (T − G), a fiscal deficit financed without matching private surplus must be funded by foreign capital inflows and a matching trade deficit.',
      params: {
        privateBalance: 2.0,
        fiscalBalance: -5.0,
      },
      highlightVarKey: 'tg',
    },
  ],
  compute: (params) => computeRealFxAsymmetry(params),
};
