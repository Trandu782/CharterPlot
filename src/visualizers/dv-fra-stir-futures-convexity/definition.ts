import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeFraStirConvexity,
  DEFAULT_FRA_STIR_CONVEXITY_PARAMS,
  type FraStirConvexityOutput,
  type FraStirConvexityParams,
} from '@/math/derivatives/fra-stir-convexity';

function formatCurrencyLatex(val: number): string {
  if (!Number.isFinite(val)) return '\\$0.00';
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  const formatted =
    abs >= 1_000_000
      ? `${(abs / 1_000_000).toFixed(2)}\\text{M}`
      : abs.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  return `${sign}\\$${formatted}`;
}

function formatPctLatex(val: number, decimals = 3): string {
  if (!Number.isFinite(val)) return '0.00\\%';
  return `${(val * 100).toFixed(decimals)}\\%`;
}

export const fraStirConvexityDefinition: VisualizerDefinition<
  FraStirConvexityParams,
  FraStirConvexityOutput
> = {
  id: 'dv-fra-stir-futures-convexity',
  slug: 'fra-stir-futures-convexity',
  schemaVersion: 1,
  title: 'FRA PV settlement and STIR futures convexity bias',
  subtitle:
    'Compare curved present-value FRA cash settlements against linear STIR futures BPV payoffs, bootstrap implied forward rates via periodicity conversion, and map convexity bias across rate shocks and tenors.',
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
      {
        number: 6,
        title: 'Pricing and Valuation of Futures Contracts',
      },
    ],
    losKeywords: [
      'forward rate agreement',
      'implied forward rate',
      'periodicity conversion',
      'STIR futures',
      'basis point value',
      'convexity bias',
      'negative interest rates',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Analysis mode',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.mode,
      options: [
        { value: 0, label: 'FRA vs. Futures' },
        { value: 1, label: 'IFR Bootstrap' },
      ],
      group: 'Setup',
    },
    {
      id: 'position',
      label: 'Position direction',
      symbolLatex: '\\text{Side}',
      varKey: 'position',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.position,
      options: [
        { value: 0, label: 'Short FRA / Long Fut' },
        { value: 1, label: 'Long FRA / Short Fut' },
      ],
      group: 'Setup',
    },
    {
      id: 'notional',
      label: 'Notional principal (N)',
      symbolLatex: 'N',
      varKey: 'notional',
      colorRole: 'neutral',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 1_000_000,
      max: 200_000_000,
      step: 1_000_000,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.notional,
      group: 'Contract terms',
    },
    {
      id: 'contractRate',
      label: 'Contract rate (IFR)',
      symbolLatex: '\\text{IFR}_{A,B-A}',
      varKey: 'ifr',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.01,
      max: 0.12,
      step: 0.0005,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.contractRate,
      group: 'Contract terms',
    },
    {
      id: 'realizedMrr',
      label: 'Realized settlement rate (MRR)',
      symbolLatex: '\\text{MRR}_{B-A}',
      varKey: 'mrr',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.01,
      max: 0.15,
      step: 0.0005,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.realizedMrr,
      group: 'Contract terms',
    },
    {
      id: 'period',
      label: 'Underlying tenor (B − A)',
      symbolLatex: 'P',
      varKey: 'period',
      colorRole: 'series-a',
      unit: 'yrs',
      format: 'years',
      precision: 2,
      min: 1 / 12,
      max: 2.0,
      step: 1 / 12,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.period,
      group: 'Contract terms',
    },
    {
      id: 'spotShort',
      label: 'Short spot rate (z_A)',
      symbolLatex: 'z_A',
      varKey: 'zA',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.01,
      max: 0.12,
      step: 0.0005,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotShort,
      group: 'IFR bootstrap',
    },
    {
      id: 'spotLong',
      label: 'Long spot rate (z_B)',
      symbolLatex: 'z_B',
      varKey: 'zB',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.01,
      max: 0.12,
      step: 0.0005,
      defaultValue: DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotLong,
      group: 'IFR bootstrap',
    },
  ],
  formulas: [
    {
      id: 'fra-pv-vs-stir-futures',
      title: 'FRA PV cash settlement vs. linear STIR futures settlement',
      symbolicLatex:
        '\\text{FRA PV} = \\frac{(\\htmlData{var=ifr}{\\text{IFR}} - \\htmlData{var=mrr}{\\text{MRR}}) \\cdot \\htmlData{var=notional}{N} \\cdot \\htmlData{var=period}{P}}{1 + \\htmlData{var=mrr}{\\text{MRR}} \\cdot \\htmlData{var=period}{P}}, \\qquad \\text{Futures P\\&L} = (\\htmlData{var=ifr}{\\text{IFR}} - \\htmlData{var=mrr}{\\text{MRR}}) \\cdot 10{,}000 \\cdot \\text{BPV}',
      substitutedLatex: (_p, r) => {
        const signOrder =
          r.position === 'short-fra-long-fut'
            ? `(${formatPctLatex(r.effectiveContractRate, 2)} - ${formatPctLatex(r.realizedMrr, 2)})`
            : `(${formatPctLatex(r.realizedMrr, 2)} - ${formatPctLatex(r.effectiveContractRate, 2)})`;
        return `\\text{FRA PV} = \\frac{${signOrder} \\cdot ${formatCurrencyLatex(r.notional)} \\cdot ${r.period.toFixed(2)}}{${r.discountDenominator.toFixed(5)}} = ${formatCurrencyLatex(r.fraPvSettlement)}, \\quad \\text{Fut} = ${formatCurrencyLatex(r.futuresPnl)}`;
      },
      linkedVars: [
        {
          varKey: 'ifr',
          label: 'IFR',
          meaning: 'Contract implied forward rate',
          colorRole: 'accent',
        },
        {
          varKey: 'mrr',
          label: 'MRR',
          meaning: 'Realized market reference rate',
          colorRole: 'series-b',
        },
        {
          varKey: 'period',
          label: 'P',
          meaning: 'Underlying accrual period (B − A)',
          colorRole: 'series-a',
        },
        {
          varKey: 'notional',
          label: 'N',
          meaning: 'Contract notional principal',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'ifr-bootstrap-and-stir-quote',
      title: 'Implied forward rate bootstrap and STIR futures price quote',
      symbolicLatex:
        '\\left(1 + \\htmlData{var=zA}{z_A} \\cdot \\htmlData{var=period}{P}\\right)\\left(1 + \\text{IFR}_{A,B-A} \\cdot \\htmlData{var=period}{P}\\right) = 1 + \\htmlData{var=zB}{z_B} \\cdot 2\\htmlData{var=period}{P}, \\qquad f_{A,B-A} = 100 - 100 \\cdot \\htmlData{var=mrr}{\\text{MRR}}',
      substitutedLatex: (_p, r) =>
        `\\text{APR}_{${r.bootstrap.periodicityA.toFixed(0)}} = ${formatPctLatex(r.bootstrap.aprConverted, 4)}, \\quad \\text{IFR} = ${formatPctLatex(r.bootstrap.bootstrappedIfr, 4)}, \\quad f_T = ${r.settlementFuturesPrice.toFixed(2)}`,
      linkedVars: [
        {
          varKey: 'zA',
          label: 'z_A',
          meaning: 'Short-horizon spot rate',
          colorRole: 'accent',
        },
        {
          varKey: 'zB',
          label: 'z_B',
          meaning: 'Long-horizon spot rate',
          colorRole: 'series-a',
        },
        {
          varKey: 'mrr',
          label: 'MRR',
          meaning: 'Settlement reference rate',
          colorRole: 'series-b',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'fra-pv-settlement',
      label: 'FRA PV cash settlement',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.fraPvSettlement,
      getDeltaLabel: (r) => ({
        text: `End net ${r.fraEndNetPayment < 0 ? '-' : ''}$${Math.abs(r.fraEndNetPayment).toLocaleString('en-US', { maximumFractionDigits: 2 })} ÷ ${r.discountDenominator.toFixed(4)}`,
        tone:
          r.fraPvSettlement > 0.01
            ? 'positive'
            : r.fraPvSettlement < -0.01
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'stir-futures-pnl',
      label: 'STIR futures P&L',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.futuresPnl,
      getDeltaLabel: (r) => ({
        text: `BPV $${r.bpv.toFixed(2)} · f ${r.initialFuturesPrice.toFixed(2)} → ${r.settlementFuturesPrice.toFixed(2)}`,
        tone:
          r.futuresPnl > 0.01
            ? 'positive'
            : r.futuresPnl < -0.01
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'convexity-bias',
      label: 'Convexity bias |Fut − FRA|',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.absConvexityBias,
      getDeltaLabel: (r) => {
        const sign = r.convexityGap > 0 ? '+' : r.convexityGap < 0 ? '-' : '';
        return {
          text: `Gap ${sign}$${Math.abs(r.convexityGap).toFixed(2)} · ΔMRR ${r.deltaMrrBps >= 0 ? '+' : ''}${r.deltaMrrBps.toFixed(0)} bps`,
          tone: r.absConvexityBias > 1 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'effective-ifr',
      label: 'Effective contract IFR',
      format: 'percent',
      precision: 3,
      getValue: (r) => r.effectiveContractRate,
      getDeltaLabel: (r) => ({
        text: r.isNegativeRateRegime
          ? `Negative rate · f₀ = ${r.initialFuturesPrice.toFixed(2)} (> 100)`
          : `f₀ = ${r.initialFuturesPrice.toFixed(2)} · ${r.mode === 'ifr-bootstrap' ? 'Bootstrapped' : 'Direct IFR'}`,
        tone: r.isNegativeRateRegime ? 'positive' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'lm6-convexity-base',
      label: '3M convexity base case',
      tag: 'LM 6 Ex. 5 · BPV $25',
      params: {
        mode: 0,
        position: 0,
        notional: 1_000_000,
        contractRate: 0.0221,
        realizedMrr: 0.0201,
        period: 0.25,
      },
      intuitionNote:
        'A 20 bps drop on a $1M 3-month contract pays $500.00 on long STIR futures versus $497.50 on a short receive-fixed FRA because FRA cash settlement is discounted at realized MRR.',
    },
    {
      id: 'long-tenor-convexity',
      label: 'Long-tenor exaggerated convexity',
      tag: '2Y tenor · Wide gap',
      params: {
        mode: 0,
        position: 0,
        notional: 10_000_000,
        contractRate: 0.045,
        realizedMrr: 0.025,
        period: 2.0,
      },
      intuitionNote:
        'Extending the accrual period to 2 years amplifies the (1 + MRR × P) discounting curvature, creating a large separation between linear futures P&L and convex FRA PV.',
    },
    {
      id: 'negative-rate-sonia',
      label: 'Negative-rate SONIA regime',
      tag: 'f > 100 · MRR < 0',
      params: {
        mode: 0,
        position: 0,
        notional: 25_000_000,
        contractRate: -0.001,
        realizedMrr: -0.0035,
        period: 0.25,
      },
      intuitionNote:
        'When reference rates fall below zero, STIR futures quotes rise above 100 (100.10 to 100.35) and discounting by a denominator below 1.0 makes FRA PV slightly larger in magnitude than futures P&L.',
    },
    {
      id: 'yangzi-3x6-fra',
      label: '3×6 FRA IFR bootstrap',
      tag: 'LM 5 Ex. 8 · Pay-Fixed',
      params: {
        mode: 1,
        position: 1,
        notional: 100_000_000,
        spotShort: 0.0125,
        spotLong: 0.0175,
        realizedMrr: 0.0215,
        period: 0.25,
      },
      intuitionNote:
        'Converting the 6-month 1.75% rate to quarterly periodicity (1.7462%) implies a 3×6 forward rate of 2.2430%; settling at 2.15% produces a discounted cash outflow for the pay-fixed buyer.',
    },
  ],
  storySteps: [
    {
      id: 'step-linear-vs-convex',
      stepIndex: 1,
      title: 'STIR futures settle linearly while FRA cash settlements bend',
      body: 'A STIR futures contract fixes its Basis Point Value at inception, so every 1 bp move in realized MRR generates the exact same dollar gain or loss. By contrast, a Forward Rate Agreement settles at the start of the accrual period by discounting the end-of-period payment at (1 + MRR × P), introducing curvature.',
      params: {
        mode: 0,
        position: 0,
        notional: 1_000_000,
        contractRate: 0.0221,
        realizedMrr: 0.0201,
        period: 0.25,
      },
      highlightVarKey: 'mrr',
    },
    {
      id: 'step-convexity-asymmetry',
      stepIndex: 2,
      title: 'Discounting creates positive convexity on a short receive-fixed FRA',
      body: 'Compare a 20 bps rate drop (2.01%) against a 20 bps rise (2.41%) on the short receive-fixed FRA: the gain (+$497.50) exceeds the loss magnitude (-$497.01) because lower rates mean a smaller discount factor when you win and higher rates shrink the present value of your loss.',
      params: {
        mode: 0,
        position: 0,
        notional: 1_000_000,
        contractRate: 0.0221,
        realizedMrr: 0.0241,
        period: 0.25,
      },
      highlightVarKey: 'ifr',
    },
    {
      id: 'step-tenor-amplification',
      stepIndex: 3,
      title: 'Longer accrual periods magnify convexity bias nonlinearly',
      body: 'Over a 3-month money market horizon the convexity gap is only a few dollars per million, which is why short-dated futures and FRAs trade almost interchangeably. Stretch the underlying tenor toward 1–2 years and switch to the 2D Heatmap tab to see convexity bias widen rapidly with both shock size and tenor.',
      params: {
        mode: 0,
        position: 0,
        notional: 10_000_000,
        contractRate: 0.045,
        realizedMrr: 0.025,
        period: 2.0,
      },
      highlightVarKey: 'period',
    },
    {
      id: 'step-negative-and-bootstrap',
      stepIndex: 4,
      title: 'Bootstrap the 3×6 IFR from spot rates or explore negative MRR quotes',
      body: 'In IFR Bootstrap mode, the 6-month spot rate is converted to quarterly periodicity to extract the no-arbitrage 3×6 implied forward rate before computing the pay-fixed PV cash settlement. Try the Negative-rate SONIA preset to verify how STIR futures prices climb above 100 when MRR turns negative.',
      params: {
        mode: 1,
        position: 1,
        notional: 100_000_000,
        spotShort: 0.0125,
        spotLong: 0.0175,
        realizedMrr: 0.0215,
        period: 0.25,
      },
      highlightVarKey: 'zB',
    },
  ],
  compute: (params) => computeFraStirConvexity(params),
};
