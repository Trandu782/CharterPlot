export type MergerMode = 0 | 1 | 2 | 3;
export type MeasureMode = 0 | 1;

export interface MarketConcentrationParams {
  [key: string]: number;
  share1: number;
  share2: number;
  share3: number;
  share4: number;
  fringeTotal: number;
  fringeCount: number;
  topN: number;
  mergerMode: number;
  measureMode: number;
}

export const DEFAULT_MARKET_CONCENTRATION_PARAMS: MarketConcentrationParams = {
  share1: 35,
  share2: 25,
  share3: 20,
  share4: 10,
  fringeTotal: 10,
  fringeCount: 4,
  topN: 3,
  mergerMode: 0,
  measureMode: 0,
};

export interface FirmShareRow {
  id: string;
  label: string;
  shortLabel: string;
  rank: number;
  rawValue: number;
  share: number;
  shareSq: number;
  inTopN: boolean;
  isMerged: boolean;
  /** When isMerged is true, decomposes (s_i + s_j)^2 into s_i^2 + s_j^2 + 2*s_i*s_j. */
  baseShareSq: number;
  crossTermSq: number;
  mergedParts?: [number, number];
}

export interface ConcentrationSnapshot {
  firms: FirmShareRow[];
  firmCount: number;
  totalRaw: number;
  effectiveTopN: number;
  crN: number;
  hhiTopN: number;
  hhiFull: number;
  effectiveFirmsTopN: number;
  effectiveFirmsFull: number;
}

export interface MergerImpact {
  applied: boolean;
  pair: [number, number] | null;
  mergedLabels: [string, string] | null;
  shareA: number;
  shareB: number;
  combinedShare: number;
  exactDeltaHhiFull: number;
  deltaHhiFull: number;
  deltaHhiTopN: number;
  deltaCrN: number;
  /** Residual difference between deltaHhiTopN and 2*s_i*s_j caused by firms crossing the Top-N cutoff. */
  topNBoundaryEffect: number;
}

export interface MarketConcentrationOutput {
  isValid: boolean;
  requestedTopN: number;
  mergerMode: MergerMode;
  measureMode: MeasureMode;
  pre: ConcentrationSnapshot;
  post: ConcentrationSnapshot;
  merger: MergerImpact;
  activeHhiPre: number;
  activeHhiPost: number;
  activeDeltaHhi: number;
  effectiveFirmsPre: number;
  effectiveFirmsPost: number;
  /** Active firm count pre-merger, used for dynamic Top-N bounds. */
  activeFirmCount: number;
}

interface RawFirmEntry {
  id: string;
  label: string;
  shortLabel: string;
  rawValue: number;
  originalOrder: number;
}

function sanitizeNonNegative(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return Math.max(0, fallback);
  return Math.max(0, value);
}

function sanitizeInt(value: number, fallback: number, min: number, max: number): number {
  const safe = Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, safe));
}

function buildSnapshot(
  entries: Array<{
    id: string;
    label: string;
    shortLabel: string;
    rawValue: number;
    share: number;
    isMerged: boolean;
    baseShareSq?: number;
    crossTermSq?: number;
    mergedParts?: [number, number];
    originalOrder: number;
  }>,
  totalRaw: number,
  requestedTopN: number,
): ConcentrationSnapshot {
  const sorted = [...entries].sort((a, b) => {
    if (Math.abs(b.share - a.share) > 1e-12) return b.share - a.share;
    return a.originalOrder - b.originalOrder;
  });

  const firmCount = sorted.length;
  const effectiveTopN = firmCount > 0 ? Math.min(firmCount, Math.max(1, requestedTopN)) : 0;

  let crN = 0;
  let hhiTopN = 0;
  let hhiFull = 0;

  const firms: FirmShareRow[] = sorted.map((item, idx) => {
    const shareSq = item.share * item.share;
    const inTopN = idx < effectiveTopN;
    if (inTopN) {
      crN += item.share;
      hhiTopN += shareSq;
    }
    hhiFull += shareSq;

    const baseShareSq = item.isMerged && item.baseShareSq !== undefined ? item.baseShareSq : shareSq;
    const crossTermSq = item.isMerged && item.crossTermSq !== undefined ? item.crossTermSq : 0;

    return {
      id: item.id,
      label: item.label,
      shortLabel: item.shortLabel,
      rank: idx + 1,
      rawValue: item.rawValue,
      share: item.share,
      shareSq,
      inTopN,
      isMerged: item.isMerged,
      baseShareSq,
      crossTermSq,
      mergedParts: item.mergedParts,
    };
  });

  return {
    firms,
    firmCount,
    totalRaw,
    effectiveTopN,
    crN,
    hhiTopN,
    hhiFull,
    effectiveFirmsTopN: hhiTopN > 0 ? 1 / hhiTopN : 0,
    effectiveFirmsFull: hhiFull > 0 ? 1 / hhiFull : 0,
  };
}

function emptySnapshot(requestedTopN: number): ConcentrationSnapshot {
  return {
    firms: [],
    firmCount: 0,
    totalRaw: 0,
    effectiveTopN: Math.max(0, requestedTopN),
    crN: 0,
    hhiTopN: 0,
    hhiFull: 0,
    effectiveFirmsTopN: 0,
    effectiveFirmsFull: 0,
  };
}

function computeFromLabeledEntries(
  rawEntries: RawFirmEntry[],
  topNInput: number,
  mergePair: [number, number] | null | undefined,
  mergerMode: MergerMode,
  measureMode: MeasureMode,
): MarketConcentrationOutput {
  const positiveEntries = rawEntries.filter((entry) => entry.rawValue > 0);
  const totalRaw = positiveEntries.reduce((acc, entry) => acc + entry.rawValue, 0);
  const requestedTopN = sanitizeInt(topNInput, 3, 1, 100);

  if (positiveEntries.length === 0 || totalRaw <= 0) {
    const empty = emptySnapshot(0);
    return {
      isValid: false,
      requestedTopN,
      mergerMode,
      measureMode,
      pre: empty,
      post: empty,
      merger: {
        applied: false,
        pair: null,
        mergedLabels: null,
        shareA: 0,
        shareB: 0,
        combinedShare: 0,
        exactDeltaHhiFull: 0,
        deltaHhiFull: 0,
        deltaHhiTopN: 0,
        deltaCrN: 0,
        topNBoundaryEffect: 0,
      },
      activeHhiPre: 0,
      activeHhiPost: 0,
      activeDeltaHhi: 0,
      effectiveFirmsPre: 0,
      effectiveFirmsPost: 0,
      activeFirmCount: 0,
    };
  }

  const preNormalized = positiveEntries.map((entry) => ({
    ...entry,
    share: entry.rawValue / totalRaw,
    isMerged: false,
  }));

  const pre = buildSnapshot(preNormalized, totalRaw, requestedTopN);

  const canMerge =
    mergePair !== null &&
    mergePair !== undefined &&
    Number.isInteger(mergePair[0]) &&
    Number.isInteger(mergePair[1]) &&
    mergePair[0] !== mergePair[1] &&
    mergePair[0] >= 0 &&
    mergePair[1] >= 0 &&
    mergePair[0] < pre.firms.length &&
    mergePair[1] < pre.firms.length;

  let post: ConcentrationSnapshot = pre;
  let merger: MergerImpact = {
    applied: false,
    pair: null,
    mergedLabels: null,
    shareA: 0,
    shareB: 0,
    combinedShare: 0,
    exactDeltaHhiFull: 0,
    deltaHhiFull: 0,
    deltaHhiTopN: 0,
    deltaCrN: 0,
    topNBoundaryEffect: 0,
  };

  if (canMerge && mergePair) {
    const idxLow = Math.min(mergePair[0], mergePair[1]);
    const idxHigh = Math.max(mergePair[0], mergePair[1]);
    const firmA = pre.firms[idxLow];
    const firmB = pre.firms[idxHigh];

    if (firmA && firmB) {
      const shareA = firmA.share;
      const shareB = firmB.share;
      const combinedShare = shareA + shareB;
      const baseShareSq = shareA * shareA + shareB * shareB;
      const crossTermSq = 2 * shareA * shareB;

      const postEntries: Array<{
        id: string;
        label: string;
        shortLabel: string;
        rawValue: number;
        share: number;
        isMerged: boolean;
        baseShareSq?: number;
        crossTermSq?: number;
        mergedParts?: [number, number];
        originalOrder: number;
      }> = [];

      pre.firms.forEach((firm, idx) => {
        if (idx === idxLow) {
          postEntries.push({
            id: `${firmA.id}+${firmB.id}`,
            label: `${firmA.shortLabel} + ${firmB.shortLabel}`,
            shortLabel: `${firmA.shortLabel}+${firmB.shortLabel}`,
            rawValue: firmA.rawValue + firmB.rawValue,
            share: combinedShare,
            isMerged: true,
            baseShareSq,
            crossTermSq,
            mergedParts: [shareA, shareB],
            originalOrder: -1,
          });
        } else if (idx === idxHigh) {
          return;
        } else {
          postEntries.push({
            id: firm.id,
            label: firm.label,
            shortLabel: firm.shortLabel,
            rawValue: firm.rawValue,
            share: firm.share,
            isMerged: false,
            originalOrder: idx,
          });
        }
      });

      post = buildSnapshot(postEntries, totalRaw, requestedTopN);

      const deltaHhiFull = post.hhiFull - pre.hhiFull;
      const deltaHhiTopN = post.hhiTopN - pre.hhiTopN;
      const deltaCrN = post.crN - pre.crN;

      merger = {
        applied: true,
        pair: [idxLow, idxHigh],
        mergedLabels: [firmA.shortLabel, firmB.shortLabel],
        shareA,
        shareB,
        combinedShare,
        exactDeltaHhiFull: crossTermSq,
        deltaHhiFull,
        deltaHhiTopN,
        deltaCrN,
        topNBoundaryEffect: deltaHhiTopN - crossTermSq,
      };
    }
  }

  const activeHhiPre = measureMode === 1 ? pre.hhiFull : pre.hhiTopN;
  const activeHhiPost = measureMode === 1 ? post.hhiFull : post.hhiTopN;
  const activeDeltaHhi = activeHhiPost - activeHhiPre;

  return {
    isValid: true,
    requestedTopN,
    mergerMode,
    measureMode,
    pre,
    post,
    merger,
    activeHhiPre,
    activeHhiPost,
    activeDeltaHhi,
    effectiveFirmsPre: activeHhiPre > 0 ? 1 / activeHhiPre : 0,
    effectiveFirmsPost: activeHhiPost > 0 ? 1 / activeHhiPost : 0,
    activeFirmCount: pre.firmCount,
  };
}

/**
 * Pure helper to compute concentration metrics from an arbitrary sales/weight array.
 * `mergePair` uses 0-based indices into the descending-sorted pre-merger firm list
 * (e.g. `[0, 1]` merges the two largest firms).
 */
export function computeConcentrationFromSales(
  sales: number[],
  topN: number,
  mergePair?: [number, number] | null,
  measureMode: MeasureMode = 0,
): MarketConcentrationOutput {
  const safeSales = Array.isArray(sales) ? sales : [];
  const rawEntries: RawFirmEntry[] = safeSales.map((val, idx) => ({
    id: `firm-${idx + 1}`,
    label: `Firm ${idx + 1}`,
    shortLabel: `F${idx + 1}`,
    rawValue: sanitizeNonNegative(val, 0),
    originalOrder: idx,
  }));

  const mode: MergerMode = mergePair ? 1 : 0;
  return computeFromLabeledEntries(rawEntries, topN, mergePair, mode, measureMode);
}

function mergerModeToPair(mode: MergerMode): [number, number] | null {
  switch (mode) {
    case 1:
      return [0, 1];
    case 2:
      return [1, 2];
    case 3:
      return [2, 3];
    case 0:
    default:
      return null;
  }
}

export function computeMarketConcentration(
  params: MarketConcentrationParams,
): MarketConcentrationOutput {
  const s1 = sanitizeNonNegative(params.share1, DEFAULT_MARKET_CONCENTRATION_PARAMS.share1);
  const s2 = sanitizeNonNegative(params.share2, DEFAULT_MARKET_CONCENTRATION_PARAMS.share2);
  const s3 = sanitizeNonNegative(params.share3, DEFAULT_MARKET_CONCENTRATION_PARAMS.share3);
  const s4 = sanitizeNonNegative(params.share4, DEFAULT_MARKET_CONCENTRATION_PARAMS.share4);
  const fringeTotal = sanitizeNonNegative(
    params.fringeTotal,
    DEFAULT_MARKET_CONCENTRATION_PARAMS.fringeTotal,
  );
  const fringeCount = sanitizeInt(
    params.fringeCount,
    DEFAULT_MARKET_CONCENTRATION_PARAMS.fringeCount,
    0,
    6,
  );
  const topN = sanitizeInt(params.topN, DEFAULT_MARKET_CONCENTRATION_PARAMS.topN, 1, 8);
  const mergerMode = sanitizeInt(
    params.mergerMode,
    DEFAULT_MARKET_CONCENTRATION_PARAMS.mergerMode,
    0,
    3,
  ) as MergerMode;
  const measureMode = sanitizeInt(
    params.measureMode,
    DEFAULT_MARKET_CONCENTRATION_PARAMS.measureMode,
    0,
    1,
  ) as MeasureMode;

  const rawEntries: RawFirmEntry[] = [
    { id: 'f1', label: 'Firm 1', shortLabel: 'F1', rawValue: s1, originalOrder: 0 },
    { id: 'f2', label: 'Firm 2', shortLabel: 'F2', rawValue: s2, originalOrder: 1 },
    { id: 'f3', label: 'Firm 3', shortLabel: 'F3', rawValue: s3, originalOrder: 2 },
    { id: 'f4', label: 'Firm 4', shortLabel: 'F4', rawValue: s4, originalOrder: 3 },
  ];

  if (fringeCount > 0 && fringeTotal > 0) {
    const eachFringe = fringeTotal / fringeCount;
    for (let i = 0; i < fringeCount; i += 1) {
      rawEntries.push({
        id: `fr${i + 1}`,
        label: `Fringe ${i + 1}`,
        shortLabel: `R${i + 1}`,
        rawValue: eachFringe,
        originalOrder: 4 + i,
      });
    }
  }

  return computeFromLabeledEntries(
    rawEntries,
    topN,
    mergerModeToPair(mergerMode),
    mergerMode,
    measureMode,
  );
}
