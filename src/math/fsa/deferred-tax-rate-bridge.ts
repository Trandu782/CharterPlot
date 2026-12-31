/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis
 * Learning Modules 9 (Analysis of Income Taxes) and 10 (Financial Reporting Quality).
 *
 * Pure TypeScript math engine (zero React/DOM imports) computing:
 * - Asset carrying amount vs. tax base straight-line schedules and DTL/DTA hump lifecycle
 * - Exact income tax expense identity: Income Tax Expense = Taxes Payable + ΔDTL - ΔDTA
 * - Enacted tax rate change revaluation shock in Year 3 (full temporary-difference remeasurement)
 * - DTA valuation allowance impact on Net DTA and Income Tax Expense
 * - Multi-jurisdiction weighted-average ETR drift & rolling vs. one-time cash-tax deferral
 * - Statutory-to-effective tax rate reconciliation waterfall (J&J 2021 baseline)
 * - Standalone helpers for ETR/Cash Tax (Walmart FY22) and NOL DTA valuation allowance (LM 10)
 * - 2D sensitivity grid over (newTaxRate, taxLife) for Year-3 Net Deferred Tax balance
 */

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  /** Indexed as values[yIdx][xIdx] */
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface DeferredTaxParams {
  [key: string]: number;
  /**
   * 0 = DTL/DTA Hump Lifecycle (Reston Partners)
   * 1 = Multi-Jurisdiction ETR & Cash-Tax Drift (ABC Corp)
   * 2 = Enacted Tax Rate Change & DTA Valuation Allowance Shock
   * 3 = Statutory-to-Effective Rate Waterfall (J&J 2021)
   */
  mode: number;
  /** Initial depreciable asset cost (default 20,000 GBP, Reston Partners LM 9 Ex. 3) */
  assetCost: number;
  /** Accounting straight-line useful life in years */
  acctLife: number;
  /** Tax straight-line useful life in years */
  taxLife: number;
  /** Initial enacted corporate tax rate (decimal, e.g. 0.30 = 30%) */
  taxRateInitial: number;
  /** Enacted corporate tax rate applied from Year 3 onward (decimal) */
  taxRateNew: number;
  /** Valuation allowance percentage applied to gross DTA (0 = none, 1 = full) */
  vaFraction: number;
  /** Multi-jurisdiction Country A pre-tax income (growth fixed at 0% per ABC Corp Ex. 4) */
  pbtA: number;
  /** Multi-jurisdiction Country A statutory tax rate (decimal) */
  rateA: number;
  /** Multi-jurisdiction Country B initial pre-tax income */
  pbtB: number;
  /** Multi-jurisdiction Country B statutory tax rate (decimal) */
  rateB: number;
  /** Multi-jurisdiction Country B annual pre-tax income growth rate (decimal) */
  growthB: number;
  /** Ongoing 1-year rolling tax deferral fraction in Country B (decimal) */
  deferralFractionB: number;
}

export const DEFAULT_DEFERRED_TAX_PARAMS: DeferredTaxParams = {
  mode: 0,
  assetCost: 20000,
  acctLife: 10,
  taxLife: 7,
  taxRateInitial: 0.3,
  taxRateNew: 0.3,
  vaFraction: 0.0,
  pbtA: 100,
  rateA: 0.4,
  pbtB: 100,
  rateB: 0.1,
  growthB: 0.15,
  deferralFractionB: 0.5,
};

export type DeferredTaxMode = 0 | 1 | 2 | 3;
export type DeferredTaxRegime = 'dtl' | 'dta' | 'neutral';

export interface DeferredTaxYearPoint {
  year: number;
  pbt: number;
  acctDepr: number;
  taxDepr: number;
  acctCarrying: number;
  taxBase: number;
  /** Carrying Amount - Tax Base (positive => DTL, negative => DTA) */
  tempDiff: number;
  enactedRate: number;
  dtl: number;
  grossDta: number;
  valuationAllowance: number;
  netDta: number;
  /** dtl - netDta (positive => net liability, negative => net asset) */
  netDeferredTax: number;
  deltaDtl: number;
  /** Change in net DTA (after valuation allowance) */
  deltaDta: number;
  taxableIncome: number;
  taxesPayable: number;
  /** Exact identity: taxesPayable + deltaDtl - deltaDta */
  incomeTaxExpense: number;
  pat: number;
  etr: number;
  cashTaxRate: number;
  /** One-time revaluation shock from enacted rate change at this year (0 in other years) */
  rateChangeShock: number;
}

export interface MultiJurisdictionYearPoint {
  year: number;
  pbtA: number;
  pbtB: number;
  totalPbt: number;
  taxExpA: number;
  taxExpB: number;
  totalTaxExp: number;
  etr: number;
  /** Q3: Ongoing 1-year rolling deferral of deferralFractionB in growing Country B */
  cashTaxOngoingB: number;
  cashTaxRateOngoingB: number;
  /** Q2: One-time 50% deferral in Country A in Year 0 (non-reversing in Y1-Y3) */
  cashTaxOneTimeA: number;
  cashTaxRateOneTimeA: number;
  etrMinusCashTaxB: number;
}

export interface RateReconItem {
  id: string;
  label: string;
  /** Decimal rate delta (e.g. -0.164 for -16.4%) or total value for start/end */
  value: number;
  kind: 'start' | 'delta' | 'end';
  runningStart: number;
  runningEnd: number;
}

export interface RateShockComparison {
  rateChangeYear: number;
  priorTempDiff: number;
  yearTempDiff: number;
  taxRateInitial: number;
  taxRateNew: number;
  /** Year-3 DTL before rate change (at taxRateInitial) */
  balanceBeforeReval: number;
  /** Year-3 Net Deferred Tax balance after rate change & VA */
  balanceAfterReval: number;
  /** Impact on Year-3 net deferred tax (= dtl_shock - netDta_shock) & Income Tax Expense */
  revaluationShock: number;
  /** Taxes payable in Year 3 at enacted new rate */
  yearTaxesPayable: number;
  /** Current-year timing difference tax effect (at taxRateNew, after VA on DTA) */
  yearCurrentTimingDeferred: number;
  /** Year-3 Income Tax Expense without rate change (at taxRateInitial, with current VA) */
  yearTaxExpenseNoRateChange: number;
  /** Year-3 Income Tax Expense with enacted rate change & VA */
  yearTaxExpenseWithShock: number;
  /** Year-3 ETR with enacted rate change & VA */
  yearEtrWithShock: number;
  /** Reference Year-3 DTA valuation allowance balance on the active asset */
  yearGrossDta: number;
  yearValuationAllowance: number;
  yearNetDta: number;
}

export interface JurisdictionInput {
  label: string;
  pbt: number;
  taxRate: number;
}

export interface DtaValuationAllowanceResult {
  nolCarryforward: number;
  usableFutureIncome: number;
  taxRate: number;
  grossDta: number;
  valuationAllowance: number;
  netDta: number;
  vaFraction: number;
}

export interface StandaloneEtrResult {
  ebt: number;
  taxProvision: number;
  currentTax: number;
  etr: number;
  cashTaxRate: number;
  spreadEtrMinusCash: number;
}

export interface DeferredTaxOutput {
  mode: DeferredTaxMode;
  modeLabel: string;
  regime: DeferredTaxRegime;
  regimeLabel: string;
  horizonYears: number;
  peakYear: number;
  peakTempDiff: number;
  peakDtl: number;
  peakGrossDta: number;
  peakNetDta: number;
  /** Active asset parameters after sanitization */
  assetCost: number;
  acctLife: number;
  taxLife: number;
  taxRateInitial: number;
  taxRateNew: number;
  vaFraction: number;
  deferralFractionB: number;
  /** Year 0 through max(acctLife, taxLife) schedule */
  schedule: DeferredTaxYearPoint[];
  /** Key Year-3 snapshot (matches Reston Partners Ex. 3 & Rate-Change year) */
  year3: DeferredTaxYearPoint;
  /** Cumulative totals over the full asset lifecycle (Years 1..horizon) */
  cumulativeTaxesPayable: number;
  cumulativeTaxExpense: number;
  cumulativeNetDeferredTaxChange: number;
  /** Multi-jurisdiction ETR & cash-tax drift (Years 0..5) */
  multiJurisdiction: MultiJurisdictionYearPoint[];
  multiJurisdictionY0: MultiJurisdictionYearPoint;
  multiJurisdictionY3: MultiJurisdictionYearPoint;
  multiJurisdictionY5: MultiJurisdictionYearPoint;
  /** Rate change & valuation allowance decomposition in Year 3 */
  rateShock: RateShockComparison;
  /** Canonical J&J 2021 waterfall (exact 21.0% -> 8.3%) */
  jnjWaterfall: RateReconItem[];
  /** Active waterfall rendered in Mode 3 (reflects rate-change shift if enacted rate changes) */
  activeWaterfall: RateReconItem[];
  activeStatutoryRate: number;
  activeEffectiveRate: number;
  /** Reference LM 10 NOL DTA Valuation Allowance illustration (€250M / €225M / €25M) */
  lm10VaReference: DtaValuationAllowanceResult;
  /** Exact reconciliation residual across all schedule rows (must be ~0) */
  maxIdentityResidual: number;
}

const RESTON_PBT_BASE = [4700, 15280, 26700] as const;

const JNJ_2021_ITEMS: Array<{
  id: string;
  label: string;
  value: number;
  kind: 'start' | 'delta';
}> = [
  { id: 'stat', label: 'US statutory', value: 0.21, kind: 'start' },
  { id: 'intl', label: 'Intl ops', value: -0.164, kind: 'delta' },
  { id: 'us-intl', label: 'US tax on intl', value: 0.067, kind: 'delta' },
  { id: 'cap-loss', label: 'Capital loss', value: -0.013, kind: 'delta' },
  { id: 'sbc', label: 'SBC', value: -0.01, kind: 'delta' },
  { id: 'tcja', label: 'TCJA', value: -0.005, kind: 'delta' },
  { id: 'other', label: 'Other', value: -0.002, kind: 'delta' },
];

const MODE_LABELS: Record<DeferredTaxMode, string> = {
  0: 'DTL / DTA hump lifecycle',
  1: 'Multi-jurisdiction ETR drift',
  2: 'Rate-change & VA shock',
  3: 'Statutory-to-ETR waterfall',
};

function sanitize(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeMode(raw: number | undefined): DeferredTaxMode {
  const rounded = Math.round(sanitize(raw, DEFAULT_DEFERRED_TAX_PARAMS.mode));
  if (rounded === 1 || rounded === 2 || rounded === 3) return rounded;
  return 0;
}

/**
 * Weighted-average combined ETR across multiple tax jurisdictions.
 * Used for ABC Corp (LM 9 Ex. 4) and Jamison Corp (LM 9 PP 5).
 */
export function computeMultiJurisdictionEtr(
  jurisdictions: JurisdictionInput[],
): { totalPbt: number; totalTax: number; combinedEtr: number } {
  let totalPbt = 0;
  let totalTax = 0;
  for (const j of jurisdictions) {
    const pbt = sanitize(j.pbt, 0);
    const rate = clamp(sanitize(j.taxRate, 0), 0, 1);
    totalPbt += pbt;
    totalTax += pbt * rate;
  }
  const combinedEtr = Math.abs(totalPbt) > 1e-9 ? totalTax / totalPbt : 0;
  return { totalPbt, totalTax, combinedEtr };
}

/**
 * DTA Valuation Allowance helper (LM 10 PDF p. 364: €1B NOL × 25% = €250M gross,
 * €100M usable future taxable income => €25M net DTA, €225M valuation allowance).
 */
export function computeDtaValuationAllowance(
  nolCarryforward: number,
  usableFutureIncome: number,
  taxRate: number,
): DtaValuationAllowanceResult {
  const safeNol = Math.max(0, sanitize(nolCarryforward, 0));
  const safeUsable = clamp(sanitize(usableFutureIncome, 0), 0, safeNol);
  const safeRate = clamp(sanitize(taxRate, 0), 0, 1);
  const grossDta = safeNol * safeRate;
  const netDta = safeUsable * safeRate;
  const valuationAllowance = Math.max(0, grossDta - netDta);
  const vaFraction = grossDta > 1e-9 ? valuationAllowance / grossDta : 0;
  return {
    nolCarryforward: safeNol,
    usableFutureIncome: safeUsable,
    taxRate: safeRate,
    grossDta,
    valuationAllowance,
    netDta,
    vaFraction,
  };
}

/**
 * Standalone ETR and cash tax rate helper (LM 9 QS Walmart FY22).
 */
export function computeStandaloneEtrAndCashTax(
  ebt: number,
  taxProvision: number,
  currentTax: number,
): StandaloneEtrResult {
  const safeEbt = sanitize(ebt, 0);
  const safeProv = sanitize(taxProvision, 0);
  const safeCurr = sanitize(currentTax, 0);
  const etr = Math.abs(safeEbt) > 1e-9 ? safeProv / safeEbt : 0;
  const cashTaxRate = Math.abs(safeEbt) > 1e-9 ? safeCurr / safeEbt : 0;
  return {
    ebt: safeEbt,
    taxProvision: safeProv,
    currentTax: safeCurr,
    etr,
    cashTaxRate,
    spreadEtrMinusCash: etr - cashTaxRate,
  };
}

/**
 * Builds a waterfall reconciliation array from a starting statutory rate and
 * signed rate deltas, ending with the computed effective tax rate bar.
 */
export function computeRateReconciliation(
  items: Array<{ id: string; label: string; value: number; kind: 'start' | 'delta' }>,
): RateReconItem[] {
  const result: RateReconItem[] = [];
  let running = 0;

  for (const item of items) {
    const val = sanitize(item.value, 0);
    if (item.kind === 'start') {
      running = val;
      result.push({
        id: item.id,
        label: item.label,
        value: val,
        kind: 'start',
        runningStart: 0,
        runningEnd: running,
      });
    } else {
      const start = running;
      const end = start + val;
      running = end;
      result.push({
        id: item.id,
        label: item.label,
        value: val,
        kind: 'delta',
        runningStart: start,
        runningEnd: end,
      });
    }
  }

  result.push({
    id: 'etr',
    label: 'Effective rate',
    value: running,
    kind: 'end',
    runningStart: 0,
    runningEnd: running,
  });

  return result;
}

function buildAssetSchedule(
  assetCost: number,
  acctLife: number,
  taxLife: number,
  taxRateInitial: number,
  taxRateNew: number,
  vaFraction: number,
  rateChangeYear: number,
): DeferredTaxYearPoint[] {
  const horizonYears = Math.max(acctLife, taxLife);
  const acctAnnualDepr = assetCost / acctLife;
  const taxAnnualDepr = assetCost / taxLife;
  const scale = assetCost / 20000;

  const schedule: DeferredTaxYearPoint[] = [
    {
      year: 0,
      pbt: 0,
      acctDepr: 0,
      taxDepr: 0,
      acctCarrying: assetCost,
      taxBase: assetCost,
      tempDiff: 0,
      enactedRate: taxRateInitial,
      dtl: 0,
      grossDta: 0,
      valuationAllowance: 0,
      netDta: 0,
      netDeferredTax: 0,
      deltaDtl: 0,
      deltaDta: 0,
      taxableIncome: 0,
      taxesPayable: 0,
      incomeTaxExpense: 0,
      pat: 0,
      etr: taxRateInitial,
      cashTaxRate: taxRateInitial,
      rateChangeShock: 0,
    },
  ];

  let prevAcctCarrying = assetCost;
  let prevTaxBase = assetCost;
  let prevTempDiff = 0;
  let prevDtl = 0;
  let prevNetDta = 0;

  for (let year = 1; year <= horizonYears; year++) {
    const acctDepr = year <= acctLife ? acctAnnualDepr : 0;
    const taxDepr = year <= taxLife ? taxAnnualDepr : 0;

    // Clamp tiny floating-point residuals at end of life to exact 0
    const acctCarrying =
      year === acctLife ? 0 : Math.max(0, prevAcctCarrying - acctDepr);
    const taxBase = year === taxLife ? 0 : Math.max(0, prevTaxBase - taxDepr);
    const rawTempDiff = acctCarrying - taxBase;
    const tempDiff =
      year === horizonYears || Math.abs(rawTempDiff) < 1e-8 ? 0 : rawTempDiff;

    const enactedRate = year >= rateChangeYear ? taxRateNew : taxRateInitial;

    const dtl = tempDiff > 0 ? tempDiff * enactedRate : 0;
    const grossDta = tempDiff < 0 ? Math.abs(tempDiff) * enactedRate : 0;
    const valuationAllowance = grossDta * vaFraction;
    const netDta = grossDta - valuationAllowance;
    const netDeferredTax = dtl - netDta;

    const deltaDtl = dtl - prevDtl;
    const deltaDta = netDta - prevNetDta;

    // Revaluation shock occurs when enacted rate changes at rateChangeYear
    let rateChangeShock = 0;
    if (year === rateChangeYear && Math.abs(taxRateNew - taxRateInitial) > 1e-12) {
      if (prevTempDiff > 0) {
        rateChangeShock = prevTempDiff * (taxRateNew - taxRateInitial);
      } else if (prevTempDiff < 0) {
        // Raising tax rate increases DTA (reduces tax expense => negative shock)
        rateChangeShock =
          -Math.abs(prevTempDiff) * (taxRateNew - taxRateInitial) * (1 - vaFraction);
      }
    }

    const basePbt =
      year <= 3
        ? RESTON_PBT_BASE[year - 1]!
        : RESTON_PBT_BASE[2]!;
    const pbt = basePbt * scale;

    // Exact tax basis timing bridge: taxableIncome = PBT + acctDepr - taxDepr
    const taxableIncome = pbt + acctDepr - taxDepr;
    const taxesPayable = taxableIncome * enactedRate;

    // Exact CFA Appendix Erratum guardrail:
    // Income Tax Expense = Taxes Payable + ΔDTL − ΔDTA
    const incomeTaxExpense = taxesPayable + deltaDtl - deltaDta;
    const pat = pbt - incomeTaxExpense;
    const etr = Math.abs(pbt) > 1e-9 ? incomeTaxExpense / pbt : enactedRate;
    const cashTaxRate = Math.abs(pbt) > 1e-9 ? taxesPayable / pbt : enactedRate;

    schedule.push({
      year,
      pbt,
      acctDepr,
      taxDepr,
      acctCarrying,
      taxBase,
      tempDiff,
      enactedRate,
      dtl,
      grossDta,
      valuationAllowance,
      netDta,
      netDeferredTax,
      deltaDtl,
      deltaDta,
      taxableIncome,
      taxesPayable,
      incomeTaxExpense,
      pat,
      etr,
      cashTaxRate,
      rateChangeShock,
    });

    prevAcctCarrying = acctCarrying;
    prevTaxBase = taxBase;
    prevTempDiff = tempDiff;
    prevDtl = dtl;
    prevNetDta = netDta;
  }

  return schedule;
}

export function computeDeferredTax(params: DeferredTaxParams): DeferredTaxOutput {
  const mode = sanitizeMode(params.mode);
  const assetCost = clamp(
    sanitize(params.assetCost, DEFAULT_DEFERRED_TAX_PARAMS.assetCost),
    1000,
    500000,
  );
  const acctLife = Math.round(
    clamp(sanitize(params.acctLife, DEFAULT_DEFERRED_TAX_PARAMS.acctLife), 2, 20),
  );
  const taxLife = Math.round(
    clamp(sanitize(params.taxLife, DEFAULT_DEFERRED_TAX_PARAMS.taxLife), 2, 20),
  );
  const taxRateInitial = clamp(
    sanitize(params.taxRateInitial, DEFAULT_DEFERRED_TAX_PARAMS.taxRateInitial),
    0.01,
    0.65,
  );
  const taxRateNew = clamp(
    sanitize(params.taxRateNew, DEFAULT_DEFERRED_TAX_PARAMS.taxRateNew),
    0.01,
    0.65,
  );
  const vaFraction = clamp(
    sanitize(params.vaFraction, DEFAULT_DEFERRED_TAX_PARAMS.vaFraction),
    0,
    1,
  );
  const pbtA = clamp(sanitize(params.pbtA, DEFAULT_DEFERRED_TAX_PARAMS.pbtA), 1, 5000);
  const rateA = clamp(
    sanitize(params.rateA, DEFAULT_DEFERRED_TAX_PARAMS.rateA),
    0.01,
    0.65,
  );
  const pbtB0 = clamp(sanitize(params.pbtB, DEFAULT_DEFERRED_TAX_PARAMS.pbtB), 1, 5000);
  const rateB = clamp(
    sanitize(params.rateB, DEFAULT_DEFERRED_TAX_PARAMS.rateB),
    0.01,
    0.65,
  );
  const growthB = clamp(
    sanitize(params.growthB, DEFAULT_DEFERRED_TAX_PARAMS.growthB),
    -0.5,
    0.6,
  );
  const deferralFractionB = clamp(
    sanitize(params.deferralFractionB, DEFAULT_DEFERRED_TAX_PARAMS.deferralFractionB),
    0,
    0.95,
  );

  const horizonYears = Math.max(acctLife, taxLife);
  const rateChangeYear = Math.min(3, horizonYears);

  const schedule = buildAssetSchedule(
    assetCost,
    acctLife,
    taxLife,
    taxRateInitial,
    taxRateNew,
    vaFraction,
    rateChangeYear,
  );

  let regime: DeferredTaxRegime = 'neutral';
  let regimeLabel = 'No temporary difference (Lₐ = Lₜ)';
  if (acctLife > taxLife) {
    regime = 'dtl';
    regimeLabel = 'DTL hump (CA > TB, accelerated tax depreciation)';
  } else if (acctLife < taxLife) {
    regime = 'dta';
    regimeLabel = 'DTA hump (CA < TB, slower tax depreciation)';
  }

  let peakYear = 0;
  let peakAbsTempDiff = 0;
  let peakTempDiff = 0;
  let peakDtl = 0;
  let peakGrossDta = 0;
  let peakNetDta = 0;
  let cumulativeTaxesPayable = 0;
  let cumulativeTaxExpense = 0;
  let cumulativeNetDeferredTaxChange = 0;
  let maxIdentityResidual = 0;

  for (const row of schedule) {
    if (Math.abs(row.tempDiff) > peakAbsTempDiff) {
      peakAbsTempDiff = Math.abs(row.tempDiff);
      peakTempDiff = row.tempDiff;
      peakYear = row.year;
    }
    if (row.dtl > peakDtl) peakDtl = row.dtl;
    if (row.grossDta > peakGrossDta) peakGrossDta = row.grossDta;
    if (row.netDta > peakNetDta) peakNetDta = row.netDta;

    if (row.year >= 1) {
      cumulativeTaxesPayable += row.taxesPayable;
      cumulativeTaxExpense += row.incomeTaxExpense;
      cumulativeNetDeferredTaxChange += row.deltaDtl - row.deltaDta;
      const residual = Math.abs(
        row.incomeTaxExpense - (row.taxesPayable + row.deltaDtl - row.deltaDta),
      );
      if (residual > maxIdentityResidual) maxIdentityResidual = residual;
    }
  }

  const year3Idx = Math.min(3, schedule.length - 1);
  const year3 = schedule[year3Idx]!;
  const year2 = schedule[Math.max(0, year3Idx - 1)]!;

  // No-rate-change Year-3 comparison (at taxRateInitial with current VA)
  const noRateSchedule = buildAssetSchedule(
    assetCost,
    acctLife,
    taxLife,
    taxRateInitial,
    taxRateInitial,
    vaFraction,
    rateChangeYear,
  );
  const year3NoRate = noRateSchedule[year3Idx]!;

  const balanceBeforeReval = year3NoRate.netDeferredTax;
  const balanceAfterReval = year3.netDeferredTax;
  const yearCurrentTimingDeferred =
    (year3.tempDiff - year2.tempDiff) * taxRateNew * (year3.tempDiff < 0 ? 1 - vaFraction : 1);

  const rateShock: RateShockComparison = {
    rateChangeYear: year3.year,
    priorTempDiff: year2.tempDiff,
    yearTempDiff: year3.tempDiff,
    taxRateInitial,
    taxRateNew,
    balanceBeforeReval,
    balanceAfterReval,
    revaluationShock: year3.rateChangeShock,
    yearTaxesPayable: year3.taxesPayable,
    yearCurrentTimingDeferred,
    yearTaxExpenseNoRateChange: year3NoRate.incomeTaxExpense,
    yearTaxExpenseWithShock: year3.incomeTaxExpense,
    yearEtrWithShock: year3.etr,
    yearGrossDta: year3.grossDta,
    yearValuationAllowance: year3.valuationAllowance,
    yearNetDta: year3.netDta,
  };

  // Multi-jurisdiction ETR & cash-tax drift (Years 0..5, ABC Corp LM 9 Ex. 4)
  const multiJurisdiction: MultiJurisdictionYearPoint[] = [];
  let prevDeferralB = 0;

  for (let year = 0; year <= 5; year++) {
    const pbtB = pbtB0 * Math.pow(1 + growthB, year);
    const totalPbt = pbtA + pbtB;
    const taxExpA = pbtA * rateA;
    const taxExpB = pbtB * rateB;
    const totalTaxExp = taxExpA + taxExpB;
    const etr = totalPbt > 1e-9 ? totalTaxExp / totalPbt : 0;

    // Q3: Ongoing 1-year rolling deferral in growing Country B
    const deferralB = deferralFractionB * taxExpB;
    const cashTaxB = taxExpB - deferralB + prevDeferralB;
    const cashTaxOngoingB = taxExpA + cashTaxB;
    const cashTaxRateOngoingB = totalPbt > 1e-9 ? cashTaxOngoingB / totalPbt : 0;
    prevDeferralB = deferralB;

    // Q2: One-time 50% deferral in Country A in Year 0 (non-reversing in Y1-Y3)
    const cashTaxOneTimeA =
      year === 0 ? taxExpA * 0.5 + taxExpB : totalTaxExp;
    const cashTaxRateOneTimeA = totalPbt > 1e-9 ? cashTaxOneTimeA / totalPbt : 0;

    multiJurisdiction.push({
      year,
      pbtA,
      pbtB,
      totalPbt,
      taxExpA,
      taxExpB,
      totalTaxExp,
      etr,
      cashTaxOngoingB,
      cashTaxRateOngoingB,
      cashTaxOneTimeA,
      cashTaxRateOneTimeA,
      etrMinusCashTaxB: etr - cashTaxRateOngoingB,
    });
  }

  const jnjWaterfall = computeRateReconciliation(JNJ_2021_ITEMS);

  // Active waterfall reflects any enacted tax-rate change delta transparently
  const rateShift = taxRateNew - taxRateInitial;
  const activeItems =
    Math.abs(rateShift) > 1e-9
      ? [
          ...JNJ_2021_ITEMS,
          {
            id: 'rate-shift',
            label: 'Rate Δ shift',
            value: rateShift,
            kind: 'delta' as const,
          },
        ]
      : JNJ_2021_ITEMS;
  const activeWaterfall = computeRateReconciliation(activeItems);
  const activeStatutoryRate = activeWaterfall[0]?.value ?? 0.21;
  const activeEffectiveRate =
    activeWaterfall[activeWaterfall.length - 1]?.value ?? 0.083;

  // LM 10 NOL DTA valuation allowance reference (€1B NOL × 25%, €100M usable)
  const lm10VaReference = computeDtaValuationAllowance(1000, 100, 0.25);

  return {
    mode,
    modeLabel: MODE_LABELS[mode],
    regime,
    regimeLabel,
    horizonYears,
    peakYear,
    peakTempDiff,
    peakDtl,
    peakGrossDta,
    peakNetDta,
    assetCost,
    acctLife,
    taxLife,
    taxRateInitial,
    taxRateNew,
    vaFraction,
    deferralFractionB,
    schedule,
    year3,
    cumulativeTaxesPayable,
    cumulativeTaxExpense,
    cumulativeNetDeferredTaxChange,
    multiJurisdiction,
    multiJurisdictionY0: multiJurisdiction[0]!,
    multiJurisdictionY3: multiJurisdiction[3]!,
    multiJurisdictionY5: multiJurisdiction[5]!,
    rateShock,
    jnjWaterfall,
    activeWaterfall,
    activeStatutoryRate,
    activeEffectiveRate,
    lm10VaReference,
    maxIdentityResidual,
  };
}

/**
 * 2D sensitivity grid over (newTaxRate, taxLife) showing Year-3 Net Deferred Tax
 * balance (positive = DTL, negative = Net DTA after valuation allowance).
 */
export function computeDeferredTaxGrid(
  params: DeferredTaxParams,
  steps = 22,
): SensitivityGrid2D {
  const safeSteps = Math.max(8, Math.min(40, Math.round(steps)));
  const assetCost = clamp(
    sanitize(params.assetCost, DEFAULT_DEFERRED_TAX_PARAMS.assetCost),
    1000,
    500000,
  );
  const acctLife = Math.round(
    clamp(sanitize(params.acctLife, DEFAULT_DEFERRED_TAX_PARAMS.acctLife), 2, 20),
  );
  const taxRateInitial = clamp(
    sanitize(params.taxRateInitial, DEFAULT_DEFERRED_TAX_PARAMS.taxRateInitial),
    0.01,
    0.65,
  );
  const vaFraction = clamp(
    sanitize(params.vaFraction, DEFAULT_DEFERRED_TAX_PARAMS.vaFraction),
    0,
    1,
  );

  const rateMin = 0.05;
  const rateMax = 0.5;
  const lifeMin = 2;
  const lifeMax = 15;

  const xValues: number[] = Array.from(
    { length: safeSteps },
    (_, i) => rateMin + ((rateMax - rateMin) * i) / (safeSteps - 1),
  );
  const yValues: number[] = Array.from(
    { length: 14 },
    (_, i) => lifeMin + i,
  );
  // Keep yValues aligned cleanly to integer tax lives 2..15 (exact schedule points)
  const effectiveYValues =
    yValues.length > 0 && lifeMax >= lifeMin ? yValues : [DEFAULT_DEFERRED_TAX_PARAMS.taxLife];

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < effectiveYValues.length; yIdx++) {
    const taxLife = effectiveYValues[yIdx]!;
    const row: Array<number | null> = [];
    const horizon = Math.max(acctLife, taxLife);
    const rateChangeYear = Math.min(3, horizon);

    for (let xIdx = 0; xIdx < xValues.length; xIdx++) {
      const taxRateNew = xValues[xIdx]!;
      const schedule = buildAssetSchedule(
        assetCost,
        acctLife,
        taxLife,
        taxRateInitial,
        taxRateNew,
        vaFraction,
        rateChangeYear,
      );
      const y3 = schedule[Math.min(3, schedule.length - 1)]!;
      const netDt = y3.netDeferredTax;
      row.push(netDt);
      if (netDt < minVal) minVal = netDt;
      if (netDt > maxVal) maxVal = netDt;
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return { xValues, yValues: effectiveYValues, values, minVal: -1, clampedMaxVal: 1 };
  }
  if (Math.abs(maxVal - minVal) < 1e-6) {
    return { xValues, yValues: effectiveYValues, values, minVal: minVal - 1, clampedMaxVal: maxVal + 1 };
  }

  return {
    xValues,
    yValues: effectiveYValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
