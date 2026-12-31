import { describe, expect, it } from 'vitest';
import {
  computeOrderBookLiquidity,
  DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
  TOTAL_ASK_DEPTH,
  TOTAL_BID_DEPTH,
} from './order-book-liquidity';

describe('order-book-liquidity math (2027 CFA L1 Vol 5 LM 3)', () => {
  it('matches Merlewis Limit Order Book worked example verbatim (Eq. 1-3 & 500-share buy sweep)', () => {
    const res = computeOrderBookLiquidity(DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS);

    expect(res.bestBid).toBeCloseTo(99.9, 6);
    expect(res.bestAsk).toBeCloseTo(100.1, 6);
    expect(res.bidAskSpread).toBeCloseTo(0.2, 6);
    expect(res.bidAskSpreadPct).toBeCloseTo(0.001998, 6);
    expect(res.midMarketPrice).toBeCloseTo(100.0, 6);

    // 500-share buy sweeps 400 @ 100.10 + 100 @ 100.20 = 50,060 / 500 = 100.12
    expect(res.effectiveOrderSize).toBe(500);
    expect(res.exceedsDepth).toBe(false);
    expect(res.unfilledShares).toBe(0);
    expect(res.weightedAvgExecPrice).toBeCloseTo(100.12, 6);
    expect(res.signedPriceImpactVsMid).toBeCloseTo(0.12, 6);
    expect(res.adverseImpactVsMid).toBeCloseTo(0.12, 6);
    expect(res.impactVsBestQuote).toBeCloseTo(0.02, 6);
    expect(res.asks[0]?.filledSize).toBe(400);
    expect(res.asks[1]?.filledSize).toBe(100);
    expect(res.asks[1]?.isPartial).toBe(true);
    expect(res.asks[2]?.filledSize).toBe(0);
  });

  it('matches Merlewis Intraday VWAP worked example verbatim (Eq. 4)', () => {
    const res = computeOrderBookLiquidity({
      ...DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
      viewMode: 1,
    });

    // (300*98.50 + 750*100.00 + 200*99.75) = 124,500 / 1,250 = 99.60
    expect(res.vwapNumerator).toBeCloseTo(124500, 6);
    expect(res.vwapDenominator).toBe(1250);
    expect(res.vwap).toBeCloseTo(99.6, 6);
    expect(res.equalWeightedAvgPrice).toBeCloseTo((98.5 + 100.0 + 99.75) / 3, 6);
    expect(res.vwap).toBeGreaterThan(res.equalWeightedAvgPrice);
    expect(res.vwapTrades[2]?.runningVwap).toBeCloseTo(99.6, 6);
  });

  it('matches Eastern States Pension Plan liquidation worked example verbatim (Eq. 5-7)', () => {
    const res = computeOrderBookLiquidity({
      ...DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
      viewMode: 2,
      sharesOutstandingM: 1250,
      freeFloatPct: 0.8,
      advK: 1500,
      positionK: 300,
      maxAdvParticipation: 0.08,
    });

    expect(res.marketFloatM).toBeCloseTo(1000, 6);
    expect(res.restrictedSharesM).toBeCloseTo(250, 6);
    expect(res.advShares).toBe(1_500_000);
    expect(res.positionShares).toBe(300_000);
    expect(res.dailyTurnoverRatio).toBeCloseTo(0.0015, 6); // 0.15%/day
    expect(res.positionPctAdv).toBeCloseTo(0.2, 6); // 20% of ADV
    expect(res.maxSharesPerDay).toBeCloseTo(120_000, 6);
    expect(res.exactLiquidationDays).toBeCloseTo(2.5, 6);
    expect(res.minTradingDays).toBe(3);
  });

  it('computes sell-side bid sweep accurately and caps order size exceeding book depth', () => {
    const sellSweep = computeOrderBookLiquidity({
      ...DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
      orderSide: 1,
      orderSize: 550,
    });
    // 250 @ 99.90 + 300 @ 99.80 = 54,915 / 550 = 99.845454...
    expect(sellSweep.weightedAvgExecPrice).toBeCloseTo((250 * 99.9 + 300 * 99.8) / 550, 6);
    expect(sellSweep.signedPriceImpactVsMid).toBeLessThan(0);
    expect(sellSweep.adverseImpactVsMid).toBeCloseTo(100.0 - sellSweep.weightedAvgExecPrice, 6);

    const overAsk = computeOrderBookLiquidity({
      ...DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
      orderSide: 0,
      orderSize: 2500,
    });
    expect(overAsk.exceedsDepth).toBe(true);
    expect(overAsk.effectiveOrderSize).toBe(TOTAL_ASK_DEPTH);
    expect(overAsk.unfilledShares).toBe(2500 - TOTAL_ASK_DEPTH);

    const overBid = computeOrderBookLiquidity({
      ...DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
      orderSide: 1,
      orderSize: 2000,
    });
    expect(overBid.exceedsDepth).toBe(true);
    expect(overBid.effectiveOrderSize).toBe(TOTAL_BID_DEPTH);
    expect(overBid.unfilledShares).toBe(2000 - TOTAL_BID_DEPTH);
  });

  it('scales spread symmetrically around mid-market price when spreadMultiplier changes', () => {
    const wide = computeOrderBookLiquidity({
      ...DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
      spreadMultiplier: 2.5,
      orderSize: 400,
    });
    expect(wide.midMarketPrice).toBeCloseTo(100.0, 6);
    expect(wide.bestBid).toBeCloseTo(99.75, 6);
    expect(wide.bestAsk).toBeCloseTo(100.25, 6);
    expect(wide.bidAskSpread).toBeCloseTo(0.5, 6);
    expect(wide.adverseImpactVsMid).toBeCloseTo(0.25, 6);
  });

  it('maintains monotonicity for slippage curve and liquidation horizon', () => {
    const res = computeOrderBookLiquidity(DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS);

    for (let i = 1; i < res.slippageCurve.length; i++) {
      const prev = res.slippageCurve[i - 1]!;
      const curr = res.slippageCurve[i]!;
      expect(curr.orderSize).toBeGreaterThan(prev.orderSize);
      expect(curr.adverseImpactVsMid).toBeGreaterThanOrEqual(prev.adverseImpactVsMid - 1e-12);
    }

    for (let i = 1; i < res.liquidationCurve.length; i++) {
      const prev = res.liquidationCurve[i - 1]!;
      const curr = res.liquidationCurve[i]!;
      expect(curr.participationPct).toBeGreaterThan(prev.participationPct);
      expect(curr.exactDays).toBeLessThan(prev.exactDays);
      expect(curr.minDays).toBeLessThanOrEqual(prev.minDays);
    }
  });

  it('sanitizes non-finite, zero, and negative inputs without returning NaN or Infinity', () => {
    const res = computeOrderBookLiquidity({
      viewMode: Number.NaN,
      orderSide: Number.POSITIVE_INFINITY,
      orderSize: -100,
      spreadMultiplier: -5,
      vwapBlockShares: Number.NaN,
      sharesOutstandingM: 0,
      freeFloatPct: -0.5,
      advK: 0,
      positionK: -20,
      maxAdvParticipation: 0,
    });

    expect(Number.isFinite(res.bidAskSpread)).toBe(true);
    expect(Number.isFinite(res.bidAskSpreadPct)).toBe(true);
    expect(Number.isFinite(res.weightedAvgExecPrice)).toBe(true);
    expect(Number.isFinite(res.vwap)).toBe(true);
    expect(Number.isFinite(res.dailyTurnoverRatio)).toBe(true);
    expect(Number.isFinite(res.exactLiquidationDays)).toBe(true);
    expect(Number.isFinite(res.minTradingDays)).toBe(true);
    expect(res.effectiveOrderSize).toBe(0);
    expect(res.minTradingDays).toBeGreaterThanOrEqual(1);
  });

  it('guards exact integer liquidation boundaries from float drift', () => {
    const exact = computeOrderBookLiquidity({
      ...DEFAULT_ORDER_BOOK_LIQUIDITY_PARAMS,
      advK: 1000,
      positionK: 300,
      maxAdvParticipation: 0.1,
    });
    expect(exact.exactLiquidationDays).toBeCloseTo(3.0, 9);
    expect(exact.minTradingDays).toBe(3);
  });
});
