import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeCashflowAdditivity,
  DEFAULT_CASHFLOW_ADDITIVITY_PARAMS,
  type CashflowAdditivityParams,
  type CashflowAdditivityResult,
} from '@/math/quant/cashflow-additivity';

export const cashflowAdditivityDefinition: VisualizerDefinition<
  CashflowAdditivityParams,
  CashflowAdditivityResult
> = {
  id: 'qm-cashflow-additivity-arb',
  slug: 'cash-flow-additivity-no-arbitrage',
  schemaVersion: 1,
  title: 'Cash flow additivity and no-arbitrage pricing',
  subtitle:
    'Price one-period binomial options, implied forward interest rates, and FX forwards by replicating identical payoffs without arbitrage.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 1,
    topicSlug: 'quantitative-methods',
    topicTitle: 'Quantitative Methods',
    learningModules: [
      { number: 4, title: 'The Time Value of Money in Finance' },
    ],
    losKeywords: [
      'cash flow additivity',
      'no-arbitrage principle',
      'implied forward rate',
      'fx forward parity',
      'one-period binomial option',
      'put-call parity',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'workspaceMode',
      label: 'Workspace mode',
      symbolLatex: '\\text{mode}',
      varKey: 'mode',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.workspaceMode,
      options: [
        { value: 0, label: 'Binomial tree' },
        { value: 1, label: 'Forward bridge' },
        { value: 2, label: 'FX parity' },
      ],
      group: 'Workspace',
    },
    {
      id: 'optionType',
      label: 'Option type',
      symbolLatex: 'c/p',
      varKey: 'optType',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.optionType,
      options: [
        { value: 0, label: 'Call' },
        { value: 1, label: 'Put' },
      ],
      group: 'Binomial option',
    },
    {
      id: 'spotPrice',
      label: 'Stock spot price',
      symbolLatex: 'S_0',
      varKey: 's0',
      colorRole: 'accent',
      unit: '$',
      format: 'currency',
      precision: 2,
      min: 10,
      max: 200,
      step: 1,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotPrice,
      group: 'Binomial option',
    },
    {
      id: 'upPrice',
      label: 'Up-state price',
      symbolLatex: 'S_1^u',
      varKey: 's1u',
      colorRole: 'series-a',
      unit: '$',
      format: 'currency',
      precision: 2,
      min: 15,
      max: 240,
      step: 1,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.upPrice,
      dynamicBounds: (cur) => ({
        min: cur.downPrice + 2,
        reason: 'Up-state price must exceed down-state price.',
      }),
      group: 'Binomial option',
    },
    {
      id: 'downPrice',
      label: 'Down-state price',
      symbolLatex: 'S_1^d',
      varKey: 's1d',
      colorRole: 'neutral',
      unit: '$',
      format: 'currency',
      precision: 2,
      min: 5,
      max: 180,
      step: 1,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.downPrice,
      dynamicBounds: (cur) => ({
        max: cur.upPrice - 2,
        reason: 'Down-state price must remain below up-state price.',
      }),
      group: 'Binomial option',
    },
    {
      id: 'strikePrice',
      label: 'Exercise price',
      symbolLatex: 'X',
      varKey: 'strike',
      colorRole: 'series-b',
      unit: '$',
      format: 'currency',
      precision: 2,
      min: 10,
      max: 200,
      step: 1,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.strikePrice,
      group: 'Binomial option',
    },
    {
      id: 'riskFreeRate',
      label: 'Risk-free rate',
      symbolLatex: 'r',
      varKey: 'rf',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.15,
      step: 0.005,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.riskFreeRate,
      group: 'Binomial option',
    },
    {
      id: 'spotRate1Y',
      label: '1-year spot rate',
      symbolLatex: 'r_1',
      varKey: 'r1',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.001,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotRate1Y,
      group: 'Forward rate bridge',
    },
    {
      id: 'spotRate2Y',
      label: '2-year spot rate',
      symbolLatex: 'r_2',
      varKey: 'r2',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.001,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotRate2Y,
      group: 'Forward rate bridge',
    },
    {
      id: 'marketF12',
      label: 'Market forward quote',
      symbolLatex: 'F_{1,2}^{\\text{mkt}}',
      varKey: 'f12mkt',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.18,
      step: 0.001,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.marketF12,
      group: 'Forward rate bridge',
    },
    {
      id: 'fxSpot',
      label: 'FX spot rate (f/d)',
      symbolLatex: 'S_{0,f/d}',
      varKey: 'fxSpot',
      colorRole: 'accent',
      format: 'decimal',
      precision: 2,
      min: 0.5,
      max: 200,
      step: 0.1,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.fxSpot,
      group: 'FX forward parity',
    },
    {
      id: 'foreignRate',
      label: 'Foreign rate (cont.)',
      symbolLatex: 'r_f',
      varKey: 'rForeign',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.0005,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.foreignRate,
      group: 'FX forward parity',
    },
    {
      id: 'domesticRate',
      label: 'Domestic rate (cont.)',
      symbolLatex: 'r_d',
      varKey: 'rDomestic',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.001,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.domesticRate,
      group: 'FX forward parity',
    },
    {
      id: 'fxHorizon',
      label: 'Forward horizon',
      symbolLatex: 'T',
      varKey: 'horizon',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 2,
      min: 0.25,
      max: 5,
      step: 0.25,
      defaultValue: DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.fxHorizon,
      group: 'FX forward parity',
    },
  ],
  formulas: [
    {
      id: 'binomial-replication',
      title: 'One-period binomial no-arbitrage pricing',
      symbolicLatex:
        '\\htmlData{var=optType}{c_0} = \\htmlData{var=h}{h}\\,\\htmlData{var=s0}{S_0} - \\frac{\\htmlData{var=h}{h}\\,\\htmlData{var=s1u}{S_1^u} - c_1^u}{1 + \\htmlData{var=rf}{r}} \\qquad \\htmlData{var=h}{h} = \\frac{c_1^u - c_1^d}{\\htmlData{var=s1u}{S_1^u} - \\htmlData{var=s1d}{S_1^d}}',
      substitutedLatex: (params, c) => {
        if (params.workspaceMode === 1) {
          return `F_{1,2} = \\frac{(1 + ${(c.forward.r2 * 100).toFixed(2)}\\%)^2}{1 + ${(c.forward.r1 * 100).toFixed(2)}\\%} - 1 = ${(c.forward.impliedF12 * 100).toFixed(2)}\\%`;
        }
        if (params.workspaceMode === 2) {
          return `F_{0,f/d} = ${c.fx.spot.toFixed(2)}\\,e^{(${(c.fx.foreignRate * 100).toFixed(2)}\\% - ${(c.fx.domesticRate * 100).toFixed(2)}\\%)\\times ${c.fx.horizon.toFixed(2)}} = ${c.fx.forwardRate.toFixed(3)}`;
        }
        if (c.optionType === 1) {
          return `p_0 = \\frac{${c.binomial.put.replicatedValue.toFixed(2)}}{1 + ${(c.binomial.riskFreeRate * 100).toFixed(2)}\\%} - ${c.binomial.put.hedgeRatio.toFixed(3)}(${c.binomial.spotPrice.toFixed(2)}) = \\$${c.binomial.put.optionPrice.toFixed(2)}`;
        }
        return `c_0 = ${c.binomial.call.hedgeRatio.toFixed(3)}(${c.binomial.spotPrice.toFixed(2)}) - \\frac{${c.binomial.call.replicatedValue.toFixed(2)}}{1 + ${(c.binomial.riskFreeRate * 100).toFixed(2)}\\%} = \\$${c.binomial.call.optionPrice.toFixed(2)}`;
      },
      linkedVars: [
        { varKey: 'optType', label: 'c₀', meaning: 'Option price', colorRole: 'series-b' },
        { varKey: 's0', label: 'S₀', meaning: 'Current stock price', colorRole: 'accent' },
        { varKey: 's1u', label: 'S₁ᵘ', meaning: 'Up-state stock price', colorRole: 'series-a' },
        { varKey: 's1d', label: 'S₁ᵈ', meaning: 'Down-state stock price', colorRole: 'neutral' },
        { varKey: 'h', label: 'h', meaning: 'Hedge ratio (delta)', colorRole: 'series-b' },
        { varKey: 'rf', label: 'r', meaning: 'Risk-free rate', colorRole: 'neutral' },
      ],
    },
    {
      id: 'additivity-parity',
      title: 'Forward rate bridge & continuous FX parity',
      symbolicLatex:
        '\\htmlData{var=f12mkt}{F_{1,2}} = \\frac{(1 + \\htmlData{var=r2}{r_2})^2}{1 + \\htmlData{var=r1}{r_1}} - 1 \\qquad F_{0,f/d} = \\htmlData{var=fxSpot}{S_{0,f/d}}\\,e^{(\\htmlData{var=rForeign}{r_f} - \\htmlData{var=rDomestic}{r_d})\\htmlData{var=horizon}{T}}',
      substitutedLatex: (_params, c) =>
        `FV_2 = \\$${c.forward.fv2.toFixed(2)} \\;\\;\\vert\\;\\; c_0 - p_0 = ${c.binomial.parityLhs.toFixed(2)} = S_0 - \\frac{X}{1+r} = ${c.binomial.parityRhs.toFixed(2)}`,
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'primary-value',
      label: 'Option / Forward value',
      format: 'decimal',
      precision: 2,
      getValue: (c) => {
        if (c.workspaceMode === 1) return c.forward.impliedF12 * 100;
        if (c.workspaceMode === 2) return c.fx.forwardRate;
        return c.binomial.active.optionPrice;
      },
      getDeltaLabel: (c) => {
        if (c.workspaceMode === 1) {
          return { text: `Implied F₁,₂ (%) · FV₂ $${c.forward.fv2.toFixed(2)}`, tone: 'neutral' };
        }
        if (c.workspaceMode === 2) {
          const sign = c.fx.forwardPoints >= 0 ? '+' : '';
          return {
            text: `${sign}${c.fx.forwardPoints.toFixed(3)} pts (${c.fx.isDiscount ? 'discount' : c.fx.isPremium ? 'premium' : 'flat'})`,
            tone: c.fx.isDiscount ? 'negative' : c.fx.isPremium ? 'positive' : 'neutral',
          };
        }
        return {
          text: c.optionType === 0 ? 'Call price (c₀)' : 'Put price (p₀)',
          tone: c.binomial.isNoArbitrage ? 'positive' : 'negative',
        };
      },
    },
    {
      id: 'hedge-or-diff',
      label: 'Hedge ratio / Spread',
      format: 'decimal',
      precision: 3,
      getValue: (c) => {
        if (c.workspaceMode === 1) return (c.forward.marketF12 - c.forward.impliedF12) * 10000;
        if (c.workspaceMode === 2) return (c.fx.foreignRate - c.fx.domesticRate) * 100;
        return c.binomial.active.hedgeRatio;
      },
      getDeltaLabel: (c) => {
        if (c.workspaceMode === 1) {
          return {
            text: `Market − Implied (bps)`,
            tone: c.forward.hasArbitrage ? 'negative' : 'neutral',
          };
        }
        if (c.workspaceMode === 2) {
          return { text: 'r_f − r_d (%)', tone: 'neutral' };
        }
        return {
          text: c.optionType === 0 ? 'Shares per short call' : 'Shares per long put',
          tone: 'neutral',
        };
      },
    },
    {
      id: 'replicated-or-arb',
      label: 'Replicated V₁ / Arb profit',
      format: 'currency',
      precision: 2,
      getValue: (c) => {
        if (c.workspaceMode === 1) return c.forward.arbitrageProfitAtT2;
        if (c.workspaceMode === 2) return c.fx.forwardPoints;
        return c.binomial.active.replicatedValue;
      },
      getDeltaLabel: (c) => {
        if (c.workspaceMode === 1) {
          return {
            text: c.forward.hasArbitrage
              ? c.forward.arbitrageDirection === 'lend-rollover'
                ? 'Arb: borrow 2Y, roll 1Y'
                : 'Arb: lock 2Y, borrow roll'
              : 'No-arbitrage equilibrium',
            tone: c.forward.hasArbitrage ? 'positive' : 'neutral',
          };
        }
        if (c.workspaceMode === 2) {
          return { text: `Horizon ${c.fx.horizon.toFixed(2)} yrs`, tone: 'neutral' };
        }
        return {
          text: `V₁ᵘ = V₁ᵈ (PV $${c.binomial.active.replicatedPv.toFixed(2)})`,
          tone: 'positive',
        };
      },
    },
    {
      id: 'parity-check',
      label: 'Put-call parity diff',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.binomial.parityResidual,
      getDeltaLabel: (c) => ({
        text: c.binomial.isNoArbitrage
          ? 'No-arbitrage bounds hold'
          : 'Bound violated',
        tone: c.binomial.isNoArbitrage ? 'positive' : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'binomial-call',
      label: 'Binomial call baseline',
      tag: 'c₀ = $2.38',
      params: {
        workspaceMode: 0,
        optionType: 0,
        spotPrice: 40,
        upPrice: 56,
        downPrice: 32,
        strikePrice: 50,
        riskFreeRate: 0.05,
      },
      intuitionNote: 'Long 0.25 shares and short 1 call locks in $8 regardless of the stock outcome, pinning c₀ at $2.38.',
    },
    {
      id: 'binomial-put',
      label: 'Binomial put replication',
      tag: 'p₀ = $10.00',
      params: {
        workspaceMode: 0,
        optionType: 1,
        spotPrice: 40,
        upPrice: 56,
        downPrice: 32,
        strikePrice: 50,
        riskFreeRate: 0.05,
      },
      intuitionNote: 'Long 0.75 shares and long 1 put delivers $42 in both states, matching put-call parity against the $2.38 call.',
    },
    {
      id: 'forward-arb',
      label: 'Misquoted forward rate',
      tag: 'F₁,₂ = 4.51%',
      params: {
        workspaceMode: 1,
        spotRate1Y: 0.025,
        spotRate2Y: 0.035,
        marketF12: 0.06,
      },
      intuitionNote: 'When the market quotes 6.00% against an implied 4.51% forward, borrowing 2Y and rolling over earns riskless profit.',
    },
    {
      id: 'fx-usdjpy',
      label: 'USD/JPY 6M forward',
      tag: 'F₀ = 133.096',
      params: {
        workspaceMode: 2,
        fxSpot: 134.4,
        foreignRate: 0.0005,
        domesticRate: 0.02,
        fxHorizon: 0.5,
      },
      intuitionNote: 'Lower Japanese yields produce a negative forward differential, pricing the 6-month JPY/USD forward below spot.',
    },
  ],
  storySteps: [
    {
      id: 'step-binomial-call',
      stepIndex: 1,
      title: 'Eliminate uncertainty with a hedge ratio',
      body: 'A single-period call is replicated by pairing h = 0.25 shares with risk-free borrowing. Because both up and down branches pay exactly $8, discounting at 5% pins the fair call price without knowing real-world probabilities.',
      params: {
        workspaceMode: 0,
        optionType: 0,
        spotPrice: 40,
        upPrice: 56,
        downPrice: 32,
        strikePrice: 50,
        riskFreeRate: 0.05,
      },
      highlightVarKey: 'h',
    },
    {
      id: 'step-put-call-parity',
      stepIndex: 2,
      title: 'Put replication obeys put-call parity',
      body: 'Switching to the put flips the hedge ratio to h = 0.75 and raises the guaranteed payoff to $42. Subtracting the stock outlay yields p₀ = $10.00, satisfying c₀ − p₀ = S₀ − X/(1+r) exactly.',
      params: {
        workspaceMode: 0,
        optionType: 1,
        spotPrice: 40,
        upPrice: 56,
        downPrice: 32,
        strikePrice: 50,
        riskFreeRate: 0.05,
      },
      highlightVarKey: 'optType',
    },
    {
      id: 'step-forward-bridge',
      stepIndex: 3,
      title: 'Two compounding paths must end equally',
      body: 'Investing $100 for 2 years at 3.50% reaches $107.12. Rolling a 1-year deposit at 2.50% must earn 4.51% in year two; any higher market quote creates a riskless rollover arbitrage.',
      params: {
        workspaceMode: 1,
        spotRate1Y: 0.025,
        spotRate2Y: 0.035,
        marketF12: 0.06,
      },
      highlightVarKey: 'f12mkt',
    },
    {
      id: 'step-fx-parity',
      stepIndex: 4,
      title: 'Interest differentials drive FX forward points',
      body: 'Covered interest rate parity links FX forwards to continuously compounded yield gaps. With USD rates above JPY rates, the JPY/USD forward trades at a discount so both domestic and foreign deposits earn equal currency-hedged returns.',
      params: {
        workspaceMode: 2,
        fxSpot: 134.4,
        foreignRate: 0.0005,
        domesticRate: 0.02,
        fxHorizon: 0.5,
      },
      highlightVarKey: 'rForeign',
    },
  ],
  compute: (params) => computeCashflowAdditivity(params),
};
