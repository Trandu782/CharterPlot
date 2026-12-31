export const MODE_CALL = 0;
export const MODE_PUT = 1;
export const MODE_VS_FORWARD = 2;
export const MODE_COVERED_CALL = 3;

export const SIDE_LONG_OR_CALL = 0;
export const SIDE_SHORT_OR_PUT = 1;

export interface OptionForwardPayoffParams {
  [key: string]: number;
  /** 0 = Call, 1 = Put, 2 = Option vs. Forward, 3 = Covered Call. */
  mode: number;
  /** 0 = Long (or Call vs. Forward), 1 = Short (or Put vs. Forward). */
  side: number;
  /** Exercise price X or forward price F_0(T). */
  strikePrice: number;
  /** Option premium c_0 or p_0 per unit. */
  premium: number;
  /** Spot price at expiration S_T. */
  spotAtMaturity: number;
  /** Initial underlying spot price S_0 (used in covered call mode). */
  initialSpot: number;
  /** Positive integer contract multiplier M. */
  multiplier: number;
}

export const DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS: OptionForwardPayoffParams = {
  mode: MODE_VS_FORWARD,
  side: SIDE_LONG_OR_CALL,
  strikePrice: 1240,
  premium: 24.85,
  spotAtMaturity: 1280,
  initialSpot: 1180.95,
  multiplier: 100,
};

export interface OptionForwardCurvePoint {
  spot: number;
  payoff: number;
  profit: number;
  forwardProfit: number;
  stockPnl: number;
  shortCallProfit: number;
}

export interface OptionForwardPayoffResult {
  mode: number;
  side: number;
  modeLabel: string;
  strikePrice: number;
  premium: number;
  spotAtMaturity: number;
  initialSpot: number;
  multiplier: number;
  payoffPerUnit: number;
  profitPerUnit: number;
  totalPayoff: number;
  totalProfit: number;
  forwardPayoffPerUnit: number;
  forwardProfitPerUnit: number;
  totalForwardProfit: number;
  stockPnlPerUnit: number;
  shortCallPayoffPerUnit: number;
  shortCallProfitPerUnit: number;
  breakevenPrice: number;
  crossoverPrice: number | null;
  crossoverProfitPerUnit: number | null;
  maxProfitPerUnit: number | null;
  maxLossPerUnit: number | null;
  isUnlimitedMaxProfit: boolean;
  isUnlimitedMaxLoss: boolean;
  xMin: number;
  xMax: number;
  curvePoints: OptionForwardCurvePoint[];
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function computeLongForward(
  forwardPrice: number,
  spotAtMaturity: number,
  multiplier = 1,
): { payoffPerUnit: number; profitPerUnit: number; totalPayoff: number; totalProfit: number } {
  const f0 = Math.max(0.01, sanitizeFinite(forwardPrice, 1));
  const sT = Math.max(0, sanitizeFinite(spotAtMaturity, 0));
  const m = Math.max(1, Math.round(sanitizeFinite(multiplier, 1)));
  const payoffPerUnit = sT - f0;
  return {
    payoffPerUnit,
    profitPerUnit: payoffPerUnit,
    totalPayoff: payoffPerUnit * m,
    totalProfit: payoffPerUnit * m,
  };
}

export function computeShortForward(
  forwardPrice: number,
  spotAtMaturity: number,
  multiplier = 1,
): { payoffPerUnit: number; profitPerUnit: number; totalPayoff: number; totalProfit: number } {
  const longResult = computeLongForward(forwardPrice, spotAtMaturity, multiplier);
  return {
    payoffPerUnit: -longResult.payoffPerUnit,
    profitPerUnit: -longResult.profitPerUnit,
    totalPayoff: -longResult.totalPayoff,
    totalProfit: -longResult.totalProfit,
  };
}

export function computeLongCall(
  strikePrice: number,
  premium: number,
  spotAtMaturity: number,
  multiplier = 1,
): { payoffPerUnit: number; profitPerUnit: number; totalPayoff: number; totalProfit: number } {
  const x = Math.max(0.01, sanitizeFinite(strikePrice, 1));
  const c0 = Math.max(0, sanitizeFinite(premium, 0));
  const sT = Math.max(0, sanitizeFinite(spotAtMaturity, 0));
  const m = Math.max(1, Math.round(sanitizeFinite(multiplier, 1)));
  const payoffPerUnit = Math.max(0, sT - x);
  const profitPerUnit = payoffPerUnit - c0;
  return {
    payoffPerUnit,
    profitPerUnit,
    totalPayoff: payoffPerUnit * m,
    totalProfit: profitPerUnit * m,
  };
}

export function computeShortCall(
  strikePrice: number,
  premium: number,
  spotAtMaturity: number,
  multiplier = 1,
): { payoffPerUnit: number; profitPerUnit: number; totalPayoff: number; totalProfit: number } {
  const longResult = computeLongCall(strikePrice, premium, spotAtMaturity, multiplier);
  return {
    payoffPerUnit: -longResult.payoffPerUnit,
    profitPerUnit: -longResult.profitPerUnit,
    totalPayoff: -longResult.totalPayoff,
    totalProfit: -longResult.totalProfit,
  };
}

export function computeLongPut(
  strikePrice: number,
  premium: number,
  spotAtMaturity: number,
  multiplier = 1,
): { payoffPerUnit: number; profitPerUnit: number; totalPayoff: number; totalProfit: number } {
  const x = Math.max(0.01, sanitizeFinite(strikePrice, 1));
  const p0 = Math.min(x, Math.max(0, sanitizeFinite(premium, 0)));
  const sT = Math.max(0, sanitizeFinite(spotAtMaturity, 0));
  const m = Math.max(1, Math.round(sanitizeFinite(multiplier, 1)));
  const payoffPerUnit = Math.max(0, x - sT);
  const profitPerUnit = payoffPerUnit - p0;
  return {
    payoffPerUnit,
    profitPerUnit,
    totalPayoff: payoffPerUnit * m,
    totalProfit: profitPerUnit * m,
  };
}

export function computeShortPut(
  strikePrice: number,
  premium: number,
  spotAtMaturity: number,
  multiplier = 1,
): { payoffPerUnit: number; profitPerUnit: number; totalPayoff: number; totalProfit: number } {
  const longResult = computeLongPut(strikePrice, premium, spotAtMaturity, multiplier);
  return {
    payoffPerUnit: -longResult.payoffPerUnit,
    profitPerUnit: -longResult.profitPerUnit,
    totalPayoff: -longResult.totalPayoff,
    totalProfit: -longResult.totalProfit,
  };
}

export function computeCoveredCall(
  initialSpot: number,
  strikePrice: number,
  premium: number,
  spotAtMaturity: number,
  multiplier = 1,
): {
  stockPnlPerUnit: number;
  shortCallPayoffPerUnit: number;
  shortCallProfitPerUnit: number;
  payoffPerUnit: number;
  profitPerUnit: number;
  totalProfit: number;
} {
  const s0 = Math.max(0.01, sanitizeFinite(initialSpot, 1));
  const x = Math.max(0.01, sanitizeFinite(strikePrice, 1));
  const c0 = Math.max(0, sanitizeFinite(premium, 0));
  const sT = Math.max(0, sanitizeFinite(spotAtMaturity, 0));
  const m = Math.max(1, Math.round(sanitizeFinite(multiplier, 1)));

  const stockPnlPerUnit = sT - s0;
  const shortCallPayoffPerUnit = -Math.max(0, sT - x);
  const shortCallProfitPerUnit = shortCallPayoffPerUnit + c0;
  // Terminal value (payoff) of stock + short call
  const payoffPerUnit = sT + shortCallPayoffPerUnit;
  const profitPerUnit = stockPnlPerUnit + shortCallProfitPerUnit;

  return {
    stockPnlPerUnit,
    shortCallPayoffPerUnit,
    shortCallProfitPerUnit,
    payoffPerUnit,
    profitPerUnit,
    totalProfit: profitPerUnit * m,
  };
}

function getModeLabel(mode: number, side: number): string {
  if (mode === MODE_CALL) {
    return side === SIDE_SHORT_OR_PUT ? 'Short call' : 'Long call';
  }
  if (mode === MODE_PUT) {
    return side === SIDE_SHORT_OR_PUT ? 'Short put' : 'Long put';
  }
  if (mode === MODE_VS_FORWARD) {
    return side === SIDE_SHORT_OR_PUT
      ? 'Short put vs. long forward'
      : 'Long call vs. long forward';
  }
  return 'Covered call';
}

export function computeOptionForwardPayoff(
  rawParams: OptionForwardPayoffParams,
): OptionForwardPayoffResult {
  const rawMode = Math.round(
    sanitizeFinite(rawParams.mode, DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.mode),
  );
  const mode = Math.min(MODE_COVERED_CALL, Math.max(MODE_CALL, rawMode));

  const rawSide = Math.round(
    sanitizeFinite(rawParams.side, DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.side),
  );
  const side = Math.min(SIDE_SHORT_OR_PUT, Math.max(SIDE_LONG_OR_CALL, rawSide));

  const strikePrice = Math.max(
    0.01,
    sanitizeFinite(
      rawParams.strikePrice,
      DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.strikePrice,
    ),
  );

  const isPutActive =
    mode === MODE_PUT || (mode === MODE_VS_FORWARD && side === SIDE_SHORT_OR_PUT);

  const rawPremium = Math.max(
    0,
    sanitizeFinite(rawParams.premium, DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.premium),
  );
  const premium = isPutActive ? Math.min(strikePrice, rawPremium) : rawPremium;

  const spotAtMaturity = Math.max(
    0,
    sanitizeFinite(
      rawParams.spotAtMaturity,
      DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.spotAtMaturity,
    ),
  );

  const initialSpot = Math.max(
    0.01,
    sanitizeFinite(
      rawParams.initialSpot,
      DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.initialSpot,
    ),
  );

  const multiplier = Math.max(
    1,
    Math.round(
      sanitizeFinite(
        rawParams.multiplier,
        DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS.multiplier,
      ),
    ),
  );

  const evalPoint = (spot: number) => {
    const fwd = computeLongForward(strikePrice, spot, multiplier);
    const cov = computeCoveredCall(initialSpot, strikePrice, premium, spot, multiplier);

    if (mode === MODE_CALL) {
      const opt =
        side === SIDE_SHORT_OR_PUT
          ? computeShortCall(strikePrice, premium, spot, multiplier)
          : computeLongCall(strikePrice, premium, spot, multiplier);
      return {
        spot,
        payoff: opt.payoffPerUnit,
        profit: opt.profitPerUnit,
        forwardProfit: fwd.profitPerUnit,
        stockPnl: cov.stockPnlPerUnit,
        shortCallProfit: cov.shortCallProfitPerUnit,
      };
    }

    if (mode === MODE_PUT) {
      const opt =
        side === SIDE_SHORT_OR_PUT
          ? computeShortPut(strikePrice, premium, spot, multiplier)
          : computeLongPut(strikePrice, premium, spot, multiplier);
      return {
        spot,
        payoff: opt.payoffPerUnit,
        profit: opt.profitPerUnit,
        forwardProfit: fwd.profitPerUnit,
        stockPnl: cov.stockPnlPerUnit,
        shortCallProfit: cov.shortCallProfitPerUnit,
      };
    }

    if (mode === MODE_VS_FORWARD) {
      const opt =
        side === SIDE_SHORT_OR_PUT
          ? computeShortPut(strikePrice, premium, spot, multiplier)
          : computeLongCall(strikePrice, premium, spot, multiplier);
      return {
        spot,
        payoff: opt.payoffPerUnit,
        profit: opt.profitPerUnit,
        forwardProfit: fwd.profitPerUnit,
        stockPnl: cov.stockPnlPerUnit,
        shortCallProfit: cov.shortCallProfitPerUnit,
      };
    }

    // Covered call mode
    return {
      spot,
      payoff: cov.payoffPerUnit,
      profit: cov.profitPerUnit,
      forwardProfit: fwd.profitPerUnit,
      stockPnl: cov.stockPnlPerUnit,
      shortCallProfit: cov.shortCallProfitPerUnit,
    };
  };

  const active = evalPoint(spotAtMaturity);
  const forwardAtSpot = computeLongForward(strikePrice, spotAtMaturity, multiplier);
  const coveredAtSpot = computeCoveredCall(
    initialSpot,
    strikePrice,
    premium,
    spotAtMaturity,
    multiplier,
  );

  let breakevenPrice = strikePrice;
  let crossoverPrice: number | null = null;
  let crossoverProfitPerUnit: number | null = null;
  let maxProfitPerUnit: number | null = null;
  let maxLossPerUnit: number | null = null;
  let isUnlimitedMaxProfit = false;
  let isUnlimitedMaxLoss = false;

  if (mode === MODE_CALL) {
    breakevenPrice = strikePrice + premium;
    if (side === SIDE_LONG_OR_CALL) {
      maxProfitPerUnit = null;
      maxLossPerUnit = -premium;
      isUnlimitedMaxProfit = true;
    } else {
      maxProfitPerUnit = premium;
      maxLossPerUnit = null;
      isUnlimitedMaxLoss = true;
    }
  } else if (mode === MODE_PUT) {
    breakevenPrice = Math.max(0, strikePrice - premium);
    if (side === SIDE_LONG_OR_CALL) {
      maxProfitPerUnit = strikePrice - premium;
      maxLossPerUnit = -premium;
    } else {
      maxProfitPerUnit = premium;
      maxLossPerUnit = -(strikePrice - premium);
    }
  } else if (mode === MODE_VS_FORWARD) {
    if (side === SIDE_LONG_OR_CALL) {
      breakevenPrice = strikePrice + premium;
      crossoverPrice = Math.max(0, strikePrice - premium);
      crossoverProfitPerUnit = -premium;
      maxProfitPerUnit = null;
      maxLossPerUnit = -premium;
      isUnlimitedMaxProfit = true;
    } else {
      breakevenPrice = Math.max(0, strikePrice - premium);
      crossoverPrice = strikePrice + premium;
      crossoverProfitPerUnit = premium;
      maxProfitPerUnit = premium;
      maxLossPerUnit = -(strikePrice - premium);
    }
  } else {
    breakevenPrice = Math.max(0, initialSpot - premium);
    maxProfitPerUnit = strikePrice - initialSpot + premium;
    maxLossPerUnit = -(initialSpot - premium);
  }

  // Build deterministic x-domain around strike and key anchor prices
  const keyPrices = [strikePrice, spotAtMaturity, breakevenPrice];
  if (crossoverPrice !== null) keyPrices.push(crossoverPrice);
  if (mode === MODE_COVERED_CALL) keyPrices.push(initialSpot);

  const halfSpan = Math.max(
    strikePrice * 0.14,
    premium * 3.5,
    Math.abs(spotAtMaturity - strikePrice) * 1.35,
    mode === MODE_COVERED_CALL ? Math.abs(strikePrice - initialSpot) * 1.5 : 0,
    10,
  );

  const rawMin = Math.min(...keyPrices) - halfSpan * 0.45;
  const rawMax = Math.max(...keyPrices) + halfSpan * 0.45;
  const xMin = Math.max(0, rawMin);
  const xMax = Math.max(xMin + 10, rawMax);

  // Sample evenly plus inject exact critical points for sharp piecewise kinks
  const gridSteps = 80;
  const sampleSet = new Set<number>();
  for (let i = 0; i <= gridSteps; i++) {
    const s = xMin + ((xMax - xMin) * i) / gridSteps;
    sampleSet.add(Number(s.toFixed(6)));
  }

  const criticalPoints = [strikePrice, breakevenPrice, spotAtMaturity];
  if (crossoverPrice !== null) criticalPoints.push(crossoverPrice);
  if (mode === MODE_COVERED_CALL) criticalPoints.push(initialSpot);

  for (const pt of criticalPoints) {
    if (pt >= xMin && pt <= xMax) {
      sampleSet.add(Number(pt.toFixed(6)));
    }
  }

  const sortedSpots = Array.from(sampleSet).sort((a, b) => a - b);
  const curvePoints = sortedSpots.map((spot) => evalPoint(spot));

  return {
    mode,
    side,
    modeLabel: getModeLabel(mode, side),
    strikePrice,
    premium,
    spotAtMaturity,
    initialSpot,
    multiplier,
    payoffPerUnit: active.payoff,
    profitPerUnit: active.profit,
    totalPayoff: active.payoff * multiplier,
    totalProfit: active.profit * multiplier,
    forwardPayoffPerUnit: forwardAtSpot.payoffPerUnit,
    forwardProfitPerUnit: forwardAtSpot.profitPerUnit,
    totalForwardProfit: forwardAtSpot.totalProfit,
    stockPnlPerUnit: coveredAtSpot.stockPnlPerUnit,
    shortCallPayoffPerUnit: coveredAtSpot.shortCallPayoffPerUnit,
    shortCallProfitPerUnit: coveredAtSpot.shortCallProfitPerUnit,
    breakevenPrice,
    crossoverPrice,
    crossoverProfitPerUnit,
    maxProfitPerUnit,
    maxLossPerUnit,
    isUnlimitedMaxProfit,
    isUnlimitedMaxLoss,
    xMin,
    xMax,
    curvePoints,
  };
}
