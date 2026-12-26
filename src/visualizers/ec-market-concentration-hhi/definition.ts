import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_MARKET_CONCENTRATION_PARAMS,
  computeMarketConcentration,
  type MarketConcentrationOutput,
  type MarketConcentrationParams,
} from '@/math/economics/market-concentration';

function countPositiveFirms(params: MarketConcentrationParams): number {
  let count = 0;
  if (params.share1 > 0) count += 1;
  if (params.share2 > 0) count += 1;
  if (params.share3 > 0) count += 1;
  if (params.share4 > 0) count += 1;
  const fringeCount = Math.min(6, Math.max(0, Math.round(params.fringeCount || 0)));
  if (fringeCount > 0 && params.fringeTotal > 0) {
    count += fringeCount;
  }
  return count;
}

export const marketConcentrationDefinition: VisualizerDefinition<
  MarketConcentrationParams,
  MarketConcentrationOutput
> = {
  id: 'ec-market-concentration-hhi',
  slug: 'market-concentration-hhi',
  schemaVersion: 1,
  title: 'Market concentration, HHI, and merger impact',
  subtitle:
    'Contrast linear concentration ratios against squared-share Herfindahl–Hirschman weights, isolating how a horizontal merger adds the 2sᵢsⱼ cross-term.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 2,
    topicSlug: 'economics',
    topicTitle: 'Economics',
    learningModules: [{ number: 1, title: 'The Firm and Market Structures' }],
    losKeywords: [
      'N-firm concentration ratio',
      'Herfindahl-Hirschman index',
      'horizontal merger concentration jump',
      'effective number of equal firms',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'mergerMode',
      label: 'Merger scenario',
      symbolLatex: '\\Delta',
      varKey: 'mergerMode',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.mergerMode,
      options: [
        { value: 0, label: 'Pre-merger' },
        { value: 1, label: '#1 + #2' },
        { value: 2, label: '#2 + #3' },
        { value: 3, label: '#3 + #4' },
      ],
      group: 'View & merger',
    },
    {
      id: 'measureMode',
      label: 'HHI scope',
      symbolLatex: 'H',
      varKey: 'measureMode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.measureMode,
      options: [
        { value: 0, label: 'Top-N HHI' },
        { value: 1, label: 'Full HHI' },
      ],
      group: 'View & merger',
    },
    {
      id: 'topN',
      label: 'Top-N cutoff',
      symbolLatex: 'N',
      varKey: 'topN',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 8,
      step: 1,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.topN,
      dynamicBounds: (current) => ({
        max: Math.min(8, Math.max(1, countPositiveFirms(current))),
        reason: 'Capped at the number of active positive-share firms',
      }),
      group: 'View & merger',
    },
    {
      id: 'share1',
      label: 'Firm 1 sales / weight',
      symbolLatex: 's_1',
      varKey: 'share1',
      colorRole: 'accent',
      format: 'decimal',
      precision: 1,
      min: 0,
      max: 100,
      step: 0.5,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.share1,
      group: 'Industry structure',
    },
    {
      id: 'share2',
      label: 'Firm 2 sales / weight',
      symbolLatex: 's_2',
      varKey: 'share2',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 1,
      min: 0,
      max: 100,
      step: 0.5,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.share2,
      group: 'Industry structure',
    },
    {
      id: 'share3',
      label: 'Firm 3 sales / weight',
      symbolLatex: 's_3',
      varKey: 'share3',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 1,
      min: 0,
      max: 100,
      step: 0.5,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.share3,
      group: 'Industry structure',
    },
    {
      id: 'share4',
      label: 'Firm 4 sales / weight',
      symbolLatex: 's_4',
      varKey: 'share4',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 1,
      min: 0,
      max: 100,
      step: 0.5,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.share4,
      group: 'Industry structure',
    },
    {
      id: 'fringeTotal',
      label: 'Fringe combined weight',
      symbolLatex: 'S_{\\text{fr}}',
      varKey: 'fringeTotal',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 1,
      min: 0,
      max: 100,
      step: 0.5,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.fringeTotal,
      group: 'Industry structure',
    },
    {
      id: 'fringeCount',
      label: 'Equal fringe firms',
      symbolLatex: 'M_{\\text{fr}}',
      varKey: 'fringeCount',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 6,
      step: 1,
      defaultValue: DEFAULT_MARKET_CONCENTRATION_PARAMS.fringeCount,
      group: 'Industry structure',
    },
  ],
  formulas: [
    {
      id: 'concentration-hhi-core',
      title: 'N-firm concentration ratio and Herfindahl–Hirschman Index',
      symbolicLatex:
        'CR_{\\htmlData{var=topN}{N}} = \\sum_{i=1}^{\\htmlData{var=topN}{N}} \\htmlData{var=share1}{s_i}, \\qquad \\text{HHI}_{\\htmlData{var=measureMode}{N}} = \\sum_{i} \\htmlData{var=share2}{s_i^2}',
      substitutedLatex: (_params, c) => {
        const label = c.measureMode === 1 ? '\\text{HHI}_{\\text{full}}' : `\\text{HHI}_{${c.post.effectiveTopN}}`;
        return `CR_{${c.post.effectiveTopN}} = ${(c.post.crN * 100).toFixed(1)}\\%, \\qquad ${label} = ${c.activeHhiPost.toFixed(4)}, \\qquad M_{\\text{eff}} = ${c.effectiveFirmsPost.toFixed(2)}`;
      },
      linkedVars: [
        {
          varKey: 'share1',
          label: 's_i',
          meaning: 'Normalized firm market share (linear weight)',
          colorRole: 'accent',
        },
        {
          varKey: 'share2',
          label: 's_i²',
          meaning: 'Squared market share (HHI contribution)',
          colorRole: 'series-a',
        },
        {
          varKey: 'topN',
          label: 'N',
          meaning: 'Top-N firm cutoff',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'merger-cross-term',
      title: 'Horizontal merger cross-term and equal-firm equivalent',
      symbolicLatex:
        '\\htmlData{var=mergerMode}{\\Delta \\text{HHI}_{\\text{full}}} = (s_i + s_j)^2 - (s_i^2 + s_j^2) = 2 s_i s_j, \\qquad M_{\\text{eff}} = \\frac{1}{\\text{HHI}}',
      substitutedLatex: (_params, c) => {
        if (!c.merger.applied) {
          return `\\Delta \\text{HHI} = 0.0000 \\quad (\\text{pre-merger baseline, } M = ${c.pre.firmCount}\\text{ firms})`;
        }
        return `\\Delta \\text{HHI}_{\\text{full}} = 2(${c.merger.shareA.toFixed(3)})(${c.merger.shareB.toFixed(3)}) = ${c.merger.exactDeltaHhiFull.toFixed(4)}, \\quad \\Delta \\text{HHI}_{${c.post.effectiveTopN}} = ${c.merger.deltaHhiTopN.toFixed(4)}`;
      },
      linkedVars: [
        {
          varKey: 'mergerMode',
          label: '2s_i s_j',
          meaning: 'Exact full-industry HHI jump from combining firms i and j',
          colorRole: 'series-b',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'crn-kpi',
      label: 'Concentration ratio (CR_N)',
      format: 'percent',
      precision: 1,
      getValue: (c) => c.post.crN,
      getDeltaLabel: (c) =>
        c.merger.applied
          ? {
              text: `${c.merger.deltaCrN >= 0 ? '+' : ''}${(c.merger.deltaCrN * 100).toFixed(1)} pp vs pre (${(c.pre.crN * 100).toFixed(1)}%)`,
              tone: c.merger.deltaCrN > 0 ? 'negative' : 'neutral',
            }
          : {
              text: `Top ${c.pre.effectiveTopN} of ${c.pre.firmCount} firms`,
              tone: 'neutral',
            },
    },
    {
      id: 'hhi-kpi',
      label: 'Active HHI',
      format: 'decimal',
      precision: 4,
      getValue: (c) => c.activeHhiPost,
      getDeltaLabel: (c) => ({
        text:
          c.measureMode === 1
            ? `Full industry · Top-${c.post.effectiveTopN} is ${c.post.hhiTopN.toFixed(4)}`
            : `Top-${c.post.effectiveTopN} · Full industry is ${c.post.hhiFull.toFixed(4)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'delta-hhi-kpi',
      label: 'Merger ΔHHI',
      format: 'decimal',
      precision: 4,
      getValue: (c) => c.activeDeltaHhi,
      getDeltaLabel: (c) => {
        if (!c.merger.applied) {
          return { text: 'Select a merger pair to test', tone: 'neutral' };
        }
        const label =
          c.measureMode === 0 && Math.abs(c.merger.topNBoundaryEffect) > 1e-5
            ? `2sᵢsⱼ ${c.merger.exactDeltaHhiFull.toFixed(4)} + ${c.merger.topNBoundaryEffect.toFixed(4)} entry`
            : `Exact 2sᵢsⱼ = ${c.merger.exactDeltaHhiFull.toFixed(4)}`;
        return { text: label, tone: 'negative' };
      },
    },
    {
      id: 'effective-firms-kpi',
      label: 'Effective firms (1 / HHI)',
      format: 'decimal',
      precision: 2,
      getValue: (c) => c.effectiveFirmsPost,
      getDeltaLabel: (c) =>
        c.merger.applied
          ? {
              text: `Down from ${c.effectiveFirmsPre.toFixed(2)} equal-firm eq.`,
              tone: 'negative',
            }
          : {
              text: `Actual firm count: ${c.pre.firmCount}`,
              tone: 'neutral',
            },
    },
  ],
  presets: [
    {
      id: 'baseline-8-firm',
      label: '8-firm pre-merger baseline',
      tag: 'CR₃ 80%',
      params: { ...DEFAULT_MARKET_CONCENTRATION_PARAMS },
      intuitionNote:
        'Four leading producers hold 90% of industry sales while four equal fringe firms split the remaining 10%, yielding HHI₃ = 0.2250 and full HHI = 0.2375.',
    },
    {
      id: 'top-two-merger',
      label: 'Top-two horizontal merger (#1+#2)',
      tag: '+0.175 HHI',
      params: { ...DEFAULT_MARKET_CONCENTRATION_PARAMS, mergerMode: 1, topN: 3, measureMode: 0 },
      intuitionNote:
        'Combining the 35% and 25% leaders nudges CR₃ from 80% to 90%, yet drives full HHI up by 2(0.35)(0.25) = 0.1750 and HHI₃ up by 0.1850 as firm #4 enters the top three.',
    },
    {
      id: 'ten-equal-suppliers',
      label: '10 equal suppliers benchmark',
      tag: 'HHI 0.10',
      params: {
        share1: 10,
        share2: 10,
        share3: 10,
        share4: 10,
        fringeTotal: 60,
        fringeCount: 6,
        topN: 4,
        mergerMode: 0,
        measureMode: 1,
      },
      intuitionNote:
        'When M = 10 identical firms share the market equally, full HHI collapses to exactly 1/M = 0.1000 so effective firm count equals actual firm count.',
    },
    {
      id: 'dominant-near-monopoly',
      label: 'Dominant near-monopoly',
      tag: 's₁ = 80%',
      params: {
        share1: 80,
        share2: 8,
        share3: 5,
        share4: 3,
        fringeTotal: 4,
        fringeCount: 4,
        topN: 3,
        mergerMode: 0,
        measureMode: 1,
      },
      intuitionNote:
        'Squaring magnifies asymmetry: an 80% market leader generates 0.6400 of the HHI alone, compressing an eight-firm industry to roughly 1.5 effective competitors.',
    },
  ],
  storySteps: [
    {
      id: 'step-linear-vs-quadratic',
      stepIndex: 1,
      title: 'Why squaring separates CR_N from HHI',
      body: 'The concentration ratio sums firm shares linearly, treating a 60%–20% split the same as a 40%–40% split. HHI squares each share first, giving disproportionate weight to the largest producer.',
      params: { ...DEFAULT_MARKET_CONCENTRATION_PARAMS, mergerMode: 0, measureMode: 0, topN: 3 },
      highlightVarKey: 'share2',
    },
    {
      id: 'step-top-two-merger',
      stepIndex: 2,
      title: 'A top-two merger creates a massive 2sᵢsⱼ jump',
      body: 'Merging the 35% and 25% firms moves CR₃ modestly from 80% to 90%. Because (0.35 + 0.25)² adds a cross-term of 2(0.35)(0.25) = 0.1750, full HHI surges and top-3 HHI jumps even further to 0.4100 as the former #4 firm enters the top three.',
      params: { ...DEFAULT_MARKET_CONCENTRATION_PARAMS, mergerMode: 1, measureMode: 0, topN: 3 },
      highlightVarKey: 'mergerMode',
    },
    {
      id: 'step-smaller-merger',
      stepIndex: 3,
      title: 'Compare merging smaller rivals (#3 + #4)',
      body: 'With identical market structure, combining firms #3 (20%) and #4 (10%) raises full HHI by only 2(0.20)(0.10) = 0.0400—less than a quarter of the #1+#2 jump. Antitrust scrutiny scales with the product of the merging shares.',
      params: { ...DEFAULT_MARKET_CONCENTRATION_PARAMS, mergerMode: 3, measureMode: 1, topN: 3 },
      highlightVarKey: 'mergerMode',
    },
    {
      id: 'step-equal-benchmark',
      stepIndex: 4,
      title: 'Benchmarking concentration with effective firms',
      body: 'In a market of M equal-sized firms, full HHI equals 1/M. Taking the reciprocal 1/HHI translates any skewed market back into an intuitive equal-firm equivalent—10.00 here for ten identical 10% suppliers.',
      params: {
        share1: 10,
        share2: 10,
        share3: 10,
        share4: 10,
        fringeTotal: 60,
        fringeCount: 6,
        topN: 4,
        mergerMode: 0,
        measureMode: 1,
      },
      highlightVarKey: 'topN',
    },
  ],
  compute: (params) => computeMarketConcentration(params),
};
