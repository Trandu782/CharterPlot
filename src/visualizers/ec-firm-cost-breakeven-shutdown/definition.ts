import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeFirmCostBreakeven,
  DEFAULT_FIRM_COST_PARAMS,
  getMaxSafeV2,
  type FirmCostBreakevenOutput,
  type FirmCostBreakevenParams,
} from '@/math/economics/firm-cost-breakeven';

function fmtCurr(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '\\$0';
  const sign = value < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(value).toFixed(decimals)}`;
}

function decisionSummaryLabel(c: FirmCostBreakevenOutput): {
  text: string;
  tone: 'positive' | 'negative' | 'neutral';
} {
  const qLabel = c.qStar > 0 ? `Q* = ${c.qStar.toFixed(1)}` : 'Q* = 0';
  switch (c.optimalDecision.decision) {
    case 'operate-profit':
      return { text: `${qLabel} · Stay SR & LR`, tone: 'positive' };
    case 'operate-sr-exit-lr':
      return { text: `${qLabel} · Operate SR, exit LR`, tone: 'neutral' };
    case 'shutdown-sr-exit-lr':
    default:
      return { text: `${qLabel} · Shut down SR`, tone: 'negative' };
  }
}

export const firmCostBreakevenDefinition: VisualizerDefinition<
  FirmCostBreakevenParams,
  FirmCostBreakevenOutput
> = {
  id: 'ec-firm-cost-breakeven-shutdown',
  slug: 'firm-cost-breakeven-shutdown',
  schemaVersion: 1,
  title: 'Firm costs, breakeven, and shutdown',
  subtitle:
    'Map marginal and average cost curves against total revenue to locate profit-maximizing output, short-run shutdown thresholds, and the long-run scale envelope.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 2,
    topicSlug: 'economics',
    topicTitle: 'Economics',
    learningModules: [
      { number: 1, title: 'The Firm and Market Structures' },
    ],
    losKeywords: [
      'breakeven point and shutdown point',
      'short-run and long-run operating decision',
      'marginal revenue equals marginal cost',
      'economies and diseconomies of scale',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'marketRegime',
      label: 'Market view',
      symbolLatex: '\\text{Regime}',
      varKey: 'regime',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.marketRegime,
      options: [
        { value: 0, label: 'Perfect' },
        { value: 1, label: 'Imperfect' },
        { value: 2, label: 'LRAC' },
      ],
      group: 'Market structure',
    },
    {
      id: 'marketPrice',
      label: 'Market price (perfect comp.)',
      symbolLatex: 'P',
      varKey: 'price',
      colorRole: 'accent',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 10,
      max: 160,
      step: 1,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.marketPrice,
      group: 'Demand and pricing',
    },
    {
      id: 'demandIntercept',
      label: 'Demand intercept (imperfect)',
      symbolLatex: 'a',
      varKey: 'intercept',
      colorRole: 'accent',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 60,
      max: 220,
      step: 2,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.demandIntercept,
      group: 'Demand and pricing',
    },
    {
      id: 'demandSlope',
      label: 'Demand slope (imperfect)',
      symbolLatex: 'b',
      varKey: 'slope',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: 0,
      max: 2.5,
      step: 0.05,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.demandSlope,
      group: 'Demand and pricing',
    },
    {
      id: 'tfc',
      label: 'Total fixed cost',
      symbolLatex: 'TFC',
      varKey: 'tfc',
      colorRole: 'neutral',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 4000,
      step: 50,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.tfc,
      group: 'Short-run cost curve',
    },
    {
      id: 'v1',
      label: 'Linear variable cost coeff.',
      symbolLatex: 'v_1',
      varKey: 'v1',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 30,
      max: 140,
      step: 2,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.v1,
      group: 'Short-run cost curve',
    },
    {
      id: 'v2',
      label: 'Quadratic cost coeff.',
      symbolLatex: 'v_2',
      varKey: 'v2',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: 0,
      max: 2.2,
      step: 0.05,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.v2,
      dynamicBounds: (current) => {
        const safeMax = Math.floor(getMaxSafeV2(current.v1, current.v3) * 20) / 20;
        const clampedMax = Math.max(0.05, Math.min(2.2, safeMax));
        return {
          max: clampedMax,
          reason:
            current.v2 >= clampedMax - 1e-6
              ? `Capped at ${clampedMax.toFixed(2)} so v₂² < 3v₁v₃ keeps SMC > 0.`
              : undefined,
        };
      },
      group: 'Short-run cost curve',
    },
    {
      id: 'v3',
      label: 'Cubic cost coeff.',
      symbolLatex: 'v_3',
      varKey: 'v3',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 3,
      min: 0.004,
      max: 0.025,
      step: 0.001,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.v3,
      group: 'Short-run cost curve',
    },
    {
      id: 'probeQ',
      label: 'Output decision probe',
      symbolLatex: 'Q',
      varKey: 'probeQ',
      colorRole: 'series-a',
      unit: 'units',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 140,
      step: 1,
      defaultValue: DEFAULT_FIRM_COST_PARAMS.probeQ,
      group: 'Inspection probe',
    },
  ],
  formulas: [
    {
      id: 'economic-profit',
      title: 'Economic profit and short-run cubic cost',
      symbolicLatex:
        '\\pi(Q) = \\htmlData{var=price}{P}\\cdot\\htmlData{var=probeQ}{Q} - \\big(\\htmlData{var=tfc}{TFC} + \\htmlData{var=v1}{v_1}Q - \\htmlData{var=v2}{v_2}Q^2 + \\htmlData{var=v3}{v_3}Q^3\\big)',
      substitutedLatex: (p, c) =>
        `\\pi(${c.probe.q.toFixed(0)}) = ${fmtCurr(c.probe.price, 2)}\\cdot ${c.probe.q.toFixed(0)} - \\big(${fmtCurr(p.tfc, 0)} + ${fmtCurr(c.probe.tvc, 0)}\\big) = ${fmtCurr(c.probe.profit, 0)}`,
      linkedVars: [
        { varKey: 'price', label: 'P', meaning: 'Unit price', colorRole: 'accent' },
        { varKey: 'probeQ', label: 'Q', meaning: 'Probe output', colorRole: 'series-a' },
        { varKey: 'tfc', label: 'TFC', meaning: 'Sunk fixed cost', colorRole: 'neutral' },
        { varKey: 'v2', label: 'v₂', meaning: 'Curvature term', colorRole: 'series-b' },
      ],
    },
    {
      id: 'decision-rules',
      title: 'Marginal cost and operating thresholds',
      symbolicLatex:
        '\\begin{aligned} SMC(Q) &= \\htmlData{var=v1}{v_1} - 2\\htmlData{var=v2}{v_2}Q + 3\\htmlData{var=v3}{v_3}Q^2 \\\\[4pt] \\text{SR operate} &\\iff TR \\ge TVC \\;\\; (P \\ge \\min AVC) \\\\[4pt] \\text{LR stay} &\\iff TR \\ge TC \\;\\; (P \\ge \\min ATC) \\end{aligned}',
      substitutedLatex: (_p, c) =>
        `\\begin{aligned} MR(Q^*) &= SMC(Q^*) = ${fmtCurr(c.smcAtQStar, 2)} \\text{ at } Q^* = ${c.qStar.toFixed(1)} \\\\[4pt] \\min AVC &= ${fmtCurr(c.shutdownPrice, 2)} \\;\\; (Q=${c.minAvcQ.toFixed(1)}), \\quad \\min ATC = ${fmtCurr(c.breakevenPrice, 2)} \\;\\; (Q=${c.minAtcQ.toFixed(1)}) \\end{aligned}`,
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'optimal-profit',
      label: 'Optimal profit (π*)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.profitAtQStar,
      getDeltaLabel: (c) => decisionSummaryLabel(c),
    },
    {
      id: 'breakeven-price',
      label: 'Breakeven min(ATC)',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.breakevenPrice,
      getDeltaLabel: (c) => ({
        text: `at Q = ${c.minAtcQ.toFixed(1)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'shutdown-price',
      label: 'Shutdown min(AVC)',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.shutdownPrice,
      getDeltaLabel: (c) => ({
        text: `at Q = ${c.minAvcQ.toFixed(1)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'probe-profit',
      label: 'Probe profit π(Q)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.probe.profit,
      getDeltaLabel: (c) => {
        if (c.probe.decision.decision === 'operate-profit') {
          return { text: `TR $${c.probe.tr.toFixed(0)} ≥ TC $${c.probe.tc.toFixed(0)}`, tone: 'positive' };
        }
        if (c.probe.decision.decision === 'operate-sr-exit-lr') {
          return { text: `Covers TVC (+$${c.probe.decision.netAdvantageOfOperating.toFixed(0)})`, tone: 'neutral' };
        }
        return { text: `Below TVC (-$${Math.abs(c.probe.decision.netAdvantageOfOperating).toFixed(0)})`, tone: 'negative' };
      },
    },
  ],
  presets: [
    {
      id: 'perfect-profit',
      label: 'Profitable price-taker',
      tag: 'P > ATC',
      params: {
        marketRegime: 0,
        marketPrice: 90,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 84,
      },
      intuitionNote:
        'When market price clears minimum average total cost, equating P = SMC on the rising branch earns positive economic profit.',
    },
    {
      id: 'sr-operate-lr-exit',
      label: 'SR operate, LR exit band',
      tag: 'AVC ≤ P < ATC',
      params: {
        marketRegime: 0,
        marketPrice: 52,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 66,
      },
      intuitionNote:
        'Total revenue covers variable costs with cash left over toward fixed costs, so staying open loses less than shutting down today.',
    },
    {
      id: 'sr-shutdown',
      label: 'Short-run shutdown',
      tag: 'P < AVC',
      params: {
        marketRegime: 0,
        marketPrice: 38,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 50,
      },
      intuitionNote:
        'Every unit sold fails to cover its own variable cost, pushing losses past sunk fixed cost and forcing Q* = 0 immediately.',
    },
    {
      id: 'imperfect-pricing',
      label: 'Imperfect competition',
      tag: 'MR < P',
      params: {
        marketRegime: 1,
        demandIntercept: 150,
        demandSlope: 0.8,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 63,
      },
      intuitionNote:
        'A downward-sloping demand curve forces marginal revenue below price, creating a wedge between P* and marginal cost at the optimum.',
    },
  ],
  storySteps: [
    {
      id: 'step-mr-mc',
      stepIndex: 1,
      title: 'Profit peaks where marginal revenue hits rising marginal cost',
      body: 'As long as an extra unit adds more revenue than cost, expanding output raises profit. Under price-taking competition, the horizontal price line crosses SMC in the positive-profit zone above breakeven.',
      params: {
        marketRegime: 0,
        marketPrice: 90,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 84,
      },
      highlightVarKey: 'price',
    },
    {
      id: 'step-loss-band',
      stepIndex: 2,
      title: 'Covering variable cost justifies operating at a loss',
      body: 'Fixed costs are already sunk in the short run. Whenever price lands between minimum AVC and minimum ATC, producing defrays part of TFC so the operating loss stays smaller than shutting down.',
      params: {
        marketRegime: 0,
        marketPrice: 52,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 66,
      },
      highlightVarKey: 'tfc',
    },
    {
      id: 'step-shutdown',
      stepIndex: 3,
      title: 'Below minimum AVC, shutting down caps the loss at TFC',
      body: 'Once price drops below average variable cost, every additional unit worsens the deficit. Halting production immediately limits the short-run loss to fixed costs alone until exit in the long run.',
      params: {
        marketRegime: 0,
        marketPrice: 38,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 50,
      },
      highlightVarKey: 'v2',
    },
    {
      id: 'step-lrac',
      stepIndex: 4,
      title: 'The long-run envelope wraps every plant scale',
      body: 'In the long run all inputs adjust, so firms move across short-run plant curves. Unit cost falls through economies of scale, bottoms at minimum efficient scale, and rises under diseconomies.',
      params: {
        marketRegime: 2,
        tfc: 1000,
        v1: 80,
        v2: 1.2,
        v3: 0.01,
        probeQ: 70,
      },
      highlightVarKey: 'probeQ',
    },
  ],
  compute: (params) => computeFirmCostBreakeven(params),
};
