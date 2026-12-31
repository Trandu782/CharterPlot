import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeOptionBounds,
  DEFAULT_OPTION_BOUNDS_PARAMS,
  type OptionBoundsOutput,
  type OptionBoundsParams,
} from '@/math/derivatives/option-bounds-time-value';

export const optionBoundsTimeValueDefinition: VisualizerDefinition<
  OptionBoundsParams,
  OptionBoundsOutput
> = {
  id: 'dv-option-bounds-moneyness-time-value',
  slug: 'option-bounds-moneyness-time-value',
  schemaVersion: 1,
  title: 'European option bounds, moneyness, and time value',
  subtitle:
    'Decompose European call and put prices into exercise value and time value, verify no-arbitrage lower and upper bounds, and inspect time-value decay across spot price and maturity.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 7,
    topicSlug: 'derivatives',
    topicTitle: 'Derivatives',
    learningModules: [
      {
        number: 8,
        title: 'Pricing and Valuation of Options',
      },
    ],
    losKeywords: [
      'exercise value',
      'time value',
      'moneyness',
      'no-arbitrage option bounds',
      'time value decay',
      'factors affecting option value',
      'deep-ITM European put',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d', 'surface-3d'],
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
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.optionType,
      options: [
        { value: 0, label: 'European Call' },
        { value: 1, label: 'European Put' },
      ],
      group: 'Contract terms',
    },
    {
      id: 'spotPrice',
      label: 'Underlying spot price (Sₜ)',
      symbolLatex: 'S_t',
      varKey: 'spot',
      colorRole: 'accent',
      format: 'currency',
      precision: 2,
      min: 10,
      max: 2000,
      step: 5,
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.spotPrice,
      group: 'Contract terms',
    },
    {
      id: 'exercisePrice',
      label: 'Exercise price (X)',
      symbolLatex: 'X',
      varKey: 'strike',
      colorRole: 'series-b',
      format: 'currency',
      precision: 2,
      min: 10,
      max: 2000,
      step: 5,
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.exercisePrice,
      group: 'Contract terms',
    },
    {
      id: 'timeToExpiry',
      label: 'Time to expiration (T − t)',
      symbolLatex: 'T - t',
      varKey: 'tau',
      colorRole: 'series-a',
      unit: 'yrs',
      format: 'years',
      precision: 2,
      min: 0,
      max: 3,
      step: 0.05,
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.timeToExpiry,
      group: 'Market & carry',
    },
    {
      id: 'riskFreeRate',
      label: 'Risk-free rate (r)',
      symbolLatex: 'r',
      varKey: 'rate',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.01,
      max: 0.15,
      step: 0.0025,
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.riskFreeRate,
      group: 'Market & carry',
    },
    {
      id: 'observedPrice',
      label: 'Observed option price (cₜ / pₜ)',
      symbolLatex: 'c_t / p_t',
      varKey: 'obs',
      colorRole: 'accent',
      format: 'currency',
      precision: 2,
      min: 0,
      max: 2000,
      step: 1,
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.observedPrice,
      group: 'Observed market quote',
    },
    {
      id: 'volatility',
      label: 'Illustrative volatility (σ)',
      symbolLatex: '\\sigma',
      varKey: 'vol',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.05,
      max: 0.8,
      step: 0.01,
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.volatility,
      group: 'Illustrative pre-expiry curve',
    },
    {
      id: 'netIncomeYield',
      label: 'Net income yield (i − c)',
      symbolLatex: 'i - c',
      varKey: 'carry',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.05,
      max: 0.1,
      step: 0.005,
      defaultValue: DEFAULT_OPTION_BOUNDS_PARAMS.netIncomeYield,
      group: 'Illustrative pre-expiry curve',
    },
  ],
  formulas: [
    {
      id: 'exercise-and-time-value',
      title: 'Exercise value and time value decomposition',
      symbolicLatex:
        '\\text{EV}_{\\text{call}} = \\max\\!\\bigl(0,\\;\\htmlData{var=spot}{S_t} - \\htmlData{var=strike}{X}(1+\\htmlData{var=rate}{r})^{-(\\htmlData{var=tau}{T-t})}\\bigr), \\qquad \\text{TV} = \\htmlData{var=obs}{c_t\\text{ or }p_t} - \\text{EV}',
      substitutedLatex: (_p, r) => {
        const pvX = r.pvExercisePrice.toFixed(2);
        const s = r.spotPrice.toFixed(2);
        const ev = r.exerciseValue.toFixed(2);
        const obs = r.observedPrice.toFixed(2);
        const tv = r.observedTimeValue.toFixed(2);
        const inner = r.isPut
          ? `\\$${pvX} - \\$${s}`
          : `\\$${s} - \\$${pvX}`;
        const label = r.isPut ? 'p_t' : 'c_t';
        return `\\text{EV} = \\max(0,\\;${inner}) = \\$${ev}, \\qquad \\text{TV} = ${label} - \\text{EV} = \\$${obs} - \\$${ev} = \\$${tv}`;
      },
      linkedVars: [
        { varKey: 'spot', label: 'S_t', meaning: 'Current underlying spot price', colorRole: 'accent' },
        { varKey: 'strike', label: 'X', meaning: 'Contract exercise price', colorRole: 'series-b' },
        { varKey: 'tau', label: 'T − t', meaning: 'Time remaining to expiration', colorRole: 'series-a' },
        { varKey: 'rate', label: 'r', meaning: 'Annualized discrete risk-free rate', colorRole: 'neutral' },
        { varKey: 'obs', label: 'c_t / p_t', meaning: 'Observed market option price', colorRole: 'accent' },
      ],
    },
    {
      id: 'no-arbitrage-bounds',
      title: 'European option no-arbitrage corridor',
      symbolicLatex:
        '\\max\\!\\bigl(0,\\;\\htmlData{var=spot}{S_t} - \\htmlData{var=strike}{X}(1+\\htmlData{var=rate}{r})^{-(\\htmlData{var=tau}{T-t})}\\bigr) \\le \\htmlData{var=obs}{c_t} \\le \\htmlData{var=spot}{S_t}, \\qquad \\max\\!\\bigl(0,\\;\\htmlData{var=strike}{X}(1+\\htmlData{var=rate}{r})^{-(\\htmlData{var=tau}{T-t})} - \\htmlData{var=spot}{S_t}\\bigr) \\le \\htmlData{var=obs}{p_t} \\le \\htmlData{var=strike}{X}',
      substitutedLatex: (_p, r) => {
        const sym = r.isPut ? 'p_t' : 'c_t';
        const lb = r.lowerBound.toFixed(2);
        const obs = r.observedPrice.toFixed(2);
        const ub = r.upperBound.toFixed(2);
        const status =
          r.boundViolation === 'none'
            ? '\\text{(within no-arbitrage corridor)}'
            : r.boundViolation === 'below-lower'
              ? `\\text{(below lower bound by }\\$${r.boundViolationAmount.toFixed(2)}\\text{)}`
              : `\\text{(above upper bound by }\\$${r.boundViolationAmount.toFixed(2)}\\text{)}`;
        return `\\$${lb} \\le ${sym} (\\$${obs}) \\le \\$${ub} \\quad ${status}`;
      },
      linkedVars: [
        { varKey: 'spot', label: 'S_t', meaning: 'Spot price (call upper bound)', colorRole: 'accent' },
        { varKey: 'strike', label: 'X', meaning: 'Strike price (put upper bound)', colorRole: 'series-b' },
        { varKey: 'rate', label: 'r', meaning: 'Risk-free discount rate', colorRole: 'neutral' },
        { varKey: 'tau', label: 'T − t', meaning: 'Time to expiration', colorRole: 'series-a' },
        { varKey: 'obs', label: 'c_t / p_t', meaning: 'Observed option price', colorRole: 'accent' },
      ],
    },
  ],
  kpis: [
    {
      id: 'exercise-value',
      label: 'Exercise value (lower bound)',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.exerciseValue,
      getDeltaLabel: (r) => {
        const amt = Math.abs(r.moneynessAmount).toFixed(2);
        const moneyText =
          r.moneyness === 'ATM' ? 'ATM' : `${r.moneyness} by $${amt}`;
        return {
          text: `PV(X) $${r.pvExercisePrice.toFixed(2)} · ${moneyText}`,
          tone:
            r.moneyness === 'ITM'
              ? 'positive'
              : r.moneyness === 'OTM'
                ? 'negative'
                : 'neutral',
        };
      },
    },
    {
      id: 'observed-time-value',
      label: 'Observed time value',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.observedTimeValue,
      getDeltaLabel: (r) => {
        if (r.boundViolation === 'below-lower') {
          return {
            text: `Lower-bound breach (-$${r.boundViolationAmount.toFixed(2)})`,
            tone: 'negative',
          };
        }
        if (r.boundViolation === 'above-upper') {
          return {
            text: `Upper-bound breach (+$${r.boundViolationAmount.toFixed(2)})`,
            tone: 'negative',
          };
        }
        return {
          text: `Observed $${r.observedPrice.toFixed(2)} · Valid bounds`,
          tone: r.observedTimeValue > 0 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'no-arb-upper-bound',
      label: 'No-arbitrage upper bound',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.upperBound,
      getDeltaLabel: (r) => ({
        text: r.isPut
          ? `Put ≤ X ($${r.exercisePrice.toFixed(0)})`
          : `Call ≤ Sₜ ($${r.spotPrice.toFixed(0)})`,
        tone: 'neutral',
      }),
    },
    {
      id: 'illustrative-model-value',
      label: 'Pre-expiry model value (BSM)',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.modelValue,
      getDeltaLabel: (r) => {
        if (r.isDeepItmPutBelowIntrinsic) {
          return {
            text: `Below X − Sₜ ($${r.intrinsicValue.toFixed(2)}), above PV(X) − Sₜ`,
            tone: 'neutral',
          };
        }
        return {
          text: `Model TV $${r.modelTimeValue.toFixed(2)}`,
          tone: r.modelTimeValue > 0.01 ? 'positive' : 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'itm-european-put',
      label: 'ITM European put baseline',
      tag: 'EV $45.04 · TV $4.96',
      params: {
        optionType: 1,
        spotPrice: 950,
        exercisePrice: 1000,
        timeToExpiry: 0.5,
        riskFreeRate: 0.01,
        observedPrice: 50,
        volatility: 0.2,
        netIncomeYield: 0,
      },
      intuitionNote:
        'Discounting the $1,000 strike by 6 months at 1% gives PV(X) = $995.04, leaving $45.04 of exercise value and $4.96 of time value in a $50 observed put quote.',
    },
    {
      id: 'atm-call-peak-time-value',
      label: 'ATM call peak time value',
      tag: 'ATM · Max TV',
      params: {
        optionType: 0,
        spotPrice: 1000,
        exercisePrice: 1000,
        timeToExpiry: 1.0,
        riskFreeRate: 0.04,
        observedPrice: 105,
        volatility: 0.22,
        netIncomeYield: 0,
      },
      intuitionNote:
        'Near the exercise price, directional uncertainty is greatest, lifting time value to its maximum ridge while discounting still gives the call a positive lower bound.',
    },
    {
      id: 'deep-itm-european-put',
      label: 'Deep-ITM European put exception',
      tag: 'Model < X − Sₜ',
      params: {
        optionType: 1,
        spotPrice: 650,
        exercisePrice: 1000,
        timeToExpiry: 2.0,
        riskFreeRate: 0.08,
        observedPrice: 215,
        volatility: 0.15,
        netIncomeYield: 0,
      },
      intuitionNote:
        'Because a European put cannot be exercised early, waiting 2 years at an 8% rate discounts the $1,000 strike to $857.34, pushing the model price below undiscounted intrinsic ($350) yet safely above PV(X) − Sₜ ($207.34).',
    },
    {
      id: 'lower-bound-arbitrage',
      label: 'Lower-bound arbitrage breach',
      tag: 'Bound violation',
      params: {
        optionType: 0,
        spotPrice: 1050,
        exercisePrice: 1000,
        timeToExpiry: 0.5,
        riskFreeRate: 0.04,
        observedPrice: 55,
        volatility: 0.2,
        netIncomeYield: 0,
      },
      intuitionNote:
        'When an observed call trades below Sₜ − PV(X), buying the underpriced call, shorting the underlying, and lending PV(X) locks in a riskless arbitrage profit.',
    },
  ],
  storySteps: [
    {
      id: 'step-exercise-vs-time-value',
      stepIndex: 1,
      title: 'Split any pre-expiry option price into exercise value and time value',
      body: 'Before expiration, a European option is worth at least its exercise value—the positive difference between spot and the present value of the exercise price. Any premium paid above that discounted floor is time value, compensating the seller for the remaining chance of favorable spot moves.',
      params: {
        optionType: 1,
        spotPrice: 950,
        exercisePrice: 1000,
        timeToExpiry: 0.5,
        riskFreeRate: 0.01,
        observedPrice: 50,
        volatility: 0.2,
        netIncomeYield: 0,
      },
      highlightVarKey: 'obs',
    },
    {
      id: 'step-no-arbitrage-corridor',
      stepIndex: 2,
      title: 'No-arbitrage bounds form a strict price corridor',
      body: 'A European call can never trade above the underlying spot price Sₜ, and a European put can never exceed its exercise price X. Together with the exercise-value floor, these limits define the shaded no-arbitrage corridor—any market quote outside it creates an immediate arbitrage opportunity.',
      params: {
        optionType: 0,
        spotPrice: 1050,
        exercisePrice: 1000,
        timeToExpiry: 0.5,
        riskFreeRate: 0.04,
        observedPrice: 55,
        volatility: 0.2,
        netIncomeYield: 0,
      },
      highlightVarKey: 'strike',
    },
    {
      id: 'step-deep-itm-put-exception',
      stepIndex: 3,
      title: 'Why longer maturity can reduce a deep-ITM European put',
      body: 'Normally, adding time to expiration increases option value. For a deep-ITM European put in a high-rate environment, however, delayed receipt of the strike price X erodes PV(X) faster than optionality grows, pulling the model curve below undiscounted X − Sₜ while staying above PV(X) − Sₜ.',
      params: {
        optionType: 1,
        spotPrice: 650,
        exercisePrice: 1000,
        timeToExpiry: 2.0,
        riskFreeRate: 0.08,
        observedPrice: 215,
        volatility: 0.15,
        netIncomeYield: 0,
      },
      highlightVarKey: 'tau',
    },
    {
      id: 'step-time-decay-surface',
      stepIndex: 4,
      title: 'Watch the ATM time-value ridge collapse toward expiration',
      body: 'Raise volatility or inspect the 2D Heatmap and 3D Surface views to see time value across spot price and maturity simultaneously. Time value peaks along the at-the-money ridge near PV(X) and decays nonlinearly to zero as T − t reaches expiration.',
      params: {
        optionType: 0,
        spotPrice: 1000,
        exercisePrice: 1000,
        timeToExpiry: 1.0,
        riskFreeRate: 0.04,
        observedPrice: 105,
        volatility: 0.25,
        netIncomeYield: 0,
      },
      highlightVarKey: 'vol',
    },
  ],
  compute: (params) => computeOptionBounds(params),
};
