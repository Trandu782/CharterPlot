import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeInterestRateSwap,
  DEFAULT_INTEREST_RATE_SWAP_PARAMS,
  resolveSwapTotalPeriods,
  type InterestRateSwapOutput,
  type InterestRateSwapParams,
} from '@/math/derivatives/interest-rate-swap';

function formatCompactMoney(value: number): string {
  const sign = value < 0 ? '-' : value > 0 ? '+' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

function formatLatexMoney(value: number): string {
  const sign = value < 0 ? '-' : value > 0 ? '+' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}\\$${(abs / 1_000_000).toFixed(2)}\\text{M}`;
  }
  if (abs >= 1_000) {
    return `${sign}\\$${(abs / 1_000).toFixed(1)}\\text{k}`;
  }
  return `${sign}\\$${abs.toFixed(0)}`;
}

export const interestRateSwapDefinition: VisualizerDefinition<
  InterestRateSwapParams,
  InterestRateSwapOutput
> = {
  id: 'dv-interest-rate-swap-pricing-mtm',
  slug: 'interest-rate-swap-pricing-mtm',
  schemaVersion: 1,
  title: 'Interest rate swap pricing, FRA strip, and MTM valuation',
  subtitle:
    'Solve the constant par swap rate from bootstrapped zero and implied forward rates, inspect periodic net settlements, and decompose swap mark-to-market across curve shifts and time roll-down.',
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
        number: 7,
        title: 'Pricing and Valuation of Interest Rate and Other Swaps',
      },
    ],
    losKeywords: [
      'interest rate swap',
      'par swap rate',
      'implied forward rate',
      'FRA strip equivalence',
      'periodic settlement value',
      'swap mark-to-market',
      'synthetic fixed-rate debt',
      'curve roll-down',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'curvePreset',
      label: 'Term structure preset',
      symbolLatex: '\\text{Curve}',
      varKey: 'curvePreset',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.curvePreset,
      options: [
        { value: 0, label: 'Custom' },
        { value: 1, label: '3Y Annual' },
        { value: 2, label: '14Q Qtrly' },
        { value: 3, label: '6S Semi' },
      ],
      group: 'Swap structure',
    },
    {
      id: 'positionSide',
      label: 'Counterparty side',
      symbolLatex: '\\text{Side}',
      varKey: 'positionSide',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: -1,
      max: 1,
      step: 2,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.positionSide,
      options: [
        { value: 1, label: 'Pay-Fixed' },
        { value: -1, label: 'Receive-Fixed' },
      ],
      group: 'Swap structure',
    },
    {
      id: 'notional',
      label: 'Notional principal',
      symbolLatex: 'N_0',
      varKey: 'notional',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 1_000_000,
      max: 500_000_000,
      step: 5_000_000,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.notional,
      group: 'Swap structure',
    },
    {
      id: 'tenorYears',
      label: 'Custom tenor (T)',
      symbolLatex: 'T',
      varKey: 'tenorYears',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 1,
      min: 1,
      max: 10,
      step: 0.5,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.tenorYears,
      group: 'Custom curve',
    },
    {
      id: 'frequency',
      label: 'Custom frequency (m)',
      symbolLatex: 'm',
      varKey: 'frequency',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 4,
      step: 1,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.frequency,
      options: [
        { value: 1, label: 'Annual' },
        { value: 2, label: 'Semiannual' },
        { value: 4, label: 'Quarterly' },
      ],
      group: 'Custom curve',
    },
    {
      id: 'shortRate',
      label: 'Initial short zero rate (z₁)',
      symbolLatex: 'z_1',
      varKey: 'shortRate',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.01,
      max: 0.1,
      step: 0.0025,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.shortRate,
      group: 'Custom curve',
    },
    {
      id: 'curveSlope',
      label: 'Zero curve slope (z_N − z₁)',
      symbolLatex: '\\Delta z',
      varKey: 'curveSlope',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.03,
      max: 0.04,
      step: 0.0025,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.curveSlope,
      group: 'Custom curve',
    },
    {
      id: 'parallelShift',
      label: 'Parallel curve shift (Δr)',
      symbolLatex: '\\Delta r',
      varKey: 'parallelShift',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.03,
      max: 0.03,
      step: 0.001,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.parallelShift,
      group: 'Valuation & MTM',
    },
    {
      id: 'elapsedPeriods',
      label: 'Elapsed settlement periods (k)',
      symbolLatex: 'k',
      varKey: 'elapsedPeriods',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 39,
      step: 1,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.elapsedPeriods,
      dynamicBounds: (curr) => {
        const total = resolveSwapTotalPeriods(curr);
        const maxElapsed = Math.max(0, total - 1);
        return {
          min: 0,
          max: maxElapsed,
          reason:
            curr.elapsedPeriods >= maxElapsed
              ? `Capped at ${maxElapsed} so at least one remaining settlement period exists (N = ${total}).`
              : undefined,
        };
      },
      group: 'Valuation & MTM',
    },
    {
      id: 'loanSpread',
      label: 'Floating loan credit spread',
      symbolLatex: '\\text{spread}',
      varKey: 'loanSpread',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.04,
      step: 0.001,
      defaultValue: DEFAULT_INTEREST_RATE_SWAP_PARAMS.loanSpread,
      group: 'Synthetic fixed debt',
    },
  ],
  formulas: [
    {
      id: 'par-swap-rate-identity',
      title: 'Par swap rate from FRA strip and discount factors',
      symbolicLatex:
        's_N = \\frac{\\sum_{i=1}^{N} \\htmlData{var=curveSlope}{\\text{IFR}_i} \\cdot \\htmlData{var=shortRate}{DF_i}}{\\sum_{i=1}^{N} \\htmlData{var=shortRate}{DF_i}} = \\frac{1 - \\htmlData{var=shortRate}{DF_N}}{\\tau \\sum_{i=1}^{N} \\htmlData{var=shortRate}{DF_i}}',
      substitutedLatex: (_p, r) => {
        const sPct = (r.originalParRate * 100).toFixed(4);
        const pvFloat = r.initialPvFloating.toFixed(6);
        const sumDf = r.initialSumDf.toFixed(4);
        return `s_{${r.totalPeriods}} = \\frac{${pvFloat}}{${r.period.toFixed(2)} \\times ${sumDf}} = ${sPct}\\% \\qquad (V_0 = \\$0)`;
      },
      linkedVars: [
        {
          varKey: 'shortRate',
          label: 'z_i, DF_i',
          meaning: 'Bootstrapped zero rates and discount factors',
          colorRole: 'accent',
        },
        {
          varKey: 'curveSlope',
          label: 'IFR_i',
          meaning: 'Implied forward rates across the FRA strip',
          colorRole: 'series-b',
        },
        {
          varKey: 'elapsedPeriods',
          label: 'k',
          meaning: 'Elapsed settlement periods passed',
          colorRole: 'series-a',
        },
        {
          varKey: 'parallelShift',
          label: 'Δr',
          meaning: 'Instantaneous parallel forward curve shift',
          colorRole: 'series-b',
        },
      ],
    },
    {
      id: 'swap-mtm-valuation',
      title: 'Remaining swap MTM after k settlements and curve shift Δr',
      symbolicLatex:
        'V_{\\htmlData{var=elapsedPeriods}{k}} = \\htmlData{var=positionSide}{\\pm}\\,\\htmlData{var=notional}{N_0} \\cdot \\tau \\cdot \\bigl(s_{\\text{new}}(\\htmlData{var=parallelShift}{\\Delta r}, \\htmlData{var=elapsedPeriods}{k}) - s_N\\bigr) \\sum_{j=\\htmlData{var=elapsedPeriods}{k}+1}^{N} DF_{k \\to j}^{\\text{new}}',
      substitutedLatex: (_p, r) => {
        const sign = r.positionSide > 0 ? '+' : '-';
        const sNewPct = (r.newParRate * 100).toFixed(4);
        const sOrigPct = (r.originalParRate * 100).toFixed(4);
        const sumRemDf = r.remainingSumDf.toFixed(4);
        return `V_{${r.elapsedPeriods}} = ${sign}\\$${(r.notional / 1_000_000).toFixed(0)}\\text{M} \\times ${r.period.toFixed(2)} \\times (${sNewPct}\\% - ${sOrigPct}\\%) \\times ${sumRemDf} = ${formatLatexMoney(r.mtmValue)}`;
      },
      linkedVars: [
        {
          varKey: 'positionSide',
          label: '±',
          meaning: '+1 for pay-fixed, −1 for receive-fixed',
          colorRole: 'accent',
        },
        {
          varKey: 'notional',
          label: 'N₀',
          meaning: 'Swap notional principal',
          colorRole: 'neutral',
        },
        {
          varKey: 'parallelShift',
          label: 'Δr',
          meaning: 'Parallel shift applied to remaining IFRs',
          colorRole: 'series-b',
        },
        {
          varKey: 'elapsedPeriods',
          label: 'k',
          meaning: 'Elapsed settlement periods',
          colorRole: 'series-a',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'original-par-rate',
      label: 'Original par swap rate (s_N)',
      format: 'percent',
      precision: 4,
      getValue: (r) => r.originalParRate,
      getDeltaLabel: (r) => {
        const diffBps = r.parRateChange * 10_000;
        const sign = diffBps > 0 ? '+' : '';
        return {
          text: `New s = ${(r.newParRate * 100).toFixed(2)}% (${sign}${diffBps.toFixed(0)} bps)`,
          tone:
            Math.abs(diffBps) < 0.5
              ? 'neutral'
              : r.positionSide * diffBps > 0
                ? 'positive'
                : 'negative',
        };
      },
    },
    {
      id: 'swap-mtm',
      label: 'Remaining swap MTM (V_k)',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.mtmValue,
      getDeltaLabel: (r) => ({
        text: `${(r.mtmPercentOfNotional * 100).toFixed(2)}% of notional · Roll ${formatCompactMoney(r.rollDownMtm)}`,
        tone: r.mtmValue > 1 ? 'positive' : r.mtmValue < -1 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'next-settlement',
      label: 'Next periodic net settlement',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.nextPeriodicSettlement,
      getDeltaLabel: (r) => {
        const active = r.periods[r.elapsedPeriods];
        const ifrPct = ((active?.shiftedIfr ?? 0) * 100).toFixed(2);
        return {
          text: `Period ${r.elapsedPeriods + 1} of ${r.totalPeriods} · IFR ${ifrPct}%`,
          tone:
            r.nextPeriodicSettlement > 1
              ? 'positive'
              : r.nextPeriodicSettlement < -1
                ? 'negative'
                : 'neutral',
        };
      },
    },
    {
      id: 'synthetic-fixed-rate',
      label: 'Synthetic fixed debt rate',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.syntheticFixedRate,
      getDeltaLabel: (r) => ({
        text: `${formatCompactMoney(r.syntheticFixedPeriodicExpense).replace(/^\+/, '')} / period fixed outlay`,
        tone: 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'quarterly-pay-fixed-debt-hedge',
      label: 'Quarterly corporate debt hedge',
      tag: '14Q · s = 2.05%',
      params: {
        curvePreset: 2,
        positionSide: 1,
        notional: 250_000_000,
        tenorYears: 3.5,
        frequency: 4,
        parallelShift: 0,
        elapsedPeriods: 0,
        loanSpread: 0.015,
      },
      intuitionNote:
        'A 14-quarter pay-fixed swap at 2.05% pairs with a +150 bps floating term loan to lock in a constant 3.55% synthetic borrowing cost across all MRR realizations.',
    },
    {
      id: 'three-year-annual-bootstrap',
      label: '3-year annual zero bootstrap',
      tag: '3Y · s₃ = 3.9641%',
      params: {
        curvePreset: 1,
        positionSide: 1,
        notional: 100_000_000,
        tenorYears: 3,
        frequency: 1,
        parallelShift: 0,
        elapsedPeriods: 0,
        loanSpread: 0.01,
      },
      intuitionNote:
        'Steeply rising annual zero rates (2.40% to 4.00%) produce implied forwards from 2.40% to 5.17%, whose discount-weighted average equals the 3.9641% par swap rate.',
    },
    {
      id: 'semiannual-receive-fixed',
      label: 'Semiannual receive-fixed swap',
      tag: '6S · s = 2.38%',
      params: {
        curvePreset: 3,
        positionSide: -1,
        notional: 200_000_000,
        tenorYears: 3,
        frequency: 2,
        parallelShift: 0,
        elapsedPeriods: 0,
        loanSpread: 0.01,
      },
      intuitionNote:
        'A receive-fixed counterparty collects positive early settlements along an upward curve, so its remaining MTM turns negative once those favorable early periods pass.',
    },
    {
      id: 'inverted-curve-rolldown',
      label: 'Inverted curve roll-down',
      tag: 'Slope −250 bps',
      params: {
        curvePreset: 0,
        positionSide: 1,
        notional: 100_000_000,
        tenorYears: 4,
        frequency: 2,
        shortRate: 0.055,
        curveSlope: -0.025,
        parallelShift: 0,
        elapsedPeriods: 3,
        loanSpread: 0.01,
      },
      intuitionNote:
        'On an inverted curve, early forward rates exceed the par swap rate; once those early receipts settle, a pay-fixed swap carries negative remaining MTM even without rate shocks.',
    },
  ],
  storySteps: [
    {
      id: 'step-zero-value-fra-strip',
      stepIndex: 1,
      title: 'A par swap balances negative and positive FRAs to zero at inception',
      body: 'Every fixed-for-floating swap is equivalent to a strip of forward rate agreements struck at one constant rate s_N. On an upward-sloping curve, early implied forwards sit below s_N and later forwards sit above it, so the present value of early outflows exactly offsets later inflows and V_0 equals zero.',
      params: {
        curvePreset: 2,
        positionSide: 1,
        notional: 250_000_000,
        parallelShift: 0,
        elapsedPeriods: 0,
        loanSpread: 0.015,
      },
      highlightVarKey: 'curveSlope',
    },
    {
      id: 'step-bootstrap-three-year',
      stepIndex: 2,
      title: 'Discount-weighted implied forwards pin down the 3-year par rate',
      body: 'Switch to the 3-year annual curve (2.396%, 3.420%, 4.001%): implied forward rates rise from 2.40% to 5.17%. Weighting each forward by its discount factor yields s_3 = 3.9641%, matching the closed-form identity (1 − DF_3) / ΣDF_i.',
      params: {
        curvePreset: 1,
        positionSide: 1,
        notional: 100_000_000,
        parallelShift: 0,
        elapsedPeriods: 0,
      },
      highlightVarKey: 'shortRate',
    },
    {
      id: 'step-rolldown-without-rate-change',
      stepIndex: 3,
      title: 'Passage of time alone creates positive MTM for pay-fixed on an upward curve',
      body: 'Advance the 14-quarter quarterly swap to k = 2 elapsed periods with zero curve shift (Δr = 0). Because the first two low-rate settlements (−$968.8k and −$818.8k) have already been paid, the remaining forward strip averages above 2.05%, lifting the pay-fixed MTM strictly above zero.',
      params: {
        curvePreset: 2,
        positionSide: 1,
        notional: 250_000_000,
        parallelShift: 0,
        elapsedPeriods: 2,
      },
      highlightVarKey: 'elapsedPeriods',
    },
    {
      id: 'step-rate-shock-symmetry',
      stepIndex: 4,
      title: 'Parallel curve shifts drive opposite MTM gains for fixed payers and receivers',
      body: 'Apply a +75 bps upward parallel shift on the semiannual receive-fixed swap: the new par rate rises above the locked-in 2.38% fixed rate, creating an immediate mark-to-market loss for the fixed receiver and an equal gain for the fixed payer.',
      params: {
        curvePreset: 3,
        positionSide: -1,
        notional: 200_000_000,
        parallelShift: 0.0075,
        elapsedPeriods: 1,
      },
      highlightVarKey: 'parallelShift',
    },
    {
      id: 'step-synthetic-fixed-and-heatmap',
      stepIndex: 5,
      title: 'Pair a pay-fixed swap with a floating loan and map MTM across (Δr, k)',
      body: 'Adding a +150 bps loan spread to the 2.05% pay-fixed swap locks in a 3.55% synthetic fixed rate ($2.22M per quarter) regardless of future MRR resets. Open the 2D Heatmap tab to inspect how parallel shifts Δr and elapsed periods k jointly govern remaining swap MTM.',
      params: {
        curvePreset: 2,
        positionSide: 1,
        notional: 250_000_000,
        parallelShift: 0.005,
        elapsedPeriods: 4,
        loanSpread: 0.015,
      },
      highlightVarKey: 'loanSpread',
    },
  ],
  compute: (params) => computeInterestRateSwap(params),
};
