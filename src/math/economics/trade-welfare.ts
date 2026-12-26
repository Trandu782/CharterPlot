import type { SensitivityGrid2D } from '@/components/charts/Heatmap2D';

export const TRADE_AUTARKY_QUANTITY_K = 146;
export const TRADE_AUTARKY_PRICE = 6.8;

export const POLICY_INSTRUMENT_LABELS: Record<number, string> = {
  0: 'Import tariff',
  1: 'Auctioned quota',
  2: 'Foreign-held quota',
  3: 'VER',
};

export interface TradeWelfareParams {
  /** Free-trade world price P* (USD per ton), strictly below autarky $6.80. */
  worldPrice: number;
  /** Ad-valorem tariff rate τ as a decimal (e.g. 0.20 = 20%). */
  tariffRate: number;
  /** Domestic supply responsiveness 1/b_S in thousand tons per $1 price change. */
  supplyResponsiveness: number;
  /** Domestic demand responsiveness 1/b_D in thousand tons per $1 price change. */
  demandResponsiveness: number;
  /** 0 = Tariff, 1 = Auctioned quota, 2 = Foreign quota, 3 = VER. */
  policyInstrument: number;
  [key: string]: number;
}

export const DEFAULT_TRADE_WELFARE_PARAMS: TradeWelfareParams = {
  worldPrice: 5.0,
  tariffRate: 0.2,
  supplyResponsiveness: 20,
  demandResponsiveness: 30,
  policyInstrument: 0,
};

export interface TradeWelfareOutput {
  worldPrice: number;
  tariffRate: number;
  supplyResponsiveness: number;
  demandResponsiveness: number;
  policyInstrument: number;
  policyLabel: string;
  isRentLeaked: boolean;
  autarkyPrice: number;
  autarkyQuantity: number;
  /** Unclamped P* * (1 + τ). */
  pRaw: number;
  /** Effective domestic price min(pRaw, P_autarky). */
  pEff: number;
  /** Effective specific tariff equivalent t = max(0, pEff - P*). */
  effectiveTax: number;
  /** Effective ad-valorem tariff rate t / P*. */
  effectiveTariffRate: number;
  /** Specific tax that pushes domestic price to autarky. */
  prohibitiveTax: number;
  /** Ad-valorem tariff rate that eliminates imports. */
  prohibitiveTariffRate: number;
  /** Specific tax maximizing Area C revenue (half of prohibitive tax). */
  revenueMaxTax: number;
  /** Ad-valorem tariff rate maximizing Area C revenue. */
  revenueMaxTariffRate: number;
  isProhibitive: boolean;
  /** Quantities in thousands of tons. */
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  importsFree: number;
  importsRestricted: number;
  /** Welfare areas in USD. */
  areaA: number;
  areaB: number;
  areaC: number;
  areaD: number;
  deltaCS: number;
  deltaPS: number;
  domesticRevenue: number;
  foreignRent: number;
  totalDwl: number;
  netWelfare: number;
  /** Implied linear curve slopes b_S and b_D ($ per thousand tons). */
  supplySlope: number;
  demandSlope: number;
  /** Quantity-axis intercepts (USD/ton) for clean curve rendering. */
  supplyInterceptPrice: number;
  demandInterceptPrice: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeParams(raw: TradeWelfareParams): TradeWelfareParams {
  const worldPrice = Number.isFinite(raw.worldPrice)
    ? clamp(raw.worldPrice, 1.0, 6.5)
    : DEFAULT_TRADE_WELFARE_PARAMS.worldPrice;
  const tariffRate = Number.isFinite(raw.tariffRate)
    ? clamp(raw.tariffRate, 0.0, 0.8)
    : DEFAULT_TRADE_WELFARE_PARAMS.tariffRate;
  const supplyResponsiveness = Number.isFinite(raw.supplyResponsiveness)
    ? clamp(raw.supplyResponsiveness, 5, 50)
    : DEFAULT_TRADE_WELFARE_PARAMS.supplyResponsiveness;
  const demandResponsiveness = Number.isFinite(raw.demandResponsiveness)
    ? clamp(raw.demandResponsiveness, 5, 60)
    : DEFAULT_TRADE_WELFARE_PARAMS.demandResponsiveness;
  const policyInstrument = Number.isFinite(raw.policyInstrument)
    ? Math.round(clamp(raw.policyInstrument, 0, 3))
    : DEFAULT_TRADE_WELFARE_PARAMS.policyInstrument;

  return {
    worldPrice,
    tariffRate,
    supplyResponsiveness,
    demandResponsiveness,
    policyInstrument,
  };
}

export function computeDomesticSupply(price: number, supplyResponsiveness: number): number {
  return Math.max(0, TRADE_AUTARKY_QUANTITY_K + supplyResponsiveness * (price - TRADE_AUTARKY_PRICE));
}

export function computeDomesticDemand(price: number, demandResponsiveness: number): number {
  return Math.max(0, TRADE_AUTARKY_QUANTITY_K - demandResponsiveness * (price - TRADE_AUTARKY_PRICE));
}

export function computeTradeWelfare(rawParams: TradeWelfareParams): TradeWelfareOutput {
  const p = sanitizeParams(rawParams);
  const {
    worldPrice,
    tariffRate,
    supplyResponsiveness,
    demandResponsiveness,
    policyInstrument,
  } = p;

  const pRaw = worldPrice * (1 + tariffRate);
  const pEff = Math.min(pRaw, TRADE_AUTARKY_PRICE);
  const effectiveTax = Math.max(0, pEff - worldPrice);
  const effectiveTariffRate = worldPrice > 0 ? effectiveTax / worldPrice : 0;

  const prohibitiveTax = Math.max(0, TRADE_AUTARKY_PRICE - worldPrice);
  const prohibitiveTariffRate = worldPrice > 0 ? prohibitiveTax / worldPrice : 0;
  const revenueMaxTax = prohibitiveTax / 2;
  const revenueMaxTariffRate = prohibitiveTariffRate / 2;
  const isProhibitive = pRaw >= TRADE_AUTARKY_PRICE - 1e-9;

  const q1 = computeDomesticSupply(worldPrice, supplyResponsiveness);
  const q2 = computeDomesticSupply(pEff, supplyResponsiveness);
  const q3 = computeDomesticDemand(pEff, demandResponsiveness);
  const q4 = computeDomesticDemand(worldPrice, demandResponsiveness);

  const importsFree = Math.max(0, q4 - q1);
  const importsRestricted = Math.max(0, q3 - q2);

  // Small-country welfare areas in USD (thousand-ton quantities scaled by 1,000)
  const areaA = effectiveTax * q1 * 1000 + 0.5 * effectiveTax * (q2 - q1) * 1000;
  const areaB = 0.5 * effectiveTax * (q2 - q1) * 1000;
  const areaC = effectiveTax * (q3 - q2) * 1000;
  const areaD = 0.5 * effectiveTax * (q4 - q3) * 1000;
  const deltaCS = -(areaA + areaB + areaC + areaD);
  const totalDwl = areaB + areaD;

  const isRentLeaked = policyInstrument === 2 || policyInstrument === 3;
  const domesticRevenue = isRentLeaked ? 0 : areaC;
  const foreignRent = isRentLeaked ? areaC : 0;
  const netWelfare = isRentLeaked ? -(areaB + areaC + areaD) : -(areaB + areaD);

  return {
    worldPrice,
    tariffRate,
    supplyResponsiveness,
    demandResponsiveness,
    policyInstrument,
    policyLabel: POLICY_INSTRUMENT_LABELS[policyInstrument] ?? 'Import tariff',
    isRentLeaked,
    autarkyPrice: TRADE_AUTARKY_PRICE,
    autarkyQuantity: TRADE_AUTARKY_QUANTITY_K,
    pRaw,
    pEff,
    effectiveTax,
    effectiveTariffRate,
    prohibitiveTax,
    prohibitiveTariffRate,
    revenueMaxTax,
    revenueMaxTariffRate,
    isProhibitive,
    q1,
    q2,
    q3,
    q4,
    importsFree,
    importsRestricted,
    areaA,
    areaB,
    areaC,
    areaD,
    deltaCS,
    deltaPS: areaA,
    domesticRevenue,
    foreignRent,
    totalDwl,
    netWelfare,
    supplySlope: 1 / supplyResponsiveness,
    demandSlope: 1 / demandResponsiveness,
    supplyInterceptPrice: TRADE_AUTARKY_PRICE - TRADE_AUTARKY_QUANTITY_K / supplyResponsiveness,
    demandInterceptPrice: TRADE_AUTARKY_PRICE + TRADE_AUTARKY_QUANTITY_K / demandResponsiveness,
  };
}

/**
 * Computes a grid of total national welfare loss (|netWelfare| in $k) across
 * tariffRate (0..0.60, x-axis) and demandResponsiveness (10..60, y-axis).
 */
export function computeTradeDwlHeatmap(
  params: TradeWelfareParams,
  gridSize = 25,
): SensitivityGrid2D {
  const n = Math.max(5, Math.min(60, Math.round(Number.isFinite(gridSize) ? gridSize : 25)));
  const xMin = 0;
  const xMax = 0.6;
  const yMin = 10;
  const yMax = 60;

  const xValues = Array.from({ length: n }, (_, i) => xMin + ((xMax - xMin) * i) / (n - 1));
  const yValues = Array.from({ length: n }, (_, i) => yMin + ((yMax - yMin) * i) / (n - 1));

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const row: Array<number | null> = [];
    const demandResponsiveness = yValues[yIdx] ?? DEFAULT_TRADE_WELFARE_PARAMS.demandResponsiveness;
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const tariffRate = xValues[xIdx] ?? 0;
      const out = computeTradeWelfare({
        ...params,
        tariffRate,
        demandResponsiveness,
      });
      const lossK = Math.abs(out.netWelfare) / 1000;
      row.push(lossK);
      if (lossK < minVal) minVal = lossK;
      if (lossK > maxVal) maxVal = lossK;
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal)) minVal = 0;
  if (!Number.isFinite(maxVal) || maxVal <= minVal) maxVal = minVal + 1;

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
