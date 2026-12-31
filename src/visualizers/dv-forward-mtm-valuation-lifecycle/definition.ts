import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeForwardMtmLifecycle,
  DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS,
  type ForwardMtmLifecycleOutput,
  type ForwardMtmLifecycleParams,
} from '@/math/derivatives/forward-mtm-lifecycle';

function formatPrice(val: number, isFx: boolean): string {
  return isFx ? val.toFixed(4) : val.toFixed(2);
}

function formatSignedPrice(val: number, isFx: boolean): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${formatPrice(val, isFx)}`;
}

export const forwardMtmLifecycleDefinition: VisualizerDefinition<
  ForwardMtmLifecycleParams,
  ForwardMtmLifecycleOutput
> = {
  id: 'dv-forward-mtm-valuation-lifecycle',
  slug: 'forward-mtm-valuation-lifecycle',
  schemaVersion: 1,
  title: 'Forward contract mark-to-market valuation lifecycle',
  subtitle:
    'Track how a forward contract gains or loses value from inception to maturity as spot drifts, time passes, and interest rates shift the discounted forward price.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 7,
    topicSlug: 'derivatives',
    topicTitle: 'Derivatives',
    learningModules: [
      {
        number: 5,
        title:
          'Pricing and Valuation of Forward Contracts and for an Underlying with Varying Maturities',
      },
    ],
    losKeywords: [
      'forward valuation',
      'mark-to-market',
      'present value of forward price',
      'breakeven spot price',
      'interim costs and benefits',
      'FX forward valuation',
      'interest rate sensitivity',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d', 'surface-3d'],
  parameters: [
    {
      id: 'mode',
      label: 'Contract type and side',
      symbolLatex: '\\text{Side}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.mode,
      options: [
        { value: 0, label: 'Short Eq.' },
        { value: 1, label: 'Long Eq.' },
        { value: 2, label: 'Long FX' },
        { value: 3, label: 'Short FX' },
      ],
      group: 'Contract setup',
    },
    {
      id: 'forwardPrice',
      label: 'Contract forward price (F₀)',
      symbolLatex: 'F_0(T)',
      varKey: 'f0',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: 0.5,
      max: 2000,
      step: 0.5,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.forwardPrice,
      group: 'Contract setup',
    },
    {
      id: 'spotPrice',
      label: 'Current spot price (Sₜ)',
      symbolLatex: 'S_t',
      varKey: 'st',
      colorRole: 'accent',
      format: 'decimal',
      precision: 2,
      min: 0.5,
      max: 2000,
      step: 0.5,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.spotPrice,
      group: 'Market state',
    },
    {
      id: 'riskFreeRate',
      label: 'Risk-free rate / domestic rate (r)',
      symbolLatex: 'r',
      varKey: 'r',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.0025,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.riskFreeRate,
      group: 'Market state',
    },
    {
      id: 'foreignRate',
      label: 'Foreign / base currency rate (r_f)',
      symbolLatex: 'r_f',
      varKey: 'rf',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.15,
      step: 0.0025,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.foreignRate,
      group: 'Market state',
    },
    {
      id: 'tenor',
      label: 'Contract tenor (T)',
      symbolLatex: 'T',
      varKey: 'tenor',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 2,
      min: 0.25,
      max: 5,
      step: 0.25,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.tenor,
      group: 'Timeline',
    },
    {
      id: 'elapsedTime',
      label: 'Elapsed time (t)',
      symbolLatex: 't',
      varKey: 't',
      colorRole: 'accent',
      unit: 'yrs',
      format: 'years',
      precision: 2,
      min: 0,
      max: 5,
      step: 0.05,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.elapsedTime,
      dynamicBounds: (curr) => {
        const maxT = Math.max(0.25, Math.min(5, Number.isFinite(curr.tenor) ? curr.tenor : 0.5));
        return {
          min: 0,
          max: maxT,
          reason:
            curr.elapsedTime >= maxT
              ? `Clamped at maturity T = ${maxT.toFixed(2)} yrs so 0 ≤ t ≤ T.`
              : undefined,
        };
      },
      group: 'Timeline',
    },
    {
      id: 'pvIncome',
      label: 'Remaining PV of benefits PVₜ(I)',
      symbolLatex: 'PV_t(I)',
      varKey: 'pvI',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0,
      max: 50,
      step: 0.05,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.pvIncome,
      group: 'Carry adjustments',
    },
    {
      id: 'pvCost',
      label: 'Remaining PV of costs PVₜ(C)',
      symbolLatex: 'PV_t(C)',
      varKey: 'pvC',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0,
      max: 50,
      step: 0.05,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.pvCost,
      group: 'Carry adjustments',
    },
    {
      id: 'notional',
      label: 'Contract notional / units',
      symbolLatex: 'N',
      varKey: 'notional',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 1000000,
      step: 1,
      defaultValue: DEFAULT_FORWARD_MTM_LIFECYCLE_PARAMS.notional,
      group: 'Carry adjustments',
    },
  ],
  formulas: [
    {
      id: 'forward-mtm-valuation',
      title: 'Interim mark-to-market value (discrete equity / asset forward)',
      symbolicLatex:
        'V_{\\htmlData{var=t}{t}}(\\htmlData{var=tenor}{T}) = \\pm\\Bigl[\\bigl(\\htmlData{var=st}{S_t} - \\htmlData{var=pvI}{PV_t(I)} + \\htmlData{var=pvC}{PV_t(C)}\\bigr) - \\htmlData{var=f0}{F_0(T)}(1 + \\htmlData{var=r}{r})^{-(\\htmlData{var=tenor}{T}-\\htmlData{var=t}{t})}\\Bigr]',
      substitutedLatex: (_p, res) => {
        const sign = res.isLong ? '+' : '-';
        const rPct = (res.riskFreeRate * 100).toFixed(2);
        const rfPct = (res.foreignRate * 100).toFixed(2);
        if (res.isFx) {
          return `V_{${res.elapsedTime.toFixed(2)}}(${res.tenor.toFixed(2)}) = ${sign}\\bigl(${formatPrice(res.spotPrice, true)} - ${formatPrice(res.forwardPrice, true)}\\,e^{-(${rPct}\\% - (${rfPct}\\%))(${res.remainingTime.toFixed(2)})}\\bigr) = ${formatSignedPrice(res.mtmValue, true)}`;
        }
        return `V_{${res.elapsedTime.toFixed(2)}}(${res.tenor.toFixed(2)}) = ${sign}\\bigl(${formatPrice(res.adjustedSpot, false)} - ${formatPrice(res.forwardPrice, false)}(1 + ${rPct}\\%)^{-${res.remainingTime.toFixed(2)}}\\bigr) = ${formatSignedPrice(res.mtmValue, false)}`;
      },
      linkedVars: [
        { varKey: 'st', label: 'S_t', meaning: 'Current spot price', colorRole: 'accent' },
        { varKey: 'f0', label: 'F₀(T)', meaning: 'Fixed contract forward price', colorRole: 'series-b' },
        { varKey: 'r', label: 'r', meaning: 'Risk-free discount rate (or r_d)', colorRole: 'series-a' },
        { varKey: 't', label: 't', meaning: 'Elapsed time since inception', colorRole: 'accent' },
      ],
    },
    {
      id: 'fx-forward-mtm',
      title: 'FX forward valuation and breakeven spot price',
      symbolicLatex:
        'V_{\\htmlData{var=t}{t}}^{\\text{FX}} = \\pm\\Bigl[\\htmlData{var=st}{S_t} - \\htmlData{var=f0}{F_0(T)}\\,e^{-(\\htmlData{var=r}{r_d} - \\htmlData{var=rf}{r_f})(\\htmlData{var=tenor}{T}-\\htmlData{var=t}{t})}\\Bigr], \\qquad S_t^* = PV_t(F_0) + \\htmlData{var=pvI}{PV_t(I)} - \\htmlData{var=pvC}{PV_t(C)}',
      substitutedLatex: (_p, res) =>
        `PV_t(F_0) = ${formatPrice(res.pvForwardPrice, res.isFx)}, \\qquad S_t^* = ${formatPrice(res.breakevenSpot, res.isFx)}, \\qquad \\text{Total MTM} = ${res.mtmTotalValue >= 0 ? '+' : ''}${res.mtmTotalValue.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`,
      linkedVars: [
        { varKey: 'rf', label: 'r_f', meaning: 'Foreign / base currency rate', colorRole: 'neutral' },
        { varKey: 'pvI', label: 'PVₜ(I)', meaning: 'Remaining PV of benefits', colorRole: 'neutral' },
        { varKey: 'pvC', label: 'PVₜ(C)', meaning: 'Remaining PV of costs', colorRole: 'neutral' },
      ],
    },
  ],
  kpis: [
    {
      id: 'mtm-per-unit',
      label: 'Mark-to-market value (per unit)',
      format: 'decimal',
      precision: 4,
      getValue: (res) => res.mtmValue,
      getDeltaLabel: (res) => ({
        text: `${res.modeLabel} · ${res.moneynessStatus === 'gain' ? 'MTM gain' : res.moneynessStatus === 'loss' ? 'MTM loss' : 'At breakeven'}`,
        tone:
          res.moneynessStatus === 'gain'
            ? 'positive'
            : res.moneynessStatus === 'loss'
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'pv-forward-price',
      label: 'PV of forward price PVₜ(F₀)',
      format: 'decimal',
      precision: 4,
      getValue: (res) => res.pvForwardPrice,
      getDeltaLabel: (res) => ({
        text: `DF ${(res.discountFactor).toFixed(4)} · T − t = ${res.remainingTime.toFixed(2)} yrs`,
        tone: 'neutral',
      }),
    },
    {
      id: 'breakeven-spot',
      label: 'Breakeven spot price (Sₜ*)',
      format: 'decimal',
      precision: 4,
      getValue: (res) => res.breakevenSpot,
      getDeltaLabel: (res) => {
        const diff = res.spotPrice - res.breakevenSpot;
        return {
          text: `Spot vs Sₜ*: ${diff >= 0 ? '+' : ''}${formatPrice(diff, res.isFx)}`,
          tone:
            (res.isLong ? diff : -diff) > 1e-4
              ? 'positive'
              : (res.isLong ? diff : -diff) < -1e-4
                ? 'negative'
                : 'neutral',
        };
      },
    },
    {
      id: 'rate-shock-impact',
      label: 'MTM change for +100 bps in r',
      format: 'decimal',
      precision: 4,
      getValue: (res) => res.rateShockDeltaMtm,
      getDeltaLabel: (res) => ({
        text: res.isLong
          ? 'Higher rates reduce PV obligation (helps long)'
          : 'Higher rates reduce PV receivable (hurts short)',
        tone: res.rateShockDeltaMtm > 0 ? 'positive' : res.rateShockDeltaMtm < 0 ? 'negative' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'short-forward-in-gain',
      label: 'Short equity mid-life gain',
      tag: 'r = 4% · T = 0.5y',
      params: {
        mode: 0,
        forwardPrice: 300.84,
        spotPrice: 285,
        riskFreeRate: 0.04,
        foreignRate: 0.0075,
        tenor: 0.5,
        elapsedTime: 0.25,
        pvIncome: 0,
        pvCost: 0,
        notional: 1,
      },
      intuitionNote:
        'Midway through the contract, spot sits well below the discounted forward delivery price, giving the short position a +12.90 per-unit mark-to-market gain.',
    },
    {
      id: 'rate-doubling-squeeze',
      label: 'Rate spike shrinks short gain',
      tag: 'r = 8% · +400 bps',
      params: {
        mode: 0,
        forwardPrice: 300.84,
        spotPrice: 285,
        riskFreeRate: 0.08,
        foreignRate: 0.0075,
        tenor: 0.5,
        elapsedTime: 0.25,
        pvIncome: 0,
        pvCost: 0,
        notional: 1,
      },
      intuitionNote:
        'Doubling the risk-free rate from 4% to 8% lowers the present value of the fixed receivable from 297.90 to 295.11, trimming the short gain by 2.80.',
    },
    {
      id: 'dividend-adjusted-breakeven',
      label: 'Dividend-adjusted breakeven',
      tag: 'PVₜ(I) = 0.30',
      params: {
        mode: 1,
        forwardPrice: 50.6311,
        spotPrice: 50.52,
        riskFreeRate: 0.05,
        foreignRate: 0,
        tenor: 0.5,
        elapsedTime: 0.33,
        pvIncome: 0.3,
        pvCost: 0,
        notional: 1,
      },
      intuitionNote:
        'Remaining cash dividends raise the breakeven spot curve above PVₜ(F₀) because the long forward buyer misses out on payouts received before maturity.',
    },
    {
      id: 'fx-negative-base-rate',
      label: 'FX forward with negative r_f',
      tag: 'Long FX · 1M notional',
      params: {
        mode: 2,
        forwardPrice: 1.201,
        spotPrice: 1.192,
        riskFreeRate: 0.0075,
        foreignRate: -0.0025,
        tenor: 1.0,
        elapsedTime: 0,
        pvIncome: 0,
        pvCost: 0,
        notional: 1000000,
      },
      intuitionNote:
        'With a positive domestic rate (+0.75%) and negative foreign rate (−0.25%), the 1.00% carry differential pushes PV(F₀) below spot and generates a positive MTM immediately.',
    },
  ],
  storySteps: [
    {
      id: 'step-pull-to-forward',
      stepIndex: 1,
      title: 'The present value of F₀ pulls steadily toward delivery price',
      body: 'Because the contract delivery price F₀(T) is fixed at inception, its present value F₀(T)(1 + r)^−(T−t) starts below F₀ and rises exponentially as remaining time shrinks to zero. At any elapsed date t, the vertical distance between spot Sₜ and that rising curve measures your exact mark-to-market value.',
      params: {
        mode: 0,
        forwardPrice: 300.84,
        spotPrice: 285,
        riskFreeRate: 0.04,
        tenor: 0.5,
        elapsedTime: 0.25,
        pvIncome: 0,
        pvCost: 0,
      },
      highlightVarKey: 'f0',
    },
    {
      id: 'step-rate-directionality',
      stepIndex: 2,
      title: 'Higher interest rates help the long side and hurt the short side',
      body: 'Increasing the discount rate from 4% to 8% bows the PVₜ(F₀) curve downward. A lower present value of the fixed obligation shrinks the short forward gain from +12.90 to +10.11, whereas a long forward counterparty benefits from the exact same drop in discounted liability.',
      params: {
        mode: 0,
        riskFreeRate: 0.08,
        elapsedTime: 0.25,
      },
      highlightVarKey: 'r',
    },
    {
      id: 'step-carry-breakeven',
      stepIndex: 3,
      title: 'Remaining benefits and costs shift the breakeven curve',
      body: 'Switch to the dividend-adjusted long forward: remaining ownership benefits PVₜ(I) lift the breakeven spot line Sₜ* above PVₜ(F₀), while remaining carrying costs PVₜ(C) pull it down. Spot must match Sₜ* rather than PVₜ(F₀) for contract value to equal zero.',
      params: {
        mode: 1,
        forwardPrice: 50.6311,
        spotPrice: 50.52,
        riskFreeRate: 0.05,
        tenor: 0.5,
        elapsedTime: 0.33,
        pvIncome: 0.3,
        pvCost: 0,
      },
      highlightVarKey: 'pvI',
    },
    {
      id: 'step-maturity-convergence',
      stepIndex: 4,
      title: 'At maturity, interest rate sensitivity vanishes completely',
      body: 'Move elapsed time t all the way to maturity T. The remaining discount factor collapses to 1.0 regardless of the interest rate level, leaving the pure linear payoff S_T − F₀(T) for the long forward or F₀(T) − S_T for the short forward.',
      params: {
        mode: 1,
        forwardPrice: 300.84,
        spotPrice: 315,
        riskFreeRate: 0.04,
        tenor: 0.5,
        elapsedTime: 0.5,
        pvIncome: 0,
        pvCost: 0,
      },
      highlightVarKey: 't',
    },
  ],
  compute: (params) => computeForwardMtmLifecycle(params),
};
