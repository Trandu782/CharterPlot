import type { SensitivityGrid2D } from '@/components/charts/Heatmap2D';

export type OligopolyModelMode = 0 | 1 | 2;
export type StrategyChoice = 'low' | 'high';

export interface CournotOligopolyParams {
  [key: string]: number;
  /** 0 = Cournot N-firm, 1 = Stackelberg (sequential duopoly), 2 = Nash 2x2 (ArcCo vs BatCo) */
  modelMode: number;
  /** Linear inverse demand intercept a in P = a - bQ */
  demandIntercept: number;
  /** Linear inverse demand slope b > 0 in P = a - bQ */
  demandSlope: number;
  /** Constant marginal cost MC (0 <= MC < a) */
  marginalCost: number;
  /** Number of symmetric Cournot firms N (integer >= 1) */
  numFirms: number;
  /** Exhibit 19 (High, Low) BatCo cheating payoff */
  nashBatcoCheat: number;
  /** Exhibit 19 (High, High) ArcCo cooperative payoff */
  nashArccoCoop: number;
}

export const DEFAULT_COURNOT_OLIGOPOLY_PARAMS: CournotOligopolyParams = {
  modelMode: 0,
  demandIntercept: 450,
  demandSlope: 1.0,
  marginalCost: 30,
  numFirms: 2,
  nashBatcoCheat: 350,
  nashArccoCoop: 500,
};

export interface MarketEquilibriumPoint {
  perFirmQty: number;
  totalQty: number;
  price: number;
  perFirmProfit: number;
  totalProfit: number;
  markup: number;
  lernerIndex: number;
}

export interface StackelbergEquilibrium {
  leaderQty: number;
  followerQty: number;
  totalQty: number;
  price: number;
  leaderProfit: number;
  followerProfit: number;
  totalProfit: number;
  leaderAdvantagePct: number;
}

export interface ReactionLineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PayoffPair {
  row: number;
  col: number;
}

export interface Nash2x2Payoffs {
  lowLow: PayoffPair;
  lowHigh: PayoffPair;
  highLow: PayoffPair;
  highHigh: PayoffPair;
}

export interface Nash2x2Cell {
  id: 'lowLow' | 'lowHigh' | 'highLow' | 'highHigh';
  rowStrategy: StrategyChoice;
  colStrategy: StrategyChoice;
  rowPayoff: number;
  colPayoff: number;
  jointProfit: number;
  isRowBestResponse: boolean;
  isColBestResponse: boolean;
  isPureNash: boolean;
  isJointOptimum: boolean;
}

export interface Nash2x2Result {
  payoffs: Nash2x2Payoffs;
  cells: Nash2x2Cell[];
  cellById: Record<Nash2x2Cell['id'], Nash2x2Cell>;
  pureNashCells: Nash2x2Cell[];
  primaryNash: Nash2x2Cell | null;
  jointOptimumCells: Nash2x2Cell[];
  jointOptimumProfit: number;
  rowDominantStrategy: StrategyChoice | null;
  colDominantStrategy: StrategyChoice | null;
  batcoCheatGain: number;
  arccoCoopSurplus: number;
  /** Minimum integer transfer from ArcCo to BatCo strictly incentivizing (High, High) over cheating */
  minSidePayment: number;
  /** Maximum integer transfer ArcCo can offer while strictly beating its (High, Low) payoff */
  maxFeasibleSidePayment: number;
  collusionSelfEnforcing: boolean;
  sidePaymentFeasible: boolean;
}

export interface CournotProfitGrid extends SensitivityGrid2D {
  maxVal: number;
  chokeQty: number;
  competitiveQty: number;
}

export interface CournotOligopolyOutput {
  modelMode: OligopolyModelMode;
  demandIntercept: number;
  demandSlope: number;
  marginalCost: number;
  mcClamped: boolean;
  numFirms: number;
  /** Choke quantity where P = 0 (a / b) */
  chokeQty: number;
  monopoly: MarketEquilibriumPoint;
  cournot: MarketEquilibriumPoint;
  /** Explicit 2-firm Cournot equilibrium for the (q1, q2) reaction-curve phase plane */
  duopoly: MarketEquilibriumPoint;
  competition: MarketEquilibriumPoint;
  stackelberg: StackelbergEquilibrium;
  /** Symmetric cartel split (Q_M / 2, Q_M / 2) */
  cartelSplit: {
    q1: number;
    q2: number;
    perFirmProfit: number;
    totalProfit: number;
  };
  /** Reaction lines and collusive line in (q1, q2) phase space */
  reactionLines: {
    r1: ReactionLineSegment;
    r2: ReactionLineSegment;
    collusive: ReactionLineSegment;
  };
  /** Active regime summary for KPIs and highlights */
  activePrice: number;
  activeTotalQty: number;
  activeFirm1Profit: number;
  activeIndustryProfit: number;
  /** Exhibit 19 2x2 non-cooperative game solver */
  nash: Nash2x2Result;
  /** Precomputed synchronous fallback heatmap grid for Firm 1 profit pi_1(q1, q2) */
  profitGrid: CournotProfitGrid;
}

const EPS = 1e-9;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function sanitizeCournotParams(params: CournotOligopolyParams): {
  modelMode: OligopolyModelMode;
  a: number;
  b: number;
  mc: number;
  mcClamped: boolean;
  n: number;
  nashBatcoCheat: number;
  nashArccoCoop: number;
} {
  const rawMode = Math.round(
    finiteOr(params.modelMode, DEFAULT_COURNOT_OLIGOPOLY_PARAMS.modelMode),
  );
  const modelMode: OligopolyModelMode =
    rawMode <= 0 ? 0 : rawMode === 1 ? 1 : 2;

  const a = Math.max(
    2,
    finiteOr(
      params.demandIntercept,
      DEFAULT_COURNOT_OLIGOPOLY_PARAMS.demandIntercept,
    ),
  );
  const b = Math.max(
    0.05,
    finiteOr(params.demandSlope, DEFAULT_COURNOT_OLIGOPOLY_PARAMS.demandSlope),
  );
  const rawMc = Math.max(
    0,
    finiteOr(params.marginalCost, DEFAULT_COURNOT_OLIGOPOLY_PARAMS.marginalCost),
  );
  const maxMc = a - 1;
  const mcClamped = rawMc > maxMc;
  const mc = Math.min(rawMc, maxMc);

  const n = Math.max(
    1,
    Math.round(
      finiteOr(params.numFirms, DEFAULT_COURNOT_OLIGOPOLY_PARAMS.numFirms),
    ),
  );

  const nashBatcoCheat = finiteOr(
    params.nashBatcoCheat,
    DEFAULT_COURNOT_OLIGOPOLY_PARAMS.nashBatcoCheat,
  );
  const nashArccoCoop = finiteOr(
    params.nashArccoCoop,
    DEFAULT_COURNOT_OLIGOPOLY_PARAMS.nashArccoCoop,
  );

  return { modelMode, a, b, mc, mcClamped, n, nashBatcoCheat, nashArccoCoop };
}

/**
 * Evaluates Cournot best-response output R_i(q_j) = max(0, (a - MC - b * q_j) / (2b)).
 */
export function evaluateReactionFunction(
  a: number,
  b: number,
  mc: number,
  rivalQty: number,
): number {
  const safeB = Math.max(0.05, b);
  const safeQ = Math.max(0, rivalQty);
  return Math.max(0, (a - mc - safeB * safeQ) / (2 * safeB));
}

function buildSymmetricEquilibrium(
  a: number,
  b: number,
  mc: number,
  n: number,
): MarketEquilibriumPoint {
  const spread = a - mc;
  const perFirmQty = spread / (b * (n + 1));
  const totalQty = n * perFirmQty;
  const price = (a + n * mc) / (n + 1);
  const markup = price - mc;
  const perFirmProfit = markup * perFirmQty;
  const totalProfit = n * perFirmProfit;
  const lernerIndex = price > EPS ? markup / price : 0;

  return {
    perFirmQty,
    totalQty,
    price,
    perFirmProfit,
    totalProfit,
    markup,
    lernerIndex,
  };
}

/**
 * Solves a 2x2 simultaneous normal-form game with strategies ('low', 'high') for each player.
 * Identifies best responses, strict dominance, all pure Nash equilibria, joint optimum,
 * and minimum integer side-payment from row player (ArcCo) to col player (BatCo)
 * needed to sustain the cooperative (High, High) outcome.
 */
export function solveNash2x2(payoffs: Nash2x2Payoffs): Nash2x2Result {
  const sanitized: Nash2x2Payoffs = {
    lowLow: {
      row: finiteOr(payoffs.lowLow.row, 50),
      col: finiteOr(payoffs.lowLow.col, 70),
    },
    lowHigh: {
      row: finiteOr(payoffs.lowHigh.row, 80),
      col: finiteOr(payoffs.lowHigh.col, 0),
    },
    highLow: {
      row: finiteOr(payoffs.highLow.row, 300),
      col: finiteOr(payoffs.highLow.col, 350),
    },
    highHigh: {
      row: finiteOr(payoffs.highHigh.row, 500),
      col: finiteOr(payoffs.highHigh.col, 300),
    },
  };

  // Row player best responses given column choice
  const maxRowGivenColLow = Math.max(sanitized.lowLow.row, sanitized.highLow.row);
  const maxRowGivenColHigh = Math.max(sanitized.lowHigh.row, sanitized.highHigh.row);

  // Column player best responses given row choice
  const maxColGivenRowLow = Math.max(sanitized.lowLow.col, sanitized.lowHigh.col);
  const maxColGivenRowHigh = Math.max(sanitized.highLow.col, sanitized.highHigh.col);

  // Strict dominance checks
  let rowDominantStrategy: StrategyChoice | null = null;
  if (
    sanitized.highLow.row > sanitized.lowLow.row + EPS &&
    sanitized.highHigh.row > sanitized.lowHigh.row + EPS
  ) {
    rowDominantStrategy = 'high';
  } else if (
    sanitized.lowLow.row > sanitized.highLow.row + EPS &&
    sanitized.lowHigh.row > sanitized.highHigh.row + EPS
  ) {
    rowDominantStrategy = 'low';
  }

  let colDominantStrategy: StrategyChoice | null = null;
  if (
    sanitized.lowHigh.col > sanitized.lowLow.col + EPS &&
    sanitized.highHigh.col > sanitized.highLow.col + EPS
  ) {
    colDominantStrategy = 'high';
  } else if (
    sanitized.lowLow.col > sanitized.lowHigh.col + EPS &&
    sanitized.highLow.col > sanitized.highHigh.col + EPS
  ) {
    colDominantStrategy = 'low';
  }

  const rawEntries: Array<{
    id: Nash2x2Cell['id'];
    rowStrategy: StrategyChoice;
    colStrategy: StrategyChoice;
    pair: PayoffPair;
    rowBestTarget: number;
    colBestTarget: number;
  }> = [
    {
      id: 'highHigh',
      rowStrategy: 'high',
      colStrategy: 'high',
      pair: sanitized.highHigh,
      rowBestTarget: maxRowGivenColHigh,
      colBestTarget: maxColGivenRowHigh,
    },
    {
      id: 'highLow',
      rowStrategy: 'high',
      colStrategy: 'low',
      pair: sanitized.highLow,
      rowBestTarget: maxRowGivenColLow,
      colBestTarget: maxColGivenRowHigh,
    },
    {
      id: 'lowHigh',
      rowStrategy: 'low',
      colStrategy: 'high',
      pair: sanitized.lowHigh,
      rowBestTarget: maxRowGivenColHigh,
      colBestTarget: maxColGivenRowLow,
    },
    {
      id: 'lowLow',
      rowStrategy: 'low',
      colStrategy: 'low',
      pair: sanitized.lowLow,
      rowBestTarget: maxRowGivenColLow,
      colBestTarget: maxColGivenRowLow,
    },
  ];

  const jointOptimumProfit = Math.max(
    ...rawEntries.map((e) => e.pair.row + e.pair.col),
  );

  const cells: Nash2x2Cell[] = rawEntries.map((entry) => {
    const jointProfit = entry.pair.row + entry.pair.col;
    const isRowBestResponse = entry.pair.row >= entry.rowBestTarget - EPS;
    const isColBestResponse = entry.pair.col >= entry.colBestTarget - EPS;
    return {
      id: entry.id,
      rowStrategy: entry.rowStrategy,
      colStrategy: entry.colStrategy,
      rowPayoff: entry.pair.row,
      colPayoff: entry.pair.col,
      jointProfit,
      isRowBestResponse,
      isColBestResponse,
      isPureNash: isRowBestResponse && isColBestResponse,
      isJointOptimum: jointProfit >= jointOptimumProfit - EPS,
    };
  });

  const cellById = cells.reduce(
    (acc, cell) => {
      acc[cell.id] = cell;
      return acc;
    },
    {} as Record<Nash2x2Cell['id'], Nash2x2Cell>,
  );

  const pureNashCells = cells.filter((c) => c.isPureNash);
  const primaryNash = pureNashCells[0] ?? null;
  const jointOptimumCells = cells.filter((c) => c.isJointOptimum);

  // Collusion transfer analysis for sustaining (High, High):
  // BatCo's deviation gain when ArcCo plays High is highLow.col - highHigh.col.
  const batcoCheatGain = sanitized.highLow.col - sanitized.highHigh.col;
  const arccoCoopSurplus = sanitized.highHigh.row - sanitized.highLow.row;
  const collusionSelfEnforcing =
    batcoCheatGain < -EPS &&
    sanitized.highHigh.row > sanitized.lowHigh.row + EPS;

  const minSidePayment =
    batcoCheatGain < -EPS ? 0 : Math.floor(batcoCheatGain) + 1;
  const maxFeasibleSidePayment = Math.max(
    0,
    Math.ceil(arccoCoopSurplus) - 1,
  );
  const sidePaymentFeasible =
    collusionSelfEnforcing ||
    (sanitized.highHigh.row - minSidePayment > sanitized.highLow.row + EPS &&
      sanitized.highHigh.row - minSidePayment > sanitized.lowHigh.row + EPS);

  return {
    payoffs: sanitized,
    cells,
    cellById,
    pureNashCells,
    primaryNash,
    jointOptimumCells,
    jointOptimumProfit,
    rowDominantStrategy,
    colDominantStrategy,
    batcoCheatGain,
    arccoCoopSurplus,
    minSidePayment,
    maxFeasibleSidePayment,
    collusionSelfEnforcing,
    sidePaymentFeasible,
  };
}

let cachedCournotGrid: { key: string; grid: CournotProfitGrid } | null = null;

/**
 * Builds a 2D sensitivity grid of Firm 1 profit pi_1(q1, q2) = (a - b*(q1 + q2) - MC)*q1
 * over q1, q2 in [0, Q_C]. Any cell where market price P = a - b*(q1 + q2) <= 0 is set to null.
 */
export function computeCournotProfitGrid(
  params: CournotOligopolyParams,
  gridSize = 35,
): CournotProfitGrid {
  const { a, b, mc } = sanitizeCournotParams(params);
  const size = Math.max(5, Math.min(80, Math.round(finiteOr(gridSize, 35))));
  const cacheKey = `${a}|${b}|${mc}|${size}`;
  if (cachedCournotGrid && cachedCournotGrid.key === cacheKey) {
    return cachedCournotGrid.grid;
  }
  const competitiveQty = (a - mc) / b;
  const chokeQty = a / b;

  const xValues: number[] = Array.from(
    { length: size },
    (_, i) => (competitiveQty * i) / (size - 1),
  );
  const yValues: number[] = Array.from(
    { length: size },
    (_, i) => (competitiveQty * i) / (size - 1),
  );

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const q2 = yValues[yIdx] ?? 0;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < size; xIdx++) {
      const q1 = xValues[xIdx] ?? 0;
      const marketPrice = a - b * (q1 + q2);
      if (marketPrice <= 0) {
        row.push(null);
      } else {
        const profit1 = (marketPrice - mc) * q1;
        row.push(profit1);
        if (profit1 < minVal) minVal = profit1;
        if (profit1 > maxVal) maxVal = profit1;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  }
  const clampedMaxVal = maxVal > minVal + EPS ? maxVal : minVal + 1;

  const grid: CournotProfitGrid = {
    xValues,
    yValues,
    values,
    minVal,
    maxVal,
    clampedMaxVal,
    chokeQty,
    competitiveQty,
  };
  cachedCournotGrid = { key: cacheKey, grid };
  return grid;
}

export function computeCournotOligopoly(
  params: CournotOligopolyParams,
): CournotOligopolyOutput {
  const {
    modelMode,
    a,
    b,
    mc,
    mcClamped,
    n,
    nashBatcoCheat,
    nashArccoCoop,
  } = sanitizeCournotParams(params);

  const spread = a - mc;
  const chokeQty = a / b;

  const monopoly = buildSymmetricEquilibrium(a, b, mc, 1);
  const duopoly = buildSymmetricEquilibrium(a, b, mc, 2);
  const cournot = buildSymmetricEquilibrium(a, b, mc, n);

  const competitiveQty = spread / b;
  const competition: MarketEquilibriumPoint = {
    perFirmQty: 0,
    totalQty: competitiveQty,
    price: mc,
    perFirmProfit: 0,
    totalProfit: 0,
    markup: 0,
    lernerIndex: 0,
  };

  // Stackelberg sequential duopoly (Leader commits first, Follower plays R2(q_L))
  const leaderQty = spread / (2 * b);
  const followerQty = spread / (4 * b);
  const stackelbergTotalQty = leaderQty + followerQty;
  const stackelbergPrice = (a + 3 * mc) / 4;
  const stackelbergMarkup = stackelbergPrice - mc;
  const leaderProfit = stackelbergMarkup * leaderQty;
  const followerProfit = stackelbergMarkup * followerQty;
  const stackelbergTotalProfit = leaderProfit + followerProfit;
  const leaderAdvantagePct =
    duopoly.perFirmProfit > EPS
      ? (leaderProfit - duopoly.perFirmProfit) / duopoly.perFirmProfit
      : 0;

  const stackelberg: StackelbergEquilibrium = {
    leaderQty,
    followerQty,
    totalQty: stackelbergTotalQty,
    price: stackelbergPrice,
    leaderProfit,
    followerProfit,
    totalProfit: stackelbergTotalProfit,
    leaderAdvantagePct,
  };

  const cartelHalfQty = monopoly.totalQty / 2;
  const cartelSplit = {
    q1: cartelHalfQty,
    q2: cartelHalfQty,
    perFirmProfit: monopoly.totalProfit / 2,
    totalProfit: monopoly.totalProfit,
  };

  const reactionLines = {
    // R1(q2): q1 = (a - mc - b*q2)/(2b) => from (Q_M, 0) to (0, Q_C)
    r1: {
      x1: monopoly.totalQty,
      y1: 0,
      x2: 0,
      y2: competitiveQty,
    },
    // R2(q1): q2 = (a - mc - b*q1)/(2b) => from (0, Q_M) to (Q_C, 0)
    r2: {
      x1: 0,
      y1: monopoly.totalQty,
      x2: competitiveQty,
      y2: 0,
    },
    // Collusive contract line: q1 + q2 = Q_M
    collusive: {
      x1: monopoly.totalQty,
      y1: 0,
      x2: 0,
      y2: monopoly.totalQty,
    },
  };

  // Exhibit 19 ArcCo vs BatCo 2x2 payoff matrix
  const nash = solveNash2x2({
    lowLow: { row: 50, col: 70 },
    lowHigh: { row: 80, col: 0 },
    highLow: { row: 300, col: nashBatcoCheat },
    highHigh: { row: nashArccoCoop, col: 300 },
  });

  const activePrice = modelMode === 1 ? stackelberg.price : cournot.price;
  const activeTotalQty =
    modelMode === 1 ? stackelberg.totalQty : cournot.totalQty;
  const activeFirm1Profit =
    modelMode === 1
      ? stackelberg.leaderProfit
      : modelMode === 2 && nash.primaryNash
        ? nash.primaryNash.rowPayoff
        : cournot.perFirmProfit;
  const activeIndustryProfit =
    modelMode === 1
      ? stackelberg.totalProfit
      : modelMode === 2 && nash.primaryNash
        ? nash.primaryNash.jointProfit
        : cournot.totalProfit;

  const profitGrid = computeCournotProfitGrid(params, 35);

  return {
    modelMode,
    demandIntercept: a,
    demandSlope: b,
    marginalCost: mc,
    mcClamped,
    numFirms: n,
    chokeQty,
    monopoly,
    cournot,
    duopoly,
    competition,
    stackelberg,
    cartelSplit,
    reactionLines,
    activePrice,
    activeTotalQty,
    activeFirm1Profit,
    activeIndustryProfit,
    nash,
    profitGrid,
  };
}
