/**
 * CFA Level I (2027) — Volume 7: Derivatives, Learning Module 8:
 * Pricing and Valuation of Options.
 *
 * Pure TypeScript math engine (zero React/DOM imports) computing:
 * - European option Exercise Value (Eqs. 1–2)
 * - Observed Time Value decomposition (Eqs. 3–4)
 * - Moneyness classification (ITM / ATM / OTM)
 * - No-Arbitrage Lower & Upper Bounds (Eqs. 9–14) & violation detection
 * - Illustrative smooth pre-expiry valuation curve (BSM with discrete-rate
 *   alignment r_c = ln(1 + r) and continuous net carry q = i - c)
 * - 2D/3D (Spot × Time to Expiration) Time Value sensitivity surface
 */

export interface OptionBoundsParams {
  [key: string]: number;
  /** 0 = European Call, 1 = European Put */
  optionType: number;
  /** Current underlying spot price S_t */
  spotPrice: number;
  /** Exercise (strike) price X */
  exercisePrice: number;
  /** Time to expiration T - t in years */
  timeToExpiry: number;
  /** Annualized discrete risk-free rate r */
  riskFreeRate: number;
  /** Observed market option price (c_t or p_t) */
  observedPrice: number;
  /** Illustrative annualized volatility sigma for smooth pre-expiry curve */
  volatility: number;
  /** Continuous net income yield q = i - c (income yield minus storage cost rate) */
  netIncomeYield: number;
}

export const DEFAULT_OPTION_BOUNDS_PARAMS: OptionBoundsParams = {
  optionType: 1, // European Put (LM 8 Ex. 1–3 baseline)
  spotPrice: 950,
  exercisePrice: 1000,
  timeToExpiry: 0.5,
  riskFreeRate: 0.01,
  observedPrice: 50,
  volatility: 0.2,
  netIncomeYield: 0,
};

export type MoneynessStatus = 'ITM' | 'ATM' | 'OTM';
export type BoundViolationStatus = 'none' | 'below-lower' | 'above-upper';

export interface OptionBoundsCurvePoint {
  spot: number;
  lowerBound: number;
  upperBound: number;
  intrinsicValue: number;
  modelValue: number;
  modelTimeValue: number;
}

export interface OptionBoundsOutput {
  isPut: boolean;
  optionLabel: 'European Call' | 'European Put';
  spotPrice: number;
  exercisePrice: number;
  timeToExpiry: number;
  riskFreeRate: number;
  observedPrice: number;
  volatility: number;
  netIncomeYield: number;
  /** Present value of exercise price: X * (1 + r)^-(T - t) */
  pvExercisePrice: number;
  /** Exact CFA Level I exercise value (lower bound) */
  exerciseValue: number;
  /** Undiscounted intrinsic value: max(0, S_t - X) or max(0, X - S_t) */
  intrinsicValue: number;
  /** Observed time value: observedPrice - exerciseValue */
  observedTimeValue: number;
  /** No-arbitrage lower bound (= exerciseValue) */
  lowerBound: number;
  /** No-arbitrage upper bound (S_t for call, X for put) */
  upperBound: number;
  /** Whether observedPrice breaches no-arbitrage bounds */
  boundViolation: BoundViolationStatus;
  /** Signed violation amount (positive if breaching, 0 if valid) */
  boundViolationAmount: number;
  /** Moneyness classification based on S_t vs X */
  moneyness: MoneynessStatus;
  /** Signed moneyness: (S_t - X) for call, (X - S_t) for put */
  moneynessAmount: number;
  /** Illustrative BSM pre-expiry model value */
  modelValue: number;
  /** Illustrative BSM model time value: modelValue - exerciseValue */
  modelTimeValue: number;
  /** True when a deep-ITM European put's model price dips below undiscounted X - S_t */
  isDeepItmPutBelowIntrinsic: boolean;
  /** Spot domain min/max for primary 2D chart */
  spotDomainMin: number;
  spotDomainMax: number;
  /** Sampled curve across spot prices */
  spotCurve: OptionBoundsCurvePoint[];
}

export interface OptionBoundsSurfaceGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

const TAU_EPS = 1e-6;
const SIGMA_EPS = 1e-4;
const MIN_GROSS_RATE = 0.01;
const D_CLAMP = 40;

function sanitize(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Standard normal cumulative distribution function N(x) using
 * Abramowitz & Stegun (7.1.26) erfc rational approximation.
 * Guarantees N(x) + N(-x) === 1 to machine precision.
 */
export function normalCdf(x: number): number {
  if (!Number.isFinite(x)) return x > 0 ? 1 : 0;
  if (x <= -38) return 0;
  if (x >= 38) return 1;

  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    t *
    (0.254829592 +
      t *
        (-0.284496736 +
          t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erfcVal = poly * Math.exp(-z * z);
  const tail = 0.5 * erfcVal;
  return x >= 0 ? 1 - tail : tail;
}

/**
 * Illustrative Black–Scholes–Merton European option price with continuous
 * net carry q = i - c and discrete-rate alignment r_c = ln(1 + r) so that
 * put-call parity aligns strictly with X * (1 + r)^-(T - t).
 */
export function computeBsmPrice(
  spot: number,
  strike: number,
  timeToExpiry: number,
  discreteRate: number,
  volatility: number,
  netIncomeYield: number,
  isPut: boolean,
): number {
  const S = Math.max(0, sanitize(spot, 100));
  const X = Math.max(1e-6, sanitize(strike, 100));
  const tau = Math.max(0, sanitize(timeToExpiry, 0));
  const grossRate = Math.max(MIN_GROSS_RATE, 1 + sanitize(discreteRate, 0));
  const sigma = Math.max(0, sanitize(volatility, 0));
  const q = clamp(sanitize(netIncomeYield, 0), -0.5, 0.5);

  if (tau <= TAU_EPS) {
    return isPut ? Math.max(0, X - S) : Math.max(0, S - X);
  }

  const dfRate = Math.pow(grossRate, -tau);
  if (S <= 1e-6) {
    return isPut ? X * dfRate : 0;
  }

  const dfCarry = Math.exp(-q * tau);
  if (sigma <= SIGMA_EPS) {
    const detVal = isPut
      ? Math.max(0, X * dfRate - S * dfCarry)
      : Math.max(0, S * dfCarry - X * dfRate);
    return Number.isFinite(detVal) ? detVal : 0;
  }

  const rCont = Math.log(grossRate);
  const sigmaSqrtTau = sigma * Math.sqrt(tau);
  const d1Raw =
    (Math.log(S / X) + (rCont - q + 0.5 * sigma * sigma) * tau) / sigmaSqrtTau;
  const d1 = clamp(d1Raw, -D_CLAMP, D_CLAMP);
  const d2 = clamp(d1 - sigmaSqrtTau, -D_CLAMP, D_CLAMP);

  const rawPrice = isPut
    ? X * dfRate * normalCdf(-d2) - S * dfCarry * normalCdf(-d1)
    : S * dfCarry * normalCdf(d1) - X * dfRate * normalCdf(d2);

  if (!Number.isFinite(rawPrice)) return 0;
  return Math.max(0, rawPrice);
}

/**
 * Exact CFA Level I Exercise Value:
 * Call: max(0, S_t - X * (1 + r)^-(T - t))
 * Put:  max(0, X * (1 + r)^-(T - t) - S_t)
 */
export function computeExerciseValue(
  spot: number,
  pvExercisePrice: number,
  isPut: boolean,
): number {
  return isPut
    ? Math.max(0, pvExercisePrice - spot)
    : Math.max(0, spot - pvExercisePrice);
}

export function computeOptionBounds(params: OptionBoundsParams): OptionBoundsOutput {
  const isPut = Math.round(sanitize(params.optionType, DEFAULT_OPTION_BOUNDS_PARAMS.optionType)) === 1;
  const spotPrice = Math.max(
    1e-6,
    sanitize(params.spotPrice, DEFAULT_OPTION_BOUNDS_PARAMS.spotPrice),
  );
  const exercisePrice = Math.max(
    1e-6,
    sanitize(params.exercisePrice, DEFAULT_OPTION_BOUNDS_PARAMS.exercisePrice),
  );
  const timeToExpiry = Math.max(
    0,
    sanitize(params.timeToExpiry, DEFAULT_OPTION_BOUNDS_PARAMS.timeToExpiry),
  );
  const grossRate = Math.max(
    MIN_GROSS_RATE,
    1 + sanitize(params.riskFreeRate, DEFAULT_OPTION_BOUNDS_PARAMS.riskFreeRate),
  );
  const riskFreeRate = grossRate - 1;
  const observedPrice = Math.max(
    0,
    sanitize(params.observedPrice, DEFAULT_OPTION_BOUNDS_PARAMS.observedPrice),
  );
  const volatility = Math.max(
    0,
    sanitize(params.volatility, DEFAULT_OPTION_BOUNDS_PARAMS.volatility),
  );
  const netIncomeYield = clamp(
    sanitize(params.netIncomeYield, DEFAULT_OPTION_BOUNDS_PARAMS.netIncomeYield),
    -0.5,
    0.5,
  );

  const pvExercisePrice =
    timeToExpiry <= TAU_EPS
      ? exercisePrice
      : exercisePrice * Math.pow(grossRate, -timeToExpiry);

  const exerciseValue = computeExerciseValue(spotPrice, pvExercisePrice, isPut);
  const intrinsicValue = isPut
    ? Math.max(0, exercisePrice - spotPrice)
    : Math.max(0, spotPrice - exercisePrice);

  const lowerBound = exerciseValue;
  const upperBound = isPut ? exercisePrice : spotPrice;

  const observedTimeValue = observedPrice - exerciseValue;

  let boundViolation: BoundViolationStatus = 'none';
  let boundViolationAmount = 0;
  if (observedPrice < lowerBound - 1e-9) {
    boundViolation = 'below-lower';
    boundViolationAmount = lowerBound - observedPrice;
  } else if (observedPrice > upperBound + 1e-9) {
    boundViolation = 'above-upper';
    boundViolationAmount = observedPrice - upperBound;
  }

  const moneynessAmount = isPut
    ? exercisePrice - spotPrice
    : spotPrice - exercisePrice;
  const moneyness: MoneynessStatus =
    Math.abs(moneynessAmount) <= 1e-6
      ? 'ATM'
      : moneynessAmount > 0
        ? 'ITM'
        : 'OTM';

  const modelValue = computeBsmPrice(
    spotPrice,
    exercisePrice,
    timeToExpiry,
    riskFreeRate,
    volatility,
    netIncomeYield,
    isPut,
  );
  const modelTimeValue = modelValue - exerciseValue;

  const isDeepItmPutBelowIntrinsic =
    isPut &&
    intrinsicValue > 1e-6 &&
    modelValue < intrinsicValue - 1e-6 &&
    modelValue >= exerciseValue - 1e-6;

  // Build spot curve covering [0, spotDomainMax] with exact anchor knots at PV(X), X, and S_t
  const spotDomainMin = 0;
  const spotDomainMax = Math.max(exercisePrice * 1.6, spotPrice * 1.25, 10);
  const numSteps = 80;
  const spotSet = new Set<number>();
  for (let i = 0; i <= numSteps; i++) {
    spotSet.add(spotDomainMin + ((spotDomainMax - spotDomainMin) * i) / numSteps);
  }
  if (pvExercisePrice >= spotDomainMin && pvExercisePrice <= spotDomainMax) {
    spotSet.add(pvExercisePrice);
  }
  if (exercisePrice >= spotDomainMin && exercisePrice <= spotDomainMax) {
    spotSet.add(exercisePrice);
  }
  if (spotPrice >= spotDomainMin && spotPrice <= spotDomainMax) {
    spotSet.add(spotPrice);
  }

  const sortedSpots = Array.from(spotSet).sort((a, b) => a - b);
  const spotCurve: OptionBoundsCurvePoint[] = sortedSpots.map((s) => {
    const lb = computeExerciseValue(s, pvExercisePrice, isPut);
    const ub = isPut ? exercisePrice : s;
    const intr = isPut ? Math.max(0, exercisePrice - s) : Math.max(0, s - exercisePrice);
    const mv = computeBsmPrice(
      s,
      exercisePrice,
      timeToExpiry,
      riskFreeRate,
      volatility,
      netIncomeYield,
      isPut,
    );
    return {
      spot: s,
      lowerBound: lb,
      upperBound: ub,
      intrinsicValue: intr,
      modelValue: mv,
      modelTimeValue: mv - lb,
    };
  });

  return {
    isPut,
    optionLabel: isPut ? 'European Put' : 'European Call',
    spotPrice,
    exercisePrice,
    timeToExpiry,
    riskFreeRate,
    observedPrice,
    volatility,
    netIncomeYield,
    pvExercisePrice,
    exerciseValue,
    intrinsicValue,
    observedTimeValue,
    lowerBound,
    upperBound,
    boundViolation,
    boundViolationAmount,
    moneyness,
    moneynessAmount,
    modelValue,
    modelTimeValue,
    isDeepItmPutBelowIntrinsic,
    spotDomainMin,
    spotDomainMax,
    spotCurve,
  };
}

/**
 * Generates a 2D sensitivity surface over (Spot Price S_t × Time to Expiration T - t),
 * mapping illustrative Time Value (default) or Total Model Value for Heatmap2D & Surface3DCanvas.
 */
export function computeOptionBoundsGrid(
  params: OptionBoundsParams,
  gridSize = 26,
  metric: 'time-value' | 'total-value' = 'time-value',
): OptionBoundsSurfaceGrid {
  const n = Math.max(4, Math.min(60, Math.round(sanitize(gridSize, 26))));
  const isPut = Math.round(sanitize(params.optionType, DEFAULT_OPTION_BOUNDS_PARAMS.optionType)) === 1;
  const spotPrice = Math.max(
    1e-6,
    sanitize(params.spotPrice, DEFAULT_OPTION_BOUNDS_PARAMS.spotPrice),
  );
  const exercisePrice = Math.max(
    1e-6,
    sanitize(params.exercisePrice, DEFAULT_OPTION_BOUNDS_PARAMS.exercisePrice),
  );
  const timeToExpiry = Math.max(
    0,
    sanitize(params.timeToExpiry, DEFAULT_OPTION_BOUNDS_PARAMS.timeToExpiry),
  );
  const grossRate = Math.max(
    MIN_GROSS_RATE,
    1 + sanitize(params.riskFreeRate, DEFAULT_OPTION_BOUNDS_PARAMS.riskFreeRate),
  );
  const riskFreeRate = grossRate - 1;
  const volatility = Math.max(
    0,
    sanitize(params.volatility, DEFAULT_OPTION_BOUNDS_PARAMS.volatility),
  );
  const netIncomeYield = clamp(
    sanitize(params.netIncomeYield, DEFAULT_OPTION_BOUNDS_PARAMS.netIncomeYield),
    -0.5,
    0.5,
  );

  const xMin = Math.max(1, Math.min(exercisePrice * 0.4, spotPrice * 0.75));
  const xMax = Math.max(exercisePrice * 1.6, spotPrice * 1.25, xMin + 10);
  const yMin = 0;
  const yMax = Math.max(3.0, timeToExpiry);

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
    const tau = yValues[yIdx]!;
    const pvX = tau <= TAU_EPS ? exercisePrice : exercisePrice * Math.pow(grossRate, -tau);
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const s = xValues[xIdx]!;
      const mv = computeBsmPrice(
        s,
        exercisePrice,
        tau,
        riskFreeRate,
        volatility,
        netIncomeYield,
        isPut,
      );
      const ev = computeExerciseValue(s, pvX, isPut);
      const cellVal =
        metric === 'total-value' ? mv : Math.max(0, mv - ev);
      row.push(cellVal);
      if (cellVal < minVal) minVal = cellVal;
      if (cellVal > maxVal) maxVal = cellVal;
    }
    values.push(row);
  }

  const safeMin = Number.isFinite(minVal) ? minVal : 0;
  const safeMax = Number.isFinite(maxVal) ? Math.max(safeMin + 1e-3, maxVal) : 1;

  return {
    xValues,
    yValues,
    values,
    minVal: safeMin,
    clampedMaxVal: safeMax,
  };
}
