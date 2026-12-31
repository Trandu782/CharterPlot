export type EquityReturnsViewMode = 0 | 1 | 2 | 3;

export interface EquityReturnsParams {
  [key: string]: number;
  /** 0 = HPR & Reinvest, 1 = Ex-Div Bridge, 2 = PV Horizon, 3 = ADR Parity */
  viewMode: number;
  /** P_t (also prior ex-div close in mode 1, domestic share price in mode 3) */
  purchasePrice: number;
  /** P_{t+1} (also ex-date close in mode 1, E(P_{t+n}) in mode 2) */
  endingPrice: number;
  /** D per share (also ex-dividend amount in mode 1, annual E(D) in mode 2) */
  dividend: number;
  /** P_{PD} prevailing price on dividend payment date (Eq. 4) */
  paymentDatePrice: number;
  /** Annual risk-free rate r_f for mid-period cash reinvestment (tau = 0.5) */
  riskFreeRate: number;
  /** Split ratio k (e.g. 2 = 2-for-1 split, 0.2 = 1-for-5 reverse split) */
  splitRatio: number;
  /** Daily broad market index return for ex-dividend attribution (decimal) */
  marketMovePct: number;
  /** Annual required return on equity r_e for PV decomposition (Eq. 5-7) */
  requiredReturn: number;
  /** Holding horizon n in integer years (1..20) for Eq. 7 */
  horizonYears: number;
  /** ADR closing price in USD (LM 2 Exhibit 2) */
  adrPriceUsd: number;
  /** Number of ADRs representing one domestic share (k_ADR) */
  adrPerShare: number;
  /** Spot exchange rate quoted as USD per 1 unit of domestic currency */
  spotFxUsdPerDom: number;
}

export interface HprBreakdownResult {
  priceOnlyHpr: number;
  cashDivHpr: number;
  rfReinvestedDivFv: number;
  rfReinvestedHpr: number;
  rfReinvestedSimpleDivFv: number;
  rfReinvestedSimpleHpr: number;
  fractionalSharesAdded: number;
  endingShares: number;
  shareReinvestedEndingValue: number;
  shareReinvestedHpr: number;
  reinvestmentAdvantageBps: number;
  reinvestmentHelps: boolean;
  /** Split-adjusted per-share values demonstrating HPR invariance */
  splitRatio: number;
  splitAdjustedPurchasePrice: number;
  splitAdjustedEndingPrice: number;
  splitAdjustedDividend: number;
  splitAdjustedCashDivHpr: number;
  splitInvarianceError: number;
  /** Nominal dollar / unit gains for chart readability */
  priceGain: number;
  dividendContribution: number;
  rfLiftContribution: number;
  shareReinvestLiftContribution: number;
}

export interface ExDividendAttributionResult {
  priorClose: number;
  exClose: number;
  dividend: number;
  observedChange: number;
  observedPct: number;
  dividendDrop: number;
  dividendDropPct: number;
  marketMove: number;
  marketMovePct: number;
  expectedExMarketPct: number;
  companySpecificChange: number;
  companySpecificPct: number;
}

export interface PvHorizonPoint {
  horizon: number;
  pvDividends: number;
  pvTerminalPrice: number;
  totalPrice: number;
  dividendShare: number;
  terminalShare: number;
}

export interface PvHorizonResult {
  dividend: number;
  expectedTerminalPrice: number;
  requiredReturn: number;
  horizonYears: number;
  oneYearNoDivPrice: number;
  oneYearWithDivPrice: number;
  oneYearDivPv: number;
  pvDividends: number;
  pvTerminalPrice: number;
  totalPrice: number;
  dividendShare: number;
  terminalShare: number;
  series: PvHorizonPoint[];
}

export interface AdrParityResult {
  domesticPrice: number;
  adrPriceUsd: number;
  adrPerShare: number;
  spotFxUsdPerDom: number;
  spotFxDomPerUsd: number;
  impliedFxUsdPerDom: number;
  impliedFxDomPerUsd: number;
  equivalentAdrBasketUsd: number;
  translatedDomPriceUsd: number;
  mispricingUsd: number;
  mispricingPct: number;
  mispricingBps: number;
  parityStatus: 'parity' | 'adr-rich' | 'adr-cheap';
}

export interface EquityReturnsResult {
  viewMode: EquityReturnsViewMode;
  hpr: HprBreakdownResult;
  exDiv: ExDividendAttributionResult;
  pvHorizon: PvHorizonResult;
  adr: AdrParityResult;
}

export const DEFAULT_EQUITY_RETURNS_PARAMS: EquityReturnsParams = {
  viewMode: 0,
  purchasePrice: 20.0,
  endingPrice: 22.5,
  dividend: 1.0,
  paymentDatePrice: 21.0,
  riskFreeRate: 0.01,
  splitRatio: 1.0,
  marketMovePct: -0.01172,
  requiredReturn: 0.12,
  horizonYears: 3,
  adrPriceUsd: 69.21,
  adrPerShare: 2.0,
  spotFxUsdPerDom: 1.285,
};

export const REINVESTMENT_TAU = 0.5;
export const MAX_PV_HORIZON = 20;
const EPS = 1e-6;

function safeFinite(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function safePositive(value: number | undefined, fallback: number, floor = EPS): number {
  const num = safeFinite(value, fallback);
  return Math.max(floor, num);
}

function safeNonNegative(value: number | undefined, fallback: number): number {
  const num = safeFinite(value, fallback);
  return Math.max(0, num);
}

function normalizeViewMode(raw: number | undefined): EquityReturnsViewMode {
  const rounded = Math.round(safeFinite(raw, 0));
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

export interface HprInput {
  purchasePrice: number;
  endingPrice: number;
  dividend: number;
  paymentDatePrice: number;
  riskFreeRate: number;
  splitRatio?: number;
  tau?: number;
}

/**
 * LM 4 Equations 2-4: Holding period return across no-dividend, cash-dividend,
 * risk-free mid-period reinvested dividend, and fractional-share DRIP reinvestment,
 * plus split/reverse-split invariance verification.
 */
export function computeHprBreakdown(input: HprInput): HprBreakdownResult {
  const pt = safePositive(input.purchasePrice, DEFAULT_EQUITY_RETURNS_PARAMS.purchasePrice, 0.01);
  const pt1 = safePositive(input.endingPrice, DEFAULT_EQUITY_RETURNS_PARAMS.endingPrice, 0.01);
  const div = safeNonNegative(input.dividend, DEFAULT_EQUITY_RETURNS_PARAMS.dividend);
  const ppd = safePositive(input.paymentDatePrice, pt1, 0.01);
  const rf = Math.max(-0.05, Math.min(0.5, safeFinite(input.riskFreeRate, 0.01)));
  const k = safePositive(input.splitRatio, 1.0, 0.05);
  const tau = Math.max(0, Math.min(1, safeFinite(input.tau, REINVESTMENT_TAU)));

  const priceGain = pt1 - pt;
  const priceOnlyHpr = priceGain / pt;
  const cashDivHpr = (priceGain + div) / pt;

  // CFA L1V5 LM 4 (p. 92 / PDF p. 102): D * (1 + r_f)^tau
  const rfReinvestedDivFv = div * Math.pow(1 + rf, tau);
  const rfReinvestedHpr = (priceGain + rfReinvestedDivFv) / pt;

  // Simple-interest comparison for reference (matches 1.005 exact at 1%, tau=0.5)
  const rfReinvestedSimpleDivFv = div * (1 + rf * tau);
  const rfReinvestedSimpleHpr = (priceGain + rfReinvestedSimpleDivFv) / pt;

  // Eq. 4: Fractional-share dividend reinvestment
  const fractionalSharesAdded = div / ppd;
  const endingShares = 1 + fractionalSharesAdded;
  const shareReinvestedEndingValue = pt1 * endingShares;
  const shareReinvestedHpr = (shareReinvestedEndingValue - pt) / pt;

  const reinvestmentAdvantageBps = (shareReinvestedHpr - cashDivHpr) * 10000;
  const reinvestmentHelps = pt1 >= ppd - 1e-12;

  // Split invariance: k-for-1 split scales per-share prices and dividends by 1/k
  const splitAdjustedPurchasePrice = pt / k;
  const splitAdjustedEndingPrice = pt1 / k;
  const splitAdjustedDividend = div / k;
  const splitAdjustedCashDivHpr =
    (splitAdjustedEndingPrice - splitAdjustedPurchasePrice + splitAdjustedDividend) /
    Math.max(EPS, splitAdjustedPurchasePrice);
  const splitInvarianceError = Math.abs(splitAdjustedCashDivHpr - cashDivHpr);

  return {
    priceOnlyHpr,
    cashDivHpr,
    rfReinvestedDivFv,
    rfReinvestedHpr,
    rfReinvestedSimpleDivFv,
    rfReinvestedSimpleHpr,
    fractionalSharesAdded,
    endingShares,
    shareReinvestedEndingValue,
    shareReinvestedHpr,
    reinvestmentAdvantageBps,
    reinvestmentHelps,
    splitRatio: k,
    splitAdjustedPurchasePrice,
    splitAdjustedEndingPrice,
    splitAdjustedDividend,
    splitAdjustedCashDivHpr,
    splitInvarianceError,
    priceGain,
    dividendContribution: div,
    rfLiftContribution: rfReinvestedDivFv - div,
    shareReinvestLiftContribution: (pt1 - ppd) * fractionalSharesAdded,
  };
}

export interface ExDividendInput {
  priorClose: number;
  exClose: number;
  dividend: number;
  /** Optional raw market index levels; overrides marketMovePct when both are provided */
  indexPrior?: number;
  indexEx?: number;
  marketMovePct?: number;
}

/**
 * LM 4 Equation 1: Ex-dividend closing price attribution waterfall.
 * observedPct = dividendDropPct + marketMovePct + companySpecificPct
 * (dividendDropPct is negative for a positive cash dividend).
 */
export function computeExDividendAttribution(input: ExDividendInput): ExDividendAttributionResult {
  const priorClose = safePositive(input.priorClose, 1252.95, 0.01);
  const exClose = safePositive(input.exClose, 1195.1, 0.01);
  const dividend = safeNonNegative(input.dividend, 32.0);

  let marketMovePct = safeFinite(input.marketMovePct, -0.01172);
  if (
    typeof input.indexPrior === 'number' &&
    Number.isFinite(input.indexPrior) &&
    input.indexPrior > EPS &&
    typeof input.indexEx === 'number' &&
    Number.isFinite(input.indexEx)
  ) {
    marketMovePct = (input.indexEx - input.indexPrior) / input.indexPrior;
  }

  const observedChange = exClose - priorClose;
  const observedPct = observedChange / priorClose;

  const dividendDrop = -dividend;
  const dividendDropPct = dividendDrop / priorClose;

  const marketMove = marketMovePct * priorClose;
  const expectedExMarketPct = dividendDropPct + marketMovePct;

  const companySpecificPct = observedPct - expectedExMarketPct;
  const companySpecificChange = companySpecificPct * priorClose;

  return {
    priorClose,
    exClose,
    dividend,
    observedChange,
    observedPct,
    dividendDrop,
    dividendDropPct,
    marketMove,
    marketMovePct,
    expectedExMarketPct,
    companySpecificChange,
    companySpecificPct,
  };
}

export interface PvHorizonInput {
  dividend: number;
  expectedTerminalPrice: number;
  requiredReturn: number;
  horizonYears: number;
  /** Optional 1-year target price for Eq. 5 & Eq. 6 (defaults to expectedTerminalPrice) */
  oneYearTargetPrice?: number;
  maxHorizon?: number;
}

/**
 * LM 4 Equations 5-7: Expected share price decomposition into PV(dividends)
 * and PV(terminal price) over 1 period and multi-period horizon n = 1..maxHorizon.
 */
export function computePvHorizonDecomposition(input: PvHorizonInput): PvHorizonResult {
  const dividend = safeNonNegative(input.dividend, 2.5);
  const expectedTerminalPrice = safePositive(input.expectedTerminalPrice, 65.0, 0.01);
  const requiredReturn = Math.max(0.0025, Math.min(0.6, safeFinite(input.requiredReturn, 0.12)));
  const maxHorizon = Math.max(1, Math.min(40, Math.round(safeFinite(input.maxHorizon, MAX_PV_HORIZON))));
  const horizonYears = Math.max(1, Math.min(maxHorizon, Math.round(safeFinite(input.horizonYears, 3))));
  const oneYearTarget = safePositive(input.oneYearTargetPrice, expectedTerminalPrice, 0.01);

  const oneYearNoDivPrice = oneYearTarget / (1 + requiredReturn);
  const oneYearDivPv = dividend / (1 + requiredReturn);
  const oneYearWithDivPrice = oneYearNoDivPrice + oneYearDivPv;

  const series: PvHorizonPoint[] = [];
  let runningPvDivs = 0;

  for (let i = 1; i <= maxHorizon; i++) {
    const discountFactor = Math.pow(1 + requiredReturn, i);
    runningPvDivs += dividend / discountFactor;
    const pvTerminal = expectedTerminalPrice / discountFactor;
    const total = runningPvDivs + pvTerminal;
    const safeTotal = total > EPS ? total : EPS;
    series.push({
      horizon: i,
      pvDividends: runningPvDivs,
      pvTerminalPrice: pvTerminal,
      totalPrice: total,
      dividendShare: runningPvDivs / safeTotal,
      terminalShare: pvTerminal / safeTotal,
    });
  }

  const activePoint = series[horizonYears - 1] ?? series[0]!;

  return {
    dividend,
    expectedTerminalPrice,
    requiredReturn,
    horizonYears,
    oneYearNoDivPrice,
    oneYearWithDivPrice,
    oneYearDivPv,
    pvDividends: activePoint.pvDividends,
    pvTerminalPrice: activePoint.pvTerminalPrice,
    totalPrice: activePoint.totalPrice,
    dividendShare: activePoint.dividendShare,
    terminalShare: activePoint.terminalShare,
    series,
  };
}

export interface AdrParityInput {
  domesticPrice: number;
  adrPriceUsd: number;
  adrPerShare: number;
  spotFxUsdPerDom: number;
}

/**
 * LM 2 Exhibit 2: ADR / domestic share implied FX parity check.
 * Implied FX (USD/dom) = (P_ADR * k_ADR_per_share) / P_dom
 */
export function computeAdrParity(input: AdrParityInput): AdrParityResult {
  const domesticPrice = safePositive(input.domesticPrice, 107.72, 0.01);
  const adrPriceUsd = safePositive(input.adrPriceUsd, 69.21, 0.01);
  const adrPerShare = safePositive(input.adrPerShare, 2.0, 0.05);
  const spotFxUsdPerDom = safePositive(input.spotFxUsdPerDom, 1.285, 0.0001);

  const equivalentAdrBasketUsd = adrPriceUsd * adrPerShare;
  const impliedFxUsdPerDom = equivalentAdrBasketUsd / domesticPrice;
  const impliedFxDomPerUsd =
    impliedFxUsdPerDom > EPS ? 1 / impliedFxUsdPerDom : 0;
  const spotFxDomPerUsd = 1 / spotFxUsdPerDom;

  const translatedDomPriceUsd = domesticPrice * spotFxUsdPerDom;
  const mispricingUsd = equivalentAdrBasketUsd - translatedDomPriceUsd;
  const mispricingPct =
    translatedDomPriceUsd > EPS ? mispricingUsd / translatedDomPriceUsd : 0;
  const mispricingBps = mispricingPct * 10000;

  let parityStatus: AdrParityResult['parityStatus'] = 'parity';
  if (mispricingBps > 15) parityStatus = 'adr-rich';
  else if (mispricingBps < -15) parityStatus = 'adr-cheap';

  return {
    domesticPrice,
    adrPriceUsd,
    adrPerShare,
    spotFxUsdPerDom,
    spotFxDomPerUsd,
    impliedFxUsdPerDom,
    impliedFxDomPerUsd,
    equivalentAdrBasketUsd,
    translatedDomPriceUsd,
    mispricingUsd,
    mispricingPct,
    mispricingBps,
    parityStatus,
  };
}

export function computeEquityReturnsExdiv(
  params: EquityReturnsParams,
): EquityReturnsResult {
  const viewMode = normalizeViewMode(params.viewMode);

  const hpr = computeHprBreakdown({
    purchasePrice: params.purchasePrice,
    endingPrice: params.endingPrice,
    dividend: params.dividend,
    paymentDatePrice: params.paymentDatePrice,
    riskFreeRate: params.riskFreeRate,
    splitRatio: params.splitRatio,
  });

  const exDiv = computeExDividendAttribution({
    priorClose: params.purchasePrice,
    exClose: params.endingPrice,
    dividend: params.dividend,
    marketMovePct: params.marketMovePct,
  });

  const pvHorizon = computePvHorizonDecomposition({
    dividend: params.dividend,
    expectedTerminalPrice: params.endingPrice,
    requiredReturn: params.requiredReturn,
    horizonYears: params.horizonYears,
  });

  const adr = computeAdrParity({
    domesticPrice: params.purchasePrice,
    adrPriceUsd: params.adrPriceUsd,
    adrPerShare: params.adrPerShare,
    spotFxUsdPerDom: params.spotFxUsdPerDom,
  });

  return {
    viewMode,
    hpr,
    exDiv,
    pvHorizon,
    adr,
  };
}
