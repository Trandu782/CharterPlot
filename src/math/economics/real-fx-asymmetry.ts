export interface RealFxAsymmetryParams {
  spotInitial: number;
  nominalChange: number;
  foreignInflation: number;
  domesticInflation: number;
  dealerBid: number;
  bidOfferSpread: number;
  privateBalance: number;
  fiscalBalance: number;
  [key: string]: number;
}

export const DEFAULT_REAL_FX_ASYMMETRY_PARAMS: RealFxAsymmetryParams = {
  spotInitial: 1.15,
  nominalChange: 0.1,
  foreignInflation: 0.05,
  domesticInflation: 0.02,
  dealerBid: 18.858,
  bidOfferSpread: 0.002,
  privateBalance: 2.0,
  fiscalBalance: -5.0,
};

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface InvertedBidOffer {
  bidDf: number;
  offerDf: number;
  spreadDf: number;
  bidFd: number;
  offerFd: number;
  spreadFd: number;
}

export interface AsymmetryCurvePoint {
  nominalChange: number;
  reciprocalChange: number;
  naiveSymmetric: number;
  asymmetryGap: number;
}

export interface RealFxAsymmetryOutput {
  spotInitial: number;
  spotFinal: number;
  nominalChange: number;
  foreignInflation: number;
  domesticInflation: number;
  inflationDifferential: number;
  exactRealChange: number;
  approxRealChange: number;
  approximationError: number;
  purchasingPowerDirection: 'loss' | 'gain' | 'neutral';
  reciprocalChange: number;
  naiveSymmetric: number;
  asymmetryGap: number;
  dealerBid: number;
  bidOfferSpread: number;
  offerDf: number;
  bidFd: number;
  offerFd: number;
  spreadFd: number;
  privateBalance: number;
  fiscalBalance: number;
  tradeBalance: number;
  asymmetryCurve: AsymmetryCurvePoint[];
  realFxHeatmap: SensitivityGrid2D;
}

const MIN_ONE_PLUS = 0.05;
const MIN_POSITIVE_SPOT = 1e-6;
const CURVE_MIN_X = -0.5;
const CURVE_MAX_X = 1.0;
const CURVE_SAMPLES = 61;

const HEATMAP_X_MIN = -0.4;
const HEATMAP_X_MAX = 0.6;
const HEATMAP_Y_MIN = -0.15;
const HEATMAP_Y_MAX = 0.25;
const DEFAULT_HEATMAP_SIZE = 25;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function guardOnePlus(pct: number, fallback: number): number {
  const safePct = finiteOr(pct, fallback);
  return Math.max(MIN_ONE_PLUS - 1, safePct);
}

/**
 * Exact reciprocal currency percentage change:
 * %ΔS_{f/d} = 1 / (1 + %ΔS_{d/f}) - 1
 */
export function computeReciprocalPctChange(pctChange: number): number {
  const safePct = guardOnePlus(pctChange, 0);
  const denom = Math.max(MIN_ONE_PLUS, 1 + safePct);
  return 1 / denom - 1;
}

/**
 * Two-sided bid/offer quote inversion:
 * Bid_{f/d} = 1 / Offer_{d/f}, Offer_{f/d} = 1 / Bid_{d/f}
 */
export function invertBidOffer(bid: number, offer: number): InvertedBidOffer {
  const defaultBid = DEFAULT_REAL_FX_ASYMMETRY_PARAMS.dealerBid;
  const defaultSpread = DEFAULT_REAL_FX_ASYMMETRY_PARAMS.bidOfferSpread;

  const rawBid = Math.max(MIN_POSITIVE_SPOT, finiteOr(bid, defaultBid));
  const rawOffer = Math.max(
    MIN_POSITIVE_SPOT,
    finiteOr(offer, rawBid + defaultSpread),
  );

  const bidDf = Math.min(rawBid, rawOffer);
  const offerDf = Math.max(rawBid, rawOffer);
  const bidFd = 1 / offerDf;
  const offerFd = 1 / bidDf;

  return {
    bidDf,
    offerDf,
    spreadDf: offerDf - bidDf,
    bidFd,
    offerFd,
    spreadFd: offerFd - bidFd,
  };
}

let cachedRealFxGrid: { key: string; grid: SensitivityGrid2D } | null = null;

/**
 * 2D sensitivity grid of exact real exchange rate change %ΔR_{d/f}
 * across nominal spot change (%ΔS_{d/f}, x-axis) and
 * inflation differential (%ΔP_f - %ΔP_d, y-axis) anchored at domesticInflation.
 */
export function computeRealFxHeatmap(
  domesticInflation = DEFAULT_REAL_FX_ASYMMETRY_PARAMS.domesticInflation,
  gridSize = DEFAULT_HEATMAP_SIZE,
): SensitivityGrid2D {
  const safeDomestic = guardOnePlus(
    domesticInflation,
    DEFAULT_REAL_FX_ASYMMETRY_PARAMS.domesticInflation,
  );
  const n = Math.max(
    5,
    Math.min(61, Math.round(finiteOr(gridSize, DEFAULT_HEATMAP_SIZE))),
  );
  const cacheKey = `${safeDomestic}|${n}`;
  if (cachedRealFxGrid && cachedRealFxGrid.key === cacheKey) {
    return cachedRealFxGrid.grid;
  }

  const xValues = Array.from(
    { length: n },
    (_, i) => HEATMAP_X_MIN + ((HEATMAP_X_MAX - HEATMAP_X_MIN) * i) / (n - 1),
  );
  const yValues = Array.from(
    { length: n },
    (_, i) => HEATMAP_Y_MIN + ((HEATMAP_Y_MAX - HEATMAP_Y_MIN) * i) / (n - 1),
  );

  const denomDomestic = Math.max(MIN_ONE_PLUS, 1 + safeDomestic);
  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const infDiff = yValues[yIdx]!;
    const foreignInf = safeDomestic + infDiff;
    const row: Array<number | null> = [];

    for (let xIdx = 0; xIdx < n; xIdx++) {
      const nom = xValues[xIdx]!;
      const onePlusForeign = 1 + foreignInf;
      const onePlusNom = 1 + nom;
      if (onePlusForeign <= MIN_ONE_PLUS || onePlusNom <= MIN_ONE_PLUS) {
        row.push(null);
      } else {
        const exact = onePlusNom * (onePlusForeign / denomDomestic) - 1;
        row.push(exact);
        if (exact < minVal) minVal = exact;
        if (exact > maxVal) maxVal = exact;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = -0.5;
    maxVal = 0.5;
  }

  const grid: SensitivityGrid2D = {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
  cachedRealFxGrid = { key: cacheKey, grid };
  return grid;
}

export function computeRealFxAsymmetry(
  params: RealFxAsymmetryParams,
): RealFxAsymmetryOutput {
  const spotInitial = Math.max(
    MIN_POSITIVE_SPOT,
    finiteOr(params.spotInitial, DEFAULT_REAL_FX_ASYMMETRY_PARAMS.spotInitial),
  );
  const nominalChange = guardOnePlus(
    params.nominalChange,
    DEFAULT_REAL_FX_ASYMMETRY_PARAMS.nominalChange,
  );
  const foreignInflation = guardOnePlus(
    params.foreignInflation,
    DEFAULT_REAL_FX_ASYMMETRY_PARAMS.foreignInflation,
  );
  const domesticInflation = guardOnePlus(
    params.domesticInflation,
    DEFAULT_REAL_FX_ASYMMETRY_PARAMS.domesticInflation,
  );

  const dealerBid = Math.max(
    MIN_POSITIVE_SPOT,
    finiteOr(params.dealerBid, DEFAULT_REAL_FX_ASYMMETRY_PARAMS.dealerBid),
  );
  const bidOfferSpread = Math.max(
    0,
    finiteOr(
      params.bidOfferSpread,
      DEFAULT_REAL_FX_ASYMMETRY_PARAMS.bidOfferSpread,
    ),
  );

  const privateBalance = finiteOr(
    params.privateBalance,
    DEFAULT_REAL_FX_ASYMMETRY_PARAMS.privateBalance,
  );
  const fiscalBalance = finiteOr(
    params.fiscalBalance,
    DEFAULT_REAL_FX_ASYMMETRY_PARAMS.fiscalBalance,
  );

  const spotFinal = spotInitial * (1 + nominalChange);
  const inflationDifferential = foreignInflation - domesticInflation;

  const onePlusNom = Math.max(MIN_ONE_PLUS, 1 + nominalChange);
  const onePlusForeign = Math.max(MIN_ONE_PLUS, 1 + foreignInflation);
  const onePlusDomestic = Math.max(MIN_ONE_PLUS, 1 + domesticInflation);

  const exactRealChange = onePlusNom * (onePlusForeign / onePlusDomestic) - 1;
  const approxRealChange = nominalChange + foreignInflation - domesticInflation;
  const approximationError = exactRealChange - approxRealChange;

  const purchasingPowerDirection: 'loss' | 'gain' | 'neutral' =
    exactRealChange > 1e-6
      ? 'loss'
      : exactRealChange < -1e-6
        ? 'gain'
        : 'neutral';

  const reciprocalChange = computeReciprocalPctChange(nominalChange);
  const naiveSymmetric = -nominalChange;
  const asymmetryGap = reciprocalChange - naiveSymmetric;

  const offerDf = dealerBid + bidOfferSpread;
  const inverted = invertBidOffer(dealerBid, offerDf);

  const tradeBalance = privateBalance + fiscalBalance;

  const asymmetryCurve: AsymmetryCurvePoint[] = Array.from(
    { length: CURVE_SAMPLES },
    (_, i) => {
      const x = CURVE_MIN_X + ((CURVE_MAX_X - CURVE_MIN_X) * i) / (CURVE_SAMPLES - 1);
      const recip = computeReciprocalPctChange(x);
      const naive = -x;
      return {
        nominalChange: x,
        reciprocalChange: recip,
        naiveSymmetric: naive,
        asymmetryGap: recip - naive,
      };
    },
  );

  const realFxHeatmap = computeRealFxHeatmap(domesticInflation, DEFAULT_HEATMAP_SIZE);

  return {
    spotInitial,
    spotFinal,
    nominalChange,
    foreignInflation,
    domesticInflation,
    inflationDifferential,
    exactRealChange,
    approxRealChange,
    approximationError,
    purchasingPowerDirection,
    reciprocalChange,
    naiveSymmetric,
    asymmetryGap,
    dealerBid: inverted.bidDf,
    bidOfferSpread: inverted.spreadDf,
    offerDf: inverted.offerDf,
    bidFd: inverted.bidFd,
    offerFd: inverted.offerFd,
    spreadFd: inverted.spreadFd,
    privateBalance,
    fiscalBalance,
    tradeBalance,
    asymmetryCurve,
    realFxHeatmap,
  };
}
