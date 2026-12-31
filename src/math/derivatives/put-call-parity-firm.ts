export type PutCallParityMode =
  | 'parity-arbitrage'
  | 'synthetic-builder'
  | 'forward-parity'
  | 'firm-value';

export type SyntheticTarget =
  | 'long-put'
  | 'long-call'
  | 'underlying'
  | 'covered-call'
  | 'rf-bond';

export interface PutCallParityFirmParams {
  [key: string]: number;
  /** 0 = parity-arbitrage, 1 = synthetic-builder, 2 = forward-parity, 3 = firm-value */
  mode: number;
  /** Current spot price S0 (or firm asset value V0 in firm-value mode) */
  spotPrice: number;
  /** Exercise price X (or debt face value D in firm-value mode) */
  strikePrice: number;
  /** Annualized discrete risk-free rate r (decimal) */
  riskFreeRate: number;
  /** Time to expiration T in years */
  timeYears: number;
  /** Observed call option price c0 */
  callPrice: number;
  /** Observed market put option price p0_mkt */
  putPrice: number;
  /** 0 = long-put, 1 = long-call, 2 = underlying, 3 = covered-call, 4 = rf-bond */
  syntheticTarget: number;
}

export const DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS: PutCallParityFirmParams = {
  mode: 0,
  spotPrice: 295,
  strikePrice: 265,
  riskFreeRate: 0.04,
  timeYears: 0.5,
  callPrice: 59,
  putPrice: 30,
  syntheticTarget: 3,
};

export interface ParityCurvePoint {
  terminalPrice: number;
  protectivePutPayoff: number;
  fiduciaryCallPayoff: number;
  callPayoff: number;
  putPayoff: number;
  rfBondPayoff: number;
  forwardPayoff: number;
  forwardFiduciaryPayoff: number;
  forwardProtectivePayoff: number;
  equityPayoff: number;
  debtPayoff: number;
  syntheticTargetPayoff: number;
  syntheticReplicatingPayoff: number;
  leg1Payoff: number;
  leg2Payoff: number;
  leg3Payoff: number;
}

export interface ArbitrageRegimeRow {
  regime: 'below' | 'at' | 'above';
  label: string;
  terminalPrice: number;
  shortStock: number;
  shortPut: number;
  longCall: number;
  longBond: number;
  netTerminalPayoff: number;
}

export interface SyntheticLegSpec {
  id: 'leg1' | 'leg2' | 'leg3';
  label: string;
  sign: 1 | -1;
  priceAtZero: number;
  colorRole: 'accent' | 'series-a' | 'series-b' | 'neutral';
}

export interface PutCallParityFirmResult {
  mode: PutCallParityMode;
  syntheticTarget: SyntheticTarget;
  spotPrice: number;
  strikePrice: number;
  riskFreeRate: number;
  timeYears: number;
  callPrice: number;
  putPrice: number;

  // Core discounting & parity values
  grossFactor: number;
  discountFactor: number;
  pvStrike: number;
  forwardPrice: number;
  pvForward: number;

  // Parity-implied values
  parityPutPrice: number;
  parityCallPrice: number;
  forwardParityPutDiff: number;
  forwardParityPutPrice: number;

  // Portfolio costs at t = 0
  protectivePutCost: number;
  fiduciaryCallCost: number;
  parityGapSigned: number;
  arbitrageProfit: number;
  arbitrageDirection:
    | 'no-arbitrage'
    | 'sell-protective-buy-fiduciary'
    | 'buy-protective-sell-fiduciary';
  arbitrageActionSummary: string;
  isArbitrage: boolean;

  // Arbitrage zero-risk payoff verification table (ST < X, ST = X, ST > X)
  arbitrageTable: ArbitrageRegimeRow[];

  // Synthetic replication metadata
  syntheticLabel: string;
  syntheticEquationLabel: string;
  syntheticCostParity: number;
  syntheticLegs: SyntheticLegSpec[];

  // Firm value decomposition (V0 = c0 + PV(D) - p0)
  firmValueParity: number;
  firmValueFromMarket: number;
  riskyDebtValue: number;
  creditSpreadDiscount: number;
  defaultPutValue: number;

  // Curves for plotting
  xMin: number;
  xMax: number;
  curvePoints: ParityCurvePoint[];
}

const MODE_LIST: PutCallParityMode[] = [
  'parity-arbitrage',
  'synthetic-builder',
  'forward-parity',
  'firm-value',
];

const SYNTHETIC_LIST: SyntheticTarget[] = [
  'long-put',
  'long-call',
  'underlying',
  'covered-call',
  'rf-bond',
];

const ARBITRAGE_EPSILON = 0.005;

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function resolveMode(raw: number): PutCallParityMode {
  const idx = clamp(Math.round(finiteOr(raw, 0)), 0, MODE_LIST.length - 1);
  return MODE_LIST[idx] ?? 'parity-arbitrage';
}

function resolveSyntheticTarget(raw: number): SyntheticTarget {
  const idx = clamp(Math.round(finiteOr(raw, 3)), 0, SYNTHETIC_LIST.length - 1);
  return SYNTHETIC_LIST[idx] ?? 'covered-call';
}

function buildSyntheticMeta(
  target: SyntheticTarget,
  S0: number,
  c0: number,
  p0: number,
  pvX: number,
): {
  label: string;
  equationLabel: string;
  costParity: number;
  legs: SyntheticLegSpec[];
} {
  switch (target) {
    case 'long-put':
      return {
        label: 'Synthetic long put',
        equationLabel: 'p₀ = c₀ + PV(X) − S₀',
        costParity: c0 + pvX - S0,
        legs: [
          { id: 'leg1', label: 'Long call (+cₜ)', sign: 1, priceAtZero: c0, colorRole: 'accent' },
          { id: 'leg2', label: 'Long RF bond (+X)', sign: 1, priceAtZero: pvX, colorRole: 'series-a' },
          { id: 'leg3', label: 'Short stock (−Sₜ)', sign: -1, priceAtZero: -S0, colorRole: 'series-b' },
        ],
      };
    case 'long-call':
      return {
        label: 'Synthetic long call',
        equationLabel: 'c₀ = S₀ + p₀ − PV(X)',
        costParity: S0 + p0 - pvX,
        legs: [
          { id: 'leg1', label: 'Long stock (+Sₜ)', sign: 1, priceAtZero: S0, colorRole: 'accent' },
          { id: 'leg2', label: 'Long put (+pₜ)', sign: 1, priceAtZero: p0, colorRole: 'series-a' },
          { id: 'leg3', label: 'Short RF bond (−X)', sign: -1, priceAtZero: -pvX, colorRole: 'series-b' },
        ],
      };
    case 'underlying':
      return {
        label: 'Synthetic underlying',
        equationLabel: 'S₀ = c₀ − p₀ + PV(X)',
        costParity: c0 - p0 + pvX,
        legs: [
          { id: 'leg1', label: 'Long call (+cₜ)', sign: 1, priceAtZero: c0, colorRole: 'accent' },
          { id: 'leg2', label: 'Short put (−pₜ)', sign: -1, priceAtZero: -p0, colorRole: 'series-b' },
          { id: 'leg3', label: 'Long RF bond (+X)', sign: 1, priceAtZero: pvX, colorRole: 'series-a' },
        ],
      };
    case 'rf-bond':
      return {
        label: 'Synthetic risk-free bond',
        equationLabel: 'PV(X) = S₀ + p₀ − c₀',
        costParity: S0 + p0 - c0,
        legs: [
          { id: 'leg1', label: 'Long stock (+Sₜ)', sign: 1, priceAtZero: S0, colorRole: 'accent' },
          { id: 'leg2', label: 'Long put (+pₜ)', sign: 1, priceAtZero: p0, colorRole: 'series-a' },
          { id: 'leg3', label: 'Short call (−cₜ)', sign: -1, priceAtZero: -c0, colorRole: 'series-b' },
        ],
      };
    case 'covered-call':
    default:
      return {
        label: 'Synthetic covered call',
        equationLabel: 'S₀ − c₀ = PV(X) − p₀',
        costParity: pvX - p0,
        legs: [
          { id: 'leg1', label: 'Long RF bond (+X)', sign: 1, priceAtZero: pvX, colorRole: 'series-a' },
          { id: 'leg2', label: 'Short put (−pₜ)', sign: -1, priceAtZero: -p0, colorRole: 'series-b' },
        ],
      };
  }
}

export function computePutCallParityFirm(
  rawParams: PutCallParityFirmParams,
): PutCallParityFirmResult {
  const mode = resolveMode(rawParams.mode);
  const syntheticTarget = resolveSyntheticTarget(rawParams.syntheticTarget);

  const spotPrice = Math.max(
    1,
    finiteOr(rawParams.spotPrice, DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS.spotPrice),
  );
  const strikePrice = Math.max(
    1,
    finiteOr(rawParams.strikePrice, DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS.strikePrice),
  );
  const rawRate = finiteOr(
    rawParams.riskFreeRate,
    DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS.riskFreeRate,
  );
  const riskFreeRate = Math.max(-0.98, rawRate);
  const timeYears = Math.max(
    0.01,
    finiteOr(rawParams.timeYears, DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS.timeYears),
  );
  const callPrice = Math.max(
    0,
    finiteOr(rawParams.callPrice, DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS.callPrice),
  );
  const putPrice = Math.max(
    0,
    finiteOr(rawParams.putPrice, DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS.putPrice),
  );

  // Guard base 1 + r > 0.01 to avoid NaN/Infinity in fractional powers
  const grossBase = Math.max(0.01, 1 + riskFreeRate);
  const grossFactor = Math.pow(grossBase, timeYears);
  const discountFactor = 1 / grossFactor;

  const pvStrike = strikePrice * discountFactor;
  const forwardPrice = spotPrice * grossFactor;
  const pvForward = forwardPrice * discountFactor;

  // Standard Put-Call Parity: S0 + p0 = c0 + PV(X)
  const parityPutPrice = callPrice + pvStrike - spotPrice;
  const parityCallPrice = spotPrice + putPrice - pvStrike;

  // Put-Call Forward Parity: p0 - c0 = [X - F0(T)] * (1 + r)^(-T)
  const forwardParityPutDiff = (strikePrice - forwardPrice) * discountFactor;
  const forwardParityPutPrice = callPrice + forwardParityPutDiff;

  // Arbitrage check at t = 0
  const protectivePutCost = spotPrice + putPrice;
  const fiduciaryCallCost = callPrice + pvStrike;
  const parityGapSigned = protectivePutCost - fiduciaryCallCost;
  const arbitrageProfit = Math.abs(parityGapSigned);
  const isArbitrage = arbitrageProfit >= ARBITRAGE_EPSILON;

  let arbitrageDirection: PutCallParityFirmResult['arbitrageDirection'] = 'no-arbitrage';
  let arbitrageActionSummary = 'No-arbitrage parity holds';
  if (isArbitrage && parityGapSigned > 0) {
    arbitrageDirection = 'sell-protective-buy-fiduciary';
    arbitrageActionSummary = 'Short protective put, buy fiduciary call';
  } else if (isArbitrage && parityGapSigned < 0) {
    arbitrageDirection = 'buy-protective-sell-fiduciary';
    arbitrageActionSummary = 'Buy protective put, short fiduciary call';
  }

  // Zero-risk terminal payoff verification table across ST < X, ST = X, ST > X
  const stepWidth = Math.max(15, Math.round(strikePrice * 0.15));
  const belowST = Math.max(0, strikePrice - stepWidth);
  const aboveST = strikePrice + stepWidth;
  const arbDirSign = parityGapSigned >= 0 ? 1 : -1;

  const regimeSpecs: Array<{
    regime: ArbitrageRegimeRow['regime'];
    label: string;
    terminalPrice: number;
  }> = [
    { regime: 'below', label: `Sₜ < X (${belowST.toFixed(0)})`, terminalPrice: belowST },
    { regime: 'at', label: `Sₜ = X (${strikePrice.toFixed(0)})`, terminalPrice: strikePrice },
    { regime: 'above', label: `Sₜ > X (${aboveST.toFixed(0)})`, terminalPrice: aboveST },
  ];

  const arbitrageTable: ArbitrageRegimeRow[] = regimeSpecs.map((row) => {
    const st = row.terminalPrice;
    const cT = Math.max(0, st - strikePrice);
    const pT = Math.max(0, strikePrice - st);
    // When Protective > Fiduciary (arbDirSign = +1):
    // Short stock (-ST), Short put (-pT), Long call (+cT), Long bond (+X)
    const shortStock = -arbDirSign * st;
    const shortPut = -arbDirSign * pT;
    const longCall = arbDirSign * cT;
    const longBond = arbDirSign * strikePrice;
    const netTerminalPayoff = shortStock + shortPut + longCall + longBond;
    return {
      ...row,
      shortStock,
      shortPut,
      longCall,
      longBond,
      netTerminalPayoff: Math.abs(netTerminalPayoff) < 1e-9 ? 0 : netTerminalPayoff,
    };
  });

  // Synthetic replication metadata
  const synthMeta = buildSyntheticMeta(
    syntheticTarget,
    spotPrice,
    callPrice,
    putPrice,
    pvStrike,
  );

  // Firm value decomposition: V0 + p0 = c0 + PV(D) => V0 = c0 + PV(D) - p0
  const defaultPutValue = Math.max(0, parityPutPrice);
  const firmValueParity = callPrice + pvStrike - parityPutPrice;
  const firmValueFromMarket = callPrice + pvStrike - putPrice;
  const riskyDebtValue = pvStrike - defaultPutValue;
  const creditSpreadDiscount = defaultPutValue;

  // Build deterministic curve grid across ST (or VT)
  const anchorMax = Math.max(spotPrice, strikePrice, forwardPrice);
  const xMin = 0;
  const xMax = Math.max(100, Math.ceil((anchorMax * 1.65) / 10) * 10);
  const sampleCount = 81;

  // Ensure strikePrice is always an exact vertex so kinks render sharply
  const rawXs: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    rawXs.push(xMin + ((xMax - xMin) * i) / (sampleCount - 1));
  }
  if (strikePrice > xMin && strikePrice < xMax) {
    rawXs.push(strikePrice);
  }
  if (spotPrice > xMin && spotPrice < xMax) {
    rawXs.push(spotPrice);
  }
  rawXs.sort((a, b) => a - b);

  // Deduplicate nearly identical vertices
  const xs: number[] = [];
  for (const x of rawXs) {
    const prev = xs[xs.length - 1];
    if (prev === undefined || x - prev > 1e-6) {
      xs.push(x);
    }
  }

  const curvePoints: ParityCurvePoint[] = xs.map((st) => {
    const cT = Math.max(0, st - strikePrice);
    const pT = Math.max(0, strikePrice - st);
    const rfBondPayoff = strikePrice;
    const protectivePutPayoff = st + pT;
    const fiduciaryCallPayoff = cT + rfBondPayoff;
    const forwardPayoff = st - forwardPrice;
    const forwardFiduciaryPayoff = cT + (strikePrice - forwardPrice);
    const forwardProtectivePayoff = forwardPayoff + pT;
    const equityPayoff = Math.max(0, st - strikePrice);
    const debtPayoff = Math.min(st, strikePrice);

    let leg1Payoff = 0;
    let leg2Payoff = 0;
    let leg3Payoff = 0;
    let syntheticTargetPayoff = 0;

    switch (syntheticTarget) {
      case 'long-put':
        syntheticTargetPayoff = pT;
        leg1Payoff = cT;
        leg2Payoff = strikePrice;
        leg3Payoff = -st;
        break;
      case 'long-call':
        syntheticTargetPayoff = cT;
        leg1Payoff = st;
        leg2Payoff = pT;
        leg3Payoff = -strikePrice;
        break;
      case 'underlying':
        syntheticTargetPayoff = st;
        leg1Payoff = cT;
        leg2Payoff = -pT;
        leg3Payoff = strikePrice;
        break;
      case 'rf-bond':
        syntheticTargetPayoff = strikePrice;
        leg1Payoff = st;
        leg2Payoff = pT;
        leg3Payoff = -cT;
        break;
      case 'covered-call':
      default:
        syntheticTargetPayoff = st - cT;
        leg1Payoff = strikePrice;
        leg2Payoff = -pT;
        leg3Payoff = 0;
        break;
    }

    const syntheticReplicatingPayoff = leg1Payoff + leg2Payoff + leg3Payoff;

    return {
      terminalPrice: st,
      protectivePutPayoff,
      fiduciaryCallPayoff,
      callPayoff: cT,
      putPayoff: pT,
      rfBondPayoff,
      forwardPayoff,
      forwardFiduciaryPayoff,
      forwardProtectivePayoff,
      equityPayoff,
      debtPayoff,
      syntheticTargetPayoff,
      syntheticReplicatingPayoff,
      leg1Payoff,
      leg2Payoff,
      leg3Payoff,
    };
  });

  return {
    mode,
    syntheticTarget,
    spotPrice,
    strikePrice,
    riskFreeRate,
    timeYears,
    callPrice,
    putPrice,
    grossFactor,
    discountFactor,
    pvStrike,
    forwardPrice,
    pvForward,
    parityPutPrice,
    parityCallPrice,
    forwardParityPutDiff,
    forwardParityPutPrice,
    protectivePutCost,
    fiduciaryCallCost,
    parityGapSigned,
    arbitrageProfit,
    arbitrageDirection,
    arbitrageActionSummary,
    isArbitrage,
    arbitrageTable,
    syntheticLabel: synthMeta.label,
    syntheticEquationLabel: synthMeta.equationLabel,
    syntheticCostParity: synthMeta.costParity,
    syntheticLegs: synthMeta.legs,
    firmValueParity,
    firmValueFromMarket,
    riskyDebtValue,
    creditSpreadDiscount,
    defaultPutValue,
    xMin,
    xMax,
    curvePoints,
  };
}
