import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeOptionForwardPayoff,
  DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
  MODE_CALL,
  MODE_COVERED_CALL,
  MODE_PUT,
  MODE_VS_FORWARD,
  SIDE_LONG_OR_CALL,
  SIDE_SHORT_OR_PUT,
  type OptionForwardPayoffParams,
  type OptionForwardPayoffResult,
} from '@/math/derivatives/option-forward-payoff';

export const optionForwardPayoffDefinition: VisualizerDefinition<
  OptionForwardPayoffParams,
  OptionForwardPayoffResult
> = {
  id: 'dv-option-forward-payoff-lab',
  slug: 'option-forward-payoff-lab',
  schemaVersion: 1,
  title: 'Forward commitments and option payoffs',
  subtitle:
    'Compare linear forward settlements against asymmetric European option hockey sticks, crossover thresholds, and covered call decompositions at expiration.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 7,
    topicSlug: 'derivatives',
    topicTitle: 'Derivatives',
    learningModules: [
      {
        number: 2,
        title: 'Forward Commitment and Contingent Claim Features and Instruments',
      },
      {
        number: 3,
        title: 'Derivative Benefits, Risks, and Issuer and Investor Uses',
      },
    ],
    losKeywords: [
      'forward commitment payoff',
      'European call and put profit',
      'option breakeven price',
      'forward vs option crossover',
      'covered call strategy',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Instrument view',
      symbolLatex: '\\text{mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.mode,
      options: [
        { value: MODE_CALL, label: 'Call' },
        { value: MODE_PUT, label: 'Put' },
        { value: MODE_VS_FORWARD, label: 'Vs. Fwd' },
        { value: MODE_COVERED_CALL, label: 'Covered' },
      ],
      group: 'Strategy structure',
    },
    {
      id: 'side',
      label: 'Position / comparison',
      symbolLatex: '\\text{side}',
      varKey: 'side',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.side,
      options: [
        { value: SIDE_LONG_OR_CALL, label: 'Long / Call' },
        { value: SIDE_SHORT_OR_PUT, label: 'Short / Put' },
      ],
      group: 'Strategy structure',
    },
    {
      id: 'strikePrice',
      label: 'Strike / forward price',
      symbolLatex: 'X = F_0(T)',
      varKey: 'strike',
      colorRole: 'accent',
      format: 'currency',
      precision: 2,
      min: 20,
      max: 2000,
      step: 5,
      defaultValue: DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.strikePrice,
      group: 'Contract terms',
    },
    {
      id: 'premium',
      label: 'Option premium',
      symbolLatex: 'c_0, p_0',
      varKey: 'prem',
      colorRole: 'series-b',
      format: 'currency',
      precision: 2,
      min: 0,
      max: 200,
      step: 0.5,
      defaultValue: DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.premium,
      dynamicBounds: (current) => {
        const isPut =
          Math.round(current.mode) === MODE_PUT ||
          (Math.round(current.mode) === MODE_VS_FORWARD &&
            Math.round(current.side) === SIDE_SHORT_OR_PUT);
        if (isPut) {
          return {
            max: Math.max(0, Math.min(200, current.strikePrice)),
            reason: 'Put premium cannot exceed the exercise price',
          };
        }
        return {};
      },
      group: 'Contract terms',
    },
    {
      id: 'spotAtMaturity',
      label: 'Spot price at maturity',
      symbolLatex: 'S_T',
      varKey: 'spot',
      colorRole: 'series-a',
      format: 'currency',
      precision: 2,
      min: 0,
      max: 2500,
      step: 5,
      defaultValue: DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.spotAtMaturity,
      group: 'Scenario probe',
    },
    {
      id: 'initialSpot',
      label: 'Initial spot (covered call)',
      symbolLatex: 'S_0',
      varKey: 's0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 2,
      min: 20,
      max: 2000,
      step: 5,
      defaultValue: DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.initialSpot,
      group: 'Contract terms',
    },
    {
      id: 'multiplier',
      label: 'Contract multiplier',
      symbolLatex: 'M',
      varKey: 'mult',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 1000,
      step: 1,
      defaultValue: DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.multiplier,
      group: 'Contract terms',
    },
  ],
  formulas: [
    {
      id: 'payoff-profit-identity',
      title: 'Expiration payoff and net profit',
      symbolicLatex:
        '\\begin{aligned} \\Pi_{\\text{call}} &= \\max\\!\\left(0,\\, \\htmlData{var=spot}{S_T} - \\htmlData{var=strike}{X}\\right) - \\htmlData{var=prem}{c_0} \\\\[4pt] \\Pi_{\\text{fwd}} &= \\htmlData{var=spot}{S_T} - \\htmlData{var=strike}{F_0(T)} \\end{aligned}',
      substitutedLatex: (_params, c) => {
        const sign = c.profitPerUnit < 0 ? '-' : '';
        const absProfit = Math.abs(c.profitPerUnit).toFixed(2);
        if (c.mode === MODE_COVERED_CALL) {
          return `\\Pi_{\\text{cov}} = (\\$${c.spotAtMaturity.toFixed(2)} - \\$${c.initialSpot.toFixed(2)}) - \\max(0,\\, \\$${c.spotAtMaturity.toFixed(2)} - \\$${c.strikePrice.toFixed(2)}) + \\$${c.premium.toFixed(2)} = ${sign}\\$${absProfit}`;
        }
        if (c.mode === MODE_PUT || (c.mode === MODE_VS_FORWARD && c.side === SIDE_SHORT_OR_PUT)) {
          const isShort = c.side === SIDE_SHORT_OR_PUT;
          const prefix = isShort ? '-' : '';
          const premSign = isShort ? '+' : '-';
          return `\\Pi_{\\text{put}} = ${prefix}\\max(0,\\, \\$${c.strikePrice.toFixed(2)} - \\$${c.spotAtMaturity.toFixed(2)}) ${premSign} \\$${c.premium.toFixed(2)} = ${sign}\\$${absProfit}`;
        }
        const isShortCall = c.mode === MODE_CALL && c.side === SIDE_SHORT_OR_PUT;
        const prefix = isShortCall ? '-' : '';
        const premSign = isShortCall ? '+' : '-';
        return `\\Pi_{\\text{call}} = ${prefix}\\max(0,\\, \\$${c.spotAtMaturity.toFixed(2)} - \\$${c.strikePrice.toFixed(2)}) ${premSign} \\$${c.premium.toFixed(2)} = ${sign}\\$${absProfit}`;
      },
      linkedVars: [
        { varKey: 'spot', label: 'S_T', meaning: 'Spot at expiration', colorRole: 'series-a' },
        { varKey: 'strike', label: 'X / F₀', meaning: 'Exercise or forward price', colorRole: 'accent' },
        { varKey: 'prem', label: 'c₀ / p₀', meaning: 'Upfront option premium', colorRole: 'series-b' },
      ],
    },
    {
      id: 'crossover-and-covered',
      title: 'Forward crossover thresholds and covered call',
      symbolicLatex:
        '\\begin{aligned} S_T^{\\text{call}=\\text{fwd}} &= \\htmlData{var=strike}{F_0(T)} - \\htmlData{var=prem}{c_0}, \\qquad S_T^{\\text{put}=\\text{fwd}} = \\htmlData{var=strike}{F_0(T)} + \\htmlData{var=prem}{p_0} \\\\[4pt] \\Pi_{\\text{cov}} &= (\\htmlData{var=spot}{S_T} - \\htmlData{var=s0}{S_0}) - \\max(0,\\, \\htmlData{var=spot}{S_T} - \\htmlData{var=strike}{X}) + \\htmlData{var=prem}{c_0} \\end{aligned}',
      substitutedLatex: (_params, c) => {
        if (c.crossoverPrice !== null && c.crossoverProfitPerUnit !== null) {
          const crossSign = c.crossoverProfitPerUnit < 0 ? '-' : '+';
          return `S_T^* = \\$${c.crossoverPrice.toFixed(2)} \\quad (\\text{both yield } ${crossSign}\\$${Math.abs(c.crossoverProfitPerUnit).toFixed(2)}/\\text{unit})`;
        }
        const maxP = c.maxProfitPerUnit === null ? '\\infty' : `\\$${c.maxProfitPerUnit.toFixed(2)}`;
        const maxL = c.maxLossPerUnit === null ? '-\\infty' : `${c.maxLossPerUnit < 0 ? '-' : ''}\\$${Math.abs(c.maxLossPerUnit).toFixed(2)}`;
        return `\\text{Breakeven } S_T = \\$${c.breakevenPrice.toFixed(2)}, \\quad \\Pi \\in [${maxL},\\, ${maxP}]`;
      },
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'profit-per-unit',
      label: 'Profit per unit',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.profitPerUnit,
      getDeltaLabel: (c) => ({
        text: `Payoff: $${c.payoffPerUnit.toFixed(2)}`,
        tone: c.profitPerUnit > 0 ? 'positive' : c.profitPerUnit < 0 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'total-profit',
      label: 'Total contract profit',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.totalProfit,
      getDeltaLabel: (c) => ({
        text: `${c.multiplier} unit multiplier`,
        tone: c.totalProfit > 0 ? 'positive' : c.totalProfit < 0 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'breakeven',
      label: 'Breakeven spot',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.breakevenPrice,
      getDeltaLabel: (c) => {
        const diff = c.spotAtMaturity - c.breakevenPrice;
        return {
          text: `${diff >= 0 ? '+' : '-'}$${Math.abs(diff).toFixed(2)} from S_T`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'crossover-or-fwd',
      label: 'Long forward profit',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.forwardProfitPerUnit,
      getDeltaLabel: (c) =>
        c.crossoverPrice !== null
          ? {
              text: `Cross at $${c.crossoverPrice.toFixed(2)}`,
              tone: 'neutral',
            }
          : {
              text: `Total: $${c.totalForwardProfit.toFixed(0)}`,
              tone: c.forwardProfitPerUnit >= 0 ? 'positive' : 'negative',
            },
    },
  ],
  presets: [
    {
      id: 'index-call-vs-fwd',
      label: 'Index call vs. forward',
      tag: 'X = $1,240',
      params: {
        mode: MODE_VS_FORWARD,
        side: SIDE_LONG_OR_CALL,
        strikePrice: 1240,
        premium: 24.85,
        spotAtMaturity: 1280,
        multiplier: 100,
      },
      intuitionNote:
        'A long call caps downside at the premium paid while trailing the long forward by that same premium whenever spot closes above the crossover.',
    },
    {
      id: 'gold-forward-settlement',
      label: 'Gold forward settlement',
      tag: '100 oz',
      params: {
        mode: MODE_VS_FORWARD,
        side: SIDE_LONG_OR_CALL,
        strikePrice: 1792.13,
        premium: 30,
        spotAtMaturity: 1780.5,
        multiplier: 100,
      },
      intuitionNote:
        'Below the forward price, the firm commitment loses dollar-for-dollar on every ounce with no floor, producing a $1,163 loss on 100 ounces.',
    },
    {
      id: 'short-put-downside',
      label: 'Short put tail risk',
      tag: 'X = $30',
      params: {
        mode: MODE_PUT,
        side: SIDE_SHORT_OR_PUT,
        strikePrice: 30,
        premium: 5,
        spotAtMaturity: 18,
        multiplier: 1,
      },
      intuitionNote:
        'Writing a put caps upside at the $5 premium while exposing the seller to up to $25 of downside loss if the underlying falls toward zero.',
    },
    {
      id: 'covered-call-overlay',
      label: 'Covered call income cap',
      tag: 'S₀ = $1,180.95',
      params: {
        mode: MODE_COVERED_CALL,
        side: SIDE_LONG_OR_CALL,
        initialSpot: 1180.95,
        strikePrice: 1240,
        premium: 24.85,
        spotAtMaturity: 1280,
        multiplier: 100,
      },
      intuitionNote:
        'Selling a call against an existing long position cushions small declines by the premium received in exchange for capping gains above the strike price.',
    },
  ],
  storySteps: [
    {
      id: 'step-kink',
      stepIndex: 1,
      title: 'Options bend sharply at the strike price',
      body: 'Unlike a linear forward commitment, a European option gives the buyer the right rather than the obligation to transact. Below the strike price, a long call expires worthless and its payoff line stays flat at zero.',
      params: {
        mode: MODE_CALL,
        side: SIDE_LONG_OR_CALL,
        strikePrice: 1240,
        premium: 24.85,
        spotAtMaturity: 1240,
        multiplier: 100,
      },
      highlightVarKey: 'strike',
    },
    {
      id: 'step-breakeven',
      stepIndex: 2,
      title: 'Profit shifts down by the upfront premium',
      body: 'The dashed payoff curve never turns negative for an option buyer, but net profit subtracts the premium paid up front. A long call must clear X + c₀ before it earns a positive profit.',
      params: {
        mode: MODE_CALL,
        side: SIDE_LONG_OR_CALL,
        strikePrice: 1240,
        premium: 24.85,
        spotAtMaturity: 1264.85,
        multiplier: 100,
      },
      highlightVarKey: 'prem',
    },
    {
      id: 'step-crossover',
      stepIndex: 3,
      title: 'Contingent claims cross firm commitments exactly once',
      body: 'When strike equals the forward price, a long call and a long forward earn identical profit at F₀(T) - c₀. Below that crossover the call protects against further losses; above it the forward leads by c₀ per unit.',
      params: {
        mode: MODE_VS_FORWARD,
        side: SIDE_LONG_OR_CALL,
        strikePrice: 1240,
        premium: 24.85,
        spotAtMaturity: 1215.15,
        multiplier: 100,
      },
      highlightVarKey: 'spot',
    },
    {
      id: 'step-covered',
      stepIndex: 4,
      title: 'Covered calls trade upside above strike for cushion',
      body: 'Combining long stock with a short call lowers the breakeven point to S₀ - c₀. Once spot moves past the strike price, gains on the stock are offset dollar-for-dollar by losses on the short call.',
      params: {
        mode: MODE_COVERED_CALL,
        side: SIDE_LONG_OR_CALL,
        initialSpot: 1180.95,
        strikePrice: 1240,
        premium: 24.85,
        spotAtMaturity: 1280,
        multiplier: 100,
      },
      highlightVarKey: 's0',
    },
  ],
  compute: (params) => computeOptionForwardPayoff(params),
};
