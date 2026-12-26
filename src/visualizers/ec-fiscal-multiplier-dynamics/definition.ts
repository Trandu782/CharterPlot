import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_FISCAL_MULTIPLIER_PARAMS,
  computeFiscalMultiplier,
  type FiscalMultiplierOutput,
  type FiscalMultiplierParams,
} from '@/math/economics/fiscal-multiplier';

function fmtSignedBillions(val: number, precision = 2): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(val).toFixed(precision)}\\text{B}`;
}

export const fiscalMultiplierDefinition: VisualizerDefinition<
  FiscalMultiplierParams,
  FiscalMultiplierOutput
> = {
  id: 'ec-fiscal-multiplier-dynamics',
  slug: 'fiscal-multiplier-dynamics',
  schemaVersion: 1,
  title: 'Fiscal multiplier and spending rounds',
  subtitle:
    'Trace decaying geometric GDP rounds, quantify how proportional income taxes dampen the simple multiplier, and contrast debt-financed stimulus against a balanced budget.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 2,
    topicSlug: 'economics',
    topicTitle: 'Economics',
    learningModules: [{ number: 3, title: 'Fiscal Policy' }],
    losKeywords: [
      'fiscal multiplier',
      'marginal propensity to consume',
      'automatic stabilizers',
      'balanced-budget multiplier',
      'geometric spending rounds',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'policyMode',
      label: 'Policy package',
      symbolLatex: 'P',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_FISCAL_MULTIPLIER_PARAMS.policyMode,
      options: [
        { value: 0, label: 'Debt-financed ΔG' },
        { value: 1, label: 'Balanced budget' },
      ],
      group: 'Policy package',
    },
    {
      id: 'mpc',
      label: 'Marginal propensity to consume',
      symbolLatex: 'c',
      varKey: 'c',
      colorRole: 'accent',
      format: 'decimal',
      precision: 2,
      min: 0.1,
      max: 0.95,
      step: 0.01,
      defaultValue: DEFAULT_FISCAL_MULTIPLIER_PARAMS.mpc,
      group: 'Behavior & taxes',
    },
    {
      id: 'taxRate',
      label: 'Net tax rate',
      symbolLatex: 't',
      varKey: 't',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.0,
      max: 0.6,
      step: 0.01,
      defaultValue: DEFAULT_FISCAL_MULTIPLIER_PARAMS.taxRate,
      group: 'Behavior & taxes',
    },
    {
      id: 'spendingImpulse',
      label: 'Fiscal spending impulse',
      symbolLatex: '\\Delta G',
      varKey: 'impulse',
      colorRole: 'series-a',
      unit: '$B',
      format: 'currency',
      precision: 1,
      min: -50,
      max: 50,
      step: 1,
      defaultValue: DEFAULT_FISCAL_MULTIPLIER_PARAMS.spendingImpulse,
      group: 'Fiscal impulse',
    },
    {
      id: 'rounds',
      label: 'Spending rounds shown',
      symbolLatex: 'N',
      varKey: 'rounds',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 4,
      max: 20,
      step: 1,
      defaultValue: DEFAULT_FISCAL_MULTIPLIER_PARAMS.rounds,
      group: 'Fiscal impulse',
    },
  ],
  formulas: [
    {
      id: 'fiscal-multiplier-sum',
      title: 'Tax-adjusted fiscal multiplier and geometric rounds',
      symbolicLatex:
        'k_G = \\frac{1}{1 - \\htmlData{var=c}{c}(1 - \\htmlData{var=t}{t})}, \\quad \\Delta Y_N = \\sum_{n=0}^{\\htmlData{var=rounds}{N}-1} \\left[\\htmlData{var=c}{c}(1 - \\htmlData{var=t}{t})\\right]^n \\htmlData{var=impulse}{\\Delta G}',
      substitutedLatex: (_params, out) => {
        const gStr = fmtSignedBillions(out.spendingImpulse, 1);
        const yStr = fmtSignedBillions(out.displayedCumulativeDeltaY, 2);
        return `k_G = \\frac{1}{1 - ${out.mpc.toFixed(2)}(1 - ${out.taxRate.toFixed(2)})} = ${out.fiscalMultiplier.toFixed(2)}\\text{x}, \\quad \\Delta Y_{${out.rounds}} = \\sum_{n=0}^{${out.rounds - 1}} (${out.commonRatio.toFixed(2)})^n (${gStr}) = ${yStr}`;
      },
      linkedVars: [
        { varKey: 'c', label: 'c', meaning: 'Marginal propensity to consume', colorRole: 'accent' },
        { varKey: 't', label: 't', meaning: 'Proportional net tax rate', colorRole: 'series-b' },
        { varKey: 'impulse', label: 'ΔG', meaning: 'Initial spending impulse', colorRole: 'series-a' },
        { varKey: 'rounds', label: 'N', meaning: 'Spending rounds displayed', colorRole: 'neutral' },
      ],
    },
    {
      id: 'simple-and-balanced-budget',
      title: 'No-tax benchmark and balanced-budget impulse',
      symbolicLatex:
        'k_{\\text{simple}} = \\frac{1}{1 - \\htmlData{var=c}{c}}, \\quad \\Delta AD_0 = (1 - \\htmlData{var=c}{c})\\,\\htmlData{var=impulse}{\\Delta G}, \\quad k_{\\text{BB}} = 1',
      substitutedLatex: (_params, out) => {
        const ad0 = fmtSignedBillions(out.balancedBudget.initialNetImpulse, 2);
        const gStr = fmtSignedBillions(out.spendingImpulse, 1);
        return `k_{\\text{simple}} = \\frac{1}{1 - ${out.mpc.toFixed(2)}} = ${out.simpleMultiplier.toFixed(2)}\\text{x}, \\quad \\Delta AD_0 = ${(1 - out.mpc).toFixed(2)}(${gStr}) = ${ad0}`;
      },
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'effective-multiplier',
      label: 'Fiscal multiplier',
      format: 'ratio',
      precision: 2,
      getValue: (out) => out.effectiveMultiplier,
      getDeltaLabel: (out) => ({
        text:
          out.policyMode === 1
            ? `k_BB · ΔAD₀ $${out.balancedBudget.initialNetImpulse.toFixed(2)}B`
            : `r = c(1−t) = ${out.commonRatio.toFixed(2)}`,
        tone: out.policyMode === 1 ? 'neutral' : 'positive',
      }),
    },
    {
      id: 'cumulative-delta-y',
      label: 'Cumulative ΔY',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.displayedCumulativeDeltaY,
      getDeltaLabel: (out) => ({
        text: `${(out.convergenceFraction * 100).toFixed(1)}% of $${out.asymptoteDeltaY.toFixed(2)}B limit`,
        tone: out.asymptoteDeltaY < 0 ? 'negative' : out.asymptoteDeltaY > 0 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'no-tax-benchmark',
      label: 'No-tax benchmark',
      format: 'ratio',
      precision: 2,
      getValue: (out) => out.simpleMultiplier,
      getDeltaLabel: (out) => ({
        text: `MPS s = ${out.mps.toFixed(2)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'tax-leakage-ratio',
      label: 'Tax leakage / ratio',
      format: 'percent',
      precision: 1,
      getValue: (out) => out.multiplierReductionShare,
      getDeltaLabel: (out) => ({
        text: `Round leak ${(out.perRoundLeakage * 100).toFixed(1)}% (t ${(out.taxRate * 100).toFixed(0)}%)`,
        tone: out.taxRate > 0 ? 'neutral' : 'positive',
      }),
    },
  ],
  presets: [
    {
      id: 'baseline-tax-adjusted',
      label: 'Baseline tax-adjusted 3.57x',
      tag: 'c=0.90 · t=20%',
      params: {
        mpc: 0.9,
        taxRate: 0.2,
        spendingImpulse: 1,
        rounds: 12,
        policyMode: 0,
      },
      intuitionNote:
        'A 20% proportional net tax lowers the round-to-round retention ratio from 0.90 to 0.72, compressing the full multiplier from 10.0x to 3.57x.',
    },
    {
      id: 'zero-tax-simple',
      label: 'Zero-tax simple 10.0x',
      tag: 'c=0.90 · t=0%',
      params: {
        mpc: 0.9,
        taxRate: 0.0,
        spendingImpulse: 1,
        rounds: 16,
        policyMode: 0,
      },
      intuitionNote:
        'Without income taxes acting as automatic stabilizers, only saving leaks out of each round so output expands toward 10 times the initial spending impulse.',
    },
    {
      id: 'balanced-budget-stimulus',
      label: 'Balanced-budget stimulus',
      tag: 'ΔG = ΔT = $20B',
      params: {
        mpc: 0.9,
        taxRate: 0.2,
        spendingImpulse: 20,
        rounds: 16,
        policyMode: 1,
      },
      intuitionNote:
        'Higher lump-sum taxes trim private consumption by c·ΔT upfront, leaving a smaller net initial impulse of (1−c)ΔG that still sums to exactly 1.0x ΔG.',
    },
    {
      id: 'fiscal-contraction-austerity',
      label: 'Fiscal contraction austerity',
      tag: 'ΔG = −$20B',
      params: {
        mpc: 0.85,
        taxRate: 0.25,
        spendingImpulse: -20,
        rounds: 12,
        policyMode: 0,
      },
      intuitionNote:
        'Cutting government spending triggers the exact symmetric contraction through induced consumption losses, though proportional taxes cushion the total decline.',
    },
  ],
  storySteps: [
    {
      id: 'step-rounds',
      stepIndex: 1,
      title: 'One dollar of spending ripples through geometric rounds',
      body: 'Government purchases immediately raise income by ΔG. Recipients pay net taxes and save part of the remainder, leaving a smaller fraction c(1−t) to be respent in each subsequent round.',
      params: { mpc: 0.9, taxRate: 0.2, spendingImpulse: 1, rounds: 12, policyMode: 0 },
      highlightVarKey: 'c',
    },
    {
      id: 'step-stabilizer',
      stepIndex: 2,
      title: 'Automatic stabilizer taxes flatten the expansion curve',
      body: 'Compare the solid tax-adjusted curve against the dashed no-tax benchmark. Raising t from 0% to 20% slices more than 64% off the limiting multiplier, turning 10.0x into 3.57x.',
      params: { mpc: 0.9, taxRate: 0.2, spendingImpulse: 1, rounds: 16, policyMode: 0 },
      highlightVarKey: 't',
    },
    {
      id: 'step-balanced-budget',
      stepIndex: 3,
      title: 'Tax-financed spending starts smaller and ends at 1.0x',
      body: 'Matching every dollar of new spending with a dollar of lump-sum taxes cuts household consumption immediately by c·ΔG. The surviving (1−c)ΔG impulse still compounds back to an endogenous total change of ΔG.',
      params: { mpc: 0.9, taxRate: 0.2, spendingImpulse: 20, rounds: 16, policyMode: 1 },
      highlightVarKey: 'impulse',
    },
    {
      id: 'step-austerity',
      stepIndex: 4,
      title: 'Spending cuts mirror stimulus on the downside',
      body: 'A negative ΔG works through the identical multiplier channel in reverse. Economies with higher MPC and lower tax rates experience sharper swings during both stimulus and austerity.',
      params: { mpc: 0.85, taxRate: 0.25, spendingImpulse: -20, rounds: 12, policyMode: 0 },
      highlightVarKey: 'rounds',
    },
  ],
  compute: (params) => computeFiscalMultiplier(params),
};
