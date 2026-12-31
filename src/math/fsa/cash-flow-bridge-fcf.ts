/**
 * Pure TypeScript math engine for 2027 CFA Level I Volume 4 (Financial Statement Analysis),
 * Learning Modules 4 & 5: Direct/Indirect Cash Flow Bridge, Free Cash Flow (FCFF/FCFE),
 * Common-Size Cash Flows, and Coverage Ratios.
 *
 * Zero React/DOM imports. Deterministic outputs.
 */

export type CashFlowBridgeViewMode = 0 | 1 | 2;
export type InterestClassification = 0 | 1; // 0 = US GAAP (CFO), 1 = IFRS (CFF)

export interface CashFlowBridgeParams {
  /** 0: Indirect CFO -> FCFF -> FCFE waterfall, 1: Direct vs Indirect parity, 2: Common-size & coverage ratios */
  viewMode: number;
  /** 0: US GAAP (interest paid in CFO), 1: IFRS (interest paid classified in CFF) */
  ifrsInterestInCff: number;
  revenue: number;
  cogs: number;
  depreciation: number;
  gainOnSale: number;
  taxRate: number;
  deltaAR: number;
  deltaInventory: number;
  deltaAP: number;
  netCapex: number;
  cashInterestPaid: number;
  netBorrowing: number;
  [key: string]: number;
}

export const DEFAULT_CASH_FLOW_BRIDGE_PARAMS: CashFlowBridgeParams = {
  viewMode: 0,
  ifrsInterestInCff: 0,
  revenue: 23598,
  cogs: 11456,
  depreciation: 1052,
  gainOnSale: 205,
  taxRate: 0.34,
  deltaAR: 55,
  deltaInventory: 707,
  deltaAP: 263,
  netCapex: 538,
  cashInterestPaid: 258,
  netBorrowing: -500,
};

/**
 * Acme Corporation 2018 baseline operating/working-capital items not exposed as sliders.
 * Derived directly from 2027 CFA L1 V4 LM 4 (Ex. 11-25) & LM 5 (Ex. 3, 5, 7, 8).
 *
 * Note on Appendix errata:
 * - CFF = -(500 debt repayment + 600 stock repurchase + 1,120 dividends) = -2,220
 *   (correcting the source PDF typo of -2,120 on p. 173).
 * - Common-size % net revenue divides by accrual Revenue (23,598), not cash collected (23,543).
 */
export const ACME_BASELINE_CONSTANTS = {
  salaryExpense: 4123,
  otherOpEx: 3577,
  deltaPrepaid: -23,
  deltaSalaryPayable: 10,
  deltaInterestPayable: -12,
  deltaTaxPayable: 5,
  deltaOtherAccrued: 22,
  grossCapex: 1300,
  equipmentSaleProceeds: 762,
  stockRepurchase: 600,
  dividendsPaid: 1120,
  // Illustrative balance-sheet denominators for secondary cash flow ratios
  totalDebt: 4500,
  avgTotalAssets: 21000,
  avgEquity: 11000,
  exactTaxRate: 1139 / 3349,
} as const;

export interface EquipmentSaleResult {
  costSold: number;
  accumDeprSold: number;
  bookValueSold: number;
  gainOrLoss: number;
  cashProceeds: number;
}

export interface DirectCfoComponents {
  cashFromCustomers: number;
  cashPaidToSuppliers: number;
  cashPaidToEmployees: number;
  cashPaidForOtherOpEx: number;
  cashPaidForInterest: number;
  cashPaidForTaxes: number;
  cfoUsGaap: number;
  cfoReported: number;
}

export interface IndirectCfoComponents {
  netIncome: number;
  depreciation: number;
  nonOpGainAdjustment: number;
  deltaARAdjustment: number;
  deltaInventoryAdjustment: number;
  deltaPrepaidAdjustment: number;
  deltaAPAdjustment: number;
  deltaSalaryPayableAdjustment: number;
  deltaInterestPayableAdjustment: number;
  deltaTaxPayableAdjustment: number;
  deltaOtherAccruedAdjustment: number;
  totalWorkingCapitalAdjustment: number;
  cfoUsGaap: number;
  ifrsInterestReclass: number;
  cfoReported: number;
}

export interface FreeCashFlowResult {
  fcffFromNi: number;
  fcffFromCfo: number;
  /** Under IFRS (interest paid in CFF), deduct t * Int_paid to preserve FCFF invariance */
  interestTaxAdjustment: number;
  fcfe: number;
  ifrsFcfeInterestDeduction: number;
  wcInvestment: number;
}

export interface CommonSizeCashFlow {
  cfoPct: number;
  cfiPct: number;
  cffPct: number;
  netChangeInCashPct: number;
}

export interface CashFlowRatios {
  cfToRevenue: number;
  cashRoa: number;
  cashRoe: number;
  cashToIncome: number;
  debtCoverage: number;
  interestCoverage: number;
  reinvestment: number;
  dividendPayment: number;
  cfoToNi: number;
}

export type EarningsQualityStatus = 'strong' | 'acceptable' | 'weak' | 'ap-stretched';

export interface WaterfallStep {
  id: string;
  label: string;
  shortLabel: string;
  delta: number;
  start: number;
  end: number;
  kind: 'total' | 'positive' | 'negative' | 'subtotal';
  group: 'cfo' | 'fcff' | 'fcfe';
}

export interface ParityBar {
  id: string;
  label: string;
  amount: number;
  kind: 'inflow' | 'outflow' | 'total';
}

export interface CashFlowBridgeResult {
  params: CashFlowBridgeParams;
  viewMode: CashFlowBridgeViewMode;
  isIfrsInterestInCff: boolean;
  operatingIncome: number;
  ebt: number;
  interestExpense: number;
  taxExpense: number;
  netIncome: number;
  direct: DirectCfoComponents;
  indirect: IndirectCfoComponents;
  parityGap: number;
  cfi: number;
  cffUsGaap: number;
  cffReported: number;
  netChangeInCash: number;
  fcf: FreeCashFlowResult;
  commonSize: CommonSizeCashFlow;
  ratios: CashFlowRatios;
  qualityStatus: EarningsQualityStatus;
  qualityMessage: string;
  apStretchFlag: boolean;
  waterfallSteps: WaterfallStep[];
  directParityBars: ParityBar[];
  indirectParityBars: ParityBar[];
  grossCapex: number;
  saleProceeds: number;
  dividendsPaid: number;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function safeDivide(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || Math.abs(denominator) < 1e-9) {
    return 0;
  }
  return numerator / denominator;
}

/**
 * Sanitizes input parameters to prevent NaN/Infinity or out-of-range values.
 */
export function sanitizeCashFlowBridgeParams(
  raw: Partial<CashFlowBridgeParams>,
): CashFlowBridgeParams {
  const modeRaw = Math.round(finiteOr(raw.viewMode ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.viewMode, 0));
  const viewMode = clamp(modeRaw, 0, 2);
  const ifrsRaw = Math.round(
    finiteOr(raw.ifrsInterestInCff ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.ifrsInterestInCff, 0),
  );
  const ifrsInterestInCff = ifrsRaw >= 1 ? 1 : 0;

  return {
    viewMode,
    ifrsInterestInCff,
    revenue: Math.max(1, finiteOr(raw.revenue ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.revenue, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.revenue)),
    cogs: Math.max(0, finiteOr(raw.cogs ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cogs, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cogs)),
    depreciation: Math.max(0, finiteOr(raw.depreciation ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.depreciation, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.depreciation)),
    gainOnSale: finiteOr(raw.gainOnSale ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.gainOnSale, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.gainOnSale),
    taxRate: clamp(finiteOr(raw.taxRate ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.taxRate, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.taxRate), 0, 0.75),
    deltaAR: finiteOr(raw.deltaAR ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaAR, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaAR),
    deltaInventory: finiteOr(raw.deltaInventory ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaInventory, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaInventory),
    deltaAP: finiteOr(raw.deltaAP ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaAP, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaAP),
    netCapex: Math.max(0, finiteOr(raw.netCapex ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.netCapex, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.netCapex)),
    cashInterestPaid: Math.max(0, finiteOr(raw.cashInterestPaid ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cashInterestPaid, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cashInterestPaid)),
    netBorrowing: finiteOr(raw.netBorrowing ?? DEFAULT_CASH_FLOW_BRIDGE_PARAMS.netBorrowing, DEFAULT_CASH_FLOW_BRIDGE_PARAMS.netBorrowing),
  };
}

/**
 * Pure helper: PP&E roll-forward and cash proceeds from equipment sale (LM 4, pp. 154-155).
 * Verified against Copper Inc. ($16M), Silverago Inc. ($1M), and Acme Corp. ($762).
 */
export function computeEquipmentSaleProceeds(input: {
  begEquip: number;
  capex: number;
  endEquip: number;
  begAccumDepr: number;
  depreciationExpense: number;
  endAccumDepr: number;
  gainOrLoss: number;
}): EquipmentSaleResult {
  const costSold = finiteOr(input.begEquip, 0) + finiteOr(input.capex, 0) - finiteOr(input.endEquip, 0);
  const accumDeprSold =
    finiteOr(input.begAccumDepr, 0) +
    finiteOr(input.depreciationExpense, 0) -
    finiteOr(input.endAccumDepr, 0);
  const bookValueSold = costSold - accumDeprSold;
  const gainOrLoss = finiteOr(input.gainOrLoss, 0);
  const cashProceeds = bookValueSold + gainOrLoss;

  return { costSold, accumDeprSold, bookValueSold, gainOrLoss, cashProceeds };
}

/**
 * Pure helper: Dividends paid bridge from retained earnings (LM 4, p. 157).
 */
export function computeDividendsPaid(begRE: number, netIncome: number, endRE: number): number {
  return finiteOr(begRE, 0) + finiteOr(netIncome, 0) - finiteOr(endRE, 0);
}

/**
 * Pure helper: Direct-method CFO components (LM 4, pp. 144-149).
 */
export function computeDirectCfo(input: {
  revenue: number;
  deltaAR: number;
  cogs: number;
  deltaInventory: number;
  deltaAP: number;
  salaryExpense: number;
  deltaSalaryPayable: number;
  otherOpEx: number;
  deltaPrepaid: number;
  deltaOtherAccrued: number;
  interestExpense: number;
  deltaInterestPayable: number;
  taxExpense: number;
  deltaTaxPayable: number;
  ifrsInterestInCff?: boolean;
}): DirectCfoComponents {
  const cashFromCustomers = input.revenue - input.deltaAR;
  const cashPaidToSuppliers = input.cogs + input.deltaInventory - input.deltaAP;
  const cashPaidToEmployees = input.salaryExpense - input.deltaSalaryPayable;
  const cashPaidForOtherOpEx = input.otherOpEx + input.deltaPrepaid - input.deltaOtherAccrued;
  const cashPaidForInterest = input.interestExpense - input.deltaInterestPayable;
  const cashPaidForTaxes = input.taxExpense - input.deltaTaxPayable;

  const cfoUsGaap =
    cashFromCustomers -
    cashPaidToSuppliers -
    cashPaidToEmployees -
    cashPaidForOtherOpEx -
    cashPaidForInterest -
    cashPaidForTaxes;

  const cfoReported = input.ifrsInterestInCff ? cfoUsGaap + cashPaidForInterest : cfoUsGaap;

  return {
    cashFromCustomers,
    cashPaidToSuppliers,
    cashPaidToEmployees,
    cashPaidForOtherOpEx,
    cashPaidForInterest,
    cashPaidForTaxes,
    cfoUsGaap,
    cfoReported,
  };
}

/**
 * Pure helper: Indirect-method CFO reconciliation (LM 4, pp. 150-152).
 */
export function computeIndirectCfo(input: {
  netIncome: number;
  depreciation: number;
  gainOnSale: number;
  deltaAR: number;
  deltaInventory: number;
  deltaPrepaid: number;
  deltaAP: number;
  deltaSalaryPayable: number;
  deltaInterestPayable: number;
  deltaTaxPayable: number;
  deltaOtherAccrued: number;
  cashInterestPaid: number;
  ifrsInterestInCff?: boolean;
}): IndirectCfoComponents {
  const nonOpGainAdjustment = -input.gainOnSale;
  const deltaARAdjustment = -input.deltaAR;
  const deltaInventoryAdjustment = -input.deltaInventory;
  const deltaPrepaidAdjustment = -input.deltaPrepaid;
  const deltaAPAdjustment = input.deltaAP;
  const deltaSalaryPayableAdjustment = input.deltaSalaryPayable;
  const deltaInterestPayableAdjustment = input.deltaInterestPayable;
  const deltaTaxPayableAdjustment = input.deltaTaxPayable;
  const deltaOtherAccruedAdjustment = input.deltaOtherAccrued;

  const totalWorkingCapitalAdjustment =
    deltaARAdjustment +
    deltaInventoryAdjustment +
    deltaPrepaidAdjustment +
    deltaAPAdjustment +
    deltaSalaryPayableAdjustment +
    deltaInterestPayableAdjustment +
    deltaTaxPayableAdjustment +
    deltaOtherAccruedAdjustment;

  const cfoUsGaap =
    input.netIncome +
    input.depreciation +
    nonOpGainAdjustment +
    totalWorkingCapitalAdjustment;

  const ifrsInterestReclass = input.ifrsInterestInCff ? input.cashInterestPaid : 0;
  const cfoReported = cfoUsGaap + ifrsInterestReclass;

  return {
    netIncome: input.netIncome,
    depreciation: input.depreciation,
    nonOpGainAdjustment,
    deltaARAdjustment,
    deltaInventoryAdjustment,
    deltaPrepaidAdjustment,
    deltaAPAdjustment,
    deltaSalaryPayableAdjustment,
    deltaInterestPayableAdjustment,
    deltaTaxPayableAdjustment,
    deltaOtherAccruedAdjustment,
    totalWorkingCapitalAdjustment,
    cfoUsGaap,
    ifrsInterestReclass,
    cfoReported,
  };
}

/**
 * Pure helper: Free cash flow measures (FCFF & FCFE) proving invariance across
 * US GAAP (interest in CFO) and IFRS (interest in CFF) classifications.
 *
 * - US GAAP: FCFF = CFO_GAAP + Int_paid * (1 - t) - FCInv
 *            FCFE = CFO_GAAP - FCInv + NetBorrowing
 * - IFRS (interest paid in CFF, tax paid still in CFO):
 *            FCFF = CFO_IFRS - t * Int_paid - FCInv   (identically equal to US GAAP!)
 *            FCFE = CFO_IFRS - Int_paid - FCInv + NetBorrowing
 *
 * Also computes FCFF directly from NI:
 *            FCFF = NI + (Depr - Gain) + Int_paid * (1 - t) - FCInv - WCInv
 */
export function computeFreeCashFlows(input: {
  netIncome: number;
  depreciation: number;
  gainOnSale: number;
  totalWorkingCapitalAdjustment: number;
  cfoReported: number;
  cashInterestPaid: number;
  taxRate: number;
  netCapex: number;
  netBorrowing: number;
  ifrsInterestInCff?: boolean;
}): FreeCashFlowResult {
  const taxRate = clamp(finiteOr(input.taxRate, 0), 0, 0.75);
  const wcInvestment = -input.totalWorkingCapitalAdjustment;
  const ncc = input.depreciation - input.gainOnSale;
  const afterTaxInterest = input.cashInterestPaid * (1 - taxRate);

  const fcffFromNi = input.netIncome + ncc + afterTaxInterest - input.netCapex - wcInvestment;

  const interestTaxAdjustment = input.ifrsInterestInCff
    ? -input.cashInterestPaid * taxRate
    : afterTaxInterest;

  const fcffFromCfo = input.cfoReported + interestTaxAdjustment - input.netCapex;

  const ifrsFcfeInterestDeduction = input.ifrsInterestInCff ? -input.cashInterestPaid : 0;
  const fcfe =
    input.cfoReported + ifrsFcfeInterestDeduction - input.netCapex + input.netBorrowing;

  return {
    fcffFromNi,
    fcffFromCfo,
    interestTaxAdjustment,
    fcfe,
    ifrsFcfeInterestDeduction,
    wcInvestment,
  };
}

/**
 * Pure helper: Common-size cash flow percentages relative to accrual net revenue (LM 5, Ex. 5).
 */
export function computeCommonSizeCashFlow(
  cfo: number,
  cfi: number,
  cff: number,
  netRevenue: number,
): CommonSizeCashFlow {
  const netChangeInCash = cfo + cfi + cff;
  return {
    cfoPct: safeDivide(cfo, netRevenue),
    cfiPct: safeDivide(cfi, netRevenue),
    cffPct: safeDivide(cff, netRevenue),
    netChangeInCashPct: safeDivide(netChangeInCash, netRevenue),
  };
}

/**
 * Pure helper: Cash flow performance and coverage ratios (LM 5 Exhibit 9, pp. 180-181).
 * Interest coverage remains invariant across US GAAP and IFRS interest-in-CFF classification.
 */
export function computeCashFlowRatios(input: {
  cfoReported: number;
  revenue: number;
  operatingIncome: number;
  netIncome: number;
  cashInterestPaid: number;
  cashTaxesPaid: number;
  grossCapex: number;
  dividendsPaid: number;
  totalDebt: number;
  avgTotalAssets: number;
  avgEquity: number;
  ifrsInterestInCff?: boolean;
}): CashFlowRatios {
  const interestInNumerator = input.ifrsInterestInCff ? 0 : input.cashInterestPaid;
  return {
    cfToRevenue: safeDivide(input.cfoReported, input.revenue),
    cashRoa: safeDivide(input.cfoReported, input.avgTotalAssets),
    cashRoe: safeDivide(input.cfoReported, input.avgEquity),
    cashToIncome: safeDivide(input.cfoReported, input.operatingIncome),
    debtCoverage: safeDivide(input.cfoReported, input.totalDebt),
    interestCoverage: safeDivide(
      input.cfoReported + interestInNumerator + input.cashTaxesPaid,
      input.cashInterestPaid,
    ),
    reinvestment: safeDivide(input.cfoReported, input.grossCapex),
    dividendPayment: safeDivide(input.cfoReported, input.dividendsPaid),
    cfoToNi: safeDivide(input.cfoReported, input.netIncome),
  };
}

/**
 * Primary visualizer computation entrypoint.
 */
export function computeCashFlowBridge(
  rawParams: CashFlowBridgeParams,
): CashFlowBridgeResult {
  const params = sanitizeCashFlowBridgeParams(rawParams);
  const viewMode = params.viewMode as CashFlowBridgeViewMode;
  const isIfrsInterestInCff = params.ifrsInterestInCff === 1;

  // Derived accrual income statement (keeps Direct CFO === Indirect CFO identically)
  const operatingIncome =
    params.revenue -
    params.cogs -
    ACME_BASELINE_CONSTANTS.salaryExpense -
    ACME_BASELINE_CONSTANTS.otherOpEx -
    params.depreciation;

  const interestExpense = params.cashInterestPaid + ACME_BASELINE_CONSTANTS.deltaInterestPayable;
  const ebt = operatingIncome + params.gainOnSale - interestExpense;
  const taxExpense = ebt * params.taxRate;
  const netIncome = ebt - taxExpense;

  const direct = computeDirectCfo({
    revenue: params.revenue,
    deltaAR: params.deltaAR,
    cogs: params.cogs,
    deltaInventory: params.deltaInventory,
    deltaAP: params.deltaAP,
    salaryExpense: ACME_BASELINE_CONSTANTS.salaryExpense,
    deltaSalaryPayable: ACME_BASELINE_CONSTANTS.deltaSalaryPayable,
    otherOpEx: ACME_BASELINE_CONSTANTS.otherOpEx,
    deltaPrepaid: ACME_BASELINE_CONSTANTS.deltaPrepaid,
    deltaOtherAccrued: ACME_BASELINE_CONSTANTS.deltaOtherAccrued,
    interestExpense,
    deltaInterestPayable: ACME_BASELINE_CONSTANTS.deltaInterestPayable,
    taxExpense,
    deltaTaxPayable: ACME_BASELINE_CONSTANTS.deltaTaxPayable,
    ifrsInterestInCff: isIfrsInterestInCff,
  });

  const indirect = computeIndirectCfo({
    netIncome,
    depreciation: params.depreciation,
    gainOnSale: params.gainOnSale,
    deltaAR: params.deltaAR,
    deltaInventory: params.deltaInventory,
    deltaPrepaid: ACME_BASELINE_CONSTANTS.deltaPrepaid,
    deltaAP: params.deltaAP,
    deltaSalaryPayable: ACME_BASELINE_CONSTANTS.deltaSalaryPayable,
    deltaInterestPayable: ACME_BASELINE_CONSTANTS.deltaInterestPayable,
    deltaTaxPayable: ACME_BASELINE_CONSTANTS.deltaTaxPayable,
    deltaOtherAccrued: ACME_BASELINE_CONSTANTS.deltaOtherAccrued,
    cashInterestPaid: params.cashInterestPaid,
    ifrsInterestInCff: isIfrsInterestInCff,
  });

  const parityGap = direct.cfoReported - indirect.cfoReported;

  const cfi = -params.netCapex;
  const cffUsGaap =
    params.netBorrowing -
    ACME_BASELINE_CONSTANTS.stockRepurchase -
    ACME_BASELINE_CONSTANTS.dividendsPaid;
  const cffReported = isIfrsInterestInCff ? cffUsGaap - params.cashInterestPaid : cffUsGaap;
  const netChangeInCash = indirect.cfoReported + cfi + cffReported;

  // For Reinvestment ratio: keep gross CapEx coherent when netCapex is changed
  const grossCapex = Math.max(
    params.netCapex,
    params.netCapex + ACME_BASELINE_CONSTANTS.equipmentSaleProceeds,
  );

  const fcf = computeFreeCashFlows({
    netIncome,
    depreciation: params.depreciation,
    gainOnSale: params.gainOnSale,
    totalWorkingCapitalAdjustment: indirect.totalWorkingCapitalAdjustment,
    cfoReported: indirect.cfoReported,
    cashInterestPaid: params.cashInterestPaid,
    taxRate: params.taxRate,
    netCapex: params.netCapex,
    netBorrowing: params.netBorrowing,
    ifrsInterestInCff: isIfrsInterestInCff,
  });

  const commonSize = computeCommonSizeCashFlow(
    indirect.cfoReported,
    cfi,
    cffReported,
    params.revenue,
  );

  const ratios = computeCashFlowRatios({
    cfoReported: indirect.cfoReported,
    revenue: params.revenue,
    operatingIncome,
    netIncome,
    cashInterestPaid: params.cashInterestPaid,
    cashTaxesPaid: direct.cashPaidForTaxes,
    grossCapex,
    dividendsPaid: ACME_BASELINE_CONSTANTS.dividendsPaid,
    totalDebt: ACME_BASELINE_CONSTANTS.totalDebt,
    avgTotalAssets: ACME_BASELINE_CONSTANTS.avgTotalAssets,
    avgEquity: ACME_BASELINE_CONSTANTS.avgEquity,
    ifrsInterestInCff: isIfrsInterestInCff,
  });

  // Earnings quality & AP stretching diagnostic (LM 10 integration)
  const apStretchFlag =
    params.deltaAP > 600 &&
    (indirect.cfoReported <= 0 || params.deltaAP > 0.28 * indirect.cfoReported);

  let qualityStatus: EarningsQualityStatus;
  let qualityMessage: string;

  if (netIncome <= 0) {
    qualityStatus = indirect.cfoReported > 0 ? 'acceptable' : 'weak';
    qualityMessage =
      indirect.cfoReported > 0
        ? 'Positive CFO despite net loss; monitor sustainability.'
        : 'Both net income and CFO are negative.';
  } else if (ratios.cfoToNi < 0.85) {
    qualityStatus = 'weak';
    qualityMessage = 'CFO lags net income; accrual buildup weighs on earnings quality.';
  } else if (apStretchFlag) {
    qualityStatus = 'ap-stretched';
    qualityMessage = 'Elevated payables expansion is inflating reported CFO.';
  } else if (ratios.cfoToNi >= 1.0) {
    qualityStatus = 'strong';
    qualityMessage = 'Cash conversion exceeds accounting earnings.';
  } else {
    qualityStatus = 'acceptable';
    qualityMessage = 'CFO tracks slightly below net income; watch working capital.';
  }

  // Build NI -> CFO -> FCFF -> FCFE waterfall steps
  const waterfallSteps: WaterfallStep[] = [];
  let cursor = 0;

  const pushTotal = (
    id: string,
    label: string,
    shortLabel: string,
    value: number,
    kind: 'total' | 'subtotal',
    group: 'cfo' | 'fcff' | 'fcfe',
  ) => {
    waterfallSteps.push({
      id,
      label,
      shortLabel,
      delta: value,
      start: 0,
      end: value,
      kind,
      group,
    });
    cursor = value;
  };

  const pushStep = (
    id: string,
    label: string,
    shortLabel: string,
    delta: number,
    group: 'cfo' | 'fcff' | 'fcfe',
  ) => {
    const start = cursor;
    const end = cursor + delta;
    waterfallSteps.push({
      id,
      label,
      shortLabel,
      delta,
      start,
      end,
      kind: delta >= 0 ? 'positive' : 'negative',
      group,
    });
    cursor = end;
  };

  pushTotal('ni', 'Net income', 'NI', netIncome, 'total', 'cfo');
  pushStep('depr', 'Depreciation add-back', '+Depr', params.depreciation, 'cfo');
  pushStep('gain', 'Non-op. gain reversal', '-Gain', -params.gainOnSale, 'cfo');
  pushStep('wc', 'Working capital Δ', '±ΔWC', indirect.totalWorkingCapitalAdjustment, 'cfo');
  if (isIfrsInterestInCff) {
    pushStep('ifrs-int', 'IFRS interest to CFF', '+Int*', params.cashInterestPaid, 'cfo');
  }
  pushTotal('cfo', 'Operating cash flow', 'CFO', indirect.cfoReported, 'subtotal', 'cfo');
  pushStep(
    'int-adj',
    isIfrsInterestInCff ? 'Less interest tax shield' : 'After-tax interest add-back',
    isIfrsInterestInCff ? '-t·Int' : '+Int(1-t)',
    fcf.interestTaxAdjustment,
    'fcff',
  );
  pushStep('fcinv', 'Net CapEx (FCInv)', '-FCInv', -params.netCapex, 'fcff');
  pushTotal('fcff', 'Free cash flow to firm', 'FCFF', fcf.fcffFromCfo, 'subtotal', 'fcff');
  pushStep(
    'fcfe-int',
    'Less after-tax interest',
    '-Int(1-t)',
    -params.cashInterestPaid * (1 - params.taxRate),
    'fcfe',
  );
  pushStep('borrowing', 'Net borrowing', '±Debt', params.netBorrowing, 'fcfe');
  pushTotal('fcfe', 'Free cash flow to equity', 'FCFE', fcf.fcfe, 'total', 'fcfe');

  // Direct vs Indirect parity bars
  const directParityBars: ParityBar[] = [
    { id: 'd-cust', label: 'Customers', amount: direct.cashFromCustomers, kind: 'inflow' },
    { id: 'd-supp', label: 'Suppliers', amount: -direct.cashPaidToSuppliers, kind: 'outflow' },
    { id: 'd-emp', label: 'Employees', amount: -direct.cashPaidToEmployees, kind: 'outflow' },
    { id: 'd-opex', label: 'Other OpEx', amount: -direct.cashPaidForOtherOpEx, kind: 'outflow' },
    ...(isIfrsInterestInCff
      ? []
      : [{ id: 'd-int', label: 'Interest', amount: -direct.cashPaidForInterest, kind: 'outflow' as const }]),
    { id: 'd-tax', label: 'Taxes', amount: -direct.cashPaidForTaxes, kind: 'outflow' },
    { id: 'd-total', label: 'Direct CFO', amount: direct.cfoReported, kind: 'total' },
  ];

  const indirectParityBars: ParityBar[] = [
    { id: 'i-ni', label: 'Net income', amount: indirect.netIncome, kind: 'inflow' },
    { id: 'i-depr', label: 'Depreciation', amount: indirect.depreciation, kind: 'inflow' },
    {
      id: 'i-gain',
      label: 'Gain reversal',
      amount: indirect.nonOpGainAdjustment,
      kind: indirect.nonOpGainAdjustment >= 0 ? 'inflow' : 'outflow',
    },
    {
      id: 'i-wc',
      label: 'Working cap. Δ',
      amount: indirect.totalWorkingCapitalAdjustment,
      kind: indirect.totalWorkingCapitalAdjustment >= 0 ? 'inflow' : 'outflow',
    },
    ...(isIfrsInterestInCff
      ? [{ id: 'i-int', label: 'IFRS int. reclass', amount: indirect.ifrsInterestReclass, kind: 'inflow' as const }]
      : []),
    { id: 'i-total', label: 'Indirect CFO', amount: indirect.cfoReported, kind: 'total' },
  ];

  return {
    params,
    viewMode,
    isIfrsInterestInCff,
    operatingIncome,
    ebt,
    interestExpense,
    taxExpense,
    netIncome,
    direct,
    indirect,
    parityGap,
    cfi,
    cffUsGaap,
    cffReported,
    netChangeInCash,
    fcf,
    commonSize,
    ratios,
    qualityStatus,
    qualityMessage,
    apStretchFlag,
    waterfallSteps,
    directParityBars,
    indirectParityBars,
    grossCapex,
    saleProceeds: ACME_BASELINE_CONSTANTS.equipmentSaleProceeds,
    dividendsPaid: ACME_BASELINE_CONSTANTS.dividendsPaid,
  };
}
