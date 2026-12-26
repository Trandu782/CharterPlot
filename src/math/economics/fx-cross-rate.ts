export type FxQuoteMode = 0 | 1;

export type FxArbitrageDirection =
  | 'no-arbitrage'
  | 'buy-implied-sell-dealer'
  | 'buy-dealer-sell-implied';

export type FxNodeId = 'A' | 'B' | 'C';

export interface FxArbitrageLeg {
  step: 1 | 2 | 3;
  fromNode: FxNodeId;
  toNode: FxNodeId;
  venue: 'dealer' | 'spot-1' | 'spot-2';
  action: string;
  rateLabel: string;
  rateValue: number;
  amountOut: number;
  outCurrency: FxNodeId;
  amountIn: number;
  inCurrency: FxNodeId;
}

export interface FxCrossRateParams {
  [key: string]: number;
  quoteMode: number;
  leg1Spot: number;
  leg2Spot: number;
  dealerCross: number;
  notionalBase: number;
}

export interface FxCrossRateOutput {
  quoteMode: FxQuoteMode;
  leg1Spot: number;
  leg2Spot: number;
  effectiveLeg1Multiplier: number;
  dealerCross: number;
  notionalBase: number;
  impliedCross: number;
  mispricing: number;
  absMispricing: number;
  mispricingBps: number;
  arbProfitPriceCcy: number;
  arbProfitPct: number;
  arbDirection: FxArbitrageDirection;
  pivotNotional: number;
  impliedPriceNotional: number;
  dealerPriceNotional: number;
  legs: FxArbitrageLeg[];
  netBaseExposure: number;
  netPivotExposure: number;
  netPriceProfit: number;
  leg1Notation: string;
  leg2Notation: string;
  cancellationNote: string;
  isNoArbitrage: boolean;
}

const MIN_RATE = 1e-6;
const NO_ARB_THRESHOLD_BPS = 0.05;

export const DEFAULT_FX_CROSS_RATE_PARAMS: FxCrossRateParams = {
  quoteMode: 1,
  leg1Spot: 1.302,
  leg2Spot: 111.94,
  dealerCross: 86.2,
  notionalBase: 1_000_000,
};

function sanitizePositiveRate(value: number, fallback: number): number {
  const candidate = Number.isFinite(value) ? value : fallback;
  return Math.max(MIN_RATE, candidate);
}

function sanitizeMode(value: number): FxQuoteMode {
  if (!Number.isFinite(value)) return 1;
  return Math.round(value) === 0 ? 0 : 1;
}

function sanitizeNotional(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return Math.max(0, fallback);
  return Math.max(0, value);
}

/**
 * Exact cross-rate calculation using strictly positive rate guards.
 * - mode 0 (Direct multiply): (C/B) * (B/A) = C/A
 * - mode 1 (Invert leg 1):    (A/B)^(-1) * (C/B) = C/A
 */
export function computeCrossRateExact(
  mode: FxQuoteMode,
  leg1: number,
  leg2: number,
): number {
  const safeLeg1 = sanitizePositiveRate(leg1, 1);
  const safeLeg2 = sanitizePositiveRate(leg2, 1);
  return mode === 0 ? safeLeg1 * safeLeg2 : (1 / safeLeg1) * safeLeg2;
}

export function computeFxCrossRate(params: FxCrossRateParams): FxCrossRateOutput {
  const quoteMode = sanitizeMode(params.quoteMode);
  const leg1Spot = sanitizePositiveRate(
    params.leg1Spot,
    DEFAULT_FX_CROSS_RATE_PARAMS.leg1Spot,
  );
  const leg2Spot = sanitizePositiveRate(
    params.leg2Spot,
    DEFAULT_FX_CROSS_RATE_PARAMS.leg2Spot,
  );
  const dealerCross = sanitizePositiveRate(
    params.dealerCross,
    DEFAULT_FX_CROSS_RATE_PARAMS.dealerCross,
  );
  const notionalBase = sanitizeNotional(
    params.notionalBase,
    DEFAULT_FX_CROSS_RATE_PARAMS.notionalBase,
  );

  const effectiveLeg1Multiplier = quoteMode === 0 ? leg1Spot : 1 / leg1Spot;
  const impliedCross = computeCrossRateExact(quoteMode, leg1Spot, leg2Spot);

  const mispricing = dealerCross - impliedCross;
  const absMispricing = Math.abs(mispricing);
  const mispricingBps = (mispricing / impliedCross) * 10_000;
  const isNoArbitrage = Math.abs(mispricingBps) < NO_ARB_THRESHOLD_BPS;

  const arbDirection: FxArbitrageDirection = isNoArbitrage
    ? 'no-arbitrage'
    : dealerCross > impliedCross
      ? 'buy-implied-sell-dealer'
      : 'buy-dealer-sell-implied';

  const arbProfitPriceCcy = isNoArbitrage ? 0 : notionalBase * absMispricing;
  const arbProfitPct = isNoArbitrage ? 0 : absMispricing / impliedCross;

  const impliedPriceNotional = notionalBase * impliedCross;
  const dealerPriceNotional = notionalBase * dealerCross;

  // Pivot currency notional needed to hedge exactly notionalBase units of Base A:
  // mode 0: S1 = C/B, S2 = B/A  =>  B = N * S2, C = B * S1 = N * impliedCross
  // mode 1: S1 = A/B, S2 = C/B  =>  B = N / S1, C = B * S2 = N * impliedCross
  const pivotNotional =
    quoteMode === 0 ? notionalBase * leg2Spot : notionalBase / leg1Spot;

  const leg1Notation = quoteMode === 0 ? 'C/B' : 'A/B';
  const leg2Notation = quoteMode === 0 ? 'B/A' : 'C/B';
  const cancellationNote =
    quoteMode === 0
      ? 'C/B × B/A = C/A (B cancels)'
      : '(A/B)⁻¹ × C/B = C/A (B cancels)';

  let legs: FxArbitrageLeg[];
  if (arbDirection === 'buy-dealer-sell-implied') {
    // Dealer underprices A in terms of C: buy A low from dealer, sell A high synthetically A -> B -> C.
    legs = [
      {
        step: 1,
        fromNode: 'C',
        toNode: 'A',
        venue: 'dealer',
        action: 'Buy A directly from dealer',
        rateLabel: 'Q_dealer (C/A)',
        rateValue: dealerCross,
        amountOut: dealerPriceNotional,
        outCurrency: 'C',
        amountIn: notionalBase,
        inCurrency: 'A',
      },
      {
        step: 2,
        fromNode: 'A',
        toNode: 'B',
        venue: quoteMode === 0 ? 'spot-2' : 'spot-1',
        action: 'Convert A into pivot B',
        rateLabel: quoteMode === 0 ? 'S₂ (B/A)' : 'S₁⁻¹ (B/A)',
        rateValue: quoteMode === 0 ? leg2Spot : 1 / leg1Spot,
        amountOut: notionalBase,
        outCurrency: 'A',
        amountIn: pivotNotional,
        inCurrency: 'B',
      },
      {
        step: 3,
        fromNode: 'B',
        toNode: 'C',
        venue: quoteMode === 0 ? 'spot-1' : 'spot-2',
        action: 'Convert pivot B into C',
        rateLabel: quoteMode === 0 ? 'S₁ (C/B)' : 'S₂ (C/B)',
        rateValue: quoteMode === 0 ? leg1Spot : leg2Spot,
        amountOut: pivotNotional,
        outCurrency: 'B',
        amountIn: impliedPriceNotional,
        inCurrency: 'C',
      },
    ];
  } else {
    // Dealer overprices A (or equilibrium): sell A directly to dealer, buy A synthetically via C -> B -> A.
    legs = [
      {
        step: 1,
        fromNode: 'A',
        toNode: 'C',
        venue: 'dealer',
        action:
          arbDirection === 'no-arbitrage'
            ? 'Sell A at fair dealer quote'
            : 'Sell A directly to dealer',
        rateLabel: 'Q_dealer (C/A)',
        rateValue: dealerCross,
        amountOut: notionalBase,
        outCurrency: 'A',
        amountIn: dealerPriceNotional,
        inCurrency: 'C',
      },
      {
        step: 2,
        fromNode: 'C',
        toNode: 'B',
        venue: quoteMode === 0 ? 'spot-1' : 'spot-2',
        action: 'Convert C into pivot B',
        rateLabel: quoteMode === 0 ? 'S₁ (C/B)' : 'S₂ (C/B)',
        rateValue: quoteMode === 0 ? leg1Spot : leg2Spot,
        amountOut: impliedPriceNotional,
        outCurrency: 'C',
        amountIn: pivotNotional,
        inCurrency: 'B',
      },
      {
        step: 3,
        fromNode: 'B',
        toNode: 'A',
        venue: quoteMode === 0 ? 'spot-2' : 'spot-1',
        action: 'Convert pivot B into A',
        rateLabel: quoteMode === 0 ? 'S₂ (B/A)' : 'S₁⁻¹ (B/A)',
        rateValue: quoteMode === 0 ? leg2Spot : 1 / leg1Spot,
        amountOut: pivotNotional,
        outCurrency: 'B',
        amountIn: notionalBase,
        inCurrency: 'A',
      },
    ];
  }

  // Exact ledger balance check across the 3 legs
  const netByCcy: Record<FxNodeId, number> = { A: 0, B: 0, C: 0 };
  for (const leg of legs) {
    netByCcy[leg.outCurrency] -= leg.amountOut;
    netByCcy[leg.inCurrency] += leg.amountIn;
  }

  return {
    quoteMode,
    leg1Spot,
    leg2Spot,
    effectiveLeg1Multiplier,
    dealerCross,
    notionalBase,
    impliedCross,
    mispricing,
    absMispricing,
    mispricingBps,
    arbProfitPriceCcy,
    arbProfitPct,
    arbDirection,
    pivotNotional,
    impliedPriceNotional,
    dealerPriceNotional,
    legs,
    netBaseExposure: netByCcy.A,
    netPivotExposure: netByCcy.B,
    netPriceProfit: isNoArbitrage ? 0 : netByCcy.C,
    leg1Notation,
    leg2Notation,
    cancellationNote,
    isNoArbitrage,
  };
}
