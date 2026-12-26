import type { SensitivityGrid2D } from '@/components/charts/Heatmap2D';

export interface CashflowAdditivityParams {
  [key: string]: number;
  /** 0 = Binomial Tree, 1 = Forward Rate Bridge, 2 = FX Parity */
  workspaceMode: number;
  /** 0 = Call, 1 = Put */
  optionType: number;
  spotPrice: number;
  upPrice: number;
  downPrice: number;
  strikePrice: number;
  riskFreeRate: number;
  spotRate1Y: number;
  spotRate2Y: number;
  marketF12: number;
  fxSpot: number;
  foreignRate: number;
  domesticRate: number;
  fxHorizon: number;
}

export const DEFAULT_CASHFLOW_ADDITIVITY_PARAMS: CashflowAdditivityParams = {
  workspaceMode: 0,
  optionType: 0,
  spotPrice: 40,
  upPrice: 56,
  downPrice: 32,
  strikePrice: 50,
  riskFreeRate: 0.05,
  spotRate1Y: 0.025,
  spotRate2Y: 0.035,
  marketF12: 0.0451,
  fxSpot: 134.4,
  foreignRate: 0.0005,
  domesticRate: 0.02,
  fxHorizon: 0.5,
};

export interface ForwardRateResult {
  pv0: number;
  r1: number;
  r2: number;
  fv2: number;
  fv1: number;
  impliedF12: number;
  marketF12: number;
  fv2RolloverAtMarket: number;
  /** Per 100 notional: positive when marketF12 > impliedF12 (lend via rollover, borrow 2Y). */
  arbitrageProfitAtT2: number;
  arbitrageProfitPv0: number;
  hasArbitrage: boolean;
  arbitrageDirection: 'none' | 'lend-rollover' | 'lock-2y';
  /** Curve comparing implied forward rate across 2Y spot rate assumptions. */
  curve: Array<{ r2: number; impliedF12: number }>;
}

export interface FxParityPoint {
  rateDiff: number;
  forwardRate: number;
  forwardPointsPct: number;
}

export interface FxParityResult {
  spot: number;
  foreignRate: number;
  domesticRate: number;
  horizon: number;
  rateDiff: number;
  forwardRate: number;
  forwardPoints: number;
  forwardPointsPct: number;
  isPremium: boolean;
  isDiscount: boolean;
  curve: FxParityPoint[];
}

export interface BinomialSideResult {
  payoffUp: number;
  payoffDown: number;
  hedgeRatio: number;
  replicatedValueUp: number;
  replicatedValueDown: number;
  replicatedValue: number;
  replicatedPv: number;
  optionPrice: number;
}

export interface BinomialResult {
  spotPrice: number;
  upPrice: number;
  downPrice: number;
  strikePrice: number;
  riskFreeRate: number;
  growthFactor: number;
  upReturn: number;
  downReturn: number;
  riskNeutralProbUp: number;
  riskNeutralProbDown: number;
  isNoArbitrage: boolean;
  violationReason: string | null;
  call: BinomialSideResult;
  put: BinomialSideResult;
  active: BinomialSideResult;
  /** c0 - p0 */
  parityLhs: number;
  /** S0 - X / (1 + r) */
  parityRhs: number;
  /** |parityLhs - parityRhs| */
  parityResidual: number;
  /** True when parity holds within floating tolerance. */
  parityHolds: boolean;
  /** Exact option price curve vs spot S0 inside no-arbitrage bounds. */
  priceVsSpotCurve: Array<{ spot: number; price: number; intrinsic: number }>;
}

export interface CashflowAdditivityResult {
  workspaceMode: 0 | 1 | 2;
  optionType: 0 | 1;
  forward: ForwardRateResult;
  fx: FxParityResult;
  binomial: BinomialResult;
  heatmapGrid: SensitivityGrid2D;
}

function finiteOr(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function computeForwardRateBridge(
  r1Raw: number,
  r2Raw: number,
  marketF12Raw: number,
  pv0 = 100,
): ForwardRateResult {
  const r1 = Math.max(-0.95, finiteOr(r1Raw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotRate1Y));
  const r2 = Math.max(-0.95, finiteOr(r2Raw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotRate2Y));
  const marketF12 = Math.max(-0.95, finiteOr(marketF12Raw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.marketF12));
  const principal = Math.max(0.01, finiteOr(pv0, 100));

  const fv1 = principal * (1 + r1);
  const fv2 = principal * Math.pow(1 + r2, 2);
  const impliedF12 = Math.pow(1 + r2, 2) / (1 + r1) - 1;
  const fv2RolloverAtMarket = principal * (1 + r1) * (1 + marketF12);
  const diff = fv2RolloverAtMarket - fv2;
  const absDiff = Math.abs(diff);
  const hasArbitrage = absDiff > 0.015;
  const arbitrageProfitAtT2 = absDiff;
  const arbitrageProfitPv0 = absDiff / Math.pow(1 + r2, 2);

  let arbitrageDirection: ForwardRateResult['arbitrageDirection'] = 'none';
  if (hasArbitrage) {
    arbitrageDirection = diff > 0 ? 'lend-rollover' : 'lock-2y';
  }

  const curve: Array<{ r2: number; impliedF12: number }> = [];
  const r2Min = -0.02;
  const r2Max = 0.15;
  const steps = 34;
  for (let i = 0; i <= steps; i++) {
    const sampleR2 = r2Min + ((r2Max - r2Min) * i) / steps;
    curve.push({
      r2: sampleR2,
      impliedF12: Math.pow(1 + sampleR2, 2) / (1 + r1) - 1,
    });
  }

  return {
    pv0: principal,
    r1,
    r2,
    fv2,
    fv1,
    impliedF12,
    marketF12,
    fv2RolloverAtMarket,
    arbitrageProfitAtT2,
    arbitrageProfitPv0,
    hasArbitrage,
    arbitrageDirection,
    curve,
  };
}

export function computeFxForwardParity(
  spotRaw: number,
  foreignRateRaw: number,
  domesticRateRaw: number,
  horizonRaw: number,
): FxParityResult {
  const spot = Math.max(0.01, finiteOr(spotRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.fxSpot));
  const foreignRate = Math.max(
    -0.5,
    finiteOr(foreignRateRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.foreignRate),
  );
  const domesticRate = Math.max(
    -0.5,
    finiteOr(domesticRateRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.domesticRate),
  );
  const horizon = Math.max(0.05, finiteOr(horizonRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.fxHorizon));

  const rateDiff = foreignRate - domesticRate;
  const forwardRate = spot * Math.exp(rateDiff * horizon);
  const forwardPoints = forwardRate - spot;
  const forwardPointsPct = forwardPoints / spot;

  const curve: FxParityPoint[] = [];
  const diffMin = -0.1;
  const diffMax = 0.1;
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const rd = diffMin + ((diffMax - diffMin) * i) / steps;
    const fwd = spot * Math.exp(rd * horizon);
    curve.push({
      rateDiff: rd,
      forwardRate: fwd,
      forwardPointsPct: (fwd - spot) / spot,
    });
  }

  return {
    spot,
    foreignRate,
    domesticRate,
    horizon,
    rateDiff,
    forwardRate,
    forwardPoints,
    forwardPointsPct,
    isPremium: forwardPoints > 1e-9,
    isDiscount: forwardPoints < -1e-9,
    curve,
  };
}

export function computeBinomialOption(
  spotRaw: number,
  upRaw: number,
  downRaw: number,
  strikeRaw: number,
  rateRaw: number,
  optionType: 0 | 1,
): BinomialResult {
  const spotPrice = Math.max(0.01, finiteOr(spotRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotPrice));
  const downPrice = Math.max(0.01, finiteOr(downRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.downPrice));
  const upPrice = Math.max(0.01, finiteOr(upRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.upPrice));
  const strikePrice = Math.max(0.01, finiteOr(strikeRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.strikePrice));
  const riskFreeRate = Math.max(-0.95, finiteOr(rateRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.riskFreeRate));

  const growthFactor = 1 + riskFreeRate;
  const projectedRiskFree = spotPrice * growthFactor;
  const spread = upPrice - downPrice;
  const isNoArbitrage =
    spread > 1e-9 && downPrice < projectedRiskFree && projectedRiskFree < upPrice;

  let violationReason: string | null = null;
  if (spread <= 1e-9) {
    violationReason = 'Require S₁ᵘ > S₁ᵈ to form a non-degenerate tree.';
  } else if (projectedRiskFree <= downPrice) {
    violationReason = `Arbitrage: S₀(1+r) = ${projectedRiskFree.toFixed(2)} ≤ S₁ᵈ (${downPrice.toFixed(2)}). Stock strictly dominates risk-free bond.`;
  } else if (projectedRiskFree >= upPrice) {
    violationReason = `Arbitrage: S₀(1+r) = ${projectedRiskFree.toFixed(2)} ≥ S₁ᵘ (${upPrice.toFixed(2)}). Risk-free bond strictly dominates stock.`;
  }

  const safeSpread = spread > 1e-9 ? spread : 1;
  const riskNeutralProbUp = isNoArbitrage ? (projectedRiskFree - downPrice) / safeSpread : 0;
  const riskNeutralProbDown = isNoArbitrage ? 1 - riskNeutralProbUp : 0;

  // Call replication: Long h shares, short 1 call => V1 = h * S1 - c1
  const c1u = Math.max(0, upPrice - strikePrice);
  const c1d = Math.max(0, downPrice - strikePrice);
  const hCall = spread > 1e-9 ? (c1u - c1d) / safeSpread : 0;
  const v1CallUp = hCall * upPrice - c1u;
  const v1CallDown = hCall * downPrice - c1d;
  const v1CallPv = v1CallUp / growthFactor;
  const c0 = hCall * spotPrice - v1CallPv;

  // Put replication: Long h shares, long 1 put => V1 = h * S1 + p1
  const p1u = Math.max(0, strikePrice - upPrice);
  const p1d = Math.max(0, strikePrice - downPrice);
  const hPut = spread > 1e-9 ? (p1d - p1u) / safeSpread : 0;
  const v1PutUp = hPut * upPrice + p1u;
  const v1PutDown = hPut * downPrice + p1d;
  const v1PutPv = v1PutUp / growthFactor;
  const p0 = v1PutPv - hPut * spotPrice;

  const call: BinomialSideResult = {
    payoffUp: c1u,
    payoffDown: c1d,
    hedgeRatio: hCall,
    replicatedValueUp: v1CallUp,
    replicatedValueDown: v1CallDown,
    replicatedValue: v1CallUp,
    replicatedPv: v1CallPv,
    optionPrice: c0,
  };

  const put: BinomialSideResult = {
    payoffUp: p1u,
    payoffDown: p1d,
    hedgeRatio: hPut,
    replicatedValueUp: v1PutUp,
    replicatedValueDown: v1PutDown,
    replicatedValue: v1PutUp,
    replicatedPv: v1PutPv,
    optionPrice: p0,
  };

  const parityLhs = c0 - p0;
  const parityRhs = spotPrice - strikePrice / growthFactor;
  const parityResidual = Math.abs(parityLhs - parityRhs);
  const parityHolds = spread > 1e-9 && parityResidual < 1e-8;

  // Price vs Spot curve across the feasible no-arbitrage range
  const priceVsSpotCurve: Array<{ spot: number; price: number; intrinsic: number }> = [];
  if (spread > 1e-9) {
    const sMin = downPrice / growthFactor;
    const sMax = upPrice / growthFactor;
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const s = sMin + ((sMax - sMin) * i) / steps;
      const price =
        optionType === 0 ? hCall * s - v1CallPv : v1PutPv - hPut * s;
      const intrinsic =
        optionType === 0 ? Math.max(0, s - strikePrice) : Math.max(0, strikePrice - s);
      priceVsSpotCurve.push({ spot: s, price, intrinsic });
    }
  }

  return {
    spotPrice,
    upPrice,
    downPrice,
    strikePrice,
    riskFreeRate,
    growthFactor,
    upReturn: upPrice / spotPrice - 1,
    downReturn: downPrice / spotPrice - 1,
    riskNeutralProbUp,
    riskNeutralProbDown,
    isNoArbitrage,
    violationReason,
    call,
    put,
    active: optionType === 0 ? call : put,
    parityLhs,
    parityRhs,
    parityResidual,
    parityHolds,
    priceVsSpotCurve,
  };
}

export function buildBinomialHeatmapGrid(
  upRaw: number,
  downRaw: number,
  rateRaw: number,
  optionType: 0 | 1,
  cols = 28,
  rows = 24,
): SensitivityGrid2D {
  const downPrice = Math.max(0.01, finiteOr(downRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.downPrice));
  const upPrice = Math.max(downPrice + 1, finiteOr(upRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.upPrice));
  const riskFreeRate = Math.max(-0.95, finiteOr(rateRaw, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.riskFreeRate));
  const growthFactor = 1 + riskFreeRate;

  const sMin = Math.max(1, Math.floor((downPrice / growthFactor) * 0.78));
  const sMax = Math.ceil((upPrice / growthFactor) * 1.15);
  const kMin = Math.max(1, Math.floor(downPrice * 0.85));
  const kMax = Math.ceil(upPrice * 1.05);

  const xValues: number[] = Array.from(
    { length: cols },
    (_, i) => sMin + ((sMax - sMin) * i) / Math.max(1, cols - 1),
  );
  const yValues: number[] = Array.from(
    { length: rows },
    (_, i) => kMin + ((kMax - kMin) * i) / Math.max(1, rows - 1),
  );

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const spread = upPrice - downPrice;

  const values: Array<Array<number | null>> = yValues.map((strike) => {
    const c1u = Math.max(0, upPrice - strike);
    const c1d = Math.max(0, downPrice - strike);
    const hCall = (c1u - c1d) / spread;
    const v1CallPv = (hCall * upPrice - c1u) / growthFactor;

    const p1u = Math.max(0, strike - upPrice);
    const p1d = Math.max(0, strike - downPrice);
    const hPut = (p1d - p1u) / spread;
    const v1PutPv = (hPut * upPrice + p1u) / growthFactor;

    return xValues.map((spot) => {
      const projected = spot * growthFactor;
      if (!(downPrice < projected && projected < upPrice)) {
        return null;
      }
      const price = optionType === 0 ? hCall * spot - v1CallPv : v1PutPv - hPut * spot;
      if (!Number.isFinite(price)) return null;
      const clean = Math.max(0, price);
      if (clean < minVal) minVal = clean;
      if (clean > maxVal) maxVal = clean;
      return clean;
    });
  });

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  } else if (Math.abs(maxVal - minVal) < 1e-6) {
    maxVal = minVal + 1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}

export function computeCashflowAdditivity(
  rawParams: Partial<CashflowAdditivityParams>,
): CashflowAdditivityResult {
  const modeRaw = Math.round(
    finiteOr(rawParams.workspaceMode, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.workspaceMode),
  );
  const workspaceMode: 0 | 1 | 2 = modeRaw === 1 ? 1 : modeRaw === 2 ? 2 : 0;
  const optRaw = Math.round(
    finiteOr(rawParams.optionType, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.optionType),
  );
  const optionType: 0 | 1 = optRaw === 1 ? 1 : 0;

  const spotPrice = finiteOr(rawParams.spotPrice, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotPrice);
  const upPrice = finiteOr(rawParams.upPrice, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.upPrice);
  const downPrice = finiteOr(rawParams.downPrice, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.downPrice);
  const strikePrice = finiteOr(rawParams.strikePrice, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.strikePrice);
  const riskFreeRate = finiteOr(
    rawParams.riskFreeRate,
    DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.riskFreeRate,
  );
  const spotRate1Y = finiteOr(rawParams.spotRate1Y, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotRate1Y);
  const spotRate2Y = finiteOr(rawParams.spotRate2Y, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.spotRate2Y);
  const marketF12 = finiteOr(rawParams.marketF12, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.marketF12);
  const fxSpot = finiteOr(rawParams.fxSpot, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.fxSpot);
  const foreignRate = finiteOr(
    rawParams.foreignRate,
    DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.foreignRate,
  );
  const domesticRate = finiteOr(
    rawParams.domesticRate,
    DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.domesticRate,
  );
  const fxHorizon = finiteOr(rawParams.fxHorizon, DEFAULT_CASHFLOW_ADDITIVITY_PARAMS.fxHorizon);

  const forward = computeForwardRateBridge(spotRate1Y, spotRate2Y, marketF12, 100);
  const fx = computeFxForwardParity(fxSpot, foreignRate, domesticRate, fxHorizon);
  const binomial = computeBinomialOption(
    spotPrice,
    upPrice,
    downPrice,
    strikePrice,
    riskFreeRate,
    optionType,
  );
  const heatmapGrid = buildBinomialHeatmapGrid(upPrice, downPrice, riskFreeRate, optionType);

  return {
    workspaceMode,
    optionType,
    forward,
    fx,
    binomial,
    heatmapGrid,
  };
}
