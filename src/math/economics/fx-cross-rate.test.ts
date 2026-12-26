import { describe, expect, it } from 'vitest';
import {
  computeCrossRateExact,
  computeFxCrossRate,
  DEFAULT_FX_CROSS_RATE_PARAMS,
} from './fx-cross-rate';

describe('FX cross-rate & triangular arbitrage math (2027 CFA L1 V2 LM8)', () => {
  describe('Curriculum worked examples', () => {
    it('matches CAD/EUR direct multiplication text example (PDF p. 260)', () => {
      // CAD/USD = 1.3020 (C/B), USD/EUR = 1.1701 (B/A) => CAD/EUR = 1.5234702 ≈ 1.5235
      const exact = computeCrossRateExact(0, 1.302, 1.1701);
      expect(exact).toBeCloseTo(1.5234702, 7);
      expect(exact).toBeCloseTo(1.5235, 4);

      const res = computeFxCrossRate({
        quoteMode: 0,
        leg1Spot: 1.302,
        leg2Spot: 1.1701,
        dealerCross: 1.5235,
        notionalBase: 1_000_000,
      });
      expect(res.impliedCross).toBeCloseTo(1.5234702, 7);
      expect(res.arbDirection).toBe('buy-implied-sell-dealer');
      expect(res.mispricingBps).toBeCloseTo(0.1956, 3);
    });

    it('matches JPY/CAD inversion text example & triangular arbitrage (PDF pp. 260–261)', () => {
      // CAD/USD = 1.3020 (A/B), JPY/USD = 111.94 (C/B) => JPY/CAD = (1/1.3020) * 111.94 = 85.975422...
      const res = computeFxCrossRate(DEFAULT_FX_CROSS_RATE_PARAMS);
      expect(res.impliedCross).toBeCloseTo(85.975422, 6);
      expect(res.impliedCross).toBeCloseTo(85.98, 2);
      expect(res.arbDirection).toBe('buy-implied-sell-dealer');
      expect(res.mispricing).toBeCloseTo(0.224578, 5);
      expect(res.arbProfitPriceCcy).toBeCloseTo(224_577.57, 1);

      // Note: textbook rounds 1/1.3020 to 0.7680 before multiplying:
      const textbookImpliedRounded = 0.768 * 111.94;
      expect(textbookImpliedRounded).toBeCloseTo(85.97, 2);
      expect(86.2 - 85.97).toBeCloseTo(0.23, 4);
    });

    it('matches Example 1 Dealer Research Table (PDF pp. 261–263)', () => {
      const usdEur = 1.1701;
      const chfUsd = 0.99;
      const usdGbp = 1.3118;

      // CHF/EUR = CHF/USD * USD/EUR = 1.158399 -> 1.1584
      expect(computeCrossRateExact(0, chfUsd, usdEur)).toBeCloseTo(1.1584, 4);

      // GBP/EUR = (USD/GBP)^(-1) * USD/EUR = 0.891980... -> 0.8920
      expect(computeCrossRateExact(1, usdGbp, usdEur)).toBeCloseTo(0.892, 4);

      // CHF/GBP = CHF/USD * USD/GBP = 1.298682 -> 1.2987
      expect(computeCrossRateExact(0, chfUsd, usdGbp)).toBeCloseTo(1.2987, 4);
    });

    it('matches Practice Problems 1–2 (PDF pp. 272, 274)', () => {
      const cnyHkd = 0.8422;
      const cnyZar = 0.9149;
      const cnySek = 1.0218;
      const dealerZarSek = 1.121;
      const notionalSek = 1_000_000;

      // ZAR/HKD = CNY/HKD / CNY/ZAR = 0.9205377... -> 0.9205
      const zarHkd = computeCrossRateExact(1, cnyZar, cnyHkd);
      expect(zarHkd).toBeCloseTo(0.9205, 4);

      // Implied ZAR/SEK = CNY/SEK / CNY/ZAR = 1.116843... -> 1.1168
      const arb = computeFxCrossRate({
        quoteMode: 1,
        leg1Spot: cnyZar,
        leg2Spot: cnySek,
        dealerCross: dealerZarSek,
        notionalBase: notionalSek,
      });
      expect(arb.impliedCross).toBeCloseTo(1.116843, 6);
      expect(arb.impliedCross).toBeCloseTo(1.1168, 4);
      expect(arb.arbDirection).toBe('buy-implied-sell-dealer');
      expect(arb.arbProfitPriceCcy).toBeCloseTo(4_156.63, 2);

      // Textbook intermediate 4-dp rounded cross-rate yields ZAR 4,200 on SEK 1,000,000
      const textbookRoundedProfit = notionalSek * (dealerZarSek - 1.1168);
      expect(textbookRoundedProfit).toBeCloseTo(4_200, 4);
    });
  });

  describe('Arbitrage invariants & edge-case guards', () => {
    it('reports no-arbitrage and zero profit when dealer quote matches implied rate', () => {
      const implied = computeCrossRateExact(1, 1.302, 111.94);
      const res = computeFxCrossRate({
        ...DEFAULT_FX_CROSS_RATE_PARAMS,
        dealerCross: implied,
      });
      expect(res.arbDirection).toBe('no-arbitrage');
      expect(res.isNoArbitrage).toBe(true);
      expect(res.arbProfitPriceCcy).toBe(0);
      expect(res.arbProfitPct).toBe(0);
      expect(res.netPriceProfit).toBe(0);
    });

    it('flips arbitrage direction symmetrically above and below implied rate', () => {
      const implied = computeCrossRateExact(1, 1.302, 111.94);
      const spread = 0.25;

      const over = computeFxCrossRate({
        ...DEFAULT_FX_CROSS_RATE_PARAMS,
        dealerCross: implied + spread,
      });
      const under = computeFxCrossRate({
        ...DEFAULT_FX_CROSS_RATE_PARAMS,
        dealerCross: implied - spread,
      });

      expect(over.arbDirection).toBe('buy-implied-sell-dealer');
      expect(under.arbDirection).toBe('buy-dealer-sell-implied');
      expect(over.arbProfitPriceCcy).toBeCloseTo(under.arbProfitPriceCcy, 6);
      expect(over.mispricingBps).toBeCloseTo(-under.mispricingBps, 6);
    });

    it('scales profit linearly with notionalBase and conserves Base A & Pivot B', () => {
      const base = computeFxCrossRate({
        ...DEFAULT_FX_CROSS_RATE_PARAMS,
        notionalBase: 500_000,
      });
      const scaled = computeFxCrossRate({
        ...DEFAULT_FX_CROSS_RATE_PARAMS,
        notionalBase: 2_500_000,
      });

      expect(scaled.arbProfitPriceCcy).toBeCloseTo(base.arbProfitPriceCcy * 5, 6);
      expect(base.netBaseExposure).toBeCloseTo(0, 6);
      expect(base.netPivotExposure).toBeCloseTo(0, 6);
      expect(base.netPriceProfit).toBeCloseTo(base.arbProfitPriceCcy, 4);

      // Reverse direction in direct-multiply mode also conserves A & B
      const reverseMultiply = computeFxCrossRate({
        quoteMode: 0,
        leg1Spot: 1.302,
        leg2Spot: 1.1701,
        dealerCross: 1.5,
        notionalBase: 1_000_000,
      });
      expect(reverseMultiply.arbDirection).toBe('buy-dealer-sell-implied');
      expect(reverseMultiply.netBaseExposure).toBeCloseTo(0, 6);
      expect(reverseMultiply.netPivotExposure).toBeCloseTo(0, 6);
      expect(reverseMultiply.netPriceProfit).toBeCloseTo(
        reverseMultiply.arbProfitPriceCcy,
        4,
      );
    });

    it('sanitizes NaN, zero, and negative inputs safely', () => {
      const sanitized = computeFxCrossRate({
        quoteMode: Number.NaN,
        leg1Spot: 0,
        leg2Spot: -10,
        dealerCross: Number.POSITIVE_INFINITY,
        notionalBase: -5000,
      });

      expect(Number.isFinite(sanitized.impliedCross)).toBe(true);
      expect(Number.isFinite(sanitized.mispricing)).toBe(true);
      expect(Number.isFinite(sanitized.mispricingBps)).toBe(true);
      expect(sanitized.leg1Spot).toBe(1e-6);
      expect(sanitized.leg2Spot).toBe(1e-6);
      expect(sanitized.notionalBase).toBe(0);
      expect(sanitized.arbProfitPriceCcy).toBe(0);
      expect(sanitized.quoteMode).toBe(1);
    });
  });
});
