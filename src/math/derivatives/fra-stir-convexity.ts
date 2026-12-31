export type FraStirMode = 'fra-vs-futures' | 'ifr-bootstrap';
export type FraStirPosition = 'short-fra-long-fut' | 'long-fra-short-fut';

export interface FraStirConvexityParams {
  [key: string]: number;
  /** 0 = 'fra-vs-futures', 1 = 'ifr-bootstrap' */
  mode: number;
  /** 0 = 'short-fra-long-fut' (gains when MRR falls), 1 = 'long-fra-short-fut' (gains when MRR rises) */
  position: number;
  /** Notional principal in currency units */
  notional: number;
  /** Contract rate IFR_{A, B-A} as decimal (e.g., 0.0221 for 2.21%) */
  contractRate: number;
  /** Realized settlement MRR_{B-A} as decimal (e.g., 0.0201 for 2.01%) */
  realizedMrr: number;
  /** Underlying rate tenor (B - A) in years (e.g., 0.25 for 3m, 1/12 for 1m) */
  period: number;
  /** Short-horizon spot rate z_A (simple annualized over A = period) for IFR bootstrap */
  spotShort: number;
  /** Long-horizon spot rate z_B (simple annualized over B = 2 * period) for IFR bootstrap */
  spotLong: number;
}

export interface FraStirCurvePoint {
  mrr: number;
  deltaMrrBps: number;
  futuresPnl: number;
  fraPvSettlement: number;
  fraEndNetPayment: number;
  convexityGap: number;
  absConvexityBias: number;
  futuresQuote: number;
}

export interface IfrBootstrapResult {
  tenorA: number;
  tenorB: number;
  periodicityA: number;
  periodicityB: number;
  spotShort: number;
  spotLong: number;
  aprConverted: number;
  bootstrappedIfr: number;
  dfA: number;
  dfB: number;
  dfForward: number;
}

export interface FraStirConvexityOutput {
  mode: FraStirMode;
  position: FraStirPosition;
  notional: number;
  period: number;
  effectiveContractRate: number;
  realizedMrr: number;
  deltaMrr: number;
  deltaMrrBps: number;
  bpv: number;
  initialFuturesPrice: number;
  settlementFuturesPrice: number;
  futuresPriceChange: number;
  fraEndNetPayment: number;
  fraPvSettlement: number;
  futuresPnl: number;
  /** Signed gap: futuresPnl - fraPvSettlement */
  convexityGap: number;
  /** Absolute convexity bias: |futuresPnl - fraPvSettlement| */
  absConvexityBias: number;
  /** Discount denominator max(0.01, 1 + realizedMrr * period) */
  discountDenominator: number;
  /** True when raw (1 + realizedMrr * period) < 0.01 and was clamped */
  denominatorGuarded: boolean;
  /** True when effectiveContractRate < 0 or realizedMrr < 0 (STIR futures quote > 100) */
  isNegativeRateRegime: boolean;
  /** Symmetric shock comparison for illustrating positive convexity asymmetry */
  symmetricDownShockFraPv: number;
  symmetricUpShockFraPv: number;
  symmetricShockBps: number;
  bootstrap: IfrBootstrapResult;
  curve: FraStirCurvePoint[];
}

export interface FraConvexityGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const MIN_DISCOUNT_DENOMINATOR = 0.01;

export const DEFAULT_FRA_STIR_CONVEXITY_PARAMS: FraStirConvexityParams = {
  mode: 0,
  position: 0,
  notional: 1_000_000,
  contractRate: 0.0221,
  realizedMrr: 0.0201,
  period: 0.25,
  spotShort: 0.0125,
  spotLong: 0.0175,
};

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * LM 5 Equation (10): Discount factor from spot rate z_i over i years.
 */
export function computeDiscountFactor(spotRate: number, years: number): number {
  const z = sanitizeFinite(spotRate, 0);
  const t = Math.max(0, sanitizeFinite(years, 0));
  const base = Math.max(MIN_DISCOUNT_DENOMINATOR, 1 + z);
  return 1 / Math.pow(base, t);
}

/**
 * LM 5 Equation (12): Periodicity conversion from APR_m (m periods/yr) to APR_n (n periods/yr).
 * (1 + APR_m / m)^m = (1 + APR_n / n)^n
 */
export function convertPeriodicity(aprM: number, m: number, n: number): number {
  const safeApr = sanitizeFinite(aprM, 0);
  const safeM = Math.max(1e-6, sanitizeFinite(m, 1));
  const safeN = Math.max(1e-6, sanitizeFinite(n, 1));
  const grossPeriodic = Math.max(MIN_DISCOUNT_DENOMINATOR, 1 + safeApr / safeM);
  return safeN * (Math.pow(grossPeriodic, safeM / safeN) - 1);
}

/**
 * LM 6 Equation (5): STIR futures price quote f_{A, B-A} = 100 - 100 * MRR.
 * When MRR < 0 (e.g., negative SONIA/EURIBOR), quote exceeds 100.
 */
export function computeStirFuturesPrice(mrr: number): number {
  const safeMrr = sanitizeFinite(mrr, 0);
  return 100 - 100 * safeMrr;
}

/**
 * LM 6 Equation (6): STIR Futures Contract Basis Point Value (BPV).
 * BPV = Notional * 0.01% * Period
 */
export function computeFuturesBpv(notional: number, period: number): number {
  const safeNotional = Math.max(1, sanitizeFinite(notional, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.notional));
  const safePeriod = Math.max(1 / 365, sanitizeFinite(period, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.period));
  return safeNotional * 0.0001 * safePeriod;
}

/**
 * LM 5 Equations (10)–(12): Bootstraps the implied forward rate IFR_{A, B-A}
 * from money-market spot rates z_A (over A) and z_B (over B = A + Period),
 * plus the periodicity-converted APR_m for the long rate z_B.
 */
export function computeIfrBootstrap(
  spotShort: number,
  spotLong: number,
  period: number,
): IfrBootstrapResult {
  const safePeriod = clamp(sanitizeFinite(period, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.period), 1 / 365, 10);
  const safeShort = clamp(sanitizeFinite(spotShort, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotShort), -0.5, 2.0);
  const safeLong = clamp(sanitizeFinite(spotLong, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotLong), -0.5, 2.0);

  const tenorA = safePeriod;
  const tenorB = safePeriod * 2;
  const periodicityA = 1 / tenorA;
  const periodicityB = 1 / tenorB;

  const aprConverted = convertPeriodicity(safeLong, periodicityB, periodicityA);

  const grossA = Math.max(MIN_DISCOUNT_DENOMINATOR, 1 + safeShort * tenorA);
  const grossB = Math.max(MIN_DISCOUNT_DENOMINATOR, 1 + safeLong * tenorB);
  const bootstrappedIfr = (grossB / grossA - 1) / safePeriod;

  const dfA = 1 / grossA;
  const dfB = 1 / grossB;
  const dfForward = dfB / dfA;

  return {
    tenorA,
    tenorB,
    periodicityA,
    periodicityB,
    spotShort: safeShort,
    spotLong: safeLong,
    aprConverted,
    bootstrappedIfr,
    dfA,
    dfB,
    dfForward,
  };
}

function evaluateSettlements(
  notional: number,
  period: number,
  contractRate: number,
  realizedMrr: number,
  position: FraStirPosition,
): {
  fraEndNetPayment: number;
  fraPvSettlement: number;
  futuresPnl: number;
  convexityGap: number;
  absConvexityBias: number;
  discountDenominator: number;
  denominatorGuarded: boolean;
} {
  // Position sign:
  // 'short-fra-long-fut': gains when realizedMrr < contractRate -> (contractRate - realizedMrr)
  // 'long-fra-short-fut': gains when realizedMrr > contractRate -> (realizedMrr - contractRate)
  const rateDiff =
    position === 'short-fra-long-fut'
      ? contractRate - realizedMrr
      : realizedMrr - contractRate;

  const bpv = computeFuturesBpv(notional, period);
  const fraEndNetPayment = rateDiff * notional * period;
  const rawDenom = 1 + realizedMrr * period;
  const discountDenominator = Math.max(MIN_DISCOUNT_DENOMINATOR, rawDenom);
  const denominatorGuarded = rawDenom < MIN_DISCOUNT_DENOMINATOR;
  const fraPvSettlement = fraEndNetPayment / discountDenominator;
  const futuresPnl = rateDiff * 10_000 * bpv;
  const convexityGap = futuresPnl - fraPvSettlement;
  const absConvexityBias = Math.abs(convexityGap);

  return {
    fraEndNetPayment,
    fraPvSettlement,
    futuresPnl,
    convexityGap,
    absConvexityBias,
    discountDenominator,
    denominatorGuarded,
  };
}

export function computeFraStirConvexity(
  rawParams: Partial<FraStirConvexityParams>,
): FraStirConvexityOutput {
  const modeNum = Math.round(sanitizeFinite(rawParams.mode ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.mode, 0));
  const mode: FraStirMode = modeNum === 1 ? 'ifr-bootstrap' : 'fra-vs-futures';

  const posNum = Math.round(
    sanitizeFinite(rawParams.position ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.position, 0),
  );
  const position: FraStirPosition = posNum === 1 ? 'long-fra-short-fut' : 'short-fra-long-fut';

  const notional = clamp(
    sanitizeFinite(rawParams.notional ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.notional, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.notional),
    1,
    10_000_000_000,
  );
  const period = clamp(
    sanitizeFinite(rawParams.period ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.period, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.period),
    1 / 365,
    10,
  );
  const contractRate = clamp(
    sanitizeFinite(rawParams.contractRate ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.contractRate, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.contractRate),
    -0.5,
    2.0,
  );
  const realizedMrr = clamp(
    sanitizeFinite(rawParams.realizedMrr ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.realizedMrr, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.realizedMrr),
    -0.5,
    2.0,
  );
  const spotShort = clamp(
    sanitizeFinite(rawParams.spotShort ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotShort, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotShort),
    -0.5,
    2.0,
  );
  const spotLong = clamp(
    sanitizeFinite(rawParams.spotLong ?? DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotLong, DEFAULT_FRA_STIR_CONVEXITY_PARAMS.spotLong),
    -0.5,
    2.0,
  );

  const bootstrap = computeIfrBootstrap(spotShort, spotLong, period);
  const effectiveContractRate = mode === 'ifr-bootstrap' ? bootstrap.bootstrappedIfr : contractRate;

  const bpv = computeFuturesBpv(notional, period);
  const initialFuturesPrice = computeStirFuturesPrice(effectiveContractRate);
  const settlementFuturesPrice = computeStirFuturesPrice(realizedMrr);
  const futuresPriceChange = settlementFuturesPrice - initialFuturesPrice;

  const deltaMrr = realizedMrr - effectiveContractRate;
  const deltaMrrBps = deltaMrr * 10_000;

  const {
    fraEndNetPayment,
    fraPvSettlement,
    futuresPnl,
    convexityGap,
    absConvexityBias,
    discountDenominator,
    denominatorGuarded,
  } = evaluateSettlements(notional, period, effectiveContractRate, realizedMrr, position);

  const isNegativeRateRegime = effectiveContractRate < 0 || realizedMrr < 0;

  // Symmetric shock comparison around effectiveContractRate
  const symShock = Math.max(0.002, Math.abs(deltaMrr));
  const downEval = evaluateSettlements(
    notional,
    period,
    effectiveContractRate,
    effectiveContractRate - symShock,
    position,
  );
  const upEval = evaluateSettlements(
    notional,
    period,
    effectiveContractRate,
    effectiveContractRate + symShock,
    position,
  );

  // Build curve across realized MRR centered around effectiveContractRate
  const halfSpan = Math.max(0.015, Math.abs(deltaMrr) * 1.45);
  const minSafeMrr = Math.max(-0.04, (MIN_DISCOUNT_DENOMINATOR + 0.04 - 1) / period);
  const curveMin = Math.max(minSafeMrr, effectiveContractRate - halfSpan);
  const curveMax = Math.min(0.30, effectiveContractRate + halfSpan);
  const steps = 80;
  const curve: FraStirCurvePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const mrr = curveMin + ((curveMax - curveMin) * i) / steps;
    const ptEval = evaluateSettlements(notional, period, effectiveContractRate, mrr, position);
    curve.push({
      mrr,
      deltaMrrBps: (mrr - effectiveContractRate) * 10_000,
      futuresPnl: ptEval.futuresPnl,
      fraPvSettlement: ptEval.fraPvSettlement,
      fraEndNetPayment: ptEval.fraEndNetPayment,
      convexityGap: ptEval.convexityGap,
      absConvexityBias: ptEval.absConvexityBias,
      futuresQuote: computeStirFuturesPrice(mrr),
    });
  }

  return {
    mode,
    position,
    notional,
    period,
    effectiveContractRate,
    realizedMrr,
    deltaMrr,
    deltaMrrBps,
    bpv,
    initialFuturesPrice,
    settlementFuturesPrice,
    futuresPriceChange,
    fraEndNetPayment,
    fraPvSettlement,
    futuresPnl,
    convexityGap,
    absConvexityBias,
    discountDenominator,
    denominatorGuarded,
    isNegativeRateRegime,
    symmetricDownShockFraPv: downEval.fraPvSettlement,
    symmetricUpShockFraPv: upEval.fraPvSettlement,
    symmetricShockBps: symShock * 10_000,
    bootstrap,
    curve,
  };
}

/**
 * Computes a 2D sensitivity grid of Convexity Bias |Futures P&L - FRA PV Settlement|
 * over (ΔMRR × Tenor), matching Heatmap2D's SensitivityGrid2D contract.
 */
export function computeFraConvexityGrid(
  rawParams: Partial<FraStirConvexityParams>,
  gridSize = 26,
): FraConvexityGrid {
  const n = Math.max(4, Math.min(80, Math.round(sanitizeFinite(gridSize, 26))));
  const base = computeFraStirConvexity(rawParams);

  const deltaMin = -0.03; // -300 bps
  const deltaMax = 0.03; // +300 bps
  const tenorMin = 1 / 12; // 1 month
  const tenorMax = 2.0; // 2 years

  const xValues: number[] = Array.from(
    { length: n },
    (_, i) => deltaMin + ((deltaMax - deltaMin) * i) / (n - 1),
  );
  const yValues: number[] = Array.from(
    { length: n },
    (_, i) => tenorMin + ((tenorMax - tenorMin) * i) / (n - 1),
  );

  const values: Array<Array<number | null>> = [];
  const finiteValues: number[] = [];

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const tenor = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const deltaMrr = xValues[xIdx]!;
      const mrr = base.effectiveContractRate + deltaMrr;
      const rawDenom = 1 + mrr * tenor;
      if (!Number.isFinite(rawDenom) || rawDenom < MIN_DISCOUNT_DENOMINATOR) {
        row.push(null);
      } else {
        const evalPt = evaluateSettlements(
          base.notional,
          tenor,
          base.effectiveContractRate,
          mrr,
          base.position,
        );
        const bias = evalPt.absConvexityBias;
        if (Number.isFinite(bias)) {
          row.push(bias);
          finiteValues.push(bias);
        } else {
          row.push(null);
        }
      }
    }
    values.push(row);
  }

  if (finiteValues.length === 0) {
    return {
      xValues,
      yValues,
      values,
      minVal: 0,
      clampedMaxVal: 1,
    };
  }

  finiteValues.sort((a, b) => a - b);
  const minVal = finiteValues[0]!;
  const p95Index = Math.min(finiteValues.length - 1, Math.floor(finiteValues.length * 0.95));
  const rawMax = finiteValues[p95Index]!;
  const clampedMaxVal = rawMax > minVal + 1e-9 ? rawMax : minVal + 1;

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
