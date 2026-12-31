export interface WaccLeverageParams {
  debtWeight: number;
  preTaxDebtCost: number;
  equityCost: number;
  taxRate: number;
  sharePrice: number;
  operatingLeverage: number;
  baseSales: number;
  baseTotalCosts: number;
  salesShock: number;
  leverageMode: number; // 0 = Operating Leverage (FC+ vs FC-), 1 = Financial Leverage & ICR (A vs B)
  [key: string]: number;
}

export const DEFAULT_WACC_LEVERAGE_PARAMS: WaccLeverageParams = {
  debtWeight: 0.4,
  preTaxDebtCost: 0.04,
  equityCost: 0.1,
  taxRate: 0.23,
  sharePrice: 20,
  operatingLeverage: 50 / 70,
  baseSales: 100,
  baseTotalCosts: 70,
  salesShock: 0,
  leverageMode: 0,
};

export interface CompanyXWeightsComparison {
  sharePrice: number;
  bookDebt: number;
  bookEquity: number;
  bookTotal: number;
  bookDebtWeight: number;
  bookEquityWeight: number;
  bookWacc: number;
  sharesThousand: number;
  marketEquity: number;
  marketTotal: number;
  marketDebtWeight: number;
  marketEquityWeight: number;
  marketWacc: number;
  waccDifference: number;
}

export interface LeverageShockPoint {
  shock: number;
  sales: number;
  ebit: number;
  variableCosts: number;
  fixedCosts: number;
  netIncome: number;
  roe: number;
  icr: number | null;
}

export interface DualShockSeriesPoint {
  shock: number;
  firmFcHighRoe: number;
  firmFcLowRoe: number;
  firmARoe: number;
  firmBRoe: number;
  firmAIcr: number | null;
  firmBIcr: number | null;
  customRoe: number;
  customIcr: number | null;
  customEbit: number;
}

export interface RoeHeatmapGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface WaccLeverageOutput {
  debtWeight: number;
  equityWeight: number;
  deRatio: number;
  preTaxDebtCost: number;
  afterTaxDebtCost: number;
  equityCost: number;
  taxRate: number;
  sharePrice: number;
  operatingLeverage: number;
  baseSales: number;
  baseTotalCosts: number;
  baseFixedCosts: number;
  baseVariableCosts: number;
  baseVariableCostRatio: number;
  baseEbit: number;
  salesShock: number;
  leverageMode: 0 | 1;
  debtContribution: number;
  taxShieldSaving: number;
  equityContribution: number;
  preTaxWacc: number;
  wacc: number;
  companyX: CompanyXWeightsComparison;
  customAssets: number;
  customDebt: number;
  customEquity: number;
  customInterest: number;
  customAtShock: LeverageShockPoint;
  firmFcHighAtShock: LeverageShockPoint;
  firmFcLowAtShock: LeverageShockPoint;
  firmAAtShock: LeverageShockPoint;
  firmBAtShock: LeverageShockPoint;
  distressShock: number | null;
  firmBDistressShock: number | null;
  firmADistressShock: number | null;
  shockSeries: DualShockSeriesPoint[];
  roeHeatmapGrid: RoeHeatmapGrid2D;
}

// Reference firm constants from 2027 CFA L1 V3 LM 6 Knowledge Checks
export const COMPANY_X_DEFAULTS = {
  bookDebt: 400, // $ thousands
  bookEquity: 600, // $ thousands
  sharesThousand: 40, // 40,000 shares
} as const;

export const FIRM_FC_HIGH = {
  label: 'FirmFC+',
  fixedCosts: 50,
  totalCosts: 70,
  sales: 100,
  equity: 100,
} as const;

export const FIRM_FC_LOW = {
  label: 'FirmFC−',
  fixedCosts: 20,
  totalCosts: 70,
  sales: 100,
  equity: 100,
} as const;

export const FIRM_A = {
  label: 'Firm A',
  assets: 100,
  debt: 20,
  equity: 80,
  interest: 2,
  baseOperatingIncome: 30,
} as const;

export const FIRM_B = {
  label: 'Firm B',
  assets: 100,
  debt: 60,
  equity: 40,
  interest: 9,
  baseOperatingIncome: 30,
} as const;

const MIN_DEBT_WEIGHT = 0;
const MAX_DEBT_WEIGHT = 0.85;
const MIN_DEBT_COST = 0.01;
const MAX_DEBT_COST = 0.2;
const MIN_EQUITY_COST = 0.04;
const MAX_EQUITY_COST = 0.25;
const MIN_TAX_RATE = 0;
const MAX_TAX_RATE = 0.5;
const MIN_SHARE_PRICE = 5;
const MAX_SHARE_PRICE = 60;
const MIN_OL = 0;
const MAX_OL = 0.9;
const MIN_SALES = 50;
const MAX_SALES = 300;
const MIN_COSTS = 20;
const MAX_COSTS = 250;
const MIN_SHOCK = -0.5;
const MAX_SHOCK = 0.5;
const HEATMAP_CLAMP_MIN = -1.0;
const HEATMAP_CLAMP_MAX = 1.5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Converts a debt-to-equity ratio (D/E) into capital structure debt weight w_d = (D/E) / (1 + D/E).
 */
export function deToDebtWeight(de: number): number {
  if (!Number.isFinite(de)) {
    return de > 0 ? 1 : 0;
  }
  const safeDe = Math.max(0, de);
  return safeDe / (1 + safeDe);
}

/**
 * Converts a debt weight w_d into debt-to-equity ratio D/E = w_d / (1 - w_d).
 * Returns Infinity when w_d >= 1.
 */
export function debtWeightToDe(wd: number): number {
  if (!Number.isFinite(wd)) {
    return wd > 0 ? Number.POSITIVE_INFINITY : 0;
  }
  const safeWd = Math.max(0, wd);
  if (safeWd >= 1 - 1e-12) {
    return Number.POSITIVE_INFINITY;
  }
  return safeWd / (1 - safeWd);
}

/**
 * Pure WACC and tax-shield decomposition helper.
 */
export function computeWaccBreakdown(
  debtWeight: number,
  preTaxDebtCost: number,
  equityCost: number,
  taxRate: number,
): {
  debtWeight: number;
  equityWeight: number;
  afterTaxDebtCost: number;
  debtContribution: number;
  taxShieldSaving: number;
  equityContribution: number;
  preTaxWacc: number;
  wacc: number;
} {
  const wd = clamp(sanitizeFinite(debtWeight, DEFAULT_WACC_LEVERAGE_PARAMS.debtWeight), 0, 1);
  const we = 1 - wd;
  const rd = clamp(sanitizeFinite(preTaxDebtCost, DEFAULT_WACC_LEVERAGE_PARAMS.preTaxDebtCost), 0, 1);
  const re = clamp(sanitizeFinite(equityCost, DEFAULT_WACC_LEVERAGE_PARAMS.equityCost), 0, 1);
  const t = clamp(sanitizeFinite(taxRate, DEFAULT_WACC_LEVERAGE_PARAMS.taxRate), 0, 0.99);

  const afterTaxDebtCost = (1 - t) * rd;
  const debtContribution = afterTaxDebtCost * wd;
  const taxShieldSaving = t * rd * wd;
  const equityContribution = re * we;
  const preTaxWacc = rd * wd + re * we;
  const wacc = debtContribution + equityContribution;

  return {
    debtWeight: wd,
    equityWeight: we,
    afterTaxDebtCost,
    debtContribution,
    taxShieldSaving,
    equityContribution,
    preTaxWacc,
    wacc,
  };
}

/**
 * Company X book-value vs. market-value capital structure weight comparison
 * (2027 CFA L1 V3 LM 6, Question Set 3–4).
 */
export function computeCompanyXWeights(
  sharePrice: number,
  preTaxDebtCost: number,
  equityCost: number,
  taxRate: number,
): CompanyXWeightsComparison {
  const price = Math.max(0.01, sanitizeFinite(sharePrice, DEFAULT_WACC_LEVERAGE_PARAMS.sharePrice));
  const { bookDebt, bookEquity, sharesThousand } = COMPANY_X_DEFAULTS;
  const bookTotal = bookDebt + bookEquity;
  const bookDebtWeight = bookDebt / bookTotal;
  const bookEquityWeight = bookEquity / bookTotal;

  const marketEquity = sharesThousand * price;
  const marketTotal = bookDebt + marketEquity;
  const marketDebtWeight = bookDebt / marketTotal;
  const marketEquityWeight = marketEquity / marketTotal;

  const bookWacc = computeWaccBreakdown(bookDebtWeight, preTaxDebtCost, equityCost, taxRate).wacc;
  const marketWacc = computeWaccBreakdown(marketDebtWeight, preTaxDebtCost, equityCost, taxRate).wacc;

  return {
    sharePrice: price,
    bookDebt,
    bookEquity,
    bookTotal,
    bookDebtWeight,
    bookEquityWeight,
    bookWacc,
    sharesThousand,
    marketEquity,
    marketTotal,
    marketDebtWeight,
    marketEquityWeight,
    marketWacc,
    waccDifference: marketWacc - bookWacc,
  };
}

/**
 * Evaluates pre-tax operating income, ROE, and ICR at a given sales shock under
 * operating leverage OL = fixedCosts / totalCosts and optional debt service.
 */
export function computeOperatingLeveragePoint(
  salesShock: number,
  operatingLeverage: number,
  baseSales: number,
  baseTotalCosts: number,
  equity: number,
  interestExpense = 0,
): LeverageShockPoint {
  const shock = sanitizeFinite(salesShock, 0);
  const ol = clamp(sanitizeFinite(operatingLeverage, 0), 0, 1);
  const sales0 = Math.max(1e-6, sanitizeFinite(baseSales, 100));
  const tc0 = Math.max(0, sanitizeFinite(baseTotalCosts, 70));
  const eq = sanitizeFinite(equity, 100);
  const interest = Math.max(0, sanitizeFinite(interestExpense, 0));

  const fixedCosts = ol * tc0;
  const variableCostRatio = ((1 - ol) * tc0) / sales0;
  const sales = sales0 * (1 + shock);
  const variableCosts = variableCostRatio * sales;
  const ebit = sales - variableCosts - fixedCosts;
  const netIncome = ebit - interest;
  const roe = eq > 1e-9 ? netIncome / eq : 0;
  const icr = interest > 1e-9 ? ebit / interest : null;

  return {
    shock,
    sales,
    ebit,
    variableCosts,
    fixedCosts,
    netIncome,
    roe,
    icr,
  };
}

/**
 * Evaluates pre-tax ROE and Interest Coverage Ratio (ICR = EBIT / Interest)
 * for a given operating-income shock. Guards Interest = 0 by returning icr: null.
 */
export function computeFinancialLeveragePoint(
  oiShock: number,
  equity: number,
  interestExpense: number,
  baseOperatingIncome: number,
): LeverageShockPoint {
  const shock = sanitizeFinite(oiShock, 0);
  const eq = sanitizeFinite(equity, 100);
  const interest = Math.max(0, sanitizeFinite(interestExpense, 0));
  const baseOi = sanitizeFinite(baseOperatingIncome, 30);

  const ebit = baseOi * (1 + shock);
  const netIncome = ebit - interest;
  const roe = eq > 1e-9 ? netIncome / eq : 0;
  const icr = interest > 1e-9 ? ebit / interest : null;

  return {
    shock,
    sales: baseOi * (1 + shock),
    ebit,
    variableCosts: 0,
    fixedCosts: 0,
    netIncome,
    roe,
    icr,
  };
}

let cachedRoeHeatmapGrid: { key: string; grid: RoeHeatmapGrid2D } | null = null;

/**
 * Builds a deterministic 2D sensitivity grid of pre-tax ROE over
 * salesShock in [-0.50, +0.50] (x-axis) and debtWeight in [0.00, 0.85] (y-axis).
 */
export function computeRoeHeatmapGrid(
  params: Pick<
    WaccLeverageParams,
    'operatingLeverage' | 'baseSales' | 'baseTotalCosts' | 'preTaxDebtCost'
  >,
  gridCols = 25,
  gridRows = 21,
): RoeHeatmapGrid2D {
  const cols = Math.max(2, Math.round(sanitizeFinite(gridCols, 25)));
  const rows = Math.max(2, Math.round(sanitizeFinite(gridRows, 21)));
  const ol = clamp(
    sanitizeFinite(params.operatingLeverage, DEFAULT_WACC_LEVERAGE_PARAMS.operatingLeverage),
    MIN_OL,
    MAX_OL,
  );
  const sales0 = clamp(
    sanitizeFinite(params.baseSales, DEFAULT_WACC_LEVERAGE_PARAMS.baseSales),
    MIN_SALES,
    MAX_SALES,
  );
  const tc0 = clamp(
    sanitizeFinite(params.baseTotalCosts, DEFAULT_WACC_LEVERAGE_PARAMS.baseTotalCosts),
    MIN_COSTS,
    MAX_COSTS,
  );
  const rd = clamp(
    sanitizeFinite(params.preTaxDebtCost, DEFAULT_WACC_LEVERAGE_PARAMS.preTaxDebtCost),
    MIN_DEBT_COST,
    MAX_DEBT_COST,
  );
  const cacheKey = `${ol}|${sales0}|${tc0}|${rd}|${cols}|${rows}`;
  if (cachedRoeHeatmapGrid && cachedRoeHeatmapGrid.key === cacheKey) {
    return cachedRoeHeatmapGrid.grid;
  }

  const xValues: number[] = [];
  const yValues: number[] = [];

  for (let i = 0; i < cols; i++) {
    xValues.push(MIN_SHOCK + ((MAX_SHOCK - MIN_SHOCK) * i) / (cols - 1));
  }
  for (let j = 0; j < rows; j++) {
    yValues.push(MIN_DEBT_WEIGHT + ((MAX_DEBT_WEIGHT - MIN_DEBT_WEIGHT) * j) / (rows - 1));
  }

  let rawMin = Number.POSITIVE_INFINITY;
  let rawMax = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < rows; yIdx++) {
    const wd = yValues[yIdx]!;
    const debt = wd * sales0;
    const equity = (1 - wd) * sales0;
    const interest = debt * rd;
    const row: Array<number | null> = [];

    for (let xIdx = 0; xIdx < cols; xIdx++) {
      const shock = xValues[xIdx]!;
      const pt = computeOperatingLeveragePoint(shock, ol, sales0, tc0, equity, interest);
      const val = Number.isFinite(pt.roe) ? pt.roe : null;
      if (val !== null) {
        if (val < rawMin) rawMin = val;
        if (val > rawMax) rawMax = val;
      }
      row.push(val);
    }
    values.push(row);
  }

  const minVal = Number.isFinite(rawMin)
    ? Math.max(HEATMAP_CLAMP_MIN, rawMin)
    : HEATMAP_CLAMP_MIN;
  const clampedMaxVal = Number.isFinite(rawMax)
    ? Math.min(HEATMAP_CLAMP_MAX, Math.max(minVal + 0.1, rawMax))
    : HEATMAP_CLAMP_MAX;

  const grid: RoeHeatmapGrid2D = {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
  cachedRoeHeatmapGrid = { key: cacheKey, grid };
  return grid;
}

/**
 * Pure deterministic WACC, Operating Leverage & Financial Leverage engine
 * aligned with 2027 CFA Level I Volume 3, Learning Module 6: Capital Structure.
 */
export function computeWaccLeverage(params: WaccLeverageParams): WaccLeverageOutput {
  const debtWeight = clamp(
    sanitizeFinite(params.debtWeight, DEFAULT_WACC_LEVERAGE_PARAMS.debtWeight),
    MIN_DEBT_WEIGHT,
    MAX_DEBT_WEIGHT,
  );
  const preTaxDebtCost = clamp(
    sanitizeFinite(params.preTaxDebtCost, DEFAULT_WACC_LEVERAGE_PARAMS.preTaxDebtCost),
    MIN_DEBT_COST,
    MAX_DEBT_COST,
  );
  const equityCost = clamp(
    sanitizeFinite(params.equityCost, DEFAULT_WACC_LEVERAGE_PARAMS.equityCost),
    MIN_EQUITY_COST,
    MAX_EQUITY_COST,
  );
  const taxRate = clamp(
    sanitizeFinite(params.taxRate, DEFAULT_WACC_LEVERAGE_PARAMS.taxRate),
    MIN_TAX_RATE,
    MAX_TAX_RATE,
  );
  const sharePrice = clamp(
    sanitizeFinite(params.sharePrice, DEFAULT_WACC_LEVERAGE_PARAMS.sharePrice),
    MIN_SHARE_PRICE,
    MAX_SHARE_PRICE,
  );
  const operatingLeverage = clamp(
    sanitizeFinite(params.operatingLeverage, DEFAULT_WACC_LEVERAGE_PARAMS.operatingLeverage),
    MIN_OL,
    MAX_OL,
  );
  const baseSales = clamp(
    sanitizeFinite(params.baseSales, DEFAULT_WACC_LEVERAGE_PARAMS.baseSales),
    MIN_SALES,
    MAX_SALES,
  );
  const baseTotalCosts = clamp(
    sanitizeFinite(params.baseTotalCosts, DEFAULT_WACC_LEVERAGE_PARAMS.baseTotalCosts),
    MIN_COSTS,
    MAX_COSTS,
  );
  const salesShock = clamp(
    sanitizeFinite(params.salesShock, DEFAULT_WACC_LEVERAGE_PARAMS.salesShock),
    MIN_SHOCK,
    MAX_SHOCK,
  );
  const leverageMode: 0 | 1 =
    Math.round(sanitizeFinite(params.leverageMode, DEFAULT_WACC_LEVERAGE_PARAMS.leverageMode)) === 1
      ? 1
      : 0;

  const waccParts = computeWaccBreakdown(debtWeight, preTaxDebtCost, equityCost, taxRate);
  const deRatio = debtWeightToDe(debtWeight);
  const companyX = computeCompanyXWeights(sharePrice, preTaxDebtCost, equityCost, taxRate);

  const baseFixedCosts = operatingLeverage * baseTotalCosts;
  const baseVariableCosts = (1 - operatingLeverage) * baseTotalCosts;
  const baseVariableCostRatio = baseVariableCosts / baseSales;
  const baseEbit = baseSales - baseTotalCosts;

  // Custom firm uses assets = baseSales (matches $100 asset scale in LM 6 Knowledge Checks)
  const customAssets = baseSales;
  const customDebt = debtWeight * customAssets;
  const customEquity = (1 - debtWeight) * customAssets;
  const customInterest = customDebt * preTaxDebtCost;

  const customAtShock = computeOperatingLeveragePoint(
    salesShock,
    operatingLeverage,
    baseSales,
    baseTotalCosts,
    customEquity,
    customInterest,
  );

  const firmFcHighAtShock = computeOperatingLeveragePoint(
    salesShock,
    FIRM_FC_HIGH.fixedCosts / FIRM_FC_HIGH.totalCosts,
    FIRM_FC_HIGH.sales,
    FIRM_FC_HIGH.totalCosts,
    FIRM_FC_HIGH.equity,
    0,
  );

  const firmFcLowAtShock = computeOperatingLeveragePoint(
    salesShock,
    FIRM_FC_LOW.fixedCosts / FIRM_FC_LOW.totalCosts,
    FIRM_FC_LOW.sales,
    FIRM_FC_LOW.totalCosts,
    FIRM_FC_LOW.equity,
    0,
  );

  const firmAAtShock = computeFinancialLeveragePoint(
    salesShock,
    FIRM_A.equity,
    FIRM_A.interest,
    FIRM_A.baseOperatingIncome,
  );

  const firmBAtShock = computeFinancialLeveragePoint(
    salesShock,
    FIRM_B.equity,
    FIRM_B.interest,
    FIRM_B.baseOperatingIncome,
  );

  // Sales shock at which EBIT = interest (ICR = 1.0x)
  const contributionMargin = baseSales - baseVariableCosts;
  const distressShock =
    customInterest > 1e-9 && contributionMargin > 1e-9
      ? (baseFixedCosts + customInterest) / contributionMargin - 1
      : null;

  const firmADistressShock = FIRM_A.interest / FIRM_A.baseOperatingIncome - 1;
  const firmBDistressShock = FIRM_B.interest / FIRM_B.baseOperatingIncome - 1;

  // Deterministic 41-point shock sweep across [-50%, +50%] (step 2.5%)
  const sweepCount = 41;
  const shockSeries: DualShockSeriesPoint[] = [];
  for (let i = 0; i < sweepCount; i++) {
    const s = MIN_SHOCK + ((MAX_SHOCK - MIN_SHOCK) * i) / (sweepCount - 1);
    const highPt = computeOperatingLeveragePoint(
      s,
      FIRM_FC_HIGH.fixedCosts / FIRM_FC_HIGH.totalCosts,
      FIRM_FC_HIGH.sales,
      FIRM_FC_HIGH.totalCosts,
      FIRM_FC_HIGH.equity,
      0,
    );
    const lowPt = computeOperatingLeveragePoint(
      s,
      FIRM_FC_LOW.fixedCosts / FIRM_FC_LOW.totalCosts,
      FIRM_FC_LOW.sales,
      FIRM_FC_LOW.totalCosts,
      FIRM_FC_LOW.equity,
      0,
    );
    const aPt = computeFinancialLeveragePoint(
      s,
      FIRM_A.equity,
      FIRM_A.interest,
      FIRM_A.baseOperatingIncome,
    );
    const bPt = computeFinancialLeveragePoint(
      s,
      FIRM_B.equity,
      FIRM_B.interest,
      FIRM_B.baseOperatingIncome,
    );
    const cPt = computeOperatingLeveragePoint(
      s,
      operatingLeverage,
      baseSales,
      baseTotalCosts,
      customEquity,
      customInterest,
    );

    shockSeries.push({
      shock: s,
      firmFcHighRoe: highPt.roe,
      firmFcLowRoe: lowPt.roe,
      firmARoe: aPt.roe,
      firmBRoe: bPt.roe,
      firmAIcr: aPt.icr,
      firmBIcr: bPt.icr,
      customRoe: cPt.roe,
      customIcr: cPt.icr,
      customEbit: cPt.ebit,
    });
  }

  return {
    debtWeight: waccParts.debtWeight,
    equityWeight: waccParts.equityWeight,
    deRatio,
    preTaxDebtCost,
    afterTaxDebtCost: waccParts.afterTaxDebtCost,
    equityCost,
    taxRate,
    sharePrice,
    operatingLeverage,
    baseSales,
    baseTotalCosts,
    baseFixedCosts,
    baseVariableCosts,
    baseVariableCostRatio,
    baseEbit,
    salesShock,
    leverageMode,
    debtContribution: waccParts.debtContribution,
    taxShieldSaving: waccParts.taxShieldSaving,
    equityContribution: waccParts.equityContribution,
    preTaxWacc: waccParts.preTaxWacc,
    wacc: waccParts.wacc,
    companyX,
    customAssets,
    customDebt,
    customEquity,
    customInterest,
    customAtShock,
    firmFcHighAtShock,
    firmFcLowAtShock,
    firmAAtShock,
    firmBAtShock,
    distressShock,
    firmBDistressShock,
    firmADistressShock,
    shockSeries,
    roeHeatmapGrid: computeRoeHeatmapGrid({
      operatingLeverage,
      baseSales,
      baseTotalCosts,
      preTaxDebtCost,
    }),
  };
}
