/**
 * Pure TypeScript math engine for CFA Level I Volume 4 (Financial Statement Analysis)
 * Learning Modules 3 & 11 — Integrated Financial Ratio Profile:
 * Activity, Liquidity (incl. Defensive Interval & CCC), Solvency & Coverage,
 * Profitability, Common-Size Analysis, and TTM.
 *
 * Zero React, DOM, window, or Next.js imports.
 */

export interface RatioProfileParams {
  [key: string]: number;
  /** 0: Liquidity & CCC, 1: Activity, 2: Solvency & Coverage, 3: Profitability & Common-Size */
  categoryTab: number;
  /** 0: Apple CCC FY15-17, 1: Eskom Solvency FY15-17, 2: Canadian Mfg, 3: SAP BS & Solvency */
  casePreset: number;
  /** Proportional shock to inventory (e.g. 0.25 = +25%) */
  invShock: number;
  /** Proportional shock to accounts receivable */
  arShock: number;
  /** Proportional shock to accounts payable */
  apShock: number;
  /** Proportional shock to total interest-bearing debt */
  debtShock: number;
  /** Incremental annual lease payment added to EBIT and fixed charges */
  leasePayment: number;
  /** Proportional shock to EBIT (and gross/operating profit scale) */
  ebitShock: number;
  /** Day-count convention (360-366) */
  daysInPeriod: number;
}

export const DEFAULT_RATIO_PROFILE_PARAMS: RatioProfileParams = {
  categoryTab: 0,
  casePreset: 0,
  invShock: 0,
  arShock: 0,
  apShock: 0,
  debtShock: 0,
  leasePayment: 0,
  ebitShock: 0,
  daysInPeriod: 365,
};

export const RATIO_PROFILE_CATEGORY_LABELS = [
  'Liquidity & CCC',
  'Activity',
  'Solvency & Coverage',
  'Profitability & Common-Size',
] as const;

export const RATIO_PROFILE_CASE_LABELS = [
  'Apple CCC FY15-17',
  'Eskom Solvency FY15-17',
  'Canadian Mfg FY8-10',
  'SAP BS FY16-17',
] as const;

/** Safe division guard returning fallback when denominator is near zero or non-finite. */
function safeDiv(num: number, den: number, fallback = 0): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < 1e-9) {
    return fallback;
  }
  const out = num / den;
  return Number.isFinite(out) ? out : fallback;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, finiteOr(value, min)));
}

// ---------------------------------------------------------------------------
// Pure CFA Ratio Helper Functions
// ---------------------------------------------------------------------------

// Activity Ratios (LM 11 Exhibit 17)
export function computeInventoryTurnover(cogs: number, avgInventory: number): number {
  return safeDiv(cogs, avgInventory, 0);
}

export function computeReceivablesTurnover(revenue: number, avgReceivables: number): number {
  return safeDiv(revenue, avgReceivables, 0);
}

export function computePayablesTurnover(purchasesOrCogs: number, avgPayables: number): number {
  return safeDiv(purchasesOrCogs, avgPayables, 0);
}

export function computeDaysFromTurnover(turnover: number, daysInPeriod = 365): number {
  const days = clamp(daysInPeriod, 360, 366);
  return safeDiv(days, turnover, 0);
}

export function computeWorkingCapitalTurnover(revenue: number, avgWorkingCapital: number): number {
  return safeDiv(revenue, avgWorkingCapital, 0);
}

export function computeFixedAssetTurnover(revenue: number, avgNetFixedAssets: number): number {
  return safeDiv(revenue, avgNetFixedAssets, 0);
}

export function computeTotalAssetTurnover(revenue: number, avgTotalAssets: number): number {
  return safeDiv(revenue, avgTotalAssets, 0);
}

// Liquidity Ratios (LM 11 Exhibit 22)
export function computeCurrentRatio(currentAssets: number, currentLiabilities: number): number {
  return safeDiv(currentAssets, currentLiabilities, 0);
}

export function computeQuickRatio(
  cash: number,
  shortTermMktSec: number,
  receivables: number,
  currentLiabilities: number,
): number {
  return safeDiv(cash + shortTermMktSec + receivables, currentLiabilities, 0);
}

export function computeCashRatio(
  cash: number,
  shortTermMktSec: number,
  currentLiabilities: number,
): number {
  return safeDiv(cash + shortTermMktSec, currentLiabilities, 0);
}

export function computeDefensiveIntervalRatio(
  cash: number,
  shortTermMktSec: number,
  receivables: number,
  annualCashExpenditures: number,
  daysInPeriod = 365,
): number {
  const days = clamp(daysInPeriod, 360, 366);
  const dailyCashExp = safeDiv(annualCashExpenditures, days, 0);
  return safeDiv(cash + shortTermMktSec + receivables, dailyCashExp, 0);
}

export function computeCashConversionCycle(doh: number, dso: number, dpo: number): number {
  return doh + dso - dpo;
}

// Solvency Ratios (LM 11 Exhibit 25)
export function computeDebtToAssets(totalDebt: number, totalAssets: number): number {
  return safeDiv(totalDebt, totalAssets, 0);
}

export function computeDebtToCapital(totalDebt: number, totalEquity: number): number {
  return safeDiv(totalDebt, totalDebt + totalEquity, 0);
}

export function computeDebtToEquity(totalDebt: number, totalEquity: number): number {
  return safeDiv(totalDebt, totalEquity, 0);
}

export function computeFinancialLeverage(avgTotalAssets: number, avgTotalEquity: number): number {
  return safeDiv(avgTotalAssets, avgTotalEquity, 0);
}

export function computeDebtToEbitda(totalOrNetDebt: number, ebitda: number): number {
  return safeDiv(totalOrNetDebt, ebitda, 0);
}

export function computeInterestCoverage(ebit: number, interestPayments: number): number {
  return safeDiv(ebit, interestPayments, 0);
}

export function computeFixedChargeCoverage(
  ebit: number,
  interestPayments: number,
  leasePayments: number,
): number {
  const lease = Math.max(0, finiteOr(leasePayments, 0));
  return safeDiv(ebit + lease, interestPayments + lease, 0);
}

// Profitability Ratios (LM 11 Exhibit 27)
export function computeGrossProfitMargin(grossProfit: number, revenue: number): number {
  return safeDiv(grossProfit, revenue, 0);
}

export function computeOperatingProfitMargin(ebit: number, revenue: number): number {
  return safeDiv(ebit, revenue, 0);
}

export function computeNetProfitMargin(netIncome: number, revenue: number): number {
  return safeDiv(netIncome, revenue, 0);
}

export function computeOperatingRoa(ebit: number, avgTotalAssets: number): number {
  return safeDiv(ebit, avgTotalAssets, 0);
}

export function computeAdjustedRoa(
  netIncome: number,
  interestExpense: number,
  taxRate: number,
  avgTotalAssets: number,
): number {
  const t = clamp(taxRate, 0, 0.99);
  return safeDiv(netIncome + interestExpense * (1 - t), avgTotalAssets, 0);
}

export function computeRoic(
  ebit: number,
  effectiveTaxRate: number,
  avgTotalCapital: number,
): number {
  const t = clamp(effectiveTaxRate, 0, 0.99);
  return safeDiv(ebit * (1 - t), avgTotalCapital, 0);
}

export function computeRoce(
  netIncome: number,
  preferredDividends: number,
  avgCommonEquity: number,
): number {
  return safeDiv(netIncome - preferredDividends, avgCommonEquity, 0);
}

// Common-Size, Indexed Horizontal & TTM (LM 3 p. 119, LM 11 pp. 406-411)
export function computeVerticalCommonSize(lineItem: number, baseTotal: number): number {
  return safeDiv(lineItem, baseTotal, 0);
}

export function computeIndexedHorizontal(currentValue: number, basePeriodValue: number): number {
  return safeDiv(currentValue, basePeriodValue, 0);
}

export function computeTtm(priorFy: number, priorInterim: number, currentInterim: number): number {
  return priorFy - priorInterim + currentInterim;
}

export function computeTargetAverageReceivables(
  annualCreditSales: number,
  dso: number,
  daysInPeriod = 365,
): number {
  const days = clamp(daysInPeriod, 360, 366);
  return safeDiv(annualCreditSales, days, 0) * dso;
}

export function computeReceivablesChangeForTargetDso(
  currentSales: number,
  currentDso: number,
  targetSales: number,
  targetDso: number,
  daysInPeriod = 365,
): { currentAvgAr: number; targetAvgAr: number; deltaAr: number } {
  const currentAvgAr = computeTargetAverageReceivables(currentSales, currentDso, daysInPeriod);
  const targetAvgAr = computeTargetAverageReceivables(targetSales, targetDso, daysInPeriod);
  return {
    currentAvgAr,
    targetAvgAr,
    deltaAr: targetAvgAr - currentAvgAr,
  };
}

// ---------------------------------------------------------------------------
// Case Study Financial Statements (2027 CFA L1 V4 FSA Ground Truth)
// ---------------------------------------------------------------------------

export interface PeriodStatement {
  label: string;
  revenue: number;
  cogs: number;
  sgaAndRd: number;
  nonCashExpense: number;
  ebit: number;
  interestExpense: number;
  taxRate: number;
  preferredDividends: number;
  cash: number;
  mktSec: number;
  receivables: number;
  avgReceivables: number;
  inventory: number;
  avgInventory: number;
  otherCurrentAssets: number;
  payables: number;
  avgPayables: number;
  otherCurrentLiabilities: number;
  shortTermDebt: number;
  longTermDebt: number;
  totalAssets: number;
  avgTotalAssets: number;
  netFixedAssets: number;
  avgNetFixedAssets: number;
  totalEquity: number;
  avgTotalEquity: number;
  otherNonCurrentLiabilities: number;
  /** True when average BS figures are reported directly from prior period in source */
  hasExactAverageBalance: boolean;
}

export interface ComputedPeriodRatios {
  label: string;
  // Activity
  invTurnover: number;
  arTurnover: number;
  apTurnover: number;
  doh: number;
  dso: number;
  dpo: number;
  wcTurnover: number;
  fixedAssetTurnover: number;
  totalAssetTurnover: number;
  // Liquidity
  currentRatio: number;
  quickRatio: number;
  cashRatio: number;
  defensiveInterval: number;
  ccc: number;
  // Solvency
  debtToAssets: number;
  debtToCapital: number;
  debtToEquity: number;
  longTermDebtToEquity: number;
  financialLeverage: number;
  debtToEbitda: number;
  interestCoverage: number;
  fixedChargeCoverage: number;
  // Profitability
  gpm: number;
  opm: number;
  npm: number;
  opRoa: number;
  adjRoa: number;
  roic: number;
  roce: number;
  // Common-size (% of Total Assets & % of Revenue)
  csCash: number;
  csReceivables: number;
  csInventory: number;
  csOtherCa: number;
  csNonCurrentAssets: number;
  csCurrentLiab: number;
  csNonCurrentDebt: number;
  csOtherNonCurrentLiab: number;
  csEquity: number;
  csCogs: number;
  csOperatingExp: number;
  csNetIncome: number;
  // Raw totals used for callouts/verification
  totalDebt: number;
  totalCapital: number;
  ebitda: number;
  currentAssets: number;
  currentLiabilities: number;
  quickAssets: number;
  totalAssets: number;
  totalEquity: number;
  revenue: number;
  netIncome: number;
  workingCapital: number;
}

export interface CaseStudyDataset {
  id: string;
  name: string;
  currencyUnit: string;
  citation: string;
  note: string;
  periods: PeriodStatement[];
}

function buildApplePeriod(
  label: string,
  revenue: number,
  cogs: number,
  dso: number,
  doh: number,
  dpo: number,
  cash: number,
  mktSec: number,
  otherCa: number,
  otherCl: number,
  shortTermDebt: number,
  longTermDebt: number,
  totalAssets: number,
  totalEquity: number,
  ebit: number,
  interestExpense: number,
  sgaAndRd: number,
  nonCashExpense: number,
  netFixedAssets: number,
): PeriodStatement {
  const avgReceivables = (revenue * dso) / 365;
  const avgInventory = (cogs * doh) / 365;
  const avgPayables = (cogs * dpo) / 365;
  const currentLiabilities = avgPayables + otherCl + shortTermDebt;
  const otherNonCurrentLiabilities = Math.max(
    0,
    totalAssets - totalEquity - currentLiabilities - longTermDebt,
  );
  return {
    label,
    revenue,
    cogs,
    sgaAndRd,
    nonCashExpense,
    ebit,
    interestExpense,
    taxRate: 0.25,
    preferredDividends: 0,
    cash,
    mktSec,
    receivables: avgReceivables,
    avgReceivables,
    inventory: avgInventory,
    avgInventory,
    otherCurrentAssets: otherCa,
    payables: avgPayables,
    avgPayables,
    otherCurrentLiabilities: otherCl,
    shortTermDebt,
    longTermDebt,
    totalAssets,
    avgTotalAssets: totalAssets,
    netFixedAssets,
    avgNetFixedAssets: netFixedAssets,
    totalEquity,
    avgTotalEquity: totalEquity,
    otherNonCurrentLiabilities,
    hasExactAverageBalance: true,
  };
}

/**
 * Built-in case studies. Exact curriculum figures are preserved verbatim from
 * 2027 CFA L1 Volume 4 (FSA). Where an exhibit omits income-statement lines
 * (e.g., SAP KC omits EBIT/interest, Eskom Ex. 11 omits IS lines), realistic
 * illustrative operating figures are supplied solely so coverage/profitability
 * tabs remain interactive and are flagged in the case `note`.
 */
export const RATIO_PROFILE_CASE_STUDIES: readonly CaseStudyDataset[] = [
  // 0: Apple CCC FY15-FY17 (LM 11 Example 9, Exhibit 23)
  {
    id: 'apple-ccc',
    name: 'Apple Inc. (CCC FY15–17)',
    currencyUnit: 'USD M',
    citation: 'LM 11, Ex. 9 (Exhibit 23)',
    note: 'DSO (27/28/27), DOH (6/6/9), DPO (86/101/112), and CCC (−53/−67/−76) match Exhibit 23 verbatim; balance-sheet and IS scale values are illustrative companions.',
    periods: [
      buildApplePeriod('FY15', 233715, 140089, 27, 6, 86, 21120, 20484, 15085, 25181, 10999, 53463, 290345, 119355, 71230, 733, 22396, 11257, 22471),
      buildApplePeriod('FY16', 215639, 131376, 28, 6, 101, 20484, 46671, 13545, 22027, 11605, 75427, 321686, 128249, 60024, 1456, 24239, 10505, 27010),
      buildApplePeriod('FY17', 229234, 141048, 27, 9, 112, 20289, 53892, 13936, 25744, 18477, 97207, 375319, 134047, 61344, 2323, 26842, 10157, 33783),
    ],
  },
  // 1: Eskom Solvency FY15-FY17 (LM 11 Example 11, Exhibit 26)
  {
    id: 'eskom-solvency',
    name: 'Eskom Holdings (Solvency FY15–17)',
    currencyUnit: 'ZAR M',
    citation: 'LM 11, Ex. 11 (Exhibit 26)',
    note: 'Total assets, ST/LT debt, total liabilities, and equity match Exhibit 26 verbatim. FY17 Financial Leverage uses exact average equity 179,147 (686,590 / 179,147 = 3.83). IS lines are illustrative for coverage testing.',
    periods: [
      {
        label: 'FY15',
        revenue: 147670,
        cogs: 94200,
        sgaAndRd: 21500,
        nonCashExpense: 14200,
        ebit: 17770,
        interestExpense: 11200,
        taxRate: 0.28,
        preferredDividends: 0,
        cash: 10800,
        mktSec: 4200,
        receivables: 18500,
        avgReceivables: 17800,
        inventory: 14200,
        avgInventory: 13600,
        otherCurrentAssets: 6500,
        payables: 24800,
        avgPayables: 23500,
        otherCurrentLiabilities: 18400,
        shortTermDebt: 19976,
        longTermDebt: 277458,
        totalAssets: 559688,
        avgTotalAssets: 559688, // 2014 not in Exhibit 26
        netFixedAssets: 465000,
        avgNetFixedAssets: 452000,
        totalEquity: 118419,
        avgTotalEquity: 118419,
        otherNonCurrentLiabilities: 441269 - 24800 - 18400 - 19976 - 277458,
        hasExactAverageBalance: false,
      },
      {
        label: 'FY16',
        revenue: 163374,
        cogs: 101800,
        sgaAndRd: 23100,
        nonCashExpense: 15800,
        ebit: 22674,
        interestExpense: 13100,
        taxRate: 0.28,
        preferredDividends: 0,
        cash: 23400,
        mktSec: 5100,
        receivables: 20100,
        avgReceivables: 19300,
        inventory: 15900,
        avgInventory: 15050,
        otherCurrentAssets: 7100,
        payables: 27400,
        avgPayables: 26100,
        otherCurrentLiabilities: 20200,
        shortTermDebt: 15688,
        longTermDebt: 306970,
        totalAssets: 663170,
        avgTotalAssets: (663170 + 559688) / 2, // 611,429
        netFixedAssets: 548000,
        avgNetFixedAssets: 506500,
        totalEquity: 182352,
        avgTotalEquity: (182352 + 118419) / 2, // 150,385.5
        otherNonCurrentLiabilities: 480818 - 27400 - 20200 - 15688 - 306970,
        hasExactAverageBalance: true,
      },
      {
        label: 'FY17',
        revenue: 177136,
        cogs: 109400,
        sgaAndRd: 25200,
        nonCashExpense: 18500,
        ebit: 24036,
        interestExpense: 15600,
        taxRate: 0.28,
        preferredDividends: 0,
        cash: 20400,
        mktSec: 4600,
        receivables: 21500,
        avgReceivables: 20800,
        inventory: 18800,
        avgInventory: 17350,
        otherCurrentAssets: 7800,
        payables: 29600,
        avgPayables: 28500,
        otherCurrentLiabilities: 22100,
        shortTermDebt: 18530,
        longTermDebt: 336770,
        totalAssets: 710009,
        avgTotalAssets: (710009 + 663170) / 2, // 686,589.5
        netFixedAssets: 590000,
        avgNetFixedAssets: 569000,
        totalEquity: 175942,
        avgTotalEquity: (175942 + 182352) / 2, // 179,147
        otherNonCurrentLiabilities: 534067 - 29600 - 22100 - 18530 - 336770,
        hasExactAverageBalance: true,
      },
    ],
  },
  // 2: Canadian Mfg Current vs Quick divergence (LM 11 Example 13, Exhibits 29-30)
  {
    id: 'canadian-mfg',
    name: 'Canadian Mfg. (Current vs. Quick)',
    currencyUnit: 'CAD M',
    citation: 'LM 11, Ex. 13 (Exhibits 29–30)',
    note: 'Current ratio (1.6 / 1.9 / 2.1), Quick ratio (1.0 / 0.9 / 0.8), DOH (30 / 45 / 55), and DSO (30 / 28 / 24) match Exhibits 29–30 verbatim.',
    periods: [
      {
        label: 'FY8',
        revenue: (50 * 365) / 30,
        cogs: (60 * 365) / 30,
        sgaAndRd: 120,
        nonCashExpense: 30,
        ebit: 72,
        interestExpense: 18,
        taxRate: 0.26,
        preferredDividends: 0,
        cash: 38,
        mktSec: 12,
        receivables: 50,
        avgReceivables: 50,
        inventory: 60,
        avgInventory: 60,
        otherCurrentAssets: 0,
        payables: 58,
        avgPayables: 58,
        otherCurrentLiabilities: 22,
        shortTermDebt: 20,
        longTermDebt: 140,
        totalAssets: 480,
        avgTotalAssets: 470,
        netFixedAssets: 320,
        avgNetFixedAssets: 315,
        totalEquity: 220,
        avgTotalEquity: 215,
        otherNonCurrentLiabilities: 20,
        hasExactAverageBalance: true,
      },
      {
        label: 'FY9',
        revenue: (48 * 365) / 28,
        cogs: (100 * 365) / 45,
        sgaAndRd: 126,
        nonCashExpense: 32,
        ebit: 66,
        interestExpense: 20,
        taxRate: 0.26,
        preferredDividends: 0,
        cash: 32,
        mktSec: 10,
        receivables: 48,
        avgReceivables: 48,
        inventory: 100,
        avgInventory: 100,
        otherCurrentAssets: 0,
        payables: 54,
        avgPayables: 54,
        otherCurrentLiabilities: 21,
        shortTermDebt: 25,
        longTermDebt: 155,
        totalAssets: 525,
        avgTotalAssets: 502.5,
        netFixedAssets: 335,
        avgNetFixedAssets: 327.5,
        totalEquity: 245,
        avgTotalEquity: 232.5,
        otherNonCurrentLiabilities: 25,
        hasExactAverageBalance: true,
      },
      {
        label: 'FY10',
        revenue: (44 * 365) / 24,
        cogs: (130 * 365) / 55,
        sgaAndRd: 132,
        nonCashExpense: 34,
        ebit: 54,
        interestExpense: 23,
        taxRate: 0.26,
        preferredDividends: 0,
        cash: 28,
        mktSec: 8,
        receivables: 44,
        avgReceivables: 44,
        inventory: 130,
        avgInventory: 130,
        otherCurrentAssets: 0,
        payables: 50,
        avgPayables: 50,
        otherCurrentLiabilities: 20,
        shortTermDebt: 30,
        longTermDebt: 175,
        totalAssets: 565,
        avgTotalAssets: 545,
        netFixedAssets: 355,
        avgNetFixedAssets: 345,
        totalEquity: 260,
        avgTotalEquity: 252.5,
        otherNonCurrentLiabilities: 30,
        hasExactAverageBalance: true,
      },
    ],
  },
  // 3: SAP Balance Sheet & Solvency (LM 3 Ratio Analysis Knowledge Check)
  {
    id: 'sap-bs',
    name: 'SAP Group (BS & Solvency FY16–17)',
    currencyUnit: 'EUR M',
    citation: 'LM 3, Ratio Analysis KC Q1–Q3',
    note: 'All balance-sheet items match LM 3 verbatim. Cash ratio is 0.49 in 2017 vs. 0.50 in 2016 (correcting the source prose erratum). IS lines are illustrative for activity/profitability views.',
    periods: [
      {
        label: 'FY16',
        revenue: 22062,
        cogs: 6602,
        sgaAndRd: 10326,
        nonCashExpense: 1272,
        ebit: 5134,
        interestExpense: 210,
        taxRate: 0.26,
        preferredDividends: 0,
        cash: 3702,
        mktSec: 1124,
        receivables: 5924,
        avgReceivables: 5600,
        inventory: 814, // remaining current assets above cash + mkt sec + AR (11,564 - 10,750)
        avgInventory: 790,
        otherCurrentAssets: 0,
        payables: 1210,
        avgPayables: 1180,
        otherCurrentLiabilities: 9674 - 1210 - 1813,
        shortTermDebt: 1813,
        longTermDebt: 6481,
        totalAssets: 44277,
        avgTotalAssets: 44277, // LM 3 Ex. 13 uses ending TA / ending SE
        netFixedAssets: 2580,
        avgNetFixedAssets: 2490,
        totalEquity: 26397,
        avgTotalEquity: 26397,
        otherNonCurrentLiabilities: 44277 - 26397 - 9674 - 6481,
        hasExactAverageBalance: false,
      },
      {
        label: 'FY17',
        revenue: 23461,
        cogs: 7076,
        sgaAndRd: 11508,
        nonCashExpense: 1255,
        ebit: 4877,
        interestExpense: 195,
        taxRate: 0.26,
        preferredDividends: 0,
        cash: 4011,
        mktSec: 990,
        receivables: 5899,
        avgReceivables: 5911.5,
        inventory: 1030, // remaining current assets above cash + mkt sec + AR (11,930 - 10,900)
        avgInventory: 922,
        otherCurrentAssets: 0,
        payables: 1380,
        avgPayables: 1295,
        otherCurrentLiabilities: 10210 - 1380 - 1561,
        shortTermDebt: 1561,
        longTermDebt: 5034,
        totalAssets: 42497,
        avgTotalAssets: 42497, // LM 3 Ex. 13 uses ending TA / ending SE
        netFixedAssets: 2967,
        avgNetFixedAssets: 2773.5,
        totalEquity: 25540,
        avgTotalEquity: 25540,
        otherNonCurrentLiabilities: 42497 - 25540 - 10210 - 5034,
        hasExactAverageBalance: false,
      },
    ],
  },
];

export interface RatioProfileOutput {
  categoryTab: number;
  categoryLabel: string;
  casePreset: number;
  caseStudy: CaseStudyDataset;
  daysInPeriod: number;
  periods: ComputedPeriodRatios[];
  baselinePeriods: ComputedPeriodRatios[];
  latest: ComputedPeriodRatios;
  baselineLatest: ComputedPeriodRatios;
  previous: ComputedPeriodRatios;
  hasAnyShock: boolean;
  /** Difference: latest Fixed Charge Coverage - latest Interest Coverage */
  coverageCompression: number;
  /** Difference: shocked latest Current - baseline latest Current */
  currentDelta: number;
  /** Difference: shocked latest Quick - baseline latest Quick */
  quickDelta: number;
  /** Difference: shocked latest CCC - baseline latest CCC (days) */
  cccDelta: number;
}

function evaluatePeriod(
  p: PeriodStatement,
  shocks: {
    invShock: number;
    arShock: number;
    apShock: number;
    debtShock: number;
    leasePayment: number;
    ebitShock: number;
    daysInPeriod: number;
  },
): ComputedPeriodRatios {
  const days = clamp(shocks.daysInPeriod, 360, 366);

  // Inventory shock: draw 40% from cash (clamped to available cash) and 60% from
  // non-current funding so an inventory buildup raises Current while compressing Quick.
  const invDelta = p.inventory * shocks.invShock;
  const shockedInventory = Math.max(0, p.inventory + invDelta);
  const shockedAvgInventory = Math.max(0, p.avgInventory * (1 + shocks.invShock));

  const rawCashDraw = invDelta > 0 ? Math.min(p.cash, invDelta * 0.4) : invDelta * 0.4;
  const shockedCash = Math.max(0, p.cash - rawCashDraw);

  const arDelta = p.receivables * shocks.arShock;
  const shockedAr = Math.max(0, p.receivables + arDelta);
  const shockedAvgAr = Math.max(0, p.avgReceivables * (1 + shocks.arShock));

  const apDelta = p.payables * shocks.apShock;
  const shockedAp = Math.max(0, p.payables + apDelta);
  const shockedAvgAp = Math.max(0, p.avgPayables * (1 + shocks.apShock));

  const stDebtDelta = p.shortTermDebt * shocks.debtShock;
  const ltDebtDelta = p.longTermDebt * shocks.debtShock;
  const shockedStDebt = Math.max(0, p.shortTermDebt + stDebtDelta);
  const shockedLtDebt = Math.max(0, p.longTermDebt + ltDebtDelta);
  const totalDebt = shockedStDebt + shockedLtDebt;

  const currentAssets = shockedCash + p.mktSec + shockedAr + shockedInventory + p.otherCurrentAssets;
  const quickAssets = shockedCash + p.mktSec + shockedAr;
  const currentLiabilities = shockedAp + p.otherCurrentLiabilities + shockedStDebt;
  const workingCapital = currentAssets - currentLiabilities;

  const baseCa = p.cash + p.mktSec + p.receivables + p.inventory + p.otherCurrentAssets;
  const caDelta = currentAssets - baseCa;
  const totalAssets = Math.max(1e-6, p.totalAssets + caDelta);
  const avgTotalAssets = Math.max(1e-6, p.avgTotalAssets + caDelta);

  const totalEquity = Math.max(1e-6, p.totalEquity);
  const avgTotalEquity = Math.max(1e-6, p.avgTotalEquity);
  const totalCapital = totalDebt + totalEquity;
  const avgTotalCapital = Math.max(1e-6, avgTotalEquity + totalDebt);

  // EBIT and profitability shocks
  const ebit = p.ebit * (1 + shocks.ebitShock);
  const grossProfit = p.revenue - p.cogs;
  const ebitda = ebit + p.nonCashExpense;
  // Scale interest expense slightly with debt shock so solvency reacts realistically
  const interestExpense = Math.max(0, p.interestExpense * (1 + Math.max(-0.9, shocks.debtShock) * 0.5));
  const ebt = ebit - interestExpense;
  const netIncome = ebt * (1 - p.taxRate);
  const annualCashExpenditures = Math.max(1e-6, p.cogs + p.sgaAndRd - p.nonCashExpense);

  // Activity
  const invTurnover = computeInventoryTurnover(p.cogs, shockedAvgInventory);
  const arTurnover = computeReceivablesTurnover(p.revenue, shockedAvgAr);
  const apTurnover = computePayablesTurnover(p.cogs, shockedAvgAp);
  const doh = computeDaysFromTurnover(invTurnover, days);
  const dso = computeDaysFromTurnover(arTurnover, days);
  const dpo = computeDaysFromTurnover(apTurnover, days);
  const wcTurnover = computeWorkingCapitalTurnover(p.revenue, workingCapital);
  const fixedAssetTurnover = computeFixedAssetTurnover(p.revenue, p.avgNetFixedAssets);
  const totalAssetTurnover = computeTotalAssetTurnover(p.revenue, avgTotalAssets);

  // Liquidity
  const currentRatio = computeCurrentRatio(currentAssets, currentLiabilities);
  const quickRatio = computeQuickRatio(shockedCash, p.mktSec, shockedAr, currentLiabilities);
  const cashRatio = computeCashRatio(shockedCash, p.mktSec, currentLiabilities);
  const defensiveInterval = computeDefensiveIntervalRatio(
    shockedCash,
    p.mktSec,
    shockedAr,
    annualCashExpenditures,
    days,
  );
  const ccc = computeCashConversionCycle(doh, dso, dpo);

  // Solvency
  const debtToAssets = computeDebtToAssets(totalDebt, totalAssets);
  const debtToCapital = computeDebtToCapital(totalDebt, totalEquity);
  const debtToEquity = computeDebtToEquity(totalDebt, totalEquity);
  const longTermDebtToEquity = computeDebtToEquity(shockedLtDebt, totalEquity);
  const financialLeverage = computeFinancialLeverage(avgTotalAssets, avgTotalEquity);
  const debtToEbitda = computeDebtToEbitda(totalDebt, ebitda);
  const interestCoverage = computeInterestCoverage(ebit, interestExpense);
  const fixedChargeCoverage = computeFixedChargeCoverage(
    ebit,
    interestExpense,
    shocks.leasePayment,
  );

  // Profitability
  const gpm = computeGrossProfitMargin(grossProfit, p.revenue);
  const opm = computeOperatingProfitMargin(ebit, p.revenue);
  const npm = computeNetProfitMargin(netIncome, p.revenue);
  const opRoa = computeOperatingRoa(ebit, avgTotalAssets);
  const adjRoa = computeAdjustedRoa(netIncome, interestExpense, p.taxRate, avgTotalAssets);
  const roic = computeRoic(ebit, p.taxRate, avgTotalCapital);
  const roce = computeRoce(netIncome, p.preferredDividends, avgTotalEquity);

  // Common-size (% of Total Assets & % of Revenue)
  const csBaseAssets = totalAssets;
  const csCash = computeVerticalCommonSize(shockedCash + p.mktSec, csBaseAssets);
  const csReceivables = computeVerticalCommonSize(shockedAr, csBaseAssets);
  const csInventory = computeVerticalCommonSize(shockedInventory, csBaseAssets);
  const csOtherCa = computeVerticalCommonSize(p.otherCurrentAssets, csBaseAssets);
  const csNonCurrentAssets = Math.max(0, 1 - (csCash + csReceivables + csInventory + csOtherCa));

  const csLiabilityBase = Math.max(
    1e-6,
    currentLiabilities + shockedLtDebt + p.otherNonCurrentLiabilities + totalEquity,
  );
  const csCurrentLiab = computeVerticalCommonSize(currentLiabilities, csLiabilityBase);
  const csNonCurrentDebt = computeVerticalCommonSize(shockedLtDebt, csLiabilityBase);
  const csOtherNonCurrentLiab = computeVerticalCommonSize(
    p.otherNonCurrentLiabilities,
    csLiabilityBase,
  );
  const csEquity = computeVerticalCommonSize(totalEquity, csLiabilityBase);

  const csCogs = computeVerticalCommonSize(p.cogs, p.revenue);
  const csOperatingExp = computeVerticalCommonSize(Math.max(0, grossProfit - ebit), p.revenue);
  const csNetIncome = computeVerticalCommonSize(netIncome, p.revenue);

  return {
    label: p.label,
    invTurnover,
    arTurnover,
    apTurnover,
    doh,
    dso,
    dpo,
    wcTurnover,
    fixedAssetTurnover,
    totalAssetTurnover,
    currentRatio,
    quickRatio,
    cashRatio,
    defensiveInterval,
    ccc,
    debtToAssets,
    debtToCapital,
    debtToEquity,
    longTermDebtToEquity,
    financialLeverage,
    debtToEbitda,
    interestCoverage,
    fixedChargeCoverage,
    gpm,
    opm,
    npm,
    opRoa,
    adjRoa,
    roic,
    roce,
    csCash,
    csReceivables,
    csInventory,
    csOtherCa,
    csNonCurrentAssets,
    csCurrentLiab,
    csNonCurrentDebt,
    csOtherNonCurrentLiab,
    csEquity,
    csCogs,
    csOperatingExp,
    csNetIncome,
    totalDebt,
    totalCapital,
    ebitda,
    currentAssets,
    currentLiabilities,
    quickAssets,
    totalAssets,
    totalEquity,
    revenue: p.revenue,
    netIncome,
    workingCapital,
  };
}

export function computeRatioProfile(rawParams: RatioProfileParams): RatioProfileOutput {
  const categoryTab = Math.round(clamp(rawParams.categoryTab, 0, 3));
  const casePreset = Math.round(clamp(rawParams.casePreset, 0, 3));
  const invShock = clamp(rawParams.invShock, -0.5, 1.0);
  const arShock = clamp(rawParams.arShock, -0.5, 1.0);
  const apShock = clamp(rawParams.apShock, -0.5, 1.0);
  const debtShock = clamp(rawParams.debtShock, -0.5, 1.0);
  const leasePayment = Math.max(0, clamp(rawParams.leasePayment, 0, 500));
  const ebitShock = clamp(rawParams.ebitShock, -0.5, 0.5);
  const daysInPeriod = Math.round(clamp(rawParams.daysInPeriod, 360, 366));

  const caseStudy =
    RATIO_PROFILE_CASE_STUDIES[casePreset] ?? RATIO_PROFILE_CASE_STUDIES[0]!;

  const noShocks = {
    invShock: 0,
    arShock: 0,
    apShock: 0,
    debtShock: 0,
    leasePayment: 0,
    ebitShock: 0,
    daysInPeriod,
  };
  const liveShocks = {
    invShock,
    arShock,
    apShock,
    debtShock,
    leasePayment,
    ebitShock,
    daysInPeriod,
  };

  const baselinePeriods = caseStudy.periods.map((p) => evaluatePeriod(p, noShocks));
  const periods = caseStudy.periods.map((p) => evaluatePeriod(p, liveShocks));

  const latestIdx = periods.length - 1;
  const prevIdx = Math.max(0, latestIdx - 1);
  const latest = periods[latestIdx]!;
  const baselineLatest = baselinePeriods[latestIdx]!;
  const previous = periods[prevIdx]!;

  const hasAnyShock =
    Math.abs(invShock) > 1e-6 ||
    Math.abs(arShock) > 1e-6 ||
    Math.abs(apShock) > 1e-6 ||
    Math.abs(debtShock) > 1e-6 ||
    leasePayment > 1e-6 ||
    Math.abs(ebitShock) > 1e-6;

  return {
    categoryTab,
    categoryLabel: RATIO_PROFILE_CATEGORY_LABELS[categoryTab] ?? 'Liquidity & CCC',
    casePreset,
    caseStudy,
    daysInPeriod,
    periods,
    baselinePeriods,
    latest,
    baselineLatest,
    previous,
    hasAnyShock,
    coverageCompression: latest.fixedChargeCoverage - latest.interestCoverage,
    currentDelta: latest.currentRatio - baselineLatest.currentRatio,
    quickDelta: latest.quickRatio - baselineLatest.quickRatio,
    cccDelta: latest.ccc - baselineLatest.ccc,
  };
}
