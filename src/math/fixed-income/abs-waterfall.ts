export type TrancheKey = 'D' | 'C' | 'B' | 'A';

export interface AbsWaterfallParams {
  dealPreset: number;
  overcollateralization: number;
  trancheA: number;
  trancheB: number;
  trancheC: number;
  trancheD: number;
  collateralLoss: number;
  mrr: number;
  [key: string]: number;
}

export interface DealPresetMeta {
  code: number;
  label: string;
  currency: string;
  params: AbsWaterfallParams;
  spreadsBps: Record<TrancheKey, number>;
}

export const CLT: AbsWaterfallParams = {
  dealPreset: 0,
  overcollateralization: 0,
  trancheA: 825,
  trancheB: 100,
  trancheC: 50,
  trancheD: 25,
  collateralLoss: 70,
  mrr: 0.04,
};

export const AHBALING: AbsWaterfallParams = {
  dealPreset: 1,
  overcollateralization: 0,
  trancheA: 280,
  trancheB: 60,
  trancheC: 60,
  trancheD: 0,
  collateralLoss: 140,
  mrr: 0.04,
};

export const CFP_CC: AbsWaterfallParams = {
  dealPreset: 2,
  overcollateralization: 25,
  trancheA: 400,
  trancheB: 300,
  trancheC: 150,
  trancheD: 50,
  collateralLoss: 75,
  mrr: 0.04,
};

export const DEFAULT_ABS_WATERFALL_PARAMS: AbsWaterfallParams = { ...CLT };

export const DEFAULT_TRANCHE_SPREADS_BPS: Record<TrancheKey, number> = {
  A: 50,
  B: 150,
  C: 250,
  D: 0,
};

export const DEAL_CURRENCY_LABELS: Record<number, string> = {
  0: 'EUR',
  1: 'SGD',
  2: 'CHF',
  3: 'USD',
};

export const TRANCHE_ORDER_JUNIOR_TO_SENIOR: TrancheKey[] = ['D', 'C', 'B', 'A'];

export const EXAMPLE_3_INVESTOR_HOLDINGS = {
  trancheBFace: 3_000_000,
  trancheBSpreadBps: 150,
  trancheCFace: 2_000_000,
  trancheCSpreadBps: 250,
} as const;

export type TrancheStatus = 'intact' | 'impaired' | 'wiped' | 'empty';

export interface TrancheWaterfallResult {
  key: TrancheKey;
  label: string;
  faceValue: number;
  attachment: number;
  detachment: number;
  subordinationPctOfNotes: number;
  subordinationPctOfCollateral: number;
  loss: number;
  survivingPrincipal: number;
  recoveryPct: number;
  spreadBps: number;
  couponRate: number;
  status: TrancheStatus;
}

export interface RecoveryCurvePoint {
  loss: number;
  lossPctOfCollateral: number;
  A: number;
  B: number;
  C: number;
  D: number;
}

export interface InvestorInterestResult {
  bHolding: number;
  cHolding: number;
  bSpreadBps: number;
  cSpreadBps: number;
  bCouponRate: number;
  cCouponRate: number;
  bInterestPaid: number;
  cInterestPaid: number;
  totalInterestPaid: number;
  baselineBInterest: number;
  baselineCInterest: number;
  baselineTotalInterest: number;
  interestShortfall: number;
}

export interface AbsWaterfallAnalytics {
  currency: string;
  overcollateralization: number;
  ocUsed: number;
  ocRemaining: number;
  ocPctOfNotes: number;
  ocPctOfCollateral: number;
  totalNotes: number;
  totalCollateral: number;
  collateralizationRatio: number;
  rawLoss: number;
  clampedLoss: number;
  lossPctOfCollateral: number;
  netLossAfterOc: number;
  totalLossAllocated: number;
  totalSurvivingNotes: number;
  totalSurvivingCollateral: number;
  mrr: number;
  tranches: TrancheWaterfallResult[];
  tranchesByKey: Record<TrancheKey, TrancheWaterfallResult>;
  recoveryCurve: RecoveryCurvePoint[];
  wipedCount: number;
  impairedCount: number;
  example3Investor: InvestorInterestResult;
}

const TRANCHE_LABELS: Record<TrancheKey, string> = {
  A: 'Tranche A (Senior)',
  B: 'Tranche B (Mezzanine)',
  C: 'Tranche C (Junior)',
  D: 'Tranche D (Equity)',
};

const EPS = 1e-9;

function sanitizeNonNegative(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return Math.max(0, fallback);
  return Math.max(0, value);
}

function sanitizeRate(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(0.5, Math.max(-0.1, value));
}

function computeSingleRecovery(loss: number, attachment: number, faceValue: number): number {
  if (faceValue <= 0) return 1;
  const absorbed = Math.min(faceValue, Math.max(0, loss - attachment));
  return Math.max(0, Math.min(1, (faceValue - absorbed) / faceValue));
}

/**
 * Computes periodic coupon interest paid to an investor holding a tranche position
 * after collateral defaults impair its surviving principal balance.
 *
 * Interest Paid_k(L) = Investor Holding_k * RecoveryPct_k(L) * (MRR + Spread_k)
 */
export function computeTrancheInterestPaid(
  investorHolding: number,
  recoveryPct: number,
  mrr: number,
  spreadBps: number,
): number {
  const safeHolding = Number.isFinite(investorHolding) ? Math.max(0, investorHolding) : 0;
  const safeRecovery = Number.isFinite(recoveryPct) ? Math.min(1, Math.max(0, recoveryPct)) : 0;
  const safeMrr = Number.isFinite(mrr) ? mrr : 0;
  const safeSpread = Number.isFinite(spreadBps) ? spreadBps : 0;
  const couponRate = Math.max(0, safeMrr + safeSpread / 10_000);
  return safeHolding * safeRecovery * couponRate;
}

/**
 * Computes the complete sequential bottom-up ABS credit enhancement and
 * subordination loss-absorption waterfall (OC -> D -> C -> B -> A).
 *
 * Structural inputs (trancheA..D, overcollateralization, collateralLoss, mrr)
 * always drive the math directly; dealPreset only selects display currency metadata.
 */
export function computeAbsWaterfall(rawParams: AbsWaterfallParams): AbsWaterfallAnalytics {
  const dealPreset = Number.isFinite(rawParams.dealPreset)
    ? Math.round(rawParams.dealPreset)
    : DEFAULT_ABS_WATERFALL_PARAMS.dealPreset;
  const currency = DEAL_CURRENCY_LABELS[dealPreset] ?? 'USD';

  const overcollateralization = sanitizeNonNegative(
    rawParams.overcollateralization,
    DEFAULT_ABS_WATERFALL_PARAMS.overcollateralization,
  );
  const faceValues: Record<TrancheKey, number> = {
    A: sanitizeNonNegative(rawParams.trancheA, DEFAULT_ABS_WATERFALL_PARAMS.trancheA),
    B: sanitizeNonNegative(rawParams.trancheB, DEFAULT_ABS_WATERFALL_PARAMS.trancheB),
    C: sanitizeNonNegative(rawParams.trancheC, DEFAULT_ABS_WATERFALL_PARAMS.trancheC),
    D: sanitizeNonNegative(rawParams.trancheD, DEFAULT_ABS_WATERFALL_PARAMS.trancheD),
  };
  const mrr = sanitizeRate(rawParams.mrr, DEFAULT_ABS_WATERFALL_PARAMS.mrr);

  const totalNotes = faceValues.A + faceValues.B + faceValues.C + faceValues.D;
  const totalCollateral = overcollateralization + totalNotes;
  const collateralizationRatio = totalNotes > 0 ? totalCollateral / totalNotes : 0;
  const ocPctOfNotes = totalNotes > 0 ? overcollateralization / totalNotes : 0;
  const ocPctOfCollateral = totalCollateral > 0 ? overcollateralization / totalCollateral : 0;

  const rawLoss = Number.isFinite(rawParams.collateralLoss)
    ? rawParams.collateralLoss
    : DEFAULT_ABS_WATERFALL_PARAMS.collateralLoss;
  const clampedLoss = Math.min(Math.max(0, rawLoss), totalCollateral);
  const lossPctOfCollateral = totalCollateral > 0 ? clampedLoss / totalCollateral : 0;

  const ocUsed = Math.min(overcollateralization, clampedLoss);
  const ocRemaining = overcollateralization - ocUsed;
  const netLossAfterOc = Math.max(0, clampedLoss - overcollateralization);

  const tranches: TrancheWaterfallResult[] = [];
  const tranchesByKey = {} as Record<TrancheKey, TrancheWaterfallResult>;

  let cumulativeSubordination = overcollateralization;
  let totalTrancheLoss = 0;
  let totalSurvivingNotes = 0;
  let wipedCount = 0;
  let impairedCount = 0;

  for (const key of TRANCHE_ORDER_JUNIOR_TO_SENIOR) {
    const faceValue = faceValues[key];
    const attachment = cumulativeSubordination;
    const detachment = attachment + faceValue;
    const subordinationPctOfNotes = totalNotes > 0 ? attachment / totalNotes : 0;
    const subordinationPctOfCollateral = totalCollateral > 0 ? attachment / totalCollateral : 0;

    const loss = Math.min(faceValue, Math.max(0, clampedLoss - attachment));
    const survivingPrincipal = faceValue - loss;
    const recoveryPct = faceValue > 0 ? survivingPrincipal / faceValue : 1;
    const spreadBps = DEFAULT_TRANCHE_SPREADS_BPS[key];
    const couponRate = Math.max(0, mrr + spreadBps / 10_000);

    let status: TrancheStatus;
    if (faceValue <= 0) {
      status = 'empty';
    } else if (survivingPrincipal <= EPS) {
      status = 'wiped';
      wipedCount += 1;
    } else if (loss > EPS) {
      status = 'impaired';
      impairedCount += 1;
    } else {
      status = 'intact';
    }

    const result: TrancheWaterfallResult = {
      key,
      label: TRANCHE_LABELS[key],
      faceValue,
      attachment,
      detachment,
      subordinationPctOfNotes,
      subordinationPctOfCollateral,
      loss,
      survivingPrincipal,
      recoveryPct,
      spreadBps,
      couponRate,
      status,
    };

    tranches.push(result);
    tranchesByKey[key] = result;
    cumulativeSubordination = detachment;
    totalTrancheLoss += loss;
    totalSurvivingNotes += survivingPrincipal;
  }

  const totalLossAllocated = ocUsed + totalTrancheLoss;
  const totalSurvivingCollateral = ocRemaining + totalSurvivingNotes;

  // Build exact piecewise-linear recovery curve using every attachment/detachment kink
  const rawBreakpoints: number[] = [0, overcollateralization, totalCollateral];
  for (const t of tranches) {
    rawBreakpoints.push(t.attachment, t.detachment);
  }
  const uniqueSortedLosses = Array.from(
    new Set(
      rawBreakpoints
        .map((x) => Math.min(totalCollateral, Math.max(0, x)))
        .map((x) => Number(x.toFixed(10))),
    ),
  ).sort((a, b) => a - b);

  const recoveryCurve: RecoveryCurvePoint[] = uniqueSortedLosses.map((loss) => ({
    loss,
    lossPctOfCollateral: totalCollateral > 0 ? loss / totalCollateral : 0,
    A: computeSingleRecovery(loss, tranchesByKey.A.attachment, tranchesByKey.A.faceValue),
    B: computeSingleRecovery(loss, tranchesByKey.B.attachment, tranchesByKey.B.faceValue),
    C: computeSingleRecovery(loss, tranchesByKey.C.attachment, tranchesByKey.C.faceValue),
    D: computeSingleRecovery(loss, tranchesByKey.D.attachment, tranchesByKey.D.faceValue),
  }));

  const { trancheBFace, trancheBSpreadBps, trancheCFace, trancheCSpreadBps } =
    EXAMPLE_3_INVESTOR_HOLDINGS;
  const bInterestPaid = computeTrancheInterestPaid(
    trancheBFace,
    tranchesByKey.B.recoveryPct,
    mrr,
    trancheBSpreadBps,
  );
  const cInterestPaid = computeTrancheInterestPaid(
    trancheCFace,
    tranchesByKey.C.recoveryPct,
    mrr,
    trancheCSpreadBps,
  );
  const baselineBInterest = computeTrancheInterestPaid(trancheBFace, 1, mrr, trancheBSpreadBps);
  const baselineCInterest = computeTrancheInterestPaid(trancheCFace, 1, mrr, trancheCSpreadBps);
  const totalInterestPaid = bInterestPaid + cInterestPaid;
  const baselineTotalInterest = baselineBInterest + baselineCInterest;

  return {
    currency,
    overcollateralization,
    ocUsed,
    ocRemaining,
    ocPctOfNotes,
    ocPctOfCollateral,
    totalNotes,
    totalCollateral,
    collateralizationRatio,
    rawLoss,
    clampedLoss,
    lossPctOfCollateral,
    netLossAfterOc,
    totalLossAllocated,
    totalSurvivingNotes,
    totalSurvivingCollateral,
    mrr,
    tranches,
    tranchesByKey,
    recoveryCurve,
    wipedCount,
    impairedCount,
    example3Investor: {
      bHolding: trancheBFace,
      cHolding: trancheCFace,
      bSpreadBps: trancheBSpreadBps,
      cSpreadBps: trancheCSpreadBps,
      bCouponRate: Math.max(0, mrr + trancheBSpreadBps / 10_000),
      cCouponRate: Math.max(0, mrr + trancheCSpreadBps / 10_000),
      bInterestPaid,
      cInterestPaid,
      totalInterestPaid,
      baselineBInterest,
      baselineCInterest,
      baselineTotalInterest,
      interestShortfall: baselineTotalInterest - totalInterestPaid,
    },
  };
}
