export interface TwrMwrParams {
  [key: string]: number;
  /** Subperiod 1 holding period return (decimal, e.g., -0.50 for -50%). */
  r1: number;
  /** Subperiod 2 holding period return (decimal). */
  r2: number;
  /** Subperiod 3 holding period return (decimal). */
  r3: number;
  /** Initial capital contribution at t = 0 (positive inflow into portfolio). */
  c0: number;
  /** Net external cash flow at t = 1 (positive = contribution, negative = withdrawal). */
  c1: number;
  /** Net external cash flow at t = 2 (positive = contribution, negative = withdrawal). */
  c2: number;
  /** Number of equal subperiods per year (1, 3, 4, or 12). */
  periodsPerYear: number;
}

export const DEFAULT_TWR_MWR_PARAMS: TwrMwrParams = {
  r1: -0.5,
  r2: 0.1,
  r3: 0.1,
  c0: 1000,
  c1: 10000,
  c2: 1000,
  periodsPerYear: 1,
};

const VALID_PERIODS = [1, 3, 4, 12] as const;
const MIN_RETURN = -0.95;
const MAX_RETURN = 3.0;
const IRR_MIN_RATE = -0.99;
const IRR_MAX_RATE = 10.0;
const IRR_TOL = 1e-10;
const IRR_MAX_ITER = 120;

export interface TwrResult {
  grossTwr: number;
  periodicTwr: number;
  annualizedTwr: number;
  arithmeticMean: number;
  totalYears: number;
  growthMultiple: number;
}

export interface IrrResult {
  irr: number;
  converged: boolean;
  signChanges: number;
  multipleSignChanges: boolean;
  npvAtRoot: number;
}

export interface SubperiodPoint {
  period: number;
  label: string;
  subperiodReturn: number;
  beginningValue: number;
  preFlowValue: number;
  requestedFlow: number;
  externalFlow: number;
  postFlowValue: number;
  investorCashFlow: number;
  investmentGain: number;
  wasWithdrawalClamped: boolean;
}

export interface NpvCurvePoint {
  rate: number;
  npv: number;
}

export interface TwrMwrAnalytics {
  periodsPerYear: number;
  returns: [number, number, number];
  timeline: SubperiodPoint[];
  /** Investor-perspective cash flows [CF0, CF1, CF2, CF3]. Contributions are negative; ending value is positive. */
  cashFlows: [number, number, number, number];
  beginningValue: number;
  endingValue: number;
  totalNetContributed: number;
  totalInvestmentGain: number;
  grossTwr: number;
  periodicTwr: number;
  annualizedTwr: number;
  arithmeticMean: number;
  totalYears: number;
  periodicMwr: number;
  annualizedMwr: number;
  mwrConverged: boolean;
  mwrSignChanges: number;
  mwrHasMultipleRoots: boolean;
  npvAtMwr: number;
  npvAtTwr: number;
  /** Annualized MWR minus annualized TWR (returns 0 if MWR did not converge). */
  timingSpreadAnnual: number;
  /** Periodic MWR minus periodic TWR (returns 0 if MWR did not converge). */
  timingSpreadPeriodic: number;
  anyWithdrawalClamped: boolean;
  npvCurvePoints: NpvCurvePoint[];
  npvDomain: [number, number];
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function sanitizePeriodsPerYear(raw: number): number {
  if (!Number.isFinite(raw)) return 1;
  let nearest: number = VALID_PERIODS[0];
  let bestDist = Math.abs(raw - nearest);
  for (const candidate of VALID_PERIODS) {
    const dist = Math.abs(raw - candidate);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = candidate;
    }
  }
  return nearest;
}

/**
 * Compute linked gross, periodic geometric, annualized TWR, and arithmetic mean
 * from an ordered sequence of equal-length subperiod holding period returns.
 */
export function computeTwrFromReturns(
  returns: readonly number[],
  periodsPerYear = 1,
): TwrResult {
  const m = sanitizePeriodsPerYear(periodsPerYear);
  const clean = returns.map((r) => {
    const v = sanitizeFinite(r, 0);
    return Math.max(-0.9999, v);
  });
  const n = clean.length;
  if (n === 0) {
    return {
      grossTwr: 0,
      periodicTwr: 0,
      annualizedTwr: 0,
      arithmeticMean: 0,
      totalYears: 0,
      growthMultiple: 1,
    };
  }

  let growthMultiple = 1;
  let sum = 0;
  for (const r of clean) {
    growthMultiple *= 1 + r;
    sum += r;
  }

  const grossTwr = growthMultiple - 1;
  const totalYears = n / m;
  const periodicTwr = growthMultiple > 0 ? Math.pow(growthMultiple, 1 / n) - 1 : -1;
  const annualizedTwr = growthMultiple > 0 ? Math.pow(growthMultiple, m / n) - 1 : -1;
  const arithmeticMean = sum / n;

  return {
    grossTwr,
    periodicTwr,
    annualizedTwr,
    arithmeticMean,
    totalYears,
    growthMultiple,
  };
}

/**
 * Evaluate Net Present Value at periodic discount rate `rate`.
 * Returns NaN if `rate <= -1`.
 */
export function computeNpv(cashFlows: readonly number[], rate: number): number {
  if (!Number.isFinite(rate) || rate <= -1) return Number.NaN;
  const onePlusR = 1 + rate;
  let total = 0;
  let discount = 1;
  for (let t = 0; t < cashFlows.length; t++) {
    const cf = sanitizeFinite(cashFlows[t] ?? 0, 0);
    total += cf / discount;
    discount *= onePlusR;
  }
  return total;
}

/**
 * Evaluate d(NPV)/dr at periodic discount rate `rate`.
 */
export function computeNpvDerivative(cashFlows: readonly number[], rate: number): number {
  if (!Number.isFinite(rate) || rate <= -1) return Number.NaN;
  const onePlusR = 1 + rate;
  let deriv = 0;
  let discountNext = onePlusR * onePlusR;
  for (let t = 1; t < cashFlows.length; t++) {
    const cf = sanitizeFinite(cashFlows[t] ?? 0, 0);
    deriv += (-t * cf) / discountNext;
    discountNext *= onePlusR;
  }
  return deriv;
}

function countSignChanges(cashFlows: readonly number[]): number {
  let changes = 0;
  let prevSign = 0;
  for (const raw of cashFlows) {
    const cf = sanitizeFinite(raw, 0);
    if (Math.abs(cf) < 1e-12) continue;
    const sign = cf > 0 ? 1 : -1;
    if (prevSign !== 0 && sign !== prevSign) {
      changes += 1;
    }
    prevSign = sign;
  }
  return changes;
}

function buildSearchGrid(): number[] {
  const pts: number[] = [];
  for (let r = IRR_MIN_RATE; r < -0.5; r += 0.01) pts.push(Number(r.toFixed(4)));
  for (let r = -0.5; r < 1.0; r += 0.005) pts.push(Number(r.toFixed(4)));
  for (let r = 1.0; r < 4.0; r += 0.05) pts.push(Number(r.toFixed(4)));
  for (let r = 4.0; r <= IRR_MAX_RATE; r += 0.2) pts.push(Number(r.toFixed(4)));
  if (pts[pts.length - 1] !== IRR_MAX_RATE) pts.push(IRR_MAX_RATE);
  return pts;
}

const IRR_GRID = buildSearchGrid();

/**
 * Robust safeguarded Newton-Raphson + bisection root-finder for IRR over (-0.99, 10.0].
 * When multiple sign changes produce multiple real roots, selects the bracket closest to 0.
 */
export function solveIrrDetailed(cashFlows: readonly number[]): IrrResult {
  const clean = cashFlows.map((c) => sanitizeFinite(c, 0));
  const signChanges = countSignChanges(clean);
  const multipleSignChanges = signChanges > 1;

  if (clean.length < 2 || signChanges === 0) {
    return {
      irr: Number.NaN,
      converged: false,
      signChanges,
      multipleSignChanges,
      npvAtRoot: Number.NaN,
    };
  }

  // Scale cash flows to improve numerical conditioning
  const maxAbs = clean.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (maxAbs === 0) {
    return {
      irr: Number.NaN,
      converged: false,
      signChanges,
      multipleSignChanges,
      npvAtRoot: Number.NaN,
    };
  }
  const scaled = clean.map((c) => c / maxAbs);

  // Locate sign-change brackets across the deterministic search grid
  const brackets: Array<[number, number]> = [];
  let prevR = IRR_GRID[0] ?? IRR_MIN_RATE;
  let prevVal = computeNpv(scaled, prevR);

  if (Math.abs(prevVal) <= IRR_TOL) {
    return {
      irr: prevR,
      converged: true,
      signChanges,
      multipleSignChanges,
      npvAtRoot: computeNpv(clean, prevR),
    };
  }

  for (let i = 1; i < IRR_GRID.length; i++) {
    const r = IRR_GRID[i] as number;
    const val = computeNpv(scaled, r);
    if (!Number.isFinite(val)) {
      prevR = r;
      prevVal = val;
      continue;
    }
    if (Math.abs(val) <= IRR_TOL) {
      return {
        irr: r,
        converged: true,
        signChanges,
        multipleSignChanges,
        npvAtRoot: computeNpv(clean, r),
      };
    }
    if (Number.isFinite(prevVal) && prevVal * val < 0) {
      brackets.push([prevR, r]);
    }
    prevR = r;
    prevVal = val;
  }

  if (brackets.length === 0) {
    return {
      irr: Number.NaN,
      converged: false,
      signChanges,
      multipleSignChanges,
      npvAtRoot: Number.NaN,
    };
  }

  // Select the bracket closest to 0% (standard economic IRR)
  brackets.sort((a, b) => {
    const distA = Math.abs(0.5 * (a[0] + a[1]));
    const distB = Math.abs(0.5 * (b[0] + b[1]));
    return distA - distB;
  });

  const [initLo, initHi] = brackets[0] as [number, number];
  let lo = initLo;
  let hi = initHi;
  let fLo = computeNpv(scaled, lo);
  let x = 0.5 * (lo + hi);

  for (let iter = 0; iter < IRR_MAX_ITER; iter++) {
    const fx = computeNpv(scaled, x);
    if (!Number.isFinite(fx)) {
      x = 0.5 * (lo + hi);
      continue;
    }
    if (Math.abs(fx) <= IRR_TOL || Math.abs(hi - lo) <= 1e-12) {
      return {
        irr: x,
        converged: true,
        signChanges,
        multipleSignChanges,
        npvAtRoot: computeNpv(clean, x),
      };
    }

    // Update bracket
    if (fLo * fx < 0) {
      hi = x;
    } else {
      lo = x;
      fLo = fx;
    }

    // Safeguarded Newton-Raphson step; fall back to bisection when out of bounds or flat
    const dfx = computeNpvDerivative(scaled, x);
    let nextX = 0.5 * (lo + hi);
    if (Number.isFinite(dfx) && Math.abs(dfx) > 1e-14) {
      const newton = x - fx / dfx;
      if (newton > lo && newton < hi) {
        nextX = newton;
      }
    }
    x = nextX;
  }

  const finalNpv = computeNpv(clean, x);
  return {
    irr: x,
    converged: Number.isFinite(finalNpv) && Math.abs(finalNpv / maxAbs) < 1e-6,
    signChanges,
    multipleSignChanges,
    npvAtRoot: finalNpv,
  };
}

/**
 * Convenience wrapper returning the numeric IRR root (or NaN if no root exists).
 */
export function solveIrr(cashFlows: readonly number[]): number {
  return solveIrrDetailed(cashFlows).irr;
}

/**
 * Full deterministic simulation for Visualizer #2 (TWR vs. MWR / Cash-Flow Timing).
 */
export function computeTwrMwr(params: TwrMwrParams): TwrMwrAnalytics {
  const m = sanitizePeriodsPerYear(params.periodsPerYear);

  const r1 = Math.min(MAX_RETURN, Math.max(MIN_RETURN, sanitizeFinite(params.r1, DEFAULT_TWR_MWR_PARAMS.r1)));
  const r2 = Math.min(MAX_RETURN, Math.max(MIN_RETURN, sanitizeFinite(params.r2, DEFAULT_TWR_MWR_PARAMS.r2)));
  const r3 = Math.min(MAX_RETURN, Math.max(MIN_RETURN, sanitizeFinite(params.r3, DEFAULT_TWR_MWR_PARAMS.r3)));
  const returns: [number, number, number] = [r1, r2, r3];

  const c0 = Math.max(1, sanitizeFinite(params.c0, DEFAULT_TWR_MWR_PARAMS.c0));
  const c1Req = sanitizeFinite(params.c1, DEFAULT_TWR_MWR_PARAMS.c1);
  const c2Req = sanitizeFinite(params.c2, DEFAULT_TWR_MWR_PARAMS.c2);

  // t = 0
  const t0: SubperiodPoint = {
    period: 0,
    label: 't = 0',
    subperiodReturn: 0,
    beginningValue: 0,
    preFlowValue: 0,
    requestedFlow: c0,
    externalFlow: c0,
    postFlowValue: c0,
    investorCashFlow: -c0,
    investmentGain: 0,
    wasWithdrawalClamped: false,
  };

  // t = 1
  const v1Pre = c0 * (1 + r1);
  const c1Eff = Math.max(-v1Pre, c1Req);
  const v1Post = Math.max(0, v1Pre + c1Eff);
  const t1: SubperiodPoint = {
    period: 1,
    label: 't = 1',
    subperiodReturn: r1,
    beginningValue: c0,
    preFlowValue: v1Pre,
    requestedFlow: c1Req,
    externalFlow: c1Eff,
    postFlowValue: v1Post,
    investorCashFlow: -c1Eff,
    investmentGain: v1Pre - c0,
    wasWithdrawalClamped: Math.abs(c1Eff - c1Req) > 1e-9,
  };

  // t = 2
  const v2Pre = v1Post * (1 + r2);
  const c2Eff = Math.max(-v2Pre, c2Req);
  const v2Post = Math.max(0, v2Pre + c2Eff);
  const t2: SubperiodPoint = {
    period: 2,
    label: 't = 2',
    subperiodReturn: r2,
    beginningValue: v1Post,
    preFlowValue: v2Pre,
    requestedFlow: c2Req,
    externalFlow: c2Eff,
    postFlowValue: v2Post,
    investorCashFlow: -c2Eff,
    investmentGain: v2Pre - v1Post,
    wasWithdrawalClamped: Math.abs(c2Eff - c2Req) > 1e-9,
  };

  // t = 3 (ending liquidation value)
  const v3End = Math.max(0, v2Post * (1 + r3));
  const t3: SubperiodPoint = {
    period: 3,
    label: 't = 3',
    subperiodReturn: r3,
    beginningValue: v2Post,
    preFlowValue: v3End,
    requestedFlow: 0,
    externalFlow: 0,
    postFlowValue: v3End,
    investorCashFlow: v3End,
    investmentGain: v3End - v2Post,
    wasWithdrawalClamped: false,
  };

  const timeline: SubperiodPoint[] = [t0, t1, t2, t3];
  const cashFlows: [number, number, number, number] = [
    t0.investorCashFlow,
    t1.investorCashFlow,
    t2.investorCashFlow,
    t3.investorCashFlow,
  ];

  const totalNetContributed = c0 + c1Eff + c2Eff;
  const totalInvestmentGain = v3End - totalNetContributed;
  const anyWithdrawalClamped = t1.wasWithdrawalClamped || t2.wasWithdrawalClamped;

  const twr = computeTwrFromReturns(returns, m);
  const irrResult = solveIrrDetailed(cashFlows);

  const periodicMwr = irrResult.converged ? irrResult.irr : Number.NaN;
  const rawAnnualizedMwr =
    irrResult.converged && 1 + irrResult.irr > 0
      ? Math.pow(1 + irrResult.irr, m) - 1
      : Number.NaN;
  const annualizedMwr =
    Number.isFinite(rawAnnualizedMwr) && Math.abs(rawAnnualizedMwr) < 1e6
      ? rawAnnualizedMwr
      : Number.NaN;

  const npvAtTwr = computeNpv(cashFlows, twr.periodicTwr);
  const timingSpreadAnnual = Number.isFinite(annualizedMwr)
    ? annualizedMwr - twr.annualizedTwr
    : 0;
  const timingSpreadPeriodic = Number.isFinite(periodicMwr)
    ? periodicMwr - twr.periodicTwr
    : 0;

  // Build NPV(r) curve over a well-framed periodic discount-rate domain
  const anchors = [0, twr.periodicTwr, twr.arithmeticMean];
  if (Number.isFinite(periodicMwr)) {
    anchors.push(periodicMwr);
  }
  const minAnchor = Math.min(...anchors);
  const maxAnchor = Math.max(...anchors);
  const span = Math.max(0.24, maxAnchor - minAnchor);
  const pad = Math.max(0.10, span * 0.42);
  const rawMin = Math.max(-0.80, minAnchor - pad);
  const rawMax = Math.min(2.50, maxAnchor + pad);
  const xMin = rawMin;
  const xMax = Math.max(rawMin + 0.25, rawMax);

  const sampleCount = 120;
  const npvCurvePoints: NpvCurvePoint[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const rate = xMin + ((xMax - xMin) * i) / sampleCount;
    npvCurvePoints.push({
      rate,
      npv: computeNpv(cashFlows, rate),
    });
  }

  return {
    periodsPerYear: m,
    returns,
    timeline,
    cashFlows,
    beginningValue: c0,
    endingValue: v3End,
    totalNetContributed,
    totalInvestmentGain,
    grossTwr: twr.grossTwr,
    periodicTwr: twr.periodicTwr,
    annualizedTwr: twr.annualizedTwr,
    arithmeticMean: twr.arithmeticMean,
    totalYears: twr.totalYears,
    periodicMwr,
    annualizedMwr,
    mwrConverged: irrResult.converged,
    mwrSignChanges: irrResult.signChanges,
    mwrHasMultipleRoots: irrResult.multipleSignChanges,
    npvAtMwr: irrResult.npvAtRoot,
    npvAtTwr,
    timingSpreadAnnual,
    timingSpreadPeriodic,
    anyWithdrawalClamped,
    npvCurvePoints,
    npvDomain: [xMin, xMax],
  };
}
