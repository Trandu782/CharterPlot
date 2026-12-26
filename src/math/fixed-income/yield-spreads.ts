/**
 * Pure TypeScript math engine for CFA Level I (2027) Volume 6, Learning Module 7:
 * Yield and Yield Spread Measures for Fixed-Rate Bonds
 * (Interpolated G-Spread, I-Spread, Zero-Volatility Z-Spread, and OAS).
 *
 * Zero React/DOM imports; deterministic; safe for Node (Vitest) and Web Workers.
 */

export interface YieldSpreadsParams {
  [key: string]: number;
  /** 0 = Spot Curve & Z-Spread / OAS, 1 = Interpolated G-Spread */
  mode: number;
  /** Bond market price per 100 par (PV) */
  marketPrice: number;
  /** Annual coupon rate as decimal (e.g., 0.0225 for 2.25%) */
  couponRate: number;
  /** Time to maturity in years (T) */
  maturityYears: number;
  /** Coupon payments per year (1 = annual, 2 = semiannual) */
  frequency: number;
  /** Benchmark spot rate anchor at first tenor (z_1) as decimal */
  spotBase1Y: number;
  /** Spot curve slope (z_N - z_1) as decimal */
  spotSlope: number;
  /** Maturity-matched interest rate swap rate as decimal (for I-spread) */
  swapRate: number;
  /** Embedded option value in bps/yr (positive for callable, negative for putable) */
  optionCostBps: number;
  /** Short benchmark maturity tenor (T_1, years) for linear G-spread interpolation */
  benchShortTenor: number;
  /** Long benchmark maturity tenor (T_2, years) for linear G-spread interpolation */
  benchLongTenor: number;
  /** Short benchmark government yield (r_{T1}, decimal) */
  benchShortYield: number;
  /** Long benchmark government yield (r_{T2}, decimal) */
  benchLongYield: number;
}

export interface SpotCurvePoint {
  period: number;
  year: number;
  spotRate: number;
  shiftedRate: number;
  cashFlow: number;
  pvCashFlow: number;
}

export interface InterpolatedGSpreadInput {
  ytm: number;
  targetMaturity: number;
  shortTenor: number;
  longTenor: number;
  shortYield: number;
  longYield: number;
}

export interface InterpolatedGSpreadResult {
  targetMaturity: number;
  shortTenor: number;
  longTenor: number;
  shortYield: number;
  longYield: number;
  weightShort: number;
  weightLong: number;
  interpolatedBenchmarkYield: number;
  gSpread: number;
  gSpreadBps: number;
}

export interface YieldSpreadsOutput {
  mode: 0 | 1;
  marketPrice: number;
  couponRate: number;
  maturityYears: number;
  frequency: 1 | 2;
  ytm: number;
  benchmarkYield: number;
  swapRate: number;
  gSpread: number;
  gSpreadBps: number;
  iSpread: number;
  iSpreadBps: number;
  zSpread: number;
  zSpreadBps: number;
  optionCostBps: number;
  optionCost: number;
  oas: number;
  oasBps: number;
  zMinusGBps: number;
  spotRates: number[];
  spotCurve: SpotCurvePoint[];
  interpolated: InterpolatedGSpreadResult;
  reconstructedPrice: number;
  curveShapeLabel: 'Upward-sloping' | 'Flat' | 'Inverted';
}

export interface YieldSpreadsGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export const PAR_VALUE = 100;
export const MIN_DISCOUNT_BASE = 0.01;

/**
 * Default parameters calibrated to CFA L1 V6 LM 7 Practice Problems 2–4 (QWE 3Y 2.25% annual bond).
 * Benchmark interpolation defaults bracket T = 3 cleanly (2Y to 5Y) so toggling modes is seamless.
 */
export const DEFAULT_YIELD_SPREADS_PARAMS: YieldSpreadsParams = {
  mode: 0,
  marketPrice: 98.7,
  couponRate: 0.0225,
  maturityYears: 3,
  frequency: 1,
  spotBase1Y: 0.00899,
  spotSlope: 0.01005,
  swapRate: 0.0184,
  optionCostBps: 0,
  benchShortTenor: 2,
  benchLongTenor: 5,
  benchShortYield: 0.0126,
  benchLongYield: 0.022,
};

function finiteOr(value: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizeFrequency(frequency?: number): 1 | 2 {
  const f = finiteOr(frequency ?? 1, 1);
  return Math.round(f) >= 2 ? 2 : 1;
}

function sanitizeMaturityYears(maturityYears: number): number {
  const raw = finiteOr(maturityYears, DEFAULT_YIELD_SPREADS_PARAMS.maturityYears);
  return Math.max(1, Math.min(50, Math.round(raw)));
}

/**
 * Builds an N-period annualized spot rate array from base spot rate z_1 and total slope (z_N - z_1).
 * For N = 1, returns [z_1]. For flat curve (slope = 0), every period equals z_1 identically.
 */
export function buildBenchmarkSpotCurve(
  spotBase1Y: number,
  spotSlope: number,
  maturityYears: number,
  frequency: 1 | 2 = 1,
): number[] {
  const z1 = finiteOr(spotBase1Y, DEFAULT_YIELD_SPREADS_PARAMS.spotBase1Y);
  const slope = finiteOr(spotSlope, DEFAULT_YIELD_SPREADS_PARAMS.spotSlope);
  const years = sanitizeMaturityYears(maturityYears);
  const totalPeriods = Math.max(1, years * frequency);

  if (totalPeriods === 1) {
    return [z1];
  }

  const rates: number[] = new Array(totalPeriods);
  for (let i = 0; i < totalPeriods; i++) {
    const frac = i / (totalPeriods - 1);
    rates[i] = z1 + slope * frac;
  }
  return rates;
}

/**
 * Prices a fixed-rate bond given an explicit per-period annualized spot curve and constant Z-spread.
 * Returns NaN if any period violates the discounting domain guard:
 *   1 + z_t + Z <= 0.01 or 1 + (z_t + Z) / m <= 0.01.
 */
export function priceBondWithSpotAndZSpread(
  spotRates: readonly number[],
  couponRate: number,
  zSpread: number,
  frequency = 1,
  parValue = PAR_VALUE,
): number {
  if (!Array.isArray(spotRates) || spotRates.length === 0) {
    return Number.NaN;
  }
  const m = sanitizeFrequency(frequency);
  const c = finiteOr(couponRate, 0);
  const z = finiteOr(zSpread, Number.NaN);
  const fv = finiteOr(parValue, PAR_VALUE);
  if (!Number.isFinite(z) || fv <= 0) {
    return Number.NaN;
  }

  const pmt = (c * fv) / m;
  const n = spotRates.length;
  let pv = 0;

  for (let i = 0; i < n; i++) {
    const spot = spotRates[i];
    if (typeof spot !== 'number' || !Number.isFinite(spot)) {
      return Number.NaN;
    }
    const annualBase = 1 + spot + z;
    const periodicBase = 1 + (spot + z) / m;
    if (annualBase < MIN_DISCOUNT_BASE || periodicBase < MIN_DISCOUNT_BASE) {
      return Number.NaN;
    }
    const cf = i === n - 1 ? pmt + fv : pmt;
    pv += cf / Math.pow(periodicBase, i + 1);
  }

  return Number.isFinite(pv) ? pv : Number.NaN;
}

/**
 * Internal helper computing bond price and derivative dP/dZ simultaneously for Newton steps.
 */
function priceAndDerivativeWithSpotAndZ(
  spotRates: readonly number[],
  couponRate: number,
  zSpread: number,
  m: 1 | 2,
  parValue: number,
): { price: number; dPriceDZ: number } {
  const pmt = (couponRate * parValue) / m;
  const n = spotRates.length;
  let price = 0;
  let dPriceDZ = 0;

  for (let i = 0; i < n; i++) {
    const spot = spotRates[i] ?? 0;
    const period = i + 1;
    const periodicBase = 1 + (spot + zSpread) / m;
    const annualBase = 1 + spot + zSpread;
    if (annualBase < MIN_DISCOUNT_BASE || periodicBase < MIN_DISCOUNT_BASE) {
      return { price: Number.NaN, dPriceDZ: Number.NaN };
    }
    const cf = i === n - 1 ? pmt + parValue : pmt;
    const df = Math.pow(periodicBase, period);
    const pvTerm = cf / df;
    price += pvTerm;
    dPriceDZ -= (period * pvTerm) / (m * periodicBase);
  }

  return { price, dPriceDZ };
}

/**
 * Solves for the constant annualized Z-spread Z (decimal) such that
 * priceBondWithSpotAndZSpread(spotRates, couponRate, Z, frequency, parValue) === marketPrice.
 * Uses safeguarded Newton-Raphson + bisection with explicit guard 1 + z_t + Z >= 0.01.
 */
export function solveZSpread(
  marketPrice: number,
  spotRates: readonly number[],
  couponRate: number,
  frequency = 1,
  parValue = PAR_VALUE,
): number {
  if (!Array.isArray(spotRates) || spotRates.length === 0) {
    return 0;
  }
  const m = sanitizeFrequency(frequency);
  const pvTarget = finiteOr(marketPrice, Number.NaN);
  const c = Math.max(0, finiteOr(couponRate, 0));
  const fv = finiteOr(parValue, PAR_VALUE);
  if (!Number.isFinite(pvTarget) || pvTarget <= 0 || fv <= 0) {
    return 0;
  }

  let minSpot = Number.POSITIVE_INFINITY;
  let maxSpot = Number.NEGATIVE_INFINITY;
  for (const s of spotRates) {
    if (typeof s !== 'number' || !Number.isFinite(s)) {
      return 0;
    }
    if (s < minSpot) minSpot = s;
    if (s > maxSpot) maxSpot = s;
  }

  // Enforce 1 + z_t + Z >= MIN_DISCOUNT_BASE and 1 + (z_t + Z)/m >= MIN_DISCOUNT_BASE for all t
  const minSafeZAnnual = MIN_DISCOUNT_BASE - 1 - minSpot + 1e-6;
  const minSafeZPeriodic = m * (MIN_DISCOUNT_BASE - 1) - minSpot + 1e-6;
  let lo = Math.max(minSafeZAnnual, minSafeZPeriodic);
  let hi = Math.max(lo + 0.5, 1.0 - minSpot);

  const fLo =
    priceBondWithSpotAndZSpread(spotRates, c, lo, m, fv) - pvTarget;
  if (!Number.isFinite(fLo) || fLo <= 0) {
    // Market price exceeds maximum feasible price at safe lower bound
    return lo;
  }

  let fHi =
    priceBondWithSpotAndZSpread(spotRates, c, hi, m, fv) - pvTarget;
  let expandCount = 0;
  while (Number.isFinite(fHi) && fHi > 0 && expandCount < 24) {
    hi = hi * 2 + 0.5;
    fHi = priceBondWithSpotAndZSpread(spotRates, c, hi, m, fv) - pvTarget;
    expandCount += 1;
  }
  if (!Number.isFinite(fHi) || fHi >= 0) {
    return hi;
  }

  // Initial guess: rough coupon yield minus average spot rate
  const avgSpot = 0.5 * (minSpot + maxSpot);
  const approxYtm = (c * fv + (fv - pvTarget) / (spotRates.length / m)) / ((fv + pvTarget) / 2);
  let z = approxYtm - avgSpot;
  if (!Number.isFinite(z) || z <= lo || z >= hi) {
    z = 0.5 * (lo + hi);
  }

  const maxIter = 80;
  for (let iter = 0; iter < maxIter; iter++) {
    const { price, dPriceDZ } = priceAndDerivativeWithSpotAndZ(
      spotRates,
      c,
      z,
      m,
      fv,
    );
    const f = price - pvTarget;
    if (!Number.isFinite(f)) {
      z = 0.5 * (lo + hi);
      continue;
    }

    if (Math.abs(f) < 1e-12 || hi - lo < 1e-13) {
      return z;
    }

    // Price is strictly decreasing in Z: f(lo) > 0 > f(hi)
    if (f > 0) {
      lo = z;
    } else {
      hi = z;
    }

    let nextZ = 0.5 * (lo + hi);
    if (Number.isFinite(dPriceDZ) && Math.abs(dPriceDZ) > 1e-14) {
      const newton = z - f / dPriceDZ;
      if (Number.isFinite(newton) && newton > lo && newton < hi) {
        nextZ = newton;
      }
    }
    z = nextZ;
  }

  return 0.5 * (lo + hi);
}

/**
 * Solves annualized bond YTM (stated on the bond's periodicity m) using the same safeguarded solver.
 */
export function solveBondYtm(
  marketPrice: number,
  couponRate: number,
  maturityYears: number,
  frequency = 1,
  parValue = PAR_VALUE,
): number {
  const m = sanitizeFrequency(frequency);
  const years = sanitizeMaturityYears(maturityYears);
  const zeroSpots = new Array<number>(years * m).fill(0);
  return solveZSpread(marketPrice, zeroSpots, couponRate, m, parValue);
}

/**
 * Computes linearly interpolated government benchmark yield r_T and G-spread
 * between short benchmark (T_1, r_{T1}) and long benchmark (T_2, r_{T2}).
 */
export function computeInterpolatedGSpread(
  input: InterpolatedGSpreadInput,
): InterpolatedGSpreadResult {
  const ytm = finiteOr(input.ytm, 0);
  let shortTenor = Math.max(0.25, finiteOr(input.shortTenor, 2));
  let longTenor = Math.max(0.25, finiteOr(input.longTenor, 5));
  let shortYield = finiteOr(input.shortYield, 0.02);
  let longYield = finiteOr(input.longYield, 0.025);

  if (shortTenor > longTenor) {
    [shortTenor, longTenor] = [longTenor, shortTenor];
    [shortYield, longYield] = [longYield, shortYield];
  }

  const span = longTenor - shortTenor;
  const rawTarget = finiteOr(input.targetMaturity, 0.5 * (shortTenor + longTenor));
  const targetMaturity = Math.min(longTenor, Math.max(shortTenor, rawTarget));

  const weightShort = span > 1e-9 ? (longTenor - targetMaturity) / span : 1;
  const weightLong = 1 - weightShort;
  const interpolatedBenchmarkYield =
    weightShort * shortYield + weightLong * longYield;
  const gSpread = ytm - interpolatedBenchmarkYield;

  return {
    targetMaturity,
    shortTenor,
    longTenor,
    shortYield,
    longYield,
    weightShort,
    weightLong,
    interpolatedBenchmarkYield,
    gSpread,
    gSpreadBps: gSpread * 10000,
  };
}

/**
 * Main deterministic computation entrypoint for the Yield Spreads Lab visualizer.
 */
export function computeYieldSpreads(params: YieldSpreadsParams): YieldSpreadsOutput {
  const mode: 0 | 1 =
    Math.round(finiteOr(params.mode, DEFAULT_YIELD_SPREADS_PARAMS.mode)) === 1
      ? 1
      : 0;
  const marketPrice = Math.max(
    1,
    finiteOr(params.marketPrice, DEFAULT_YIELD_SPREADS_PARAMS.marketPrice),
  );
  const couponRate = Math.max(
    0,
    finiteOr(params.couponRate, DEFAULT_YIELD_SPREADS_PARAMS.couponRate),
  );
  const frequency = sanitizeFrequency(
    finiteOr(params.frequency, DEFAULT_YIELD_SPREADS_PARAMS.frequency),
  );
  const maturityYears = sanitizeMaturityYears(
    finiteOr(params.maturityYears, DEFAULT_YIELD_SPREADS_PARAMS.maturityYears),
  );
  const spotBase1Y = finiteOr(
    params.spotBase1Y,
    DEFAULT_YIELD_SPREADS_PARAMS.spotBase1Y,
  );
  const spotSlope = finiteOr(
    params.spotSlope,
    DEFAULT_YIELD_SPREADS_PARAMS.spotSlope,
  );
  const swapRate = finiteOr(
    params.swapRate,
    DEFAULT_YIELD_SPREADS_PARAMS.swapRate,
  );
  const optionCostBps = finiteOr(
    params.optionCostBps,
    DEFAULT_YIELD_SPREADS_PARAMS.optionCostBps,
  );
  const benchShortTenor = finiteOr(
    params.benchShortTenor,
    DEFAULT_YIELD_SPREADS_PARAMS.benchShortTenor,
  );
  const benchLongTenor = finiteOr(
    params.benchLongTenor,
    DEFAULT_YIELD_SPREADS_PARAMS.benchLongTenor,
  );
  const benchShortYield = finiteOr(
    params.benchShortYield,
    DEFAULT_YIELD_SPREADS_PARAMS.benchShortYield,
  );
  const benchLongYield = finiteOr(
    params.benchLongYield,
    DEFAULT_YIELD_SPREADS_PARAMS.benchLongYield,
  );

  const spotRates = buildBenchmarkSpotCurve(
    spotBase1Y,
    spotSlope,
    maturityYears,
    frequency,
  );
  const ytm = solveBondYtm(marketPrice, couponRate, maturityYears, frequency, PAR_VALUE);
  const zSpread = solveZSpread(marketPrice, spotRates, couponRate, frequency, PAR_VALUE);

  const interpolated = computeInterpolatedGSpread({
    ytm,
    targetMaturity: maturityYears,
    shortTenor: benchShortTenor,
    longTenor: benchLongTenor,
    shortYield: benchShortYield,
    longYield: benchLongYield,
  });

  const spotMaturityRate = spotRates[spotRates.length - 1] ?? spotBase1Y;
  const benchmarkYield =
    mode === 1 ? interpolated.interpolatedBenchmarkYield : spotMaturityRate;

  const gSpread = ytm - benchmarkYield;
  const iSpread = ytm - swapRate;
  const optionCost = optionCostBps / 10000;
  const oas = zSpread - optionCost;

  const pmt = (couponRate * PAR_VALUE) / frequency;
  const spotCurve: SpotCurvePoint[] = spotRates.map((spotRate, idx) => {
    const period = idx + 1;
    const shiftedRate = spotRate + zSpread;
    const cashFlow = idx === spotRates.length - 1 ? pmt + PAR_VALUE : pmt;
    const periodicBase = Math.max(MIN_DISCOUNT_BASE, 1 + shiftedRate / frequency);
    const pvCashFlow = cashFlow / Math.pow(periodicBase, period);
    return {
      period,
      year: period / frequency,
      spotRate,
      shiftedRate,
      cashFlow,
      pvCashFlow,
    };
  });

  const reconstructedPrice = priceBondWithSpotAndZSpread(
    spotRates,
    couponRate,
    zSpread,
    frequency,
    PAR_VALUE,
  );

  const curveShapeLabel: 'Upward-sloping' | 'Flat' | 'Inverted' =
    spotSlope > 1e-6 ? 'Upward-sloping' : spotSlope < -1e-6 ? 'Inverted' : 'Flat';

  return {
    mode,
    marketPrice,
    couponRate,
    maturityYears,
    frequency,
    ytm,
    benchmarkYield,
    swapRate,
    gSpread,
    gSpreadBps: gSpread * 10000,
    iSpread,
    iSpreadBps: iSpread * 10000,
    zSpread,
    zSpreadBps: zSpread * 10000,
    optionCostBps,
    optionCost,
    oas,
    oasBps: oas * 10000,
    zMinusGBps: (zSpread - gSpread) * 10000,
    spotRates,
    spotCurve,
    interpolated,
    reconstructedPrice: Number.isFinite(reconstructedPrice)
      ? reconstructedPrice
      : marketPrice,
    curveShapeLabel,
  };
}

/**
 * Computes a 2D Bond Price sensitivity heatmap across:
 *   X-axis: Parallel Spot-Curve Shift (bps), [-300, +300]
 *   Y-axis: Credit Z-Spread (bps), adaptive range covering the bond's solved Z-spread
 *
 * Cells where any tenor violates 1 + z_t + shift + Z <= 0.01 (or periodic <= 0.01) return null.
 */
export function computeYieldSpreadsGrid(
  params: YieldSpreadsParams,
  gridSize = 28,
): YieldSpreadsGrid {
  const n = Math.max(8, Math.min(64, Math.round(finiteOr(gridSize, 28))));
  const base = computeYieldSpreads(params);
  const m = base.frequency;
  const spotRates = base.spotRates;
  const c = base.couponRate;

  const xMin = -300;
  const xMax = 300;
  const yMin = Math.min(0, Math.floor((base.zSpreadBps - 50) / 50) * 50);
  const yMax = Math.max(
    400,
    Math.ceil((Math.max(0, base.zSpreadBps) + 150) / 50) * 50,
  );

  const xValues: number[] = Array.from(
    { length: n },
    (_, i) => xMin + ((xMax - xMin) * i) / (n - 1),
  );
  const yValues: number[] = Array.from(
    { length: n },
    (_, i) => yMin + ((yMax - yMin) * i) / (n - 1),
  );

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const zBps = yValues[yIdx] ?? 0;
    const zDec = zBps / 10000;
    const row: Array<number | null> = [];

    for (let xIdx = 0; xIdx < n; xIdx++) {
      const shiftBps = xValues[xIdx] ?? 0;
      const shiftDec = shiftBps / 10000;

      // Explicit domain guard: 1 + z_t + shift + Z <= 0.01 -> null
      let domainValid = true;
      const shiftedSpots = new Array<number>(spotRates.length);
      for (let k = 0; k < spotRates.length; k++) {
        const zt = spotRates[k] ?? 0;
        const annualBase = 1 + zt + shiftDec + zDec;
        const periodicBase = 1 + (zt + shiftDec + zDec) / m;
        if (
          !Number.isFinite(annualBase) ||
          annualBase <= MIN_DISCOUNT_BASE ||
          periodicBase <= MIN_DISCOUNT_BASE
        ) {
          domainValid = false;
          break;
        }
        shiftedSpots[k] = zt + shiftDec;
      }

      if (!domainValid) {
        row.push(null);
        continue;
      }

      const price = priceBondWithSpotAndZSpread(shiftedSpots, c, zDec, m, PAR_VALUE);
      if (!Number.isFinite(price)) {
        row.push(null);
      } else {
        row.push(price);
        if (price < minVal) minVal = price;
        if (price > maxVal) maxVal = price;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return {
      xValues,
      yValues,
      values,
      minVal: 0,
      clampedMaxVal: PAR_VALUE,
    };
  }

  // Clamp upper legend bound softly so near-asymptote prices do not wash out normal color contrast
  const clampedMaxVal = Math.min(maxVal, Math.max(minVal + 5, 220));

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
