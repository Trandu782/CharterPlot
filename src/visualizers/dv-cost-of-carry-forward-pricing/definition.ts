import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeCostOfCarry,
  DEFAULT_COST_OF_CARRY_PARAMS,
  type CostOfCarryOutput,
  type CostOfCarryParams,
} from '@/math/derivatives/cost-of-carry-forward';

function formatPrice(val: number): string {
  if (!Number.isFinite(val)) return '0.00';
  if (Math.abs(val) < 10) return val.toFixed(4);
  return val.toFixed(2);
}

function signedPct(rate: number): string {
  const pct = (rate * 100).toFixed(2);
  return rate < 0 ? `${pct}\\%` : `+${pct}\\%`;
}

export const costOfCarryForwardDefinition: VisualizerDefinition<
  CostOfCarryParams,
  CostOfCarryOutput
> = {
  id: 'dv-cost-of-carry-forward-pricing',
  slug: 'cost-of-carry-forward-pricing',
  schemaVersion: 1,
  title: 'Cost-of-carry forward pricing and arbitrage',
  subtitle:
    'Price forwards and futures across discrete income and storage costs, continuous index carry, and FX interest parity, then measure cash-and-carry arbitrage gaps.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 7,
    topicSlug: 'derivatives',
    topicTitle: 'Derivatives',
    learningModules: [
      {
        number: 4,
        title: 'Arbitrage, Replication, and the Cost of Carry in Pricing Derivatives',
      },
      {
        number: 6,
        title: 'Pricing and Valuation of Futures Contracts',
      },
    ],
    losKeywords: [
      'cost of carry',
      'forward pricing',
      'cash-and-carry arbitrage',
      'reverse cash-and-carry',
      'replication',
      'contango',
      'backwardation',
      'FX forward parity',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Carry pricing model',
      symbolLatex: '\\text{Model}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.mode,
      options: [
        { value: 0, label: 'Discrete' },
        { value: 1, label: 'Index' },
        { value: 2, label: 'FX' },
      ],
      group: 'Model & spot',
    },
    {
      id: 'spotPrice',
      label: 'Spot price (S₀)',
      symbolLatex: 'S_0',
      varKey: 's0',
      colorRole: 'accent',
      format: 'decimal',
      precision: 2,
      min: 0.5,
      max: 20000,
      step: 0.5,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.spotPrice,
      group: 'Model & spot',
    },
    {
      id: 'maturity',
      label: 'Time to maturity (T)',
      symbolLatex: 'T',
      varKey: 'matT',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 2,
      min: 0.05,
      max: 5.0,
      step: 0.05,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.maturity,
      group: 'Model & spot',
    },
    {
      id: 'riskFreeRate',
      label: 'Risk-free / domestic rate (r)',
      symbolLatex: 'r',
      varKey: 'r',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.0025,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.riskFreeRate,
      group: 'Financing & carry',
    },
    {
      id: 'foreignRate',
      label: 'Foreign risk-free rate (r_f)',
      symbolLatex: 'r_f',
      varKey: 'rf',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.0025,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.foreignRate,
      group: 'Financing & carry',
    },
    {
      id: 'pvIncome',
      label: 'PV of ownership income',
      symbolLatex: 'PV_0(I)',
      varKey: 'pvI',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 4,
      min: 0,
      max: 100,
      step: 0.05,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.pvIncome,
      dynamicBounds: (curr) => ({
        max: Math.max(0.1, Number((curr.spotPrice * 0.95).toFixed(2))),
        reason:
          curr.pvIncome >= curr.spotPrice * 0.95
            ? 'PV of ownership income must remain strictly below the spot price.'
            : undefined,
      }),
      group: 'Discrete carry',
    },
    {
      id: 'pvStorageCost',
      label: 'PV of storage cost',
      symbolLatex: 'PV_0(C)',
      varKey: 'pvC',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 4,
      min: 0,
      max: 100,
      step: 0.05,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.pvStorageCost,
      group: 'Discrete carry',
    },
    {
      id: 'dividendYield',
      label: 'Continuous dividend / benefit yield (i)',
      symbolLatex: 'i',
      varKey: 'divI',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.12,
      step: 0.002,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.dividendYield,
      group: 'Continuous carry',
    },
    {
      id: 'carryCostRate',
      label: 'Continuous carry cost rate (c)',
      symbolLatex: 'c',
      varKey: 'costC',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.12,
      step: 0.002,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.carryCostRate,
      group: 'Continuous carry',
    },
    {
      id: 'marketForwardPrice',
      label: 'Observed market forward (F_mkt)',
      symbolLatex: 'F_0^{\\text{mkt}}(T)',
      varKey: 'fMkt',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: 0.5,
      max: 22000,
      step: 0.5,
      defaultValue: DEFAULT_COST_OF_CARRY_PARAMS.marketForwardPrice,
      group: 'Arbitrage probe',
    },
  ],
  formulas: [
    {
      id: 'cost-of-carry-pricing',
      title: 'No-arbitrage forward price by carry regime',
      symbolicLatex:
        'F_0(\\htmlData{var=matT}{T}) = \\bigl[\\htmlData{var=s0}{S_0} - \\htmlData{var=pvI}{PV_0(I)} + \\htmlData{var=pvC}{PV_0(C)}\\bigr](1 + \\htmlData{var=r}{r})^{\\htmlData{var=matT}{T}}',
      substitutedLatex: (_p, res) => {
        if (res.mode === 'continuous-index') {
          return `F_0(${res.maturity.toFixed(2)}) = ${formatPrice(res.spotPrice)}\\,e^{(${(res.riskFreeRate * 100).toFixed(2)}\\% + ${(res.carryCostRate * 100).toFixed(2)}\\% - ${(res.dividendYield * 100).toFixed(2)}\\%)\\times ${res.maturity.toFixed(2)}} = ${formatPrice(res.noArbitrageForward)}`;
        }
        if (res.mode === 'fx-continuous') {
          return `F_{0,f/d}(${res.maturity.toFixed(2)}) = ${formatPrice(res.spotPrice)}\\,e^{(${(res.foreignRate * 100).toFixed(2)}\\% - ${res.riskFreeRate < 0 ? `(${(res.riskFreeRate * 100).toFixed(2)}\\%)` : `${(res.riskFreeRate * 100).toFixed(2)}\\%`})\\times ${res.maturity.toFixed(2)}} = ${formatPrice(res.noArbitrageForward)}`;
        }
        return `F_0(${res.maturity.toFixed(2)}) = \\bigl[${formatPrice(res.spotPrice)} - ${res.pvIncome.toFixed(4)} + ${res.pvStorageCost.toFixed(4)}\\bigr](1 ${signedPct(res.riskFreeRate)})^{${res.maturity.toFixed(2)}} = ${formatPrice(res.noArbitrageForward)}`;
      },
      linkedVars: [
        { varKey: 's0', label: 'S₀', meaning: 'Spot price at inception', colorRole: 'accent' },
        { varKey: 'r', label: 'r', meaning: 'Financing / domestic risk-free rate', colorRole: 'accent' },
        { varKey: 'pvI', label: 'PV₀(I)', meaning: 'PV of ownership income', colorRole: 'series-a' },
        { varKey: 'pvC', label: 'PV₀(C)', meaning: 'PV of storage or carry costs', colorRole: 'series-b' },
        { varKey: 'matT', label: 'T', meaning: 'Time to maturity (years)', colorRole: 'neutral' },
      ],
    },
    {
      id: 'continuous-and-arbitrage-gap',
      title: 'Continuous carry, FX parity, and arbitrage gap',
      symbolicLatex:
        'F_0(T) = \\htmlData{var=s0}{S_0}e^{(\\htmlData{var=r}{r}+\\htmlData{var=costC}{c}-\\htmlData{var=divI}{i})\\htmlData{var=matT}{T}}, \\qquad \\Pi_T = \\bigl|\\htmlData{var=fMkt}{F_0^{\\text{mkt}}(T)} - F_0(T)\\bigr|',
      substitutedLatex: (_p, res) =>
        `\\Pi_T = \\bigl|${formatPrice(res.marketForwardPrice)} - ${formatPrice(res.noArbitrageForward)}\\bigr| = ${formatPrice(res.arbitrageProfit)} \\quad (\\text{net carry } ${signedPct(res.netCarryRate)})`,
      linkedVars: [
        { varKey: 'divI', label: 'i', meaning: 'Continuous dividend yield', colorRole: 'series-a' },
        { varKey: 'costC', label: 'c', meaning: 'Continuous storage cost rate', colorRole: 'series-b' },
        { varKey: 'fMkt', label: 'F_mkt', meaning: 'Observed market forward', colorRole: 'series-b' },
      ],
    },
  ],
  kpis: [
    {
      id: 'no-arb-forward',
      label: 'No-arbitrage forward F₀(T)',
      format: 'decimal',
      precision: 4,
      getValue: (res) => res.noArbitrageForward,
      getDeltaLabel: (res) => ({
        text: `Baseline ${formatPrice(res.baselineForward)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'forward-basis',
      label: 'Forward basis F₀(T) − S₀',
      format: 'decimal',
      precision: 4,
      getValue: (res) => res.forwardBasis,
      getDeltaLabel: (res) => ({
        text: `${res.carryRegime} (${(res.forwardBasisPct * 100).toFixed(2)}%)`,
        tone:
          res.carryRegime === 'Contango'
            ? 'positive'
            : res.carryRegime === 'Backwardation'
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'net-carry-rate',
      label: 'Implied net carry rate',
      format: 'percent',
      precision: 2,
      getValue: (res) => res.netCarryRate,
      getDeltaLabel: (res) => ({
        text: res.netCarryRate > 0 ? 'Cost-dominated carry' : res.netCarryRate < 0 ? 'Benefit-dominated carry' : 'Zero carry contour',
        tone: res.netCarryRate > 1e-4 ? 'positive' : res.netCarryRate < -1e-4 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'arb-profit',
      label: 'Arbitrage gap |F_mkt − F₀|',
      format: 'decimal',
      precision: 4,
      getValue: (res) => res.arbitrageProfit,
      getDeltaLabel: (res) => ({
        text:
          res.arbitrageDirection === 'cash-and-carry'
            ? 'Cash-and-carry (short F)'
            : res.arbitrageDirection === 'reverse-cash-and-carry'
              ? 'Reverse carry (long F)'
              : 'Fair value',
        tone: res.arbitrageDirection === 'fair-value' ? 'neutral' : 'positive',
      }),
    },
  ],
  presets: [
    {
      id: 'dividend-equity-forward',
      label: 'Equity forward with income',
      tag: 'Discrete carry',
      params: {
        mode: 0,
        spotPrice: 50,
        riskFreeRate: 0.05,
        pvIncome: 0.5891,
        pvStorageCost: 0,
        maturity: 0.5,
        marketForwardPrice: 51.5,
      },
      intuitionNote:
        'Known cash dividends received during the contract life reduce the spot outlay net of financing, pulling the no-arbitrage forward below the pure risk-free curve.',
    },
    {
      id: 'gold-cash-and-carry-arb',
      label: 'Overpriced commodity forward',
      tag: 'Cash-and-carry',
      params: {
        mode: 0,
        spotPrice: 1770,
        riskFreeRate: 0.02,
        pvIncome: 0,
        pvStorageCost: 0,
        maturity: 0.25,
        marketForwardPrice: 1792.13,
      },
      intuitionNote:
        'When the quoted forward sits above the financed spot price, borrowing cash to buy spot and shorting the forward locks in a riskless cash-and-carry profit.',
    },
    {
      id: 'storage-cost-bullion',
      label: 'Bullion with storage costs',
      tag: 'Positive carry',
      params: {
        mode: 0,
        spotPrice: 1783.28,
        riskFreeRate: 0.02,
        pvIncome: 0,
        pvStorageCost: 1.9901,
        maturity: 0.25,
        marketForwardPrice: 1794.13,
      },
      intuitionNote:
        'Vaulting and insurance expenses compound alongside interest, lifting the forward price above the pure financing baseline.',
    },
    {
      id: 'continuous-equity-index',
      label: 'Broad equity index future',
      tag: 'Continuous carry',
      params: {
        mode: 1,
        spotPrice: 15200,
        riskFreeRate: 0.04,
        dividendYield: 0.022,
        carryCostRate: 0,
        maturity: 0.25,
        marketForwardPrice: 15268.55,
      },
      intuitionNote:
        'An index pays a steady stream of dividends modeled as a continuous yield i, reducing net carry to r + c − i.',
    },
    {
      id: 'fx-negative-domestic',
      label: 'FX forward with negative rate',
      tag: 'FX parity',
      params: {
        mode: 2,
        spotPrice: 1300,
        foreignRate: 0.0075,
        riskFreeRate: -0.0025,
        maturity: 0.2,
        marketForwardPrice: 1302.67,
      },
      intuitionNote:
        'Even when the domestic sovereign rate is negative, a positive foreign-minus-domestic differential pushes the FX forward above spot.',
    },
  ],
  storySteps: [
    {
      id: 'step-risk-free-baseline',
      stepIndex: 1,
      title: 'Financing alone lifts the forward curve above spot',
      body: 'Without interim cash flows or storage expenses, buying spot today and holding to maturity costs the risk-free financing rate. Every point on the baseline forward curve sits above S₀ whenever r > 0.',
      params: {
        mode: 0,
        spotPrice: 50,
        riskFreeRate: 0.05,
        pvIncome: 0,
        pvStorageCost: 0,
        maturity: 1.0,
        marketForwardPrice: 52.5,
      },
      highlightVarKey: 'r',
    },
    {
      id: 'step-ownership-benefits',
      stepIndex: 2,
      title: 'Ownership income pulls the forward price downward',
      body: 'Cash dividends or convenience benefits accrue to the spot holder rather than the forward buyer. Subtracting PV₀(I) before compounding shifts the active curve below the pure risk-free baseline.',
      params: {
        mode: 0,
        spotPrice: 50,
        riskFreeRate: 0.05,
        pvIncome: 0.5891,
        pvStorageCost: 0,
        maturity: 0.5,
        marketForwardPrice: 50.63,
      },
      highlightVarKey: 'pvI',
    },
    {
      id: 'step-arbitrage-probe',
      stepIndex: 3,
      title: 'A mispriced forward opens a riskless arbitrage bridge',
      body: 'When the observed market forward trades above the cost-of-carry line, a cash-and-carry trade buys spot with borrowed funds and sells the forward. If it trades below, reverse cash-and-carry captures the gap.',
      params: {
        mode: 0,
        spotPrice: 1770,
        riskFreeRate: 0.02,
        pvIncome: 0,
        pvStorageCost: 0,
        maturity: 0.25,
        marketForwardPrice: 1792.13,
      },
      highlightVarKey: 'fMkt',
    },
    {
      id: 'step-fx-and-heatmap',
      stepIndex: 4,
      title: 'Explore the zero-carry boundary across FX parity and the heatmap',
      body: 'Switch to FX mode to see how the rate differential r_f − r_d sets the forward premium or discount, even with negative domestic rates. Open the 2D Heatmap tab to inspect the forward basis across net carry and maturity.',
      params: {
        mode: 2,
        spotPrice: 1300,
        foreignRate: 0.0075,
        riskFreeRate: -0.0025,
        maturity: 0.25,
        marketForwardPrice: 1303.25,
      },
      highlightVarKey: 'matT',
    },
  ],
  compute: (params) => computeCostOfCarry(params),
};
