import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
  computeCournotOligopoly,
  type CournotOligopolyOutput,
  type CournotOligopolyParams,
} from '@/math/economics/cournot-oligopoly';

function fmtQty(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.abs(value - Math.round(value)) < 0.05
    ? Math.round(value).toFixed(0)
    : value.toFixed(1);
}

function fmtMoney(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('en-US');
}

function fmtStrategy(choice: 'low' | 'high'): string {
  return choice === 'high' ? 'High' : 'Low';
}

export const cournotOligopolyDefinition: VisualizerDefinition<
  CournotOligopolyParams,
  CournotOligopolyOutput
> = {
  id: 'ec-cournot-oligopoly-equilibrium',
  slug: 'cournot-oligopoly-equilibrium',
  schemaVersion: 1,
  title: 'Oligopoly equilibrium: Cournot, Stackelberg and Nash 2×2',
  subtitle:
    'Trace simultaneous Cournot reaction curves, N-firm convergence toward marginal-cost pricing, sequential Stackelberg leadership, and 2×2 collusion incentives.',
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
      'Cournot duopoly equilibrium',
      'oligopoly reaction functions',
      'Stackelberg first-mover advantage',
      'Nash equilibrium payoff matrix',
      'collusion and cheating incentives',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'modelMode',
      label: 'Oligopoly model',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_COURNOT_OLIGOPOLY_PARAMS.modelMode,
      options: [
        { value: 0, label: 'Cournot' },
        { value: 1, label: 'Stackelberg' },
        { value: 2, label: 'Nash 2×2' },
      ],
      group: 'Game structure',
    },
    {
      id: 'numFirms',
      label: 'Number of firms',
      symbolLatex: 'N',
      varKey: 'n',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 20,
      step: 1,
      defaultValue: DEFAULT_COURNOT_OLIGOPOLY_PARAMS.numFirms,
      group: 'Game structure',
    },
    {
      id: 'demandIntercept',
      label: 'Demand choke price',
      symbolLatex: 'a',
      varKey: 'a',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 1000,
      step: 10,
      defaultValue: DEFAULT_COURNOT_OLIGOPOLY_PARAMS.demandIntercept,
      group: 'Market demand & cost',
    },
    {
      id: 'demandSlope',
      label: 'Demand slope',
      symbolLatex: 'b',
      varKey: 'b',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0.25,
      max: 5.0,
      step: 0.25,
      defaultValue: DEFAULT_COURNOT_OLIGOPOLY_PARAMS.demandSlope,
      group: 'Market demand & cost',
    },
    {
      id: 'marginalCost',
      label: 'Marginal cost',
      symbolLatex: 'MC',
      varKey: 'mc',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 400,
      step: 5,
      defaultValue: DEFAULT_COURNOT_OLIGOPOLY_PARAMS.marginalCost,
      dynamicBounds: (current) => ({
        max: Math.max(0, Math.min(400, current.demandIntercept - 10)),
        reason:
          'Positive market trade requires marginal cost strictly below the demand intercept (MC ≤ a − 10).',
      }),
      group: 'Market demand & cost',
    },
    {
      id: 'nashBatcoCheat',
      label: 'BatCo cheat payoff (H, L)',
      symbolLatex: '\\pi_{B,\\text{HL}}',
      varKey: 'cheat',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 200,
      max: 500,
      step: 10,
      defaultValue: DEFAULT_COURNOT_OLIGOPOLY_PARAMS.nashBatcoCheat,
      group: 'Nash 2×2 payoffs',
    },
    {
      id: 'nashArccoCoop',
      label: 'ArcCo coop payoff (H, H)',
      symbolLatex: '\\pi_{A,\\text{HH}}',
      varKey: 'coop',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 250,
      max: 700,
      step: 10,
      defaultValue: DEFAULT_COURNOT_OLIGOPOLY_PARAMS.nashArccoCoop,
      group: 'Nash 2×2 payoffs',
    },
  ],
  formulas: [
    {
      id: 'cournot-equilibrium',
      title: 'Symmetric N-firm Cournot equilibrium',
      symbolicLatex:
        'q_i^* = \\frac{\\htmlData{var=a}{a} - \\htmlData{var=mc}{MC}}{\\htmlData{var=b}{b}(\\htmlData{var=n}{N} + 1)}, \\quad P_{\\text{Cournot}} = \\frac{\\htmlData{var=a}{a} + \\htmlData{var=n}{N}\\cdot \\htmlData{var=mc}{MC}}{\\htmlData{var=n}{N} + 1}',
      substitutedLatex: (_params, out) => {
        const a = out.demandIntercept.toFixed(0);
        const mc = out.marginalCost.toFixed(0);
        const b = out.demandSlope.toFixed(2);
        const n = out.numFirms.toFixed(0);
        const qi = fmtQty(out.cournot.perFirmQty);
        const qTot = fmtQty(out.cournot.totalQty);
        const p = out.cournot.price.toFixed(2);
        return `q_i^* = \\frac{${a} - ${mc}}{${b}(${n} + 1)} = ${qi}, \\quad Q^* = ${qTot}, \\quad P^* = \\$${p}`;
      },
      linkedVars: [
        {
          varKey: 'a',
          label: 'a',
          meaning: 'Demand choke price',
          colorRole: 'accent',
        },
        {
          varKey: 'b',
          label: 'b',
          meaning: 'Inverse demand slope',
          colorRole: 'neutral',
        },
        {
          varKey: 'mc',
          label: 'MC',
          meaning: 'Constant marginal cost',
          colorRole: 'series-b',
        },
        {
          varKey: 'n',
          label: 'N',
          meaning: 'Symmetric rival firms',
          colorRole: 'series-a',
        },
      ],
    },
    {
      id: 'stackelberg-and-nash',
      title: 'Stackelberg sequential split & Nash collusion transfer',
      symbolicLatex:
        'q_L^* = \\frac{\\htmlData{var=a}{a} - \\htmlData{var=mc}{MC}}{2\\htmlData{var=b}{b}}, \\quad q_F^* = \\frac{q_L^*}{2}, \\quad \\Delta\\Pi_{\\text{coop}} = (\\htmlData{var=coop}{\\pi_{A,\\text{HH}}} + 300) - (300 + \\htmlData{var=cheat}{\\pi_{B,\\text{HL}}})',
      substitutedLatex: (_params, out) => {
        const qL = fmtQty(out.stackelberg.leaderQty);
        const qF = fmtQty(out.stackelberg.followerQty);
        const pS = out.stackelberg.price.toFixed(2);
        const coopJoint = out.nash.cellById.highHigh.jointProfit.toFixed(0);
        const hlJoint = out.nash.cellById.highLow.jointProfit.toFixed(0);
        const transfer = out.nash.minSidePayment.toFixed(0);
        return `q_L^* = ${qL}, \\; q_F^* = ${qF}, \\; P_S = \\$${pS} \\;\\mid\\; \\Pi_{HH} = \\$${coopJoint}\\text{ vs }\\$${hlJoint}, \\; T_{\\min} = \\$${transfer}`;
      },
      linkedVars: [
        {
          varKey: 'cheat',
          label: 'π_B(H,L)',
          meaning: 'BatCo cheating payoff',
          colorRole: 'series-b',
        },
        {
          varKey: 'coop',
          label: 'π_A(H,H)',
          meaning: 'ArcCo cooperative payoff',
          colorRole: 'series-a',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'equilibrium-price',
      label: 'Equilibrium price (P*)',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.activePrice,
      getDeltaLabel: (out) => {
        const markup = out.activePrice - out.marginalCost;
        const regime =
          out.modelMode === 1
            ? 'Stackelberg'
            : `Cournot N=${out.numFirms}`;
        return {
          text: `+$${markup.toFixed(0)} over MC · ${regime}`,
          tone: markup > 0.5 ? 'neutral' : 'positive',
        };
      },
    },
    {
      id: 'industry-output',
      label: 'Industry output (Q*)',
      format: 'decimal',
      precision: 1,
      getValue: (out) => out.activeTotalQty,
      getDeltaLabel: (out) => {
        const shareOfComp =
          out.competition.totalQty > 1e-6
            ? (out.activeTotalQty / out.competition.totalQty) * 100
            : 0;
        return {
          text: `${shareOfComp.toFixed(1)}% of competitive Q_C (${fmtQty(out.competition.totalQty)})`,
          tone: shareOfComp >= 75 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'firm1-profit',
      label: 'Firm 1 profit (π₁*)',
      format: 'currency',
      precision: 0,
      getValue: (out) => out.activeFirm1Profit,
      getDeltaLabel: (out) => {
        if (out.modelMode === 1) {
          const pct = out.stackelberg.leaderAdvantagePct * 100;
          return {
            text: `Follower $${fmtMoney(out.stackelberg.followerProfit)} · +${pct.toFixed(1)}% vs Cournot`,
            tone: 'positive',
          };
        }
        if (out.modelMode === 2 && out.nash.primaryNash) {
          const ne = out.nash.primaryNash;
          return {
            text: `Nash (${fmtStrategy(ne.rowStrategy)}, ${fmtStrategy(ne.colStrategy)}) · BatCo $${ne.colPayoff.toFixed(0)}`,
            tone: 'neutral',
          };
        }
        return {
          text: `Industry $${fmtMoney(out.cournot.totalProfit)} · q₁ ${fmtQty(out.cournot.perFirmQty)}`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'collusion-transfer',
      label: 'Min collusion transfer (T_min)',
      format: 'currency',
      precision: 0,
      getValue: (out) => out.nash.minSidePayment,
      getDeltaLabel: (out) => {
        if (out.nash.collusionSelfEnforcing) {
          return {
            text: 'Self-enforcing (High, High) Nash',
            tone: 'positive',
          };
        }
        if (out.nash.sidePaymentFeasible) {
          return {
            text: `Feasible up to $${out.nash.maxFeasibleSidePayment.toFixed(0)} · Joint $${out.nash.jointOptimumProfit.toFixed(0)}`,
            tone: 'positive',
          };
        }
        return {
          text: 'Infeasible · Cheating blocks transfer',
          tone: 'negative',
        };
      },
    },
  ],
  presets: [
    {
      id: 'cournot-duopoly-baseline',
      label: 'Cournot duopoly (N = 2)',
      tag: 'N = 2 · P = $170',
      params: {
        modelMode: 0,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 30,
        numFirms: 2,
        nashBatcoCheat: 350,
        nashArccoCoop: 500,
      },
      intuitionNote:
        'Symmetric duopolists each supply 140 units at $170, landing strictly between monopoly restraint ($240) and marginal-cost competition ($30).',
    },
    {
      id: 'single-firm-monopoly',
      label: 'Single-firm monopoly',
      tag: 'N = 1 · P = $240',
      params: {
        modelMode: 0,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 30,
        numFirms: 1,
      },
      intuitionNote:
        'Setting N = 1 collapses Cournot directly to monopoly: output halves relative to competition (210 vs. 420) and total economic profit peaks at $44,100.',
    },
    {
      id: 'near-competitive-entry',
      label: 'Near-competitive entry',
      tag: 'N = 15 · P → MC',
      params: {
        modelMode: 0,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 30,
        numFirms: 15,
      },
      intuitionNote:
        'Expanding to 15 symmetric rivals drives industry output to 93.8% of the competitive benchmark and squeezes price down to $56.25.',
    },
    {
      id: 'stackelberg-first-mover',
      label: 'Stackelberg leader advantage',
      tag: 'Sequential · q_L = 2q_F',
      params: {
        modelMode: 1,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 30,
        numFirms: 2,
      },
      intuitionNote:
        'Committing first lets the leader produce the full monopoly quantity (210), forcing the follower down its reaction curve to 105 and capturing twice the follower profit.',
    },
    {
      id: 'nash-2x2-pricing-game',
      label: 'Nash 2×2 pricing game',
      tag: 'Pure NE · T = $51',
      params: {
        modelMode: 2,
        nashBatcoCheat: 350,
        nashArccoCoop: 500,
      },
      intuitionNote:
        'Independent best responses lock in (High, Low) with joint profit $650; sustaining the $800 cooperative cell requires ArcCo to transfer at least $51 to BatCo.',
    },
  ],
  storySteps: [
    {
      id: 'step-cournot-intersection',
      stepIndex: 1,
      title: 'Simultaneous best responses cross at the Cournot Nash point',
      body: 'Each firm chooses output assuming its rival holds quantity fixed, tracing downward-sloping reaction lines R₁(q₂) and R₂(q₁). Where the two lines cross at (140, 140), neither firm can raise profit by unilaterally expanding or cutting output.',
      params: {
        modelMode: 0,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 30,
        numFirms: 2,
      },
      highlightVarKey: 'a',
    },
    {
      id: 'step-n-convergence',
      stepIndex: 2,
      title: 'Adding rivals marches Cournot down the demand curve to MC',
      body: 'As N climbs from 1 toward 20, each firm internalizes a smaller slice of the price drop caused by extra supply. Total quantity expands toward Q_C = (a − MC)/b while price converges smoothly toward marginal cost, motivating antitrust oversight.',
      params: {
        modelMode: 0,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 30,
        numFirms: 12,
      },
      highlightVarKey: 'n',
    },
    {
      id: 'step-mc-shock',
      stepIndex: 3,
      title: 'Higher marginal cost compresses tradable surplus across every regime',
      body: 'Lifting MC shrinks the spread (a − MC) that scales every equilibrium quantity linearly and every profit quadratically. Notice how both reaction lines shift inward toward the origin while equilibrium prices rise.',
      params: {
        modelMode: 0,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 150,
        numFirms: 2,
      },
      highlightVarKey: 'mc',
    },
    {
      id: 'step-stackelberg',
      stepIndex: 4,
      title: 'First-mover commitment shifts equilibrium along the follower curve',
      body: 'When Firm 1 moves first and Firm 2 reacts optimally along R₂(q₁), the leader expands from 140 to 210 and pushes the follower back to 105. Industry output rises to 315 and market price falls to $135, yet leader profit climbs above Cournot.',
      params: {
        modelMode: 1,
        demandIntercept: 450,
        demandSlope: 1.0,
        marginalCost: 30,
        numFirms: 2,
      },
      highlightVarKey: 'b',
    },
    {
      id: 'step-nash-collusion',
      stepIndex: 5,
      title: 'Cheating temptation breaks collusion unless side-payments bind',
      body: 'In the 2×2 pricing game, BatCo gains $50 by undercutting to Low when ArcCo prices High, trapping both firms at ($300, $350) instead of ($500, $300). Only a transfer strictly above $50 or a lower cheating payoff sustains the joint-profit peak.',
      params: {
        modelMode: 2,
        nashBatcoCheat: 350,
        nashArccoCoop: 500,
      },
      highlightVarKey: 'cheat',
    },
  ],
  compute: (params) => computeCournotOligopoly(params),
};
