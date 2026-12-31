export interface OrderBookLiquidityParams {
  [key: string]: number;
  /** 0 = Order Book, 1 = Intraday VWAP, 2 = Liquidation Horizon */
  viewMode: number;
  /** 0 = Buy (walks asks), 1 = Sell (walks bids) */
  orderSide: number;
  /** Market order size in shares */
  orderSize: number;
  /** Symmetric multiplier applied to each tier's distance from mid-market price */
  spreadMultiplier: number;
  /** Size of the middle intraday print (shares) for interactive VWAP weighting */
  vwapBlockShares: number;
  /** Total shares outstanding (millions) */
  sharesOutstandingM: number;
  /** Free-float fraction (0 < f <= 1) */
  freeFloatPct: number;
  /** Average daily trading volume (thousands of shares) */
  advK: number;
  /** Position size to liquidate (thousands of shares) */
  positionK: number;
  /** Maximum daily % ADV participation cap (decimal, e.g. 0.08 = 8%) */
  maxAdvParticipation: number;
}

export interface OrderBookTier {
  level: number;
  side: 'bid' | 'ask';
  basePrice: number;
  price: number;
  size: number;
  cumulativeSize: number;
  filledSize: number;
  unfilledSize: number;
  fillRatio: number;
  isSwept: boolean;
  isPartial: boolean;
}

export interface SlippageCurvePoint {
  orderSize: number;
  weightedAvgPrice: number;
  adverseImpactVsMid: number;
  signedImpactVsMid: number;
  impactBps: number;
  impactVsBestQuote: number;
}

export interface VwapTradePoint {
  index: number;
  label: string;
  price: number;
  volume: number;
  notional: number;
  weight: number;
  cumulativeVolume: number;
  cumulativeNotional: number;
  runningVwap: number;
  runningEqualAvg: number;
}

export interface LiquidationCurvePoint {
  participationPct: number;
  sharesPerDay: number;
  exactDays: number;
  minDays: number;
}

export interface OrderBookLiquidityResult {
  viewMode: 0 | 1 | 2;
  orderSide: 0 | 1;
  spreadMultiplier: number;
  midMarketPrice: number;
  bestBid: number;
  bestAsk: number;
  bidAskSpread: number;
  bidAskSpreadPct: number;
  bids: OrderBookTier[];
  asks: OrderBookTier[];
  totalBidDepth: number;
  totalAskDepth: number;
  totalSideDepth: number;
  requestedOrderSize: number;
  effectiveOrderSize: number;
  unfilledShares: number;
  exceedsDepth: boolean;
  weightedAvgExecPrice: number;
  /** Signed P_exec - Mid (positive for buy, negative for sell) */
  signedPriceImpactVsMid: number;
  /** Non-negative adverse slippage cost per share vs mid-market price */
  adverseImpactVsMid: number;
  /** Adverse slippage cost in basis points relative to mid-market price */
  priceImpactBps: number;
  /** Adverse slippage relative to top-of-book quote (best ask for buy, best bid for sell) */
  impactVsBestQuote: number;
  totalExecutionNotional: number;
  slippageCurve: SlippageCurvePoint[];
  /** Intraday VWAP (LM 3 Eq. 4) */
  vwapTrades: VwapTradePoint[];
  vwapNumerator: number;
  vwapDenominator: number;
  vwap: number;
  equalWeightedAvgPrice: number;
  vwapVsEqualDiff: number;
  /** Float, ADV, Turnover & Liquidation Horizon (LM 3 Eq. 5-7) */
  sharesOutstandingM: number;
  freeFloatPct: number;
  marketFloatM: number;
  restrictedSharesM: number;
  advShares: number;
  positionShares: number;
  dailyTurnoverRatio: number;
  positionPctAdv: number;
  maxAdvParticipation: number;
  maxSharesPerDay: number;
  exactLiquidationDays: number;
  minTradingDays: number;
  liquidationCurve: LiquidationCurvePoint[];
}

export const BASE_MID_PRICE = 100.0;

/** Merlewis Limit Order Book (CFA L1 2027 Vol 5 LM 3), ordered best-to-worst price. */
export const MERLEWIS_BASE_BIDS: ReadonlyArray<{ price: number; size: number }> = [
  { price: 99.9, size: 250 },
  { price: 99.8, size: 300 },
  { price: 99.7, size: 200 },
  { price: 99.6, size: 500 },
];

export const MERLEWIS_BASE_ASKS: ReadonlyArray<{ price: number; size: number }> = [
  { price: 100.1, size: 400 },
  { price: 100.2, size: 250 },
  { price: 100.3, size: 450 },
  { price: 100.4, size: 300 },
];

export const TOTAL_BID_DEPTH = MERLEWIS_BASE_BIDS.reduce((sum, t) => sum + t.size, 0);
export const TOTAL_ASK_DEPTH = MERLEWIS_BASE_ASKS.reduce((sum, t) => sum + t.size, 0);

/** Merlewis Intraday Prints (CFA L1 2027 Vol 5 LM 3). */
export const MERLEWIS_BASE_TRADES: ReadonlyArray<{ label: string; price: number; volume: number }> = [
  { label: 'Print 1', price: 98.5, volume: 300 },
  { label: 'Print 2', price: 100.0, volume: 750 },
  { label: 'Print 3', price: 99.75, volume: 200 },
];

export const DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS: OrderBookLiquidityParams = {
  viewMode: 0,
  orderSide: 0,
  orderSize: 500,
  spreadMultiplier: 1.0,
  vwapBlockShares: 750,
  sharesOutstandingM: 1250,
  freeFloatPct: 0.8,
  advK: 1500,
  positionK: 300,
  maxAdvParticipation: 0.08,
};

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function sweepBook(
  levels: ReadonlyArray<{ price: number; size: number }>,
  requestedSize: number,
): { filled: number; notional: number; weightedAvgPrice: number } {
  let remaining = Math.max(0, requestedSize);
  let filled = 0;
  let notional = 0;

  for (const level of levels) {
    if (remaining <= 0) break;
    const take = Math.min(level.size, remaining);
    filled += take;
    notional += take * level.price;
    remaining -= take;
  }

  return {
    filled,
    notional,
    weightedAvgPrice: filled > 0 ? notional / filled : BASE_MID_PRICE,
  };
}

export function computeOrderBookLiquidity(
  rawParams: OrderBookLiquidityParams,
): OrderBookLiquidityResult {
  const d = DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS;

  const rawViewMode = Math.round(finiteOr(rawParams.viewMode, d.viewMode));
  const viewMode: 0 | 1 | 2 = rawViewMode === 1 ? 1 : rawViewMode === 2 ? 2 : 0;

  const rawSide = Math.round(finiteOr(rawParams.orderSide, d.orderSide));
  const orderSide: 0 | 1 = rawSide === 1 ? 1 : 0;

  const spreadMultiplier = clamp(finiteOr(rawParams.spreadMultiplier, d.spreadMultiplier), 0.5, 4.0);
  const requestedOrderSize = Math.max(0, finiteOr(rawParams.orderSize, d.orderSize));
  const vwapBlockShares = clamp(finiteOr(rawParams.vwapBlockShares, d.vwapBlockShares), 50, 3000);
  const sharesOutstandingM = clamp(finiteOr(rawParams.sharesOutstandingM, d.sharesOutstandingM), 1, 50_000);
  const freeFloatPct = clamp(finiteOr(rawParams.freeFloatPct, d.freeFloatPct), 0.01, 1.0);
  const advK = clamp(finiteOr(rawParams.advK, d.advK), 1, 100_000);
  const positionK = clamp(finiteOr(rawParams.positionK, d.positionK), 1, 100_000);
  const maxAdvParticipation = clamp(
    finiteOr(rawParams.maxAdvParticipation, d.maxAdvParticipation),
    0.005,
    1.0,
  );

  // Scaled limit order book around BASE_MID_PRICE
  const scaledBidsRaw = MERLEWIS_BASE_BIDS.map((tier) => ({
    basePrice: tier.price,
    price: round6(BASE_MID_PRICE + (tier.price - BASE_MID_PRICE) * spreadMultiplier),
    size: tier.size,
  }));
  const scaledAsksRaw = MERLEWIS_BASE_ASKS.map((tier) => ({
    basePrice: tier.price,
    price: round6(BASE_MID_PRICE + (tier.price - BASE_MID_PRICE) * spreadMultiplier),
    size: tier.size,
  }));

  const bestBid = scaledBidsRaw[0]?.price ?? BASE_MID_PRICE;
  const bestAsk = scaledAsksRaw[0]?.price ?? BASE_MID_PRICE;
  const bidAskSpread = round6(Math.max(0, bestAsk - bestBid));
  const bidAskSpreadPct = bestAsk > 0 ? bidAskSpread / bestAsk : 0;
  const midMarketPrice = round6((bestAsk + bestBid) / 2);

  const totalSideDepth = orderSide === 0 ? TOTAL_ASK_DEPTH : TOTAL_BID_DEPTH;
  const effectiveOrderSize = Math.min(requestedOrderSize, totalSideDepth);
  const unfilledShares = Math.max(0, requestedOrderSize - totalSideDepth);
  const exceedsDepth = requestedOrderSize > totalSideDepth;

  const buildSideTiers = (
    rawLevels: ReadonlyArray<{ basePrice: number; price: number; size: number }>,
    side: 'bid' | 'ask',
    active: boolean,
  ): OrderBookTier[] => {
    let cumulative = 0;
    let remaining = active ? effectiveOrderSize : 0;

    return rawLevels.map((lvl, idx) => {
      cumulative += lvl.size;
      const filled = active && remaining > 0 ? Math.min(lvl.size, remaining) : 0;
      remaining -= filled;
      const unfilled = Math.max(0, lvl.size - filled);
      return {
        level: idx + 1,
        side,
        basePrice: lvl.basePrice,
        price: lvl.price,
        size: lvl.size,
        cumulativeSize: cumulative,
        filledSize: filled,
        unfilledSize: unfilled,
        fillRatio: lvl.size > 0 ? filled / lvl.size : 0,
        isSwept: filled > 0,
        isPartial: filled > 0 && filled < lvl.size,
      };
    });
  };

  const bids = buildSideTiers(scaledBidsRaw, 'bid', orderSide === 1);
  const asks = buildSideTiers(scaledAsksRaw, 'ask', orderSide === 0);

  const activeLevels = orderSide === 0 ? scaledAsksRaw : scaledBidsRaw;
  const sweep = sweepBook(activeLevels, effectiveOrderSize);
  const weightedAvgExecPrice =
    sweep.filled > 0 ? sweep.weightedAvgPrice : orderSide === 0 ? bestAsk : bestBid;

  const signedPriceImpactVsMid = weightedAvgExecPrice - midMarketPrice;
  const adverseImpactVsMid =
    orderSide === 0
      ? Math.max(0, weightedAvgExecPrice - midMarketPrice)
      : Math.max(0, midMarketPrice - weightedAvgExecPrice);
  const priceImpactBps = midMarketPrice > 0 ? (adverseImpactVsMid / midMarketPrice) * 10_000 : 0;
  const impactVsBestQuote =
    orderSide === 0
      ? Math.max(0, weightedAvgExecPrice - bestAsk)
      : Math.max(0, bestBid - weightedAvgExecPrice);

  // Build exact slippage curve including tier cumulative breakpoints and current order size
  const sizeSet = new Set<number>();
  const sampleStep = 50;
  for (let q = 25; q <= totalSideDepth; q += sampleStep) {
    sizeSet.add(q);
  }
  let cumBoundary = 0;
  for (const lvl of activeLevels) {
    cumBoundary += lvl.size;
    sizeSet.add(cumBoundary);
  }
  sizeSet.add(totalSideDepth);
  if (effectiveOrderSize > 0) {
    sizeSet.add(effectiveOrderSize);
  }
  const sortedSizes = Array.from(sizeSet).sort((a, b) => a - b);

  const slippageCurve: SlippageCurvePoint[] = sortedSizes.map((q) => {
    const s = sweepBook(activeLevels, q);
    const avg = s.filled > 0 ? s.weightedAvgPrice : orderSide === 0 ? bestAsk : bestBid;
    const signed = avg - midMarketPrice;
    const adverse =
      orderSide === 0 ? Math.max(0, avg - midMarketPrice) : Math.max(0, midMarketPrice - avg);
    const vsBest = orderSide === 0 ? Math.max(0, avg - bestAsk) : Math.max(0, bestBid - avg);
    return {
      orderSize: q,
      weightedAvgPrice: avg,
      adverseImpactVsMid: adverse,
      signedImpactVsMid: signed,
      impactBps: midMarketPrice > 0 ? (adverse / midMarketPrice) * 10_000 : 0,
      impactVsBestQuote: vsBest,
    };
  });

  // Intraday VWAP (LM 3 Eq. 4)
  const effectiveTrades = MERLEWIS_BASE_TRADES.map((t, idx) => ({
    label: t.label,
    price: t.price,
    volume: idx === 1 ? vwapBlockShares : t.volume,
  }));

  const vwapDenominator = effectiveTrades.reduce((sum, t) => sum + t.volume, 0);
  const vwapNumerator = effectiveTrades.reduce((sum, t) => sum + t.price * t.volume, 0);
  const vwap = vwapDenominator > 0 ? vwapNumerator / vwapDenominator : 0;

  let cumVol = 0;
  let cumNotional = 0;
  let cumPrice = 0;
  const vwapTrades: VwapTradePoint[] = effectiveTrades.map((t, idx) => {
    const notional = t.price * t.volume;
    cumVol += t.volume;
    cumNotional += notional;
    cumPrice += t.price;
    return {
      index: idx + 1,
      label: t.label,
      price: t.price,
      volume: t.volume,
      notional,
      weight: vwapDenominator > 0 ? t.volume / vwapDenominator : 0,
      cumulativeVolume: cumVol,
      cumulativeNotional: cumNotional,
      runningVwap: cumVol > 0 ? cumNotional / cumVol : t.price,
      runningEqualAvg: cumPrice / (idx + 1),
    };
  });

  const equalWeightedAvgPrice =
    effectiveTrades.length > 0 ? cumPrice / effectiveTrades.length : 0;
  const vwapVsEqualDiff = vwap - equalWeightedAvgPrice;

  // Market Float, ADV, Turnover & Liquidation Horizon (LM 3 Eq. 5-7)
  const marketFloatM = sharesOutstandingM * freeFloatPct;
  const restrictedSharesM = Math.max(0, sharesOutstandingM - marketFloatM);
  const marketFloatShares = marketFloatM * 1_000_000;
  const advShares = advK * 1_000;
  const positionShares = positionK * 1_000;
  const dailyTurnoverRatio = marketFloatShares > 0 ? advShares / marketFloatShares : 0;
  const positionPctAdv = advShares > 0 ? positionShares / advShares : 0;
  const maxSharesPerDay = advShares * maxAdvParticipation;
  const exactLiquidationDays = maxSharesPerDay > 0 ? positionShares / maxSharesPerDay : 0;
  // Guard exact integer float drift (e.g. 2.0000000000000004 -> 2, while 2.5 -> 3)
  const minTradingDays = Math.ceil(Math.max(0, exactLiquidationDays - 1e-12));

  const liquidationCurve: LiquidationCurvePoint[] = [];
  for (let i = 0; i <= 58; i++) {
    const p = round6(0.01 + i * 0.005);
    const spd = advShares * p;
    const exact = spd > 0 ? positionShares / spd : 0;
    liquidationCurve.push({
      participationPct: p,
      sharesPerDay: spd,
      exactDays: exact,
      minDays: Math.ceil(Math.max(0, exact - 1e-12)),
    });
  }

  return {
    viewMode,
    orderSide,
    spreadMultiplier,
    midMarketPrice,
    bestBid,
    bestAsk,
    bidAskSpread,
    bidAskSpreadPct,
    bids,
    asks,
    totalBidDepth: TOTAL_BID_DEPTH,
    totalAskDepth: TOTAL_ASK_DEPTH,
    totalSideDepth,
    requestedOrderSize,
    effectiveOrderSize,
    unfilledShares,
    exceedsDepth,
    weightedAvgExecPrice,
    signedPriceImpactVsMid,
    adverseImpactVsMid,
    priceImpactBps,
    impactVsBestQuote,
    totalExecutionNotional: sweep.notional,
    slippageCurve,
    vwapTrades,
    vwapNumerator,
    vwapDenominator,
    vwap,
    equalWeightedAvgPrice,
    vwapVsEqualDiff,
    sharesOutstandingM,
    freeFloatPct,
    marketFloatM,
    restrictedSharesM,
    advShares,
    positionShares,
    dailyTurnoverRatio,
    positionPctAdv,
    maxAdvParticipation,
    maxSharesPerDay,
    exactLiquidationDays,
    minTradingDays,
    liquidationCurve,
  };
}
