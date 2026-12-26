import type { VisualizerDefinition } from '@/engine/schema';
import {
  AHBALING,
  CFP_CC,
  CLT,
  computeAbsWaterfall,
  DEFAULT_ABS_WATERFALL_PARAMS,
  type AbsWaterfallAnalytics,
  type AbsWaterfallParams,
} from '@/math/fixed-income/abs-waterfall';

export const absWaterfallDefinition: VisualizerDefinition<
  AbsWaterfallParams,
  AbsWaterfallAnalytics
> = {
  id: 'fi-abs-waterfall-credit-tranching',
  slug: 'abs-waterfall-credit-tranching',
  schemaVersion: 1,
  title: 'ABS credit enhancement and subordination waterfall',
  subtitle:
    'Trace bottom-up default loss absorption from overcollateralization through equity, junior, mezzanine, and senior tranches to see how credit enhancement protects recovery and coupon income.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 6,
    topicSlug: 'fixed-income',
    topicTitle: 'Fixed Income',
    learningModules: [
      {
        number: 18,
        title: 'Asset-Backed Security (ABS) Instrument and Market Features',
      },
    ],
    losKeywords: [
      'credit enhancement',
      'overcollateralization',
      'senior subordinated tranching',
      'loss absorption waterfall',
      'attachment and detachment points',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'dealPreset',
      label: 'Currency and template label',
      symbolLatex: '\\text{Deal}',
      varKey: 'deal',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.dealPreset,
      options: [
        { value: 0, label: 'CLT' },
        { value: 1, label: 'Ahbaling' },
        { value: 2, label: 'CFP Card' },
        { value: 3, label: 'Custom' },
      ],
      group: 'Collateral pool',
    },
    {
      id: 'collateralLoss',
      label: 'Collateral default loss',
      symbolLatex: 'L',
      varKey: 'loss',
      colorRole: 'series-b',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1200,
      step: 5,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.collateralLoss,
      dynamicBounds: (current) => {
        const oc = Number.isFinite(current.overcollateralization)
          ? Math.max(0, current.overcollateralization)
          : 0;
        const notes =
          (Number.isFinite(current.trancheA) ? Math.max(0, current.trancheA) : 0) +
          (Number.isFinite(current.trancheB) ? Math.max(0, current.trancheB) : 0) +
          (Number.isFinite(current.trancheC) ? Math.max(0, current.trancheC) : 0) +
          (Number.isFinite(current.trancheD) ? Math.max(0, current.trancheD) : 0);
        return {
          min: 0,
          max: Math.max(0, oc + notes),
          reason: 'Pool losses cannot exceed total collateral value (OC plus all notes).',
        };
      },
      group: 'Loss scenario',
    },
    {
      id: 'mrr',
      label: 'Market reference rate (MRR)',
      symbolLatex: '\\text{MRR}',
      varKey: 'mrr',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.1,
      step: 0.0025,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.mrr,
      group: 'Loss scenario',
    },
    {
      id: 'overcollateralization',
      label: 'Overcollateralization cushion',
      symbolLatex: '\\text{OC}',
      varKey: 'oc',
      colorRole: 'series-a',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 300,
      step: 5,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.overcollateralization,
      group: 'Capital structure',
    },
    {
      id: 'trancheA',
      label: 'Tranche A (senior) face value',
      symbolLatex: 'F_A',
      varKey: 'fa',
      colorRole: 'accent',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 100,
      max: 900,
      step: 25,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.trancheA,
      group: 'Capital structure',
    },
    {
      id: 'trancheB',
      label: 'Tranche B (mezzanine) face value',
      symbolLatex: 'F_B',
      varKey: 'fb',
      colorRole: 'series-a',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 400,
      step: 10,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.trancheB,
      group: 'Capital structure',
    },
    {
      id: 'trancheC',
      label: 'Tranche C (junior) face value',
      symbolLatex: 'F_C',
      varKey: 'fc',
      colorRole: 'series-b',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 300,
      step: 10,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.trancheC,
      group: 'Capital structure',
    },
    {
      id: 'trancheD',
      label: 'Tranche D (equity) face value',
      symbolLatex: 'F_D',
      varKey: 'fd',
      colorRole: 'neutral',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 200,
      step: 5,
      defaultValue: DEFAULT_ABS_WATERFALL_PARAMS.trancheD,
      group: 'Capital structure',
    },
  ],
  formulas: [
    {
      id: 'waterfall-loss-allocation',
      title: 'Sequential bottom-up loss absorption and recovery',
      symbolicLatex:
        '\\text{Loss}_k(\\htmlData{var=loss}{L}) = \\min\\!\\Big(\\htmlData{var=fa}{F_k},\\ \\max\\big(\\htmlData{var=loss}{L} - A_k,\\, 0\\big)\\Big), \\quad A_k = \\htmlData{var=oc}{\\text{OC}} + \\sum_{j \\prec k} F_j',
      substitutedLatex: (_params, c) =>
        `\\text{OC}_{\\text{used}} = ${c.ocUsed.toFixed(0)}\\text{M},\\quad \\text{Loss}_D = ${c.tranchesByKey.D.loss.toFixed(0)},\\quad \\text{Loss}_C = ${c.tranchesByKey.C.loss.toFixed(0)},\\quad \\text{Loss}_B = ${c.tranchesByKey.B.loss.toFixed(0)},\\quad \\text{Loss}_A = ${c.tranchesByKey.A.loss.toFixed(0)}\\text{ (${c.currency})}`,
      linkedVars: [
        {
          varKey: 'loss',
          label: 'L',
          meaning: 'Pool default loss',
          colorRole: 'series-b',
        },
        {
          varKey: 'oc',
          label: 'OC',
          meaning: 'First-loss cushion',
          colorRole: 'series-a',
        },
        {
          varKey: 'fa',
          label: 'F_k',
          meaning: 'Tranche face value',
          colorRole: 'accent',
        },
      ],
    },
    {
      id: 'investor-interest-paid',
      title: 'Periodic tranche interest after principal impairment (3M B, 2M C)',
      symbolicLatex:
        '\\text{Interest}_k = \\text{Holding}_k \\times \\frac{\\text{Surviving}_k}{F_k} \\times \\big(\\htmlData{var=mrr}{\\text{MRR}} + \\text{Spread}_k\\big)',
      substitutedLatex: (_params, c) => {
        const b = c.example3Investor;
        const bPct = (c.tranchesByKey.B.recoveryPct * 100).toFixed(1);
        const cPct = (c.tranchesByKey.C.recoveryPct * 100).toFixed(1);
        return `B: 3\\text{M} \\times ${bPct}\\% \\times ${(b.bCouponRate * 100).toFixed(2)}\\% = ${Math.round(b.bInterestPaid).toLocaleString('en-US')},\\quad C: 2\\text{M} \\times ${cPct}\\% \\times ${(b.cCouponRate * 100).toFixed(2)}\\% = ${Math.round(b.cInterestPaid).toLocaleString('en-US')}`;
      },
      linkedVars: [
        {
          varKey: 'mrr',
          label: 'MRR',
          meaning: 'Floating reference rate',
          colorRole: 'neutral',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'collateralization-ratio',
      label: 'Collateralization ratio',
      format: 'ratio',
      precision: 3,
      getValue: (c) => c.collateralizationRatio,
      getDeltaLabel: (c) => ({
        text: `OC cushion: ${c.overcollateralization.toFixed(0)}M ${c.currency}`,
        tone: c.overcollateralization > 0 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'senior-subordination',
      label: 'Senior A subordination',
      format: 'percent',
      precision: 1,
      getValue: (c) => c.tranchesByKey.A.subordinationPctOfNotes,
      getDeltaLabel: (c) => ({
        text: `Attaches at ${c.tranchesByKey.A.attachment.toFixed(0)}M`,
        tone: 'neutral',
      }),
    },
    {
      id: 'senior-recovery',
      label: 'Senior A recovery',
      format: 'percent',
      precision: 1,
      getValue: (c) => c.tranchesByKey.A.recoveryPct,
      getDeltaLabel: (c) => ({
        text: `${c.tranchesByKey.A.survivingPrincipal.toFixed(0)}M / ${c.tranchesByKey.A.faceValue.toFixed(0)}M`,
        tone: c.tranchesByKey.A.loss > 0 ? 'negative' : 'positive',
      }),
    },
    {
      id: 'net-loss-after-oc',
      label: 'Loss reaching notes',
      format: 'decimal',
      precision: 0,
      getValue: (c) => c.netLossAfterOc,
      getDeltaLabel: (c) => ({
        text:
          c.wipedCount > 0
            ? `${c.wipedCount} tranche${c.wipedCount === 1 ? '' : 's'} wiped out`
            : c.impairedCount > 0
              ? `${c.impairedCount} tranche impaired`
              : `OC absorbed ${c.ocUsed.toFixed(0)}M`,
        tone: c.wipedCount > 0 || c.impairedCount > 0 ? 'negative' : 'positive',
      }),
    },
  ],
  presets: [
    {
      id: 'clt-70m',
      label: 'CLT EUR 70M loss',
      tag: 'EUR 1,000M',
      params: { ...CLT, collateralLoss: 70 },
      intuitionNote:
        'At EUR 70M in defaults, Tranche D is eliminated and Tranche C keeps only EUR 5M, leaving B and A completely unimpaired.',
    },
    {
      id: 'clt-90m-ex3',
      label: 'CLT EUR 90M interest hit',
      tag: 'Example 3',
      params: { ...CLT, collateralLoss: 90, mrr: 0.04 },
      intuitionNote:
        'Once defaults pass EUR 75M, Tranche B loses EUR 15M of principal and a EUR 3M B / EUR 2M C holder sees annual interest fall from EUR 295,000 to EUR 140,250.',
    },
    {
      id: 'ahbaling-140m',
      label: 'Ahbaling SGD 140M loss',
      tag: 'SGD 400M',
      params: { ...AHBALING, collateralLoss: 140 },
      intuitionNote:
        'With only three tranches totaling SGD 400M, a SGD 140M loss erases C and B entirely and cuts senior Tranche A down to SGD 260M.',
    },
    {
      id: 'cfp-card-oc',
      label: 'CFP Card with OC buffer',
      tag: 'CHF 925M',
      params: { ...CFP_CC, collateralLoss: 75 },
      intuitionNote:
        'A CHF 25M overcollateralization buffer sits beneath the CHF 50M equity tranche, lifting Tranche C attachment to CHF 75M (8.3% of notes).',
    },
  ],
  storySteps: [
    {
      id: 'step-first-loss',
      stepIndex: 1,
      title: 'Junior equity shields every note above it',
      body: 'In the CLT pool with EUR 20M of defaults, Tranche D absorbs the entire write-down. Mezzanine and senior investors still receive 100% of their contractual principal and coupon interest.',
      params: { ...CLT, collateralLoss: 20, mrr: 0.04 },
      highlightVarKey: 'loss',
    },
    {
      id: 'step-junior-impaired',
      stepIndex: 2,
      title: 'Losses climb sequentially after equity runs dry',
      body: 'At EUR 70M of pool defaults, Tranche D reaches zero and Tranche C takes the remaining EUR 45M hit. Only EUR 5M of junior principal remains between further defaults and mezzanine Tranche B.',
      params: { ...CLT, collateralLoss: 70, mrr: 0.04 },
      highlightVarKey: 'fc',
    },
    {
      id: 'step-interest-drop',
      stepIndex: 3,
      title: 'Principal write-downs directly reduce coupon cash flow',
      body: 'Crossing EUR 75M wipes out Tranche C and cuts Tranche B by EUR 15M to 85% recovery. An investor holding EUR 3M of B and EUR 2M of C loses more than half of annual coupon income immediately.',
      params: { ...CLT, collateralLoss: 90, mrr: 0.04 },
      highlightVarKey: 'mrr',
    },
    {
      id: 'step-senior-breach',
      stepIndex: 4,
      title: 'Severe pool stress eventually breaches senior notes',
      body: 'In the three-tranche Ahbaling deal, total subordination beneath Tranche A is SGD 120M. When defaults reach SGD 140M, C and B vanish and senior holders absorb the remaining SGD 20M shortfall.',
      params: { ...AHBALING, collateralLoss: 140 },
      highlightVarKey: 'fa',
    },
    {
      id: 'step-oc-buffer',
      stepIndex: 5,
      title: 'Overcollateralization pushes every attachment point higher',
      body: 'Adding CHF 25M of extra receivables above CHF 900M of notes creates a first-loss cushion before Tranche D even takes a hit, shifting Tranche C attachment up to CHF 75M.',
      params: { ...CFP_CC, collateralLoss: 75 },
      highlightVarKey: 'oc',
    },
  ],
  compute: (params) => computeAbsWaterfall(params),
};
