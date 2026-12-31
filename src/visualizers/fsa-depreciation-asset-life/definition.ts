import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeDepreciationAssetLife,
  DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS,
  type DepreciationAssetLifeParams,
  type DepreciationAssetLifeResult,
} from '@/math/fsa/depreciation-asset-life';

export const depreciationAssetLifeDefinition: VisualizerDefinition<
  DepreciationAssetLifeParams,
  DepreciationAssetLifeResult
> = {
  id: 'fsa-depreciation-asset-life',
  slug: 'depreciation-asset-life',
  schemaVersion: 1,
  title: 'Depreciation methods, asset age, and derecognition',
  subtitle:
    'Compare straight-line, double-declining balance, and units-of-production expense schedules alongside margin crossovers, disposal gains or losses, and peer asset-age ratios.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      { number: 2, title: 'Analyzing Income Statements' },
      { number: 7, title: 'Analysis of Long-Term Assets' },
      { number: 10, title: 'Financial Reporting Quality' },
    ],
    losKeywords: [
      'straight-line depreciation',
      'double-declining balance salvage floor',
      'units-of-production method',
      'estimated useful life and remaining life',
      'derecognition gain or loss',
      'fixed asset turnover and reinvestment',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'viewMode',
      label: 'Analysis view',
      symbolLatex: '\\text{View}',
      varKey: 'viewMode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.viewMode,
      options: [
        { value: 0, label: 'Depr & OPM' },
        { value: 1, label: 'NBV & Sale' },
        { value: 2, label: 'Peer Age' },
      ],
      group: 'View & asset terms',
    },
    {
      id: 'historicalCost',
      label: 'Historical cost ($k)',
      symbolLatex: 'C',
      varKey: 'cost',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 5000,
      step: 50,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.historicalCost,
      group: 'View & asset terms',
    },
    {
      id: 'salvagePct',
      label: 'Salvage value (% of cost)',
      symbolLatex: 's',
      varKey: 'salvage',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.3,
      step: 0.05,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.salvagePct,
      group: 'View & asset terms',
    },
    {
      id: 'usefulLife',
      label: 'Estimated useful life',
      symbolLatex: 'L',
      varKey: 'life',
      colorRole: 'series-b',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 3,
      max: 15,
      step: 1,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.usefulLife,
      group: 'View & asset terms',
    },
    {
      id: 'annualRevenue',
      label: 'Annual revenue ($k)',
      symbolLatex: '\\text{Rev}',
      varKey: 'revenue',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 2000,
      step: 50,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.annualRevenue,
      group: 'Earnings & disposal',
    },
    {
      id: 'annualCashOpex',
      label: 'Cash operating costs ($k)',
      symbolLatex: '\\text{OpEx}',
      varKey: 'opex',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 1500,
      step: 50,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.annualCashOpex,
      group: 'Earnings & disposal',
    },
    {
      id: 'saleYear',
      label: 'Disposal year',
      symbolLatex: 't_{\\text{sale}}',
      varKey: 'saleYear',
      colorRole: 'series-a',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 1,
      max: 15,
      step: 1,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.saleYear,
      dynamicBounds: (current) => ({
        max: Math.max(1, Math.round(current.usefulLife)),
        reason: 'Disposal year cannot exceed estimated useful life',
      }),
      group: 'Earnings & disposal',
    },
    {
      id: 'saleProceeds',
      label: 'Sale proceeds ($k)',
      symbolLatex: 'P_{\\text{sale}}',
      varKey: 'proceeds',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 5000,
      step: 25,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.saleProceeds,
      group: 'Earnings & disposal',
    },
    {
      id: 'altUsefulLife',
      label: 'Alternative life estimate',
      symbolLatex: 'L_{\\text{alt}}',
      varKey: 'altLife',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 3,
      max: 20,
      step: 1,
      defaultValue: DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS.altUsefulLife,
      group: 'Reporting quality',
    },
  ],
  formulas: [
    {
      id: 'depreciation-schedules',
      title: 'Straight-line and salvage-clamped double-declining balance',
      symbolicLatex:
        'D_t^{\\text{SL}} = \\frac{\\htmlData{var=cost}{C} - \\htmlData{var=salvage}{S}}{\\htmlData{var=life}{L}}, \\qquad D_t^{\\text{DDB}} = \\min\\!\\left(\\text{BV}_{t-1}\\cdot\\frac{2}{\\htmlData{var=life}{L}},\\;\\max(0,\\;\\text{BV}_{t-1} - \\htmlData{var=salvage}{S})\\right)',
      substitutedLatex: (_params, c) => {
        const y1Ddb = c.schedule.years[0]?.ddbDepreciation ?? 0;
        const ratePct = (c.schedule.ddbRate * 100).toFixed(0);
        return `D_t^{\\text{SL}} = \\frac{\\$${c.historicalCost.toFixed(0)}\\text{k} - \\$${c.salvageValue.toFixed(0)}\\text{k}}{${c.usefulLife}} = \\$${c.schedule.slAnnual.toFixed(1)}\\text{k}, \\qquad D_1^{\\text{DDB}} = \\min\\!\\left(\\$${c.historicalCost.toFixed(0)}\\text{k}\\cdot${ratePct}\\%,\\;\\$${c.depreciableBase.toFixed(0)}\\text{k}\\right) = \\$${y1Ddb.toFixed(1)}\\text{k}`;
      },
      linkedVars: [
        { varKey: 'cost', label: 'C', meaning: 'Historical cost ($k)', colorRole: 'accent' },
        { varKey: 'salvage', label: 'S', meaning: 'Estimated salvage value ($k)', colorRole: 'neutral' },
        { varKey: 'life', label: 'L', meaning: 'Estimated useful life (yrs)', colorRole: 'series-b' },
      ],
    },
    {
      id: 'derecognition-and-asset-age',
      title: 'Asset derecognition gain/loss and age decomposition',
      symbolicLatex:
        '\\text{Gain (Loss)} = \\htmlData{var=proceeds}{P_{\\text{sale}}} - (\\htmlData{var=cost}{C} - \\text{AD}), \\qquad \\text{Life} = \\frac{\\text{AD}}{D_{\\text{ann}}} + \\frac{\\text{Net PP\\&E}}{D_{\\text{ann}}}',
      substitutedLatex: (_params, c) => {
        const sl = c.derecognition.sl;
        const sign = sl.gainOrLoss >= 0 ? '+' : '-';
        const vz = c.verizonPeer;
        return `\\text{SL Y}${c.saleYear}:\\; \\$${sl.saleProceeds.toFixed(0)}\\text{k} - \\$${sl.carryingAmount.toFixed(1)}\\text{k} = ${sign}\\$${Math.abs(sl.gainOrLoss).toFixed(1)}\\text{k}, \\qquad \\text{VZ: } ${vz.estimatedAge.toFixed(1)} + ${vz.remainingUsefulLife.toFixed(1)} = ${vz.totalUsefulLife.toFixed(1)}\\text{ yrs}`;
      },
      linkedVars: [
        { varKey: 'proceeds', label: 'P_sale', meaning: 'Cash proceeds on disposal ($k)', colorRole: 'series-a' },
        { varKey: 'cost', label: 'C', meaning: 'Historical cost ($k)', colorRole: 'accent' },
      ],
    },
  ],
  kpis: [
    {
      id: 'sl-annual-depr',
      label: 'SL annual depr. ($k)',
      format: 'currency',
      precision: 1,
      getValue: (c) => c.schedule.slAnnual,
      getDeltaLabel: (c) => ({
        text: `OPM ${((c.schedule.years[0]?.slOpm ?? 0) * 100).toFixed(1)}% · Base $${c.depreciableBase.toFixed(0)}k`,
        tone: 'neutral',
      }),
    },
    {
      id: 'ddb-y1-depr',
      label: 'DDB Year 1 depr. ($k)',
      format: 'currency',
      precision: 1,
      getValue: (c) => c.schedule.years[0]?.ddbDepreciation ?? 0,
      getDeltaLabel: (c) => {
        const y1Opm = ((c.schedule.years[0]?.ddbOpm ?? 0) * 100).toFixed(1);
        const cross = c.schedule.crossoverYear ? ` · Cross Y${c.schedule.crossoverYear}` : '';
        return {
          text: `OPM ${y1Opm}%${cross}`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'derecognition-sl',
      label: 'Sale gain/loss, SL ($k)',
      format: 'currency',
      precision: 1,
      getValue: (c) => c.derecognition.sl.gainOrLoss,
      getDeltaLabel: (c) => {
        const ddbGl = c.derecognition.ddb.gainOrLoss;
        const prefix = ddbGl >= 0 ? '+' : '-';
        return {
          text: `DDB: ${prefix}$${Math.abs(ddbGl).toFixed(1)}k at Y${c.saleYear}`,
          tone:
            c.derecognition.sl.gainOrLoss > 0.05
              ? 'positive'
              : c.derecognition.sl.gainOrLoss < -0.05
                ? 'negative'
                : 'neutral',
        };
      },
    },
    {
      id: 'life-override-ebit',
      label: 'Alt-life EBIT shift ($k/yr)',
      format: 'currency',
      precision: 1,
      getValue: (c) => c.lifeOverrideDelta.operatingProfitDelta,
      getDeltaLabel: (c) => {
        const delta = c.lifeOverrideDelta;
        if (delta.altLife === delta.baselineLife) {
          return { text: `Matches baseline L = ${delta.baselineLife} yrs`, tone: 'neutral' };
        }
        const opmBps = (delta.opmDelta * 100).toFixed(1);
        const sign = delta.opmDelta >= 0 ? '+' : '';
        return {
          text: `L=${delta.altLife} vs ${delta.baselineLife} yrs (${sign}${opmBps} pp OPM)`,
          tone: delta.operatingProfitDelta >= 0 ? 'positive' : 'negative',
        };
      },
    },
  ],
  presets: [
    {
      id: 'ex19-zero-salvage',
      label: '10Y zero-salvage schedule',
      tag: 'OPM crossover',
      params: {
        viewMode: 0,
        historicalCost: 1000,
        salvagePct: 0,
        usefulLife: 10,
        annualRevenue: 500,
        annualCashOpex: 200,
        saleYear: 3,
        saleProceeds: 650,
        altUsefulLife: 10,
      },
      intuitionNote:
        'Under zero salvage over 10 years, double-declining balance starts at twice straight-line expense, crosses below it in year 5, and lifts operating margin to 53.3% by year 9 before any final true-up.',
    },
    {
      id: 'ex22-salvage-clamp',
      label: '5Y salvage floor clamp',
      tag: '10% salvage',
      params: {
        viewMode: 0,
        historicalCost: 1000,
        salvagePct: 0.1,
        usefulLife: 5,
        annualRevenue: 500,
        annualCashOpex: 200,
        saleYear: 3,
        saleProceeds: 450,
        altUsefulLife: 5,
      },
      intuitionNote:
        'Adding a 10% salvage floor caps year-5 double-declining expense at $29.6k instead of $51.8k so all three methods allocate the exact $900k depreciable base.',
    },
    {
      id: 'derecognition-sale-y3',
      label: 'Year-3 sale gain spread',
      tag: 'NBV & disposal',
      params: {
        viewMode: 1,
        historicalCost: 1000,
        salvagePct: 0,
        usefulLife: 10,
        annualRevenue: 500,
        annualCashOpex: 200,
        saleYear: 3,
        saleProceeds: 650,
        altUsefulLife: 10,
      },
      intuitionNote:
        'At the same $650k sale price in year 3, straight-line reports a loss because carrying value stays at $700k, while double-declining balance reports a gain on a lower $512k book value.',
    },
    {
      id: 'peer-telecom-age',
      label: 'Peer asset age comparison',
      tag: 'VZ · Orange · BCE',
      params: {
        viewMode: 2,
        historicalCost: 1000,
        salvagePct: 0,
        usefulLife: 10,
        annualRevenue: 500,
        annualCashOpex: 200,
        saleYear: 3,
        saleProceeds: 650,
        altUsefulLife: 10,
      },
      intuitionNote:
        'Assuming straight-line depreciation and zero salvage, Verizon displays the shortest total useful life and newest asset base among the three telecom peers, with CapEx exceeding annual depreciation.',
    },
  ],
  storySteps: [
    {
      id: 'step-crossover',
      stepIndex: 1,
      title: 'Accelerated depreciation shifts margin from early years to late years',
      body: 'Double-declining balance front-loads expense and depresses year-1 operating margin to half the straight-line level. Once annual accelerated expense falls below straight-line at the crossover year, operating margins climb steadily higher purely from accounting timing.',
      params: {
        viewMode: 0,
        historicalCost: 1000,
        salvagePct: 0,
        usefulLife: 10,
        annualRevenue: 500,
        annualCashOpex: 200,
        altUsefulLife: 10,
      },
      highlightVarKey: 'life',
    },
    {
      id: 'step-salvage-floor',
      stepIndex: 2,
      title: 'Salvage value acts as a hard floor on declining-balance write-downs',
      body: 'Applying a fixed 40% rate to a $129.6k balance in year 5 would push carrying value below the $100k salvage estimate. The salvage floor caps final-year expense at $29.6k so cumulative depreciation equals the depreciable base across every method.',
      params: {
        viewMode: 0,
        historicalCost: 1000,
        salvagePct: 0.1,
        usefulLife: 5,
        annualRevenue: 500,
        annualCashOpex: 200,
        altUsefulLife: 5,
      },
      highlightVarKey: 'salvage',
    },
    {
      id: 'step-derecognition',
      stepIndex: 3,
      title: 'Identical sale proceeds yield different gains or losses by method',
      body: 'A disposal gain or loss compares cash proceeds to carrying value at the sale date. Faster early depreciation shrinks book value sooner, turning an identical cash sale into a larger reported gain or smaller loss without changing total cash received.',
      params: {
        viewMode: 1,
        historicalCost: 1000,
        salvagePct: 0,
        usefulLife: 10,
        saleYear: 3,
        saleProceeds: 650,
        altUsefulLife: 10,
      },
      highlightVarKey: 'proceeds',
    },
    {
      id: 'step-peer-age',
      stepIndex: 4,
      title: 'Decompose PP&E disclosures into age, remaining life, and reinvestment',
      body: 'Dividing gross depreciable cost, accumulated depreciation, and net PP&E by annual depreciation expense decomposes total useful life into elapsed age and remaining life. Pairing those estimates with CapEx-to-depreciation ratios flags whether peers are renewing capacity.',
      params: {
        viewMode: 2,
        altUsefulLife: 10,
      },
      highlightVarKey: 'cost',
    },
  ],
  compute: (params) => computeDepreciationAssetLife(params),
};
