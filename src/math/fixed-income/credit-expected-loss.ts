export type CreditMode = 0 | 1;
export type SeniorityPreset = 0 | 1 | 2 | 3;

export interface CreditExpectedLossParams {
  /** 0 = Expected Loss & Seniority, 1 = Spread Shock & Downgrade */
  mode: number;
  /** 0 = Custom, 1 = Senior Secured (58%), 2 = Senior Unsecured (46%), 3 = Subordinated (23%) */
  seniorityPreset: number;
  /** Annualized probability of default as a decimal (e.g. 0.01 = 1%) */
  pod: number;
  /** Recovery rate as a decimal (e.g. 0.20 = 20%) */
  recoveryRate: number;
  /** Expected exposure at default, strictly positive (currency units) */
  expectedExposure: number;
  /** Observed credit spread in basis points */
  observedSpreadBps: number;
  /** Annualized modified duration of the active bond */
  annModDur: number;
  /** Annualized convexity of the active bond */
  annConvexity: number;
  /** Credit spread change in basis points (positive = widening / downgrade) */
  deltaSpreadBps: number;
  [key: string]: number;
}

export const BENCHMARK_SHORT_BOND = {
  label: 'Short-duration benchmark (BRWA 2030)',
  annModDur: 3.8225,
  annConvexity: 20.2264,
} as const;

export const SENIORITY_TIERS = [
  { preset: 1 as SeniorityPreset, key: 'senior-secured', label: 'Senior secured', recoveryRate: 0.58 },
  { preset: 2 as SeniorityPreset, key: 'senior-unsecured', label: 'Senior unsecured', recoveryRate: 0.46 },
  { preset: 3 as SeniorityPreset, key: 'subordinated', label: 'Subordinated', recoveryRate: 0.23 },
] as const;

export const DEFAULT_CREDIT_EL_PARAMS: CreditExpectedLossParams = {
  mode: 0,
  seniorityPreset: 0,
  pod: 0.01,
  recoveryRate: 0.2,
  expectedExposure: 500,
  observedSpreadBps: 90,
  annModDur: 6.57882,
  annConvexity: 58.43082,
  deltaSpreadBps: 220,
};

export interface CreditExpectedLossResult {
  pod: number;
  recoveryRate: number;
  expectedExposure: number;
  /** Fractional loss given default (1 - RR) */
  lgdPct: number;
  /** Currency loss given default: EE * (1 - RR) */
  lgd: number;
  /** Currency expected loss: POD * LGD */
  expectedLoss: number;
  /** Fair credit spread approximation in decimal: POD * (1 - RR) */
  fairCreditSpread: number;
  /** Fair credit spread in basis points */
  fairCreditSpreadBps: number;
  /** Observed credit spread in basis points */
  observedSpreadBps: number;
  /** Observed spread minus fair EL spread in basis points */
  excessSpreadBps: number;
  isFairlyCompensated: boolean;
}

export interface SeniorityTierResult {
  preset: SeniorityPreset;
  key: string;
  label: string;
  recoveryRate: number;
  lgdPct: number;
  expectedLossDecimal: number;
  expectedLossBps: number;
  expectedLossCurrency: number;
  isActive: boolean;
}

export interface YieldSpreadDecompositionInput {
  yMid: number;
  yBenchmark: number;
  yBid: number;
  yOffer: number;
}

export interface YieldSpreadDecompositionResult {
  yieldSpread: number;
  liquiditySpread: number;
  creditSpread: number;
  yieldSpreadBps: number;
  liquiditySpreadBps: number;
  creditSpreadBps: number;
}

export interface SpreadShockPoint {
  deltaSpreadBps: number;
  deltaSpread: number;
  durationOnlyPct: number;
  totalPct: number;
  convexityCushionPct: number;
  benchmarkDurationOnlyPct: number;
  benchmarkTotalPct: number;
  benchmarkConvexityCushionPct: number;
}

export interface SpreadShockResult {
  annModDur: number;
  annConvexity: number;
  deltaSpreadBps: number;
  deltaSpread: number;
  /** First-order duration-only %ΔPVFull as decimal */
  durationOnlyPctChange: number;
  /** Second-order convexity adjustment %ΔPVFull as decimal */
  convexityAdjustmentPct: number;
  /** Combined duration + convexity %ΔPVFull as decimal */
  totalPctChange: number;
  /** Short-duration benchmark bond comparison metrics */
  benchmarkAnnModDur: number;
  benchmarkAnnConvexity: number;
  benchmarkDurationOnlyPctChange: number;
  benchmarkConvexityAdjustmentPct: number;
  benchmarkTotalPctChange: number;
  /** Curve points over ΔSpread in [-250, +300] bps */
  curvePoints: SpreadShockPoint[];
}

export interface CreditRiskGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface CreditExpectedLossAnalytics {
  mode: CreditMode;
  seniorityPreset: SeniorityPreset;
  effectiveRecoveryRate: number;
  expectedLoss: CreditExpectedLossResult;
  seniorityLadder: SeniorityTierResult[];
  spreadShock: SpreadShockResult;
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function resolveEffectiveRecoveryRate(
  recoveryRate: number,
  seniorityPreset: number,
): { recoveryRate: number; seniorityPreset: SeniorityPreset } {
  const presetRaw = Math.round(sanitizeFinite(seniorityPreset, DEFAULT_CREDIT_EL_PARAMS.seniorityPreset));
  const preset = (presetRaw === 1 || presetRaw === 2 || presetRaw === 3 ? presetRaw : 0) as SeniorityPreset;
  if (preset === 1) return { recoveryRate: 0.58, seniorityPreset: 1 };
  if (preset === 2) return { recoveryRate: 0.46, seniorityPreset: 2 };
  if (preset === 3) return { recoveryRate: 0.23, seniorityPreset: 3 };
  return {
    recoveryRate: clamp(sanitizeFinite(recoveryRate, DEFAULT_CREDIT_EL_PARAMS.recoveryRate), 0, 1),
    seniorityPreset: 0,
  };
}

export function resolveMode(mode: number): CreditMode {
  const m = Math.round(sanitizeFinite(mode, DEFAULT_CREDIT_EL_PARAMS.mode));
  return m === 1 ? 1 : 0;
}

/**
 * Equations (1) and (2): Expected Loss, LGD, fair credit spread, and excess compensation.
 *   LGD = EE * (1 - RR)
 *   EL  = POD * LGD
 *   Fair Credit Spread ≈ POD * (1 - RR)
 */
export function computeCreditExpectedLoss(input: {
  pod: number;
  recoveryRate: number;
  expectedExposure: number;
  observedSpreadBps?: number;
}): CreditExpectedLossResult {
  const pod = clamp(sanitizeFinite(input.pod, DEFAULT_CREDIT_EL_PARAMS.pod), 0, 1);
  const recoveryRate = clamp(
    sanitizeFinite(input.recoveryRate, DEFAULT_CREDIT_EL_PARAMS.recoveryRate),
    0,
    1,
  );
  const expectedExposure = Math.max(
    1e-6,
    sanitizeFinite(input.expectedExposure, DEFAULT_CREDIT_EL_PARAMS.expectedExposure),
  );
  const observedSpreadBps = Math.max(
    0,
    sanitizeFinite(input.observedSpreadBps ?? DEFAULT_CREDIT_EL_PARAMS.observedSpreadBps, 0),
  );

  const lgdPct = 1 - recoveryRate;
  const lgd = expectedExposure * lgdPct;
  const expectedLoss = pod * lgd;
  const fairCreditSpread = pod * lgdPct;
  const fairCreditSpreadBps = fairCreditSpread * 10000;
  const excessSpreadBps = observedSpreadBps - fairCreditSpreadBps;

  return {
    pod,
    recoveryRate,
    expectedExposure,
    lgdPct,
    lgd,
    expectedLoss,
    fairCreditSpread,
    fairCreditSpreadBps,
    observedSpreadBps,
    excessSpreadBps,
    isFairlyCompensated: excessSpreadBps >= -1e-9,
  };
}

/**
 * LM 16 Exhibit 5 seniority recovery ladder for a given issuer POD and exposure.
 */
export function computeSeniorityLadder(
  podInput: number,
  expectedExposureInput = DEFAULT_CREDIT_EL_PARAMS.expectedExposure,
  activePreset: number = 0,
): SeniorityTierResult[] {
  const pod = clamp(sanitizeFinite(podInput, DEFAULT_CREDIT_EL_PARAMS.pod), 0, 1);
  const expectedExposure = Math.max(
    1e-6,
    sanitizeFinite(expectedExposureInput, DEFAULT_CREDIT_EL_PARAMS.expectedExposure),
  );
  const preset = Math.round(sanitizeFinite(activePreset, 0));

  return SENIORITY_TIERS.map((tier) => {
    const lgdPct = 1 - tier.recoveryRate;
    const expectedLossDecimal = pod * lgdPct;
    return {
      preset: tier.preset,
      key: tier.key,
      label: tier.label,
      recoveryRate: tier.recoveryRate,
      lgdPct,
      expectedLossDecimal,
      expectedLossBps: expectedLossDecimal * 10000,
      expectedLossCurrency: expectedLossDecimal * expectedExposure,
      isActive: preset === tier.preset,
    };
  });
}

/**
 * Example 6: Yield spread decomposition into liquidity spread and credit spread.
 *   Yield Spread     = y_mid - y_benchmark
 *   Liquidity Spread = y_bid - y_offer
 *   Credit Spread    = Yield Spread - Liquidity Spread
 */
export function decomposeYieldSpread(
  input: YieldSpreadDecompositionInput,
): YieldSpreadDecompositionResult {
  const yMid = sanitizeFinite(input.yMid, 0);
  const yBenchmark = sanitizeFinite(input.yBenchmark, 0);
  const yBid = sanitizeFinite(input.yBid, 0);
  const yOffer = sanitizeFinite(input.yOffer, 0);

  const yieldSpread = yMid - yBenchmark;
  const liquiditySpread = Math.max(0, yBid - yOffer);
  const creditSpread = yieldSpread - liquiditySpread;

  return {
    yieldSpread,
    liquiditySpread,
    creditSpread,
    yieldSpreadBps: yieldSpread * 10000,
    liquiditySpreadBps: liquiditySpread * 10000,
    creditSpreadBps: creditSpread * 10000,
  };
}

function evalSpreadShockPct(
  annModDur: number,
  annConvexity: number,
  deltaSpreadBps: number,
): { durationOnlyPct: number; convexityPct: number; totalPct: number } {
  const deltaSpread = deltaSpreadBps / 10000;
  const durationOnlyPct = -annModDur * deltaSpread;
  const convexityPct = 0.5 * annConvexity * deltaSpread * deltaSpread;
  return {
    durationOnlyPct,
    convexityPct,
    totalPct: durationOnlyPct + convexityPct,
  };
}

/**
 * Equations (3) and (4): Duration-only and duration+convexity %ΔPVFull under spread shocks,
 * paired against the short-duration benchmark bond (BRWA 2030).
 */
export function computeSpreadShockImpact(input: {
  annModDur: number;
  annConvexity: number;
  deltaSpreadBps: number;
}): SpreadShockResult {
  const annModDur = Math.max(
    0,
    sanitizeFinite(input.annModDur, DEFAULT_CREDIT_EL_PARAMS.annModDur),
  );
  const annConvexity = sanitizeFinite(
    input.annConvexity,
    DEFAULT_CREDIT_EL_PARAMS.annConvexity,
  );
  const deltaSpreadBps = clamp(
    sanitizeFinite(input.deltaSpreadBps, DEFAULT_CREDIT_EL_PARAMS.deltaSpreadBps),
    -500,
    1000,
  );

  const active = evalSpreadShockPct(annModDur, annConvexity, deltaSpreadBps);
  const bench = evalSpreadShockPct(
    BENCHMARK_SHORT_BOND.annModDur,
    BENCHMARK_SHORT_BOND.annConvexity,
    deltaSpreadBps,
  );

  const curveMin = -250;
  const curveMax = 300;
  const steps = 55;
  const curvePoints: SpreadShockPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const dsBps = curveMin + ((curveMax - curveMin) * i) / steps;
    const ds = dsBps / 10000;
    const a = evalSpreadShockPct(annModDur, annConvexity, dsBps);
    const b = evalSpreadShockPct(
      BENCHMARK_SHORT_BOND.annModDur,
      BENCHMARK_SHORT_BOND.annConvexity,
      dsBps,
    );
    curvePoints.push({
      deltaSpreadBps: dsBps,
      deltaSpread: ds,
      durationOnlyPct: a.durationOnlyPct,
      totalPct: a.totalPct,
      convexityCushionPct: a.convexityPct,
      benchmarkDurationOnlyPct: b.durationOnlyPct,
      benchmarkTotalPct: b.totalPct,
      benchmarkConvexityCushionPct: b.convexityPct,
    });
  }

  return {
    annModDur,
    annConvexity,
    deltaSpreadBps,
    deltaSpread: deltaSpreadBps / 10000,
    durationOnlyPctChange: active.durationOnlyPct,
    convexityAdjustmentPct: active.convexityPct,
    totalPctChange: active.totalPct,
    benchmarkAnnModDur: BENCHMARK_SHORT_BOND.annModDur,
    benchmarkAnnConvexity: BENCHMARK_SHORT_BOND.annConvexity,
    benchmarkDurationOnlyPctChange: bench.durationOnlyPct,
    benchmarkConvexityAdjustmentPct: bench.convexityPct,
    benchmarkTotalPctChange: bench.totalPct,
    curvePoints,
  };
}

/**
 * Generates a SensitivityGrid2D-compatible grid:
 * - mode === 0: EL (bps) across (POD x Recovery Rate)
 * - mode === 1: %ΔPVFull across (AnnModDur x ΔSpread bps)
 */
export function computeCreditRiskGrid(
  params: CreditExpectedLossParams,
  cols = 41,
  rows = 41,
): CreditRiskGrid2D {
  const mode = resolveMode(params.mode);
  const safeCols = Math.max(2, Math.round(sanitizeFinite(cols, 41)));
  const safeRows = Math.max(2, Math.round(sanitizeFinite(rows, 41)));

  if (mode === 0) {
    const podMin = 0.001;
    const podMax = 0.25;
    const rrMin = 0.0;
    const rrMax = 0.95;

    const xValues = Array.from(
      { length: safeCols },
      (_, i) => podMin + ((podMax - podMin) * i) / (safeCols - 1),
    );
    const yValues = Array.from(
      { length: safeRows },
      (_, j) => rrMin + ((rrMax - rrMin) * j) / (safeRows - 1),
    );

    let minVal = Number.POSITIVE_INFINITY;
    let maxVal = Number.NEGATIVE_INFINITY;
    const values: Array<Array<number | null>> = yValues.map((rr) =>
      xValues.map((pod) => {
        const elBps = pod * (1 - rr) * 10000;
        if (elBps < minVal) minVal = elBps;
        if (elBps > maxVal) maxVal = elBps;
        return elBps;
      }),
    );

    return {
      xValues,
      yValues,
      values,
      minVal: Number.isFinite(minVal) ? minVal : 0,
      clampedMaxVal: Number.isFinite(maxVal) ? maxVal : 2500,
    };
  }

  // mode === 1: %ΔPVFull across (AnnModDur x ΔSpread bps)
  const durMin = 1.0;
  const durMax = 20.0;
  const dsMin = -250;
  const dsMax = 300;
  const activeDur = Math.max(
    1e-6,
    sanitizeFinite(params.annModDur, DEFAULT_CREDIT_EL_PARAMS.annModDur),
  );
  const activeConv = Math.max(
    0,
    sanitizeFinite(params.annConvexity, DEFAULT_CREDIT_EL_PARAMS.annConvexity),
  );
  // Preserve active bond's convexity-to-Dur^2 shape ratio when sweeping duration
  const convexityFactor = clamp(activeConv / (activeDur * activeDur), 0.5, 2.5);

  const xValues = Array.from(
    { length: safeCols },
    (_, i) => durMin + ((durMax - durMin) * i) / (safeCols - 1),
  );
  const yValues = Array.from(
    { length: safeRows },
    (_, j) => dsMin + ((dsMax - dsMin) * j) / (safeRows - 1),
  );

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = yValues.map((dsBps) =>
    xValues.map((dur) => {
      const scaledConv = convexityFactor * dur * dur;
      const pct = evalSpreadShockPct(dur, scaledConv, dsBps).totalPct;
      if (pct < minVal) minVal = pct;
      if (pct > maxVal) maxVal = pct;
      return pct;
    }),
  );

  return {
    xValues,
    yValues,
    values,
    minVal: Number.isFinite(minVal) ? minVal : -0.5,
    clampedMaxVal: Number.isFinite(maxVal) ? maxVal : 0.5,
  };
}

/**
 * Full visualizer computation combining EL, seniority ladder, and spread-shock analytics.
 */
export function computeCreditRiskAnalytics(
  params: CreditExpectedLossParams,
): CreditExpectedLossAnalytics {
  const mode = resolveMode(params.mode);
  const { recoveryRate, seniorityPreset } = resolveEffectiveRecoveryRate(
    params.recoveryRate,
    params.seniorityPreset,
  );
  const expectedLoss = computeCreditExpectedLoss({
    pod: params.pod,
    recoveryRate,
    expectedExposure: params.expectedExposure,
    observedSpreadBps: params.observedSpreadBps,
  });
  const seniorityLadder = computeSeniorityLadder(
    expectedLoss.pod,
    expectedLoss.expectedExposure,
    seniorityPreset,
  );
  const spreadShock = computeSpreadShockImpact({
    annModDur: params.annModDur,
    annConvexity: params.annConvexity,
    deltaSpreadBps: params.deltaSpreadBps,
  });

  return {
    mode,
    seniorityPreset,
    effectiveRecoveryRate: recoveryRate,
    expectedLoss,
    seniorityLadder,
    spreadShock,
  };
}
