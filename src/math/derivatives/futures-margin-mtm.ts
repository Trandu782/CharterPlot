/**
 * Pure math engine for futures daily mark-to-market margin accounts,
 * forward vs. futures MTM reset comparison, and implicit leverage.
 *
 * Zero React, DOM, window, or Next.js imports.
 * Aligns with 2027 CFA Level I Volume 7 (Derivatives):
 * - LM 2 Ex. 3: Daily MTM margin account and variation margin calls
 * - LM 3 Ex. 4-5: Implicit leverage of spot vs. futures margin
 * - LM 6 Ex. 3: Forward unrealized MTM vs. futures daily MTM reset
 */

export interface FuturesMarginMtmParams {
  [key: string]: number;
  /** 1 = long, -1 = short */
  positionSide: number;
  /** 0 = margin-path, 1 = forward-vs-futures-mtm, 2 = implicit-leverage */
  viewMode: number;
  /** Initial futures price f_0(T) */
  initialFuturesPrice: number;
  /** Contract multiplier M (e.g. 100 oz) */
  contractSize: number;
  /** Initial margin IM posted at inception */
  initialMargin: number;
  /** Maintenance margin MM threshold (0 < MM <= IM) */
  maintenanceMargin: number;
  /** Scales the 6-day reference price path deltas around f_0(T) */
  shockMultiplier: number;
  /** Annualized borrowing rate for implicit leverage comparison */
  borrowingRate: number;
}

export const DEFAULT_FUTURES_MARGIN_MTM_PARAMS: FuturesMarginMtmParams = {
  positionSide: 1,
  viewMode: 0,
  initialFuturesPrice: 1792.13,
  contractSize: 100,
  initialMargin: 4950,
  maintenanceMargin: 4500,
  shockMultiplier: 1.0,
  borrowingRate: 0.05,
};

/**
 * Reference 6-day price changes around $1,792.13 from CFA L1 V7 LM 2 Ex. 3:
 * [1792.13, 1797.13, 1786.25, 1782.19, 1777.45, 1779.50, 1780.50]
 */
export const PROCAM_PRICE_PATH_DELTAS: readonly number[] = [
  0, 5.0, -5.88, -9.94, -14.68, -12.63, -11.63,
];

export const PROCAM_DAY_LABELS: readonly string[] = [
  'T-6',
  'T-5',
  'T-4',
  'T-3',
  'T-2',
  'T-1',
  'T',
];

export interface MarginDayRow {
  dayIndex: number;
  label: string;
  price: number;
  dailyMtm: number;
  cumulativeMtm: number;
  preCallBalance: number;
  marginCall: number;
  postCallBalance: number;
  breachedMaintenance: boolean;
  /** Futures contract value resets to 0 after each daily settlement */
  futuresResetValue: number;
  /** Forward contract unrealized MTM value (accumulates until maturity) */
  forwardUnrealizedMtm: number;
}

export interface ForwardVsFuturesStepInput {
  initialForwardPrice: number;
  initialFuturesPrice: number;
  riskFreeRate: number;
  day1FuturesPrice: number;
  day1SpotPrice: number;
  remainingYears: number;
  contractSize: number;
  positionSide?: number;
}

export interface ForwardVsFuturesStepResult {
  futuresRealizedMtm: number;
  futuresResetValue: number;
  futuresMarginCall: number;
  forwardPvPrice: number;
  forwardUnrealizedMtmPerUnit: number;
  forwardUnrealizedMtmTotal: number;
}

export interface ImplicitLeverageInput {
  spotInitial: number;
  futuresInitial: number;
  spotTerminal: number;
  contractSize: number;
  initialMargin: number;
  borrowingRate: number;
  tenorYears: number;
  positionSide?: number;
}

export interface ImplicitLeverageResult {
  spotOutlay: number;
  spotPnl: number;
  spotReturn: number;
  spotFinancingCost: number;
  leveragedSpotReturn: number;
  futuresPnl: number;
  futuresReturnOnMargin: number;
  futuresMarginFinancingCost: number;
  leveragedFuturesReturn: number;
  spotLeverageRatio: number;
  futuresLeverageRatioOnMargin: number;
  futuresLeverageRatioFinanced: number;
}

export interface FuturesMarginMtmResult {
  sanitizedPositionSide: 1 | -1;
  sanitizedViewMode: 0 | 1 | 2;
  effectiveInitialMargin: number;
  effectiveMaintenanceMargin: number;
  effectiveContractSize: number;
  effectiveInitialFuturesPrice: number;
  effectiveShockMultiplier: number;
  effectiveBorrowingRate: number;
  days: MarginDayRow[];
  totalMarginCalls: number;
  breachCount: number;
  endingBalance: number;
  netMarginReturn: number;
  cumulativeMtm: number;
  /** Reconciliation residual: should always equal 0 */
  reconciliationDiff: number;
  endingFuturesPrice: number;
  leverage: ImplicitLeverageResult;
}

const DEFAULT_RISK_FREE_RATE = 0.02;
const DEFAULT_SPOT_INITIAL = 1770;
const DEFAULT_TENOR_YEARS = 0.25;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Computes a single-day forward unrealized MTM vs. futures daily realized MTM reset
 * (CFA L1 V7 LM 6 Ex. 3).
 */
export function computeForwardVsFuturesMtm(
  input: ForwardVsFuturesStepInput,
): ForwardVsFuturesStepResult {
  const side = finiteOr(input.positionSide ?? 1, 1) < 0 ? -1 : 1;
  const f0 = Math.max(0.01, finiteOr(input.initialFuturesPrice, 1778.76));
  const F0 = Math.max(0.01, finiteOr(input.initialForwardPrice, f0));
  const r = Math.max(-0.5, finiteOr(input.riskFreeRate, DEFAULT_RISK_FREE_RATE));
  const f1 = Math.max(0.01, finiteOr(input.day1FuturesPrice, f0));
  const S1 = Math.max(0.01, finiteOr(input.day1SpotPrice, f0));
  const remaining = Math.max(0, finiteOr(input.remainingYears, 90 / 365));
  const M = Math.max(1, finiteOr(input.contractSize, 100));

  const futuresRealizedMtm = side * (f1 - f0) * M;
  const futuresMarginCall = futuresRealizedMtm < 0 ? -futuresRealizedMtm : 0;

  const discountBase = Math.max(0.01, 1 + r);
  const forwardPvPrice = F0 * Math.pow(discountBase, -remaining);
  const forwardUnrealizedMtmPerUnit = side * (S1 - forwardPvPrice);
  const forwardUnrealizedMtmTotal = forwardUnrealizedMtmPerUnit * M;

  return {
    futuresRealizedMtm,
    futuresResetValue: 0,
    futuresMarginCall,
    forwardPvPrice,
    forwardUnrealizedMtmPerUnit,
    forwardUnrealizedMtmTotal,
  };
}

/**
 * Computes spot vs. futures unleveraged and borrowed-financing returns
 * (CFA L1 V7 LM 3 Ex. 4 & 5).
 */
export function computeImplicitLeverage(
  input: ImplicitLeverageInput,
): ImplicitLeverageResult {
  const side = finiteOr(input.positionSide ?? 1, 1) < 0 ? -1 : 1;
  const S0 = Math.max(0.01, finiteOr(input.spotInitial, DEFAULT_SPOT_INITIAL));
  const f0 = Math.max(0.01, finiteOr(input.futuresInitial, 1792.13));
  const ST = Math.max(0, finiteOr(input.spotTerminal, 1780.5));
  const M = Math.max(1, finiteOr(input.contractSize, 100));
  const IM = Math.max(1, finiteOr(input.initialMargin, 4950));
  const rBorrow = Math.max(0, finiteOr(input.borrowingRate, 0.05));
  const T = Math.max(1 / 365, finiteOr(input.tenorYears, DEFAULT_TENOR_YEARS));

  const spotOutlay = M * S0;
  const spotPnl = side * M * (ST - S0);
  const spotReturn = spotOutlay > 0 ? spotPnl / spotOutlay : 0;

  const futuresPnl = side * M * (ST - f0);
  const futuresReturnOnMargin = IM > 0 ? futuresPnl / IM : 0;

  const spotFinancingCost = spotOutlay * rBorrow * T;
  const futuresMarginFinancingCost = IM * rBorrow * T;

  const leveragedSpotReturn = spotFinancingCost > 0 ? spotPnl / spotFinancingCost : 0;
  const leveragedFuturesReturn =
    futuresMarginFinancingCost > 0 ? futuresPnl / futuresMarginFinancingCost : 0;

  const spotLeverageRatio = spotFinancingCost > 0 ? spotOutlay / spotFinancingCost : 0;
  const futuresLeverageRatioOnMargin = IM > 0 ? spotOutlay / IM : 0;
  const futuresLeverageRatioFinanced =
    futuresMarginFinancingCost > 0 ? spotOutlay / futuresMarginFinancingCost : 0;

  return {
    spotOutlay,
    spotPnl,
    spotReturn,
    spotFinancingCost,
    leveragedSpotReturn,
    futuresPnl,
    futuresReturnOnMargin,
    futuresMarginFinancingCost,
    leveragedFuturesReturn,
    spotLeverageRatio,
    futuresLeverageRatioOnMargin,
    futuresLeverageRatioFinanced,
  };
}

/**
 * Computes a complete futures margin trajectory from an explicit array of daily prices.
 * Useful for verifying arbitrary curriculum tables (e.g., LM 2 Ex. 3) directly.
 */
export function computeMarginPathFromPrices(
  prices: readonly number[],
  options: {
    contractSize: number;
    initialMargin: number;
    maintenanceMargin: number;
    positionSide?: number;
    riskFreeRate?: number;
    labels?: readonly string[];
  },
): {
  days: MarginDayRow[];
  totalMarginCalls: number;
  breachCount: number;
  endingBalance: number;
  netMarginReturn: number;
  cumulativeMtm: number;
  reconciliationDiff: number;
} {
  const side: 1 | -1 = finiteOr(options.positionSide ?? 1, 1) < 0 ? -1 : 1;
  const M = Math.max(1, finiteOr(options.contractSize, 100));
  const IM = Math.max(1, finiteOr(options.initialMargin, 4950));
  const MM = Math.min(IM, Math.max(0.01, finiteOr(options.maintenanceMargin, 4500)));
  const r = Math.max(-0.5, finiteOr(options.riskFreeRate ?? DEFAULT_RISK_FREE_RATE, DEFAULT_RISK_FREE_RATE));
  const discountBase = Math.max(0.01, 1 + r);

  const safePrices =
    prices.length > 0
      ? prices.map((p) => Math.max(0.01, finiteOr(p, 1792.13)))
      : [1792.13];

  const f0 = safePrices[0] ?? 1792.13;
  const totalSteps = Math.max(1, safePrices.length - 1);

  const days: MarginDayRow[] = [];
  let prevPostBalance = IM;
  let totalMarginCalls = 0;
  let breachCount = 0;
  let cumulativeMtm = 0;

  for (let i = 0; i < safePrices.length; i += 1) {
    const price = safePrices[i] ?? f0;
    const prevPrice = i > 0 ? (safePrices[i - 1] ?? f0) : f0;
    const label = options.labels?.[i] ?? (i === totalSteps ? 'T' : `T-${totalSteps - i}`);
    const remainingYears = Math.max(0, (totalSteps - i) / 365);

    if (i === 0) {
      days.push({
        dayIndex: 0,
        label,
        price,
        dailyMtm: 0,
        cumulativeMtm: 0,
        preCallBalance: IM,
        marginCall: 0,
        postCallBalance: IM,
        breachedMaintenance: false,
        futuresResetValue: 0,
        forwardUnrealizedMtm: 0,
      });
      continue;
    }

    const dailyMtm = side * (price - prevPrice) * M;
    cumulativeMtm += dailyMtm;
    const preCallBalance = prevPostBalance + dailyMtm;
    const breachedMaintenance = preCallBalance < MM - 1e-9;
    const marginCall = breachedMaintenance ? IM - preCallBalance : 0;
    const postCallBalance = preCallBalance + marginCall;

    if (breachedMaintenance) breachCount += 1;
    totalMarginCalls += marginCall;
    prevPostBalance = postCallBalance;

    // Implied forward unrealized MTM discounted from remaining days to maturity
    const forwardUnrealizedMtm =
      side * (price - f0) * M * Math.pow(discountBase, -remainingYears);

    days.push({
      dayIndex: i,
      label,
      price,
      dailyMtm,
      cumulativeMtm,
      preCallBalance,
      marginCall,
      postCallBalance,
      breachedMaintenance,
      futuresResetValue: 0,
      forwardUnrealizedMtm,
    });
  }

  const endingBalance = days[days.length - 1]?.postCallBalance ?? IM;
  const netMarginReturn = endingBalance - IM;
  const reconciledGain = netMarginReturn - totalMarginCalls;
  const reconciliationDiff = reconciledGain - cumulativeMtm;

  return {
    days,
    totalMarginCalls,
    breachCount,
    endingBalance,
    netMarginReturn,
    cumulativeMtm,
    reconciliationDiff,
  };
}

/**
 * Primary visualizer compute entry point.
 */
export function computeFuturesMarginMtm(
  params: FuturesMarginMtmParams,
): FuturesMarginMtmResult {
  const sanitizedPositionSide: 1 | -1 =
    finiteOr(params.positionSide, DEFAULT_FUTURES_MARGIN_MTM_PARAMS.positionSide) < 0
      ? -1
      : 1;

  const rawView = Math.round(
    finiteOr(params.viewMode, DEFAULT_FUTURES_MARGIN_MTM_PARAMS.viewMode),
  );
  const sanitizedViewMode: 0 | 1 | 2 = rawView === 1 ? 1 : rawView === 2 ? 2 : 0;

  const effectiveInitialFuturesPrice = Math.max(
    1,
    finiteOr(
      params.initialFuturesPrice,
      DEFAULT_FUTURES_MARGIN_MTM_PARAMS.initialFuturesPrice,
    ),
  );

  const effectiveContractSize = Math.max(
    1,
    Math.round(
      finiteOr(params.contractSize, DEFAULT_FUTURES_MARGIN_MTM_PARAMS.contractSize),
    ),
  );

  const effectiveInitialMargin = Math.max(
    1,
    finiteOr(params.initialMargin, DEFAULT_FUTURES_MARGIN_MTM_PARAMS.initialMargin),
  );

  const rawMM = finiteOr(
    params.maintenanceMargin,
    DEFAULT_FUTURES_MARGIN_MTM_PARAMS.maintenanceMargin,
  );
  const effectiveMaintenanceMargin = Math.min(
    effectiveInitialMargin,
    Math.max(1, rawMM),
  );

  const effectiveShockMultiplier = Math.max(
    0,
    finiteOr(params.shockMultiplier, DEFAULT_FUTURES_MARGIN_MTM_PARAMS.shockMultiplier),
  );

  const effectiveBorrowingRate = Math.max(
    0,
    finiteOr(params.borrowingRate, DEFAULT_FUTURES_MARGIN_MTM_PARAMS.borrowingRate),
  );

  const prices = PROCAM_PRICE_PATH_DELTAS.map((delta) =>
    Math.max(0.01, effectiveInitialFuturesPrice + delta * effectiveShockMultiplier),
  );

  const path = computeMarginPathFromPrices(prices, {
    contractSize: effectiveContractSize,
    initialMargin: effectiveInitialMargin,
    maintenanceMargin: effectiveMaintenanceMargin,
    positionSide: sanitizedPositionSide,
    riskFreeRate: DEFAULT_RISK_FREE_RATE,
    labels: PROCAM_DAY_LABELS,
  });

  const endingFuturesPrice = prices[prices.length - 1] ?? effectiveInitialFuturesPrice;

  // Keep Procam spot basis (-22.13 relative to default f0) when exploring f0 shifts
  const spotBasis =
    DEFAULT_FUTURES_MARGIN_MTM_PARAMS.initialFuturesPrice - DEFAULT_SPOT_INITIAL;
  const spotInitial = Math.max(0.01, effectiveInitialFuturesPrice - spotBasis);

  const leverage = computeImplicitLeverage({
    spotInitial,
    futuresInitial: effectiveInitialFuturesPrice,
    spotTerminal: endingFuturesPrice,
    contractSize: effectiveContractSize,
    initialMargin: effectiveInitialMargin,
    borrowingRate: effectiveBorrowingRate,
    tenorYears: DEFAULT_TENOR_YEARS,
    positionSide: sanitizedPositionSide,
  });

  return {
    sanitizedPositionSide,
    sanitizedViewMode,
    effectiveInitialMargin,
    effectiveMaintenanceMargin,
    effectiveContractSize,
    effectiveInitialFuturesPrice,
    effectiveShockMultiplier,
    effectiveBorrowingRate,
    days: path.days,
    totalMarginCalls: path.totalMarginCalls,
    breachCount: path.breachCount,
    endingBalance: path.endingBalance,
    netMarginReturn: path.netMarginReturn,
    cumulativeMtm: path.cumulativeMtm,
    reconciliationDiff: path.reconciliationDiff,
    endingFuturesPrice,
    leverage,
  };
}
