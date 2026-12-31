export interface TvmAmortizationPeParams {
  [key: string]: number;
  /** 0: Loan Amortization, 1: Justified P/E Hyperbola, 2: Zero-Coupon & Perpetuity */
  chartMode: number;
  /** Initial loan principal (PV₀) */
  principal: number;
  /** Annual nominal loan interest rate (decimal, e.g. 0.0525 for 5.25%) */
  loanAnnualRate: number;
  /** Loan term in years (integer 1–40) */
  termYears: number;
  /** Forward dividend payout ratio (Div_{t+1} / E_{t+1}, decimal) */
  payoutRatio: number;
  /** Equity required rate of return r (decimal) */
  requiredReturn: number;
  /** Sustainable dividend/earnings growth rate g (decimal) */
  growthRate: number;
  /** Observed market forward P/E ratio */
  marketForwardPe: number;
}

export const PE_MIN_SPREAD = 0.0025; // 25 bps convergence floor

export const DEFAULT_TVM_AMORTIZATION_PE_PARAMS: TvmAmortizationPeParams = {
  chartMode: 0,
  principal: 800000,
  loanAnnualRate: 0.0525,
  termYears: 30,
  payoutRatio: 0.7,
  requiredReturn: 0.09,
  growthRate: 0.045,
  marketForwardPe: 28,
};

export interface AmortizationRow {
  period: number;
  payment: number;
  interest: number;
  principalPaid: number;
  endingBalance: number;
}

export interface AnnualAmortizationRow {
  year: number;
  interest: number;
  principalPaid: number;
  totalPayment: number;
  endingBalance: number;
}

export interface LoanAmortizationResult {
  principal: number;
  annualRate: number;
  periodicRate: number;
  termYears: number;
  paymentsPerYear: number;
  totalPeriods: number;
  payment: number;
  totalPayments: number;
  totalInterest: number;
  interestShare: number;
  schedule: AmortizationRow[];
  annualSeries: AnnualAmortizationRow[];
}

export interface PeHyperbolaPoint {
  spread: number;
  justifiedForwardPe: number;
  justifiedTrailingPe: number;
}

export interface TvmSensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface JustifiedPeResult {
  payoutRatio: number;
  requiredReturn: number;
  effectiveGrowthRate: number;
  spread: number;
  spreadBps: number;
  marketForwardPe: number;
  justifiedForwardPe: number;
  justifiedTrailingPe: number;
  impliedRequiredReturn: number;
  impliedGrowthRate: number;
  valuationGapPct: number;
  isOvervalued: boolean;
  wasGrowthClamped: boolean;
  hyperbolaCurve: PeHyperbolaPoint[];
  heatmapGrid: TvmSensitivityGrid2D;
}

export interface ZeroCouponCurvePoint {
  years: number;
  pvNegativeYield: number;
  pvZeroYield: number;
  pvPositiveYield: number;
  pvActiveLoanRate: number;
}

export interface ZeroCouponPerpetuityResult {
  faceValue: number;
  exampleNegativeRate: number;
  exampleNegativePv: number;
  exampleNegativeImpliedRate: number;
  perpetuityPayment: number;
  perpetuityPeriodicRate: number;
  perpetuityPv: number;
  accretionCurve: ZeroCouponCurvePoint[];
}

export interface TvmAmortizationPeResult {
  loan: LoanAmortizationResult;
  pe: JustifiedPeResult;
  zeroAndPerpetuity: ZeroCouponPerpetuityResult;
  activeChartMode: 0 | 1 | 2;
}

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Fully amortizing fixed-rate loan schedule.
 * Guards r = 0 using the exact zero-interest limit PMT = PV₀ / t.
 */
export function computeLoanAmortization(
  principalInput: number,
  annualRateInput: number,
  termYearsInput: number,
  paymentsPerYearInput = 12,
): LoanAmortizationResult {
  const principal = Math.max(0, sanitizeFinite(principalInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.principal));
  const annualRate = Math.max(0, sanitizeFinite(annualRateInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.loanAnnualRate));
  const termYears = Math.max(1, Math.min(50, Math.round(sanitizeFinite(termYearsInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.termYears))));
  const paymentsPerYear = Math.max(1, Math.round(sanitizeFinite(paymentsPerYearInput, 12)));
  const totalPeriods = termYears * paymentsPerYear;
  const periodicRate = annualRate / paymentsPerYear;

  const payment =
    totalPeriods === 0
      ? 0
      : periodicRate === 0
        ? principal / totalPeriods
        : (periodicRate * principal) / (1 - Math.pow(1 + periodicRate, -totalPeriods));

  const schedule: AmortizationRow[] = [];
  const annualSeries: AnnualAmortizationRow[] = [];

  let balance = principal;
  let totalInterest = 0;
  let yearInterest = 0;
  let yearPrincipal = 0;

  for (let period = 1; period <= totalPeriods; period++) {
    const interest = balance * periodicRate;
    const rawPrincipalPaid = payment - interest;
    const isFinal = period === totalPeriods;
    const principalPaid = isFinal ? balance : Math.min(balance, rawPrincipalPaid);
    const periodPayment = isFinal ? interest + principalPaid : payment;
    balance = Math.max(0, isFinal ? 0 : balance - principalPaid);

    totalInterest += interest;
    yearInterest += interest;
    yearPrincipal += principalPaid;

    schedule.push({
      period,
      payment: periodPayment,
      interest,
      principalPaid,
      endingBalance: balance,
    });

    if (period % paymentsPerYear === 0) {
      annualSeries.push({
        year: period / paymentsPerYear,
        interest: yearInterest,
        principalPaid: yearPrincipal,
        totalPayment: yearInterest + yearPrincipal,
        endingBalance: balance,
      });
      yearInterest = 0;
      yearPrincipal = 0;
    }
  }

  const totalPayments = principal + totalInterest;
  const interestShare = totalPayments > 0 ? totalInterest / totalPayments : 0;

  return {
    principal,
    annualRate,
    periodicRate,
    termYears,
    paymentsPerYear,
    totalPeriods,
    payment,
    totalPayments,
    totalInterest,
    interestShare,
    schedule,
    annualSeries,
  };
}

/**
 * Present value of a level perpetuity: PV₀ = PMT / r.
 * Guarded for non-positive or non-finite rates (returns 0).
 */
export function computePerpetuityPv(pmtInput: number, rateInput: number): number {
  const pmt = sanitizeFinite(pmtInput, 0);
  const rate = sanitizeFinite(rateInput, 0);
  if (rate <= 0) return 0;
  return pmt / rate;
}

/**
 * Present value of a zero-coupon (discount) bond: PV₀ = FVₜ / (1 + r)ᵗ.
 * Supports negative yields strictly greater than -99%.
 */
export function computeZeroCouponPv(
  fvInput: number,
  rateInput: number,
  yearsInput: number,
): number {
  const fv = Math.max(0, sanitizeFinite(fvInput, 100));
  const rate = Math.max(-0.99, sanitizeFinite(rateInput, 0));
  const years = Math.max(0, sanitizeFinite(yearsInput, 1));
  return fv / Math.pow(1 + rate, years);
}

/**
 * Implied periodic return on a zero-coupon bond: r = (FVₜ / PV₀)^(1/t) - 1.
 * Supports negative yields when PV₀ > FVₜ.
 */
export function computeZeroCouponImpliedRate(
  pvInput: number,
  fvInput: number,
  yearsInput: number,
): number {
  const pv = sanitizeFinite(pvInput, 0);
  const fv = sanitizeFinite(fvInput, 0);
  const years = sanitizeFinite(yearsInput, 0);
  if (pv <= 0 || fv <= 0 || years <= 0) return 0;
  return Math.pow(fv / pv, 1 / years) - 1;
}

let cachedPeGrid: { key: string; grid: TvmSensitivityGrid2D } | null = null;

/**
 * Generates the (r, g) sensitivity grid for Forward Justified P/E.
 * Cells where r - g < PE_MIN_SPREAD are marked null (hatched forbidden region).
 */
export function computePeHeatmapGrid(
  payoutRatioInput: number,
  gridSize = 28,
): TvmSensitivityGrid2D {
  const payout = Math.max(0, Math.min(1, sanitizeFinite(payoutRatioInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.payoutRatio)));
  const n = Math.max(8, Math.round(gridSize));
  const cacheKey = `${payout}|${n}`;
  if (cachedPeGrid && cachedPeGrid.key === cacheKey) {
    return cachedPeGrid.grid;
  }

  const rMin = 0.04;
  const rMax = 0.18;
  const gMin = 0.0;
  const gMax = 0.12;

  const xValues: number[] = [];
  const yValues: number[] = [];

  for (let i = 0; i < n; i++) {
    xValues.push(rMin + ((rMax - rMin) * i) / (n - 1));
    yValues.push(gMin + ((gMax - gMin) * i) / (n - 1));
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const g = yValues[yIdx] ?? 0;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const r = xValues[xIdx] ?? 0;
      const spread = r - g;
      if (spread < PE_MIN_SPREAD) {
        row.push(null);
      } else {
        const pe = payout / spread;
        row.push(pe);
        if (pe < minVal) minVal = pe;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal)) minVal = 0;
  // Cap color scale ramp cleanly so the asymptotic spike doesn't crush mid-range contrast
  const clampedMaxVal = Math.max(minVal + 5, Math.min(60, payout / 0.01));

  const grid: TvmSensitivityGrid2D = {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
  cachedPeGrid = { key: cacheKey, grid };
  return grid;
}

/**
 * Gordon-growth Justified Forward & Trailing P/E, implied r, and implied g.
 * Enforces r - g >= PE_MIN_SPREAD (25 bps).
 */
export function computeJustifiedPe(
  payoutRatioInput: number,
  requiredReturnInput: number,
  growthRateInput: number,
  marketForwardPeInput: number,
): JustifiedPeResult {
  const payoutRatio = Math.max(
    0.01,
    Math.min(1, sanitizeFinite(payoutRatioInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.payoutRatio)),
  );
  const requiredReturn = Math.max(
    0.005,
    sanitizeFinite(requiredReturnInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.requiredReturn),
  );
  const rawGrowth = sanitizeFinite(growthRateInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.growthRate);
  const marketForwardPe = Math.max(
    0.5,
    sanitizeFinite(marketForwardPeInput, DEFAULT_TVM_AMORTIZATION_PE_PARAMS.marketForwardPe),
  );

  const maxAllowedGrowth = requiredReturn - PE_MIN_SPREAD;
  const effectiveGrowthRate = Math.min(rawGrowth, maxAllowedGrowth);
  const wasGrowthClamped = rawGrowth > maxAllowedGrowth + 1e-12;
  const spread = requiredReturn - effectiveGrowthRate;

  const justifiedForwardPe = payoutRatio / spread;
  const justifiedTrailingPe = (payoutRatio * (1 + effectiveGrowthRate)) / spread;

  // Invert forward P/E = payout / (r - g)
  const impliedRequiredReturn = payoutRatio / marketForwardPe + effectiveGrowthRate;
  const impliedGrowthRate = requiredReturn - payoutRatio / marketForwardPe;

  const valuationGapPct = (justifiedForwardPe - marketForwardPe) / marketForwardPe;
  const isOvervalued = justifiedForwardPe < marketForwardPe;

  // Smooth hyperbola across spread (r - g) from 1.0% to 14.0%
  const hyperbolaCurve: PeHyperbolaPoint[] = [];
  const curveSteps = 60;
  const sMin = 0.01;
  const sMax = 0.14;
  for (let i = 0; i <= curveSteps; i++) {
    const s = sMin + ((sMax - sMin) * i) / curveSteps;
    hyperbolaCurve.push({
      spread: s,
      justifiedForwardPe: payoutRatio / s,
      justifiedTrailingPe: (payoutRatio * (1 + effectiveGrowthRate)) / s,
    });
  }

  return {
    payoutRatio,
    requiredReturn,
    effectiveGrowthRate,
    spread,
    spreadBps: spread * 10000,
    marketForwardPe,
    justifiedForwardPe,
    justifiedTrailingPe,
    impliedRequiredReturn,
    impliedGrowthRate,
    valuationGapPct,
    isOvervalued,
    wasGrowthClamped,
    hyperbolaCurve,
    heatmapGrid: computePeHeatmapGrid(payoutRatio, 28),
  };
}

/**
 * Unified pure computation for Visualizer #4 (`qm-tvm-amortization-pe`).
 */
export function computeTvmAmortizationPe(
  params: TvmAmortizationPeParams,
): TvmAmortizationPeResult {
  const rawMode = Math.round(sanitizeFinite(params.chartMode, 0));
  const activeChartMode: 0 | 1 | 2 = rawMode === 1 ? 1 : rawMode === 2 ? 2 : 0;

  const loan = computeLoanAmortization(
    params.principal,
    params.loanAnnualRate,
    params.termYears,
    12,
  );

  const pe = computeJustifiedPe(
    params.payoutRatio,
    params.requiredReturn,
    params.growthRate,
    params.marketForwardPe,
  );

  const faceValue = 100;
  const exampleNegativeRate = -0.0005;
  const exampleNegativePv = computeZeroCouponPv(faceValue, exampleNegativeRate, 10);
  const exampleNegativeImpliedRate = computeZeroCouponImpliedRate(
    exampleNegativePv,
    faceValue,
    10,
  );

  const perpetuityPayment = 8.25;
  const perpetuityPeriodicRate = 0.0085;
  const perpetuityPv = computePerpetuityPv(perpetuityPayment, perpetuityPeriodicRate);

  const maxYears = Math.max(10, Math.min(40, loan.termYears));
  const accretionCurve: ZeroCouponCurvePoint[] = [];
  for (let y = 0; y <= maxYears; y++) {
    accretionCurve.push({
      years: y,
      pvNegativeYield: computeZeroCouponPv(faceValue, exampleNegativeRate, y),
      pvZeroYield: computeZeroCouponPv(faceValue, 0, y),
      pvPositiveYield: computeZeroCouponPv(faceValue, 0.03, y),
      pvActiveLoanRate: computeZeroCouponPv(faceValue, loan.annualRate, y),
    });
  }

  return {
    loan,
    pe,
    zeroAndPerpetuity: {
      faceValue,
      exampleNegativeRate,
      exampleNegativePv,
      exampleNegativeImpliedRate,
      perpetuityPayment,
      perpetuityPeriodicRate,
      perpetuityPv,
      accretionCurve,
    },
    activeChartMode,
  };
}
