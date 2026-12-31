export const EV_BRIDGE_VIEW_MODES = {
  BRIDGE: 0,
  PEERS: 1,
} as const;

export interface EvBridgeParams {
  [key: string]: number;
  viewMode: number;             // 0 = Capital Bridge, 1 = Peer Multiples
  sharePrice: number;           // P_t (per share)
  sharesOutstanding: number;    // N (millions)
  bookValueEquity: number;      // BVE_t (millions; may be negative after buybacks)
  marketValueDebt: number;      // MV_D (millions)
  marketValuePreferred: number; // MV_P (millions)
  cashAndStInv: number;         // Cash & short-term investments (millions)
  reportedNetIncome: number;    // Reported trailing NI (millions)
  oneTimeGain: number;          // Non-recurring one-time gain (millions; negative = loss)
  ebitda: number;               // Trailing EBITDA (millions)
  intrinsicValue: number;       // IV_t analyst intrinsic value per share
}

export type BridgeStepKind = 'base' | 'total' | 'add' | 'sub' | 'negative-base';

export interface EvBridgeStep {
  id: string;
  label: string;
  shortLabel: string;
  start: number;
  end: number;
  delta: number;
  kind: BridgeStepKind;
}

export interface EvPeerMetrics {
  id: 'acl' | 'brw' | 'cec' | 'active';
  label: string;
  currency: string;
  sharePrice: number;
  sharesOutstanding: number;
  marketCap: number;
  netDebt: number;
  isNetCash: boolean;
  enterpriseValue: number;
  ebitda: number;
  reportedNetIncome: number;
  oneTimeGain: number;
  adjustedNetIncome: number;
  evToEbitda: number | null;
  reportedPe: number | null;
  adjustedPe: number | null;
  priceToBook: number | null;
  pbValid: boolean;
}

export interface EvCoreResult {
  sharePrice: number;
  sharesOutstanding: number;
  bookValueEquity: number;
  bookValuePerShare: number;
  marketCap: number;
  pbValid: boolean;
  priceToBook: number | null;
  marketValueDebt: number;
  marketValuePreferred: number;
  totalDebtAndPref: number;
  cashAndStInv: number;
  netDebt: number;
  isNetCash: boolean;
  enterpriseValue: number;
  reportedNetIncome: number;
  oneTimeGain: number;
  adjustedNetIncome: number;
  reportedEps: number;
  adjustedEps: number;
  reportedPeValid: boolean;
  reportedPe: number | null;
  adjustedPeValid: boolean;
  adjustedPe: number | null;
  peAdjustmentDelta: number | null;
  ebitda: number;
  evToEbitda: number | null;
  intrinsicValue: number;
  convergenceReturn: number;
}

export interface EvBridgeResult extends EvCoreResult {
  marketToBookGap: number;
  bridgeSteps: EvBridgeStep[];
  peers: EvPeerMetrics[];
  lowestEvEbitdaPeerLabel: string;
}

/**
 * Default parameters match the 2027 CFA Level I Volume 5 LM 5 Advani Cargo (ACL, INR)
 * case study: MVE = 950M, Debt = 500M, Cash = 100M -> EV = 1,350M, EV/EBITDA = 9.00x.
 */
export const DEFAULT_EV_BRIDGE_PARAMS: EvBridgeParams = {
  viewMode: EV_BRIDGE_VIEW_MODES.BRIDGE,
  sharePrice: 95,
  sharesOutstanding: 10,
  bookValueEquity: 600,
  marketValueDebt: 500,
  marketValuePreferred: 0,
  cashAndStInv: 100,
  reportedNetIncome: 100,
  oneTimeGain: 0,
  ebitda: 150,
  intrinsicValue: 110,
};

interface PeerSeed {
  id: 'acl' | 'brw' | 'cec';
  label: string;
  currency: string;
  params: Omit<EvBridgeParams, 'viewMode'>;
}

/**
 * Currency-neutral LM 5 peer case studies (2027 CFA L1 V5 LM 5, pp. 123-124 & 133).
 * BVE values are illustrative positive book anchors because the LM 5 peer table reports
 * market cap, debt, cash, net income, one-time gains, and EBITDA directly.
 */
export const LM5_PEER_SEEDS: readonly PeerSeed[] = [
  {
    id: 'acl',
    label: 'ACL (INR)',
    currency: 'INR',
    params: {
      sharePrice: 95,
      sharesOutstanding: 10,
      bookValueEquity: 600,
      marketValueDebt: 500,
      marketValuePreferred: 0,
      cashAndStInv: 100,
      reportedNetIncome: 100,
      oneTimeGain: 0,
      ebitda: 150,
      intrinsicValue: 95,
    },
  },
  {
    id: 'brw',
    label: 'BRW (AUD)',
    currency: 'AUD',
    params: {
      sharePrice: 50,
      sharesOutstanding: 0.4,
      bookValueEquity: 12,
      marketValueDebt: 12,
      marketValuePreferred: 0,
      cashAndStInv: 3,
      reportedNetIncome: 2.75,
      oneTimeGain: 1.375,
      ebitda: 4,
      intrinsicValue: 50,
    },
  },
  {
    id: 'cec',
    label: 'CEC (JPY)',
    currency: 'JPY',
    params: {
      sharePrice: 450,
      sharesOutstanding: 2,
      bookValueEquity: 750,
      marketValueDebt: 1100,
      marketValuePreferred: 0,
      cashAndStInv: 200,
      reportedNetIncome: 120,
      oneTimeGain: 0,
      ebitda: 300,
      intrinsicValue: 450,
    },
  },
];

function sanitizeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizeNonNegative(value: unknown, fallback: number): number {
  const n = sanitizeNumber(value, fallback);
  return n >= 0 ? n : 0;
}

function sanitizePositive(value: unknown, fallback: number, floor: number): number {
  const n = sanitizeNumber(value, fallback);
  return n > floor ? n : floor;
}

/**
 * Pure core valuation engine implementing CFA L1 V5 LM 5 Equations 3, 6, 7, 8, 9, 14
 * and price-value convergence expected return.
 */
export function computeEvCore(raw: Partial<EvBridgeParams>): EvCoreResult {
  const sharePrice = sanitizePositive(raw.sharePrice, DEFAULT_EV_BRIDGE_PARAMS.sharePrice, 0.01);
  const sharesOutstanding = sanitizePositive(
    raw.sharesOutstanding,
    DEFAULT_EV_BRIDGE_PARAMS.sharesOutstanding,
    0.01,
  );
  const bookValueEquity = sanitizeNumber(
    raw.bookValueEquity,
    DEFAULT_EV_BRIDGE_PARAMS.bookValueEquity,
  );
  const marketValueDebt = sanitizeNonNegative(
    raw.marketValueDebt,
    DEFAULT_EV_BRIDGE_PARAMS.marketValueDebt,
  );
  const marketValuePreferred = sanitizeNonNegative(
    raw.marketValuePreferred,
    DEFAULT_EV_BRIDGE_PARAMS.marketValuePreferred,
  );
  const cashAndStInv = sanitizeNonNegative(
    raw.cashAndStInv,
    DEFAULT_EV_BRIDGE_PARAMS.cashAndStInv,
  );
  const reportedNetIncome = sanitizeNumber(
    raw.reportedNetIncome,
    DEFAULT_EV_BRIDGE_PARAMS.reportedNetIncome,
  );
  const oneTimeGain = sanitizeNumber(raw.oneTimeGain, DEFAULT_EV_BRIDGE_PARAMS.oneTimeGain);
  const ebitda = sanitizePositive(raw.ebitda, DEFAULT_EV_BRIDGE_PARAMS.ebitda, 0.01);
  const intrinsicValue = sanitizeNonNegative(
    raw.intrinsicValue,
    DEFAULT_EV_BRIDGE_PARAMS.intrinsicValue,
  );

  // Eq. 6: Market capitalization = P_t * N
  const marketCap = sharePrice * sharesOutstanding;

  // Eq. 3 & Eq. 7: Book value per share & P/B (guarded for negative/zero BVE, e.g. buybacks)
  const bookValuePerShare = bookValueEquity / sharesOutstanding;
  const pbValid = bookValueEquity > 0 && Number.isFinite(bookValuePerShare) && bookValuePerShare > 0;
  const priceToBook = pbValid ? marketCap / bookValueEquity : null;

  // Eq. 8: Enterprise Value = MVE + MV_D + MV_P - Cash
  const totalDebtAndPref = marketValueDebt + marketValuePreferred;
  const netDebt = totalDebtAndPref - cashAndStInv;
  const isNetCash = cashAndStInv > totalDebtAndPref;
  const enterpriseValue = marketCap + netDebt;

  // Eq. 14: Adjusted trailing earnings & P/E (stripping non-recurring one-time gains)
  const adjustedNetIncome = reportedNetIncome - oneTimeGain;
  const reportedEps = reportedNetIncome / sharesOutstanding;
  const adjustedEps = adjustedNetIncome / sharesOutstanding;
  const reportedPeValid = reportedNetIncome > 0;
  const reportedPe = reportedPeValid ? marketCap / reportedNetIncome : null;
  const adjustedPeValid = adjustedNetIncome > 0;
  const adjustedPe = adjustedPeValid ? marketCap / adjustedNetIncome : null;
  const peAdjustmentDelta =
    adjustedPe !== null && reportedPe !== null ? adjustedPe - reportedPe : null;

  // Eq. 9: EV / EBITDA (denominator guarded > 0)
  const evToEbitda = ebitda > 0 ? enterpriseValue / ebitda : null;

  // LM 5 Knowledge Check: Price-value convergence expected return E(r) = (IV_t - P_t) / P_t
  const convergenceReturn = (intrinsicValue - sharePrice) / sharePrice;

  return {
    sharePrice,
    sharesOutstanding,
    bookValueEquity,
    bookValuePerShare,
    marketCap,
    pbValid,
    priceToBook,
    marketValueDebt,
    marketValuePreferred,
    totalDebtAndPref,
    cashAndStInv,
    netDebt,
    isNetCash,
    enterpriseValue,
    reportedNetIncome,
    oneTimeGain,
    adjustedNetIncome,
    reportedEps,
    adjustedEps,
    reportedPeValid,
    reportedPe,
    adjustedPeValid,
    adjustedPe,
    peAdjustmentDelta,
    ebitda,
    evToEbitda,
    intrinsicValue,
    convergenceReturn,
  };
}

function toPeerMetrics(
  id: 'acl' | 'brw' | 'cec' | 'active',
  label: string,
  currency: string,
  core: EvCoreResult,
): EvPeerMetrics {
  return {
    id,
    label,
    currency,
    sharePrice: core.sharePrice,
    sharesOutstanding: core.sharesOutstanding,
    marketCap: core.marketCap,
    netDebt: core.netDebt,
    isNetCash: core.isNetCash,
    enterpriseValue: core.enterpriseValue,
    ebitda: core.ebitda,
    reportedNetIncome: core.reportedNetIncome,
    oneTimeGain: core.oneTimeGain,
    adjustedNetIncome: core.adjustedNetIncome,
    evToEbitda: core.evToEbitda,
    reportedPe: core.reportedPe,
    adjustedPe: core.adjustedPe,
    priceToBook: core.priceToBook,
    pbValid: core.pbValid,
  };
}

export function computeEvBookMarketBridge(params: EvBridgeParams): EvBridgeResult {
  const core = computeEvCore(params);
  const marketToBookGap = core.marketCap - core.bookValueEquity;

  const afterDebt = core.marketCap + core.marketValueDebt;
  const afterPref = afterDebt + core.marketValuePreferred;

  const bridgeSteps: EvBridgeStep[] = [
    {
      id: 'bve',
      label: 'Book value',
      shortLabel: 'BVE',
      start: 0,
      end: core.bookValueEquity,
      delta: core.bookValueEquity,
      kind: core.bookValueEquity < 0 ? 'negative-base' : 'base',
    },
    {
      id: 'mkt-gap',
      label: marketToBookGap >= 0 ? 'Mkt premium' : 'Mkt discount',
      shortLabel: marketToBookGap >= 0 ? '+Mkt gap' : '−Mkt gap',
      start: core.bookValueEquity,
      end: core.marketCap,
      delta: marketToBookGap,
      kind: marketToBookGap >= 0 ? 'add' : 'sub',
    },
    {
      id: 'mve',
      label: 'Market cap',
      shortLabel: 'MVE',
      start: 0,
      end: core.marketCap,
      delta: core.marketCap,
      kind: 'total',
    },
    {
      id: 'debt',
      label: 'Debt (MV)',
      shortLabel: '+Debt',
      start: core.marketCap,
      end: afterDebt,
      delta: core.marketValueDebt,
      kind: 'add',
    },
    {
      id: 'pref',
      label: 'Preferred',
      shortLabel: '+Pref',
      start: afterDebt,
      end: afterPref,
      delta: core.marketValuePreferred,
      kind: 'add',
    },
    {
      id: 'cash',
      label: 'Cash & ST',
      shortLabel: '−Cash',
      start: afterPref,
      end: core.enterpriseValue,
      delta: -core.cashAndStInv,
      kind: 'sub',
    },
    {
      id: 'ev',
      label: 'Enterprise value',
      shortLabel: 'EV',
      start: 0,
      end: core.enterpriseValue,
      delta: core.enterpriseValue,
      kind: 'total',
    },
  ];

  const peers: EvPeerMetrics[] = [
    ...LM5_PEER_SEEDS.map((seed) =>
      toPeerMetrics(seed.id, seed.label, seed.currency, computeEvCore(seed.params)),
    ),
    toPeerMetrics('active', 'Active', 'Units', core),
  ];

  let lowestEvEbitdaPeerLabel = '—';
  let lowestMultiple = Number.POSITIVE_INFINITY;
  for (const peer of peers) {
    if (
      peer.evToEbitda !== null &&
      Number.isFinite(peer.evToEbitda) &&
      peer.evToEbitda < lowestMultiple
    ) {
      lowestMultiple = peer.evToEbitda;
      lowestEvEbitdaPeerLabel = `${peer.label} (${peer.evToEbitda.toFixed(2)}x)`;
    }
  }

  return {
    ...core,
    marketToBookGap,
    bridgeSteps,
    peers,
    lowestEvEbitdaPeerLabel,
  };
}
