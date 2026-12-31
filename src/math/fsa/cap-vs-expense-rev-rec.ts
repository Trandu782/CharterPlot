/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis,
 * Learning Module 2 (Analyzing Income Statements) & Learning Module 3 (Analyzing Balance Sheets).
 *
 * Pure TypeScript math engine (zero React/DOM imports) covering:
 * - Mode 0: Single-Purchase Capitalize vs. Expense (CAP Inc. vs. NOW Inc. framework, LM 2 Ex. 3)
 * - Mode 1: Ongoing CapEx Convergence under zero vs. positive growth (LM 2 Ex. 4)
 * - Mode 2: Software Development Capitalization Adjustment & Capitalized Interest (LM 2 Ex. 5 & Ex. 6)
 * - Mode 3: Percentage-of-Completion vs. Completed Contract & Principal vs. Agent margins (LM 2 Ex. 1)
 * - 2D Sensitivity Grid over (taxRate, usefulLife) for Year-1 ROE delta (CAP − NOW)
 */

export interface CapVsExpenseParams {
  [key: string]: number;
  /** 0 = Single-Purchase Cap vs Expense, 1 = Ongoing CapEx, 2 = Software Dev & Cap Interest, 3 = Rev Rec (% of Completion) */
  mode: number;
  /** Initial cash and shareholders' equity E_0 */
  initialEquity: number;
  /** Annual cash revenue */
  annualRevenue: number;
  /** Annual cash operating expenses (excluding CapEx and depreciation) */
  annualOpEx: number;
  /** Asset cost / annual CapEx C (zero salvage default) */
  capexCost: number;
  /** Useful life L in integer years (>= 2) */
  usefulLife: number;
  /** Marginal income tax rate t (decimal, 0..0.50) */
  taxRate: number;
  /** Ongoing annual CapEx growth rate g_C (decimal, -0.10..0.30) */
  capexGrowth: number;
  /** Current period capitalized software development cost (Mode 2) */
  capDevCost: number;
  /** Total contract price P_K in $M (Mode 3) */
  contractPrice: number;
  /** Total estimated contract cost C_est in $M (Mode 3) */
  estimatedCost: number;
}

export const DEFAULT_CAP_VS_EXPENSE_PARAMS: CapVsExpenseParams = {
  mode: 0,
  initialEquity: 1000,
  annualRevenue: 1500,
  annualOpEx: 500,
  capexCost: 900,
  usefulLife: 3,
  taxRate: 0.3,
  capexGrowth: 0.0,
  capDevCost: 6000,
  contractPrice: 10,
  estimatedCost: 7,
};

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface SinglePurchaseYearRow {
  year: number;
  // Capitalize path
  capDepr: number;
  capEbt: number;
  capTax: number;
  capNetIncome: number;
  capCfo: number;
  capCfi: number;
  capEndCash: number;
  capEndPpe: number;
  capBegEquity: number;
  capEndEquity: number;
  capAvgEquity: number;
  capRoe: number;
  capNpm: number;
  // Expense path
  expExpense: number;
  expEbt: number;
  expTax: number;
  expNetIncome: number;
  expCfo: number;
  expCfi: number;
  expEndCash: number;
  expBegEquity: number;
  expEndEquity: number;
  expAvgEquity: number;
  expRoe: number;
  expNpm: number;
  // Deltas (CAP - EXP)
  niDelta: number;
  cfoDelta: number;
  roeDelta: number;
  npmDelta: number;
}

export interface OngoingCapExYearRow {
  year: number;
  capex: number;
  depreciation: number;
  preTaxDiff: number;
  afterTaxDiff: number;
  cumulativePreTaxDiff: number;
}

export interface CapitalizedInterestInput {
  ebit: number;
  interestExpense: number;
  capitalizedInterest: number;
  amortDeferredFinCosts: number;
  cfoCurrent: number;
  cfoPrior: number;
  capInterestPrior: number;
}

export interface CapitalizedInterestResult {
  unadjustedCoverage: number;
  adjustedCoverage: number;
  adjustedCfoCurrent: number;
  adjustedCfoPrior: number;
  unadjustedCfoGrowth: number;
  adjustedCfoGrowth: number;
}

export interface SoftwareDevInput {
  operatingIncome: number;
  taxExpense?: number;
  effectiveTaxRate?: number;
  shares: number;
  sharePrice: number;
  marketValueDebt: number;
  cfo: number;
  capDevCost: number;
  amortCapDev: number;
  depreciation: number;
}

export interface SoftwareDevResult {
  effectiveTaxRate: number;
  marketCap: number;
  enterpriseValue: number;
  reportedOi: number;
  adjustedOi: number;
  reportedNi: number;
  adjustedNi: number;
  reportedEps: number;
  adjustedEps: number;
  reportedCfo: number;
  adjustedCfo: number;
  reportedEbitda: number;
  adjustedEbitda: number;
  reportedPe: number;
  adjustedPe: number;
  reportedPcfo: number;
  adjustedPcfo: number;
  reportedEvEbitda: number;
  adjustedEvEbitda: number;
}

export interface PocYearRow {
  year: number;
  periodCost: number;
  cumulativeCost: number;
  percentComplete: number;
  pocCumRevenue: number;
  pocPeriodRevenue: number;
  pocPeriodProfit: number;
  pocCumProfit: number;
  ccPeriodRevenue: number;
  ccPeriodProfit: number;
  ccCumRevenue: number;
  ccCumProfit: number;
}

export interface PrincipalVsAgentResult {
  principalRevenue: number;
  principalCogs: number;
  principalGrossProfit: number;
  principalGrossMargin: number;
  principalNetIncome: number;
  principalNetMargin: number;
  agentRevenue: number;
  agentCogs: number;
  agentGrossProfit: number;
  agentGrossMargin: number;
  agentNetIncome: number;
  agentNetMargin: number;
}

export interface CapVsExpenseOutput {
  mode: number;
  modeLabel: string;
  initialEquity: number;
  annualRevenue: number;
  annualOpEx: number;
  capexCost: number;
  usefulLife: number;
  taxRate: number;
  capexGrowth: number;
  // Mode 0: Single Purchase
  singleYears: SinglePurchaseYearRow[];
  cumulativeCapNi: number;
  cumulativeExpNi: number;
  cumulativeCapCfo: number;
  cumulativeExpCfo: number;
  year1NiDelta: number;
  year1CfoDelta: number;
  year1RoeDelta: number;
  year1CapRoe: number;
  year1ExpRoe: number;
  // Mode 1: Ongoing CapEx
  ongoingYears: OngoingCapExYearRow[];
  ongoingConvergenceYear: number | null;
  ongoingLastYearDiff: number;
  // Mode 2: Software Dev & Cap Interest
  softwareDev: SoftwareDevResult;
  capInterest: CapitalizedInterestResult;
  // Mode 3: Revenue Recognition (% of Completion vs Completed Contract + Principal vs Agent)
  pocYears: PocYearRow[];
  principalVsAgent: PrincipalVsAgentResult;
}

/** Default benchmark figures for LM 2 Ex. 5 (Melco Resorts 2017, USD thousands). */
export const MELCO_CAP_INTEREST_DEFAULT: CapitalizedInterestInput = {
  ebit: 544865,
  interestExpense: 229582,
  capitalizedInterest: 37483,
  amortDeferredFinCosts: 26182,
  cfoCurrent: 1162500,
  cfoPrior: 1158128,
  capInterestPrior: 29033,
};

/** Default benchmark figures for LM 2 Ex. 6 (JHH Software 2018, USD thousands except share price). */
export const JHH_SOFTWARE_DEFAULT: SoftwareDevInput = {
  operatingIncome: 13317,
  taxExpense: 3825,
  shares: 6780,
  sharePrice: 42,
  marketValueDebt: 0,
  cfo: 15007,
  capDevCost: 6000,
  amortCapDev: 2000,
  depreciation: 2200,
};

function sanitizeNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function safeDivide(numerator: number, denominator: number, fallback = 0): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || Math.abs(denominator) < 1e-9) {
    return fallback;
  }
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : fallback;
}

/**
 * Pure helper for LM 2 Example 5: Capitalized Interest coverage and CFO growth adjustments.
 */
export function computeCapitalizedInterestAdjustment(
  input: CapitalizedInterestInput,
): CapitalizedInterestResult {
  const ebit = sanitizeNumber(input.ebit, 0);
  const intExp = Math.max(0, sanitizeNumber(input.interestExpense, 0));
  const capInt = Math.max(0, sanitizeNumber(input.capitalizedInterest, 0));
  const amort = Math.max(0, sanitizeNumber(input.amortDeferredFinCosts, 0));
  const cfoCur = sanitizeNumber(input.cfoCurrent, 0);
  const cfoPrior = sanitizeNumber(input.cfoPrior, 0);
  const capIntPrior = Math.max(0, sanitizeNumber(input.capInterestPrior, 0));

  const unadjustedCoverage = safeDivide(ebit, intExp, 0);
  const adjustedCoverage = safeDivide(ebit + amort, intExp + capInt, 0);
  const adjustedCfoCurrent = cfoCur - capInt;
  const adjustedCfoPrior = cfoPrior - capIntPrior;
  const unadjustedCfoGrowth = safeDivide(cfoCur - cfoPrior, cfoPrior, 0);
  const adjustedCfoGrowth = safeDivide(
    adjustedCfoCurrent - adjustedCfoPrior,
    adjustedCfoPrior,
    0,
  );

  return {
    unadjustedCoverage,
    adjustedCoverage,
    adjustedCfoCurrent,
    adjustedCfoPrior,
    unadjustedCfoGrowth,
    adjustedCfoGrowth,
  };
}

/**
 * Pure helper for LM 2 Example 6: Software Development Capitalization -> Expensing adjustment.
 */
export function computeSoftwareDevAdjustment(input: SoftwareDevInput): SoftwareDevResult {
  const oi = sanitizeNumber(input.operatingIncome, 0);
  const shares = Math.max(1e-6, sanitizeNumber(input.shares, 1));
  const price = Math.max(0, sanitizeNumber(input.sharePrice, 0));
  const mvDebt = Math.max(0, sanitizeNumber(input.marketValueDebt, 0));
  const cfo = sanitizeNumber(input.cfo, 0);
  const capDev = Math.max(0, sanitizeNumber(input.capDevCost, 0));
  const amort = Math.max(0, sanitizeNumber(input.amortCapDev, 0));
  const depr = Math.max(0, sanitizeNumber(input.depreciation, 0));

  const etr =
    input.effectiveTaxRate !== undefined && Number.isFinite(input.effectiveTaxRate)
      ? clamp(input.effectiveTaxRate, 0, 0.99)
      : input.taxExpense !== undefined && Number.isFinite(input.taxExpense)
        ? clamp(safeDivide(input.taxExpense, oi, 0.25), 0, 0.99)
        : 0.25;

  const marketCap = price * shares;
  const enterpriseValue = marketCap + mvDebt;

  const reportedNi = oi * (1 - etr);
  const reportedEps = safeDivide(reportedNi, shares, 0);
  const reportedEbitda = oi + depr + amort;

  const adjustedOi = oi - capDev + amort;
  const adjustedNi = adjustedOi * (1 - etr);
  const adjustedEps = safeDivide(adjustedNi, shares, 0);
  const adjustedCfo = cfo - capDev;
  // Once software development is expensed, prior-period capitalization amortization is removed from EBITDA.
  const adjustedEbitda = adjustedOi + depr;

  const reportedPe = safeDivide(price, reportedEps, 0);
  const adjustedPe = adjustedEps > 0 ? safeDivide(price, adjustedEps, 0) : 0;
  const reportedPcfo = safeDivide(price, safeDivide(cfo, shares, 0), 0);
  const adjustedPcfo = adjustedCfo > 0 ? safeDivide(price, safeDivide(adjustedCfo, shares, 0), 0) : 0;
  const reportedEvEbitda = safeDivide(enterpriseValue, reportedEbitda, 0);
  const adjustedEvEbitda = adjustedEbitda > 0 ? safeDivide(enterpriseValue, adjustedEbitda, 0) : 0;

  return {
    effectiveTaxRate: etr,
    marketCap,
    enterpriseValue,
    reportedOi: oi,
    adjustedOi,
    reportedNi,
    adjustedNi,
    reportedEps,
    adjustedEps,
    reportedCfo: cfo,
    adjustedCfo,
    reportedEbitda,
    adjustedEbitda,
    reportedPe,
    adjustedPe,
    reportedPcfo,
    adjustedPcfo,
    reportedEvEbitda,
    adjustedEvEbitda,
  };
}

/**
 * Pure helper for LM 2 Example 1: Principal vs. Agent revenue & margin comparison.
 */
export function computePrincipalVsAgent(
  sellPrice: number,
  buyCost: number,
  otherOpEx = 0,
): PrincipalVsAgentResult {
  const p = Math.max(0.01, sanitizeNumber(sellPrice, 100));
  const c = clamp(sanitizeNumber(buyCost, 70), 0, p);
  const opex = Math.max(0, sanitizeNumber(otherOpEx, 0));
  const fee = p - c;
  const netIncome = fee - opex;

  return {
    principalRevenue: p,
    principalCogs: c,
    principalGrossProfit: fee,
    principalGrossMargin: safeDivide(fee, p, 0),
    principalNetIncome: netIncome,
    principalNetMargin: safeDivide(netIncome, p, 0),
    agentRevenue: fee,
    agentCogs: 0,
    agentGrossProfit: fee,
    agentGrossMargin: fee > 0 ? 1 : 0,
    agentNetIncome: netIncome,
    agentNetMargin: safeDivide(netIncome, fee, 0),
  };
}

/**
 * Pure helper for LM 2 Example 1: Percentage-of-Completion vs. Completed Contract schedule.
 */
export function computePercentageOfCompletion(
  contractPrice: number,
  initialEstimatedCost: number,
  periodCosts: number[],
  finalActualTotalCost?: number,
): PocYearRow[] {
  const price = Math.max(0.01, sanitizeNumber(contractPrice, 10));
  const estCost = Math.max(0.01, sanitizeNumber(initialEstimatedCost, 7));
  const costs = periodCosts.length > 0 ? periodCosts.map((c) => Math.max(0, sanitizeNumber(c, 0))) : [estCost];
  const n = costs.length;
  const actualTotal =
    finalActualTotalCost !== undefined && Number.isFinite(finalActualTotalCost)
      ? Math.max(0.01, finalActualTotalCost)
      : costs.reduce((acc, c) => acc + c, 0);

  let cumCost = 0;
  let prevPocCumRev = 0;
  let prevPocCumProfit = 0;

  return costs.map((periodCost, idx) => {
    const year = idx + 1;
    const isFinal = year === n;
    cumCost += periodCost;
    const denom = isFinal ? Math.max(cumCost, actualTotal) : Math.max(estCost, cumCost);
    const pctComplete = isFinal ? 1 : clamp(safeDivide(cumCost, denom, 0), 0, 1);
    const pocCumRevenue = pctComplete * price;
    const pocPeriodRevenue = pocCumRevenue - prevPocCumRev;
    const pocPeriodProfit = pocPeriodRevenue - periodCost;
    const pocCumProfit = prevPocCumProfit + pocPeriodProfit;

    const ccPeriodRevenue = isFinal ? price : 0;
    const ccCumRevenue = isFinal ? price : 0;
    const ccCumProfit = isFinal ? price - cumCost : 0;
    const ccPeriodProfit = isFinal ? ccCumProfit : 0;

    prevPocCumRev = pocCumRevenue;
    prevPocCumProfit = pocCumProfit;

    return {
      year,
      periodCost,
      cumulativeCost: cumCost,
      percentComplete: pctComplete,
      pocCumRevenue,
      pocPeriodRevenue,
      pocPeriodProfit,
      pocCumProfit,
      ccPeriodRevenue,
      ccPeriodProfit,
      ccCumRevenue,
      ccCumProfit,
    };
  });
}

function buildSinglePurchaseSchedule(
  initialEquity: number,
  annualRevenue: number,
  annualOpEx: number,
  capexCost: number,
  usefulLife: number,
  taxRate: number,
): SinglePurchaseYearRow[] {
  const annualDepr = safeDivide(capexCost, usefulLife, 0);

  let capCash = initialEquity - capexCost;
  let capPpe = capexCost;
  let capEquity = initialEquity;

  let expCash = initialEquity;
  let expEquity = initialEquity;

  const rows: SinglePurchaseYearRow[] = [];

  for (let year = 1; year <= usefulLife; year++) {
    // Capitalize path
    const capEbt = annualRevenue - annualOpEx - annualDepr;
    const capTax = capEbt * taxRate;
    const capNetIncome = capEbt - capTax;
    const capCfo = capNetIncome + annualDepr;
    const capCfi = year === 1 ? -capexCost : 0;
    capCash += capCfo;
    capPpe = Math.max(0, capPpe - annualDepr);
    const capBegEquity = capEquity;
    const capEndEquity = capBegEquity + capNetIncome;
    const capAvgEquity = 0.5 * (capBegEquity + capEndEquity);
    const capRoe = safeDivide(capNetIncome, capAvgEquity, 0);
    const capNpm = safeDivide(capNetIncome, annualRevenue, 0);
    capEquity = capEndEquity;

    // Expense path
    const expExpense = year === 1 ? capexCost : 0;
    const expEbt = annualRevenue - annualOpEx - expExpense;
    const expTax = expEbt * taxRate;
    const expNetIncome = expEbt - expTax;
    const expCfo = expNetIncome;
    const expCfi = 0;
    expCash += expCfo;
    const expBegEquity = expEquity;
    const expEndEquity = expBegEquity + expNetIncome;
    const expAvgEquity = 0.5 * (expBegEquity + expEndEquity);
    const expRoe = safeDivide(expNetIncome, expAvgEquity, 0);
    const expNpm = safeDivide(expNetIncome, annualRevenue, 0);
    expEquity = expEndEquity;

    rows.push({
      year,
      capDepr: annualDepr,
      capEbt,
      capTax,
      capNetIncome,
      capCfo,
      capCfi,
      capEndCash: capCash,
      capEndPpe: capPpe,
      capBegEquity,
      capEndEquity,
      capAvgEquity,
      capRoe,
      capNpm,
      expExpense,
      expEbt,
      expTax,
      expNetIncome,
      expCfo,
      expCfi,
      expEndCash: expCash,
      expBegEquity,
      expEndEquity,
      expAvgEquity,
      expRoe,
      expNpm,
      niDelta: capNetIncome - expNetIncome,
      cfoDelta: capCfo - expCfo,
      roeDelta: capRoe - expRoe,
      npmDelta: capNpm - expNpm,
    });
  }

  return rows;
}

/**
 * Pure helper for LM 2 Example 4: Ongoing CapEx multi-year schedule.
 */
export function computeOngoingCapExSchedule(
  annualCapex: number,
  usefulLife: number,
  growthRate: number,
  taxRate: number,
  horizonYears?: number,
): OngoingCapExYearRow[] {
  const baseCapex = Math.max(0, sanitizeNumber(annualCapex, 300));
  const life = Math.max(2, Math.round(sanitizeNumber(usefulLife, 3)));
  const g = clamp(sanitizeNumber(growthRate, 0), -0.5, 0.9);
  const t = clamp(sanitizeNumber(taxRate, 0.3), 0, 0.99);
  const years = Math.max(life + 2, Math.round(sanitizeNumber(horizonYears ?? Math.max(6, life + 3), 6)));

  const capexSeries: number[] = [];
  for (let y = 1; y <= years; y++) {
    capexSeries.push(baseCapex * Math.pow(1 + g, y - 1));
  }

  let cumulativePreTaxDiff = 0;
  const rows: OngoingCapExYearRow[] = [];

  for (let y = 1; y <= years; y++) {
    const capex = capexSeries[y - 1] ?? 0;
    const startIdx = Math.max(0, y - life);
    let depreciation = 0;
    for (let k = startIdx; k < y; k++) {
      depreciation += (capexSeries[k] ?? 0) / life;
    }
    const preTaxDiff = capex - depreciation;
    const afterTaxDiff = preTaxDiff * (1 - t);
    cumulativePreTaxDiff += preTaxDiff;

    rows.push({
      year: y,
      capex,
      depreciation,
      preTaxDiff,
      afterTaxDiff,
      cumulativePreTaxDiff,
    });
  }

  return rows;
}

const MODE_LABELS: Record<number, string> = {
  0: 'Single-purchase Cap vs. Expense',
  1: 'Ongoing CapEx convergence',
  2: 'Software dev & capitalized interest',
  3: 'Revenue recognition timing',
};

export function computeCapVsExpense(rawParams: CapVsExpenseParams): CapVsExpenseOutput {
  const mode = Math.round(clamp(sanitizeNumber(rawParams.mode, DEFAULT_CAP_VS_EXPENSE_PARAMS.mode), 0, 3));
  const initialEquity = clamp(sanitizeNumber(rawParams.initialEquity, DEFAULT_CAP_VS_EXPENSE_PARAMS.initialEquity), 100, 10000);
  const annualRevenue = clamp(sanitizeNumber(rawParams.annualRevenue, DEFAULT_CAP_VS_EXPENSE_PARAMS.annualRevenue), 100, 20000);
  const annualOpEx = clamp(sanitizeNumber(rawParams.annualOpEx, DEFAULT_CAP_VS_EXPENSE_PARAMS.annualOpEx), 0, 15000);
  const capexCost = clamp(sanitizeNumber(rawParams.capexCost, DEFAULT_CAP_VS_EXPENSE_PARAMS.capexCost), 50, 10000);
  const usefulLife = Math.round(clamp(sanitizeNumber(rawParams.usefulLife, DEFAULT_CAP_VS_EXPENSE_PARAMS.usefulLife), 2, 10));
  const taxRate = clamp(sanitizeNumber(rawParams.taxRate, DEFAULT_CAP_VS_EXPENSE_PARAMS.taxRate), 0, 0.5);
  const capexGrowth = clamp(sanitizeNumber(rawParams.capexGrowth, DEFAULT_CAP_VS_EXPENSE_PARAMS.capexGrowth), -0.1, 0.3);
  const capDevCost = clamp(sanitizeNumber(rawParams.capDevCost, DEFAULT_CAP_VS_EXPENSE_PARAMS.capDevCost), 0, 10000);
  const contractPrice = clamp(sanitizeNumber(rawParams.contractPrice, DEFAULT_CAP_VS_EXPENSE_PARAMS.contractPrice), 2, 30);
  const estimatedCost = clamp(sanitizeNumber(rawParams.estimatedCost, DEFAULT_CAP_VS_EXPENSE_PARAMS.estimatedCost), 2, 30);

  // Mode 0: Single-Purchase
  const singleYears = buildSinglePurchaseSchedule(
    initialEquity,
    annualRevenue,
    annualOpEx,
    capexCost,
    usefulLife,
    taxRate,
  );
  const cumulativeCapNi = singleYears.reduce((sum, r) => sum + r.capNetIncome, 0);
  const cumulativeExpNi = singleYears.reduce((sum, r) => sum + r.expNetIncome, 0);
  const cumulativeCapCfo = singleYears.reduce((sum, r) => sum + r.capCfo, 0);
  const cumulativeExpCfo = singleYears.reduce((sum, r) => sum + r.expCfo, 0);
  const y1 = singleYears[0]!;

  // Mode 1: Ongoing CapEx
  const ongoingYears = computeOngoingCapExSchedule(capexCost, usefulLife, capexGrowth, taxRate);
  const convergedRow = ongoingYears.find((r) => Math.abs(r.preTaxDiff) < 1e-6);
  const ongoingConvergenceYear = convergedRow ? convergedRow.year : null;
  const ongoingLastYearDiff = ongoingYears[ongoingYears.length - 1]?.preTaxDiff ?? 0;

  // Mode 2: Software Dev Adjustment & Capitalized Interest
  const softwareDev = computeSoftwareDevAdjustment({
    ...JHH_SOFTWARE_DEFAULT,
    capDevCost,
    effectiveTaxRate: taxRate,
  });
  const capInterest = computeCapitalizedInterestAdjustment(MELCO_CAP_INTEREST_DEFAULT);

  // Mode 3: % of Completion (AVI-style 2-year ramp with 60% Y1 cost progress & slight cost overrun)
  const y1Cost = estimatedCost * 0.6;
  const y2Cost = estimatedCost * (3.3 / 7);
  const pocYears = computePercentageOfCompletion(contractPrice, estimatedCost, [y1Cost, y2Cost]);
  const principalVsAgent = computePrincipalVsAgent(100, 70, 10);

  return {
    mode,
    modeLabel: MODE_LABELS[mode] ?? MODE_LABELS[0]!,
    initialEquity,
    annualRevenue,
    annualOpEx,
    capexCost,
    usefulLife,
    taxRate,
    capexGrowth,
    singleYears,
    cumulativeCapNi,
    cumulativeExpNi,
    cumulativeCapCfo,
    cumulativeExpCfo,
    year1NiDelta: y1.niDelta,
    year1CfoDelta: y1.cfoDelta,
    year1RoeDelta: y1.roeDelta,
    year1CapRoe: y1.capRoe,
    year1ExpRoe: y1.expRoe,
    ongoingYears,
    ongoingConvergenceYear,
    ongoingLastYearDiff,
    softwareDev,
    capInterest,
    pocYears,
    principalVsAgent,
  };
}

/**
 * 2D Sensitivity Grid over (taxRate, usefulLife) returning Year-1 ROE delta (CAP − NOW).
 * Values are decimals (e.g. 0.326 = +32.6 percentage points).
 */
export function computeCapVsExpenseGrid(
  rawParams: CapVsExpenseParams,
  xSteps = 21,
  ySteps = 9,
): SensitivityGrid2D {
  const cols = Math.max(2, Math.round(xSteps));
  const rows = Math.max(2, Math.round(ySteps));

  const initialEquity = clamp(sanitizeNumber(rawParams.initialEquity, DEFAULT_CAP_VS_EXPENSE_PARAMS.initialEquity), 100, 10000);
  const annualRevenue = clamp(sanitizeNumber(rawParams.annualRevenue, DEFAULT_CAP_VS_EXPENSE_PARAMS.annualRevenue), 100, 20000);
  const annualOpEx = clamp(sanitizeNumber(rawParams.annualOpEx, DEFAULT_CAP_VS_EXPENSE_PARAMS.annualOpEx), 0, 15000);
  const capexCost = clamp(sanitizeNumber(rawParams.capexCost, DEFAULT_CAP_VS_EXPENSE_PARAMS.capexCost), 50, 10000);

  const xValues: number[] = Array.from({ length: cols }, (_, i) => (0.5 * i) / (cols - 1));
  const yValues: number[] = Array.from({ length: rows }, (_, i) => 2 + (8 * i) / (rows - 1));

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < rows; yIdx++) {
    const life = Math.max(2, Math.round(yValues[yIdx] ?? 3));
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < cols; xIdx++) {
      const t = xValues[xIdx] ?? 0;
      const schedule = buildSinglePurchaseSchedule(
        initialEquity,
        annualRevenue,
        annualOpEx,
        capexCost,
        life,
        t,
      );
      const y1Delta = schedule[0]?.roeDelta;
      if (y1Delta !== undefined && Number.isFinite(y1Delta)) {
        row.push(y1Delta);
        if (y1Delta < minVal) minVal = y1Delta;
        if (y1Delta > maxVal) maxVal = y1Delta;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 0.01;
  } else if (Math.abs(maxVal - minVal) < 1e-9) {
    maxVal = minVal + 0.01;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
