import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeJustifiedPriceMultiples,
  DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
  JUSTIFIED_MIN_SPREAD,
  type JustifiedMultiplesParams,
  type JustifiedMultiplesResult,
} from '@/math/equities/justified-price-multiples';

function formatSigned(value: number, precision = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe >= 0 ? '+' : '-';
  return `${sign}${Math.abs(safe).toFixed(precision)}`;
}

export const justifiedPriceMultiplesDefinition: VisualizerDefinition<
  JustifiedMultiplesParams,
  JustifiedMultiplesResult
> = {
  id: 'eq-justified-price-multiples',
  slug: 'justified-price-multiples',
  schemaVersion: 1,
  title: 'Justified price multiples and cross-sectional OLS',
  subtitle:
    'Connect fundamental P/E, P/B, P/S, dividend yield, and PEG ratios to growth and payout policy, then benchmark peer mispricing with a 10-firm OLS P/B regression.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 5,
    topicSlug: 'equities',
    topicTitle: 'Equities',
    learningModules: [
      { number: 7, title: 'Relative Value Equity Valuation Approaches' },
    ],
    losKeywords: [
      'justified price multiples',
      'trailing and leading P/E',
      'PEG ratio',
      'justified P/B and ROE',
      'justified P/S and dividend yield',
      'cross-sectional OLS regression multiples',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'multipleMode',
      label: 'Multiple framework',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.multipleMode,
      options: [
        { value: 0, label: 'P/E & PEG' },
        { value: 1, label: 'P/B (GGM)' },
        { value: 2, label: 'P/S & Div Yield' },
        { value: 3, label: 'OLS Peer P/B' },
      ],
      group: 'Model setup',
    },
    {
      id: 'linkGrowthToSgr',
      label: 'Growth assumption',
      symbolLatex: 'g_{\\text{link}}',
      varKey: 'sgrLink',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.linkGrowthToSgr,
      options: [
        { value: 0, label: 'Manual g' },
        { value: 1, label: 'SGR-linked' },
      ],
      group: 'Model setup',
    },
    {
      id: 'requiredReturn',
      label: 'Cost of equity (rₑ)',
      symbolLatex: 'r_e',
      varKey: 're',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.05,
      max: 0.18,
      step: 0.001,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.requiredReturn,
      group: 'Discount & growth',
    },
    {
      id: 'growthRate',
      label: 'Constant growth rate (g)',
      symbolLatex: 'g',
      varKey: 'g',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.0,
      max: 0.12,
      step: 0.0025,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.growthRate,
      dynamicBounds: (curr) => ({
        max: curr.requiredReturn - JUSTIFIED_MIN_SPREAD,
        reason:
          curr.linkGrowthToSgr >= 0.5
            ? 'Effective growth uses SGR = (1 − payout) × ROE and is capped at least 25 bps below rₑ.'
            : curr.growthRate >= curr.requiredReturn - 0.005
              ? 'Kept at least 25 bps below rₑ so constant-growth multiples converge.'
              : undefined,
      }),
      group: 'Discount & growth',
    },
    {
      id: 'payoutRatio',
      label: 'Dividend payout ratio',
      symbolLatex: 'p_{\\text{pay}}',
      varKey: 'payout',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.05,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.payoutRatio,
      group: 'Fundamentals',
    },
    {
      id: 'roe',
      label: 'Return on equity (ROE)',
      symbolLatex: '\\text{ROE}',
      varKey: 'roe',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.04,
      max: 0.3,
      step: 0.005,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.roe,
      group: 'Fundamentals',
    },
    {
      id: 'netProfitMargin',
      label: 'Net profit margin (NPM)',
      symbolLatex: '\\text{NPM}',
      varKey: 'npm',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.02,
      max: 0.4,
      step: 0.01,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.netProfitMargin,
      group: 'Fundamentals',
    },
    {
      id: 'observedMultiple',
      label: 'Observed market multiple',
      symbolLatex: 'M_{\\text{obs}}',
      varKey: 'obs',
      colorRole: 'neutral',
      unit: 'x',
      format: 'ratio',
      precision: 2,
      min: 0.2,
      max: 40.0,
      step: 0.05,
      defaultValue: DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.observedMultiple,
      group: 'Peer benchmark',
    },
  ],
  formulas: [
    {
      id: 'justified-pe-pb-ps',
      title: 'Forecasted-fundamentals price multiples',
      symbolicLatex:
        '\\frac{P_t}{\\text{EPS}_t} = \\frac{\\htmlData{var=payout}{p_{\\text{pay}}}(1+\\htmlData{var=g}{g})}{\\htmlData{var=re}{r_e}-\\htmlData{var=g}{g}}, \\quad \\frac{P_t}{\\text{BVE}_t} = \\frac{\\htmlData{var=roe}{\\text{ROE}}-\\htmlData{var=g}{g}}{\\htmlData{var=re}{r_e}-\\htmlData{var=g}{g}}, \\quad \\frac{P_t}{\\text{Sales}_t} = \\htmlData{var=npm}{\\text{NPM}}\\cdot\\frac{P_t}{\\text{EPS}_t}',
      substitutedLatex: (_p, r) => {
        const gPct = (r.effectiveGrowth * 100).toFixed(2);
        const rePct = (r.requiredReturn * 100).toFixed(2);
        const payPct = (r.payoutRatio * 100).toFixed(1);
        const roePct = (r.roe * 100).toFixed(1);
        const npmPct = (r.netProfitMargin * 100).toFixed(1);

        if (r.mode === 0) {
          const pegText =
            r.pegRatio !== null ? r.pegRatio.toFixed(2) : '\\text{n/a}';
          return `\\frac{P_t}{\\text{EPS}_t} = \\frac{${payPct}\\% \\times ${(1 + r.effectiveGrowth).toFixed(4)}}{${rePct}\\% - ${gPct}\\%} = ${r.trailingPe.toFixed(2)}\\text{x}, \\quad \\text{Leading P/E} = ${r.leadingPe.toFixed(2)}\\text{x}, \\quad \\text{PEG} = ${pegText}`;
        }
        if (r.mode === 1) {
          return `\\frac{P_t}{\\text{BVE}_t} = \\frac{${roePct}\\% - ${gPct}\\%}{${rePct}\\% - ${gPct}\\%} = ${r.justifiedPb.toFixed(2)}\\text{x}, \\quad \\frac{\\text{ROE}\\cdot p_{\\text{pay}}}{r_e-g} = ${r.justifiedPbFromPayout.toFixed(2)}\\text{x}`;
        }
        if (r.mode === 2) {
          return `\\frac{P_t}{\\text{Sales}_t} = ${npmPct}\\% \\times ${r.trailingPe.toFixed(2)}\\text{x} = ${r.justifiedPs.toFixed(3)}\\text{x}, \\quad \\frac{\\text{Div}_t}{P_t} = \\frac{${rePct}\\% - ${gPct}\\%}{${(1 + r.effectiveGrowth).toFixed(4)}} = ${(r.trailingDividendYield * 100).toFixed(2)}\\%`;
        }
        return `\\widehat{P/B}_{\\text{OLS}} = ${r.ols.b0.toFixed(2)} + ${r.ols.bRoe.toFixed(2)}(${roePct}\\%) + ${r.ols.bGrowth.toFixed(2)}(${gPct}\\%) = ${r.activeOlsPredictedPb.toFixed(2)}\\text{x}, \\quad e = ${formatSigned(r.activeOlsResidual, 2)}\\text{x}`;
      },
      linkedVars: [
        {
          varKey: 'payout',
          label: 'p_pay',
          meaning: 'Dividend payout ratio',
          colorRole: 'accent',
        },
        {
          varKey: 'roe',
          label: 'ROE',
          meaning: 'Return on equity',
          colorRole: 'accent',
        },
        {
          varKey: 're',
          label: 'rₑ',
          meaning: 'Cost of equity',
          colorRole: 'series-a',
        },
        {
          varKey: 'g',
          label: 'g',
          meaning: 'Constant growth rate',
          colorRole: 'series-b',
        },
        {
          varKey: 'npm',
          label: 'NPM',
          meaning: 'Net profit margin',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'div-yield-ols-regression',
      title: 'Dividend yield and cross-sectional OLS P/B',
      symbolicLatex:
        '\\frac{\\text{Div}_t}{P_t} = \\frac{\\htmlData{var=re}{r_e}-\\htmlData{var=g}{g}}{1+\\htmlData{var=g}{g}}, \\qquad \\widehat{(P/B)}_i = b_0 + b_1\\cdot\\htmlData{var=roe}{\\text{ROE}}_i + b_2\\cdot\\htmlData{var=g}{g}_i',
      substitutedLatex: (_p, r) =>
        `\\frac{\\text{Div}_t}{P_t} = ${(r.trailingDividendYield * 100).toFixed(2)}\\%, \\quad \\widehat{P/B} = ${r.ols.b0.toFixed(2)} + ${r.ols.bRoe.toFixed(2)}\\,\\text{ROE} + ${r.ols.bGrowth.toFixed(2)}\\,g \\;\\; (R^2 = ${(r.ols.rSquared * 100).toFixed(1)}\\%)`,
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'active-justified',
      label: 'Active justified multiple',
      format: 'ratio',
      precision: 2,
      getValue: (r) => r.activeJustifiedValue,
      getDeltaLabel: (r) => {
        const pct = (r.mispricingGapPct * 100).toFixed(1);
        const sign = r.mispricingGapPct >= 0 ? '+' : '';
        const status =
          r.valuationSignal === 'undervalued'
            ? 'undervalued'
            : r.valuationSignal === 'overvalued'
              ? 'overvalued'
              : 'fair value';
        return {
          text: `${r.activeMetricShort} · ${sign}${pct}% vs obs (${status})`,
          tone:
            r.valuationSignal === 'undervalued'
              ? 'positive'
              : r.valuationSignal === 'overvalued'
                ? 'negative'
                : 'neutral',
        };
      },
    },
    {
      id: 'trailing-pe',
      label: 'Justified trailing P/E',
      format: 'ratio',
      precision: 2,
      getValue: (r) => r.trailingPe,
      getDeltaLabel: (r) => ({
        text: `Leading ${r.leadingPe.toFixed(2)}x · PEG ${r.pegRatio !== null ? r.pegRatio.toFixed(2) : 'n/a'}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'justified-pb',
      label: 'Justified P/B (GGM)',
      format: 'ratio',
      precision: 2,
      getValue: (r) => r.justifiedPb,
      getDeltaLabel: (r) => ({
        text: `OLS ${r.activeOlsPredictedPb.toFixed(2)}x · P/S ${r.justifiedPs.toFixed(2)}x`,
        tone: 'neutral',
      }),
    },
    {
      id: 'trailing-div-yield',
      label: 'Trailing dividend yield',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.trailingDividendYield,
      getDeltaLabel: (r) => ({
        text: r.domainClamped
          ? `Clamped to g ${(r.effectiveGrowth * 100).toFixed(2)}% (25 bps floor)`
          : `g ${(r.effectiveGrowth * 100).toFixed(2)}% · spread ${r.spreadBps.toFixed(0)} bps`,
        tone: r.domainClamped || r.spreadBps < 150 ? 'negative' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'lm7-base-pe-ps',
      label: 'LM 7 base P/E and P/S',
      tag: '80% pay · 3% g',
      params: {
        multipleMode: 0,
        linkGrowthToSgr: 0,
        requiredReturn: 0.08,
        growthRate: 0.03,
        payoutRatio: 0.8,
        roe: 0.15,
        netProfitMargin: 0.15,
        observedMultiple: 15.0,
      },
      intuitionNote:
        'At 80% payout, 3% growth, 8% cost of equity, and 15% net margin, justified trailing P/E is 16.48x, P/S is 2.47x, and dividend yield is 4.85%.',
    },
    {
      id: 'cloyne-vs-bantry-pb',
      label: 'Cloyne vs Bantry P/B',
      tag: 'ROE 18% · GGM 3.94x',
      params: {
        multipleMode: 1,
        linkGrowthToSgr: 0,
        requiredReturn: 0.083,
        growthRate: 0.05,
        payoutRatio: 0.72,
        roe: 0.18,
        netProfitMargin: 0.15,
        observedMultiple: 4.56,
      },
      intuitionNote:
        'High ROE above cost of equity lifts justified P/B to 3.94x, yet an observed P/B of 4.56x still screens overvalued under constant-growth fundamentals.',
    },
    {
      id: 'sgr-payout-tradeoff',
      label: 'SGR-linked payout trade-off',
      tag: 'Pay 70% · g 4.5%',
      params: {
        multipleMode: 2,
        linkGrowthToSgr: 1,
        requiredReturn: 0.08,
        growthRate: 0.045,
        payoutRatio: 0.7,
        roe: 0.15,
        netProfitMargin: 0.15,
        observedMultiple: 3.1,
      },
      intuitionNote:
        'Cutting payout from 80% to 70% with 15% ROE raises sustainable growth to 4.5% and compresses trailing dividend yield from 4.85% to 3.35%.',
    },
    {
      id: 'ols-10-firm-pb',
      label: '10-firm OLS regression',
      tag: 'Firm 3 · 4.97x',
      params: {
        multipleMode: 3,
        linkGrowthToSgr: 0,
        requiredReturn: 0.083,
        growthRate: 0.05,
        payoutRatio: 0.72,
        roe: 0.18,
        netProfitMargin: 0.15,
        observedMultiple: 4.56,
      },
      intuitionNote:
        'Fitting P/B across ten peers yields a regression prediction of 4.97x for Firm 3, reversing the GGM signal from overvalued to undervalued by 0.41x.',
    },
  ],
  storySteps: [
    {
      id: 'step-pe-denominator',
      stepIndex: 1,
      title: 'Denominator leverage drives justified P/E',
      body: 'In the constant-growth model, justified trailing P/E scales inversely with the spread rₑ − g. Raising required return compresses the multiple quickly, while narrowing the spread toward zero creates steep upward curvature.',
      params: {
        multipleMode: 0,
        linkGrowthToSgr: 0,
        requiredReturn: 0.08,
        growthRate: 0.03,
        payoutRatio: 0.8,
        observedMultiple: 15.0,
      },
      highlightVarKey: 're',
    },
    {
      id: 'step-pb-roe-spread',
      stepIndex: 2,
      title: 'ROE relative to rₑ anchors justified P/B',
      body: 'Justified P/B equals (ROE − g) / (rₑ − g), so a company earns a multiple above 1.0x only when ROE exceeds its cost of equity. Comparing justified P/B against the quoted market multiple separates growth expectations from overpricing.',
      params: {
        multipleMode: 1,
        linkGrowthToSgr: 0,
        requiredReturn: 0.083,
        growthRate: 0.05,
        roe: 0.18,
        observedMultiple: 4.56,
      },
      highlightVarKey: 'roe',
    },
    {
      id: 'step-sgr-tradeoff',
      stepIndex: 3,
      title: 'Linking payout to SGR creates a growth trade-off',
      body: 'When growth is linked to sustainable growth (1 − payout) × ROE, lowering the payout ratio reduces near-term distributions but boosts retained earnings growth. That higher growth narrows rₑ − g and pulls trailing dividend yield down from 4.85% to 3.35%.',
      params: {
        multipleMode: 2,
        linkGrowthToSgr: 1,
        requiredReturn: 0.08,
        payoutRatio: 0.7,
        roe: 0.15,
        netProfitMargin: 0.15,
        observedMultiple: 3.1,
      },
      highlightVarKey: 'payout',
    },
    {
      id: 'step-ols-peers',
      stepIndex: 4,
      title: 'Cross-sectional OLS prices multiple drivers simultaneously',
      body: 'Regressing peer P/B multiples on ROE and growth estimates empirical market weights without imposing constant-growth perpetuity assumptions. For Firm 3, the 10-firm OLS model predicts 4.97x versus its 4.56x actual multiple, flagging a −0.41x undervalued residual.',
      params: {
        multipleMode: 3,
        linkGrowthToSgr: 0,
        requiredReturn: 0.083,
        growthRate: 0.05,
        roe: 0.18,
        observedMultiple: 4.56,
      },
      highlightVarKey: 'g',
    },
    {
      id: 'step-exhibit9-heatmap',
      stepIndex: 5,
      title: 'Inspect the (rₑ, g) asymptote in heatmap view',
      body: 'Switch to Heatmap above the chart to examine the full (rₑ, g) sensitivity matrix across convergent pairs. The hatched top-left region marks g ≥ rₑ − 25 bps where constant-growth multiples diverge, and clicking any valid cell jumps straight to those coordinates.',
      params: {
        multipleMode: 0,
        linkGrowthToSgr: 0,
        requiredReturn: 0.08,
        growthRate: 0.03,
        payoutRatio: 0.8,
      },
      highlightVarKey: 'g',
    },
  ],
  compute: (params) => computeJustifiedPriceMultiples(params),
};
