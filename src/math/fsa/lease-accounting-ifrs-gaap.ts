/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis, Learning Module 8:
 * Topics in Long-Term Liabilities and Equity.
 *
 * Pure TypeScript math engine (zero React/DOM imports) computing:
 * - Initial Lease Liability & ROU Asset recognition (Ordinary Annuity PV)
 * - Lessee Dual Schedules: IFRS Finance Lease vs. US GAAP Operating Lease
 * - ROU Asset vs. Lease Liability temporary equity wedge
 * - Cash Flow reclassification (CFO vs. CFF) & ratio distortions (EBITDA, EBIT, CFO/CFPS)
 * - Lessor Dual Schedules: Finance (Sales-Type) vs. Operating Lessor
 * - 2D Sensitivity Grid over (Discount Rate r, Lease Term n) measuring Year-1
 *   Finance vs. Operating expense front-loading gap (% of PMT)
 */

export interface LeaseAccountingParams {
  [key: string]: number;
  /** 0 = Lessee (IFRS Finance vs. US GAAP Operating), 1 = Lessor (Finance vs. Operating) */
  perspectiveMode: number;
  /** Annual end-of-year lease payment (PMT) */
  annualPayment: number;
  /** Implicit or incremental borrowing rate r (decimal, e.g. 0.10 = 10%) */
  discountRate: number;
  /** Lease term n in years (integer >= 2) */
  leaseTerm: number;
  /** Lessor carrying value of underlying asset prior to lease commencement (CV_0) */
  lessorCarryingValue: number;
  /** Fair value of underlying leased asset (FV) for >= 90% PV/FV classification probe */
  assetFairValue: number;
}

export const DEFAULT_LEASE_ACCOUNTING_PARAMS: LeaseAccountingParams = {
  perspectiveMode: 0, // Lessee baseline (LM 8 Ex. 2–3 Proton Enterprises)
  annualPayment: 100000,
  discountRate: 0.1,
  leaseTerm: 5,
  lessorCarryingValue: 350000,
  assetFairValue: 400000,
};

export interface LeaseScheduleRow {
  /** 1-indexed lease year (1..n) */
  year: number;
  /** Annual cash lease payment (PMT) */
  payment: number;

  // --- Shared Effective-Interest Liability / Lease Receivable Amortization ---
  begLiability: number;
  interestExpense: number;
  principalReduction: number;
  endLiability: number;

  // --- Lessee: Finance Lease (IFRS all leases; US GAAP finance lease) ---
  begFinanceRou: number;
  financeRouAmort: number;
  endFinanceRou: number;
  financeTotalExpense: number;
  /** Finance lessee CFO impact (negative outflow = -Interest Expense) */
  financeCfo: number;
  /** Finance lessee CFF impact (negative outflow = -Principal Reduction) */
  financeCff: number;

  // --- Lessee: US GAAP Operating Lease ---
  begOperatingRou: number;
  /** Plugged so Interest + Operating ROU Amort === PMT (equals Principal Reduction) */
  operatingRouAmort: number;
  /** Strictly equals endLiability for every period t */
  endOperatingRou: number;
  /** Straight-line annual operating lease expense === PMT */
  operatingTotalExpense: number;
  /** Operating lessee CFO impact (negative outflow = -PMT) */
  operatingCfo: number;
  /** Operating lessee CFF impact (always 0) */
  operatingCff: number;

  // --- Lessee Comparison & Cumulative Metrics ---
  /** Finance Total Expense minus Operating Total Expense (+ = front-loaded drag) */
  pnlExpenseGap: number;
  /** Finance End ROU minus End Liability (<= 0 mid-lease; temporary equity drag) */
  rouLiabilityWedge: number;
  /** Finance CFO minus Operating CFO (= +Principal Reduction) */
  cfoBoostFinance: number;
  /** Cumulative Finance P&L expense through year t */
  cumFinanceExpense: number;
  /** Cumulative Operating P&L expense through year t */
  cumOperatingExpense: number;

  // --- Lessor: Finance (Sales-Type) vs. Operating ---
  /** Finance lessor interest revenue (= r * Beg Lease Receivable) */
  lessorFinanceInterestRevenue: number;
  /** Finance lessor ending lease receivable (= endLiability) */
  lessorFinanceEndReceivable: number;
  /** Operating lessor straight-line rental revenue (= PMT) */
  lessorOperatingRentalRevenue: number;
  /** Operating lessor straight-line asset depreciation (= CV_0 / n) */
  lessorOperatingDepreciation: number;
  /** Operating lessor net profit (= PMT - CV_0 / n) */
  lessorOperatingNetProfit: number;
  /** Operating lessor ending net PP&E carrying value */
  lessorOperatingEndPpe: number;
}

export interface LeaseBalancePoint {
  /** 0..n (0 = lease commencement) */
  year: number;
  leaseLiability: number;
  financeRouAsset: number;
  operatingRouAsset: number;
  /** financeRouAsset - leaseLiability */
  rouLiabilityWedge: number;
  lessorLeaseReceivable: number;
  lessorOperatingNetPpe: number;
}

export interface LeaseAccountingOutput {
  isLessor: boolean;
  perspectiveLabel: 'Lessee' | 'Lessor';
  annualPayment: number;
  discountRate: number;
  leaseTerm: number;
  lessorCarryingValue: number;
  assetFairValue: number;

  /** Present value of lease payments at commencement (Lease Liability_0 = ROU Asset_0) */
  initialPv: number;
  /** Total undiscounted lease payments (n * PMT) */
  totalUndiscountedPayments: number;
  /** Total cumulative interest across lease term (n * PMT - PV_0) */
  totalInterestOverTerm: number;
  /** Total cumulative principal repaid across lease term (= PV_0) */
  totalPrincipalOverTerm: number;
  /** Total Finance P&L expense across lease term (= n * PMT) */
  totalFinancePnlExpense: number;
  /** Total Operating P&L expense across lease term (= n * PMT) */
  totalOperatingPnlExpense: number;
  /** Annual straight-line ROU amortization under Finance lease (PV_0 / n) */
  financeAnnualRouAmort: number;

  // --- Key Year-1 & Regime Metrics ---
  year1Interest: number;
  year1Principal: number;
  year1EndLiability: number;
  year1EndFinanceRou: number;
  year1FinanceTotalExpense: number;
  year1OperatingTotalExpense: number;
  /** Year-1 Finance total expense minus Operating expense */
  year1PnlFrontLoadGap: number;
  /** Year-1 front-loading gap as a fraction of PMT */
  year1PnlFrontLoadGapPct: number;
  /** Continuous interpolated year where Finance P&L expense crosses below Operating PMT */
  crossoverYear: number;
  /** First integer year where Finance P&L expense is strictly less than Operating expense (or leaseTerm) */
  firstYearFinanceLower: number;
  /** Most negative (ROU_Fin - Liability) wedge across years 1..n (<= 0) */
  peakEquityWedge: number;
  /** Year in which peakEquityWedge occurs */
  peakEquityWedgeYear: number;

  // --- Lessee Ratio Impact Metrics (Finance vs. Operating) ---
  /** Annual EBITDA advantage of Finance over Operating (= +PMT) */
  year1EbitdaBoost: number;
  /** Annual EBIT advantage of Finance over Operating (= PMT - PV_0/n) */
  year1EbitBoost: number;
  /** Year-1 CFO advantage of Finance over Operating (= +Principal_1) */
  year1CfoBoost: number;

  // --- Classification Probe (PV / FV) ---
  pvToFvRatio: number;
  /** True when PV_0 / FV >= 90% ("substantially all of fair value" threshold) */
  meetsNinetyPctTest: boolean;

  // --- Lessor Metrics ---
  /** Upfront selling gain (or loss) for Finance lessor at t = 0: PV_0 - CV_0 */
  lessorUpfrontGain: number;
  /** Operating lessor annual straight-line depreciation: CV_0 / n */
  lessorOperatingAnnualDepr: number;
  /** Operating lessor annual net profit: PMT - CV_0 / n */
  lessorOperatingAnnualProfit: number;
  /** Operating lessor Year-1 ending Net PP&E */
  lessorOperatingYear1NetPpe: number;
  /** Total cumulative Finance lessor profit (Gain_0 + Sum Interest Revenue = n*PMT - CV_0) */
  lessorTotalFinanceProfit: number;
  /** Total cumulative Operating lessor profit (n * (PMT - CV_0/n) = n*PMT - CV_0) */
  lessorTotalOperatingProfit: number;

  /** Year-by-year schedule (Years 1..n) */
  schedule: LeaseScheduleRow[];
  /** Balance-sheet trajectory including commencement (Years 0..n) */
  balanceTrajectory: LeaseBalancePoint[];
}

export interface LeaseSensitivityGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

const RATE_EPS = 1e-8;
const ZERO_TOL = 1e-7;

function sanitize(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Exact Present Value of an ordinary annuity of `payment` over `term` periods
 * at discount rate `rate`, with an explicit analytic Taylor guard as r -> 0
 * so r = 0 converges smoothly to term * payment with zero NaN.
 */
export function computeOrdinaryAnnuityPv(
  payment: number,
  rate: number,
  term: number,
): number {
  const pmt = Math.max(0, sanitize(payment, DEFAULT_LEASE_ACCOUNTING_PARAMS.annualPayment));
  const r = Math.max(0, sanitize(rate, DEFAULT_LEASE_ACCOUNTING_PARAMS.discountRate));
  const n = Math.max(1, sanitize(term, DEFAULT_LEASE_ACCOUNTING_PARAMS.leaseTerm));

  if (r < RATE_EPS) {
    // Exact limit: (1 - (1 + r)^-n) / r = n - 0.5 * n * (n + 1) * r + O(r^2)
    return pmt * n * (1 - 0.5 * (n + 1) * r);
  }
  const annuityFactor = -Math.expm1(-n * Math.log1p(r)) / r;
  return pmt * annuityFactor;
}

/**
 * Closed-form Year-1 Finance vs. Operating expense front-loading gap as a
 * fraction of PMT:
 *   Gap_1(r, n) = (FinExp_1 - PMT) / PMT = a(r, n) / n - (1 + r)^(-n)
 * Matches the full amortization schedule identically at every integer n >= 2
 * and converges smoothly to 0 as r -> 0.
 */
export function computeYear1FrontLoadGapPct(rate: number, term: number): number {
  const r = Math.max(0, sanitize(rate, DEFAULT_LEASE_ACCOUNTING_PARAMS.discountRate));
  const n = Math.max(2, sanitize(term, DEFAULT_LEASE_ACCOUNTING_PARAMS.leaseTerm));

  if (r < RATE_EPS) {
    return Math.max(0, 0.5 * (n - 1) * r);
  }
  const pvFactor = -Math.expm1(-n * Math.log1p(r)) / r;
  const discFactor = Math.exp(-n * Math.log1p(r));
  return Math.max(0, pvFactor / n - discFactor);
}

export function computeLeaseAccounting(
  params: LeaseAccountingParams,
): LeaseAccountingOutput {
  const isLessor =
    Math.round(
      sanitize(params.perspectiveMode, DEFAULT_LEASE_ACCOUNTING_PARAMS.perspectiveMode),
    ) === 1;
  const annualPayment = Math.max(
    1,
    sanitize(params.annualPayment, DEFAULT_LEASE_ACCOUNTING_PARAMS.annualPayment),
  );
  const discountRate = clamp(
    sanitize(params.discountRate, DEFAULT_LEASE_ACCOUNTING_PARAMS.discountRate),
    0,
    1.0,
  );
  const leaseTerm = clamp(
    Math.round(sanitize(params.leaseTerm, DEFAULT_LEASE_ACCOUNTING_PARAMS.leaseTerm)),
    2,
    40,
  );
  const lessorCarryingValue = Math.max(
    0,
    sanitize(
      params.lessorCarryingValue,
      DEFAULT_LEASE_ACCOUNTING_PARAMS.lessorCarryingValue,
    ),
  );
  const assetFairValue = Math.max(
    1,
    sanitize(params.assetFairValue, DEFAULT_LEASE_ACCOUNTING_PARAMS.assetFairValue),
  );

  const initialPv = computeOrdinaryAnnuityPv(annualPayment, discountRate, leaseTerm);
  const totalUndiscountedPayments = annualPayment * leaseTerm;
  const financeAnnualRouAmort = initialPv / leaseTerm;
  const lessorOperatingAnnualDepr = lessorCarryingValue / leaseTerm;
  const lessorOperatingAnnualProfit = annualPayment - lessorOperatingAnnualDepr;
  const lessorUpfrontGain = initialPv - lessorCarryingValue;

  const schedule: LeaseScheduleRow[] = [];
  const balanceTrajectory: LeaseBalancePoint[] = [
    {
      year: 0,
      leaseLiability: initialPv,
      financeRouAsset: initialPv,
      operatingRouAsset: initialPv,
      rouLiabilityWedge: 0,
      lessorLeaseReceivable: initialPv,
      lessorOperatingNetPpe: lessorCarryingValue,
    },
  ];

  let begLiability = initialPv;
  let begFinanceRou = initialPv;
  let begOperatingRou = initialPv;
  let begLessorPpe = lessorCarryingValue;
  let cumFinanceExpense = 0;
  let cumOperatingExpense = 0;
  let totalInterestOverTerm = 0;
  let totalPrincipalOverTerm = 0;

  let peakEquityWedge = 0;
  let peakEquityWedgeYear = 1;
  let firstYearFinanceLower = leaseTerm;
  let foundFinanceLower = false;

  for (let year = 1; year <= leaseTerm; year++) {
    const isFinalYear = year === leaseTerm;
    const interestExpense = discountRate * begLiability;
    const principalReduction = isFinalYear
      ? begLiability
      : annualPayment - interestExpense;

    const rawEndLiability = isFinalYear ? 0 : begLiability - principalReduction;
    const endLiability = Math.abs(rawEndLiability) < ZERO_TOL ? 0 : rawEndLiability;

    const rawEndFinanceRou = isFinalYear ? 0 : begFinanceRou - financeAnnualRouAmort;
    const endFinanceRou = Math.abs(rawEndFinanceRou) < ZERO_TOL ? 0 : rawEndFinanceRou;

    const operatingRouAmort = principalReduction;
    const endOperatingRou = endLiability;

    const financeTotalExpense = interestExpense + financeAnnualRouAmort;
    const operatingTotalExpense = annualPayment;
    const pnlExpenseGap = financeTotalExpense - operatingTotalExpense;

    const rawWedge = endFinanceRou - endLiability;
    const rouLiabilityWedge = Math.abs(rawWedge) < ZERO_TOL ? 0 : rawWedge;

    const financeCfo = -interestExpense;
    const financeCff = -principalReduction;
    const operatingCfo = -annualPayment;
    const operatingCff = 0;
    const cfoBoostFinance = financeCfo - operatingCfo;

    cumFinanceExpense += financeTotalExpense;
    cumOperatingExpense += operatingTotalExpense;
    totalInterestOverTerm += interestExpense;
    totalPrincipalOverTerm += principalReduction;

    const rawEndLessorPpe = isFinalYear ? 0 : begLessorPpe - lessorOperatingAnnualDepr;
    const lessorOperatingEndPpe =
      Math.abs(rawEndLessorPpe) < ZERO_TOL ? 0 : rawEndLessorPpe;

    if (rouLiabilityWedge < peakEquityWedge - 1e-9) {
      peakEquityWedge = rouLiabilityWedge;
      peakEquityWedgeYear = year;
    }

    if (!foundFinanceLower && pnlExpenseGap < -1e-6) {
      firstYearFinanceLower = year;
      foundFinanceLower = true;
    }

    schedule.push({
      year,
      payment: annualPayment,
      begLiability,
      interestExpense,
      principalReduction,
      endLiability,
      begFinanceRou,
      financeRouAmort: financeAnnualRouAmort,
      endFinanceRou,
      financeTotalExpense,
      financeCfo,
      financeCff,
      begOperatingRou,
      operatingRouAmort,
      endOperatingRou,
      operatingTotalExpense,
      operatingCfo,
      operatingCff,
      pnlExpenseGap,
      rouLiabilityWedge,
      cfoBoostFinance,
      cumFinanceExpense,
      cumOperatingExpense,
      lessorFinanceInterestRevenue: interestExpense,
      lessorFinanceEndReceivable: endLiability,
      lessorOperatingRentalRevenue: annualPayment,
      lessorOperatingDepreciation: lessorOperatingAnnualDepr,
      lessorOperatingNetProfit: lessorOperatingAnnualProfit,
      lessorOperatingEndPpe,
    });

    balanceTrajectory.push({
      year,
      leaseLiability: endLiability,
      financeRouAsset: endFinanceRou,
      operatingRouAsset: endOperatingRou,
      rouLiabilityWedge,
      lessorLeaseReceivable: endLiability,
      lessorOperatingNetPpe: lessorOperatingEndPpe,
    });

    begLiability = endLiability;
    begFinanceRou = endFinanceRou;
    begOperatingRou = endOperatingRou;
    begLessorPpe = lessorOperatingEndPpe;
  }

  // Continuous crossover year where Finance Total Expense crosses below Operating PMT
  let crossoverYear = (leaseTerm + 1) / 2;
  if (discountRate >= RATE_EPS) {
    for (let i = 0; i < schedule.length - 1; i++) {
      const curr = schedule[i];
      const next = schedule[i + 1];
      if (!curr || !next) continue;
      if (curr.pnlExpenseGap >= 0 && next.pnlExpenseGap < 0) {
        const span = curr.pnlExpenseGap - next.pnlExpenseGap;
        crossoverYear = span > 1e-12 ? curr.year + curr.pnlExpenseGap / span : next.year;
        break;
      }
    }
  }

  const row1 = schedule[0];
  const year1Interest = row1?.interestExpense ?? 0;
  const year1Principal = row1?.principalReduction ?? 0;
  const year1EndLiability = row1?.endLiability ?? 0;
  const year1EndFinanceRou = row1?.endFinanceRou ?? 0;
  const year1FinanceTotalExpense = row1?.financeTotalExpense ?? annualPayment;
  const year1OperatingTotalExpense = row1?.operatingTotalExpense ?? annualPayment;
  const year1PnlFrontLoadGap = year1FinanceTotalExpense - year1OperatingTotalExpense;
  const year1PnlFrontLoadGapPct = year1PnlFrontLoadGap / annualPayment;
  const lessorOperatingYear1NetPpe = row1?.lessorOperatingEndPpe ?? 0;

  const pvToFvRatio = initialPv / assetFairValue;
  const meetsNinetyPctTest = pvToFvRatio >= 0.9 - 1e-9;

  return {
    isLessor,
    perspectiveLabel: isLessor ? 'Lessor' : 'Lessee',
    annualPayment,
    discountRate,
    leaseTerm,
    lessorCarryingValue,
    assetFairValue,
    initialPv,
    totalUndiscountedPayments,
    totalInterestOverTerm,
    totalPrincipalOverTerm,
    totalFinancePnlExpense: cumFinanceExpense,
    totalOperatingPnlExpense: cumOperatingExpense,
    financeAnnualRouAmort,
    year1Interest,
    year1Principal,
    year1EndLiability,
    year1EndFinanceRou,
    year1FinanceTotalExpense,
    year1OperatingTotalExpense,
    year1PnlFrontLoadGap,
    year1PnlFrontLoadGapPct,
    crossoverYear,
    firstYearFinanceLower,
    peakEquityWedge,
    peakEquityWedgeYear,
    year1EbitdaBoost: annualPayment,
    year1EbitBoost: annualPayment - financeAnnualRouAmort,
    year1CfoBoost: year1Principal,
    pvToFvRatio,
    meetsNinetyPctTest,
    lessorUpfrontGain,
    lessorOperatingAnnualDepr,
    lessorOperatingAnnualProfit,
    lessorOperatingYear1NetPpe,
    lessorTotalFinanceProfit: lessorUpfrontGain + totalInterestOverTerm,
    lessorTotalOperatingProfit: lessorOperatingAnnualProfit * leaseTerm,
    schedule,
    balanceTrajectory,
  };
}

/**
 * Generates a 2D SensitivityGrid2D-compatible surface over:
 * - X axis: Discount rate r in [0.005, max(0.20, params.discountRate)]
 * - Y axis: Lease term n in [2, max(15, params.leaseTerm)]
 * measuring Year-1 Finance vs. Operating P&L front-loading gap (% of PMT, decimal).
 */
export function computeLeaseSensitivityGrid(
  params: LeaseAccountingParams,
  gridSize = 26,
): LeaseSensitivityGrid {
  const nGrid = clamp(Math.round(sanitize(gridSize, 26)), 4, 60);
  const currentRate = clamp(
    sanitize(params.discountRate, DEFAULT_LEASE_ACCOUNTING_PARAMS.discountRate),
    0,
    1.0,
  );
  const currentTerm = clamp(
    Math.round(sanitize(params.leaseTerm, DEFAULT_LEASE_ACCOUNTING_PARAMS.leaseTerm)),
    2,
    40,
  );

  const xMin = 0.005;
  const xMax = Math.max(0.2, currentRate);
  const yMin = 2;
  const yMax = Math.max(15, currentTerm);

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < nGrid; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (nGrid - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (nGrid - 1));
  }

  let minVal = Infinity;
  let maxVal = -Infinity;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < nGrid; yIdx++) {
    const termVal = yValues[yIdx] ?? yMin;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < nGrid; xIdx++) {
      const rateVal = xValues[xIdx] ?? xMin;
      const gapPct = computeYear1FrontLoadGapPct(rateVal, termVal);
      if (Number.isFinite(gapPct)) {
        row.push(gapPct);
        if (gapPct < minVal) minVal = gapPct;
        if (gapPct > maxVal) maxVal = gapPct;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  const safeMin = Number.isFinite(minVal) ? minVal : 0;
  const safeMax = Number.isFinite(maxVal) ? Math.max(safeMin + 1e-4, maxVal) : 0.25;

  return {
    xValues,
    yValues,
    values,
    minVal: safeMin,
    clampedMaxVal: safeMax,
  };
}
