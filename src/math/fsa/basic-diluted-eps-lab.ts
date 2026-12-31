/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis, Learning Module 2:
 * Analyzing Income Statements — Basic & Diluted EPS Lab.
 *
 * Pure TypeScript math engine (zero React/DOM imports) implementing:
 * - Weighted-average shares outstanding & retroactive stock split helper
 * - Basic EPS = (Net Income - Preferred Dividends) / Weighted-Average Shares
 * - Diluted EPS — Treasury Stock Method (US GAAP) / Inferred Shares (IFRS) for options
 * - Diluted EPS — If-Converted Method for convertible preferred stock
 * - Diluted EPS — If-Converted Method for convertible debt (after-tax interest shield)
 * - Sequential waterfall ranked by incremental EPS (lowest first)
 * - Strict antidilution ceiling: Reported Diluted EPS = min(Basic EPS, Tentative Diluted EPS)
 * - Net-loss antidilution guard & OTM options guard (P_avg <= X => 0 incremental shares)
 * - 2D sensitivity grid across (avgMarketPrice, exercisePrice) dilution drag in bps
 */

export interface BasicDilutedEpsParams {
  [key: string]: number;
  /** 0 = Options (Treasury Stock), 1 = Conv. Preferred, 2 = Conv. Debt, 3 = Combined Waterfall */
  securityMode: number;
  /** Net income ($) */
  netIncome: number;
  /** Preferred dividends ($). In Conv. Preferred / Combined mode, treated as convertible preferred dividends saved upon conversion. */
  preferredDividends: number;
  /** Weighted-average common shares outstanding (pre-split basis) */
  weightedAvgShares: number;
  /** Retroactive stock split factor (1 = no split, 2 = 2-for-1, 3 = 3-for-1) */
  splitFactor: number;
  /** Options / warrants count (pre-split basis) */
  optionCount: number;
  /** Option exercise price X ($ per pre-split share) */
  exercisePrice: number;
  /** Average common market price P_avg ($ per pre-split share) */
  avgMarketPrice: number;
  /** Fraction of year options were outstanding (0 < f_y <= 1) */
  optionYearFraction: number;
  /** Convertible preferred shares count */
  convPrefShares: number;
  /** Conversion ratio k_p (common shares per convertible preferred share, pre-split basis) */
  convPrefRatio: number;
  /** Convertible debt face/par value F_d ($) */
  convDebtPar: number;
  /** Convertible debt annual coupon rate c (decimal, e.g. 0.06 for 6%) */
  convDebtCoupon: number;
  /** Marginal tax rate t (decimal, e.g. 0.30 for 30%) */
  taxRate: number;
  /** New common shares issued if convertible debt converts (pre-split basis) */
  convDebtNewShares: number;
}

export const DEFAULT_BASIC_DILUTED_EPS_PARAMS: BasicDilutedEpsParams = {
  securityMode: 0,
  netIncome: 2300000,
  preferredDividends: 0,
  weightedAvgShares: 800000,
  splitFactor: 1,
  optionCount: 30000,
  exercisePrice: 35,
  avgMarketPrice: 55,
  optionYearFraction: 1,
  convPrefShares: 20000,
  convPrefRatio: 5,
  convDebtPar: 50000,
  convDebtCoupon: 0.06,
  taxRate: 0.3,
  convDebtNewShares: 10000,
};

export interface ShareChangeEvent {
  /** Change in common shares (positive for issuance, negative for buyback). */
  sharesDelta: number;
  /** Fraction of the reporting year this share tranche remained outstanding (0 to 1). */
  fractionOfYear: number;
}

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export type SecurityKind = 'options' | 'conv-preferred' | 'conv-debt';

export interface SecurityDilutionDetail {
  kind: SecurityKind;
  label: string;
  addedNumerator: number;
  addedShares: number;
  /** Null when addedShares <= 0 (e.g., OTM options or inactive tranche). */
  incrementalEps: number | null;
  /** True if included in sequential diluted EPS calculation. */
  isDilutive: boolean;
  /** Reason if excluded or zero impact. */
  status: 'dilutive' | 'antidilutive' | 'otm' | 'net-loss-guard' | 'inactive';
  /** Running EPS immediately after evaluating this security (stays unchanged if excluded). */
  runningEpsAfter: number;
  /** Tentative EPS if this security were forced in at this step. */
  tentativeEpsAtStep: number;
  /** Cumulative numerator after this step (unchanged if excluded). */
  runningNumeratorAfter: number;
  /** Cumulative shares after this step (unchanged if excluded). */
  runningSharesAfter: number;
  /** Sequential rank order (1-based) among active candidates, or 0 if inactive. */
  rank: number;
}

export interface EpsCurvePoint {
  x: number;
  basicEps: number;
  tentativeEps: number;
  reportedEps: number;
  isAntidilutive: boolean;
}

export interface WaterfallStep {
  id: string;
  label: string;
  kind: 'base' | 'security' | 'total';
  startEps: number;
  endEps: number;
  deltaEps: number;
  isExcluded: boolean;
  incrementalEps: number | null;
  addedShares: number;
  addedNumerator: number;
  status: 'base' | 'total' | 'dilutive' | 'antidilutive' | 'otm' | 'net-loss-guard' | 'inactive';
}

export interface BasicDilutedEpsOutput {
  securityMode: number;
  modeLabel: string;
  netIncome: number;
  preferredDividends: number;
  splitFactor: number;
  /** Weighted-average common shares after retroactive stock split. */
  effectiveShares: number;
  /** Numerator for Basic EPS: netIncome - preferredDividends. */
  basicNumerator: number;
  basicEps: number;
  /** Tentative Diluted EPS before applying antidilution exclusion. */
  tentativeDilutedEps: number;
  /** Reported Diluted EPS after applying antidilution rule: <= Basic EPS. */
  reportedDilutedEps: number;
  /** Exact EPS dilution drag in dollars (Basic - Reported, >= 0). */
  dilutionDollars: number;
  /** Dilution drag in basis points relative to Basic EPS (0 if Basic <= 0). */
  dilutionBps: number;
  /** True when Tentative Diluted EPS exceeded Basic EPS or a security was excluded as antidilutive. */
  hasAntidilutiveExclusion: boolean;
  /** True when basicNumerator <= 0 forced all potential common shares to be antidilutive. */
  isNetLossGuardActive: boolean;
  /** Treasury stock proceeds & share breakdown (post-split basis). */
  optionProceeds: number;
  optionSharesRepurchased: number;
  optionIncrementalShares: number;
  optionsAreItm: boolean;
  /** Option max-dilution asymptote as P_avg -> infinity. */
  optionAsymptoteEps: number;
  /** Effective convertible preferred new common shares (post-split). */
  convPrefNewShares: number;
  /** Convertible preferred dividend saved on conversion. */
  convPrefDividendSaved: number;
  /** Convertible debt pre-tax annual interest. */
  convDebtInterest: number;
  /** Convertible debt after-tax interest shield add-back: I * (1 - t). */
  convDebtAfterTaxInterest: number;
  /** Effective convertible debt new common shares (post-split). */
  convDebtNewSharesEffective: number;
  /** Post-split effective exercise price and market price for charting. */
  effectiveExercisePrice: number;
  effectiveAvgMarketPrice: number;
  /** Numerator and denominator used in Reported Diluted EPS. */
  reportedNumerator: number;
  reportedDenominator: number;
  /** Incremental EPS details ranked sequentially (lowest incremental EPS first). */
  rankedSecurities: SecurityDilutionDetail[];
  /** Exact breakeven conversion shares where tentative EPS equals Basic EPS (modes 1 & 2). */
  breakevenConversionShares: number | null;
  /** Breakeven conversion ratio k* = breakevenShares / convPrefShares (mode 1). */
  breakevenConversionRatio: number | null;
  /** Active x-axis domain for primary 2D curve. */
  curveXMin: number;
  curveXMax: number;
  curveXLabel: string;
  curvePoints: EpsCurvePoint[];
  /** Sequential waterfall steps (most informative in Combined mode, available in all modes). */
  waterfallSteps: WaterfallStep[];
}

function sanitize(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeMode(rawMode: number): number {
  const rounded = Math.round(sanitize(rawMode, 0));
  return clamp(rounded, 0, 3);
}

/**
 * Applies a retroactive stock split factor (e.g. 2 for a 2-for-1 split)
 * to a weighted-average share count.
 */
export function applyRetroactiveStockSplit(
  weightedAvgShares: number,
  splitFactor: number,
): number {
  const safeShares = Math.max(0, sanitize(weightedAvgShares, 0));
  const safeSplit = Math.max(1, sanitize(splitFactor, 1));
  return safeShares * safeSplit;
}

/**
 * Computes weighted-average common shares outstanding across dated share issuance/buyback
 * events, then applies any retroactive stock split factor across the full period.
 */
export function computeWeightedAverageShares(
  events: ShareChangeEvent[],
  splitFactor = 1,
): number {
  let baseSum = 0;
  for (const evt of events) {
    const delta = sanitize(evt.sharesDelta, 0);
    const frac = clamp(sanitize(evt.fractionOfYear, 0), 0, 1);
    baseSum += delta * frac;
  }
  return Math.max(0, applyRetroactiveStockSplit(baseSum, splitFactor));
}

/**
 * Convenience helper for Basic EPS = (NI - Preferred Dividends) / Weighted-Average Shares.
 */
export function computeBasicEps(
  netIncome: number,
  preferredDividends: number,
  weightedAvgShares: number,
  splitFactor = 1,
): number {
  const ni = sanitize(netIncome, 0);
  const pd = Math.max(0, sanitize(preferredDividends, 0));
  const shares = Math.max(1, applyRetroactiveStockSplit(weightedAvgShares, splitFactor));
  return (ni - pd) / shares;
}

const MODE_LABELS: Record<number, string> = {
  0: 'Options (Treasury Stock)',
  1: 'Convertible Preferred (If-Converted)',
  2: 'Convertible Debt (If-Converted)',
  3: 'Combined Sequential Waterfall',
};

interface RawCandidate {
  kind: SecurityKind;
  label: string;
  addedNumerator: number;
  addedShares: number;
  statusOverride: SecurityDilutionDetail['status'] | null;
}

function evaluateTreasuryStock(
  optionCountPostSplit: number,
  exercisePricePostSplit: number,
  avgMarketPricePostSplit: number,
  yearFraction: number,
): {
  proceeds: number;
  repurchased: number;
  incrementalShares: number;
  isItm: boolean;
} {
  if (optionCountPostSplit <= 0 || yearFraction <= 0) {
    return { proceeds: 0, repurchased: 0, incrementalShares: 0, isItm: false };
  }
  if (avgMarketPricePostSplit <= exercisePricePostSplit || avgMarketPricePostSplit <= 0) {
    return {
      proceeds: 0,
      repurchased: 0,
      incrementalShares: 0,
      isItm: false,
    };
  }
  const proceeds = optionCountPostSplit * exercisePricePostSplit;
  const repurchased = proceeds / avgMarketPricePostSplit;
  const netShares = Math.max(0, optionCountPostSplit - repurchased);
  return {
    proceeds,
    repurchased,
    incrementalShares: netShares * yearFraction,
    isItm: true,
  };
}

export function computeBasicDilutedEps(
  rawParams: BasicDilutedEpsParams,
): BasicDilutedEpsOutput {
  const securityMode = normalizeMode(rawParams.securityMode);
  const netIncome = sanitize(rawParams.netIncome, DEFAULT_BASIC_DILUTED_EPS_PARAMS.netIncome);
  const preferredDividends = Math.max(
    0,
    sanitize(rawParams.preferredDividends, DEFAULT_BASIC_DILUTED_EPS_PARAMS.preferredDividends),
  );
  const baseShares = Math.max(
    1,
    sanitize(rawParams.weightedAvgShares, DEFAULT_BASIC_DILUTED_EPS_PARAMS.weightedAvgShares),
  );
  const splitFactor = Math.max(
    1,
    Math.round(sanitize(rawParams.splitFactor, DEFAULT_BASIC_DILUTED_EPS_PARAMS.splitFactor)),
  );
  const optionCountRaw = Math.max(
    0,
    sanitize(rawParams.optionCount, DEFAULT_BASIC_DILUTED_EPS_PARAMS.optionCount),
  );
  const exercisePriceRaw = Math.max(
    0.01,
    sanitize(rawParams.exercisePrice, DEFAULT_BASIC_DILUTED_EPS_PARAMS.exercisePrice),
  );
  const avgMarketPriceRaw = Math.max(
    0.01,
    sanitize(rawParams.avgMarketPrice, DEFAULT_BASIC_DILUTED_EPS_PARAMS.avgMarketPrice),
  );
  const optionYearFraction = clamp(
    sanitize(rawParams.optionYearFraction, DEFAULT_BASIC_DILUTED_EPS_PARAMS.optionYearFraction),
    0,
    1,
  );
  const convPrefShares = Math.max(
    0,
    sanitize(rawParams.convPrefShares, DEFAULT_BASIC_DILUTED_EPS_PARAMS.convPrefShares),
  );
  const convPrefRatioRaw = Math.max(
    0,
    sanitize(rawParams.convPrefRatio, DEFAULT_BASIC_DILUTED_EPS_PARAMS.convPrefRatio),
  );
  const convDebtPar = Math.max(
    0,
    sanitize(rawParams.convDebtPar, DEFAULT_BASIC_DILUTED_EPS_PARAMS.convDebtPar),
  );
  const convDebtCoupon = clamp(
    sanitize(rawParams.convDebtCoupon, DEFAULT_BASIC_DILUTED_EPS_PARAMS.convDebtCoupon),
    0,
    0.5,
  );
  const taxRate = clamp(sanitize(rawParams.taxRate, DEFAULT_BASIC_DILUTED_EPS_PARAMS.taxRate), 0, 0.99);
  const convDebtNewSharesRaw = Math.max(
    0,
    sanitize(rawParams.convDebtNewShares, DEFAULT_BASIC_DILUTED_EPS_PARAMS.convDebtNewShares),
  );

  // Retroactive stock split adjustment across share counts and per-share prices
  const effectiveShares = applyRetroactiveStockSplit(baseShares, splitFactor);
  const effectiveOptionCount = optionCountRaw * splitFactor;
  const effectiveExercisePrice = exercisePriceRaw / splitFactor;
  const effectiveAvgMarketPrice = avgMarketPriceRaw / splitFactor;
  const convPrefNewShares = convPrefShares * convPrefRatioRaw * splitFactor;
  const convDebtNewSharesEffective = convDebtNewSharesRaw * splitFactor;

  const basicNumerator = netIncome - preferredDividends;
  const basicEps = basicNumerator / effectiveShares;
  const isNetLossGuardActive = basicNumerator <= 0;

  // Options (Treasury Stock / IFRS Inferred Shares)
  const optionEval = evaluateTreasuryStock(
    effectiveOptionCount,
    effectiveExercisePrice,
    effectiveAvgMarketPrice,
    optionYearFraction,
  );
  const optionAsymptoteEps =
    basicNumerator / Math.max(1, effectiveShares + effectiveOptionCount * optionYearFraction);

  // Convertible Preferred (If-Converted)
  const convPrefDividendSaved = convPrefNewShares > 0 ? preferredDividends : 0;

  // Convertible Debt (If-Converted with tax shield)
  const convDebtInterest = convDebtPar * convDebtCoupon;
  const convDebtAfterTaxInterest = convDebtInterest * (1 - taxRate);

  // Build active candidates based on securityMode
  const includeOptions = securityMode === 0 || securityMode === 3;
  const includeConvPref = securityMode === 1 || securityMode === 3;
  const includeConvDebt = securityMode === 2 || securityMode === 3;

  const rawCandidates: RawCandidate[] = [];

  if (includeOptions) {
    const statusOverride: SecurityDilutionDetail['status'] | null =
      effectiveOptionCount <= 0 || optionYearFraction <= 0
        ? 'inactive'
        : isNetLossGuardActive
          ? 'net-loss-guard'
          : !optionEval.isItm
            ? 'otm'
            : null;
    rawCandidates.push({
      kind: 'options',
      label: 'Options',
      addedNumerator: 0,
      addedShares: optionEval.incrementalShares,
      statusOverride,
    });
  }

  if (includeConvPref) {
    const statusOverride: SecurityDilutionDetail['status'] | null =
      convPrefNewShares <= 0
        ? 'inactive'
        : isNetLossGuardActive
          ? 'net-loss-guard'
          : null;
    rawCandidates.push({
      kind: 'conv-preferred',
      label: 'Conv. Preferred',
      addedNumerator: convPrefDividendSaved,
      addedShares: convPrefNewShares,
      statusOverride,
    });
  }

  if (includeConvDebt) {
    const statusOverride: SecurityDilutionDetail['status'] | null =
      convDebtNewSharesEffective <= 0
        ? 'inactive'
        : isNetLossGuardActive
          ? 'net-loss-guard'
          : null;
    rawCandidates.push({
      kind: 'conv-debt',
      label: 'Conv. Debt',
      addedNumerator: convDebtAfterTaxInterest,
      addedShares: convDebtNewSharesEffective,
      statusOverride,
    });
  }

  // Sort active securities by incremental EPS (lowest first = most dilutive)
  const activeCandidates = rawCandidates.filter((c) => c.statusOverride === null);
  const inactiveCandidates = rawCandidates.filter((c) => c.statusOverride !== null);

  activeCandidates.sort((a, b) => {
    const incA = a.addedShares > 0 ? a.addedNumerator / a.addedShares : Number.POSITIVE_INFINITY;
    const incB = b.addedShares > 0 ? b.addedNumerator / b.addedShares : Number.POSITIVE_INFINITY;
    if (incA !== incB) return incA - incB;
    return b.addedShares - a.addedShares;
  });

  let runningNumerator = basicNumerator;
  let runningShares = effectiveShares;
  let runningEps = basicEps;

  const rankedSecurities: SecurityDilutionDetail[] = [];

  // Tentative EPS if all active (non-OTM, non-inactive) securities are forced in simultaneously
  let forcedNumerator = basicNumerator;
  let forcedShares = effectiveShares;
  for (const c of activeCandidates) {
    forcedNumerator += c.addedNumerator;
    forcedShares += c.addedShares;
  }
  const tentativeDilutedEps = forcedShares > 0 ? forcedNumerator / forcedShares : basicEps;

  let rankCounter = 1;
  for (const c of activeCandidates) {
    const incEps = c.addedShares > 0 ? c.addedNumerator / c.addedShares : null;
    const nextNum = runningNumerator + c.addedNumerator;
    const nextShares = runningShares + c.addedShares;
    const tentativeStepEps = nextShares > 0 ? nextNum / nextShares : runningEps;
    const isDilutive =
      incEps !== null && incEps < runningEps - 1e-12 && tentativeStepEps < runningEps - 1e-12;

    if (isDilutive) {
      runningNumerator = nextNum;
      runningShares = nextShares;
      runningEps = tentativeStepEps;
    }

    rankedSecurities.push({
      kind: c.kind,
      label: c.label,
      addedNumerator: c.addedNumerator,
      addedShares: c.addedShares,
      incrementalEps: incEps,
      isDilutive,
      status: isDilutive ? 'dilutive' : 'antidilutive',
      runningEpsAfter: runningEps,
      tentativeEpsAtStep: tentativeStepEps,
      runningNumeratorAfter: runningNumerator,
      runningSharesAfter: runningShares,
      rank: rankCounter++,
    });
  }

  for (const c of inactiveCandidates) {
    const incEps =
      c.statusOverride === 'otm'
        ? null
        : c.addedShares > 0
          ? c.addedNumerator / c.addedShares
          : null;
    rankedSecurities.push({
      kind: c.kind,
      label: c.label,
      addedNumerator: c.statusOverride === 'net-loss-guard' || c.statusOverride === 'otm' ? c.addedNumerator : 0,
      addedShares: c.statusOverride === 'net-loss-guard' ? c.addedShares : 0,
      incrementalEps: incEps,
      isDilutive: false,
      status: c.statusOverride ?? 'inactive',
      runningEpsAfter: runningEps,
      tentativeEpsAtStep: runningEps,
      runningNumeratorAfter: runningNumerator,
      runningSharesAfter: runningShares,
      rank: 0,
    });
  }

  const reportedDilutedEps = isNetLossGuardActive
    ? basicEps
    : Math.min(basicEps, runningEps);
  const dilutionDollars = Math.max(0, basicEps - reportedDilutedEps);
  const dilutionBps = basicEps > 1e-9 ? (dilutionDollars / basicEps) * 10000 : 0;

  const hasAntidilutiveExclusion =
    rankedSecurities.some((s) => s.status === 'antidilutive' || s.status === 'net-loss-guard') ||
    (!isNetLossGuardActive && tentativeDilutedEps > basicEps + 1e-9);

  // Build sequential waterfall steps
  const waterfallSteps: WaterfallStep[] = [
    {
      id: 'basic',
      label: 'Basic EPS',
      kind: 'base',
      startEps: 0,
      endEps: basicEps,
      deltaEps: basicEps,
      isExcluded: false,
      incrementalEps: null,
      addedShares: effectiveShares,
      addedNumerator: basicNumerator,
      status: 'base',
    },
  ];

  let prevEps = basicEps;
  for (const sec of rankedSecurities) {
    if (sec.status === 'inactive') continue;
    const isExcluded = !sec.isDilutive;
    const stepDelta = isExcluded ? 0 : sec.runningEpsAfter - prevEps;
    waterfallSteps.push({
      id: sec.kind,
      label: sec.label,
      kind: 'security',
      startEps: prevEps,
      endEps: sec.runningEpsAfter,
      deltaEps: stepDelta,
      isExcluded,
      incrementalEps: sec.incrementalEps,
      addedShares: sec.addedShares,
      addedNumerator: sec.addedNumerator,
      status: sec.status,
    });
    prevEps = sec.runningEpsAfter;
  }

  waterfallSteps.push({
    id: 'reported',
    label: 'Diluted EPS',
    kind: 'total',
    startEps: 0,
    endEps: reportedDilutedEps,
    deltaEps: reportedDilutedEps,
    isExcluded: false,
    incrementalEps: null,
    addedShares: runningShares,
    addedNumerator: runningNumerator,
    status: 'total',
  });

  // Compute breakeven conversion shares & curve points for Modes 0, 1, 2
  let breakevenConversionShares: number | null = null;
  let breakevenConversionRatio: number | null = null;
  let curveXMin = 0;
  let curveXMax = 100;
  let curveXLabel = 'Average market price (P_avg)';
  const curvePoints: EpsCurvePoint[] = [];
  const curveSamples = 81;

  if (securityMode === 0) {
    const xLow = Math.max(5, Math.min(effectiveExercisePrice * 0.4, effectiveAvgMarketPrice * 0.6));
    const xHigh = Math.max(
      effectiveExercisePrice * 2.8,
      effectiveAvgMarketPrice * 1.4,
      xLow + 20,
    );
    curveXMin = xLow;
    curveXMax = xHigh;
    curveXLabel =
      splitFactor > 1
        ? `Split-adjusted avg. market price (${splitFactor}:1)`
        : 'Average market price ($)';

    for (let i = 0; i < curveSamples; i++) {
      const p = curveXMin + ((curveXMax - curveXMin) * i) / (curveSamples - 1);
      const optAtP = evaluateTreasuryStock(
        effectiveOptionCount,
        effectiveExercisePrice,
        p,
        optionYearFraction,
      );
      const tentative =
        isNetLossGuardActive || !optAtP.isItm
          ? basicEps
          : basicNumerator / Math.max(1, effectiveShares + optAtP.incrementalShares);
      const reported = isNetLossGuardActive ? basicEps : Math.min(basicEps, tentative);
      curvePoints.push({
        x: p,
        basicEps,
        tentativeEps: tentative,
        reportedEps: reported,
        isAntidilutive: false,
      });
    }
  } else if (securityMode === 1 || securityMode === 2) {
    const addedNum =
      securityMode === 1 ? convPrefDividendSaved : convDebtAfterTaxInterest;
    const currentNewShares =
      securityMode === 1 ? convPrefNewShares : convDebtNewSharesEffective;

    if (basicEps > 1e-9 && addedNum > 0) {
      breakevenConversionShares = addedNum / basicEps;
      if (securityMode === 1 && convPrefShares > 0) {
        breakevenConversionRatio = breakevenConversionShares / (convPrefShares * splitFactor);
      }
    }

    const pivot = breakevenConversionShares ?? Math.max(currentNewShares, effectiveShares * 0.1);
    const maxRef = Math.max(currentNewShares * 1.6, pivot * 2.2, 10000);
    curveXMin = 0;
    curveXMax = maxRef;
    curveXLabel =
      securityMode === 1
        ? 'New common shares from preferred conversion'
        : 'New common shares from debt conversion';

    for (let i = 0; i < curveSamples; i++) {
      const nNew = curveXMin + ((curveXMax - curveXMin) * i) / (curveSamples - 1);
      const tentative =
        nNew <= 0
          ? basicEps
          : (basicNumerator + addedNum) / Math.max(1, effectiveShares + nNew);
      const isAnti = isNetLossGuardActive || tentative > basicEps + 1e-9;
      const reported = isNetLossGuardActive ? basicEps : Math.min(basicEps, tentative);
      curvePoints.push({
        x: nNew,
        basicEps,
        tentativeEps: isNetLossGuardActive ? basicEps : tentative,
        reportedEps: reported,
        isAntidilutive: isAnti,
      });
    }
  }

  return {
    securityMode,
    modeLabel: MODE_LABELS[securityMode] ?? MODE_LABELS[0]!,
    netIncome,
    preferredDividends,
    splitFactor,
    effectiveShares,
    basicNumerator,
    basicEps,
    tentativeDilutedEps,
    reportedDilutedEps,
    dilutionDollars,
    dilutionBps,
    hasAntidilutiveExclusion,
    isNetLossGuardActive,
    optionProceeds: optionEval.proceeds,
    optionSharesRepurchased: optionEval.repurchased,
    optionIncrementalShares: optionEval.incrementalShares,
    optionsAreItm: optionEval.isItm,
    optionAsymptoteEps,
    convPrefNewShares,
    convPrefDividendSaved,
    convDebtInterest,
    convDebtAfterTaxInterest,
    convDebtNewSharesEffective,
    effectiveExercisePrice,
    effectiveAvgMarketPrice,
    reportedNumerator: runningNumerator,
    reportedDenominator: runningShares,
    rankedSecurities,
    breakevenConversionShares,
    breakevenConversionRatio,
    curveXMin,
    curveXMax,
    curveXLabel,
    curvePoints,
    waterfallSteps,
  };
}

/**
 * Computes a 2D sensitivity grid of EPS dilution drag (in basis points relative to Basic EPS)
 * across (avgMarketPrice, exercisePrice). When basicNumerator <= 0 (net-loss guard), cells are null.
 */
export function computeBasicDilutedEpsGrid(
  params: BasicDilutedEpsParams,
  steps = 26,
): SensitivityGrid2D {
  const n = Math.max(4, Math.min(60, Math.round(sanitize(steps, 26))));
  const xMin = 5;
  const xMax = 200;
  const yMin = 5;
  const yMax = 150;

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < n; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (n - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (n - 1));
  }

  // Always expose the options dilution frontier across (P_avg, X).
  // In Combined mode (3), include convertible tranches alongside options.
  const gridMode = normalizeMode(params.securityMode) === 3 ? 3 : 0;

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const exercisePrice = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const avgMarketPrice = xValues[xIdx]!;
      const res = computeBasicDilutedEps({
        ...params,
        securityMode: gridMode,
        avgMarketPrice,
        exercisePrice,
      });
      if (res.isNetLossGuardActive || res.basicEps <= 1e-9) {
        row.push(null);
      } else {
        const bps = res.dilutionBps;
        row.push(bps);
        if (bps < minVal) minVal = bps;
        if (bps > maxVal) maxVal = bps;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return { xValues, yValues, values, minVal: 0, clampedMaxVal: 100 };
  }

  return {
    xValues,
    yValues,
    values,
    minVal: Math.max(0, minVal),
    clampedMaxVal: Math.max(minVal + 1, maxVal),
  };
}
