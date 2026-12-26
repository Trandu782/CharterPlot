export interface BondCashflowParams {
  [key: string]: number;
  /** 0 = Amortization, 1 = TIPS, 2 = Convertible */
  mode: number;
  /** Face / principal notional (e.g., 300 for BRWA $300M, 1000 for convertible par) */
  principal: number;
  /** Annual stated coupon or loan interest rate as a decimal (e.g., 0.032 for 3.2%) */
  annualRate: number;
  /** Payments per year: 1 (annual), 2 (semiannual), 4 (quarterly), or 12 (monthly) */
  frequency: number;
  /** Term to maturity in years */
  maturityYears: number;
  /** Fraction of principal repaid as a balloon at maturity (0 = fully amortizing, 1 = bullet) */
  balloonShare: number;
  /** Periodic CPI inflation rate change per payment period (decimal; e.g., 0.00849) */
  cpiChange: number;
  /** Convertible bond conversion price per share (strictly > 0) */
  conversionPrice: number;
  /** Current underlying common share price */
  sharePrice: number;
  /** Option-free straight bond value floor */
  straightBondFloor: number;
}

export type BondCashflowMode = 0 | 1 | 2;
export type PaymentFrequency = 1 | 2 | 4 | 12;

export interface AmortizationPeriodRow {
  period: number;
  timeYears: number;
  beginningPrincipal: number;
  periodicPayment: number;
  interestPayment: number;
  scheduledPrincipalPayment: number;
  balloonPayment: number;
  principalPayment: number;
  totalPayment: number;
  endingPrincipal: number;
}

export interface AmortizationSummary {
  balloonAmount: number;
  pvBalloon: number;
  amortizedBase: number;
  periodicPayment: number;
  finalPayment: number;
  totalInterest: number;
  totalPrincipal: number;
  totalPayments: number;
  averageLifeYears: number;
  schedule: AmortizationPeriodRow[];
}

export interface AmortizationResult {
  principal: number;
  annualRate: number;
  periodicRate: number;
  frequency: PaymentFrequency;
  maturityYears: number;
  totalPeriods: number;
  balloonShare: number;
  active: AmortizationSummary;
  bullet: AmortizationSummary;
  fullyAmortizing: AmortizationSummary;
}

export interface TipsPeriodRow {
  period: number;
  timeYears: number;
  cpiIndex: number;
  cumulativeInflation: number;
  nominalPrincipal: number;
  adjustedPrincipal: number;
  nominalInterest: number;
  periodicInterest: number;
  principalPaid: number;
  totalCashFlow: number;
  deflationFloorApplied: boolean;
}

export interface TipsResult {
  principal: number;
  annualRate: number;
  frequency: PaymentFrequency;
  maturityYears: number;
  totalPeriods: number;
  periodicCpiChange: number;
  firstPeriodInflationAdjustment: number;
  firstPeriodAdjustedPrincipal: number;
  firstPeriodInterest: number;
  nominalPeriodicInterest: number;
  maturityAdjustedPrincipal: number;
  maturityPrincipalPaid: number;
  deflationFloorActive: boolean;
  deflationProtectionAmount: number;
  totalTipsInterest: number;
  totalNominalInterest: number;
  schedule: TipsPeriodRow[];
}

export interface ConvertibleCurvePoint {
  sharePrice: number;
  conversionValue: number;
  straightFloor: number;
  intrinsicMax: number;
  convertibleValue: number;
  optionTimeValue: number;
}

export interface ConvertibleResult {
  parValue: number;
  conversionPrice: number;
  sharePrice: number;
  straightFloor: number;
  conversionRatio: number;
  conversionValue: number;
  paritySharePrice: number;
  crossoverSharePrice: number;
  intrinsicFloorMax: number;
  estimatedConvertibleValue: number;
  optionTimeValue: number;
  conversionPremiumDollar: number;
  conversionPremiumPct: number;
  investmentPremiumDollar: number;
  investmentPremiumPct: number;
  isAboveParity: boolean;
  isInTheMoneyVsFloor: boolean;
  curvePoints: ConvertibleCurvePoint[];
}

export interface BondCashflowOutput {
  mode: BondCashflowMode;
  principal: number;
  annualRate: number;
  periodicRate: number;
  frequency: PaymentFrequency;
  maturityYears: number;
  totalPeriods: number;
  amortization: AmortizationResult;
  tips: TipsResult;
  convertible: ConvertibleResult;
}

export const DEFAULT_BOND_CASHFLOW_PARAMS: BondCashflowParams = {
  mode: 0,
  principal: 300,
  annualRate: 0.032,
  frequency: 2,
  maturityYears: 5,
  balloonShare: 0.5,
  cpiChange: 0.00849,
  conversionPrice: 42,
  sharePrice: 35,
  straightBondFloor: 920,
};

function sanitizeNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeCashflowMode(mode: number): BondCashflowMode {
  const clean = Math.round(sanitizeNumber(mode, 0));
  if (clean <= 0) return 0;
  if (clean === 1) return 1;
  return 2;
}

export function normalizePaymentFrequency(frequency: number): PaymentFrequency {
  const clean = sanitizeNumber(frequency, 2);
  if (clean <= 1.5) return 1;
  if (clean <= 3) return 2;
  if (clean <= 8) return 4;
  return 12;
}

/**
 * Abramowitz & Stegun approximation for the standard normal CDF.
 * Max absolute error < 7.5e-8; deterministic and dependency-free.
 */
function standardNormalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp(-0.5 * x * x);
  const poly =
    t *
    (0.31938153 +
      t *
        (-0.356563782 +
          t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const cdf = 1 - d * poly;
  return x >= 0 ? cdf : 1 - cdf;
}

/**
 * Computes a smooth, strictly convex call option value over conversion value
 * with effective strike equal to the straight bond floor. Used purely to draw
 * the illustrative convertible bond value envelope above max(straightFloor, CV).
 */
function embeddedCallTimeValue(
  conversionValue: number,
  straightFloor: number,
  volSqrtT: number,
): { convertibleValue: number; timeValue: number } {
  const intrinsic = Math.max(straightFloor, conversionValue);
  if (conversionValue <= 0 || straightFloor <= 0 || volSqrtT <= 0) {
    return { convertibleValue: intrinsic, timeValue: 0 };
  }
  const d1 =
    (Math.log(conversionValue / straightFloor) + 0.5 * volSqrtT * volSqrtT) /
    volSqrtT;
  const d2 = d1 - volSqrtT;
  const callValue =
    conversionValue * standardNormalCdf(d1) -
    straightFloor * standardNormalCdf(d2);
  const convertibleValue = Math.max(intrinsic, straightFloor + callValue);
  return {
    convertibleValue,
    timeValue: Math.max(0, convertibleValue - intrinsic),
  };
}

function buildAmortizationSummary(
  principal: number,
  annualRate: number,
  frequency: PaymentFrequency,
  totalPeriods: number,
  balloonShare: number,
): AmortizationSummary {
  const r = Math.max(0, annualRate / frequency);
  const b = clamp(balloonShare, 0, 1);
  const balloonAmount = principal * b;

  let pvBalloon = balloonAmount;
  let amortizedBase = principal - balloonAmount;
  let periodicPayment = 0;

  if (r > 1e-12) {
    const discountFactor = Math.pow(1 + r, totalPeriods);
    const annuityDenom = 1 - Math.pow(1 + r, -totalPeriods);
    pvBalloon = balloonAmount / discountFactor;
    amortizedBase = Math.max(0, principal - pvBalloon);
    periodicPayment = annuityDenom > 0 ? (r * amortizedBase) / annuityDenom : 0;
  } else {
    // Zero-rate guard: principal amortizes evenly with zero interest
    pvBalloon = balloonAmount;
    amortizedBase = Math.max(0, principal - balloonAmount);
    periodicPayment = amortizedBase / totalPeriods;
  }

  const schedule: AmortizationPeriodRow[] = [];
  let balance = principal;
  let totalInterest = 0;
  let totalPrincipal = 0;
  let weightedPrincipalTime = 0;

  for (let period = 1; period <= totalPeriods; period++) {
    const isFinal = period === totalPeriods;
    const beginningPrincipal = balance;
    const interestPayment = beginningPrincipal * r;

    let scheduledPrincipalPayment: number;
    let balloonPayment = 0;
    let endingPrincipal: number;

    if (isFinal) {
      balloonPayment = Math.min(beginningPrincipal, balloonAmount);
      scheduledPrincipalPayment = Math.max(0, beginningPrincipal - balloonPayment);
      endingPrincipal = 0;
    } else if (b >= 1 - 1e-12) {
      // Exact bullet structure: zero interim principal repayment
      scheduledPrincipalPayment = 0;
      endingPrincipal = beginningPrincipal;
    } else {
      scheduledPrincipalPayment = clamp(
        periodicPayment - interestPayment,
        0,
        Math.max(0, beginningPrincipal - balloonAmount),
      );
      endingPrincipal = Math.max(0, beginningPrincipal - scheduledPrincipalPayment);
    }

    const principalPayment = scheduledPrincipalPayment + balloonPayment;
    const totalPayment = interestPayment + principalPayment;
    const timeYears = period / frequency;

    totalInterest += interestPayment;
    totalPrincipal += principalPayment;
    weightedPrincipalTime += principalPayment * timeYears;

    schedule.push({
      period,
      timeYears,
      beginningPrincipal,
      periodicPayment: isFinal ? interestPayment + scheduledPrincipalPayment : totalPayment,
      interestPayment,
      scheduledPrincipalPayment,
      balloonPayment,
      principalPayment,
      totalPayment,
      endingPrincipal,
    });

    balance = endingPrincipal;
  }

  const finalPayment = schedule[schedule.length - 1]?.totalPayment ?? 0;
  const averageLifeYears = totalPrincipal > 0 ? weightedPrincipalTime / totalPrincipal : 0;

  return {
    balloonAmount,
    pvBalloon,
    amortizedBase,
    periodicPayment,
    finalPayment,
    totalInterest,
    totalPrincipal,
    totalPayments: totalInterest + totalPrincipal,
    averageLifeYears,
    schedule,
  };
}

/**
 * Computes exact single-period TIPS adjustment from starting and ending CPI levels.
 * Matches CFA Level I Volume 6, LM 2 Example 2.
 */
export function computeTipsFromCpiLevels(
  principal: number,
  annualCouponRate: number,
  frequency: PaymentFrequency,
  cpiStart: number,
  cpiEnd: number,
): {
  inflationAdjustment: number;
  adjustedPrincipal: number;
  periodicInterest: number;
} {
  const safePrincipal = Math.max(0, sanitizeNumber(principal, 0));
  const safeRate = Math.max(0, sanitizeNumber(annualCouponRate, 0));
  const safeStart = Math.max(1e-6, sanitizeNumber(cpiStart, 1));
  const safeEnd = Math.max(0, sanitizeNumber(cpiEnd, safeStart));

  const inflationAdjustment = (safeEnd - safeStart) / safeStart;
  const adjustedPrincipal = Math.max(0, safePrincipal * (1 + inflationAdjustment));
  const periodicInterest = (safeRate * adjustedPrincipal) / frequency;

  return {
    inflationAdjustment,
    adjustedPrincipal,
    periodicInterest,
  };
}

function buildTipsResult(
  principal: number,
  annualRate: number,
  frequency: PaymentFrequency,
  maturityYears: number,
  totalPeriods: number,
  cpiChange: number,
): TipsResult {
  const safeCpiChange = clamp(sanitizeNumber(cpiChange, 0), -0.5, 0.5);
  const growthFactor = Math.max(0.01, 1 + safeCpiChange);
  const nominalPeriodicInterest = (annualRate * principal) / frequency;

  const schedule: TipsPeriodRow[] = [];
  let totalTipsInterest = 0;
  let totalNominalInterest = 0;

  for (let period = 1; period <= totalPeriods; period++) {
    const cpiIndex = 100 * Math.pow(growthFactor, period);
    const cumulativeInflation = cpiIndex / 100 - 1;
    const adjustedPrincipal = principal * Math.pow(growthFactor, period);
    const periodicInterest = (annualRate * adjustedPrincipal) / frequency;
    const isFinal = period === totalPeriods;
    const deflationFloorApplied = isFinal && adjustedPrincipal < principal;
    const principalPaid = isFinal ? Math.max(principal, adjustedPrincipal) : 0;

    totalTipsInterest += periodicInterest;
    totalNominalInterest += nominalPeriodicInterest;

    schedule.push({
      period,
      timeYears: period / frequency,
      cpiIndex,
      cumulativeInflation,
      nominalPrincipal: principal,
      adjustedPrincipal,
      nominalInterest: nominalPeriodicInterest,
      periodicInterest,
      principalPaid,
      totalCashFlow: periodicInterest + principalPaid,
      deflationFloorApplied,
    });
  }

  const first = schedule[0];
  const last = schedule[schedule.length - 1];
  const maturityAdjustedPrincipal = last?.adjustedPrincipal ?? principal;
  const maturityPrincipalPaid = last?.principalPaid ?? principal;
  const deflationFloorActive = maturityAdjustedPrincipal < principal - 1e-6;
  const deflationProtectionAmount = Math.max(
    0,
    maturityPrincipalPaid - maturityAdjustedPrincipal,
  );

  return {
    principal,
    annualRate,
    frequency,
    maturityYears,
    totalPeriods,
    periodicCpiChange: safeCpiChange,
    firstPeriodInflationAdjustment: first?.cumulativeInflation ?? safeCpiChange,
    firstPeriodAdjustedPrincipal: first?.adjustedPrincipal ?? principal,
    firstPeriodInterest: first?.periodicInterest ?? nominalPeriodicInterest,
    nominalPeriodicInterest,
    maturityAdjustedPrincipal,
    maturityPrincipalPaid,
    deflationFloorActive,
    deflationProtectionAmount,
    totalTipsInterest,
    totalNominalInterest,
    schedule,
  };
}

function buildConvertibleResult(
  parValue: number,
  conversionPrice: number,
  sharePrice: number,
  straightBondFloor: number,
  maturityYears: number,
): ConvertibleResult {
  const safePar = Math.max(1e-6, sanitizeNumber(parValue, 1000));
  const safeConvPrice = Math.max(0.01, sanitizeNumber(conversionPrice, 42));
  const safeSharePrice = Math.max(0, sanitizeNumber(sharePrice, 35));
  const safeStraightFloor = Math.max(0, sanitizeNumber(straightBondFloor, 920));

  const conversionRatio = safePar / safeConvPrice;
  const conversionValue = conversionRatio * safeSharePrice;
  const paritySharePrice = safeConvPrice;
  const crossoverSharePrice =
    conversionRatio > 0 ? safeStraightFloor / conversionRatio : safeConvPrice;
  const intrinsicFloorMax = Math.max(safeStraightFloor, conversionValue);

  // Illustrative option volatility scaled modestly by sqrt(T), clamped cleanly
  const volSqrtT = clamp(0.11 * Math.sqrt(Math.max(1, maturityYears)), 0.14, 0.34);
  const { convertibleValue: estimatedConvertibleValue, timeValue: optionTimeValue } =
    embeddedCallTimeValue(conversionValue, safeStraightFloor, volSqrtT);

  const conversionPremiumDollar = estimatedConvertibleValue - conversionValue;
  const conversionPremiumPct =
    conversionValue > 0 ? conversionPremiumDollar / conversionValue : 0;
  const investmentPremiumDollar = estimatedConvertibleValue - safeStraightFloor;
  const investmentPremiumPct =
    safeStraightFloor > 0 ? investmentPremiumDollar / safeStraightFloor : 0;

  const maxChartShare = Math.max(
    safeConvPrice * 2.1,
    safeSharePrice * 1.4,
    crossoverSharePrice * 1.6,
    60,
  );
  const steps = 72;
  const curvePoints: ConvertibleCurvePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const s = (maxChartShare * i) / steps;
    const cv = conversionRatio * s;
    const intrinsic = Math.max(safeStraightFloor, cv);
    const { convertibleValue, timeValue } = embeddedCallTimeValue(
      cv,
      safeStraightFloor,
      volSqrtT,
    );
    curvePoints.push({
      sharePrice: s,
      conversionValue: cv,
      straightFloor: safeStraightFloor,
      intrinsicMax: intrinsic,
      convertibleValue,
      optionTimeValue: timeValue,
    });
  }

  return {
    parValue: safePar,
    conversionPrice: safeConvPrice,
    sharePrice: safeSharePrice,
    straightFloor: safeStraightFloor,
    conversionRatio,
    conversionValue,
    paritySharePrice,
    crossoverSharePrice,
    intrinsicFloorMax,
    estimatedConvertibleValue,
    optionTimeValue,
    conversionPremiumDollar,
    conversionPremiumPct,
    investmentPremiumDollar,
    investmentPremiumPct,
    isAboveParity: safeSharePrice >= paritySharePrice - 1e-9,
    isInTheMoneyVsFloor: conversionValue >= safeStraightFloor - 1e-9,
    curvePoints,
  };
}

/**
 * Pure, deterministic analytics engine for CFA Level I Volume 6, LM 2:
 * Bullet vs. Partially Amortizing (Balloon) vs. Fully Amortizing bonds,
 * TIPS inflation-indexed cash flows with maturity deflation floor, and
 * convertible bond conversion ratio, parity, straight floor, and convex envelope.
 */
export function computeBondCashflowStructures(
  params: BondCashflowParams,
): BondCashflowOutput {
  const mode = normalizeCashflowMode(params.mode);
  const principal = Math.max(
    1,
    sanitizeNumber(params.principal, DEFAULT_BOND_CASHFLOW_PARAMS.principal),
  );
  const annualRate = Math.max(
    0,
    sanitizeNumber(params.annualRate, DEFAULT_BOND_CASHFLOW_PARAMS.annualRate),
  );
  const frequency = normalizePaymentFrequency(params.frequency);
  const maturityYears = clamp(
    sanitizeNumber(params.maturityYears, DEFAULT_BOND_CASHFLOW_PARAMS.maturityYears),
    1,
    50,
  );
  const totalPeriods = Math.max(1, Math.round(maturityYears * frequency));
  const balloonShare = clamp(
    sanitizeNumber(params.balloonShare, DEFAULT_BOND_CASHFLOW_PARAMS.balloonShare),
    0,
    1,
  );
  const cpiChange = sanitizeNumber(
    params.cpiChange,
    DEFAULT_BOND_CASHFLOW_PARAMS.cpiChange,
  );
  const conversionPrice = sanitizeNumber(
    params.conversionPrice,
    DEFAULT_BOND_CASHFLOW_PARAMS.conversionPrice,
  );
  const sharePrice = sanitizeNumber(
    params.sharePrice,
    DEFAULT_BOND_CASHFLOW_PARAMS.sharePrice,
  );
  const straightBondFloor = sanitizeNumber(
    params.straightBondFloor,
    DEFAULT_BOND_CASHFLOW_PARAMS.straightBondFloor,
  );

  const active = buildAmortizationSummary(
    principal,
    annualRate,
    frequency,
    totalPeriods,
    balloonShare,
  );
  const bullet = buildAmortizationSummary(
    principal,
    annualRate,
    frequency,
    totalPeriods,
    1,
  );
  const fullyAmortizing = buildAmortizationSummary(
    principal,
    annualRate,
    frequency,
    totalPeriods,
    0,
  );

  const amortization: AmortizationResult = {
    principal,
    annualRate,
    periodicRate: annualRate / frequency,
    frequency,
    maturityYears,
    totalPeriods,
    balloonShare,
    active,
    bullet,
    fullyAmortizing,
  };

  const tips = buildTipsResult(
    principal,
    annualRate,
    frequency,
    maturityYears,
    totalPeriods,
    cpiChange,
  );

  const convertible = buildConvertibleResult(
    principal,
    conversionPrice,
    sharePrice,
    straightBondFloor,
    maturityYears,
  );

  return {
    mode,
    principal,
    annualRate,
    periodicRate: annualRate / frequency,
    frequency,
    maturityYears,
    totalPeriods,
    amortization,
    tips,
    convertible,
  };
}
