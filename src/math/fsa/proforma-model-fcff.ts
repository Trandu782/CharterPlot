/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis, Learning Module 12:
 * Introduction to Financial Statement Modeling.
 *
 * Pure TypeScript math engine (zero React/DOM imports) implementing:
 * 1. Coupled 3-Statement Pro Forma Forecast & FCFF Model (Rémy Cointreau Group,
 *    Exhibits 3–15, FY21 historical -> FY22E–FY24E forecast) with strict accounting
 *    identity preservation: Assets_t === Liabilities_t + Equity_t (< 1e-6 every year).
 * 2. Scenario Fan Comparator (Base Case vs. Alternative Scenario 1 vs. Alternative
 *    Scenario 2) illustrating the Year-1 working-capital cash release paradox.
 * 3. Cyclical Normalized Revenue via OLS Linear Trend (Continental AG 2011–2024E,
 *    Exhibits 33–34), correcting the source-table 2018 sign erratum (+6.5% true vs. -6.6% typo).
 * 4. 2D Sensitivity Grid over (Organic Growth × Annual Gross Margin Shift bps)
 *    mapping cumulative 3-year FCFF (FY22E–FY24E).
 */

export interface ProformaModelParams {
  [key: string]: number;
  /** 0 = Rémy Cointreau 3-Statement Pro Forma + FCFF, 1 = Continental AG Normalized Revenue OLS */
  mode: number;
  /** 0 = Base Case (Days-Driven), 1 = Alt 1 (Slow Growth · 86% WC), 2 = Alt 2 (Flat Margin · 90% WC) */
  scenarioPreset: number;
  /** Annual volume growth g_v (decimal, e.g. 0.06 = 6.0%) */
  volumeGrowth: number;
  /** Annual price/mix growth g_p (decimal, e.g. 0.04 = 4.0%) */
  priceMixGrowth: number;
  /** Annual gross margin shift in basis points (e.g. +100 bps/yr in Base Case) */
  annualGmShiftBps: number;
  /** Annual change in inventory days on hand (days/yr, e.g. -150 days/yr in Base Case) */
  dohAnnualChange: number;
  /** Capital expenditures as a share of sales (decimal, e.g. 0.05 = 5.0%) */
  capexPctSales: number;
  /** D&A as a share of prior-year net fixed assets (decimal, e.g. 0.042 = 4.2%) */
  daPctPriorFa: number;
  /** Effective corporate income tax rate (decimal, e.g. 0.32 = 32%) */
  taxRate: number;
  /** Annual dividends paid in EUR millions (default 10) */
  dividends: number;
  /** Interest rate on beginning gross debt (decimal, e.g. 0.017 = 1.7%) */
  debtInterestRate: number;
}

export const DEFAULT_PROFORMA_MODEL_PARAMS: ProformaModelParams = {
  mode: 0,
  scenarioPreset: 0,
  volumeGrowth: 0.06,
  priceMixGrowth: 0.04,
  annualGmShiftBps: 100,
  dohAnnualChange: -150,
  capexPctSales: 0.05,
  daPctPriorFa: 0.042,
  taxRate: 0.32,
  dividends: 10,
  debtInterestRate: 0.017,
};

export type RemyScenarioKey = 'base' | 'alt-1' | 'alt-2';

export interface RemyYearStatement {
  year: 'FY21' | 'FY22E' | 'FY23E' | 'FY24E';
  yearIndex: number;
  isForecast: boolean;
  // Income statement (EUR M)
  cognacSales: number;
  otherSales: number;
  sales: number;
  cognacOrganicGrowth: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  distributionCosts: number;
  adminExpenses: number;
  ebit: number;
  ebitMargin: number;
  interestExpense: number;
  ebt: number;
  incomeTax: number;
  netIncome: number;
  epsDiluted: number;
  // Cash flow statement & FCFF (EUR M)
  da: number;
  sbc: number;
  deltaWcCf: number;
  cfo: number;
  capex: number;
  cfi: number;
  dividends: number;
  cff: number;
  netCashChange: number;
  afterTaxEbit: number;
  fcff: number;
  // Balance sheet (EUR M)
  cash: number;
  accountsReceivable: number;
  inventories: number;
  otherCurrentAssets: number;
  totalCurrentAssets: number;
  netFixedAssets: number;
  associates: number;
  otherNonCurrentAssets: number;
  totalAssets: number;
  shortTermDebt: number;
  accountsPayable: number;
  otherCurrentLiabilities: number;
  totalCurrentLiabilities: number;
  longTermDebt: number;
  otherNonCurrentLiabilities: number;
  commonEquity: number;
  nci: number;
  totalLiabilitiesAndEquity: number;
  /** Exact accounting identity residual: Total Assets - (Liabilities + Equity) */
  balanceSheetCheck: number;
  // Working capital metrics
  nwc: number;
  nwcPctSales: number;
  doh: number;
  dso: number;
  dpo: number;
}

export interface RemyScenarioResult {
  key: RemyScenarioKey;
  label: string;
  years: RemyYearStatement[];
  cumulative3YrFcff: number;
  cumulativeDeltaWcCf: number;
  maxBalanceSheetError: number;
  isBalanced: boolean;
  dohFloorApplied: boolean;
}

export interface NormalizedRevenuePoint {
  year: number;
  label: string;
  t: number;
  isForecast: boolean;
  actualRevenue: number | null;
  normalizedRevenue: number;
  deviationPct: number | null;
}

export interface NormalizedRevenueOlsResult {
  company: string;
  currencyUnit: string;
  alpha: number;
  beta: number;
  rSquared: number;
  historicalMean: number;
  points: NormalizedRevenuePoint[];
  deviation2018TruePct: number;
  deviation2020TroughPct: number;
  normalized2024E: number;
}

export interface ProformaFcffGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface ProformaModelOutput {
  mode: 0 | 1;
  scenarioPreset: 0 | 1 | 2;
  organicGrowth: number;
  activeScenario: RemyScenarioResult;
  referenceScenarios: {
    base: RemyScenarioResult;
    alt1: RemyScenarioResult;
    alt2: RemyScenarioResult;
  };
  normalizedRevenue: NormalizedRevenueOlsResult;
  // Convenience KPIs
  fy22Fcff: number;
  fy23Fcff: number;
  fy24Fcff: number;
  cumulative3YrFcff: number;
  fy24Sales: number;
  fy24Ebit: number;
  fy24EbitMargin: number;
  fy24NetIncome: number;
  fy24Nwc: number;
  fy24NwcPctSales: number;
  fy24EndCash: number;
  cumulativeDeltaWcCf: number;
  maxBalanceSheetError: number;
  isBalanced: boolean;
  dohFloorApplied: boolean;
}

// Minimum inventory days on hand guard (prevents negative DOH / negative inventory)
export const MIN_DOH_FLOOR = 30;

// Historical FY21 Rémy Cointreau Group baseline (EUR M, Exhibits 4, 6, 8, 10–14)
// Unrounded decimals preserve exact FY21 Assets === Liabilities + Equity (2,781.0 === 2,781.0).
const FY21_BASE = {
  cognacSales: 735.3,
  otherSales: 274.7, // Liqueurs & Spirits (248.2) + Partner Brands (26.5)
  sales: 1010.0,
  cogs: 330.2,
  gm: 0.6731,
  distPct: 0.338,
  admin: 102.6,
  ebit: 235.8,
  interestExpense: 12.1,
  otherFinExp: 3.0,
  ebt: 220.7,
  incomeTax: 77.7,
  assocIncome: 1.0,
  netIncome: 144.0,
  dilutedShares: 52.6,
  da: 34.0,
  sbcHistorical: 2.0,
  sbcForecast: 2.4, // Reconciles Exhibit 13 equity & cash progression cleanly while rounding to 2 in Ex. 12
  deltaWcCf: -13.0,
  cfo: 177.0,
  capex: 54.0,
  cfi: 8.0,
  dividends: 10.0,
  cff: -253.0,
  netCashChange: -68.0,
  cash: 201.0,
  ar: 157.9,
  inv: 1492.7,
  otherCA: 9.4, // Total CA = 1,861.0
  netFA: 845.0,
  associates: 2.0,
  otherNCA: 73.0, // Total Assets = 2,781.0
  stDebt: 91.5,
  ap: 586.0,
  otherCL: 42.5, // Total CL = 720.0
  ltDebt: 423.5, // Gross Debt = 515.0
  otherNCL: 88.0,
  commonEquity: 1548.5,
  nci: 1.0, // Total L&E = 2,781.0
  doh: 1650,
  dso: 57,
  dpo: 648,
} as const;

const GROSS_DEBT_FLAT = FY21_BASE.stDebt + FY21_BASE.ltDebt; // 515.0 EUR M
const OTHER_SEGMENT_FORECAST_SALES: readonly [number, number, number] = [276.7, 279.0, 281.0];
const FORECAST_LABELS: readonly ['FY22E', 'FY23E', 'FY24E'] = ['FY22E', 'FY23E', 'FY24E'];

// Exhibit 15 scenario working-capital target trajectories (all years display as 86% / 90%)
const ALT1_NWC_PCT_BASE: readonly [number, number, number] = [0.8615, 0.8555, 0.8565];
const ALT2_NWC_PCT_BASE: readonly [number, number, number] = [0.9055, 0.8975, 0.8980];

// Continental AG historical revenue 2011–2020 (EUR billions, LM 12 Exhibit 33)
export const CONTINENTAL_HISTORICAL_REVENUE: ReadonlyArray<{ year: number; revenue: number }> = [
  { year: 2011, revenue: 30.5 },
  { year: 2012, revenue: 32.7 },
  { year: 2013, revenue: 33.3 },
  { year: 2014, revenue: 34.5 },
  { year: 2015, revenue: 39.2 },
  { year: 2016, revenue: 40.6 },
  { year: 2017, revenue: 44.0 },
  { year: 2018, revenue: 44.4 },
  { year: 2019, revenue: 44.5 },
  { year: 2020, revenue: 37.7 },
];

function sanitize(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildFy21Statement(taxRate: number): RemyYearStatement {
  const totalCA = FY21_BASE.cash + FY21_BASE.ar + FY21_BASE.inv + FY21_BASE.otherCA;
  const totalAssets = totalCA + FY21_BASE.netFA + FY21_BASE.associates + FY21_BASE.otherNCA;
  const totalCL = FY21_BASE.stDebt + FY21_BASE.ap + FY21_BASE.otherCL;
  const totalLE =
    totalCL + FY21_BASE.ltDebt + FY21_BASE.otherNCL + FY21_BASE.commonEquity + FY21_BASE.nci;
  const nwc = FY21_BASE.inv + FY21_BASE.ar - FY21_BASE.ap;
  const afterTaxEbit = FY21_BASE.ebit * (1 - taxRate);
  const fcff = afterTaxEbit + FY21_BASE.da + FY21_BASE.deltaWcCf - FY21_BASE.capex;

  return {
    year: 'FY21',
    yearIndex: 0,
    isForecast: false,
    cognacSales: FY21_BASE.cognacSales,
    otherSales: FY21_BASE.otherSales,
    sales: FY21_BASE.sales,
    cognacOrganicGrowth: 0.032,
    cogs: FY21_BASE.cogs,
    grossProfit: FY21_BASE.sales - FY21_BASE.cogs,
    grossMargin: (FY21_BASE.sales - FY21_BASE.cogs) / FY21_BASE.sales,
    distributionCosts: FY21_BASE.sales * FY21_BASE.distPct,
    adminExpenses: FY21_BASE.admin,
    ebit: FY21_BASE.ebit,
    ebitMargin: FY21_BASE.ebit / FY21_BASE.sales,
    interestExpense: FY21_BASE.interestExpense,
    ebt: FY21_BASE.ebt,
    incomeTax: FY21_BASE.incomeTax,
    netIncome: FY21_BASE.netIncome,
    epsDiluted: FY21_BASE.netIncome / FY21_BASE.dilutedShares,
    da: FY21_BASE.da,
    sbc: FY21_BASE.sbcHistorical,
    deltaWcCf: FY21_BASE.deltaWcCf,
    cfo: FY21_BASE.cfo,
    capex: FY21_BASE.capex,
    cfi: FY21_BASE.cfi,
    dividends: FY21_BASE.dividends,
    cff: FY21_BASE.cff,
    netCashChange: FY21_BASE.netCashChange,
    afterTaxEbit,
    fcff,
    cash: FY21_BASE.cash,
    accountsReceivable: FY21_BASE.ar,
    inventories: FY21_BASE.inv,
    otherCurrentAssets: FY21_BASE.otherCA,
    totalCurrentAssets: totalCA,
    netFixedAssets: FY21_BASE.netFA,
    associates: FY21_BASE.associates,
    otherNonCurrentAssets: FY21_BASE.otherNCA,
    totalAssets,
    shortTermDebt: FY21_BASE.stDebt,
    accountsPayable: FY21_BASE.ap,
    otherCurrentLiabilities: FY21_BASE.otherCL,
    totalCurrentLiabilities: totalCL,
    longTermDebt: FY21_BASE.ltDebt,
    otherNonCurrentLiabilities: FY21_BASE.otherNCL,
    commonEquity: FY21_BASE.commonEquity,
    nci: FY21_BASE.nci,
    totalLiabilitiesAndEquity: totalLE,
    balanceSheetCheck: totalAssets - totalLE,
    nwc,
    nwcPctSales: nwc / FY21_BASE.sales,
    doh: FY21_BASE.doh,
    dso: FY21_BASE.dso,
    dpo: FY21_BASE.dpo,
  };
}

export interface RemyScenarioOptions {
  scenarioPreset: 0 | 1 | 2;
  volumeGrowth: number;
  priceMixGrowth: number;
  annualGmShiftBps: number;
  dohAnnualChange: number;
  capexPctSales: number;
  daPctPriorFa: number;
  taxRate: number;
  dividends: number;
  debtInterestRate: number;
  /** Optional direct override for organic growth across all 3 forecast years (used by sensitivity grid) */
  overrideOrganicGrowth?: number;
}

/**
 * Pure coupled 3-statement Rémy Cointreau forecast engine (IS + BS + CFS + FCFF).
 * By algebraic construction of CFO, CFI, CFF, Net FA, NWC, and Common Equity:
 *   ΔAssets_t === ΔCash_t + ΔAR_t + ΔInv_t + CapEx_t - D&A_t
 *            === (NI_t + SBC_t - Div_t + ΔAP_t)
 *            === Δ(Liabilities_t + Equity_t)
 * guaranteeing |Assets_t - (Liabilities_t + Equity_t)| < 1e-11 for every valid input.
 */
export function computeRemyScenario(options: RemyScenarioOptions): RemyScenarioResult {
  const scenarioPreset: 0 | 1 | 2 =
    options.scenarioPreset === 1 ? 1 : options.scenarioPreset === 2 ? 2 : 0;

  const volumeGrowth = clamp(
    sanitize(options.volumeGrowth, DEFAULT_PROFORMA_MODEL_PARAMS.volumeGrowth),
    -0.5,
    1.0,
  );
  const priceMixGrowth = clamp(
    sanitize(options.priceMixGrowth, DEFAULT_PROFORMA_MODEL_PARAMS.priceMixGrowth),
    -0.5,
    1.0,
  );
  const annualGmShiftBps = clamp(
    sanitize(options.annualGmShiftBps, DEFAULT_PROFORMA_MODEL_PARAMS.annualGmShiftBps),
    -1500,
    1500,
  );
  const dohAnnualChange = clamp(
    sanitize(options.dohAnnualChange, DEFAULT_PROFORMA_MODEL_PARAMS.dohAnnualChange),
    -600,
    600,
  );
  const capexPctSales = clamp(
    sanitize(options.capexPctSales, DEFAULT_PROFORMA_MODEL_PARAMS.capexPctSales),
    0,
    0.5,
  );
  const daPctPriorFa = clamp(
    sanitize(options.daPctPriorFa, DEFAULT_PROFORMA_MODEL_PARAMS.daPctPriorFa),
    0,
    0.5,
  );
  const taxRate = clamp(
    sanitize(options.taxRate, DEFAULT_PROFORMA_MODEL_PARAMS.taxRate),
    0,
    0.7,
  );
  const dividends = clamp(
    sanitize(options.dividends, DEFAULT_PROFORMA_MODEL_PARAMS.dividends),
    0,
    500,
  );
  const debtInterestRate = clamp(
    sanitize(options.debtInterestRate, DEFAULT_PROFORMA_MODEL_PARAMS.debtInterestRate),
    0,
    0.3,
  );

  const fy21 = buildFy21Statement(taxRate);
  const years: RemyYearStatement[] = [fy21];

  let prevCash = fy21.cash;
  let prevNetFA = fy21.netFixedAssets;
  let prevEquity = fy21.commonEquity;
  let prevNwc = fy21.nwc;
  let prevCognac = fy21.cognacSales;

  let cumulative3YrFcff = 0;
  let cumulativeDeltaWcCf = 0;
  let maxBalanceSheetError = Math.abs(fy21.balanceSheetCheck);
  let dohFloorApplied = false;

  for (let i = 0; i < 3; i++) {
    const t = i + 1;
    const yearLabel = FORECAST_LABELS[i]!;
    const otherSales = OTHER_SEGMENT_FORECAST_SALES[i]!;

    // Cognac organic growth: (1 + g_v)(1 + g_p) - 1.
    // In Base Case and Alt 2 (Exhibits 3 & 15), FY22E includes the +100 bps post-COVID
    // volume rebound (7% vs 6% in FY23E–24E -> 11.3% / 10.2% / 10.2%).
    let cognacOrganicGrowth: number;
    if (
      options.overrideOrganicGrowth !== undefined &&
      Number.isFinite(options.overrideOrganicGrowth)
    ) {
      cognacOrganicGrowth = clamp(options.overrideOrganicGrowth, -0.5, 1.5);
    } else {
      const fy22Lift = t === 1 && scenarioPreset !== 1 ? 0.01 : 0;
      const effVolGrowth = clamp(volumeGrowth + fy22Lift, -0.5, 1.0);
      cognacOrganicGrowth = (1 + effVolGrowth) * (1 + priceMixGrowth) - 1;
    }

    const cognacSales = Math.max(1e-3, prevCognac * (1 + cognacOrganicGrowth));
    const sales = cognacSales + otherSales;
    prevCognac = cognacSales;

    const distCosts = sales * (FY21_BASE.distPct + 0.002 * t);
    const adminExpenses = FY21_BASE.admin * Math.pow(1.01, t);

    let grossMargin: number;
    let cogs: number;
    let grossProfit: number;
    let ebit: number;

    if (scenarioPreset === 0) {
      grossMargin = clamp(FY21_BASE.gm + (annualGmShiftBps / 10000) * t, 0.05, 0.95);
      cogs = sales * (1 - grossMargin);
      grossProfit = sales - cogs;
      ebit = grossProfit - distCosts - adminExpenses;
    } else {
      // Alt 1 (23.6% EBIT anchor) & Alt 2 (25.0% EBIT anchor) respond live to annualGmShiftBps
      const anchorEbitMargin = scenarioPreset === 1 ? 0.236 : 0.25;
      const targetEbitMargin = clamp(
        anchorEbitMargin + (annualGmShiftBps / 10000) * t,
        -0.3,
        0.85,
      );
      const rawGp = sales * targetEbitMargin + distCosts + adminExpenses;
      grossProfit = clamp(rawGp, sales * 0.05, sales * 0.95);
      cogs = sales - grossProfit;
      grossMargin = grossProfit / sales;
      ebit = grossProfit - distCosts - adminExpenses;
    }

    const ebitMargin = ebit / sales;
    const interestExpense = GROSS_DEBT_FLAT * debtInterestRate;
    const ebt = ebit - interestExpense;
    const incomeTax = ebt * taxRate;
    const netIncome = ebt - incomeTax;
    const epsDiluted = netIncome / FY21_BASE.dilutedShares;

    // Capital investment & depreciation roll-forward
    const da = Math.min(prevNetFA, prevNetFA * daPctPriorFa);
    const capex = sales * capexPctSales;
    const netFixedAssets = prevNetFA + capex - da;

    // Working capital (AR, AP, Inventory) with strict positive DOH floor guard
    const dso = FY21_BASE.dso;
    const dpo = Math.max(0, FY21_BASE.dpo - 20 * t);
    const accountsReceivable = (dso / 365) * sales;
    const accountsPayable = (dpo / 365) * cogs;

    let doh: number;
    let inventories: number;
    if (scenarioPreset === 0) {
      const rawDoh = FY21_BASE.doh + dohAnnualChange * t;
      if (rawDoh < MIN_DOH_FLOOR) {
        dohFloorApplied = true;
      }
      doh = Math.max(MIN_DOH_FLOOR, rawDoh);
      inventories = (doh / 365) * cogs;
    } else {
      const baseNwcPct =
        scenarioPreset === 1 ? ALT1_NWC_PCT_BASE[i]! : ALT2_NWC_PCT_BASE[i]!;
      const dohDeltaInv = ((dohAnnualChange * t) / 365) * cogs;
      const rawInv = sales * baseNwcPct - accountsReceivable + accountsPayable + dohDeltaInv;
      const minInv = (MIN_DOH_FLOOR / 365) * cogs;
      if (rawInv < minInv) {
        dohFloorApplied = true;
      }
      inventories = Math.max(minInv, rawInv);
      doh = cogs > 1e-6 ? (inventories / cogs) * 365 : MIN_DOH_FLOOR;
    }

    const nwc = inventories + accountsReceivable - accountsPayable;
    const nwcPctSales = nwc / sales;
    const deltaWcCf = prevNwc - nwc;

    // Statement of cash flows
    const sbc = FY21_BASE.sbcForecast;
    const cfo = netIncome + da + sbc + deltaWcCf;
    const cfi = -capex;
    const cff = -dividends;
    const netCashChange = cfo + cfi + cff;
    const cash = prevCash + netCashChange;

    // Pro forma balance sheet
    const commonEquity = prevEquity + netIncome + sbc - dividends;
    const totalCurrentAssets = cash + accountsReceivable + inventories + FY21_BASE.otherCA;
    const totalAssets =
      totalCurrentAssets + netFixedAssets + FY21_BASE.associates + FY21_BASE.otherNCA;
    const totalCurrentLiabilities =
      FY21_BASE.stDebt + accountsPayable + FY21_BASE.otherCL;
    const totalLiabilitiesAndEquity =
      totalCurrentLiabilities +
      FY21_BASE.ltDebt +
      FY21_BASE.otherNCL +
      commonEquity +
      FY21_BASE.nci;
    const balanceSheetCheck = totalAssets - totalLiabilitiesAndEquity;

    // Free Cash Flow to the Firm (LM 12 Exhibit 14)
    const afterTaxEbit = ebit * (1 - taxRate);
    const fcff = afterTaxEbit + da + deltaWcCf - capex;

    cumulative3YrFcff += fcff;
    cumulativeDeltaWcCf += deltaWcCf;
    maxBalanceSheetError = Math.max(maxBalanceSheetError, Math.abs(balanceSheetCheck));

    years.push({
      year: yearLabel,
      yearIndex: t,
      isForecast: true,
      cognacSales,
      otherSales,
      sales,
      cognacOrganicGrowth,
      cogs,
      grossProfit,
      grossMargin,
      distributionCosts: distCosts,
      adminExpenses,
      ebit,
      ebitMargin,
      interestExpense,
      ebt,
      incomeTax,
      netIncome,
      epsDiluted,
      da,
      sbc,
      deltaWcCf,
      cfo,
      capex,
      cfi,
      dividends,
      cff,
      netCashChange,
      afterTaxEbit,
      fcff,
      cash,
      accountsReceivable,
      inventories,
      otherCurrentAssets: FY21_BASE.otherCA,
      totalCurrentAssets,
      netFixedAssets,
      associates: FY21_BASE.associates,
      otherNonCurrentAssets: FY21_BASE.otherNCA,
      totalAssets,
      shortTermDebt: FY21_BASE.stDebt,
      accountsPayable,
      otherCurrentLiabilities: FY21_BASE.otherCL,
      totalCurrentLiabilities,
      longTermDebt: FY21_BASE.ltDebt,
      otherNonCurrentLiabilities: FY21_BASE.otherNCL,
      commonEquity,
      nci: FY21_BASE.nci,
      totalLiabilitiesAndEquity,
      balanceSheetCheck,
      nwc,
      nwcPctSales,
      doh,
      dso,
      dpo,
    });

    prevCash = cash;
    prevNetFA = netFixedAssets;
    prevEquity = commonEquity;
    prevNwc = nwc;
  }

  const key: RemyScenarioKey =
    scenarioPreset === 1 ? 'alt-1' : scenarioPreset === 2 ? 'alt-2' : 'base';
  const label =
    scenarioPreset === 1
      ? 'Alt 1: Slow Growth & 86% WC'
      : scenarioPreset === 2
        ? 'Alt 2: Flat Margin & 90% WC'
        : 'Base Case (Days-Driven)';

  return {
    key,
    label,
    years,
    cumulative3YrFcff,
    cumulativeDeltaWcCf,
    maxBalanceSheetError,
    isBalanced: maxBalanceSheetError < 1e-6,
    dohFloorApplied,
  };
}

/**
 * Pure OLS linear trend estimator for cyclical normalized revenue:
 *   R_hat(t) = alpha + beta * t,  Deviation_t = (R_t - R_hat_t) / R_hat_t
 * Defaults to Continental AG 2011–2020 historical revenue projected through 2024E
 * (LM 12 Exhibits 33–34), reporting the mathematically exact 2018 deviation (+6.5%
 * rather than the source table's sign typo -6.6%).
 */
export function computeNormalizedRevenueOls(
  historical: ReadonlyArray<{ year: number; revenue: number }> = CONTINENTAL_HISTORICAL_REVENUE,
  forecastYears = 4,
): NormalizedRevenueOlsResult {
  const validRows = historical.filter(
    (row) => Number.isFinite(row.year) && Number.isFinite(row.revenue),
  );
  const safeRows = validRows.length >= 2 ? validRows : CONTINENTAL_HISTORICAL_REVENUE;
  const n = safeRows.length;

  let sumT = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumT += i;
    sumY += safeRows[i]!.revenue;
  }
  const meanT = sumT / n;
  const meanY = sumY / n;

  let covTY = 0;
  let varT = 0;
  for (let i = 0; i < n; i++) {
    const dt = i - meanT;
    const dy = safeRows[i]!.revenue - meanY;
    covTY += dt * dy;
    varT += dt * dt;
  }

  const beta = varT > 1e-12 ? covTY / varT : 0;
  const alpha = meanY - beta * meanT;

  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const y = safeRows[i]!.revenue;
    const yHat = alpha + beta * i;
    ssRes += (y - yHat) * (y - yHat);
    ssTot += (y - meanY) * (y - meanY);
  }
  const rSquared = ssTot > 1e-12 ? clamp(1 - ssRes / ssTot, 0, 1) : 0;

  const extraYears = Math.max(0, Math.min(10, Math.round(sanitize(forecastYears, 4))));
  const startYear = safeRows[0]!.year;
  const points: NormalizedRevenuePoint[] = [];

  for (let i = 0; i < n + extraYears; i++) {
    const isForecast = i >= n;
    const year = isForecast ? startYear + i : safeRows[i]!.year;
    const actualRevenue = isForecast ? null : safeRows[i]!.revenue;
    const normalizedRevenue = alpha + beta * i;
    const deviationPct =
      actualRevenue !== null && Math.abs(normalizedRevenue) > 1e-9
        ? actualRevenue / normalizedRevenue - 1
        : null;

    points.push({
      year,
      label: isForecast ? `${year}E` : `${year}`,
      t: i,
      isForecast,
      actualRevenue,
      normalizedRevenue,
      deviationPct,
    });
  }

  const point2018 = points.find((p) => p.year === 2018);
  const point2020 = points.find((p) => p.year === 2020);
  const lastPoint = points[points.length - 1];

  return {
    company: 'Continental AG',
    currencyUnit: 'EUR B',
    alpha,
    beta,
    rSquared,
    historicalMean: meanY,
    points,
    deviation2018TruePct: point2018?.deviationPct ?? 0,
    deviation2020TroughPct: point2020?.deviationPct ?? 0,
    normalized2024E: lastPoint?.normalizedRevenue ?? alpha + beta * (n + extraYears - 1),
  };
}

export function computeProformaModel(params: ProformaModelParams): ProformaModelOutput {
  const mode: 0 | 1 =
    Math.round(sanitize(params.mode, DEFAULT_PROFORMA_MODEL_PARAMS.mode)) === 1 ? 1 : 0;
  const rawPreset = Math.round(
    sanitize(params.scenarioPreset, DEFAULT_PROFORMA_MODEL_PARAMS.scenarioPreset),
  );
  const scenarioPreset: 0 | 1 | 2 = rawPreset === 1 ? 1 : rawPreset === 2 ? 2 : 0;

  const volumeGrowth = clamp(
    sanitize(params.volumeGrowth, DEFAULT_PROFORMA_MODEL_PARAMS.volumeGrowth),
    -0.5,
    1.0,
  );
  const priceMixGrowth = clamp(
    sanitize(params.priceMixGrowth, DEFAULT_PROFORMA_MODEL_PARAMS.priceMixGrowth),
    -0.5,
    1.0,
  );
  const organicGrowth = (1 + volumeGrowth) * (1 + priceMixGrowth) - 1;

  const activeScenario = computeRemyScenario({
    scenarioPreset,
    volumeGrowth,
    priceMixGrowth,
    annualGmShiftBps: sanitize(
      params.annualGmShiftBps,
      DEFAULT_PROFORMA_MODEL_PARAMS.annualGmShiftBps,
    ),
    dohAnnualChange: sanitize(
      params.dohAnnualChange,
      DEFAULT_PROFORMA_MODEL_PARAMS.dohAnnualChange,
    ),
    capexPctSales: sanitize(
      params.capexPctSales,
      DEFAULT_PROFORMA_MODEL_PARAMS.capexPctSales,
    ),
    daPctPriorFa: sanitize(
      params.daPctPriorFa,
      DEFAULT_PROFORMA_MODEL_PARAMS.daPctPriorFa,
    ),
    taxRate: sanitize(params.taxRate, DEFAULT_PROFORMA_MODEL_PARAMS.taxRate),
    dividends: sanitize(params.dividends, DEFAULT_PROFORMA_MODEL_PARAMS.dividends),
    debtInterestRate: sanitize(
      params.debtInterestRate,
      DEFAULT_PROFORMA_MODEL_PARAMS.debtInterestRate,
    ),
  });

  // Canonical CFA Exhibit 15 reference benchmarks for fan chart comparison
  const baseRef = computeRemyScenario({
    scenarioPreset: 0,
    volumeGrowth: DEFAULT_PROFORMA_MODEL_PARAMS.volumeGrowth,
    priceMixGrowth: DEFAULT_PROFORMA_MODEL_PARAMS.priceMixGrowth,
    annualGmShiftBps: DEFAULT_PROFORMA_MODEL_PARAMS.annualGmShiftBps,
    dohAnnualChange: DEFAULT_PROFORMA_MODEL_PARAMS.dohAnnualChange,
    capexPctSales: DEFAULT_PROFORMA_MODEL_PARAMS.capexPctSales,
    daPctPriorFa: DEFAULT_PROFORMA_MODEL_PARAMS.daPctPriorFa,
    taxRate: DEFAULT_PROFORMA_MODEL_PARAMS.taxRate,
    dividends: DEFAULT_PROFORMA_MODEL_PARAMS.dividends,
    debtInterestRate: DEFAULT_PROFORMA_MODEL_PARAMS.debtInterestRate,
  });

  const alt1Ref = computeRemyScenario({
    scenarioPreset: 1,
    volumeGrowth: 0.02,
    priceMixGrowth: 0.02,
    annualGmShiftBps: 0,
    dohAnnualChange: 0,
    capexPctSales: DEFAULT_PROFORMA_MODEL_PARAMS.capexPctSales,
    daPctPriorFa: DEFAULT_PROFORMA_MODEL_PARAMS.daPctPriorFa,
    taxRate: DEFAULT_PROFORMA_MODEL_PARAMS.taxRate,
    dividends: DEFAULT_PROFORMA_MODEL_PARAMS.dividends,
    debtInterestRate: DEFAULT_PROFORMA_MODEL_PARAMS.debtInterestRate,
    overrideOrganicGrowth: 0.04,
  });

  const alt2Ref = computeRemyScenario({
    scenarioPreset: 2,
    volumeGrowth: DEFAULT_PROFORMA_MODEL_PARAMS.volumeGrowth,
    priceMixGrowth: DEFAULT_PROFORMA_MODEL_PARAMS.priceMixGrowth,
    annualGmShiftBps: 0,
    dohAnnualChange: 0,
    capexPctSales: DEFAULT_PROFORMA_MODEL_PARAMS.capexPctSales,
    daPctPriorFa: DEFAULT_PROFORMA_MODEL_PARAMS.daPctPriorFa,
    taxRate: DEFAULT_PROFORMA_MODEL_PARAMS.taxRate,
    dividends: DEFAULT_PROFORMA_MODEL_PARAMS.dividends,
    debtInterestRate: DEFAULT_PROFORMA_MODEL_PARAMS.debtInterestRate,
  });

  const normalizedRevenue = computeNormalizedRevenueOls();

  const fy22 = activeScenario.years[1]!;
  const fy23 = activeScenario.years[2]!;
  const fy24 = activeScenario.years[3]!;

  return {
    mode,
    scenarioPreset,
    organicGrowth,
    activeScenario,
    referenceScenarios: {
      base: baseRef,
      alt1: alt1Ref,
      alt2: alt2Ref,
    },
    normalizedRevenue,
    fy22Fcff: fy22.fcff,
    fy23Fcff: fy23.fcff,
    fy24Fcff: fy24.fcff,
    cumulative3YrFcff: activeScenario.cumulative3YrFcff,
    fy24Sales: fy24.sales,
    fy24Ebit: fy24.ebit,
    fy24EbitMargin: fy24.ebitMargin,
    fy24NetIncome: fy24.netIncome,
    fy24Nwc: fy24.nwc,
    fy24NwcPctSales: fy24.nwcPctSales,
    fy24EndCash: fy24.cash,
    cumulativeDeltaWcCf: activeScenario.cumulativeDeltaWcCf,
    maxBalanceSheetError: activeScenario.maxBalanceSheetError,
    isBalanced: activeScenario.isBalanced,
    dohFloorApplied: activeScenario.dohFloorApplied,
  };
}

/**
 * Generates a 2D sensitivity surface over (Organic Growth × Annual GM Shift bps)
 * computing cumulative 3-year FCFF (FY22E–FY24E) for Heatmap2D.
 */
export function computeProformaFcffGrid(
  params: ProformaModelParams,
  gridSize = 26,
): ProformaFcffGrid {
  const n = Math.max(4, Math.min(60, Math.round(sanitize(gridSize, 26))));
  const rawPreset = Math.round(
    sanitize(params.scenarioPreset, DEFAULT_PROFORMA_MODEL_PARAMS.scenarioPreset),
  );
  const scenarioPreset: 0 | 1 | 2 = rawPreset === 1 ? 1 : rawPreset === 2 ? 2 : 0;

  const dohAnnualChange = sanitize(
    params.dohAnnualChange,
    DEFAULT_PROFORMA_MODEL_PARAMS.dohAnnualChange,
  );
  const capexPctSales = sanitize(
    params.capexPctSales,
    DEFAULT_PROFORMA_MODEL_PARAMS.capexPctSales,
  );
  const daPctPriorFa = sanitize(
    params.daPctPriorFa,
    DEFAULT_PROFORMA_MODEL_PARAMS.daPctPriorFa,
  );
  const taxRate = sanitize(params.taxRate, DEFAULT_PROFORMA_MODEL_PARAMS.taxRate);
  const dividends = sanitize(params.dividends, DEFAULT_PROFORMA_MODEL_PARAMS.dividends);
  const debtInterestRate = sanitize(
    params.debtInterestRate,
    DEFAULT_PROFORMA_MODEL_PARAMS.debtInterestRate,
  );
  const priceMixGrowth = clamp(
    sanitize(params.priceMixGrowth, DEFAULT_PROFORMA_MODEL_PARAMS.priceMixGrowth),
    -0.05,
    0.12,
  );

  const xMin = -0.06;
  const xMax = 0.24;
  const yMin = -200;
  const yMax = 250;

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < n; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (n - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (n - 1));
  }

  let minVal = Infinity;
  let maxVal = -Infinity;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const gmShiftBps = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const gOrg = xValues[xIdx]!;
      const scenario = computeRemyScenario({
        scenarioPreset,
        volumeGrowth: (1 + gOrg) / Math.max(0.5, 1 + priceMixGrowth) - 1,
        priceMixGrowth,
        annualGmShiftBps: gmShiftBps,
        dohAnnualChange,
        capexPctSales,
        daPctPriorFa,
        taxRate,
        dividends,
        debtInterestRate,
        overrideOrganicGrowth: gOrg,
      });
      const val = Number.isFinite(scenario.cumulative3YrFcff)
        ? scenario.cumulative3YrFcff
        : null;
      row.push(val);
      if (val !== null) {
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      }
    }
    values.push(row);
  }

  const safeMin = Number.isFinite(minVal) ? minVal : 0;
  const safeMax = Number.isFinite(maxVal) ? Math.max(safeMin + 1, maxVal) : 1000;

  return {
    xValues,
    yValues,
    values,
    minVal: safeMin,
    clampedMaxVal: safeMax,
  };
}
