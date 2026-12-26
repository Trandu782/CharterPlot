export interface CashFlowItem {
  t: number;
  cf: number;
}

export type NpvIrrScenarioMode = 0 | 1 | 2 | 3;

export interface NpvIrrCapitalAllocationParams {
  /**
   * 0 = Gerhardt Conventional
   * 1 = Unconventional Multi-IRR
   * 2 = Mutually Exclusive Crossover
   * 3 = Irregular Fractional XNPV/XIRR
   */
  scenarioMode: number;
  /** Required rate of return / hurdle rate (decimal, e.g. 0.10 = 10%). */
  discountRate: number;
  /** Uniform delay shift Δt >= 0 added to all future cash flows (t > 0). */
  delayShift: number;
  /** Marginal corporate tax rate applied to future operating cash flows (t > 0). */
  taxRate: number;
  cf0: number;
  cf1: number;
  cf2: number;
  cf3: number;
  cf4: number;
  cf5: number;
  [key: string]: number;
}

export const MIN_DISCOUNT_DENOM = 0.01;
export const DEFAULT_IRR_MIN_RATE = -0.95;
export const DEFAULT_IRR_MAX_RATE = 5.0;

export const DEFAULT_NPV_IRR_PARAMS: NpvIrrCapitalAllocationParams = {
  scenarioMode: 0,
  discountRate: 0.1,
  delayShift: 0,
  taxRate: 0,
  cf0: -50,
  cf1: 16,
  cf2: 16,
  cf3: 16,
  cf4: 16,
  cf5: 20,
};

/**
 * Companion mutually exclusive Project B: larger initial outlay and more
 * back-loaded inflows than Gerhardt base (Project A), creating a clear
 * crossover rate (~14.3%) and NPV-IRR ranking conflict below the crossover.
 */
export const MUTUALLY_EXCLUSIVE_PROJECT_B: readonly CashFlowItem[] = [
  { t: 0, cf: -70 },
  { t: 1, cf: 5 },
  { t: 2, cf: 10 },
  { t: 3, cf: 22 },
  { t: 4, cf: 36 },
  { t: 5, cf: 56 },
];

export interface PeriodBreakdownRow {
  t: number;
  unshiftedT: number;
  grossCf: number;
  afterTaxCf: number;
  discountFactor: number;
  pv: number;
  isSignFlip: boolean;
}

export interface NpvProfilePoint {
  r: number;
  npvA: number;
  npvUnshifted: number;
  npvB: number | null;
}

export interface ConflictRange {
  minRate: number;
  maxRate: number;
  npvWinner: 'A' | 'B';
  irrWinner: 'A' | 'B';
}

export interface NpvIrrCapitalAllocationOutput {
  scenarioMode: NpvIrrScenarioMode;
  modeLabel: string;
  discountRate: number;
  delayShift: number;
  taxRate: number;
  usesFractionalTiming: boolean;
  fractionalVariant: 'none' | 'xnpv-mid-outflow' | 'xirr-delayed-ramp';

  /** Active Project A schedule (after delayShift and taxRate). */
  schedule: CashFlowItem[];
  /** Project A schedule with delayShift = 0 (retaining current taxRate). */
  unshiftedSchedule: CashFlowItem[];
  /** Project B schedule (populated in Mode 2, null otherwise). */
  scheduleB: CashFlowItem[] | null;

  signChanges: number;
  isUnconventional: boolean;

  npv: number;
  unshiftedNpv: number;
  npvDeltaFromDelay: number;
  npvDerivative: number;

  pvInflows: number;
  pvOutflows: number;
  profitabilityIndex: number;

  /** All real IRRs discovered in [-0.95, 5.0] sorted ascending. */
  irrs: number[];
  /** Non-negative real IRRs sorted ascending. */
  positiveIrrs: number[];
  unshiftedIrrs: number[];
  primaryIrr: number | null;
  unshiftedPrimaryIrr: number | null;
  irrDeltaFromDelay: number | null;

  decision: 'accept' | 'reject';

  /** Mode 2 (Mutually Exclusive) comparison outputs. */
  npvB: number | null;
  irrsB: number[];
  primaryIrrB: number | null;
  crossoverRates: number[];
  allCrossoverRates: number[];
  primaryCrossoverRate: number | null;
  crossoverNpv: number | null;
  conflictRange: ConflictRange | null;
  isInConflictZone: boolean;
  preferredProject: 'A' | 'B' | 'tie' | 'neither';

  /** Period-by-period cash flow and PV strip rows. */
  periodRows: PeriodBreakdownRow[];

  /** Precomputed NPV(r) profile curve and domain bounds. */
  curveDomainMin: number;
  curveDomainMax: number;
  curvePoints: NpvProfilePoint[];
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function sanitizeMode(raw: number): NpvIrrScenarioMode {
  if (!Number.isFinite(raw)) return 0;
  const rounded = Math.round(raw);
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

/**
 * Normalize and aggregate a cash-flow schedule sorted by time t ascending.
 */
function normalizeSchedule(schedule: readonly CashFlowItem[]): CashFlowItem[] {
  const valid: CashFlowItem[] = [];
  for (const item of schedule) {
    if (!item || !Number.isFinite(item.t) || !Number.isFinite(item.cf)) continue;
    valid.push({ t: item.t, cf: item.cf });
  }
  valid.sort((a, b) => a.t - b.t);

  const merged: CashFlowItem[] = [];
  for (const item of valid) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.t - item.t) <= 1e-9) {
      last.cf += item.cf;
    } else {
      merged.push({ t: item.t, cf: item.cf });
    }
  }
  return merged;
}

/**
 * Shift all future cash flows (t > 0) forward by delayShift >= 0 years.
 */
export function applyDelayShift(
  schedule: readonly CashFlowItem[],
  delayShift: number,
): CashFlowItem[] {
  const shift = Math.max(0, sanitizeFinite(delayShift, 0));
  return schedule.map((item) => ({
    t: item.t > 0 ? item.t + shift : item.t,
    cf: item.cf,
  }));
}

/**
 * Apply marginal corporate tax factor (1 - taxRate) to future cash flows (t > 0),
 * preserving initial capital outlay at t = 0 (2027 CFA L1 V3 LM5 QS 4 convention).
 */
export function applyAfterTax(
  schedule: readonly CashFlowItem[],
  taxRate: number,
): CashFlowItem[] {
  const rate = Math.min(0.99, Math.max(0, sanitizeFinite(taxRate, 0)));
  const factor = 1 - rate;
  return schedule.map((item) => ({
    t: item.t,
    cf: item.t > 0 ? item.cf * factor : item.cf,
  }));
}

/**
 * Net Present Value supporting arbitrary fractional periods (NPV & XNPV):
 *   NPV(r) = sum_k CF_k / (1 + r)^(t_k)
 * Enforces strict denominator guard (1 + r >= 0.01).
 */
export function computeNpv(
  schedule: readonly CashFlowItem[],
  r: number,
): number {
  const safeR = sanitizeFinite(r, 0);
  const base = Math.max(MIN_DISCOUNT_DENOM, 1 + safeR);
  let sum = 0;

  for (const item of schedule) {
    if (!item || !Number.isFinite(item.t) || !Number.isFinite(item.cf)) continue;
    if (item.cf === 0) continue;
    const denom = Math.pow(base, item.t);
    if (!Number.isFinite(denom) || denom <= 0) continue;
    sum += item.cf / denom;
  }

  return Number.isFinite(sum) ? sum : 0;
}

/**
 * Exact analytical derivative of NPV(r) with respect to discount rate r:
 *   dNPV/dr = -sum_k [ t_k * CF_k / (1 + r)^(t_k + 1) ]
 * Enforces strict denominator guard (1 + r >= 0.01).
 */
export function computeNpvDerivative(
  schedule: readonly CashFlowItem[],
  r: number,
): number {
  const safeR = sanitizeFinite(r, 0);
  const base = Math.max(MIN_DISCOUNT_DENOM, 1 + safeR);
  let sum = 0;

  for (const item of schedule) {
    if (!item || !Number.isFinite(item.t) || !Number.isFinite(item.cf)) continue;
    if (item.cf === 0 || item.t === 0) continue;
    const denom = Math.pow(base, item.t + 1);
    if (!Number.isFinite(denom) || denom <= 0) continue;
    sum -= (item.t * item.cf) / denom;
  }

  return Number.isFinite(sum) ? sum : 0;
}

/**
 * Count strict sign changes across chronological non-zero cash flows.
 * Per Descartes' Rule of Signs, this provides an upper bound on positive real IRRs.
 */
export function countSignChanges(schedule: readonly CashFlowItem[]): number {
  const normalized = normalizeSchedule(schedule);
  let changes = 0;
  let prevSign = 0;

  for (const item of normalized) {
    if (Math.abs(item.cf) <= 1e-12) continue;
    const currSign = item.cf > 0 ? 1 : -1;
    if (prevSign !== 0 && currSign !== prevSign) {
      changes += 1;
    }
    prevSign = currSign;
  }

  return changes;
}

function refineBracketRoot(
  schedule: readonly CashFlowItem[],
  left: number,
  right: number,
  fLeft: number,
  fRight: number,
): number | null {
  let lo = left;
  let hi = right;
  let fLo = fLeft;
  let fHi = fRight;

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi)) return null;
  if (Math.abs(fLo) <= 1e-12) return lo;
  if (Math.abs(fHi) <= 1e-12) return hi;
  if (fLo * fHi > 0) return null;

  let x = 0.5 * (lo + hi);
  for (let iter = 0; iter < 80; iter += 1) {
    const fx = computeNpv(schedule, x);
    if (!Number.isFinite(fx)) {
      x = 0.5 * (lo + hi);
      continue;
    }
    if (Math.abs(fx) <= 1e-12 || Math.abs(hi - lo) <= 1e-12) {
      return x;
    }

    if (fLo * fx <= 0) {
      hi = x;
      fHi = fx;
    } else {
      lo = x;
      fLo = fx;
    }

    const dfx = computeNpvDerivative(schedule, x);
    let next = Number.NaN;
    if (Number.isFinite(dfx) && Math.abs(dfx) > 1e-14) {
      next = x - fx / dfx;
    }

    if (!Number.isFinite(next) || next <= lo || next >= hi) {
      next = 0.5 * (lo + hi);
    }
    x = next;
  }

  return 0.5 * (lo + hi);
}

function refineTangencyRoot(
  schedule: readonly CashFlowItem[],
  left: number,
  right: number,
): number | null {
  let lo = left;
  let hi = right;
  let dLo = computeNpvDerivative(schedule, lo);
  const dHi = computeNpvDerivative(schedule, hi);
  if (!Number.isFinite(dLo) || !Number.isFinite(dHi) || dLo * dHi > 0) {
    return null;
  }

  for (let iter = 0; iter < 60; iter += 1) {
    const mid = 0.5 * (lo + hi);
    const dMid = computeNpvDerivative(schedule, mid);
    if (Math.abs(dMid) <= 1e-12 || Math.abs(hi - lo) <= 1e-12) {
      return mid;
    }
    if (dLo * dMid <= 0) {
      hi = mid;
    } else {
      lo = mid;
      dLo = dMid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Discover ALL real IRR roots in [minRate, maxRate] (default [-0.95, 5.0])
 * using dense sign-change bracketing + safeguarded Newton-bisection refinement.
 * Handles single roots, multiple roots (e.g. [-1000, 5000, -6000] -> [1.0, 2.0]),
 * tangency double roots, and zero-root schedules with zero NaN/Infinity.
 */
export function findAllIrrs(
  schedule: readonly CashFlowItem[],
  minRate = DEFAULT_IRR_MIN_RATE,
  maxRate = DEFAULT_IRR_MAX_RATE,
): number[] {
  const normalized = normalizeSchedule(schedule);
  if (normalized.length < 2) return [];

  const maxAbsCf = normalized.reduce((acc, item) => Math.max(acc, Math.abs(item.cf)), 0);
  if (maxAbsCf <= 1e-12) return [];
  if (countSignChanges(normalized) === 0) return [];

  const loBound = Math.max(-0.99, sanitizeFinite(minRate, DEFAULT_IRR_MIN_RATE));
  const hiBound = Math.max(loBound + 0.01, sanitizeFinite(maxRate, DEFAULT_IRR_MAX_RATE));

  // Build dense non-uniform grid: finer spacing near low/moderate discount rates
  const grid: number[] = [];
  const pushSegment = (start: number, end: number, step: number) => {
    if (end <= start) return;
    const clampedStart = Math.max(loBound, start);
    const clampedEnd = Math.min(hiBound, end);
    if (clampedEnd < clampedStart) return;
    const count = Math.max(1, Math.ceil((clampedEnd - clampedStart) / step));
    for (let i = 0; i <= count; i += 1) {
      const r = clampedStart + ((clampedEnd - clampedStart) * i) / count;
      const last = grid[grid.length - 1];
      if (last === undefined || r - last > 1e-9) {
        grid.push(r);
      }
    }
  };

  pushSegment(loBound, Math.min(hiBound, 1.0), 0.005);
  pushSegment(Math.max(loBound, 1.0), Math.min(hiBound, 3.0), 0.01);
  pushSegment(Math.max(loBound, 3.0), hiBound, 0.02);

  if (grid.length < 2) return [];

  const values = grid.map((r) => computeNpv(normalized, r));
  const candidates: number[] = [];
  const residualTol = Math.max(1e-6, maxAbsCf * 1e-6);

  for (let i = 0; i < grid.length; i += 1) {
    const r = grid[i];
    const f = values[i];
    if (r === undefined || f === undefined || !Number.isFinite(f)) continue;

    if (Math.abs(f) <= 1e-10 * Math.max(1, maxAbsCf)) {
      candidates.push(r);
      continue;
    }

    if (i < grid.length - 1) {
      const rNext = grid[i + 1];
      const fNext = values[i + 1];
      if (
        rNext !== undefined &&
        fNext !== undefined &&
        Number.isFinite(fNext) &&
        f * fNext < 0
      ) {
        const root = refineBracketRoot(normalized, r, rNext, f, fNext);
        if (root !== null && Number.isFinite(root)) {
          candidates.push(root);
        }
      }
    }

    // Detect near-tangent double roots where NPV touches zero without sign flip
    if (i > 0 && i < grid.length - 1) {
      const rPrev = grid[i - 1];
      const rNext = grid[i + 1];
      const fPrev = values[i - 1];
      const fNext = values[i + 1];
      if (
        rPrev !== undefined &&
        rNext !== undefined &&
        fPrev !== undefined &&
        fNext !== undefined
      ) {
        const isLocalMin = f <= fPrev && f <= fNext && f >= 0 && f < maxAbsCf * 0.01;
        const isLocalMax = f >= fPrev && f >= fNext && f <= 0 && -f < maxAbsCf * 0.01;
        if (isLocalMin || isLocalMax) {
          const tanRoot = refineTangencyRoot(normalized, rPrev, rNext);
          if (tanRoot !== null && Math.abs(computeNpv(normalized, tanRoot)) < residualTol) {
            candidates.push(tanRoot);
          }
        }
      }
    }
  }

  // Filter valid roots and deduplicate within 1e-5
  const verified = candidates
    .filter(
      (r) =>
        Number.isFinite(r) &&
        r >= loBound - 1e-7 &&
        r <= hiBound + 1e-7 &&
        Math.abs(computeNpv(normalized, r)) <= residualTol,
    )
    .sort((a, b) => a - b);

  const unique: number[] = [];
  for (const r of verified) {
    const clamped = Math.min(hiBound, Math.max(loBound, r));
    const prev = unique[unique.length - 1];
    if (prev !== undefined && Math.abs(clamped - prev) < 1e-4) {
      // Keep the candidate with smaller |NPV(r)|
      if (
        Math.abs(computeNpv(normalized, clamped)) <
        Math.abs(computeNpv(normalized, prev))
      ) {
        unique[unique.length - 1] = clamped;
      }
    } else {
      unique.push(clamped);
    }
  }

  return unique;
}

/**
 * Find all real crossover rates where NPV_A(r*) === NPV_B(r*) by solving
 * for all real roots of the incremental cash-flow schedule (A - B).
 */
export function findCrossoverRates(
  scheduleA: readonly CashFlowItem[],
  scheduleB: readonly CashFlowItem[],
  minRate = DEFAULT_IRR_MIN_RATE,
  maxRate = DEFAULT_IRR_MAX_RATE,
): number[] {
  const normA = normalizeSchedule(scheduleA);
  const normB = normalizeSchedule(scheduleB);

  const combined: CashFlowItem[] = [
    ...normA.map((item) => ({ t: item.t, cf: item.cf })),
    ...normB.map((item) => ({ t: item.t, cf: -item.cf })),
  ];
  const diffSchedule = normalizeSchedule(combined).filter(
    (item) => Math.abs(item.cf) > 1e-12,
  );

  if (diffSchedule.length < 2) return [];
  return findAllIrrs(diffSchedule, minRate, maxRate);
}

function buildRawModeSchedules(params: NpvIrrCapitalAllocationParams): {
  mode: NpvIrrScenarioMode;
  modeLabel: string;
  rawScheduleA: CashFlowItem[];
  rawScheduleB: CashFlowItem[] | null;
  usesFractionalTiming: boolean;
  fractionalVariant: 'none' | 'xnpv-mid-outflow' | 'xirr-delayed-ramp';
} {
  const mode = sanitizeMode(params.scenarioMode);
  const cf0 = sanitizeFinite(params.cf0, DEFAULT_NPV_IRR_PARAMS.cf0);
  const cf1 = sanitizeFinite(params.cf1, DEFAULT_NPV_IRR_PARAMS.cf1);
  const cf2 = sanitizeFinite(params.cf2, DEFAULT_NPV_IRR_PARAMS.cf2);
  const cf3 = sanitizeFinite(params.cf3, DEFAULT_NPV_IRR_PARAMS.cf3);
  const cf4 = sanitizeFinite(params.cf4, DEFAULT_NPV_IRR_PARAMS.cf4);
  const cf5 = sanitizeFinite(params.cf5, DEFAULT_NPV_IRR_PARAMS.cf5);

  if (mode === 1) {
    // Unconventional Multi-IRR mode:
    // At default sliders (cf0 = -50, cf1 = 16, cf2 = 16), produces exact [-1000, 5000, -6000]
    // with dual real roots at 100% and 200%. Editing cf0 scales dollar magnitude;
    // editing cf1/cf2 smoothly perturbs the mid-period inflow and reclamation outflow.
    const scale = Math.max(0.1, Math.abs(cf0) / 50);
    const multiCf0 = -1000 * scale;
    const multiCf1 = 5000 * scale + (cf1 - DEFAULT_NPV_IRR_PARAMS.cf1) * 50;
    const multiCf2 = -6000 * scale + (cf2 - DEFAULT_NPV_IRR_PARAMS.cf2) * 50;
    return {
      mode,
      modeLabel: 'Unconventional Multi-IRR',
      rawScheduleA: [
        { t: 0, cf: multiCf0 },
        { t: 1, cf: multiCf1 },
        { t: 2, cf: multiCf2 },
      ],
      rawScheduleB: null,
      usesFractionalTiming: false,
      fractionalVariant: 'none',
    };
  }

  if (mode === 2) {
    return {
      mode,
      modeLabel: 'Mutually Exclusive Crossover',
      rawScheduleA: [
        { t: 0, cf: cf0 },
        { t: 1, cf: cf1 },
        { t: 2, cf: cf2 },
        { t: 3, cf: cf3 },
        { t: 4, cf: cf4 },
        { t: 5, cf: cf5 },
      ],
      rawScheduleB: MUTUALLY_EXCLUSIVE_PROJECT_B.map((item) => ({ ...item })),
      usesFractionalTiming: false,
      fractionalVariant: 'none',
    };
  }

  if (mode === 3) {
    // Irregular Fractional XNPV / XIRR mode:
    // Supports Example 7 delayed ramp [0, 1, 2, 2.5, 3, 4, 5] when cf1 <= 0 & cf2 <= 2,
    // and Example 5 mid-year outflow [0, 1, 1.5, 2, 3, 4, 5] otherwise.
    const isDelayedRamp = cf1 <= 0 && cf2 <= 2 && cf3 >= 8;
    if (isDelayedRamp) {
      return {
        mode,
        modeLabel: 'Irregular Fractional XNPV / XIRR',
        rawScheduleA: [
          { t: 0, cf: cf0 },
          { t: 1, cf: cf1 },
          { t: 2, cf: cf2 },
          { t: 2.5, cf: 3 },
          { t: 3, cf: cf3 },
          { t: 4, cf: cf4 },
          { t: 5, cf: cf5 },
        ],
        rawScheduleB: null,
        usesFractionalTiming: true,
        fractionalVariant: 'xirr-delayed-ramp',
      };
    }

    return {
      mode,
      modeLabel: 'Irregular Fractional XNPV / XIRR',
      rawScheduleA: [
        { t: 0, cf: cf0 },
        { t: 1, cf: cf1 },
        { t: 1.5, cf: -5 },
        { t: 2, cf: cf2 },
        { t: 3, cf: cf3 },
        { t: 4, cf: cf4 },
        { t: 5, cf: cf5 },
      ],
      rawScheduleB: null,
      usesFractionalTiming: true,
      fractionalVariant: 'xnpv-mid-outflow',
    };
  }

  return {
    mode: 0,
    modeLabel: 'Gerhardt Conventional',
    rawScheduleA: [
      { t: 0, cf: cf0 },
      { t: 1, cf: cf1 },
      { t: 2, cf: cf2 },
      { t: 3, cf: cf3 },
      { t: 4, cf: cf4 },
      { t: 5, cf: cf5 },
    ],
    rawScheduleB: null,
    usesFractionalTiming: false,
    fractionalVariant: 'none',
  };
}

function pickPrimaryIrr(irrs: readonly number[]): number | null {
  const first = irrs[0];
  if (first === undefined) return null;
  const nonNeg = irrs.find((r) => r >= -1e-9);
  return nonNeg !== undefined ? Math.max(0, nonNeg) : first;
}

function computeConflictRange(
  scheduleA: readonly CashFlowItem[],
  scheduleB: readonly CashFlowItem[],
  primaryIrrA: number | null,
  primaryIrrB: number | null,
  positiveCrossovers: readonly number[],
  curveDomainMax: number,
): ConflictRange | null {
  if (primaryIrrA === null || primaryIrrB === null) return null;
  if (Math.abs(primaryIrrA - primaryIrrB) < 1e-4) return null;

  const irrWinner: 'A' | 'B' = primaryIrrA > primaryIrrB ? 'A' : 'B';

  // Partition [0, curveDomainMax] by positive crossover rates and find the widest interval
  // where NPV ranking strictly opposes IRR ranking and the NPV winner has NPV > 0.
  const knots = [
    0,
    ...positiveCrossovers.filter((r) => r > 1e-5 && r < curveDomainMax - 1e-5),
    curveDomainMax,
  ].sort((a, b) => a - b);

  let best: ConflictRange | null = null;
  for (let i = 0; i < knots.length - 1; i += 1) {
    const start = knots[i];
    const end = knots[i + 1];
    if (start === undefined || end === undefined || end - start < 1e-4) continue;
    const mid = 0.5 * (start + end);
    const nA = computeNpv(scheduleA, mid);
    const nB = computeNpv(scheduleB, mid);
    if (Math.abs(nA - nB) < 1e-6) continue;

    const npvWinner: 'A' | 'B' = nA > nB ? 'A' : 'B';
    const winnerNpv = npvWinner === 'A' ? nA : nB;
    if (npvWinner !== irrWinner && winnerNpv > 0) {
      // Cap the conflict zone upper edge where the NPV winner drops below zero (its IRR)
      const winnerIrr = npvWinner === 'A' ? primaryIrrA : primaryIrrB;
      const effectiveEnd = Math.min(end, winnerIrr);
      if (effectiveEnd - start > 1e-4) {
        if (!best || effectiveEnd - start > best.maxRate - best.minRate) {
          best = {
            minRate: start,
            maxRate: effectiveEnd,
            npvWinner,
            irrWinner,
          };
        }
      }
    }
  }

  return best;
}

/**
 * Pure deterministic engine for Volume 3 LM 5:
 * NPV, IRR, XNPV, XIRR, Multiple IRRs, Mutually Exclusive Crossover,
 * After-Tax Adjustment, and Cash-Flow Delay Sensitivity.
 */
export function computeNpvIrrCapitalAllocation(
  rawParams: NpvIrrCapitalAllocationParams,
): NpvIrrCapitalAllocationOutput {
  const {
    mode,
    modeLabel,
    rawScheduleA,
    rawScheduleB,
    usesFractionalTiming,
    fractionalVariant,
  } = buildRawModeSchedules(rawParams);

  const maxAllowedRate = mode === 1 ? 2.5 : 0.4;
  const discountRate = Math.min(
    maxAllowedRate,
    Math.max(0, sanitizeFinite(rawParams.discountRate, DEFAULT_NPV_IRR_PARAMS.discountRate)),
  );
  const delayShift = Math.min(
    2.0,
    Math.max(0, sanitizeFinite(rawParams.delayShift, DEFAULT_NPV_IRR_PARAMS.delayShift)),
  );
  const taxRate = Math.min(
    0.5,
    Math.max(0, sanitizeFinite(rawParams.taxRate, DEFAULT_NPV_IRR_PARAMS.taxRate)),
  );

  const unshiftedSchedule = applyAfterTax(rawScheduleA, taxRate);
  const schedule = applyDelayShift(unshiftedSchedule, delayShift);

  const scheduleB = rawScheduleB
    ? applyDelayShift(applyAfterTax(rawScheduleB, taxRate), delayShift)
    : null;

  const signChanges = countSignChanges(schedule);
  const isUnconventional = signChanges > 1;

  const npv = computeNpv(schedule, discountRate);
  const unshiftedNpv = computeNpv(unshiftedSchedule, discountRate);
  const npvDeltaFromDelay = npv - unshiftedNpv;
  const npvDerivative = computeNpvDerivative(schedule, discountRate);

  const baseDenom = Math.max(MIN_DISCOUNT_DENOM, 1 + discountRate);
  let pvInflows = 0;
  let pvOutflows = 0;
  let prevNonZeroSign = 0;

  const periodRows: PeriodBreakdownRow[] = schedule.map((item, idx) => {
    const rawItem = rawScheduleA[idx] ?? item;
    const discountFactor = 1 / Math.pow(baseDenom, item.t);
    const pv = item.cf * discountFactor;

    if (item.cf > 0) pvInflows += pv;
    else if (item.cf < 0) pvOutflows += Math.abs(pv);

    let isSignFlip = false;
    if (Math.abs(item.cf) > 1e-12) {
      const sign = item.cf > 0 ? 1 : -1;
      if (prevNonZeroSign !== 0 && sign !== prevNonZeroSign) {
        isSignFlip = true;
      }
      prevNonZeroSign = sign;
    }

    return {
      t: item.t,
      unshiftedT: rawItem.t,
      grossCf: rawItem.cf,
      afterTaxCf: item.cf,
      discountFactor,
      pv,
      isSignFlip,
    };
  });

  const profitabilityIndex = pvOutflows > 1e-9 ? pvInflows / pvOutflows : 0;

  const irrs = findAllIrrs(schedule, DEFAULT_IRR_MIN_RATE, DEFAULT_IRR_MAX_RATE);
  const positiveIrrs = irrs.filter((r) => r >= -1e-9).map((r) => Math.max(0, r));
  const unshiftedIrrs = findAllIrrs(
    unshiftedSchedule,
    DEFAULT_IRR_MIN_RATE,
    DEFAULT_IRR_MAX_RATE,
  );
  const primaryIrr = pickPrimaryIrr(irrs);
  const unshiftedPrimaryIrr = pickPrimaryIrr(unshiftedIrrs);
  const irrDeltaFromDelay =
    primaryIrr !== null && unshiftedPrimaryIrr !== null
      ? primaryIrr - unshiftedPrimaryIrr
      : null;

  const decision: 'accept' | 'reject' = npv >= -1e-9 ? 'accept' : 'reject';

  // Mode 2: Mutually exclusive comparison
  const npvB = scheduleB ? computeNpv(scheduleB, discountRate) : null;
  const irrsB = scheduleB
    ? findAllIrrs(scheduleB, DEFAULT_IRR_MIN_RATE, DEFAULT_IRR_MAX_RATE)
    : [];
  const primaryIrrB = pickPrimaryIrr(irrsB);
  const allCrossoverRates = scheduleB
    ? findCrossoverRates(schedule, scheduleB, DEFAULT_IRR_MIN_RATE, DEFAULT_IRR_MAX_RATE)
    : [];
  const crossoverRates = allCrossoverRates
    .filter((r) => r >= -1e-9)
    .map((r) => Math.max(0, r));

  // Determine clean x-axis curve window
  let curveDomainMin = 0;
  let curveDomainMax = 0.4;

  if (mode === 1) {
    const maxPosRoot = positiveIrrs[positiveIrrs.length - 1] ?? 2.0;
    const minPosRoot = positiveIrrs[0] ?? 1.0;
    curveDomainMax = Math.min(3.5, Math.max(2.5, maxPosRoot * 1.25, discountRate * 1.1));
    // Focus window on the multi-IRR positive arch when hurdle is near/above 55%
    if (positiveIrrs.length >= 2 && minPosRoot >= 0.7 && discountRate >= 0.55) {
      curveDomainMin = Math.max(0, Math.min(minPosRoot - 0.35, discountRate - 0.1));
    } else {
      curveDomainMin = 0;
    }
  } else {
    const maxRelevant = Math.max(
      0.35,
      discountRate * 1.15,
      primaryIrr !== null && primaryIrr <= 1.2 ? primaryIrr * 1.2 : 0.35,
      primaryIrrB !== null && primaryIrrB <= 1.2 ? primaryIrrB * 1.2 : 0.35,
    );
    curveDomainMax = Math.min(1.0, Math.max(0.4, Math.ceil(maxRelevant * 20) / 20));
  }

  const primaryCrossoverRate =
    crossoverRates.find((r) => r <= curveDomainMax + 1e-6) ??
    crossoverRates[0] ??
    null;
  const crossoverNpv =
    primaryCrossoverRate !== null ? computeNpv(schedule, primaryCrossoverRate) : null;

  const conflictRange =
    scheduleB !== null
      ? computeConflictRange(
          schedule,
          scheduleB,
          primaryIrr,
          primaryIrrB,
          crossoverRates,
          curveDomainMax,
        )
      : null;

  const isInConflictZone =
    conflictRange !== null &&
    discountRate >= conflictRange.minRate - 1e-6 &&
    discountRate <= conflictRange.maxRate + 1e-6;

  let preferredProject: 'A' | 'B' | 'tie' | 'neither' =
    npv >= -1e-9 ? 'A' : 'neither';
  if (npvB !== null) {
    if (npv < -1e-9 && npvB < -1e-9) {
      preferredProject = 'neither';
    } else if (Math.abs(npv - npvB) < 1e-6) {
      preferredProject = 'tie';
    } else {
      preferredProject = npv > npvB ? 'A' : 'B';
    }
  }

  // Generate 121 deterministic curve samples across [curveDomainMin, curveDomainMax]
  const numSamples = 120;
  const curvePoints: NpvProfilePoint[] = [];
  for (let i = 0; i <= numSamples; i += 1) {
    const r =
      curveDomainMin + ((curveDomainMax - curveDomainMin) * i) / numSamples;
    curvePoints.push({
      r,
      npvA: computeNpv(schedule, r),
      npvUnshifted: computeNpv(unshiftedSchedule, r),
      npvB: scheduleB ? computeNpv(scheduleB, r) : null,
    });
  }

  return {
    scenarioMode: mode,
    modeLabel,
    discountRate,
    delayShift,
    taxRate,
    usesFractionalTiming,
    fractionalVariant,
    schedule,
    unshiftedSchedule,
    scheduleB,
    signChanges,
    isUnconventional,
    npv,
    unshiftedNpv,
    npvDeltaFromDelay,
    npvDerivative,
    pvInflows,
    pvOutflows,
    profitabilityIndex,
    irrs,
    positiveIrrs,
    unshiftedIrrs,
    primaryIrr,
    unshiftedPrimaryIrr,
    irrDeltaFromDelay,
    decision,
    npvB,
    irrsB,
    primaryIrrB,
    crossoverRates,
    allCrossoverRates,
    primaryCrossoverRate,
    crossoverNpv,
    conflictRange,
    isInConflictZone,
    preferredProject,
    periodRows,
    curveDomainMin,
    curveDomainMax,
    curvePoints,
  };
}
