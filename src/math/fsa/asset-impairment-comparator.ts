/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis
 * Learning Modules 3 (Analyzing Balance Sheets), 7 (Analysis of Long-Term Assets),
 * and 10 (Financial Reporting Quality).
 *
 * Pure TypeScript math engine (zero React/DOM imports) computing:
 * - IFRS single-step impairment test (IAS 36) vs. US GAAP two-step recoverability test
 * - Held-for-sale impairment convergence (both standards use FV - Costs to Sell)
 * - Post-impairment reversal ceiling (IFRS capped at pre-impairment depreciated cost;
 *   US GAAP prohibits held-for-use reversals and permits held-for-sale reversals)
 * - Acquisition-method goodwill allocation (full goodwill)
 * - Perpetuity CGU Value-in-Use sensitivity and (r, g) headroom heatmap grid
 */

export interface AssetImpairmentParams {
  [key: string]: number;
  /** 0 = Held-for-Use, 1 = Held-for-Sale, 2 = Reversal Test, 3 = Goodwill & CGU Sensitivity */
  mode: number;
  /** Asset or CGU carrying amount before the current test */
  carryingAmount: number;
  /** Sum of undiscounted expected future cash flows (US GAAP Step-1 trigger) */
  undiscountedCf: number;
  /** Present value of expected future cash flows (IFRS Value in Use) */
  valueInUse: number;
  /** Fair value of the asset */
  fairValue: number;
  /** Incremental costs required to sell the asset */
  costsToSell: number;
  /** Subsequent recoverable amount / fair value less costs to sell in reversal test */
  reversalRecoverable: number;
  /** Year-1 CGU cash flow for perpetuity goodwill VIU model */
  cguCashFlow: number;
  /** CGU pre-tax discount rate (decimal, e.g. 0.08 = 8%) */
  cguDiscountRate: number;
  /** CGU perpetuity terminal growth rate (decimal, e.g. 0.02 = 2%) */
  cguGrowth: number;
}

export const MIN_RG_SPREAD = 0.01;

export const DEFAULT_ASSET_IMPAIRMENT_PARAMS: AssetImpairmentParams = {
  mode: 0, // Held-for-use cliff comparison (LM 7 Ex. 2 Sussex baseline)
  carryingAmount: 18000,
  undiscountedCf: 19000,
  valueInUse: 16000,
  fairValue: 17000,
  costsToSell: 2000,
  reversalRecoverable: 20000,
  cguCashFlow: 1200,
  cguDiscountRate: 0.08,
  cguGrowth: 0.02,
};

export type ImpairmentRegime = 'neither' | 'ifrs-only' | 'gaap-only' | 'both';

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface GoodwillAllocationInput {
  purchaseConsideration: number;
  fvIdentifiableAssets: number;
  fvLiabilities: number;
  nci: number;
}

export interface GoodwillAllocationResult {
  netIdentifiableAssets: number;
  totalAcquisitionPrice: number;
  goodwill: number;
  bargainPurchaseGain: number;
  isBargainPurchase: boolean;
}

export interface ImpairmentReversalInput {
  preImpairmentDepreciatedCost: number;
  impairedCarryingAmount: number;
  subsequentRecoverable: number;
  reversalsPermitted: boolean;
}

export interface ImpairmentReversalResult {
  maxAllowedReversal: number;
  rawRecovery: number;
  recognizedReversal: number;
  unrecognizedExcess: number;
  newCarryingAmount: number;
}

export interface ImpairmentCurvePoint {
  carryingAmount: number;
  ifrsLoss: number;
  usGaapLoss: number;
  ifrsNewCa: number;
  usGaapNewCa: number;
}

export interface CguSensitivityPoint {
  discountRate: number;
  viu: number;
  headroom: number;
  impliedLoss: number;
}

export interface AssetImpairmentOutput {
  mode: number;
  modeLabel:
    | 'Held-for-Use (Cliff)'
    | 'Held-for-Sale'
    | 'Reversal Test'
    | 'Goodwill & CGU Sensitivity';
  carryingAmount: number;
  undiscountedCf: number;
  valueInUse: number;
  fairValue: number;
  costsToSell: number;
  fairValueLessCosts: number;
  ifrsRecoverableAmount: number;
  ifrsLoss: number;
  ifrsNewCarryingAmount: number;
  usGaapTriggered: boolean;
  usGaapLoss: number;
  usGaapNewCarryingAmount: number;
  /** US GAAP loss minus IFRS loss (positive when US GAAP recognizes a larger write-down) */
  lossGapGaapMinusIfrs: number;
  /** Vertical jump in US GAAP loss the instant CA crosses undiscounted future CFs */
  cliffJumpSize: number;
  /** Threshold where IFRS loss first becomes positive */
  ifrsThreshold: number;
  /** Threshold where US GAAP Step 1 triggers */
  usGaapThreshold: number;
  regime: ImpairmentRegime;
  regimeLabel: string;
  /** Reversal test results (post-impairment recovery to reversalRecoverable) */
  reversalRecoverable: number;
  ifrsReversal: ImpairmentReversalResult;
  usGaapReversal: ImpairmentReversalResult;
  /** Perpetuity CGU Goodwill sensitivity */
  cguCashFlow: number;
  cguDiscountRate: number;
  cguGrowth: number;
  cguSpread: number;
  cguViu: number;
  cguHeadroom: number;
  cguImpliedLoss: number;
  cguBreakevenRate: number | null;
  /** Reference AB InBev / SABMiller Exhibit 1 allocation (USD millions) */
  referenceGoodwill: GoodwillAllocationResult;
  /** Loss vs Carrying Amount curve domain and sampled points */
  curveDomainMin: number;
  curveDomainMax: number;
  lossCurve: ImpairmentCurvePoint[];
  /** US GAAP curve split cleanly at the vertical cliff (no slanted connector) */
  usGaapPreCliff: Array<{ x: number; y: number }>;
  usGaapPostCliff: Array<{ x: number; y: number }>;
  /** CGU VIU curve over discount rate r holding growth g fixed */
  cguCurve: CguSensitivityPoint[];
}

function sanitize(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeMode(raw: number): number {
  const clean = Math.round(sanitize(raw, DEFAULT_ASSET_IMPAIRMENT_PARAMS.mode));
  return clamp(clean, 0, 3);
}

/**
 * Full-goodwill acquisition-method allocation (CFA L1 V4 LM 3 & LM 7 Exhibit 1):
 * Goodwill = (Purchase Consideration + Fair Value of NCI) - (FV Assets - FV Liabilities).
 * If negative, goodwill is floored at 0 and the excess is recorded as a bargain purchase gain.
 */
export function computeGoodwillAllocation(
  input: GoodwillAllocationInput,
): GoodwillAllocationResult {
  const purchaseConsideration = Math.max(0, sanitize(input.purchaseConsideration, 0));
  const fvIdentifiableAssets = Math.max(0, sanitize(input.fvIdentifiableAssets, 0));
  const fvLiabilities = Math.max(0, sanitize(input.fvLiabilities, 0));
  const nci = Math.max(0, sanitize(input.nci, 0));

  const netIdentifiableAssets = fvIdentifiableAssets - fvLiabilities;
  const totalAcquisitionPrice = purchaseConsideration + nci;
  const rawGoodwill = totalAcquisitionPrice - netIdentifiableAssets;

  if (rawGoodwill >= 0) {
    return {
      netIdentifiableAssets,
      totalAcquisitionPrice,
      goodwill: rawGoodwill,
      bargainPurchaseGain: 0,
      isBargainPurchase: false,
    };
  }

  return {
    netIdentifiableAssets,
    totalAcquisitionPrice,
    goodwill: 0,
    bargainPurchaseGain: Math.abs(rawGoodwill),
    isBargainPurchase: true,
  };
}

/**
 * Evaluates post-impairment reversal recognition under IFRS vs. US GAAP.
 * IFRS caps reversals at pre-impairment depreciated cost (for non-goodwill assets).
 * US GAAP prohibits reversals for held-for-use assets and allows them for held-for-sale.
 */
export function computeImpairmentReversal(
  input: ImpairmentReversalInput,
): ImpairmentReversalResult {
  const preImpairmentDepreciatedCost = Math.max(
    0,
    sanitize(input.preImpairmentDepreciatedCost, 0),
  );
  const impairedCarryingAmount = clamp(
    sanitize(input.impairedCarryingAmount, 0),
    0,
    preImpairmentDepreciatedCost,
  );
  const subsequentRecoverable = Math.max(0, sanitize(input.subsequentRecoverable, 0));

  const maxAllowedReversal = Math.max(
    0,
    preImpairmentDepreciatedCost - impairedCarryingAmount,
  );
  const rawRecovery = Math.max(0, subsequentRecoverable - impairedCarryingAmount);

  if (!input.reversalsPermitted) {
    return {
      maxAllowedReversal,
      rawRecovery,
      recognizedReversal: 0,
      unrecognizedExcess: rawRecovery,
      newCarryingAmount: impairedCarryingAmount,
    };
  }

  const recognizedReversal = Math.min(rawRecovery, maxAllowedReversal);
  const unrecognizedExcess = Math.max(0, rawRecovery - recognizedReversal);

  return {
    maxAllowedReversal,
    rawRecovery,
    recognizedReversal,
    unrecognizedExcess,
    newCarryingAmount: impairedCarryingAmount + recognizedReversal,
  };
}

const REFERENCE_AB_INBEV_SABMILLER: GoodwillAllocationInput = {
  purchaseConsideration: 103136,
  fvIdentifiableAssets: 63022,
  fvLiabilities: 27769,
  nci: 6200,
};

function computePointLosses(
  ca: number,
  isHeldForSale: boolean,
  ifrsRecoverable: number,
  fairValueLessCosts: number,
  undiscountedCf: number,
  fairValue: number,
): { ifrsLoss: number; usGaapLoss: number; usGaapTriggered: boolean } {
  if (isHeldForSale) {
    const loss = Math.max(0, ca - fairValueLessCosts);
    return {
      ifrsLoss: loss,
      usGaapLoss: loss,
      usGaapTriggered: loss > 1e-9,
    };
  }

  const ifrsLoss = Math.max(0, ca - ifrsRecoverable);
  const usGaapTriggered = ca > undiscountedCf + 1e-9;
  const usGaapLoss = usGaapTriggered ? Math.max(0, ca - fairValue) : 0;

  return { ifrsLoss, usGaapLoss, usGaapTriggered };
}

export function computeAssetImpairment(
  params: AssetImpairmentParams,
): AssetImpairmentOutput {
  const mode = normalizeMode(params.mode);
  const isHeldForSale = mode === 1;

  const carryingAmount = Math.max(
    0,
    sanitize(params.carryingAmount, DEFAULT_ASSET_IMPAIRMENT_PARAMS.carryingAmount),
  );
  const undiscountedCf = Math.max(
    0,
    sanitize(params.undiscountedCf, DEFAULT_ASSET_IMPAIRMENT_PARAMS.undiscountedCf),
  );
  // Economic invariant: PV of cash flows cannot exceed undiscounted cash flows under positive rates.
  const rawViu = Math.max(
    0,
    sanitize(params.valueInUse, DEFAULT_ASSET_IMPAIRMENT_PARAMS.valueInUse),
  );
  const valueInUse = Math.min(rawViu, undiscountedCf);

  const fairValue = Math.max(
    0,
    sanitize(params.fairValue, DEFAULT_ASSET_IMPAIRMENT_PARAMS.fairValue),
  );
  const rawCostsToSell = Math.max(
    0,
    sanitize(params.costsToSell, DEFAULT_ASSET_IMPAIRMENT_PARAMS.costsToSell),
  );
  const costsToSell = Math.min(rawCostsToSell, fairValue);
  const fairValueLessCosts = Math.max(0, fairValue - costsToSell);

  const reversalRecoverable = Math.max(
    0,
    sanitize(
      params.reversalRecoverable,
      DEFAULT_ASSET_IMPAIRMENT_PARAMS.reversalRecoverable,
    ),
  );

  const cguCashFlow = Math.max(
    0,
    sanitize(params.cguCashFlow, DEFAULT_ASSET_IMPAIRMENT_PARAMS.cguCashFlow),
  );
  const cguDiscountRate = clamp(
    sanitize(params.cguDiscountRate, DEFAULT_ASSET_IMPAIRMENT_PARAMS.cguDiscountRate),
    0.015,
    0.3,
  );
  const rawGrowth = clamp(
    sanitize(params.cguGrowth, DEFAULT_ASSET_IMPAIRMENT_PARAMS.cguGrowth),
    -0.1,
    0.2,
  );
  // Asymptote guard: perpetuity denominator r - g >= 0.01.
  const cguGrowth = Math.min(rawGrowth, cguDiscountRate - MIN_RG_SPREAD);
  const cguSpread = Math.max(MIN_RG_SPREAD, cguDiscountRate - cguGrowth);

  const ifrsRecoverableAmount = isHeldForSale
    ? fairValueLessCosts
    : Math.max(fairValueLessCosts, valueInUse);

  const active = computePointLosses(
    carryingAmount,
    isHeldForSale,
    ifrsRecoverableAmount,
    fairValueLessCosts,
    undiscountedCf,
    fairValue,
  );

  const ifrsLoss = active.ifrsLoss;
  const usGaapLoss = active.usGaapLoss;
  const usGaapTriggered = active.usGaapTriggered;
  const ifrsNewCarryingAmount = carryingAmount - ifrsLoss;
  const usGaapNewCarryingAmount = carryingAmount - usGaapLoss;
  const lossGapGaapMinusIfrs = usGaapLoss - ifrsLoss;

  const ifrsThreshold = isHeldForSale ? fairValueLessCosts : ifrsRecoverableAmount;
  const usGaapThreshold = isHeldForSale ? fairValueLessCosts : undiscountedCf;
  const cliffJumpSize = isHeldForSale ? 0 : Math.max(0, undiscountedCf - fairValue);

  let regime: ImpairmentRegime = 'neither';
  let regimeLabel = 'Neither standard impairs';
  if (ifrsLoss > 1e-6 && usGaapLoss > 1e-6) {
    regime = 'both';
    regimeLabel = isHeldForSale
      ? 'Both impair identically (HFS)'
      : 'Both impair — US GAAP cliff active';
  } else if (ifrsLoss > 1e-6 && usGaapLoss <= 1e-6) {
    regime = 'ifrs-only';
    regimeLabel = 'IFRS only impairs (below GAAP trigger)';
  } else if (ifrsLoss <= 1e-6 && usGaapLoss > 1e-6) {
    regime = 'gaap-only';
    regimeLabel = 'US GAAP only impairs';
  }

  // Reversal test compares recovery against pre-impairment depreciated cost (carryingAmount).
  // In Mode 2, use the held-for-use impaired bases so the reversal prohibition is clear.
  const hfuIfrsRecoverable = Math.max(fairValueLessCosts, valueInUse);
  const hfuIfrsLoss = Math.max(0, carryingAmount - hfuIfrsRecoverable);
  const hfuUsGaapLoss =
    carryingAmount > undiscountedCf + 1e-9
      ? Math.max(0, carryingAmount - fairValue)
      : 0;

  const ifrsReversal = computeImpairmentReversal({
    preImpairmentDepreciatedCost: carryingAmount,
    impairedCarryingAmount: carryingAmount - hfuIfrsLoss,
    subsequentRecoverable: reversalRecoverable,
    reversalsPermitted: true,
  });
  const usGaapReversal = computeImpairmentReversal({
    preImpairmentDepreciatedCost: carryingAmount,
    impairedCarryingAmount: carryingAmount - hfuUsGaapLoss,
    subsequentRecoverable: reversalRecoverable,
    reversalsPermitted: false,
  });

  // CGU Goodwill perpetuity metrics
  const cguViu = cguCashFlow / cguSpread;
  const cguHeadroom = cguViu - carryingAmount;
  const cguImpliedLoss = Math.max(0, carryingAmount - cguViu);
  const cguBreakevenRate =
    carryingAmount > 1e-6 ? cguGrowth + cguCashFlow / carryingAmount : null;

  // Build Carrying Amount loss curve with explicit cliff anchor points
  const minKey = Math.min(ifrsThreshold, usGaapThreshold, carryingAmount);
  const maxKey = Math.max(ifrsThreshold, usGaapThreshold, carryingAmount);
  const span = Math.max(6000, maxKey - minKey);
  const curveDomainMin = Math.max(0, Math.floor((minKey - span * 0.45) / 1000) * 1000);
  const curveDomainMax = Math.ceil((maxKey + span * 0.65) / 1000) * 1000;

  const caSet = new Set<number>();
  const sampleCount = 60;
  for (let i = 0; i <= sampleCount; i++) {
    const ca = curveDomainMin + ((curveDomainMax - curveDomainMin) * i) / sampleCount;
    caSet.add(ca);
  }
  caSet.add(ifrsThreshold);
  caSet.add(usGaapThreshold);
  caSet.add(carryingAmount);

  const sortedCas = Array.from(caSet)
    .filter((v) => v >= curveDomainMin - 1e-6 && v <= curveDomainMax + 1e-6)
    .sort((a, b) => a - b);

  const lossCurve: ImpairmentCurvePoint[] = sortedCas.map((ca) => {
    const pt = computePointLosses(
      ca,
      isHeldForSale,
      ifrsRecoverableAmount,
      fairValueLessCosts,
      undiscountedCf,
      fairValue,
    );
    return {
      carryingAmount: ca,
      ifrsLoss: pt.ifrsLoss,
      usGaapLoss: pt.usGaapLoss,
      ifrsNewCa: ca - pt.ifrsLoss,
      usGaapNewCa: ca - pt.usGaapLoss,
    };
  });

  // Split US GAAP into clean pre-cliff and post-cliff segments for exact vertical jump
  const usGaapPreCliff: Array<{ x: number; y: number }> = [];
  const usGaapPostCliff: Array<{ x: number; y: number }> = [];

  if (isHeldForSale) {
    for (const pt of lossCurve) {
      usGaapPreCliff.push({ x: pt.carryingAmount, y: pt.usGaapLoss });
    }
  } else {
    const clampedTrigger = clamp(undiscountedCf, curveDomainMin, curveDomainMax);
    usGaapPreCliff.push({ x: curveDomainMin, y: 0 });
    usGaapPreCliff.push({ x: clampedTrigger, y: 0 });

    if (undiscountedCf <= curveDomainMax) {
      const startX = Math.max(curveDomainMin, undiscountedCf);
      usGaapPostCliff.push({ x: startX, y: Math.max(0, startX - fairValue) });
      // Add kink if fairValue sits above undiscountedCf
      if (fairValue > startX && fairValue < curveDomainMax) {
        usGaapPostCliff.push({ x: fairValue, y: 0 });
      }
      usGaapPostCliff.push({
        x: curveDomainMax,
        y: Math.max(0, curveDomainMax - fairValue),
      });
    }
  }

  // CGU VIU curve across discount rate r in [max(0.04, g + 0.01), 0.15]
  const cguMinR = Math.max(0.04, cguGrowth + MIN_RG_SPREAD);
  const cguMaxR = 0.15;
  const cguCurve: CguSensitivityPoint[] = [];
  const cguSteps = 44;
  for (let i = 0; i <= cguSteps; i++) {
    const r = cguMinR + ((Math.max(cguMinR + 0.005, cguMaxR) - cguMinR) * i) / cguSteps;
    const spread = Math.max(MIN_RG_SPREAD, r - cguGrowth);
    const viu = cguCashFlow / spread;
    const headroom = viu - carryingAmount;
    cguCurve.push({
      discountRate: r,
      viu,
      headroom,
      impliedLoss: Math.max(0, carryingAmount - viu),
    });
  }

  const modeLabels: Record<number, AssetImpairmentOutput['modeLabel']> = {
    0: 'Held-for-Use (Cliff)',
    1: 'Held-for-Sale',
    2: 'Reversal Test',
    3: 'Goodwill & CGU Sensitivity',
  };

  return {
    mode,
    modeLabel: modeLabels[mode] ?? 'Held-for-Use (Cliff)',
    carryingAmount,
    undiscountedCf,
    valueInUse,
    fairValue,
    costsToSell,
    fairValueLessCosts,
    ifrsRecoverableAmount,
    ifrsLoss,
    ifrsNewCarryingAmount,
    usGaapTriggered,
    usGaapLoss,
    usGaapNewCarryingAmount,
    lossGapGaapMinusIfrs,
    cliffJumpSize,
    ifrsThreshold,
    usGaapThreshold,
    regime,
    regimeLabel,
    reversalRecoverable,
    ifrsReversal,
    usGaapReversal,
    cguCashFlow,
    cguDiscountRate,
    cguGrowth,
    cguSpread,
    cguViu,
    cguHeadroom,
    cguImpliedLoss,
    cguBreakevenRate,
    referenceGoodwill: computeGoodwillAllocation(REFERENCE_AB_INBEV_SABMILLER),
    curveDomainMin,
    curveDomainMax,
    lossCurve,
    usGaapPreCliff,
    usGaapPostCliff,
    cguCurve,
  };
}

/**
 * Generates a 2D sensitivity grid over (discountRate r, perpetuityGrowth g)
 * computing CGU Goodwill VIU headroom = CF_1 / (r - g) - carryingAmount.
 * Cells where r - g < 0.01 are explicitly returned as null (undefined asymptote zone).
 */
export function computeAssetImpairmentGrid(
  params: AssetImpairmentParams,
  steps = 23,
): SensitivityGrid2D {
  const safeSteps = clamp(Math.round(sanitize(steps, 23)), 5, 60);
  const carryingAmount = Math.max(
    0,
    sanitize(params.carryingAmount, DEFAULT_ASSET_IMPAIRMENT_PARAMS.carryingAmount),
  );
  const cguCashFlow = Math.max(
    0,
    sanitize(params.cguCashFlow, DEFAULT_ASSET_IMPAIRMENT_PARAMS.cguCashFlow),
  );

  const rMin = 0.04;
  const rMax = 0.15;
  const gMin = -0.02;
  const gMax = 0.05;

  const xValues: number[] = Array.from(
    { length: safeSteps },
    (_, i) => rMin + ((rMax - rMin) * i) / (safeSteps - 1),
  );
  const yValues: number[] = Array.from(
    { length: safeSteps },
    (_, i) => gMin + ((gMax - gMin) * i) / (safeSteps - 1),
  );

  const values: Array<Array<number | null>> = [];
  const validValues: number[] = [];

  for (let yIdx = 0; yIdx < yValues.length; yIdx++) {
    const g = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < xValues.length; xIdx++) {
      const r = xValues[xIdx]!;
      const spread = r - g;
      if (spread < MIN_RG_SPREAD - 1e-9) {
        row.push(null);
      } else {
        const viu = cguCashFlow / spread;
        const headroom = viu - carryingAmount;
        row.push(headroom);
        validValues.push(headroom);
      }
    }
    values.push(row);
  }

  if (validValues.length === 0) {
    return { xValues, yValues, values, minVal: 0, clampedMaxVal: 1 };
  }

  const sorted = [...validValues].sort((a, b) => a - b);
  const minVal = sorted[0]!;
  // Clamp extreme upper asymptote tail at the 92nd percentile so near-zero headroom stays legible
  const p92Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.92));
  const clampedMaxVal = Math.max(minVal + 1, sorted[p92Idx]!);

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
