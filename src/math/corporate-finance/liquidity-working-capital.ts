/**
 * Pure math engine for CFA Level I (2027) Volume 3, Learning Module 4:
 * Working Capital and Liquidity.
 *
 * Covers:
 * - Total Working Capital (Eq. 2) & Net Working Capital (Eq. 3)
 * - Free Cash Flow (Eq. 5) helper: FCF = CFO - CapEx
 * - Current, Quick, and Cash Liquidity Ratios (Eqs. 6-8)
 * - Operating vs. Financing Working Capital decomposition & NWC / Sales
 * - Crisis asset liquidation haircut & net proceeds waterfall (Example 3)
 *
 * Zero React, DOM, window, or Next.js imports.
 */

export interface LiquidityWorkingCapitalParams {
  [key: string]: number;
  /** 0 = Liquidity Ratios & WC Bridge, 1 = Crisis Liquidation Waterfall */
  viewModeTab: number;
  /** Cash on hand */
  cash: number;
  /** Short-term marketable securities */
  marketableSecurities: number;
  /** Accounts receivable */
  receivables: number;
  /** Inventory */
  inventory: number;
  /** Prepaid expenses & other operating current assets */
  prepaids: number;
  /** Accounts payable */
  accountsPayable: number;
  /** Accrued expenses & other operating current liabilities */
  accruedExpenses: number;
  /** Short-term and current portion of long-term debt */
  shortTermDebt: number;
  /** Annual sales used to scale Net Working Capital (NWC / Sales) */
  annualSales: number;
  /** Cash flow from operations (used by FCF helper & optional summary) */
  cfo: number;
  /** Capital expenditures / investments in long-term assets */
  capex: number;
  /** Crisis liquidation haircut for marketable securities (decimal, 0..0.5) */
  haircutSecurities: number;
  /** Crisis liquidation haircut for inventories & receivables (decimal, 0..0.5) */
  haircutWorkingAssets: number;
  /** Crisis liquidation haircut for real estate (decimal, 0..0.5) */
  haircutRealEstate: number;
  /** Crisis liquidation haircut for subsidiary sale (decimal, 0..0.5) */
  haircutSubsidiary: number;
}

/**
 * Default parameters mirror Licht Vernieuwend N.V. 20X2 (Exhibit 6 & Knowledge Check)
 * paired with Keown Corporation crisis liquidation haircuts (Example 3).
 */
export const DEFAULT_LIQUIDITY_WC_PARAMS: LiquidityWorkingCapitalParams = {
  viewModeTab: 0,
  cash: 40,
  marketableSecurities: 70,
  receivables: 85,
  inventory: 130,
  prepaids: 10,
  accountsPayable: 130,
  accruedExpenses: 30,
  shortTermDebt: 60,
  annualSales: 1000,
  cfo: 1400,
  capex: 800,
  haircutSecurities: 0.0,
  haircutWorkingAssets: 0.1,
  haircutRealEstate: 0.15,
  haircutSubsidiary: 0.2,
};

export interface LiquidationAssetInput {
  id: string;
  label: string;
  shortLabel: string;
  fairValue: number;
  haircut: number;
  baseLiquidityOrder: number;
}

export interface LiquidationAssetOutput {
  id: string;
  label: string;
  shortLabel: string;
  fairValue: number;
  haircut: number;
  liquidationCost: number;
  netProceeds: number;
  baseLiquidityOrder: number;
  /** Top of waterfall step before this asset's haircut */
  stepStart: number;
  /** Bottom of waterfall step after this asset's haircut */
  stepEnd: number;
}

export interface CrisisLiquidationSummary {
  items: LiquidationAssetOutput[];
  totalFairValue: number;
  totalLiquidationCost: number;
  totalNetProceeds: number;
  overallHaircutPct: number;
}

export interface LiquidityWorkingCapitalOutput {
  viewModeTab: number;
  // Sanitized inputs
  cash: number;
  marketableSecurities: number;
  receivables: number;
  inventory: number;
  prepaids: number;
  accountsPayable: number;
  accruedExpenses: number;
  shortTermDebt: number;
  annualSales: number;
  cfo: number;
  capex: number;
  // Aggregates
  cashAndSecurities: number;
  quickAssets: number;
  operatingCurrentAssets: number;
  operatingCurrentLiabilities: number;
  currentAssets: number;
  currentLiabilities: number;
  hasZeroLiabilities: boolean;
  // Working capital decomposition
  totalWorkingCapital: number;
  netWorkingCapital: number;
  netFinancingBalance: number;
  nwcToSales: number;
  fcf: number;
  // Liquidity ratios
  cashRatio: number;
  quickRatio: number;
  currentRatio: number;
  // Ratio stack components (normalized by currentLiabilities)
  cashRatioComponent: number;
  receivablesRatioComponent: number;
  illiquidRatioComponent: number;
  // Crisis liquidation waterfall
  liquidation: CrisisLiquidationSummary;
  // Convenience top-level flags
  isCurrentSolvent: boolean;
  isQuickSolvent: boolean;
  isCashSolvent: boolean;
}

const MIN_CL_GUARD = 1e-6;
const MIN_SALES_GUARD = 1;

function sanitizeNonNegative(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, value);
}

function sanitizeFinite(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return value;
}

function sanitizeHaircut(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(0.95, Math.max(0, value));
}

/**
 * Free Cash Flow helper (Eq. 5, Vol. 3 LM 4):
 * FCF = Cash flows from operations - Investments in long-term assets.
 */
export function computeFcf(cfo: number, capex: number): number {
  const safeCfo = sanitizeFinite(cfo, 0);
  const safeCapex = sanitizeFinite(capex, 0);
  return safeCfo - safeCapex;
}

/**
 * Computes per-asset liquidation costs, net proceeds, and waterfall step coordinates
 * sorted from most liquid (lowest haircut) to least liquid (highest haircut).
 */
export function computeCrisisLiquidation(
  assets: LiquidationAssetInput[],
): CrisisLiquidationSummary {
  const normalized = assets.map((asset) => {
    const fairValue = sanitizeNonNegative(asset.fairValue, 0);
    const haircut = sanitizeHaircut(asset.haircut, 0);
    const liquidationCost = fairValue * haircut;
    const netProceeds = fairValue * (1 - haircut);
    return {
      ...asset,
      fairValue,
      haircut,
      liquidationCost,
      netProceeds,
    };
  });

  // Sort most-to-least liquid by haircut ascending, breaking ties deterministically.
  normalized.sort((a, b) => {
    if (Math.abs(a.haircut - b.haircut) > 1e-9) {
      return a.haircut - b.haircut;
    }
    return a.baseLiquidityOrder - b.baseLiquidityOrder;
  });

  const totalFairValue = normalized.reduce((sum, item) => sum + item.fairValue, 0);
  const totalLiquidationCost = normalized.reduce(
    (sum, item) => sum + item.liquidationCost,
    0,
  );
  const totalNetProceeds = normalized.reduce(
    (sum, item) => sum + item.netProceeds,
    0,
  );

  let runningBalance = totalFairValue;
  const items: LiquidationAssetOutput[] = normalized.map((item) => {
    const stepStart = runningBalance;
    const stepEnd = Math.max(0, runningBalance - item.liquidationCost);
    runningBalance = stepEnd;
    return {
      id: item.id,
      label: item.label,
      shortLabel: item.shortLabel,
      fairValue: item.fairValue,
      haircut: item.haircut,
      liquidationCost: item.liquidationCost,
      netProceeds: item.netProceeds,
      baseLiquidityOrder: item.baseLiquidityOrder,
      stepStart,
      stepEnd,
    };
  });

  const overallHaircutPct =
    totalFairValue > MIN_CL_GUARD ? totalLiquidationCost / totalFairValue : 0;

  return {
    items,
    totalFairValue,
    totalLiquidationCost,
    totalNetProceeds,
    overallHaircutPct,
  };
}

/** Fixed fair-value schedule from Example 3 — Keown Corporation (CAD millions). */
export const KEOWN_LIQUIDATION_FAIR_VALUES = {
  securities: 10,
  workingAssets: 20,
  realEstate: 50,
  subsidiary: 30,
} as const;

export function computeLiquidityWorkingCapital(
  params: LiquidityWorkingCapitalParams,
): LiquidityWorkingCapitalOutput {
  const viewModeTab = params.viewModeTab === 1 ? 1 : 0;

  const cash = sanitizeNonNegative(params.cash, DEFAULT_LIQUIDITY_WC_PARAMS.cash);
  const marketableSecurities = sanitizeNonNegative(
    params.marketableSecurities,
    DEFAULT_LIQUIDITY_WC_PARAMS.marketableSecurities,
  );
  const receivables = sanitizeNonNegative(
    params.receivables,
    DEFAULT_LIQUIDITY_WC_PARAMS.receivables,
  );
  const inventory = sanitizeNonNegative(
    params.inventory,
    DEFAULT_LIQUIDITY_WC_PARAMS.inventory,
  );
  const prepaids = sanitizeNonNegative(
    params.prepaids,
    DEFAULT_LIQUIDITY_WC_PARAMS.prepaids,
  );
  const accountsPayable = sanitizeNonNegative(
    params.accountsPayable,
    DEFAULT_LIQUIDITY_WC_PARAMS.accountsPayable,
  );
  const accruedExpenses = sanitizeNonNegative(
    params.accruedExpenses,
    DEFAULT_LIQUIDITY_WC_PARAMS.accruedExpenses,
  );
  const shortTermDebt = sanitizeNonNegative(
    params.shortTermDebt,
    DEFAULT_LIQUIDITY_WC_PARAMS.shortTermDebt,
  );
  const annualSales = Math.max(
    MIN_SALES_GUARD,
    sanitizeNonNegative(params.annualSales, DEFAULT_LIQUIDITY_WC_PARAMS.annualSales),
  );
  const cfo = sanitizeFinite(params.cfo, DEFAULT_LIQUIDITY_WC_PARAMS.cfo);
  const capex = sanitizeFinite(params.capex, DEFAULT_LIQUIDITY_WC_PARAMS.capex);

  const haircutSecurities = sanitizeHaircut(
    params.haircutSecurities,
    DEFAULT_LIQUIDITY_WC_PARAMS.haircutSecurities,
  );
  const haircutWorkingAssets = sanitizeHaircut(
    params.haircutWorkingAssets,
    DEFAULT_LIQUIDITY_WC_PARAMS.haircutWorkingAssets,
  );
  const haircutRealEstate = sanitizeHaircut(
    params.haircutRealEstate,
    DEFAULT_LIQUIDITY_WC_PARAMS.haircutRealEstate,
  );
  const haircutSubsidiary = sanitizeHaircut(
    params.haircutSubsidiary,
    DEFAULT_LIQUIDITY_WC_PARAMS.haircutSubsidiary,
  );

  const cashAndSecurities = cash + marketableSecurities;
  const quickAssets = cashAndSecurities + receivables;
  const currentAssets = quickAssets + inventory + prepaids;
  const currentLiabilities = accountsPayable + accruedExpenses + shortTermDebt;
  const hasZeroLiabilities = currentLiabilities < MIN_CL_GUARD;
  const clSafe = Math.max(MIN_CL_GUARD, currentLiabilities);

  // Operating vs financing decomposition: Total WC = Net WC + (Cash + MS - ST Debt)
  const operatingCurrentAssets = currentAssets - cash - marketableSecurities;
  const operatingCurrentLiabilities = currentLiabilities - shortTermDebt;
  const totalWorkingCapital = currentAssets - currentLiabilities;
  const netWorkingCapital = operatingCurrentAssets - operatingCurrentLiabilities;
  const netFinancingBalance = cashAndSecurities - shortTermDebt;
  const nwcToSales = netWorkingCapital / annualSales;
  const fcf = computeFcf(cfo, capex);

  const cashRatio = hasZeroLiabilities ? 0 : cashAndSecurities / clSafe;
  const quickRatio = hasZeroLiabilities ? 0 : quickAssets / clSafe;
  const currentRatio = hasZeroLiabilities ? 0 : currentAssets / clSafe;

  const cashRatioComponent = cashRatio;
  const receivablesRatioComponent = hasZeroLiabilities ? 0 : receivables / clSafe;
  const illiquidRatioComponent = hasZeroLiabilities
    ? 0
    : (inventory + prepaids) / clSafe;

  const liquidation = computeCrisisLiquidation([
    {
      id: 'securities',
      label: 'Marketable securities',
      shortLabel: 'Mkt. sec.',
      fairValue: KEOWN_LIQUIDATION_FAIR_VALUES.securities,
      haircut: haircutSecurities,
      baseLiquidityOrder: 0,
    },
    {
      id: 'working-assets',
      label: 'Inventories & receivables',
      shortLabel: 'Inv. & AR',
      fairValue: KEOWN_LIQUIDATION_FAIR_VALUES.workingAssets,
      haircut: haircutWorkingAssets,
      baseLiquidityOrder: 1,
    },
    {
      id: 'real-estate',
      label: 'Real estate',
      shortLabel: 'Real estate',
      fairValue: KEOWN_LIQUIDATION_FAIR_VALUES.realEstate,
      haircut: haircutRealEstate,
      baseLiquidityOrder: 2,
    },
    {
      id: 'subsidiary',
      label: 'Subsidiary',
      shortLabel: 'Subsidiary',
      fairValue: KEOWN_LIQUIDATION_FAIR_VALUES.subsidiary,
      haircut: haircutSubsidiary,
      baseLiquidityOrder: 3,
    },
  ]);

  return {
    viewModeTab,
    cash,
    marketableSecurities,
    receivables,
    inventory,
    prepaids,
    accountsPayable,
    accruedExpenses,
    shortTermDebt,
    annualSales,
    cfo,
    capex,
    cashAndSecurities,
    quickAssets,
    operatingCurrentAssets,
    operatingCurrentLiabilities,
    currentAssets,
    currentLiabilities,
    hasZeroLiabilities,
    totalWorkingCapital,
    netWorkingCapital,
    netFinancingBalance,
    nwcToSales,
    fcf,
    cashRatio,
    quickRatio,
    currentRatio,
    cashRatioComponent,
    receivablesRatioComponent,
    illiquidRatioComponent,
    liquidation,
    isCurrentSolvent: !hasZeroLiabilities && currentRatio >= 1,
    isQuickSolvent: !hasZeroLiabilities && quickRatio >= 1,
    isCashSolvent: !hasZeroLiabilities && cashRatio >= 1,
  };
}
