import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeAssetImpairment,
  DEFAULT_ASSET_IMPAIRMENT_PARAMS,
  type AssetImpairmentOutput,
  type AssetImpairmentParams,
} from '@/math/fsa/asset-impairment-comparator';

function fmtCurrency(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(Math.round(safe)).toLocaleString('en-US')}`;
}

export const assetImpairmentComparatorDefinition: VisualizerDefinition<
  AssetImpairmentParams,
  AssetImpairmentOutput
> = {
  id: 'fsa-asset-impairment-comparator',
  slug: 'asset-impairment-comparator',
  schemaVersion: 1,
  title: 'IFRS vs. US GAAP asset impairment cliff and goodwill sensitivity',
  subtitle:
    'Compare single-step IFRS impairment against the two-step US GAAP recoverability cliff, inspect reversal ceilings, and map CGU goodwill headroom across discount and growth rates.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      {
        number: 3,
        title: 'Analyzing Balance Sheets',
      },
      {
        number: 7,
        title: 'Analysis of Long-Term Assets',
      },
      {
        number: 10,
        title: 'Financial Reporting Quality',
      },
    ],
    losKeywords: [
      'impairment loss',
      'recoverable amount',
      'value in use',
      'undiscounted future cash flows',
      'held for sale',
      'impairment reversal',
      'goodwill sensitivity',
      'cash-generating unit',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Comparison mode',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.mode,
      options: [
        { value: 0, label: 'Held-for-Use' },
        { value: 1, label: 'Held-for-Sale' },
        { value: 2, label: 'Reversal' },
        { value: 3, label: 'Goodwill CGU' },
      ],
      group: 'Regime',
    },
    {
      id: 'carryingAmount',
      label: 'Carrying amount (CA)',
      symbolLatex: '\\text{CA}',
      varKey: 'ca',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 5000,
      max: 30000,
      step: 500,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.carryingAmount,
      group: 'Asset valuation',
    },
    {
      id: 'undiscountedCf',
      label: 'Undiscounted future CFs',
      symbolLatex: '\\text{CF}_{\\text{undisc}}',
      varKey: 'cfund',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 5000,
      max: 30000,
      step: 500,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.undiscountedCf,
      group: 'Asset valuation',
    },
    {
      id: 'valueInUse',
      label: 'Value in use (PV of CFs)',
      symbolLatex: '\\text{VIU}',
      varKey: 'viu',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 2000,
      max: 25000,
      step: 500,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.valueInUse,
      dynamicBounds: (current) => ({
        max: Math.max(2000, Math.min(25000, current.undiscountedCf)),
        reason: 'Value in use cannot exceed undiscounted future cash flows.',
      }),
      group: 'Asset valuation',
    },
    {
      id: 'fairValue',
      label: 'Fair value (FV)',
      symbolLatex: '\\text{FV}',
      varKey: 'fv',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 2000,
      max: 25000,
      step: 500,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.fairValue,
      group: 'Asset valuation',
    },
    {
      id: 'costsToSell',
      label: 'Costs to sell (CTS)',
      symbolLatex: '\\text{CTS}',
      varKey: 'cts',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 5000,
      step: 250,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.costsToSell,
      dynamicBounds: (current) => ({
        max: Math.min(5000, Math.max(0, current.fairValue - 250)),
        reason: 'Costs to sell must remain below fair value.',
      }),
      group: 'Asset valuation',
    },
    {
      id: 'reversalRecoverable',
      label: 'Subsequent recoverable value',
      symbolLatex: '\\text{RA}_{t+1}',
      varKey: 'rapost',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 5000,
      max: 30000,
      step: 500,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.reversalRecoverable,
      group: 'Reversal test',
    },
    {
      id: 'cguCashFlow',
      label: 'CGU Year-1 cash flow (CF₁)',
      symbolLatex: '\\text{CF}_1',
      varKey: 'cf1',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 200,
      max: 3000,
      step: 50,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.cguCashFlow,
      group: 'Goodwill CGU sensitivity',
    },
    {
      id: 'cguDiscountRate',
      label: 'CGU discount rate (r)',
      symbolLatex: 'r',
      varKey: 'r',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.04,
      max: 0.15,
      step: 0.005,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.cguDiscountRate,
      dynamicBounds: (current) => ({
        min: Math.max(0.04, Math.round((current.cguGrowth + 0.01) * 1000) / 1000),
        reason: 'Perpetuity model requires spread r − g ≥ 1.0%.',
      }),
      group: 'Goodwill CGU sensitivity',
    },
    {
      id: 'cguGrowth',
      label: 'CGU perpetuity growth (g)',
      symbolLatex: 'g',
      varKey: 'g',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.02,
      max: 0.05,
      step: 0.005,
      defaultValue: DEFAULT_ASSET_IMPAIRMENT_PARAMS.cguGrowth,
      dynamicBounds: (current) => ({
        max: Math.min(0.05, Math.round((current.cguDiscountRate - 0.01) * 1000) / 1000),
        reason: 'Perpetuity model requires spread r − g ≥ 1.0%.',
      }),
      group: 'Goodwill CGU sensitivity',
    },
  ],
  formulas: [
    {
      id: 'ifrs-vs-us-gaap-impairment',
      title: 'IFRS single-step vs. US GAAP two-step impairment loss',
      symbolicLatex:
        '\\text{Loss}_{\\text{IFRS}} = \\max\\!\\bigl(0,\\;\\htmlData{var=ca}{\\text{CA}} - \\max(\\htmlData{var=fv}{\\text{FV}} - \\htmlData{var=cts}{\\text{CTS}},\\;\\htmlData{var=viu}{\\text{VIU}})\\bigr), \\quad \\text{Loss}_{\\text{GAAP}} = \\begin{cases} 0 & \\htmlData{var=ca}{\\text{CA}} \\le \\htmlData{var=cfund}{\\text{CF}_{\\text{undisc}}} \\\\ \\max(0,\\;\\htmlData{var=ca}{\\text{CA}} - \\htmlData{var=fv}{\\text{FV}}) & \\htmlData{var=ca}{\\text{CA}} > \\htmlData{var=cfund}{\\text{CF}_{\\text{undisc}}} \\end{cases}',
      substitutedLatex: (_p, r) => {
        if (r.mode === 1) {
          return `\\text{HFS Loss}_{\\text{IFRS}} = \\text{HFS Loss}_{\\text{GAAP}} = \\max\\!\\bigl(0,\\;${fmtCurrency(r.carryingAmount)} - (${fmtCurrency(r.fairValue)} - ${fmtCurrency(r.costsToSell)})\\bigr) = ${fmtCurrency(r.ifrsLoss)}`;
        }
        const ifrsPart = `\\text{Loss}_{\\text{IFRS}} = \\max(0,\\;${fmtCurrency(r.carryingAmount)} - ${fmtCurrency(r.ifrsRecoverableAmount)}) = ${fmtCurrency(r.ifrsLoss)}`;
        const gaapCondition = r.usGaapTriggered
          ? `${fmtCurrency(r.carryingAmount)} > ${fmtCurrency(r.undiscountedCf)}`
          : `${fmtCurrency(r.carryingAmount)} \\le ${fmtCurrency(r.undiscountedCf)}`;
        const gaapPart = `\\text{Loss}_{\\text{GAAP}} = ${fmtCurrency(r.usGaapLoss)}\\;(${gaapCondition})`;
        return `${ifrsPart}, \\qquad ${gaapPart}`;
      },
      linkedVars: [
        {
          varKey: 'ca',
          label: 'CA',
          meaning: 'Pre-test carrying amount on the balance sheet',
          colorRole: 'accent',
        },
        {
          varKey: 'cfund',
          label: 'CF_undisc',
          meaning: 'Undiscounted future cash flows (US GAAP trigger)',
          colorRole: 'series-b',
        },
        {
          varKey: 'viu',
          label: 'VIU',
          meaning: 'Value in use (discounted future cash flows)',
          colorRole: 'series-a',
        },
        {
          varKey: 'fv',
          label: 'FV',
          meaning: 'Estimated fair value of the asset',
          colorRole: 'neutral',
        },
        {
          varKey: 'cts',
          label: 'CTS',
          meaning: 'Incremental costs required to sell',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'cgu-viu-perpetuity',
      title: 'CGU goodwill Value in Use perpetuity sensitivity',
      symbolicLatex:
        '\\text{VIU}_{\\text{CGU}} = \\frac{\\htmlData{var=cf1}{\\text{CF}_1}}{\\htmlData{var=r}{r} - \\htmlData{var=g}{g}}, \\qquad \\text{Headroom} = \\text{VIU}_{\\text{CGU}} - \\htmlData{var=ca}{\\text{CA}} \\quad (r - g \\ge 1\\%)',
      substitutedLatex: (_p, r) => {
        const ratePct = (r.cguDiscountRate * 100).toFixed(1);
        const growthPct = (r.cguGrowth * 100).toFixed(1);
        return `\\text{VIU}_{\\text{CGU}} = \\frac{${fmtCurrency(r.cguCashFlow)}}{${ratePct}\\% - ${growthPct}\\%} = ${fmtCurrency(r.cguViu)}, \\qquad \\text{Headroom} = ${fmtCurrency(r.cguHeadroom)}`;
      },
      linkedVars: [
        {
          varKey: 'cf1',
          label: 'CF₁',
          meaning: 'Projected Year-1 CGU cash flow',
          colorRole: 'neutral',
        },
        {
          varKey: 'r',
          label: 'r',
          meaning: 'CGU discount rate',
          colorRole: 'series-b',
        },
        {
          varKey: 'g',
          label: 'g',
          meaning: 'Perpetuity terminal growth rate',
          colorRole: 'series-a',
        },
        {
          varKey: 'ca',
          label: 'CA',
          meaning: 'CGU carrying amount including goodwill',
          colorRole: 'accent',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'ifrs-loss',
      label: 'IFRS impairment loss',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.ifrsLoss,
      getDeltaLabel: (r) => ({
        text: `Recoverable $${Math.round(r.ifrsRecoverableAmount).toLocaleString('en-US')} · New CA $${Math.round(r.ifrsNewCarryingAmount).toLocaleString('en-US')}`,
        tone: r.ifrsLoss > 0 ? 'negative' : 'positive',
      }),
    },
    {
      id: 'us-gaap-loss',
      label: 'US GAAP impairment loss',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.usGaapLoss,
      getDeltaLabel: (r) => {
        if (r.mode === 1) {
          return {
            text: `HFS matches IFRS · New CA $${Math.round(r.usGaapNewCarryingAmount).toLocaleString('en-US')}`,
            tone: r.usGaapLoss > 0 ? 'negative' : 'positive',
          };
        }
        return {
          text: r.usGaapTriggered
            ? `Triggered (CA > CF_undisc) · New CA $${Math.round(r.usGaapNewCarryingAmount).toLocaleString('en-US')}`
            : `Passed Step 1 · CA ≤ $${Math.round(r.undiscountedCf).toLocaleString('en-US')}`,
          tone: r.usGaapLoss > 0 ? 'negative' : 'positive',
        };
      },
    },
    {
      id: 'loss-gap',
      label: 'Reporting gap (GAAP − IFRS)',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.lossGapGaapMinusIfrs,
      getDeltaLabel: (r) => {
        if (r.mode === 2) {
          return {
            text: `IFRS reversal $${Math.round(r.ifrsReversal.recognizedReversal).toLocaleString('en-US')} vs GAAP $0`,
            tone: r.ifrsReversal.recognizedReversal > 0 ? 'positive' : 'neutral',
          };
        }
        if (r.mode === 1) {
          return { text: 'No gap for held-for-sale', tone: 'neutral' };
        }
        return {
          text: `Cliff jump $${Math.round(r.cliffJumpSize).toLocaleString('en-US')} at trigger`,
          tone: r.lossGapGaapMinusIfrs > 0 ? 'negative' : r.lossGapGaapMinusIfrs < 0 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'cgu-headroom',
      label: 'CGU goodwill headroom',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.cguHeadroom,
      getDeltaLabel: (r) => ({
        text:
          r.cguHeadroom >= 0
            ? `VIU $${Math.round(r.cguViu).toLocaleString('en-US')} · Cushion`
            : `Implied loss $${Math.round(r.cguImpliedLoss).toLocaleString('en-US')}`,
        tone: r.cguHeadroom >= 0 ? 'positive' : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'ifrs-only-zone',
      label: 'IFRS only impairs',
      tag: 'IFRS $2k · GAAP $0',
      params: {
        mode: 0,
        carryingAmount: 18000,
        undiscountedCf: 19000,
        valueInUse: 16000,
        fairValue: 17000,
        costsToSell: 2000,
        reversalRecoverable: 18500,
        cguCashFlow: 1200,
        cguDiscountRate: 0.08,
        cguGrowth: 0.02,
      },
      intuitionNote:
        'Carrying amount sits between recoverable amount and undiscounted cash flows, so IFRS records an immediate write-down while US GAAP passes Step 1 with zero loss.',
    },
    {
      id: 'both-impair-cliff',
      label: 'Past the US GAAP cliff',
      tag: 'IFRS $4k · GAAP $8k',
      params: {
        mode: 0,
        carryingAmount: 18000,
        undiscountedCf: 16000,
        valueInUse: 14000,
        fairValue: 10000,
        costsToSell: 2000,
        reversalRecoverable: 20000,
        cguCashFlow: 1200,
        cguDiscountRate: 0.08,
        cguGrowth: 0.02,
      },
      intuitionNote:
        'Once carrying amount exceeds undiscounted cash flows, US GAAP jumps directly down to fair value, recognizing twice the write-down of IFRS.',
    },
    {
      id: 'reversal-cap-test',
      label: 'Post-impairment reversal cap',
      tag: 'IFRS +$4k · GAAP $0',
      params: {
        mode: 2,
        carryingAmount: 18000,
        undiscountedCf: 16000,
        valueInUse: 14000,
        fairValue: 10000,
        costsToSell: 2000,
        reversalRecoverable: 20000,
        cguCashFlow: 1200,
        cguDiscountRate: 0.08,
        cguGrowth: 0.02,
      },
      intuitionNote:
        'When recoverable value rebounds to $20,000, IFRS caps the reversal at the $18,000 pre-impairment cost ceiling while US GAAP prohibits held-for-use reversals entirely.',
    },
    {
      id: 'cgu-rate-shock',
      label: 'Goodwill CGU rate shock',
      tag: 'r 9.5% · Loss $3k',
      params: {
        mode: 3,
        carryingAmount: 18000,
        undiscountedCf: 19000,
        valueInUse: 16000,
        fairValue: 17000,
        costsToSell: 2000,
        reversalRecoverable: 20000,
        cguCashFlow: 1200,
        cguDiscountRate: 0.095,
        cguGrowth: 0.015,
      },
      intuitionNote:
        'Because terminal value scales inversely with r − g, modest upward shifts in the discount rate compress CGU Value in Use nonlinearly and erode goodwill headroom.',
    },
  ],
  storySteps: [
    {
      id: 'step-ifrs-only-window',
      stepIndex: 1,
      title: 'Spot the window where only IFRS impairs',
      body: 'Because IFRS discounts future cash flows before testing recoverability, it begins recognizing a loss as soon as carrying amount exceeds the higher of Value in Use or fair value less costs to sell. US GAAP stays flat at zero until carrying amount clears undiscounted cash flows.',
      params: {
        mode: 0,
        carryingAmount: 18000,
        undiscountedCf: 19000,
        valueInUse: 16000,
        fairValue: 17000,
        costsToSell: 2000,
      },
      highlightVarKey: 'cfund',
    },
    {
      id: 'step-us-gaap-cliff',
      stepIndex: 2,
      title: 'Watch the vertical discontinuity past the trigger',
      body: 'The moment carrying amount crosses undiscounted cash flows, US GAAP abandons the undiscounted buffer and writes the asset straight down to fair value. That creates an abrupt vertical jump equal to undiscounted cash flows minus fair value.',
      params: {
        mode: 0,
        carryingAmount: 18000,
        undiscountedCf: 16000,
        valueInUse: 14000,
        fairValue: 10000,
        costsToSell: 2000,
      },
      highlightVarKey: 'fv',
    },
    {
      id: 'step-reversal-asymmetry',
      stepIndex: 3,
      title: 'Reversal ceilings widen cross-standard divergence',
      body: 'If operating prospects recover after a write-down, IFRS permits reversing impairment losses up to the asset carrying amount that would have existed without impairment. US GAAP prohibits reversing impairment losses on held-for-use assets, leaving the lower book value permanent.',
      params: {
        mode: 2,
        carryingAmount: 18000,
        undiscountedCf: 16000,
        valueInUse: 14000,
        fairValue: 10000,
        costsToSell: 2000,
        reversalRecoverable: 20000,
      },
      highlightVarKey: 'rapost',
    },
    {
      id: 'step-goodwill-convexity',
      stepIndex: 4,
      title: 'Map nonlinear goodwill headroom across r and g',
      body: 'Switch to Goodwill CGU mode or the 2D Heatmap view to explore perpetuity sensitivity. Headroom expands rapidly as r approaches g and drops sharply when higher discount rates compress terminal Value in Use below the CGU carrying amount.',
      params: {
        mode: 3,
        carryingAmount: 18000,
        cguCashFlow: 1200,
        cguDiscountRate: 0.095,
        cguGrowth: 0.015,
      },
      highlightVarKey: 'r',
    },
  ],
  compute: (params) => computeAssetImpairment(params),
};
