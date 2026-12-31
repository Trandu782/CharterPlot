import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeOnePeriodBinomial,
  DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS,
  type OnePeriodBinomialOutput,
  type OnePeriodBinomialParams,
} from '@/math/derivatives/one-period-binomial';

function fmtCurrencyLatex(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(value).toFixed(decimals)}`;
}

export const onePeriodBinomialDefinition: VisualizerDefinition<
  OnePeriodBinomialParams,
  OnePeriodBinomialOutput
> = {
  id: 'dv-one-period-binomial-option-pricing',
  slug: 'one-period-binomial-option-pricing',
  schemaVersion: 1,
  title: 'One-period binomial option pricing',
  subtitle:
    'Price European calls and puts via hedged portfolio replication and risk-neutral probability, verify put-call parity, and confirm invariance to real-world probability q.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 7,
    topicSlug: 'derivatives',
    topicTitle: 'Derivatives',
    learningModules: [
      {
        number: 10,
        title: 'Valuing a Derivative Using a One-Period Binomial Model',
      },
    ],
    losKeywords: [
      'one-period binomial model',
      'hedge ratio',
      'risk-neutral probability',
      'no-arbitrage replication',
      'real-world probability invariance',
      'put-call parity',
      'negative risk-free rate',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'optionType',
      label: 'Option type',
      symbolLatex: '\\text{Type}',
      varKey: 'optType',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.optionType,
      options: [
        { value: 0, label: 'Call (c₀)' },
        { value: 1, label: 'Put (p₀)' },
      ],
      group: 'Option contract',
    },
    {
      id: 'spotPrice',
      label: 'Initial spot price (S₀)',
      symbolLatex: 'S_0',
      varKey: 'spot',
      colorRole: 'accent',
      unit: '$',
      format: 'currency',
      precision: 2,
      min: 10,
      max: 10000,
      step: 1,
      defaultValue: DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.spotPrice,
      group: 'Option contract',
    },
    {
      id: 'exercisePrice',
      label: 'Exercise price (X)',
      symbolLatex: 'X',
      varKey: 'strike',
      colorRole: 'series-b',
      unit: '$',
      format: 'currency',
      precision: 2,
      min: 10,
      max: 10000,
      step: 1,
      defaultValue: DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.exercisePrice,
      group: 'Option contract',
    },
    {
      id: 'upReturn',
      label: 'Up gross return (Rᵤ)',
      symbolLatex: 'R_u',
      varKey: 'ru',
      colorRole: 'series-a',
      format: 'ratio',
      precision: 3,
      min: 1.02,
      max: 1.8,
      step: 0.005,
      defaultValue: DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.upReturn,
      dynamicBounds: (curr) => {
        const minRu = Number((1 + curr.riskFreeRate + 0.01).toFixed(4));
        return {
          min: minRu,
          max: 1.8,
          reason:
            curr.upReturn <= minRu + 1e-6
              ? `Requires Rᵤ > 1 + r (${(1 + curr.riskFreeRate).toFixed(3)}) for no-arbitrage (0 < π < 1).`
              : undefined,
        };
      },
      group: 'Binomial tree',
    },
    {
      id: 'downReturn',
      label: 'Down gross return (R_d)',
      symbolLatex: 'R_d',
      varKey: 'rd',
      colorRole: 'series-b',
      format: 'ratio',
      precision: 3,
      min: 0.4,
      max: 0.98,
      step: 0.005,
      defaultValue: DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.downReturn,
      dynamicBounds: (curr) => {
        const maxRd = Number((1 + curr.riskFreeRate - 0.01).toFixed(4));
        return {
          min: 0.4,
          max: Math.min(0.98, maxRd),
          reason:
            curr.downReturn >= Math.min(0.98, maxRd) - 1e-6
              ? `Requires R_d < 1 + r (${(1 + curr.riskFreeRate).toFixed(3)}) for no-arbitrage (0 < π < 1).`
              : undefined,
        };
      },
      group: 'Binomial tree',
    },
    {
      id: 'riskFreeRate',
      label: 'Risk-free rate per period (r)',
      symbolLatex: 'r',
      varKey: 'rf',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.0005,
      defaultValue: DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.riskFreeRate,
      dynamicBounds: (curr) => {
        const minRf = Math.max(-0.02, Number((curr.downReturn - 1 + 0.0025).toFixed(4)));
        const maxRf = Math.min(0.15, Number((curr.upReturn - 1 - 0.0025).toFixed(4)));
        const clampedMin = Math.min(minRf, maxRf);
        return {
          min: clampedMin,
          max: maxRf,
          reason:
            curr.riskFreeRate <= clampedMin + 1e-6 || curr.riskFreeRate >= maxRf - 1e-6
              ? `Bounded by R_d < 1 + r < Rᵤ so risk-neutral probability π stays inside (0, 1).`
              : undefined,
        };
      },
      group: 'Binomial tree',
    },
    {
      id: 'realWorldUpProb',
      label: 'Real-world up probability (q)',
      symbolLatex: 'q',
      varKey: 'qProb',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.05,
      max: 0.95,
      step: 0.05,
      defaultValue: DEFAULT_ONE_PERIOD_BINOMIAL_PARAMS.realWorldUpProb,
      group: 'Probability test',
    },
  ],
  formulas: [
    {
      id: 'risk-neutral-binomial-valuation',
      title: 'Risk-neutral probability and one-period option value',
      symbolicLatex:
        '\\pi = \\frac{1 + \\htmlData{var=rf}{r} - \\htmlData{var=rd}{R_d}}{\\htmlData{var=ru}{R_u} - \\htmlData{var=rd}{R_d}}, \\qquad f_0(\\htmlData{var=spot}{S_0}, \\htmlData{var=strike}{X}) = \\frac{\\pi f_1^u + (1 - \\pi) f_1^d}{1 + \\htmlData{var=rf}{r}}',
      substitutedLatex: (_p, r) => {
        const sym = r.isPut ? 'p' : 'c';
        const rfStr = (r.riskFreeRate * 100).toFixed(2);
        return `\\pi = \\frac{${r.grossRiskFree.toFixed(4)} - ${r.downReturn.toFixed(3)}}{${r.upReturn.toFixed(3)} - ${r.downReturn.toFixed(3)}} = ${r.riskNeutralProb.toFixed(4)}, \\qquad ${sym}_0 = \\frac{${r.riskNeutralProb.toFixed(4)}(${r.optionUp.toFixed(2)}) + ${r.riskNeutralDownProb.toFixed(4)}(${r.optionDown.toFixed(2)})}{1 + (${rfStr}\\%)} = ${fmtCurrencyLatex(r.optionPrice, 4)}`;
      },
      linkedVars: [
        { varKey: 'spot', label: 'S₀', meaning: 'Initial underlying spot price', colorRole: 'accent' },
        { varKey: 'strike', label: 'X', meaning: 'Option exercise price', colorRole: 'series-b' },
        { varKey: 'ru', label: 'Rᵤ', meaning: 'Up-state gross return (S₁ᵘ / S₀)', colorRole: 'series-a' },
        { varKey: 'rd', label: 'R_d', meaning: 'Down-state gross return (S₁ᵈ / S₀)', colorRole: 'series-b' },
        { varKey: 'rf', label: 'r', meaning: 'Per-period risk-free rate', colorRole: 'neutral' },
      ],
    },
    {
      id: 'replication-hedge-ratio',
      title: 'Optimal hedge ratio and replicating portfolio equivalence',
      symbolicLatex:
        'h^* = \\frac{f_1^u - f_1^d}{\\htmlData{var=spot}{S_0}(\\htmlData{var=ru}{R_u} - \\htmlData{var=rd}{R_d})}, \\qquad f_0 = h^* \\htmlData{var=spot}{S_0} - \\frac{V_1}{1 + \\htmlData{var=rf}{r}} \\quad (\\text{independent of } \\htmlData{var=qProb}{q})',
      substitutedLatex: (_p, r) => {
        const sym = r.isPut ? 'p' : 'c';
        return `h^* = \\frac{${r.optionUp.toFixed(2)} - ${r.optionDown.toFixed(2)}}{${r.spotUp.toFixed(2)} - ${r.spotDown.toFixed(2)}} = ${r.hedgeRatio.toFixed(4)}, \\qquad V_1 = ${fmtCurrencyLatex(r.hedgedPortfolioValueT1, 2)}, \\qquad ${sym}_0 = ${fmtCurrencyLatex(r.optionPriceReplication, 4)}`;
      },
      linkedVars: [
        { varKey: 'spot', label: 'S₀', meaning: 'Initial spot price', colorRole: 'accent' },
        { varKey: 'ru', label: 'Rᵤ', meaning: 'Up gross return', colorRole: 'series-a' },
        { varKey: 'rd', label: 'R_d', meaning: 'Down gross return', colorRole: 'series-b' },
        { varKey: 'qProb', label: 'q', meaning: 'Real-world up probability (price-invariant)', colorRole: 'neutral' },
      ],
    },
  ],
  kpis: [
    {
      id: 'option-price',
      label: 'No-arbitrage option price',
      format: 'currency',
      precision: 4,
      getValue: (r) => r.optionPrice,
      getDeltaLabel: (r) => ({
        text: `${r.isPut ? 'Put p₀' : 'Call c₀'} · Repl. = RN exact`,
        tone: r.isNoArbitrageValid ? 'positive' : 'negative',
      }),
    },
    {
      id: 'risk-neutral-prob',
      label: 'Risk-neutral up prob. (π)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.riskNeutralProb,
      getDeltaLabel: (r) => ({
        text: `1 − π = ${(r.riskNeutralDownProb * 100).toFixed(2)}% · q-invariant`,
        tone: 'neutral',
      }),
    },
    {
      id: 'optimal-hedge-ratio',
      label: 'Optimal hedge ratio (h*)',
      format: 'decimal',
      precision: 4,
      getValue: (r) => r.hedgeRatio,
      getDeltaLabel: (r) => ({
        text: `V₁ᵘ = V₁ᵈ = ${r.hedgedPortfolioValueT1 < 0 ? '-' : ''}$${Math.abs(r.hedgedPortfolioValueT1).toFixed(2)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'put-call-parity',
      label: 'Parity check (S₀ + p₀)',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.protectivePutValue,
      getDeltaLabel: (r) => ({
        text: `c₀ + PV(X) = $${r.fiduciaryCallValue.toFixed(2)} · Exact`,
        tone: r.parityResidual < 1e-6 ? 'positive' : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'hightest-20-move',
      label: 'Hightest 20% move',
      tag: 'Ru 1.20 / Rd 0.80',
      params: {
        optionType: 0,
        spotPrice: 50,
        exercisePrice: 55,
        upReturn: 1.2,
        downReturn: 0.8,
        riskFreeRate: 0.05,
        realWorldUpProb: 0.5,
      },
      intuitionNote:
        'A symmetric 20% up/down tree prices the $55 call at $2.98 with h* = 0.25 and π = 62.50%, matching the replicating hedged portfolio V₁ = $10.00.',
    },
    {
      id: 'hightest-40-move',
      label: 'Hightest 40% move',
      tag: 'Higher vol · c₀ $8.04',
      params: {
        optionType: 0,
        spotPrice: 50,
        exercisePrice: 55,
        upReturn: 1.4,
        downReturn: 0.6,
        riskFreeRate: 0.05,
        realWorldUpProb: 0.5,
      },
      intuitionNote:
        'Doubling the binomial dispersion from 20% to 40% widens upside payoff while flooring downside at zero, lifting call value from $2.98 to $8.04 and put value from $5.36 to $10.42.',
    },
    {
      id: 'euro-main-call',
      label: 'Euro call main example',
      tag: 'S₀ 80 · X 100 · π 48%',
      params: {
        optionType: 0,
        spotPrice: 80,
        exercisePrice: 100,
        upReturn: 1.375,
        downReturn: 0.75,
        riskFreeRate: 0.05,
        realWorldUpProb: 0.5,
      },
      intuitionNote:
        'With asymmetric returns (Rᵤ = 1.375, R_d = 0.75), holding 0.20 shares against one short call locks in V₁ = 12.00 in both states and prices the call at 4.57.',
    },
    {
      id: 'negative-rate-jpy-put',
      label: 'Negative-rate JPY put (Q5)',
      tag: 'r = −0.20% · p₀ 299.60',
      params: {
        optionType: 1,
        spotPrice: 8000,
        exercisePrice: 7950,
        upReturn: 1.05,
        downReturn: 0.85,
        riskFreeRate: -0.002,
        realWorldUpProb: 0.5,
      },
      intuitionNote:
        'Even under a negative −0.20% per-period risk-free rate, R_d = 0.85 < 0.998 < Rᵤ = 1.05 preserves no-arbitrage with π = 74.00% and a put value of 299.60.',
    },
  ],
  storySteps: [
    {
      id: 'step-replication-hedge',
      stepIndex: 1,
      title: 'Eliminate uncertainty with the optimal hedge ratio h*',
      body: 'Start with the Hightest 20% move call (S₀ = $50, X = $55). Holding h* = 0.25 shares against one short call delivers V₁ = $10.00 in both the up and down states, so discounting at the 5% risk-free rate uniquely fixes c₀ = $2.98.',
      params: {
        optionType: 0,
        spotPrice: 50,
        exercisePrice: 55,
        upReturn: 1.2,
        downReturn: 0.8,
        riskFreeRate: 0.05,
        realWorldUpProb: 0.5,
      },
      highlightVarKey: 'spot',
    },
    {
      id: 'step-q-invariance',
      stepIndex: 2,
      title: 'Real-world probability q does not affect no-arbitrage option price',
      body: 'Shift the real-world up probability q to 85%: the expected stock price and real-world expected call payoff jump sharply, yet c₀ stays locked at $2.9762. Because a riskless hedge replicates the payoff in both states, only the risk-neutral weight π = 62.50% enters valuation.',
      params: {
        optionType: 0,
        spotPrice: 50,
        exercisePrice: 55,
        upReturn: 1.2,
        downReturn: 0.8,
        riskFreeRate: 0.05,
        realWorldUpProb: 0.85,
      },
      highlightVarKey: 'qProb',
    },
    {
      id: 'step-volatility-dispersion',
      stepIndex: 3,
      title: 'Wider binomial dispersion lifts both call and put values',
      body: 'Expand the move to 40% (Rᵤ = 1.40, R_d = 0.60). The call payoff in the up state jumps from $5 to $15 while the down-state payoff remains floored at $0, raising c₀ to $8.04 and simultaneously pushing put value p₀ to $10.42.',
      params: {
        optionType: 0,
        spotPrice: 50,
        exercisePrice: 55,
        upReturn: 1.4,
        downReturn: 0.6,
        riskFreeRate: 0.05,
        realWorldUpProb: 0.5,
      },
      highlightVarKey: 'ru',
    },
    {
      id: 'step-negative-rate-put',
      stepIndex: 4,
      title: 'Negative risk-free rates still obey R_d < 1 + r < Rᵤ and put-call parity',
      body: 'Switch to the negative-rate JPY put (r = −0.20%, Rᵤ = 1.05, R_d = 0.85). Because 0.85 < 0.998 < 1.05 still holds, π = 74% stays well-defined, the put prices at 299.60, and the 2D Heatmap tab maps sensitivity across volatility spread and strike X.',
      params: {
        optionType: 1,
        spotPrice: 8000,
        exercisePrice: 7950,
        upReturn: 1.05,
        downReturn: 0.85,
        riskFreeRate: -0.002,
        realWorldUpProb: 0.5,
      },
      highlightVarKey: 'rf',
    },
  ],
  compute: (params) => computeOnePeriodBinomial(params),
};
