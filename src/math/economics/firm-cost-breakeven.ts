export type MarketRegimeCode = 0 | 1 | 2;

export type FirmOperatingDecision =
  | 'operate-profit'
  | 'operate-sr-exit-lr'
  | 'shutdown-sr-exit-lr';

export interface FirmCostBreakevenParams {
  /** 0 = Perfect competition (P = MR), 1 = Imperfect competition (P = a - bQ), 2 = LRAC scale envelope */
  marketRegime: number;
  /** Constant market price P for perfect competition and LRAC benchmark. */
  marketPrice: number;
  /** Demand intercept a for imperfect competition: P(Q) = a - bQ. */
  demandIntercept: number;
  /** Demand slope b for imperfect competition: P(Q) = a - bQ (b = 0 collapses to P = a). */
  demandSlope: number;
  /** Total fixed cost (sunk in the short run). */
  tfc: number;
  /** Linear variable cost coefficient in STC(Q) = TFC + v1*Q - v2*Q^2 + v3*Q^3. */
  v1: number;
  /** Quadratic variable cost coefficient (guarded so v2^2 < 3*v1*v3). */
  v2: number;
  /** Cubic variable cost coefficient (diminishing marginal returns, v3 > 0). */
  v3: number;
  /** Selected output Q for the interactive decision probe. */
  probeQ: number;
  [key: string]: number;
}

export const DEFAULT_FIRM_COST_PARAMS: FirmCostBreakevenParams = {
  marketRegime: 0,
  marketPrice: 90,
  demandIntercept: 150,
  demandSlope: 0.8,
  tfc: 1000,
  v1: 80,
  v2: 1.2,
  v3: 0.01,
  probeQ: 84,
};

export interface CostCurvePoint {
  q: number;
  price: number;
  mr: number;
  smc: number;
  avc: number;
  atc: number | null;
  afc: number | null;
  tr: number;
  tvc: number;
  tfc: number;
  tc: number;
  profit: number;
}

export interface LracPlantCurve {
  id: string;
  label: string;
  tangencyQ: number;
  tangencyCost: number;
  points: Array<{ q: number; satc: number }>;
}

export interface LracEnvelopeOutput {
  mesQ: number;
  mesCost: number;
  envelopePoints: Array<{ q: number; lrac: number }>;
  plantCurves: LracPlantCurve[];
}

export interface ShutdownDecisionResult {
  decision: FirmOperatingDecision;
  shortRunAction: 'operate' | 'shutdown';
  longRunAction: 'stay' | 'exit';
  profit: number;
  shutdownLoss: number;
  netAdvantageOfOperating: number;
  minLongRunTr: number;
}

export interface DiscreteCostScheduleInputRow {
  q: number;
  tc: number;
  price: number;
}

export interface DiscreteCostScheduleRow extends DiscreteCostScheduleInputRow {
  tfc: number;
  tvc: number;
  tr: number;
  profit: number;
  mc: number | null;
  mr: number | null;
  atc: number | null;
  avc: number | null;
}

export interface DiscreteCostScheduleSummary {
  rows: DiscreteCostScheduleRow[];
  breakevenQuantities: number[];
  profitableRange: { minQ: number; maxQ: number } | null;
  maxProfitRow: DiscreteCostScheduleRow;
  zeroOutputLoss: number;
}

export interface FirmCostBreakevenOutput {
  regime: MarketRegimeCode;
  effectiveV2: number;
  maxSafeV2: number;
  v2WasClamped: boolean;
  qMax: number;
  /** Output where SMC(Q) achieves its minimum. */
  minSmcQ: number;
  minSmc: number;
  /** Output where AVC(Q) achieves its minimum (short-run shutdown threshold). */
  minAvcQ: number;
  shutdownPrice: number;
  /** Output where ATC(Q) achieves its minimum (long-run breakeven threshold). */
  minAtcQ: number;
  breakevenPrice: number;
  /** Positive MR = SMC root on the rising branch of SMC, or null if none. */
  qMrMc: number | null;
  /** Optimal short-run output Q* (0 when shutting down in SR). */
  qStar: number;
  priceAtQStar: number;
  mrAtQStar: number;
  smcAtQStar: number;
  avcAtQStar: number;
  atcAtQStar: number | null;
  trAtQStar: number;
  tvcAtQStar: number;
  tcAtQStar: number;
  profitAtQStar: number;
  /** Exact decision rule evaluated at optimal SR output Q* (and MR=SMC candidate when shut down). */
  optimalDecision: ShutdownDecisionResult;
  /** Metrics evaluated at the user's selected probeQ. */
  probe: {
    q: number;
    price: number;
    mr: number;
    smc: number;
    avc: number;
    atc: number | null;
    tr: number;
    tvc: number;
    tc: number;
    profit: number;
    decision: ShutdownDecisionResult;
  };
  /** Breakeven quantities where TR(Q) = TC(Q) on (0, qMax]. */
  breakevenQuantities: number[];
  /** Profit lens interval where TR(Q) >= TC(Q), if any. */
  profitBand: { lowerQ: number; upperQ: number } | null;
  curvePoints: CostCurvePoint[];
  lrac: LracEnvelopeOutput;
}

const EPS = 1e-6;
const V2_SAFETY_FACTOR = 0.98;
const CURVE_SAMPLES = 180;

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getMaxSafeV2(v1: number, v3: number): number {
  const safeV1 = Math.max(1e-6, sanitizeFinite(v1, DEFAULT_FIRM_COST_PARAMS.v1));
  const safeV3 = Math.max(1e-6, sanitizeFinite(v3, DEFAULT_FIRM_COST_PARAMS.v3));
  return Math.sqrt(3 * safeV1 * safeV3) * V2_SAFETY_FACTOR;
}

function evalTvc(q: number, v1: number, v2: number, v3: number): number {
  return v1 * q - v2 * q * q + v3 * q * q * q;
}

function evalAvc(q: number, v1: number, v2: number, v3: number): number {
  return v1 - v2 * q + v3 * q * q;
}

function evalSmc(q: number, v1: number, v2: number, v3: number): number {
  return v1 - 2 * v2 * q + 3 * v3 * q * q;
}

function evalAtc(q: number, tfc: number, v1: number, v2: number, v3: number): number | null {
  if (q <= EPS) return null;
  return tfc / q + evalAvc(q, v1, v2, v3);
}

function evalPrice(
  q: number,
  regime: MarketRegimeCode,
  marketPrice: number,
  demandIntercept: number,
  demandSlope: number,
): number {
  if (regime === 1) {
    return demandIntercept - demandSlope * q;
  }
  return marketPrice;
}

function evalMr(
  q: number,
  regime: MarketRegimeCode,
  marketPrice: number,
  demandIntercept: number,
  demandSlope: number,
): number {
  if (regime === 1) {
    return demandIntercept - 2 * demandSlope * q;
  }
  return marketPrice;
}

function solveMinAtcQ(tfc: number, v2: number, v3: number, minAvcQ: number): number {
  if (tfc <= EPS) {
    return minAvcQ;
  }
  // Solve g(Q) = 2*v3*Q^3 - v2*Q^2 - TFC = 0 for Q > minAvcQ.
  // g(minAvcQ) = -TFC < 0 and g'(Q) > 0 strictly for all Q > minAvcQ.
  const g = (q: number) => 2 * v3 * q * q * q - v2 * q * q - tfc;
  let lo = Math.max(0, minAvcQ);
  let hi = Math.max(lo + 10, lo * 2, Math.cbrt(tfc / v3) + lo);
  for (let i = 0; i < 40 && g(hi) <= 0; i += 1) {
    hi *= 2;
  }
  for (let i = 0; i < 70; i += 1) {
    const mid = (lo + hi) * 0.5;
    if (g(mid) > 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return (lo + hi) * 0.5;
}

function solveMrEqSmc(
  regime: MarketRegimeCode,
  marketPrice: number,
  demandIntercept: number,
  demandSlope: number,
  v1: number,
  v2: number,
  v3: number,
): number | null {
  // 3*v3*Q^2 + 2*(b_eff - v2)*Q + (v1 - a_eff) = 0
  const aEff = regime === 1 ? demandIntercept : marketPrice;
  const bEff = regime === 1 ? demandSlope : 0;
  const A = 3 * v3;
  const B = 2 * (bEff - v2);
  const C = v1 - aEff;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  // Larger root satisfies second-order profit max condition: 2*A*Q + B = +sqrt(disc) >= 0
  const qRoot = (-B + Math.sqrt(disc)) / (2 * A);
  if (!Number.isFinite(qRoot) || qRoot < 0) return null;
  return qRoot;
}

function bisectRoot(
  fn: (q: number) => number,
  loInit: number,
  hiInit: number,
): number {
  let lo = loInit;
  let hi = hiInit;
  let fLo = fn(lo);
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) * 0.5;
    const fMid = fn(mid);
    if (Math.abs(fMid) < 1e-8) return mid;
    if ((fLo <= 0 && fMid <= 0) || (fLo >= 0 && fMid >= 0)) {
      lo = mid;
      fLo = fMid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) * 0.5;
}

export function classifyShutdownDecision(
  tr: number,
  tvc: number,
  tfc: number,
): ShutdownDecisionResult {
  const safeTr = sanitizeFinite(tr, 0);
  const safeTvc = sanitizeFinite(tvc, 0);
  const safeTfc = Math.max(0, sanitizeFinite(tfc, 0));
  const tc = safeTvc + safeTfc;
  const profit = safeTr - tc;
  const shutdownLoss = -safeTfc;
  const netAdvantageOfOperating = safeTr - safeTvc;

  let decision: FirmOperatingDecision;
  let shortRunAction: 'operate' | 'shutdown';
  let longRunAction: 'stay' | 'exit';

  if (safeTr >= tc - EPS) {
    decision = 'operate-profit';
    shortRunAction = 'operate';
    longRunAction = 'stay';
  } else if (safeTr >= safeTvc - EPS) {
    decision = 'operate-sr-exit-lr';
    shortRunAction = 'operate';
    longRunAction = 'exit';
  } else {
    decision = 'shutdown-sr-exit-lr';
    shortRunAction = 'shutdown';
    longRunAction = 'exit';
  }

  return {
    decision,
    shortRunAction,
    longRunAction,
    profit,
    shutdownLoss,
    netAdvantageOfOperating,
    minLongRunTr: tc,
  };
}

export function evaluateDiscreteCostSchedule(
  inputRows: DiscreteCostScheduleInputRow[],
): DiscreteCostScheduleSummary {
  const sorted = [...inputRows]
    .filter(
      (r) =>
        Number.isFinite(r.q) &&
        Number.isFinite(r.tc) &&
        Number.isFinite(r.price),
    )
    .sort((a, b) => a.q - b.q);

  if (sorted.length === 0) {
    const emptyRow: DiscreteCostScheduleRow = {
      q: 0,
      tc: 0,
      price: 0,
      tfc: 0,
      tvc: 0,
      tr: 0,
      profit: 0,
      mc: null,
      mr: null,
      atc: null,
      avc: null,
    };
    return {
      rows: [],
      breakevenQuantities: [],
      profitableRange: null,
      maxProfitRow: emptyRow,
      zeroOutputLoss: 0,
    };
  }

  const zeroRow = sorted.find((r) => Math.abs(r.q) <= EPS) ?? sorted[0]!;
  const tfc = Math.max(0, zeroRow.tc);

  const rows: DiscreteCostScheduleRow[] = sorted.map((row, idx) => {
    const tr = row.price * row.q;
    const tvc = row.tc - tfc;
    const profit = tr - row.tc;
    const prev = idx > 0 ? sorted[idx - 1] ?? null : null;
    const dq = prev ? row.q - prev.q : 0;
    const prevTr = prev ? prev.price * prev.q : 0;
    return {
      ...row,
      tfc,
      tvc,
      tr,
      profit,
      mc: prev && Math.abs(dq) > EPS ? (row.tc - prev.tc) / dq : null,
      mr: prev && Math.abs(dq) > EPS ? (tr - prevTr) / dq : null,
      atc: row.q > EPS ? row.tc / row.q : null,
      avc: row.q > EPS ? tvc / row.q : null,
    };
  });

  const breakevenQuantities: number[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const curr = rows[i]!;
    if (Math.abs(curr.profit) <= EPS) {
      const lastBe = breakevenQuantities[breakevenQuantities.length - 1];
      if (lastBe === undefined || Math.abs(lastBe - curr.q) > EPS) {
        breakevenQuantities.push(curr.q);
      }
    } else if (i > 0) {
      const prev = rows[i - 1]!;
      if (
        (prev.profit < -EPS && curr.profit > EPS) ||
        (prev.profit > EPS && curr.profit < -EPS)
      ) {
        const frac = -prev.profit / (curr.profit - prev.profit);
        breakevenQuantities.push(prev.q + frac * (curr.q - prev.q));
      }
    }
  }

  let profitableRange: { minQ: number; maxQ: number } | null = null;
  const firstBe = breakevenQuantities[0];
  const lastBe = breakevenQuantities[breakevenQuantities.length - 1];
  if (firstBe !== undefined && lastBe !== undefined && breakevenQuantities.length >= 2) {
    profitableRange = {
      minQ: firstBe,
      maxQ: lastBe,
    };
  } else {
    const positiveRows = rows.filter((r) => r.profit > EPS);
    const firstPos = positiveRows[0];
    const lastPos = positiveRows[positiveRows.length - 1];
    if (firstPos !== undefined && lastPos !== undefined) {
      profitableRange = {
        minQ: firstPos.q,
        maxQ: lastPos.q,
      };
    }
  }

  let maxProfitRow = rows[0]!;
  for (const row of rows) {
    if (row.profit > maxProfitRow.profit) {
      maxProfitRow = row;
    }
  }

  return {
    rows,
    breakevenQuantities,
    profitableRange,
    maxProfitRow,
    zeroOutputLoss: rows.find((r) => Math.abs(r.q) <= EPS)?.profit ?? -tfc,
  };
}

function buildLracEnvelope(
  mesQ: number,
  mesCost: number,
  qMax: number,
): LracEnvelopeOutput {
  const safeMesQ = Math.max(20, mesQ);
  const safeMesCost = Math.max(10, mesCost);
  const gamma = 0.58; // LRAC curvature relative to MES

  const evalLrac = (q: number) => {
    const rel = (q - safeMesQ) / safeMesQ;
    return safeMesCost * (1 + gamma * rel * rel);
  };
  const evalLracSlope = (q: number) => {
    return (2 * safeMesCost * gamma * (q - safeMesQ)) / (safeMesQ * safeMesQ);
  };

  const envelopePoints: Array<{ q: number; lrac: number }> = [];
  for (let i = 0; i <= 120; i += 1) {
    const q = (qMax * i) / 120;
    envelopePoints.push({ q, lrac: evalLrac(q) });
  }

  const baseCurvature = (safeMesCost * gamma) / (safeMesQ * safeMesQ);
  const scaleFactors = [0.42, 0.70, 1.0, 1.30, 1.58];
  const plantCurves: LracPlantCurve[] = scaleFactors.map((factor, idx) => {
    const tangencyQ = clamp(safeMesQ * factor, 4, qMax * 0.94);
    const tangencyCost = evalLrac(tangencyQ);
    const slope = evalLracSlope(tangencyQ);
    // Guarantee SATC_k(Q) >= LRAC(Q) everywhere with tangency at tangencyQ
    const extraBeta = baseCurvature * (idx === 2 ? 4.2 : idx === 1 || idx === 3 ? 4.6 : 5.2);
    const span = safeMesQ * 0.52;
    const startQ = Math.max(0, tangencyQ - span);
    const endQ = Math.min(qMax, tangencyQ + span);
    const points: Array<{ q: number; satc: number }> = [];
    const samples = 48;
    for (let j = 0; j <= samples; j += 1) {
      const q = startQ + ((endQ - startQ) * j) / samples;
      const dq = q - tangencyQ;
      const satc = tangencyCost + slope * dq + extraBeta * dq * dq;
      points.push({ q, satc });
    }
    return {
      id: `satc-${idx + 1}`,
      label: `SATC${idx + 1}`,
      tangencyQ,
      tangencyCost,
      points,
    };
  });

  return {
    mesQ: safeMesQ,
    mesCost: safeMesCost,
    envelopePoints,
    plantCurves,
  };
}

export function computeFirmCostBreakeven(
  params: FirmCostBreakevenParams,
): FirmCostBreakevenOutput {
  const rawRegime = Math.round(sanitizeFinite(params.marketRegime, DEFAULT_FIRM_COST_PARAMS.marketRegime));
  const regime: MarketRegimeCode = rawRegime === 1 ? 1 : rawRegime === 2 ? 2 : 0;

  const marketPrice = Math.max(0, sanitizeFinite(params.marketPrice, DEFAULT_FIRM_COST_PARAMS.marketPrice));
  const demandIntercept = Math.max(1, sanitizeFinite(params.demandIntercept, DEFAULT_FIRM_COST_PARAMS.demandIntercept));
  const demandSlope = Math.max(0, sanitizeFinite(params.demandSlope, DEFAULT_FIRM_COST_PARAMS.demandSlope));
  const tfc = Math.max(0, sanitizeFinite(params.tfc, DEFAULT_FIRM_COST_PARAMS.tfc));
  const v1 = Math.max(1, sanitizeFinite(params.v1, DEFAULT_FIRM_COST_PARAMS.v1));
  const v3 = Math.max(1e-4, sanitizeFinite(params.v3, DEFAULT_FIRM_COST_PARAMS.v3));
  const rawV2 = Math.max(0, sanitizeFinite(params.v2, DEFAULT_FIRM_COST_PARAMS.v2));

  const maxSafeV2 = getMaxSafeV2(v1, v3);
  const effectiveV2 = clamp(rawV2, 0, maxSafeV2);
  const v2WasClamped = rawV2 > maxSafeV2 + 1e-9;

  const minSmcQ = effectiveV2 / (3 * v3);
  const minSmc = evalSmc(minSmcQ, v1, effectiveV2, v3);

  const minAvcQ = effectiveV2 / (2 * v3);
  const shutdownPrice = evalAvc(minAvcQ, v1, effectiveV2, v3);

  const minAtcQ = solveMinAtcQ(tfc, effectiveV2, v3, minAvcQ);
  const breakevenPrice = evalAtc(minAtcQ, tfc, v1, effectiveV2, v3) ?? shutdownPrice;

  const qMrMc = solveMrEqSmc(
    regime,
    marketPrice,
    demandIntercept,
    demandSlope,
    v1,
    effectiveV2,
    v3,
  );

  let qStar = 0;
  let optimalDecision: ShutdownDecisionResult;

  if (qMrMc !== null && qMrMc > EPS) {
    const trCand = evalPrice(qMrMc, regime, marketPrice, demandIntercept, demandSlope) * qMrMc;
    const tvcCand = evalTvc(qMrMc, v1, effectiveV2, v3);
    const pCand = evalPrice(qMrMc, regime, marketPrice, demandIntercept, demandSlope);
    const candidateDecision = classifyShutdownDecision(trCand, tvcCand, tfc);

    if (pCand >= -EPS && candidateDecision.shortRunAction === 'operate') {
      qStar = qMrMc;
      optimalDecision = candidateDecision;
    } else {
      qStar = 0;
      optimalDecision = {
        decision: 'shutdown-sr-exit-lr',
        shortRunAction: 'shutdown',
        longRunAction: 'exit',
        profit: -tfc,
        shutdownLoss: -tfc,
        netAdvantageOfOperating: candidateDecision.netAdvantageOfOperating,
        minLongRunTr: candidateDecision.minLongRunTr,
      };
    }
  } else {
    qStar = 0;
    optimalDecision = {
      decision: 'shutdown-sr-exit-lr',
      shortRunAction: 'shutdown',
      longRunAction: 'exit',
      profit: -tfc,
      shutdownLoss: -tfc,
      netAdvantageOfOperating: 0,
      minLongRunTr: tfc,
    };
  }

  // Choose clean, stable horizontal axis span covering key thresholds and Q*
  const demandZeroQ =
    regime === 1 && demandSlope > 1e-4
      ? Math.min(240, demandIntercept / demandSlope)
      : 0;
  const qMaxRaw = Math.max(
    110,
    minAtcQ * 1.75,
    (qMrMc ?? 0) * 1.28,
    demandZeroQ > 0 ? Math.min(demandZeroQ * 0.92, minAtcQ * 2.1) : 0,
  );
  const qMax = Math.ceil(qMaxRaw / 10) * 10;

  const profitFn = (q: number) => {
    const p = evalPrice(q, regime, marketPrice, demandIntercept, demandSlope);
    return p * q - (tfc + evalTvc(q, v1, effectiveV2, v3));
  };

  // Build curve samples
  const curvePoints: CostCurvePoint[] = [];
  for (let i = 0; i <= CURVE_SAMPLES; i += 1) {
    const q = (qMax * i) / CURVE_SAMPLES;
    const price = evalPrice(q, regime, marketPrice, demandIntercept, demandSlope);
    const mr = evalMr(q, regime, marketPrice, demandIntercept, demandSlope);
    const smc = evalSmc(q, v1, effectiveV2, v3);
    const avc = evalAvc(q, v1, effectiveV2, v3);
    const atc = evalAtc(q, tfc, v1, effectiveV2, v3);
    const afc = q > EPS ? tfc / q : null;
    const tr = price * q;
    const tvc = evalTvc(q, v1, effectiveV2, v3);
    const tc = tfc + tvc;
    const profit = tr - tc;
    curvePoints.push({ q, price, mr, smc, avc, atc, afc, tr, tvc, tfc, tc, profit });
  }

  // Find exact breakeven quantities where profit(Q) = 0 on (0, qMax]
  const breakevenQuantities: number[] = [];
  for (let i = 1; i < curvePoints.length; i += 1) {
    const prev = curvePoints[i - 1]!;
    const curr = curvePoints[i]!;
    if (
      (prev.profit < 0 && curr.profit >= 0) ||
      (prev.profit > 0 && curr.profit <= 0)
    ) {
      const root = bisectRoot(profitFn, prev.q, curr.q);
      const lastRoot = breakevenQuantities[breakevenQuantities.length - 1];
      if (root > EPS && (lastRoot === undefined || Math.abs(root - lastRoot) > 0.25)) {
        breakevenQuantities.push(root);
      }
    }
  }

  let profitBand: { lowerQ: number; upperQ: number } | null = null;
  const firstRoot = breakevenQuantities[0];
  const secondRoot = breakevenQuantities[1];
  if (firstRoot !== undefined && secondRoot !== undefined) {
    profitBand = {
      lowerQ: firstRoot,
      upperQ: secondRoot,
    };
  } else if (firstRoot !== undefined) {
    if (profitFn(Math.min(qMax, firstRoot + 1)) > 0) {
      profitBand = { lowerQ: firstRoot, upperQ: qMax };
    }
  }

  const priceAtQStar = evalPrice(qStar, regime, marketPrice, demandIntercept, demandSlope);
  const mrAtQStar = evalMr(qStar, regime, marketPrice, demandIntercept, demandSlope);
  const smcAtQStar = evalSmc(qStar, v1, effectiveV2, v3);
  const avcAtQStar = evalAvc(qStar, v1, effectiveV2, v3);
  const atcAtQStar = evalAtc(qStar, tfc, v1, effectiveV2, v3);
  const trAtQStar = priceAtQStar * qStar;
  const tvcAtQStar = evalTvc(qStar, v1, effectiveV2, v3);
  const tcAtQStar = tfc + tvcAtQStar;
  const profitAtQStar = trAtQStar - tcAtQStar;

  const probeQ = clamp(
    sanitizeFinite(params.probeQ, DEFAULT_FIRM_COST_PARAMS.probeQ),
    0,
    qMax,
  );
  const probePrice = evalPrice(probeQ, regime, marketPrice, demandIntercept, demandSlope);
  const probeMr = evalMr(probeQ, regime, marketPrice, demandIntercept, demandSlope);
  const probeSmc = evalSmc(probeQ, v1, effectiveV2, v3);
  const probeAvc = evalAvc(probeQ, v1, effectiveV2, v3);
  const probeAtc = evalAtc(probeQ, tfc, v1, effectiveV2, v3);
  const probeTr = probePrice * probeQ;
  const probeTvc = evalTvc(probeQ, v1, effectiveV2, v3);
  const probeTc = tfc + probeTvc;
  const probeProfit = probeTr - probeTc;
  const probeDecision = classifyShutdownDecision(probeTr, probeTvc, tfc);

  const lrac = buildLracEnvelope(minAtcQ, breakevenPrice, qMax);

  return {
    regime,
    effectiveV2,
    maxSafeV2,
    v2WasClamped,
    qMax,
    minSmcQ,
    minSmc,
    minAvcQ,
    shutdownPrice,
    minAtcQ,
    breakevenPrice,
    qMrMc,
    qStar,
    priceAtQStar,
    mrAtQStar,
    smcAtQStar,
    avcAtQStar,
    atcAtQStar,
    trAtQStar,
    tvcAtQStar,
    tcAtQStar,
    profitAtQStar,
    optimalDecision,
    probe: {
      q: probeQ,
      price: probePrice,
      mr: probeMr,
      smc: probeSmc,
      avc: probeAvc,
      atc: probeAtc,
      tr: probeTr,
      tvc: probeTvc,
      tc: probeTc,
      profit: probeProfit,
      decision: probeDecision,
    },
    breakevenQuantities,
    profitBand,
    curvePoints,
    lrac,
  };
}
