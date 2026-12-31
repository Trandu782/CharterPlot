/**
 * Pure math engine for CFA Level I (2027) Volume 6, Learning Module 19:
 * Mortgage-Backed Security (MBS) Instrument and Market Features.
 *
 * Covers:
 * - RMBS Pool WAC, WAM, servicing-fee wedge, and net pass-through rate
 *   (comparing current-balance weights vs. beginning-balance & unweighted traps)
 * - Residential mortgage underwriting: LTV (including >100% underwater zone),
 *   fully amortizing monthly payment, and DTI
 * - CMBS cash-flow coverage: NOI (excluding non-cash depreciation), DSC,
 *   3-property pool LTV, WAMP, tranche WAC, and excess spread
 * - 2D sensitivity grids for Heatmap2D (DSC across NOI x Debt Service,
 *   or LTV across Property Value x Loan Amount)
 *
 * Zero React, DOM, window, or Next.js imports.
 */

export type MbsViewMode = 0 | 1 | 2;
export type MbsPoolPresetId = 0 | 1 | 2;

export interface MbsPoolDscrParams {
  [key: string]: number;
  /** 0 = RMBS Pool WAC/WAM, 1 = Underwriting LTV & DTI, 2 = CMBS DSCR & WAMP */
  mode: number;
  /** 0 = EUR 5-Loan (Exhibit 4), 1 = CAD 5-Loan (PP7 / QSet Q1), 2 = CMBS 3-Property (PP9–11) */
  poolPreset: number;
  /** Annual servicing and guarantee fee as decimal (e.g. 0.0055 = 55 bps) */
  servicingFee: number;
  /** Residential property value in currency thousands (e.g. 800 = 800k) */
  propertyValue: number;
  /** Residential mortgage loan amount in currency thousands (e.g. 600 = 600k) */
  loanAmount: number;
  /** Annual residential mortgage interest rate as decimal (e.g. 0.045 = 4.50%) */
  mortgageRate: number;
  /** Residential mortgage amortization term in months (e.g. 240) */
  amortizationMonths: number;
  /** Borrower annual pre-tax gross income in currency thousands (e.g. 141 = 141k) */
  annualIncome: number;
  /** Commercial property annual rental income in currency thousands (e.g. 7590 = 7.59M) */
  rentalIncome: number;
  /** Commercial property annual cash operating expenses in currency thousands */
  cashOpEx: number;
  /** Annual replacement reserves in currency thousands */
  replacementReserves: number;
  /** Commercial property annual debt service in currency thousands (e.g. 4717.169) */
  annualDebtService: number;
}

export const DEFAULT_MBS_POOL_DSCR_PARAMS: MbsPoolDscrParams = {
  mode: 0,
  poolPreset: 0,
  servicingFee: 0.0055,
  propertyValue: 800,
  loanAmount: 600,
  mortgageRate: 0.045,
  amortizationMonths: 240,
  annualIncome: 141,
  rentalIncome: 7590,
  cashOpEx: 0,
  replacementReserves: 0,
  annualDebtService: 4717.169,
};

export interface RmbsLoanInput {
  id: string;
  rate: number;
  beginningBalance: number;
  currentBalance: number;
  originalTermMonths: number;
  remainingMonths: number;
}

export interface RmbsLoanContribution extends RmbsLoanInput {
  cbWeight: number;
  bbWeight: number;
  unweightedWeight: number;
  wacContribution: number;
  wamContribution: number;
}

export interface RmbsPoolPresetMeta {
  presetId: MbsPoolPresetId;
  label: string;
  currencyCode: string;
  balanceUnit: string;
  loans: RmbsLoanInput[];
}

export const RMBS_POOL_PRESETS: Record<MbsPoolPresetId, RmbsPoolPresetMeta> = {
  // 2027 CFA L1 V6 LM19 Exhibit 4 (PDF pp. 523–524)
  0: {
    presetId: 0,
    label: 'EUR 5-loan RMBS pool',
    currencyCode: 'EUR',
    balanceUnit: 'k',
    loans: [
      { id: 'A', rate: 0.025, beginningBalance: 300, currentBalance: 238, originalTermMonths: 240, remainingMonths: 180 },
      { id: 'B', rate: 0.033, beginningBalance: 420, currentBalance: 380, originalTermMonths: 600, remainingMonths: 480 },
      { id: 'C', rate: 0.028, beginningBalance: 100, currentBalance: 87, originalTermMonths: 288, remainingMonths: 240 },
      { id: 'D', rate: 0.04, beginningBalance: 280, currentBalance: 132, originalTermMonths: 360, remainingMonths: 120 },
      { id: 'E', rate: 0.037, beginningBalance: 350, currentBalance: 312, originalTermMonths: 384, remainingMonths: 312 },
    ],
  },
  // 2027 CFA L1 V6 LM19 QSet Q1 / Practice Problem 7 (PDF pp. 528, 539, 543)
  1: {
    presetId: 1,
    label: 'CAD 5-loan pool',
    currencyCode: 'CAD',
    balanceUnit: 'k',
    loans: [
      { id: 'A', rate: 0.02, beginningBalance: 200, currentBalance: 83, originalTermMonths: 420, remainingMonths: 140 },
      { id: 'B', rate: 0.03, beginningBalance: 300, currentBalance: 193, originalTermMonths: 360, remainingMonths: 192 },
      { id: 'C', rate: 0.04, beginningBalance: 400, currentBalance: 315, originalTermMonths: 360, remainingMonths: 240 },
      { id: 'D', rate: 0.05, beginningBalance: 500, currentBalance: 357, originalTermMonths: 240, remainingMonths: 144 },
      { id: 'E', rate: 0.06, beginningBalance: 600, currentBalance: 548, originalTermMonths: 420, remainingMonths: 324 },
    ],
  },
  // 2027 CFA L1 V6 LM19 Practice Problems 9–11 (PDF pp. 540–541, 544–545)
  2: {
    presetId: 2,
    label: 'CMBS 3-property pool',
    currencyCode: 'USD',
    balanceUnit: 'M',
    loans: [
      { id: 'Off 1', rate: 0.04, beginningBalance: 27, currentBalance: 27, originalTermMonths: 48, remainingMonths: 48 },
      { id: 'Off 2', rate: 0.03, beginningBalance: 44, currentBalance: 44, originalTermMonths: 48, remainingMonths: 48 },
      { id: 'Whse', rate: 0.05, beginningBalance: 12, currentBalance: 12, originalTermMonths: 96, remainingMonths: 96 },
    ],
  },
};

export interface CmbsPropertyInput {
  id: string;
  propertyType: string;
  fairMarketValue: number;
  mortgageAmount: number;
  couponRate: number;
  maturityYears: number;
}

export interface CmbsTrancheInput {
  id: string;
  couponRate: number;
  principalValue: number;
}

// 2027 CFA L1 V6 LM19 Practice Problems 9–11 (PDF pp. 540–541, 544–545)
export const CMBS_PP9_PROPERTIES: CmbsPropertyInput[] = [
  { id: 'Office 1', propertyType: 'Office Building', fairMarketValue: 35_000_000, mortgageAmount: 27_000_000, couponRate: 0.04, maturityYears: 4 },
  { id: 'Office 2', propertyType: 'Office Building', fairMarketValue: 60_000_000, mortgageAmount: 44_000_000, couponRate: 0.03, maturityYears: 4 },
  { id: 'Warehouse', propertyType: 'Warehouse', fairMarketValue: 15_000_000, mortgageAmount: 12_000_000, couponRate: 0.05, maturityYears: 8 },
];

export const CMBS_PP9_TRANCHES: CmbsTrancheInput[] = [
  { id: 'A', couponRate: 0.02, principalValue: 20_000_000 },
  { id: 'B', couponRate: 0.03, principalValue: 22_000_000 },
  { id: 'C', couponRate: 0.04, principalValue: 23_000_000 },
  { id: 'D', couponRate: 0.05, principalValue: 18_000_000 },
];

export interface RmbsPoolMetrics {
  presetId: MbsPoolPresetId;
  label: string;
  currencyCode: string;
  balanceUnit: string;
  totalCurrentBalance: number;
  totalBeginningBalance: number;
  wac: number;
  wam: number;
  unweightedWac: number;
  unweightedWam: number;
  beginningBalanceWac: number;
  beginningBalanceWam: number;
  wacBiasVsUnweightedBps: number;
  wacBiasVsBeginningBps: number;
  wamBiasVsUnweightedMonths: number;
  wamBiasVsBeginningMonths: number;
  requestedServicingFee: number;
  effectiveServicingFee: number;
  servicingFeeCapped: boolean;
  passThroughRate: number;
  loans: RmbsLoanContribution[];
}

export interface LtvShockPoint {
  propertyValue: number;
  ltv: number;
  isUnderwater: boolean;
}

export interface ResidentialUnderwritingMetrics {
  propertyValue: number;
  loanAmount: number;
  mortgageRate: number;
  amortizationMonths: number;
  annualIncome: number;
  monthlyIncome: number;
  ltv: number;
  isUnderwater: boolean;
  homeEquity: number;
  monthlyPayment: number;
  dti: number;
  residualMonthlyIncome: number;
  ltvCurve: LtvShockPoint[];
}

export interface DscShockPoint {
  noi: number;
  dsc: number;
  isShortfall: boolean;
}

export interface CmbsMetrics {
  rentalIncome: number;
  cashOpEx: number;
  replacementReserves: number;
  nonCashDepreciationExcluded: number;
  noi: number;
  annualDebtService: number;
  dsc: number;
  isShortfall: boolean;
  cushionOrShortfall: number;
  breakEvenNoi: number;
  dscCurve: DscShockPoint[];
}

export interface CmbsPoolSummary {
  totalFairMarketValue: number;
  totalMortgageAmount: number;
  totalTranchePrincipal: number;
  poolLtv: number;
  wamp: number;
  trancheWac: number;
  excessSpread: number;
  excessSpreadBps: number;
  properties: Array<CmbsPropertyInput & { loanLtv: number; mortgageWeight: number }>;
  tranches: Array<CmbsTrancheInput & { trancheWeight: number }>;
}

export interface MbsSensitivityGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
  kind: 'dsc' | 'ltv';
}

export interface MbsPoolDscrComputed {
  mode: MbsViewMode;
  poolPreset: MbsPoolPresetId;
  rmbs: RmbsPoolMetrics;
  underwriting: ResidentialUnderwritingMetrics;
  cmbs: CmbsMetrics;
  cmbsPool: CmbsPoolSummary;
  grid: MbsSensitivityGrid;
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeMode(raw: number): MbsViewMode {
  const n = Math.round(finiteOr(raw, 0));
  if (n === 1) return 1;
  if (n === 2) return 2;
  return 0;
}

function sanitizePreset(raw: number): MbsPoolPresetId {
  const n = Math.round(finiteOr(raw, 0));
  if (n === 1) return 1;
  if (n === 2) return 2;
  return 0;
}

/**
 * Compute RMBS pool WAC, WAM, naive unweighted & beginning-balance comparison averages,
 * and net pass-through rate after servicing & guarantee fees.
 */
export function computeRmbsPoolMetrics(
  loans: RmbsLoanInput[],
  servicingFee: number,
  meta?: Partial<Pick<RmbsPoolPresetMeta, 'presetId' | 'label' | 'currencyCode' | 'balanceUnit'>>,
): RmbsPoolMetrics {
  const safeLoans = loans.length > 0 ? loans : RMBS_POOL_PRESETS[0].loans;
  const sanitized = safeLoans.map((loan) => ({
    ...loan,
    rate: Math.max(0, finiteOr(loan.rate, 0)),
    beginningBalance: Math.max(0, finiteOr(loan.beginningBalance, 0)),
    currentBalance: Math.max(0, finiteOr(loan.currentBalance, 0)),
    originalTermMonths: Math.max(0, finiteOr(loan.originalTermMonths, 0)),
    remainingMonths: Math.max(0, finiteOr(loan.remainingMonths, 0)),
  }));

  const count = sanitized.length;
  const totalCurrentBalance = sanitized.reduce((sum, l) => sum + l.currentBalance, 0);
  const totalBeginningBalance = sanitized.reduce((sum, l) => sum + l.beginningBalance, 0);

  const contributions: RmbsLoanContribution[] = sanitized.map((loan) => {
    const cbWeight = totalCurrentBalance > 0 ? loan.currentBalance / totalCurrentBalance : 0;
    const bbWeight = totalBeginningBalance > 0 ? loan.beginningBalance / totalBeginningBalance : 0;
    const unweightedWeight = count > 0 ? 1 / count : 0;
    return {
      ...loan,
      cbWeight,
      bbWeight,
      unweightedWeight,
      wacContribution: loan.rate * cbWeight,
      wamContribution: loan.remainingMonths * cbWeight,
    };
  });

  const wac = contributions.reduce((sum, l) => sum + l.wacContribution, 0);
  const wam = contributions.reduce((sum, l) => sum + l.wamContribution, 0);

  const unweightedWac = contributions.reduce((sum, l) => sum + l.rate * l.unweightedWeight, 0);
  const unweightedWam = contributions.reduce((sum, l) => sum + l.remainingMonths * l.unweightedWeight, 0);

  const beginningBalanceWac = contributions.reduce((sum, l) => sum + l.rate * l.bbWeight, 0);
  const beginningBalanceWam = contributions.reduce((sum, l) => sum + l.remainingMonths * l.bbWeight, 0);

  const requestedServicingFee = Math.max(0, finiteOr(servicingFee, 0));
  const servicingFeeCapped = requestedServicingFee > wac;
  const effectiveServicingFee = clamp(requestedServicingFee, 0, Math.max(0, wac));
  const passThroughRate = Math.max(0, wac - effectiveServicingFee);

  return {
    presetId: meta?.presetId ?? 0,
    label: meta?.label ?? 'Custom RMBS pool',
    currencyCode: meta?.currencyCode ?? 'EUR',
    balanceUnit: meta?.balanceUnit ?? 'k',
    totalCurrentBalance,
    totalBeginningBalance,
    wac,
    wam,
    unweightedWac,
    unweightedWam,
    beginningBalanceWac,
    beginningBalanceWam,
    wacBiasVsUnweightedBps: (wac - unweightedWac) * 10_000,
    wacBiasVsBeginningBps: (wac - beginningBalanceWac) * 10_000,
    wamBiasVsUnweightedMonths: wam - unweightedWam,
    wamBiasVsBeginningMonths: wam - beginningBalanceWam,
    requestedServicingFee,
    effectiveServicingFee,
    servicingFeeCapped,
    passThroughRate,
    loans: contributions,
  };
}

/**
 * Standard fully amortizing monthly mortgage payment.
 * Handles zero interest rate cleanly as principal / n.
 */
export function computeMonthlyMortgagePayment(
  loanAmount: number,
  annualRate: number,
  months: number,
): number {
  const safeLoan = Math.max(0, finiteOr(loanAmount, 0));
  const safeRate = Math.max(0, finiteOr(annualRate, 0));
  const safeMonths = Math.max(1, Math.round(finiteOr(months, 240)));

  if (safeLoan === 0) return 0;
  const monthlyRate = safeRate / 12;
  if (monthlyRate <= 1e-12) {
    return safeLoan / safeMonths;
  }
  const discount = Math.pow(1 + monthlyRate, -safeMonths);
  const denom = 1 - discount;
  if (!Number.isFinite(denom) || denom <= 1e-12) {
    return safeLoan / safeMonths;
  }
  return (safeLoan * monthlyRate) / denom;
}

/**
 * Compute residential mortgage underwriting ratios (LTV and DTI) plus an LTV vs. property-value curve.
 * Inputs propertyValue, loanAmount, and annualIncome should share the same currency scale (default: thousands).
 */
export function computeResidentialUnderwriting(input: {
  propertyValue: number;
  loanAmount: number;
  mortgageRate: number;
  amortizationMonths: number;
  annualIncome: number;
}): ResidentialUnderwritingMetrics {
  const propertyValue = Math.max(1, finiteOr(input.propertyValue, DEFAULT_MBS_POOL_DSCR_PARAMS.propertyValue));
  const loanAmount = Math.max(0, finiteOr(input.loanAmount, DEFAULT_MBS_POOL_DSCR_PARAMS.loanAmount));
  const mortgageRate = clamp(finiteOr(input.mortgageRate, DEFAULT_MBS_POOL_DSCR_PARAMS.mortgageRate), 0, 0.25);
  const amortizationMonths = clamp(
    Math.round(finiteOr(input.amortizationMonths, DEFAULT_MBS_POOL_DSCR_PARAMS.amortizationMonths)),
    12,
    600,
  );
  const annualIncome = Math.max(1, finiteOr(input.annualIncome, DEFAULT_MBS_POOL_DSCR_PARAMS.annualIncome));
  const monthlyIncome = annualIncome / 12;

  const ltv = loanAmount / propertyValue;
  const isUnderwater = ltv > 1.0;
  const homeEquity = propertyValue - loanAmount;

  const monthlyPayment = computeMonthlyMortgagePayment(loanAmount, mortgageRate, amortizationMonths);
  const dti = monthlyPayment / monthlyIncome;
  const residualMonthlyIncome = monthlyIncome - monthlyPayment;

  // Property value shock curve spanning 0.5x to 1.5x of current property value (minimum positive floor)
  const curveSteps = 60;
  const minProp = Math.max(Math.min(loanAmount * 0.6, propertyValue * 0.45), 50);
  const maxProp = Math.max(propertyValue * 1.45, loanAmount * 1.6, minProp + 100);
  const ltvCurve: LtvShockPoint[] = [];
  for (let i = 0; i <= curveSteps; i++) {
    const pv = minProp + ((maxProp - minProp) * i) / curveSteps;
    const curveLtv = loanAmount / pv;
    ltvCurve.push({
      propertyValue: pv,
      ltv: curveLtv,
      isUnderwater: curveLtv > 1.0,
    });
  }

  return {
    propertyValue,
    loanAmount,
    mortgageRate,
    amortizationMonths,
    annualIncome,
    monthlyIncome,
    ltv,
    isUnderwater,
    homeEquity,
    monthlyPayment,
    dti,
    residualMonthlyIncome,
    ltvCurve,
  };
}

/**
 * Compute CMBS NOI and Debt Service Coverage (DSC).
 * Non-cash depreciation is explicitly excluded from NOI per CFA Level I curriculum.
 */
export function computeCmbsMetrics(input: {
  rentalIncome: number;
  cashOpEx?: number;
  replacementReserves?: number;
  nonCashDepreciation?: number;
  annualDebtService: number;
}): CmbsMetrics {
  const rentalIncome = Math.max(0, finiteOr(input.rentalIncome, DEFAULT_MBS_POOL_DSCR_PARAMS.rentalIncome));
  const cashOpEx = Math.max(0, finiteOr(input.cashOpEx, 0));
  const replacementReserves = Math.max(0, finiteOr(input.replacementReserves, 0));
  const nonCashDepreciationExcluded = Math.max(0, finiteOr(input.nonCashDepreciation, 0));
  const annualDebtService = Math.max(0.01, finiteOr(input.annualDebtService, DEFAULT_MBS_POOL_DSCR_PARAMS.annualDebtService));

  // NOI = (Rental Income - Cash Operating Expenses) - Replacement Reserves
  // Non-cash depreciation is intentionally excluded.
  const noi = rentalIncome - cashOpEx - replacementReserves;
  const dsc = noi / annualDebtService;
  const isShortfall = dsc < 1.0;
  const cushionOrShortfall = noi - annualDebtService;
  const breakEvenNoi = annualDebtService;

  const curveSteps = 60;
  const maxNoi = Math.max(noi * 1.6, annualDebtService * 2.2, 100);
  const minNoi = Math.min(0, noi * 1.1);
  const dscCurve: DscShockPoint[] = [];
  for (let i = 0; i <= curveSteps; i++) {
    const sampleNoi = minNoi + ((maxNoi - minNoi) * i) / curveSteps;
    const sampleDsc = sampleNoi / annualDebtService;
    dscCurve.push({
      noi: sampleNoi,
      dsc: sampleDsc,
      isShortfall: sampleDsc < 1.0,
    });
  }

  return {
    rentalIncome,
    cashOpEx,
    replacementReserves,
    nonCashDepreciationExcluded,
    noi,
    annualDebtService,
    dsc,
    isShortfall,
    cushionOrShortfall,
    breakEvenNoi,
    dscCurve,
  };
}

/**
 * Compute CMBS pool-level LTV, WAMP (weighted average mortgage proceeds/rate),
 * tranche WAC (weighted average coupon), and excess spread.
 */
export function computeCmbsPoolSummary(
  properties: CmbsPropertyInput[] = CMBS_PP9_PROPERTIES,
  tranches: CmbsTrancheInput[] = CMBS_PP9_TRANCHES,
): CmbsPoolSummary {
  const safeProps = properties.length > 0 ? properties : CMBS_PP9_PROPERTIES;
  const safeTranches = tranches.length > 0 ? tranches : CMBS_PP9_TRANCHES;

  const totalFairMarketValue = safeProps.reduce(
    (sum, p) => sum + Math.max(0, finiteOr(p.fairMarketValue, 0)),
    0,
  );
  const totalMortgageAmount = safeProps.reduce(
    (sum, p) => sum + Math.max(0, finiteOr(p.mortgageAmount, 0)),
    0,
  );
  const totalTranchePrincipal = safeTranches.reduce(
    (sum, t) => sum + Math.max(0, finiteOr(t.principalValue, 0)),
    0,
  );

  const poolLtv = totalFairMarketValue > 0 ? totalMortgageAmount / totalFairMarketValue : 0;

  const enrichedProps = safeProps.map((p) => {
    const fmv = Math.max(0, finiteOr(p.fairMarketValue, 0));
    const ma = Math.max(0, finiteOr(p.mortgageAmount, 0));
    const rate = Math.max(0, finiteOr(p.couponRate, 0));
    const mortgageWeight = totalMortgageAmount > 0 ? ma / totalMortgageAmount : 0;
    return {
      ...p,
      fairMarketValue: fmv,
      mortgageAmount: ma,
      couponRate: rate,
      loanLtv: fmv > 0 ? ma / fmv : 0,
      mortgageWeight,
    };
  });

  const enrichedTranches = safeTranches.map((t) => {
    const principal = Math.max(0, finiteOr(t.principalValue, 0));
    const rate = Math.max(0, finiteOr(t.couponRate, 0));
    const trancheWeight = totalTranchePrincipal > 0 ? principal / totalTranchePrincipal : 0;
    return {
      ...t,
      principalValue: principal,
      couponRate: rate,
      trancheWeight,
    };
  });

  const wamp = enrichedProps.reduce((sum, p) => sum + p.couponRate * p.mortgageWeight, 0);
  const trancheWac = enrichedTranches.reduce((sum, t) => sum + t.couponRate * t.trancheWeight, 0);
  const excessSpread = wamp - trancheWac;

  return {
    totalFairMarketValue,
    totalMortgageAmount,
    totalTranchePrincipal,
    poolLtv,
    wamp,
    trancheWac,
    excessSpread,
    excessSpreadBps: excessSpread * 10_000,
    properties: enrichedProps,
    tranches: enrichedTranches,
  };
}

let cachedMbsDscrGrid: { key: string; grid: MbsSensitivityGrid } | null = null;

/**
 * Generate a 2D sensitivity grid compatible with Heatmap2D:
 * - In underwriting mode (mode === 1): LTV across (Property Value x Loan Amount)
 * - In RMBS / CMBS modes (mode === 0 or 2): DSC across (NOI x Annual Debt Service)
 */
export function computeMbsDscrGrid(
  params: MbsPoolDscrParams,
  cols = 28,
  rows = 24,
): MbsSensitivityGrid {
  const mode = sanitizeMode(params.mode);
  const safeCols = clamp(Math.round(finiteOr(cols, 28)), 6, 80);
  const safeRows = clamp(Math.round(finiteOr(rows, 24)), 6, 80);

  if (mode === 1) {
    const pv = Math.max(50, finiteOr(params.propertyValue, DEFAULT_MBS_POOL_DSCR_PARAMS.propertyValue));
    const loan = Math.max(25, finiteOr(params.loanAmount, DEFAULT_MBS_POOL_DSCR_PARAMS.loanAmount));
    const cacheKey = `ltv|${pv}|${loan}|${safeCols}|${safeRows}`;
    if (cachedMbsDscrGrid && cachedMbsDscrGrid.key === cacheKey) {
      return cachedMbsDscrGrid.grid;
    }
    const xMin = Math.max(50, pv * 0.5);
    const xMax = Math.max(xMin + 100, pv * 1.5);
    const yMin = Math.max(25, loan * 0.45);
    const yMax = Math.max(yMin + 100, loan * 1.55);

    const xValues = Array.from({ length: safeCols }, (_, i) => xMin + ((xMax - xMin) * i) / (safeCols - 1));
    const yValues = Array.from({ length: safeRows }, (_, j) => yMin + ((yMax - yMin) * j) / (safeRows - 1));

    let minVal = Number.POSITIVE_INFINITY;
    let maxVal = Number.NEGATIVE_INFINITY;
    const values: Array<Array<number | null>> = yValues.map((yLoan) =>
      xValues.map((xProp) => {
        if (xProp <= 0) return null;
        const ltv = yLoan / xProp;
        if (!Number.isFinite(ltv)) return null;
        if (ltv < minVal) minVal = ltv;
        if (ltv > maxVal) maxVal = ltv;
        return ltv;
      }),
    );

    const safeMin = Number.isFinite(minVal) ? Math.max(0, minVal) : 0;
    const safeMax = Number.isFinite(maxVal) ? Math.max(safeMin + 0.1, Math.min(maxVal, 1.5)) : 1.5;
    const grid: MbsSensitivityGrid = {
      xValues,
      yValues,
      values,
      minVal: safeMin,
      clampedMaxVal: safeMax,
      kind: 'ltv',
    };
    cachedMbsDscrGrid = { key: cacheKey, grid };
    return grid;
  }

  // CMBS DSC across (NOI x Annual Debt Service)
  const rent = Math.max(0, finiteOr(params.rentalIncome, DEFAULT_MBS_POOL_DSCR_PARAMS.rentalIncome));
  const opEx = Math.max(0, finiteOr(params.cashOpEx, 0));
  const reserves = Math.max(0, finiteOr(params.replacementReserves, 0));
  const ds = Math.max(10, finiteOr(params.annualDebtService, DEFAULT_MBS_POOL_DSCR_PARAMS.annualDebtService));
  const currentNoi = rent - opEx - reserves;
  const anchorNoi = currentNoi > 10 ? currentNoi : ds * 1.3;
  const cacheKey = `dsc|${anchorNoi}|${ds}|${safeCols}|${safeRows}`;
  if (cachedMbsDscrGrid && cachedMbsDscrGrid.key === cacheKey) {
    return cachedMbsDscrGrid.grid;
  }

  const xMin = Math.max(10, anchorNoi * 0.45);
  const xMax = Math.max(xMin + 50, anchorNoi * 1.55);
  const yMin = Math.max(10, ds * 0.5);
  const yMax = Math.max(yMin + 50, ds * 1.65);

  const xValues = Array.from({ length: safeCols }, (_, i) => xMin + ((xMax - xMin) * i) / (safeCols - 1));
  const yValues = Array.from({ length: safeRows }, (_, j) => yMin + ((yMax - yMin) * j) / (safeRows - 1));

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = yValues.map((yDs) =>
    xValues.map((xNoi) => {
      if (yDs <= 0) return null;
      const dsc = xNoi / yDs;
      if (!Number.isFinite(dsc)) return null;
      if (dsc < minVal) minVal = dsc;
      if (dsc > maxVal) maxVal = dsc;
      return dsc;
    }),
  );

  const safeMin = Number.isFinite(minVal) ? Math.max(0, minVal) : 0;
  const safeMax = Number.isFinite(maxVal) ? Math.max(safeMin + 0.25, Math.min(maxVal, 3.0)) : 3.0;
  const grid: MbsSensitivityGrid = {
    xValues,
    yValues,
    values,
    minVal: safeMin,
    clampedMaxVal: safeMax,
    kind: 'dsc',
  };
  cachedMbsDscrGrid = { key: cacheKey, grid };
  return grid;
}

/**
 * Top-level compute function for VisualizerDefinition.
 */
export function computeMbsPoolDscr(rawParams: MbsPoolDscrParams): MbsPoolDscrComputed {
  const mode = sanitizeMode(rawParams.mode);
  const poolPreset = sanitizePreset(rawParams.poolPreset);
  const presetMeta = RMBS_POOL_PRESETS[poolPreset];

  const rmbs = computeRmbsPoolMetrics(presetMeta.loans, rawParams.servicingFee, {
    presetId: presetMeta.presetId,
    label: presetMeta.label,
    currencyCode: presetMeta.currencyCode,
    balanceUnit: presetMeta.balanceUnit,
  });

  const underwriting = computeResidentialUnderwriting({
    propertyValue: rawParams.propertyValue,
    loanAmount: rawParams.loanAmount,
    mortgageRate: rawParams.mortgageRate,
    amortizationMonths: rawParams.amortizationMonths,
    annualIncome: rawParams.annualIncome,
  });

  const cmbs = computeCmbsMetrics({
    rentalIncome: rawParams.rentalIncome,
    cashOpEx: rawParams.cashOpEx,
    replacementReserves: rawParams.replacementReserves,
    annualDebtService: rawParams.annualDebtService,
  });

  const cmbsPool = computeCmbsPoolSummary(CMBS_PP9_PROPERTIES, CMBS_PP9_TRANCHES);
  const grid = computeMbsDscrGrid({
    ...rawParams,
    mode,
    poolPreset,
  });

  return {
    mode,
    poolPreset,
    rmbs,
    underwriting,
    cmbs,
    cmbsPool,
    grid,
  };
}
