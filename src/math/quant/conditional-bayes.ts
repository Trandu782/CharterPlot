export interface ConditionalBayesParams {
  [key: string]: number;
  /** 0: Bayesian Updating Flow, 1: 3-Period Additive Binomial Tree */
  viewModeTab: number;
  prior1: number;
  prior2: number;
  prior3: number;
  like1: number;
  like2: number;
  like3: number;
  initialPrice: number;
  priceStep: number;
  upProb: number;
  /** 0: t=0 Root, 1: t=1 U, 2: t=1 D, 3: t=2 UU, 4: t=2 UD, 5: t=2 DD */
  selectedNode: number;
}

export const DEFAULT_CONDITIONAL_BAYES_PARAMS: ConditionalBayesParams = {
  viewModeTab: 0,
  prior1: 0.45,
  prior2: 0.3,
  prior3: 0.25,
  like1: 0.75,
  like2: 0.2,
  like3: 0.05,
  initialPrice: 100,
  priceStep: 10,
  upProb: 0.6,
  selectedNode: 0,
};

export interface BayesStateRow {
  index: number;
  id: 'exceed' | 'meet' | 'fall-short';
  label: string;
  shortLabel: string;
  colorRole: 'accent' | 'series-b' | 'series-a';
  rawPrior: number;
  prior: number;
  likelihood: number;
  joint: number;
  complement: number;
  posterior: number;
  bayesFactor: number;
  shift: number;
}

export interface BayesianUpdateResult {
  states: [BayesStateRow, BayesStateRow, BayesStateRow];
  rawPriorSum: number;
  priorsAutoNormalized: boolean;
  totalProbB: number;
  totalProbNotB: number;
  isZeroLikelihood: boolean;
  posteriorSum: number;
}

export interface TreeNode {
  /** 0: t=0, 1: t=1 U, 2: t=1 D, 3: t=2 UU, 4: t=2 UD, 5: t=2 DD, 6..9: t=3 */
  id: number;
  t: number;
  upCount: number;
  label: string;
  pathLabel: string;
  price: number;
  probFromRoot: number;
  condProbFromSelected: number;
  conditionalExpectation: number;
  conditionalSecondMoment: number;
  conditionalVariance: number;
  conditionalStdDev: number;
  isSelected: boolean;
  isReachable: boolean;
  isClickable: boolean;
}

export interface TreeEdge {
  fromId: number;
  toId: number;
  direction: 'up' | 'down';
  prob: number;
  isReachable: boolean;
}

export interface BinomialTreeResult {
  nodes: TreeNode[];
  edges: TreeEdge[];
  selectedNodeId: number;
  selectedNode: TreeNode;
  unconditionalExpectation: number;
  unconditionalVariance: number;
  unconditionalStdDev: number;
  varianceReductionPct: number;
  lawOfTotalExpectationT1: number;
  lawOfTotalExpectationT2: number;
  lawOfTotalExpectationT3: number;
  initialPrice: number;
  priceStep: number;
  upProb: number;
  downProb: number;
}

export interface ConditionalBayesResult {
  viewModeTab: 0 | 1;
  bayes: BayesianUpdateResult;
  tree: BinomialTreeResult;
}

const STATE_META: Array<{
  id: 'exceed' | 'meet' | 'fall-short';
  label: string;
  shortLabel: string;
  colorRole: 'accent' | 'series-b' | 'series-a';
}> = [
  { id: 'exceed', label: 'Exceed', shortLabel: 'A₁', colorRole: 'accent' },
  { id: 'meet', label: 'Meet', shortLabel: 'A₂', colorRole: 'series-b' },
  { id: 'fall-short', label: 'Fall short', shortLabel: 'A₃', colorRole: 'series-a' },
];

const NODE_COORDS: Array<{ id: number; t: number; upCount: number; pathLabel: string }> = [
  { id: 0, t: 0, upCount: 0, pathLabel: 'Root' },
  { id: 1, t: 1, upCount: 1, pathLabel: 'U' },
  { id: 2, t: 1, upCount: 0, pathLabel: 'D' },
  { id: 3, t: 2, upCount: 2, pathLabel: 'UU' },
  { id: 4, t: 2, upCount: 1, pathLabel: 'UD' },
  { id: 5, t: 2, upCount: 0, pathLabel: 'DD' },
  { id: 6, t: 3, upCount: 3, pathLabel: 'UUU' },
  { id: 7, t: 3, upCount: 2, pathLabel: 'UUD' },
  { id: 8, t: 3, upCount: 1, pathLabel: 'UDD' },
  { id: 9, t: 3, upCount: 0, pathLabel: 'DDD' },
];

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function binomialCoeff(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let result = 1;
  const effK = Math.min(k, n - k);
  for (let i = 1; i <= effK; i += 1) {
    result = (result * (n - effK + i)) / i;
  }
  return result;
}

function nodeIdFromTU(t: number, upCount: number): number {
  const startId = (t * (t + 1)) / 2;
  return startId + (t - upCount);
}

export function computeBayesianUpdate(
  rawPriors: [number, number, number],
  rawLikelihoods: [number, number, number],
): BayesianUpdateResult {
  const safeRawPriors: [number, number, number] = [
    Math.max(0, sanitizeFinite(rawPriors[0], DEFAULT_CONDITIONAL_BAYES_PARAMS.prior1)),
    Math.max(0, sanitizeFinite(rawPriors[1], DEFAULT_CONDITIONAL_BAYES_PARAMS.prior2)),
    Math.max(0, sanitizeFinite(rawPriors[2], DEFAULT_CONDITIONAL_BAYES_PARAMS.prior3)),
  ];

  const rawPriorSum = safeRawPriors[0] + safeRawPriors[1] + safeRawPriors[2];
  const priorsAutoNormalized = Math.abs(rawPriorSum - 1) > 1e-6;
  const normalizedPriors: [number, number, number] =
    rawPriorSum > 0
      ? [
          safeRawPriors[0] / rawPriorSum,
          safeRawPriors[1] / rawPriorSum,
          safeRawPriors[2] / rawPriorSum,
        ]
      : [1 / 3, 1 / 3, 1 / 3];

  const safeLikes: [number, number, number] = [
    clamp(sanitizeFinite(rawLikelihoods[0], DEFAULT_CONDITIONAL_BAYES_PARAMS.like1), 0, 1),
    clamp(sanitizeFinite(rawLikelihoods[1], DEFAULT_CONDITIONAL_BAYES_PARAMS.like2), 0, 1),
    clamp(sanitizeFinite(rawLikelihoods[2], DEFAULT_CONDITIONAL_BAYES_PARAMS.like3), 0, 1),
  ];

  const joints: [number, number, number] = [
    normalizedPriors[0] * safeLikes[0],
    normalizedPriors[1] * safeLikes[1],
    normalizedPriors[2] * safeLikes[2],
  ];

  const totalProbB = joints[0] + joints[1] + joints[2];
  const isZeroLikelihood = totalProbB <= 1e-12;
  const totalProbNotB = Math.max(0, 1 - totalProbB);

  const states = [0, 1, 2].map((idx): BayesStateRow => {
    const meta = STATE_META[idx]!;
    const prior = normalizedPriors[idx]!;
    const likelihood = safeLikes[idx]!;
    const joint = joints[idx]!;
    const complement = Math.max(0, prior - joint);
    const posterior = isZeroLikelihood ? 0 : joint / totalProbB;
    const bayesFactor = isZeroLikelihood ? 0 : likelihood / totalProbB;
    const shift = isZeroLikelihood ? 0 : posterior - prior;

    return {
      index: idx,
      id: meta.id,
      label: meta.label,
      shortLabel: meta.shortLabel,
      colorRole: meta.colorRole,
      rawPrior: safeRawPriors[idx]!,
      prior,
      likelihood,
      joint,
      complement,
      posterior,
      bayesFactor,
      shift,
    };
  }) as [BayesStateRow, BayesStateRow, BayesStateRow];

  const posteriorSum = states[0].posterior + states[1].posterior + states[2].posterior;

  return {
    states,
    rawPriorSum,
    priorsAutoNormalized,
    totalProbB,
    totalProbNotB,
    isZeroLikelihood,
    posteriorSum,
  };
}

export function computeAdditiveBinomialTree(
  rawInitialPrice: number,
  rawPriceStep: number,
  rawUpProb: number,
  rawSelectedNode: number,
): BinomialTreeResult {
  const initialPrice = Math.max(
    0,
    sanitizeFinite(rawInitialPrice, DEFAULT_CONDITIONAL_BAYES_PARAMS.initialPrice),
  );
  const priceStep = Math.max(
    0,
    sanitizeFinite(rawPriceStep, DEFAULT_CONDITIONAL_BAYES_PARAMS.priceStep),
  );
  const upProb = clamp(
    sanitizeFinite(rawUpProb, DEFAULT_CONDITIONAL_BAYES_PARAMS.upProb),
    0,
    1,
  );
  const downProb = 1 - upProb;

  const selectedNodeId = clamp(
    Math.round(sanitizeFinite(rawSelectedNode, DEFAULT_CONDITIONAL_BAYES_PARAMS.selectedNode)),
    0,
    5,
  );
  const selCoord = NODE_COORDS[selectedNodeId]!;

  const horizon = 3;

  const nodes: TreeNode[] = NODE_COORDS.map(({ id, t, upCount, pathLabel }) => {
    const netMoves = 2 * upCount - t;
    const price = initialPrice + netMoves * priceStep;
    const probFromRoot =
      binomialCoeff(t, upCount) * Math.pow(upProb, upCount) * Math.pow(downProb, t - upCount);

    const remainingSteps = horizon - t;
    let conditionalExpectation = 0;
    let conditionalSecondMoment = 0;

    for (let uRem = 0; uRem <= remainingSteps; uRem += 1) {
      const pRem =
        binomialCoeff(remainingSteps, uRem) *
        Math.pow(upProb, uRem) *
        Math.pow(downProb, remainingSteps - uRem);
      const terminalPrice = price + (2 * uRem - remainingSteps) * priceStep;
      conditionalExpectation += pRem * terminalPrice;
      conditionalSecondMoment += pRem * terminalPrice * terminalPrice;
    }

    const conditionalVariance = Math.max(
      0,
      conditionalSecondMoment - conditionalExpectation * conditionalExpectation,
    );
    const conditionalStdDev = Math.sqrt(conditionalVariance);

    const dt = t - selCoord.t;
    const du = upCount - selCoord.upCount;
    const isReachable = dt >= 0 && du >= 0 && du <= dt;
    const condProbFromSelected = isReachable
      ? binomialCoeff(dt, du) * Math.pow(upProb, du) * Math.pow(downProb, dt - du)
      : 0;

    return {
      id,
      t,
      upCount,
      label: `P${t} = ${price.toFixed(0)}`,
      pathLabel,
      price,
      probFromRoot,
      condProbFromSelected,
      conditionalExpectation,
      conditionalSecondMoment,
      conditionalVariance,
      conditionalStdDev,
      isSelected: id === selectedNodeId,
      isReachable,
      isClickable: t < horizon,
    };
  });

  const nodeMap = new Map<number, TreeNode>(nodes.map((n) => [n.id, n]));
  const edges: TreeEdge[] = [];

  for (const coord of NODE_COORDS) {
    if (coord.t >= horizon) continue;
    const upTargetId = nodeIdFromTU(coord.t + 1, coord.upCount + 1);
    const downTargetId = nodeIdFromTU(coord.t + 1, coord.upCount);
    const fromNode = nodeMap.get(coord.id)!;
    const upNode = nodeMap.get(upTargetId)!;
    const downNode = nodeMap.get(downTargetId)!;

    edges.push({
      fromId: coord.id,
      toId: upTargetId,
      direction: 'up',
      prob: upProb,
      isReachable: fromNode.isReachable && upNode.isReachable,
    });
    edges.push({
      fromId: coord.id,
      toId: downTargetId,
      direction: 'down',
      prob: downProb,
      isReachable: fromNode.isReachable && downNode.isReachable,
    });
  }

  const root = nodes[0]!;
  const selectedNode = nodeMap.get(selectedNodeId) ?? root;
  const unconditionalExpectation = root.conditionalExpectation;
  const unconditionalVariance = root.conditionalVariance;
  const unconditionalStdDev = root.conditionalStdDev;
  const varianceReductionPct =
    unconditionalVariance > 0
      ? Math.max(0, 1 - selectedNode.conditionalVariance / unconditionalVariance)
      : 0;

  const lawOfTotalExpectationT1 = nodes
    .filter((n) => n.t === 1)
    .reduce((sum, n) => sum + n.conditionalExpectation * n.probFromRoot, 0);
  const lawOfTotalExpectationT2 = nodes
    .filter((n) => n.t === 2)
    .reduce((sum, n) => sum + n.conditionalExpectation * n.probFromRoot, 0);
  const lawOfTotalExpectationT3 = nodes
    .filter((n) => n.t === 3)
    .reduce((sum, n) => sum + n.price * n.probFromRoot, 0);

  return {
    nodes,
    edges,
    selectedNodeId,
    selectedNode,
    unconditionalExpectation,
    unconditionalVariance,
    unconditionalStdDev,
    varianceReductionPct,
    lawOfTotalExpectationT1,
    lawOfTotalExpectationT2,
    lawOfTotalExpectationT3,
    initialPrice,
    priceStep,
    upProb,
    downProb,
  };
}

export function computeConditionalBayes(
  params: ConditionalBayesParams,
): ConditionalBayesResult {
  const viewModeTab: 0 | 1 =
    Math.round(sanitizeFinite(params.viewModeTab, DEFAULT_CONDITIONAL_BAYES_PARAMS.viewModeTab)) ===
    1
      ? 1
      : 0;

  const bayes = computeBayesianUpdate(
    [params.prior1, params.prior2, params.prior3],
    [params.like1, params.like2, params.like3],
  );

  const tree = computeAdditiveBinomialTree(
    params.initialPrice,
    params.priceStep,
    params.upProb,
    params.selectedNode,
  );

  return {
    viewModeTab,
    bayes,
    tree,
  };
}
