export const JUSTIFIED_MIN_SPREAD = 0.0025; // 25 bps convergence floor: g <= r_e - 25 bps

export type JustifiedMultipleMode = 0 | 1 | 2 | 3;

export interface JustifiedMultiplesParams {
  [key: string]: number;
  /** 0 = P/E & PEG, 1 = P/B (GGM), 2 = P/S & Div Yield, 3 = OLS Peer P/B */
  multipleMode: number;
  /** 0 = Manual g, 1 = SGR-linked g = (1 - payout) * ROE */
  linkGrowthToSgr: number;
  /** Cost of equity r_e (decimal, e.g. 0.08 = 8%) */
  requiredReturn: number;
  /** Constant growth rate g (decimal, e.g. 0.03 = 3%) */
  growthRate: number;
  /** Dividend payout ratio (decimal, e.g. 0.80 = 80%) */
  payoutRatio: number;
  /** Return on equity ROE (decimal, e.g. 0.15 = 15%) */
  roe: number;
  /** Net profit margin NPM (decimal, e.g. 0.15 = 15%) */
  netProfitMargin: number;
  /** Observed market / peer multiple for mispricing comparison */
  observedMultiple: number;
}

export interface PeerFirmDatum {
  id: number;
  label: string;
  actualPb: number;
  roe: number;
  growthRate: number;
  requiredReturn: number;
}

/**
 * Exact 10-firm comparable peer table from 2027 CFA Level I Volume 5,
 * Learning Module 7 (Relative Value Equity Valuation Approaches, Knowledge Check, p. 222).
 */
export const LM7_PEER_FIRMS: readonly PeerFirmDatum[] = [
  { id: 1, label: 'Firm 1', actualPb: 1.98, roe: 0.13, growthRate: 0.02, requiredReturn: 0.082 },
  { id: 2, label: 'Firm 2', actualPb: 1.49, roe: 0.1, growthRate: 0.025, requiredReturn: 0.08 },
  { id: 3, label: 'Firm 3', actualPb: 4.56, roe: 0.18, growthRate: 0.05, requiredReturn: 0.083 },
  { id: 4, label: 'Firm 4', actualPb: 3.74, roe: 0.15, growthRate: 0.04, requiredReturn: 0.075 },
  { id: 5, label: 'Firm 5', actualPb: 2.04, roe: 0.12, growthRate: 0.025, requiredReturn: 0.075 },
  { id: 6, label: 'Firm 6', actualPb: 2.48, roe: 0.14, growthRate: 0.02, requiredReturn: 0.078 },
  { id: 7, label: 'Firm 7', actualPb: 4.88, roe: 0.17, growthRate: 0.04, requiredReturn: 0.08 },
  { id: 8, label: 'Firm 8', actualPb: 4.8, roe: 0.2, growthRate: 0.035, requiredReturn: 0.078 },
  { id: 9, label: 'Firm 9', actualPb: 2.22, roe: 0.11, growthRate: 0.035, requiredReturn: 0.07 },
  { id: 10, label: 'Firm 10', actualPb: 3.27, roe: 0.16, growthRate: 0.03, requiredReturn: 0.085 },
];

export interface OlsObservation {
  x1: number;
  x2: number;
  y: number;
}

export interface OlsTwoVariableResult {
  b0: number;
  b1: number;
  b2: number;
  /** Semantic alias for b1 when x1 = ROE */
  bRoe: number;
  /** Semantic alias for b2 when x2 = g */
  bGrowth: number;
  rSquared: number;
  sse: number;
  sst: number;
  singular: boolean;
}

export interface OlsPeerEvaluation {
  id: number;
  label: string;
  actualPb: number;
  roe: number;
  growthRate: number;
  requiredReturn: number;
  predictedPb: number;
  /** residual = actualPb - predictedPb (negative => undervalued) */
  residual: number;
  ggmJustifiedPb: number;
  valuationSignal: 'undervalued' | 'overvalued' | 'fair';
}

export interface MultipleSweepPoint {
  g: number;
  trailingPe: number;
  justifiedPbGgm: number;
  justifiedPbPayout: number;
  justifiedPs: number;
  trailingDivYield: number;
  activeValue: number;
}

export interface PayoutRegimeCurve {
  id: 'low' | 'active' | 'high';
  label: string;
  payoutRatio: number;
  points: MultipleSweepPoint[];
}

export interface JustifiedMultiplesResult {
  mode: JustifiedMultipleMode;
  linkGrowthToSgr: boolean;
  requiredReturn: number;
  payoutRatio: number;
  roe: number;
  netProfitMargin: number;
  observedMultiple: number;
  sgr: number;
  rawGrowth: number;
  effectiveGrowth: number;
  domainClamped: boolean;
  spread: number;
  spreadBps: number;
  trailingPe: number;
  leadingPe: number;
  /** Null when effectiveGrowth <= 0.001 (0.1%) to avoid zero/negative division artifacts */
  pegRatio: number | null;
  justifiedPb: number;
  justifiedPbFromPayout: number;
  justifiedPs: number;
  trailingDividendYield: number;
  leadingDividendYield: number;
  ols: OlsTwoVariableResult;
  peerEvaluations: OlsPeerEvaluation[];
  activeOlsPredictedPb: number;
  /** activeOlsResidual = observedMultiple - activeOlsPredictedPb */
  activeOlsResidual: number;
  activeJustifiedValue: number;
  activeMetricLabel: string;
  activeMetricShort: string;
  mispricingGap: number;
  mispricingGapPct: number;
  valuationSignal: 'undervalued' | 'overvalued' | 'fair';
  asymptoteGrowth: number;
  sweepRegimes: PayoutRegimeCurve[];
}

/** Matches SensitivityGrid2D in src/components/charts/Heatmap2D.tsx */
export interface JustifiedMultipleGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const DEFAULT_JUSTIFIED_MULTIPLES_PARAMS: JustifiedMultiplesParams = {
  multipleMode: 0,
  linkGrowthToSgr: 0,
  requiredReturn: 0.08,
  growthRate: 0.03,
  payoutRatio: 0.8,
  roe: 0.15,
  netProfitMargin: 0.15,
  observedMultiple: 15.0,
};

function sanitizeFinite(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeParams(params: JustifiedMultiplesParams): {
  mode: JustifiedMultipleMode;
  linkGrowthToSgr: boolean;
  requiredReturn: number;
  growthRate: number;
  payoutRatio: number;
  roe: number;
  netProfitMargin: number;
  observedMultiple: number;
} {
  const modeRaw = Math.round(
    sanitizeFinite(params.multipleMode, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.multipleMode),
  );
  const mode = clamp(modeRaw, 0, 3) as JustifiedMultipleMode;
  const linkGrowthToSgr =
    sanitizeFinite(params.linkGrowthToSgr, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.linkGrowthToSgr) >=
    0.5;
  const requiredReturn = clamp(
    sanitizeFinite(params.requiredReturn, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.requiredReturn),
    0.01,
    0.4,
  );
  const growthRate = clamp(
    sanitizeFinite(params.growthRate, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.growthRate),
    -0.1,
    0.35,
  );
  const payoutRatio = clamp(
    sanitizeFinite(params.payoutRatio, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.payoutRatio),
    0.01,
    1.0,
  );
  const roe = clamp(
    sanitizeFinite(params.roe, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.roe),
    -0.5,
    0.8,
  );
  const netProfitMargin = clamp(
    sanitizeFinite(params.netProfitMargin, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.netProfitMargin),
    0.005,
    0.8,
  );
  const observedMultiple = clamp(
    sanitizeFinite(params.observedMultiple, DEFAULT_JUSTIFIED_MULTIPLES_PARAMS.observedMultiple),
    0.05,
    200,
  );

  return {
    mode,
    linkGrowthToSgr,
    requiredReturn,
    growthRate,
    payoutRatio,
    roe,
    netProfitMargin,
    observedMultiple,
  };
}

/**
 * Pure two-variable OLS solver via exact 3x3 normal equations (X'X) beta = X'y
 * using symmetric cofactors / adjugate with a strict determinant singularity guard.
 */
export function solveOlsTwoVariable(
  observations: ReadonlyArray<OlsObservation>,
): OlsTwoVariableResult {
  const clean = observations.filter(
    (obs) =>
      Number.isFinite(obs.x1) && Number.isFinite(obs.x2) && Number.isFinite(obs.y),
  );
  const n = clean.length;
  if (n === 0) {
    return {
      b0: 0,
      b1: 0,
      b2: 0,
      bRoe: 0,
      bGrowth: 0,
      rSquared: 0,
      sse: 0,
      sst: 0,
      singular: true,
    };
  }

  let sumX1 = 0;
  let sumX2 = 0;
  let sumY = 0;
  let sumX1X1 = 0;
  let sumX1X2 = 0;
  let sumX2X2 = 0;
  let sumX1Y = 0;
  let sumX2Y = 0;

  for (const obs of clean) {
    sumX1 += obs.x1;
    sumX2 += obs.x2;
    sumY += obs.y;
    sumX1X1 += obs.x1 * obs.x1;
    sumX1X2 += obs.x1 * obs.x2;
    sumX2X2 += obs.x2 * obs.x2;
    sumX1Y += obs.x1 * obs.y;
    sumX2Y += obs.x2 * obs.y;
  }

  const meanY = sumY / n;
  let sst = 0;
  for (const obs of clean) {
    const dy = obs.y - meanY;
    sst += dy * dy;
  }

  if (n < 3) {
    return {
      b0: meanY,
      b1: 0,
      b2: 0,
      bRoe: 0,
      bGrowth: 0,
      rSquared: 0,
      sse: sst,
      sst,
      singular: true,
    };
  }

  // Symmetric 3x3 normal matrix A = X'X
  const a00 = n;
  const a01 = sumX1;
  const a02 = sumX2;
  const a11 = sumX1X1;
  const a12 = sumX1X2;
  const a22 = sumX2X2;

  // Cofactors of symmetric 3x3 matrix A
  const c00 = a11 * a22 - a12 * a12;
  const c01 = -(a01 * a22 - a12 * a02);
  const c02 = a01 * a12 - a11 * a02;
  const c11 = a00 * a22 - a02 * a02;
  const c12 = -(a00 * a12 - a01 * a02);
  const c22 = a00 * a11 - a01 * a01;

  const det = a00 * c00 + a01 * c01 + a02 * c02;

  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) {
    return {
      b0: meanY,
      b1: 0,
      b2: 0,
      bRoe: 0,
      bGrowth: 0,
      rSquared: 0,
      sse: sst,
      sst,
      singular: true,
    };
  }

  const b0 = (c00 * sumY + c01 * sumX1Y + c02 * sumX2Y) / det;
  const b1 = (c01 * sumY + c11 * sumX1Y + c12 * sumX2Y) / det;
  const b2 = (c02 * sumY + c12 * sumX1Y + c22 * sumX2Y) / det;

  if (!Number.isFinite(b0) || !Number.isFinite(b1) || !Number.isFinite(b2)) {
    return {
      b0: meanY,
      b1: 0,
      b2: 0,
      bRoe: 0,
      bGrowth: 0,
      rSquared: 0,
      sse: sst,
      sst,
      singular: true,
    };
  }

  let sse = 0;
  for (const obs of clean) {
    const yHat = b0 + b1 * obs.x1 + b2 * obs.x2;
    const err = obs.y - yHat;
    sse += err * err;
  }

  const rSquared = sst > 1e-12 ? clamp(1 - sse / sst, 0, 1) : 0;

  return {
    b0,
    b1,
    b2,
    bRoe: b1,
    bGrowth: b2,
    rSquared,
    sse,
    sst,
    singular: false,
  };
}

function classifySignal(
  justified: number,
  observed: number,
  tolerancePct = 0.01,
): 'undervalued' | 'overvalued' | 'fair' {
  if (observed <= 1e-9) return 'fair';
  const pct = (justified - observed) / observed;
  if (pct > tolerancePct) return 'undervalued';
  if (pct < -tolerancePct) return 'overvalued';
  return 'fair';
}

function evaluateCoreMultiples(
  re: number,
  g: number,
  payout: number,
  roe: number,
  npm: number,
): {
  trailingPe: number;
  leadingPe: number;
  pegRatio: number | null;
  justifiedPb: number;
  justifiedPbFromPayout: number;
  justifiedPs: number;
  trailingDividendYield: number;
  leadingDividendYield: number;
} {
  const spread = Math.max(JUSTIFIED_MIN_SPREAD, re - g);
  const onePlusG = Math.max(0.05, 1 + g);

  const leadingPe = payout / spread;
  const trailingPe = (payout * onePlusG) / spread;
  const pegRatio = g > 0.001 ? leadingPe / (g * 100) : null;
  const justifiedPb = (roe - g) / spread;
  const justifiedPbFromPayout = (roe * payout) / spread;
  const justifiedPs = (npm * payout * onePlusG) / spread;
  const trailingDividendYield = spread / onePlusG;
  const leadingDividendYield = spread;

  return {
    trailingPe,
    leadingPe,
    pegRatio,
    justifiedPb,
    justifiedPbFromPayout,
    justifiedPs,
    trailingDividendYield,
    leadingDividendYield,
  };
}

function buildSweepRegimes(
  mode: JustifiedMultipleMode,
  re: number,
  activePayout: number,
  roe: number,
  npm: number,
  effectiveGrowth: number,
): PayoutRegimeCurve[] {
  const lowPayout =
    activePayout <= 0.25
      ? Math.max(0.05, Number((activePayout * 0.5).toFixed(2)))
      : Math.max(0.1, Math.round((activePayout - 0.2) * 20) / 20);
  const highPayout =
    activePayout >= 0.9
      ? 1.0
      : Math.min(1.0, Math.round((activePayout + 0.15) * 20) / 20);

  const maxAllowedG = Math.max(0.0025, re - JUSTIFIED_MIN_SPREAD);
  const gMin = Math.min(0, effectiveGrowth);
  const gMax = Math.min(
    maxAllowedG,
    Math.max(effectiveGrowth + 0.005, Math.min(0.115, re - 0.005)),
  );
  const spanG = Math.max(0.0025, gMax - gMin);
  const steps = 64;

  const regimeSpecs: Array<{
    id: 'low' | 'active' | 'high';
    label: string;
    payoutRatio: number;
  }> = [
    { id: 'low', label: `Low payout (${(lowPayout * 100).toFixed(0)}%)`, payoutRatio: lowPayout },
    {
      id: 'active',
      label: `Active payout (${(activePayout * 100).toFixed(0)}%)`,
      payoutRatio: activePayout,
    },
    {
      id: 'high',
      label: `High payout (${(highPayout * 100).toFixed(0)}%)`,
      payoutRatio: highPayout,
    },
  ];

  return regimeSpecs.map((regime) => {
    const points: MultipleSweepPoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const g = Math.min(maxAllowedG, gMin + (spanG * i) / steps);
      const m = evaluateCoreMultiples(re, g, regime.payoutRatio, roe, npm);
      let activeValue: number;
      if (mode === 0) {
        activeValue = m.trailingPe;
      } else if (mode === 1 || mode === 3) {
        activeValue =
          regime.id === 'active' ? m.justifiedPb : m.justifiedPbFromPayout;
      } else {
        activeValue = m.justifiedPs;
      }
      points.push({
        g,
        trailingPe: m.trailingPe,
        justifiedPbGgm: m.justifiedPb,
        justifiedPbPayout: m.justifiedPbFromPayout,
        justifiedPs: m.justifiedPs,
        trailingDivYield: m.trailingDividendYield,
        activeValue,
      });
    }
    return {
      id: regime.id,
      label: regime.label,
      payoutRatio: regime.payoutRatio,
      points,
    };
  });
}

export function computeJustifiedPriceMultiples(
  params: JustifiedMultiplesParams,
): JustifiedMultiplesResult {
  const s = sanitizeParams(params);
  const sgr = (1 - s.payoutRatio) * s.roe;
  const rawGrowth = s.linkGrowthToSgr ? sgr : s.growthRate;
  const maxAllowedGrowth = s.requiredReturn - JUSTIFIED_MIN_SPREAD;
  const domainClamped = rawGrowth > maxAllowedGrowth;
  const effectiveGrowth = Math.min(rawGrowth, maxAllowedGrowth);
  const spread = Math.max(JUSTIFIED_MIN_SPREAD, s.requiredReturn - effectiveGrowth);
  const spreadBps = spread * 10000;

  const core = evaluateCoreMultiples(
    s.requiredReturn,
    effectiveGrowth,
    s.payoutRatio,
    s.roe,
    s.netProfitMargin,
  );

  // Cross-sectional 10-firm OLS regression: P/B = b0 + b_ROE * ROE + b_g * g
  const ols = solveOlsTwoVariable(
    LM7_PEER_FIRMS.map((firm) => ({
      x1: firm.roe,
      x2: firm.growthRate,
      y: firm.actualPb,
    })),
  );

  const peerEvaluations: OlsPeerEvaluation[] = LM7_PEER_FIRMS.map((firm) => {
    const predictedPb = ols.b0 + ols.bRoe * firm.roe + ols.bGrowth * firm.growthRate;
    const residual = firm.actualPb - predictedPb;
    const firmSpread = Math.max(JUSTIFIED_MIN_SPREAD, firm.requiredReturn - firm.growthRate);
    const ggmJustifiedPb = (firm.roe - firm.growthRate) / firmSpread;
    return {
      ...firm,
      predictedPb,
      residual,
      ggmJustifiedPb,
      valuationSignal: classifySignal(predictedPb, firm.actualPb, 0.015),
    };
  });

  const activeOlsPredictedPb =
    ols.b0 + ols.bRoe * s.roe + ols.bGrowth * effectiveGrowth;
  const activeOlsResidual = s.observedMultiple - activeOlsPredictedPb;

  let activeJustifiedValue: number;
  let activeMetricLabel: string;
  let activeMetricShort: string;
  if (s.mode === 0) {
    activeJustifiedValue = core.trailingPe;
    activeMetricLabel = 'Justified trailing P/E';
    activeMetricShort = 'Trailing P/E';
  } else if (s.mode === 1) {
    activeJustifiedValue = core.justifiedPb;
    activeMetricLabel = 'Justified P/B (GGM)';
    activeMetricShort = 'P/B (GGM)';
  } else if (s.mode === 2) {
    activeJustifiedValue = core.justifiedPs;
    activeMetricLabel = 'Justified P/S';
    activeMetricShort = 'P/S';
  } else {
    activeJustifiedValue = activeOlsPredictedPb;
    activeMetricLabel = 'OLS predicted P/B';
    activeMetricShort = 'OLS P/B';
  }

  const mispricingGap = activeJustifiedValue - s.observedMultiple;
  const mispricingGapPct =
    s.observedMultiple > 1e-9 ? mispricingGap / s.observedMultiple : 0;
  const valuationSignal = classifySignal(activeJustifiedValue, s.observedMultiple);

  const sweepRegimes = buildSweepRegimes(
    s.mode,
    s.requiredReturn,
    s.payoutRatio,
    s.roe,
    s.netProfitMargin,
    effectiveGrowth,
  );

  return {
    mode: s.mode,
    linkGrowthToSgr: s.linkGrowthToSgr,
    requiredReturn: s.requiredReturn,
    payoutRatio: s.payoutRatio,
    roe: s.roe,
    netProfitMargin: s.netProfitMargin,
    observedMultiple: s.observedMultiple,
    sgr,
    rawGrowth,
    effectiveGrowth,
    domainClamped,
    spread,
    spreadBps,
    trailingPe: core.trailingPe,
    leadingPe: core.leadingPe,
    pegRatio: core.pegRatio,
    justifiedPb: core.justifiedPb,
    justifiedPbFromPayout: core.justifiedPbFromPayout,
    justifiedPs: core.justifiedPs,
    trailingDividendYield: core.trailingDividendYield,
    leadingDividendYield: core.leadingDividendYield,
    ols,
    peerEvaluations,
    activeOlsPredictedPb,
    activeOlsResidual,
    activeJustifiedValue,
    activeMetricLabel,
    activeMetricShort,
    mispricingGap,
    mispricingGapPct,
    valuationSignal,
    asymptoteGrowth: maxAllowedGrowth,
    sweepRegimes,
  };
}

export type HeatmapMetricKind = 'pe' | 'pb' | 'ps' | 'div-yield';

/**
 * Computes an (r_e, g) sensitivity grid replicating LM 7 Exhibit 9 for the active
 * multiple mode (or an explicit metric override). Cells in the divergent region
 * g >= r_e - JUSTIFIED_MIN_SPREAD are null, and the upper color bound is clamped
 * at the 94th percentile so asymptote spikes preserve mid-range contrast.
 */
export function computeJustifiedMultipleGrid(
  params: JustifiedMultiplesParams,
  gridSize = 26,
  metricOverride?: HeatmapMetricKind,
): JustifiedMultipleGrid {
  const s = sanitizeParams(params);
  const size = Math.max(4, Math.min(80, Math.round(sanitizeFinite(gridSize, 26))));

  const metric: HeatmapMetricKind =
    metricOverride ??
    (s.mode === 0 ? 'pe' : s.mode === 2 ? 'ps' : 'pb');

  const sgr = (1 - s.payoutRatio) * s.roe;
  const activeG = Math.min(
    s.linkGrowthToSgr ? sgr : s.growthRate,
    s.requiredReturn - JUSTIFIED_MIN_SPREAD,
  );

  // Encompass Exhibit 9 (r_e: 8%-12%, g: 0%-5%) while exposing the divergent triangle
  const reMin = Math.max(0.05, Math.min(0.06, s.requiredReturn - 0.03));
  const reMax = Math.min(0.18, Math.max(0.14, s.requiredReturn + 0.04));
  const gMin = 0.0;
  const gMax = Math.min(0.12, Math.max(0.08, activeG + 0.03));

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < size; i++) {
    xValues.push(reMin + ((reMax - reMin) * i) / (size - 1));
    yValues.push(gMin + ((gMax - gMin) * i) / (size - 1));
  }

  const values: Array<Array<number | null>> = [];
  const allFinite: number[] = [];

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const g = yValues[yIdx] ?? 0;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < size; xIdx++) {
      const re = xValues[xIdx] ?? 0.08;
      if (g >= re - JUSTIFIED_MIN_SPREAD) {
        row.push(null);
      } else {
        const core = evaluateCoreMultiples(
          re,
          g,
          s.payoutRatio,
          s.roe,
          s.netProfitMargin,
        );
        let v: number;
        if (metric === 'pe') {
          v = core.trailingPe;
        } else if (metric === 'pb') {
          v = core.justifiedPb;
        } else if (metric === 'ps') {
          v = core.justifiedPs;
        } else {
          v = core.trailingDividendYield;
        }
        if (Number.isFinite(v)) {
          row.push(v);
          allFinite.push(v);
        } else {
          row.push(null);
        }
      }
    }
    values.push(row);
  }

  allFinite.sort((a, b) => a - b);
  const minVal = allFinite[0] ?? 0;
  const maxVal = allFinite[allFinite.length - 1] ?? 10;
  const p94Idx = Math.min(
    allFinite.length - 1,
    Math.floor(allFinite.length * 0.94),
  );
  const p94Val = allFinite[p94Idx] ?? maxVal;
  const clampedMaxVal = Math.max(minVal + 0.01, Math.min(maxVal, p94Val));

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
