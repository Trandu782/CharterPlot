export type RealOptionsTreePreset = 0 | 1;

export interface RealOptionsParams {
  [key: string]: number;
  /** 0 = Gerhardt Abandonment/Redeploy (Ex 9), 1 = ScolarCorp Research/Upgrade (QS 2) */
  treePreset: number;
  /** Initial capital outlay CF_0 (<= 0) */
  initialOutlay: number;
  /** Required rate of return r in [0, 0.35] */
  discountRate: number;
  /** Stage-1 primary branch probability p_succ in [0, 1] */
  probSuccess: number;
  /** Stage-1 primary terminal branch cash flow CF_{1,succ} */
  stage1SuccessCashFlow: number;
  /** Stage-2 conditional probability of alternative product / upgrade success */
  probAltGivenFail: number;
  /** Stage-2 conditional probability of facility / post-upgrade sale */
  probSaleGivenFail: number;
  /** Stage-2 alternative product / upgrade success cash flow CF_{2,alt} */
  stage2AltCashFlow: number;
  /** Stage-2 facility / post-upgrade sale cash flow CF_{2,sale} */
  stage2SaleCashFlow: number;
  /** Upfront incremental cost of embedding the real option C_opt >= 0 */
  optionCost: number;
}

export const DEFAULT_REAL_OPTIONS_PARAMS: RealOptionsParams = {
  treePreset: 0,
  initialOutlay: -500,
  discountRate: 0.1,
  probSuccess: 0.6,
  stage1SuccessCashFlow: 750,
  probAltGivenFail: 0.3,
  probSaleGivenFail: 0.3,
  stage2AltCashFlow: 600,
  stage2SaleCashFlow: 400,
  optionCost: 0,
};

export const SCOLARCORP_REAL_OPTIONS_PARAMS: RealOptionsParams = {
  treePreset: 1,
  initialOutlay: -30,
  discountRate: 0.075,
  probSuccess: 0.3,
  stage1SuccessCashFlow: 90,
  probAltGivenFail: 0.5,
  probSaleGivenFail: 0.1,
  stage2AltCashFlow: 200,
  stage2SaleCashFlow: 100,
  optionCost: 0,
};

export type TreeBranchRole = 'positive' | 'accent' | 'secondary' | 'muted' | 'negative';

export interface RealOptionsStage1Node {
  id: 's1-primary' | 's1-continue';
  label: string;
  prob: number;
  cashFlow: number;
  isTerminal: boolean;
  /** Conditional PV at t=0 of future cash flows along this subtree */
  conditionalPv: number;
  /** Unconditional expected PV contribution at t=0 */
  weightedPv: number;
  role: TreeBranchRole;
}

export interface RealOptionsTerminalBranch {
  id: 's1-success' | 's2-alt' | 's2-sale' | 's2-abandon';
  label: string;
  stage: 1 | 2;
  /** Conditional probability at this branch's final split */
  conditionalProb: number;
  /** Joint unconditional probability from t=0 (sums strictly to 1.0 across all 4 leaves) */
  jointProb: number;
  stage1CashFlow: number;
  stage2CashFlow: number;
  /** Conditional PV at t=0 of this leaf path's future cash flows (t=1 and t=2) */
  branchPv: number;
  /** Joint probability-weighted PV contribution to Project NPV */
  weightedPv: number;
  role: TreeBranchRole;
}

export interface RealOptionsValueBridgeItem {
  id: 'static-npv' | 'option-cost' | 'option-value' | 'project-npv';
  label: string;
  value: number;
  displaySign: 'signed' | 'minus' | 'plus' | 'total';
  tone: 'positive' | 'negative' | 'accent' | 'neutral';
}

export interface RealOptionsNpvGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
  maxVal: number;
}

export interface RealOptionsOutput {
  treePreset: RealOptionsTreePreset;
  presetName: string;
  presetSubtitle: string;
  initialOutlay: number;
  discountRate: number;
  probSuccess: number;
  probFail: number;
  probAltGivenFail: number;
  probSaleGivenFail: number;
  probAbandonGivenFail: number;
  simplexClamped: boolean;
  stage1SuccessCashFlow: number;
  stage1ContinueCashFlow: number;
  stage2AltCashFlow: number;
  stage2SaleCashFlow: number;
  stage2ResidualCashFlow: number;
  optionCost: number;
  stage1Nodes: [RealOptionsStage1Node, RealOptionsStage1Node];
  terminalBranches: [
    RealOptionsTerminalBranch,
    RealOptionsTerminalBranch,
    RealOptionsTerminalBranch,
    RealOptionsTerminalBranch,
  ];
  jointProbSum: number;
  expectedStage1CashFlow: number;
  expectedStage2CashFlow: number;
  pvStage1: number;
  pvStage2: number;
  npvWithoutOptions: number;
  optionValue: number;
  netOptionLift: number;
  projectNpv: number;
  decisionWithoutOptions: 'accept' | 'reject';
  decisionWithOptions: 'accept' | 'reject';
  optionsFlipDecision: boolean;
  /** Exact breakeven p_succ* in [0, 1] without options, or null if outside [0, 1] */
  breakevenProbWithoutOptions: number | null;
  /** Exact breakeven p_succ* in [0, 1] with options, or null if outside [0, 1] */
  breakevenProbWithOptions: number | null;
  valueBridge: RealOptionsValueBridgeItem[];
  npvGrid: RealOptionsNpvGrid;
}

interface PresetStructure {
  presetName: string;
  presetSubtitle: string;
  stage1PrimaryLabel: string;
  stage1ContinueLabel: string;
  stage2AltLabel: string;
  stage2SaleLabel: string;
  stage2ResidualLabel: string;
  stage1ContinueCashFlow: number;
  stage2ResidualCashFlow: number;
}

const PRESET_STRUCTURES: Record<RealOptionsTreePreset, PresetStructure> = {
  0: {
    presetName: 'Gerhardt Corp. (Ex 9)',
    presetSubtitle: 'Abandonment & redeployment flexibility',
    stage1PrimaryLabel: 'Launch succeeds',
    stage1ContinueLabel: 'Launch fails',
    stage2AltLabel: 'Alternative product',
    stage2SaleLabel: 'Facility sale',
    stage2ResidualLabel: 'Abandon project',
    stage1ContinueCashFlow: 0,
    stage2ResidualCashFlow: 0,
  },
  1: {
    presetName: 'ScolarCorp (QS 2)',
    presetSubtitle: 'Research & staged facility upgrade',
    stage1PrimaryLabel: 'Immediate plant sale',
    stage1ContinueLabel: 'Upgrade facility',
    stage2AltLabel: 'Upgrade succeeds',
    stage2SaleLabel: 'Post-upgrade sale',
    stage2ResidualLabel: 'Upgrade fails',
    stage1ContinueCashFlow: -55,
    stage2ResidualCashFlow: -80,
  },
};

function sanitizeFinite(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizePreset(raw: number | undefined): RealOptionsTreePreset {
  const rounded = Math.round(sanitizeFinite(raw, DEFAULT_REAL_OPTIONS_PARAMS.treePreset));
  return rounded === 1 ? 1 : 0;
}

interface SanitizedRealOptionsInputs {
  treePreset: RealOptionsTreePreset;
  initialOutlay: number;
  discountRate: number;
  probSuccess: number;
  probFail: number;
  probAltGivenFail: number;
  probSaleGivenFail: number;
  probAbandonGivenFail: number;
  simplexClamped: boolean;
  stage1SuccessCashFlow: number;
  stage1ContinueCashFlow: number;
  stage2AltCashFlow: number;
  stage2SaleCashFlow: number;
  stage2ResidualCashFlow: number;
  optionCost: number;
  structure: PresetStructure;
}

function sanitizeInputs(params: RealOptionsParams): SanitizedRealOptionsInputs {
  const treePreset = sanitizePreset(params.treePreset);
  const structure = PRESET_STRUCTURES[treePreset];

  const initialOutlay = Math.min(
    0,
    clamp(
      sanitizeFinite(params.initialOutlay, DEFAULT_REAL_OPTIONS_PARAMS.initialOutlay),
      -5000,
      0,
    ),
  );
  const discountRate = clamp(
    sanitizeFinite(params.discountRate, DEFAULT_REAL_OPTIONS_PARAMS.discountRate),
    0,
    0.35,
  );

  const rawProbSuccess = sanitizeFinite(
    params.probSuccess,
    DEFAULT_REAL_OPTIONS_PARAMS.probSuccess,
  );
  const probSuccess = clamp(rawProbSuccess, 0, 1);
  const probFail = Math.max(0, 1 - probSuccess);

  const rawAlt = sanitizeFinite(
    params.probAltGivenFail,
    DEFAULT_REAL_OPTIONS_PARAMS.probAltGivenFail,
  );
  const rawSale = sanitizeFinite(
    params.probSaleGivenFail,
    DEFAULT_REAL_OPTIONS_PARAMS.probSaleGivenFail,
  );

  const clampedAlt = clamp(rawAlt, 0, 1);
  const clampedSaleRaw = clamp(rawSale, 0, 1);
  const maxSale = Math.max(0, 1 - clampedAlt);
  const probSaleGivenFail = Math.min(clampedSaleRaw, maxSale);
  const probAltGivenFail = clampedAlt;
  const probAbandonGivenFail = Math.max(0, 1 - probAltGivenFail - probSaleGivenFail);

  const simplexClamped =
    Math.abs(rawProbSuccess - probSuccess) > 1e-9 ||
    Math.abs(rawAlt - probAltGivenFail) > 1e-9 ||
    Math.abs(rawSale - probSaleGivenFail) > 1e-9 ||
    rawAlt + rawSale > 1 + 1e-9;

  const stage1SuccessCashFlow = clamp(
    sanitizeFinite(
      params.stage1SuccessCashFlow,
      DEFAULT_REAL_OPTIONS_PARAMS.stage1SuccessCashFlow,
    ),
    0,
    5000,
  );
  const stage2AltCashFlow = clamp(
    sanitizeFinite(
      params.stage2AltCashFlow,
      DEFAULT_REAL_OPTIONS_PARAMS.stage2AltCashFlow,
    ),
    0,
    5000,
  );
  const stage2SaleCashFlow = clamp(
    sanitizeFinite(
      params.stage2SaleCashFlow,
      DEFAULT_REAL_OPTIONS_PARAMS.stage2SaleCashFlow,
    ),
    0,
    5000,
  );
  const optionCost = clamp(
    sanitizeFinite(params.optionCost, DEFAULT_REAL_OPTIONS_PARAMS.optionCost),
    0,
    2000,
  );

  return {
    treePreset,
    initialOutlay,
    discountRate,
    probSuccess,
    probFail,
    probAltGivenFail,
    probSaleGivenFail,
    probAbandonGivenFail,
    simplexClamped,
    stage1SuccessCashFlow,
    stage1ContinueCashFlow: structure.stage1ContinueCashFlow,
    stage2AltCashFlow,
    stage2SaleCashFlow,
    stage2ResidualCashFlow: structure.stage2ResidualCashFlow,
    optionCost,
    structure,
  };
}

function evaluateCoreProjectNpv(
  initialOutlay: number,
  optionCost: number,
  discountRate: number,
  probSuccess: number,
  stage1SuccessCashFlow: number,
  stage1ContinueCashFlow: number,
  expectedStage2ConditionalCashFlow: number,
): {
  npvWithoutOptions: number;
  optionValue: number;
  projectNpv: number;
  pvSuccessConditional: number;
  pvContinueConditional: number;
} {
  const d1 = Math.max(0.01, 1 + discountRate);
  const d2 = d1 * d1;
  const probFail = Math.max(0, 1 - probSuccess);

  const pvSuccessConditional = stage1SuccessCashFlow / d1;
  const pvContinueConditional =
    stage1ContinueCashFlow / d1 + expectedStage2ConditionalCashFlow / d2;

  const npvWithoutOptions = initialOutlay + probSuccess * pvSuccessConditional;
  const optionValue = probFail * pvContinueConditional;
  const projectNpv = npvWithoutOptions - optionCost + optionValue;

  return {
    npvWithoutOptions,
    optionValue,
    projectNpv,
    pvSuccessConditional,
    pvContinueConditional,
  };
}

function solveBreakevenProb(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return null;
  if (Math.abs(denominator) < 1e-9) return null;
  const root = numerator / denominator;
  if (!Number.isFinite(root) || root < -1e-9 || root > 1 + 1e-9) {
    return null;
  }
  return clamp(root, 0, 1);
}

/**
 * Solves CFA Volume 3 LM 5 Equation (4) for implied real option value:
 * Project NPV = NPV (without options) - Option cost + Option value
 * => Option value = Project NPV - NPV (without options) + Option cost
 */
export function solveOptionValueFromBridge(
  npvWithOption: number,
  npvWithoutOption: number,
  optionCost: number,
): number {
  const withOpt = sanitizeFinite(npvWithOption, 0);
  const withoutOpt = sanitizeFinite(npvWithoutOption, 0);
  const cost = sanitizeFinite(optionCost, 0);
  return withOpt - withoutOpt + cost;
}

let cachedRealOptionsNpvGrid: { key: string; grid: RealOptionsNpvGrid } | null = null;

/**
 * Evaluates Project NPV (with real options) across the 2D sensitivity surface
 * (probSuccess in [0, 1], discountRate in [0, 0.35]).
 */
export function computeRealOptionsNpvGrid(
  params: RealOptionsParams,
  gridSize = 30,
): RealOptionsNpvGrid {
  const clean = sanitizeInputs(params);
  const n = Math.max(2, Math.min(80, Math.round(sanitizeFinite(gridSize, 30))));

  const expectedStage2Cond =
    clean.probAltGivenFail * clean.stage2AltCashFlow +
    clean.probSaleGivenFail * clean.stage2SaleCashFlow +
    clean.probAbandonGivenFail * clean.stage2ResidualCashFlow;

  const cacheKey = `${clean.initialOutlay}|${clean.optionCost}|${clean.stage1SuccessCashFlow}|${clean.stage1ContinueCashFlow}|${expectedStage2Cond}|${n}`;
  if (cachedRealOptionsNpvGrid && cachedRealOptionsNpvGrid.key === cacheKey) {
    return cachedRealOptionsNpvGrid.grid;
  }

  const xValues: number[] = [];
  const yValues: number[] = [];

  for (let i = 0; i < n; i++) {
    xValues.push(i / (n - 1)); // probSuccess in [0, 1]
    yValues.push((0.35 * i) / (n - 1)); // discountRate in [0, 0.35]
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const r = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const p = xValues[xIdx]!;
      const { projectNpv } = evaluateCoreProjectNpv(
        clean.initialOutlay,
        clean.optionCost,
        r,
        p,
        clean.stage1SuccessCashFlow,
        clean.stage1ContinueCashFlow,
        expectedStage2Cond,
      );
      if (Number.isFinite(projectNpv)) {
        row.push(projectNpv);
        if (projectNpv < minVal) minVal = projectNpv;
        if (projectNpv > maxVal) maxVal = projectNpv;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = -100;
    maxVal = 100;
  } else if (maxVal - minVal < 1e-6) {
    maxVal = minVal + 1;
  }

  const grid: RealOptionsNpvGrid = {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
    maxVal,
  };
  cachedRealOptionsNpvGrid = { key: cacheKey, grid };
  return grid;
}

export function computeRealOptionsDecisionTree(
  params: RealOptionsParams,
): RealOptionsOutput {
  const clean = sanitizeInputs(params);
  const d1 = Math.max(0.01, 1 + clean.discountRate);
  const d2 = d1 * d1;

  const expectedStage2Cond =
    clean.probAltGivenFail * clean.stage2AltCashFlow +
    clean.probSaleGivenFail * clean.stage2SaleCashFlow +
    clean.probAbandonGivenFail * clean.stage2ResidualCashFlow;

  const {
    npvWithoutOptions,
    optionValue,
    projectNpv,
    pvSuccessConditional,
    pvContinueConditional,
  } = evaluateCoreProjectNpv(
    clean.initialOutlay,
    clean.optionCost,
    clean.discountRate,
    clean.probSuccess,
    clean.stage1SuccessCashFlow,
    clean.stage1ContinueCashFlow,
    expectedStage2Cond,
  );

  const jointSuccess = clean.probSuccess;
  const jointAlt = clean.probFail * clean.probAltGivenFail;
  const jointSale = clean.probFail * clean.probSaleGivenFail;
  const jointAbandon = clean.probFail * clean.probAbandonGivenFail;
  const jointProbSum = jointSuccess + jointAlt + jointSale + jointAbandon;

  const branchPvSuccess = clean.stage1SuccessCashFlow / d1;
  const branchPvAlt = clean.stage1ContinueCashFlow / d1 + clean.stage2AltCashFlow / d2;
  const branchPvSale = clean.stage1ContinueCashFlow / d1 + clean.stage2SaleCashFlow / d2;
  const branchPvAbandon =
    clean.stage1ContinueCashFlow / d1 + clean.stage2ResidualCashFlow / d2;

  const stage1Nodes: [RealOptionsStage1Node, RealOptionsStage1Node] = [
    {
      id: 's1-primary',
      label: clean.structure.stage1PrimaryLabel,
      prob: clean.probSuccess,
      cashFlow: clean.stage1SuccessCashFlow,
      isTerminal: true,
      conditionalPv: pvSuccessConditional,
      weightedPv: clean.probSuccess * pvSuccessConditional,
      role: 'positive',
    },
    {
      id: 's1-continue',
      label: clean.structure.stage1ContinueLabel,
      prob: clean.probFail,
      cashFlow: clean.stage1ContinueCashFlow,
      isTerminal: false,
      conditionalPv: pvContinueConditional,
      weightedPv: clean.probFail * pvContinueConditional,
      role: 'accent',
    },
  ];

  const terminalBranches: [
    RealOptionsTerminalBranch,
    RealOptionsTerminalBranch,
    RealOptionsTerminalBranch,
    RealOptionsTerminalBranch,
  ] = [
    {
      id: 's1-success',
      label: clean.structure.stage1PrimaryLabel,
      stage: 1,
      conditionalProb: clean.probSuccess,
      jointProb: jointSuccess,
      stage1CashFlow: clean.stage1SuccessCashFlow,
      stage2CashFlow: 0,
      branchPv: branchPvSuccess,
      weightedPv: jointSuccess * branchPvSuccess,
      role: 'positive',
    },
    {
      id: 's2-alt',
      label: clean.structure.stage2AltLabel,
      stage: 2,
      conditionalProb: clean.probAltGivenFail,
      jointProb: jointAlt,
      stage1CashFlow: clean.stage1ContinueCashFlow,
      stage2CashFlow: clean.stage2AltCashFlow,
      branchPv: branchPvAlt,
      weightedPv: jointAlt * branchPvAlt,
      role: 'accent',
    },
    {
      id: 's2-sale',
      label: clean.structure.stage2SaleLabel,
      stage: 2,
      conditionalProb: clean.probSaleGivenFail,
      jointProb: jointSale,
      stage1CashFlow: clean.stage1ContinueCashFlow,
      stage2CashFlow: clean.stage2SaleCashFlow,
      branchPv: branchPvSale,
      weightedPv: jointSale * branchPvSale,
      role: 'secondary',
    },
    {
      id: 's2-abandon',
      label: clean.structure.stage2ResidualLabel,
      stage: 2,
      conditionalProb: clean.probAbandonGivenFail,
      jointProb: jointAbandon,
      stage1CashFlow: clean.stage1ContinueCashFlow,
      stage2CashFlow: clean.stage2ResidualCashFlow,
      branchPv: branchPvAbandon,
      weightedPv: jointAbandon * branchPvAbandon,
      role: clean.stage2ResidualCashFlow < 0 ? 'negative' : 'muted',
    },
  ];

  const expectedStage1CashFlow =
    clean.probSuccess * clean.stage1SuccessCashFlow +
    clean.probFail * clean.stage1ContinueCashFlow;
  const expectedStage2CashFlow = clean.probFail * expectedStage2Cond;
  const pvStage1 = expectedStage1CashFlow / d1;
  const pvStage2 = expectedStage2CashFlow / d2;

  const netOptionLift = optionValue - clean.optionCost;
  const decisionWithoutOptions = npvWithoutOptions >= 0 ? 'accept' : 'reject';
  const decisionWithOptions = projectNpv >= 0 ? 'accept' : 'reject';
  const optionsFlipDecision = decisionWithoutOptions !== decisionWithOptions;

  const breakevenProbWithoutOptions = solveBreakevenProb(
    -clean.initialOutlay,
    pvSuccessConditional,
  );
  const breakevenProbWithOptions = solveBreakevenProb(
    -(clean.initialOutlay - clean.optionCost + pvContinueConditional),
    pvSuccessConditional - pvContinueConditional,
  );

  const valueBridge: RealOptionsValueBridgeItem[] = [
    {
      id: 'static-npv',
      label: 'NPV without options',
      value: npvWithoutOptions,
      displaySign: 'signed',
      tone: npvWithoutOptions >= 0 ? 'positive' : 'negative',
    },
    {
      id: 'option-cost',
      label: 'Option cost',
      value: -clean.optionCost,
      displaySign: 'minus',
      tone: clean.optionCost > 0 ? 'negative' : 'neutral',
    },
    {
      id: 'option-value',
      label: 'Real option value',
      value: optionValue,
      displaySign: 'plus',
      tone: optionValue >= 0 ? 'positive' : 'negative',
    },
    {
      id: 'project-npv',
      label: 'Project NPV',
      value: projectNpv,
      displaySign: 'total',
      tone: projectNpv >= 0 ? 'accent' : 'negative',
    },
  ];

  const npvGrid = computeRealOptionsNpvGrid(params, 30);

  return {
    treePreset: clean.treePreset,
    presetName: clean.structure.presetName,
    presetSubtitle: clean.structure.presetSubtitle,
    initialOutlay: clean.initialOutlay,
    discountRate: clean.discountRate,
    probSuccess: clean.probSuccess,
    probFail: clean.probFail,
    probAltGivenFail: clean.probAltGivenFail,
    probSaleGivenFail: clean.probSaleGivenFail,
    probAbandonGivenFail: clean.probAbandonGivenFail,
    simplexClamped: clean.simplexClamped,
    stage1SuccessCashFlow: clean.stage1SuccessCashFlow,
    stage1ContinueCashFlow: clean.stage1ContinueCashFlow,
    stage2AltCashFlow: clean.stage2AltCashFlow,
    stage2SaleCashFlow: clean.stage2SaleCashFlow,
    stage2ResidualCashFlow: clean.stage2ResidualCashFlow,
    optionCost: clean.optionCost,
    stage1Nodes,
    terminalBranches,
    jointProbSum,
    expectedStage1CashFlow,
    expectedStage2CashFlow,
    pvStage1,
    pvStage2,
    npvWithoutOptions,
    optionValue,
    netOptionLift,
    projectNpv,
    decisionWithoutOptions,
    decisionWithOptions,
    optionsFlipDecision,
    breakevenProbWithoutOptions,
    breakevenProbWithOptions,
    valueBridge,
    npvGrid,
  };
}
