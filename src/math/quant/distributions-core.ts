/**
 * Pure deterministic statistical distributions and PRNG foundation
 * for CFA Level I Volume 1 (Quantitative Methods, LM 5–10 & LM 12 Appendices A–D).
 *
 * Zero React, DOM, window, or Next.js dependencies.
 */

const SQRT_2PI = Math.sqrt(2 * Math.PI);
const MAX_SERIES_ITERS = 1000;
const CF_EPS = 1e-14;
const FPMIN = 1e-300;
const INV_TOL = 1e-11;
const INV_MAX_ITERS = 200;

/**
 * Lanczos approximation coefficients (g = 7, n = 9) for ln(Gamma(z)).
 * Matches Numerical Recipes / GNU GSL to ~1e-15 relative precision.
 */
const LANCZOS_G = 7;
const LANCZOS_COEFFS: readonly number[] = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];

/**
 * Acklam's rational approximation coefficients for the inverse standard normal CDF.
 * Relative error < 1.15e-9 across (0, 1).
 */
const ACKLAM_A = [
  -3.969683028665376e1,
  2.209460984245205e2,
  -2.759285104469687e2,
  1.38357751867269e2,
  -3.066479806614716e1,
  2.506628277459239,
] as const;

const ACKLAM_B = [
  -5.447609879822406e1,
  1.615858368580409e2,
  -1.556989798598866e2,
  6.680131188771972e1,
  -1.328068155288572e1,
] as const;

const ACKLAM_C = [
  -7.784894002430293e-3,
  -3.223964580411365e-1,
  -2.400758277161838,
  -2.549732539343734,
  4.374664141464968,
  2.938163982698783,
] as const;

const ACKLAM_D = [
  7.784695709041462e-3,
  3.224671290700398e-1,
  2.445134137142996,
  3.754408661907416,
] as const;

const ACKLAM_P_LOW = 0.02425;
const ACKLAM_P_HIGH = 1 - ACKLAM_P_LOW;

function clampUnit(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Natural logarithm of the Gamma function ln(Γ(z)) via Lanczos approximation.
 * Returns NaN for non-finite or non-positive z.
 */
export function lnGamma(z: number): number {
  if (!Number.isFinite(z) || z <= 0) return NaN;

  // Euler's reflection formula for 0 < z < 0.5
  if (z < 0.5) {
    const sinPiZ = Math.sin(Math.PI * z);
    if (sinPiZ <= 0) return NaN;
    return Math.log(Math.PI / sinPiZ) - lnGamma(1 - z);
  }

  const shifted = z - 1;
  let x = LANCZOS_COEFFS[0] ?? 0;
  for (let i = 1; i < LANCZOS_COEFFS.length; i++) {
    x += (LANCZOS_COEFFS[i] ?? 0) / (shifted + i);
  }

  const t = shifted + LANCZOS_G + 0.5;
  return (
    0.5 * Math.log(2 * Math.PI) +
    (shifted + 0.5) * Math.log(t) -
    t +
    Math.log(x)
  );
}

/**
 * Series expansion for regularized lower incomplete gamma P(a, x) (valid for x < a + 1).
 */
function lowerGammaSeries(a: number, x: number): number {
  const lnPrefix = -x + a * Math.log(x) - lnGamma(a);
  const prefix = Math.exp(lnPrefix);
  if (prefix === 0) return 0;

  let ap = a;
  let del = 1 / a;
  let sum = del;

  for (let n = 1; n <= MAX_SERIES_ITERS; n++) {
    ap += 1;
    del *= x / ap;
    sum += del;
    if (Math.abs(del) <= Math.abs(sum) * CF_EPS) {
      break;
    }
  }

  return clampUnit(sum * prefix);
}

/**
 * Modified Lentz continued fraction for regularized upper incomplete gamma Q(a, x) (valid for x >= a + 1).
 */
function upperGammaContinuedFraction(a: number, x: number): number {
  const lnPrefix = -x + a * Math.log(x) - lnGamma(a);
  const prefix = Math.exp(lnPrefix);
  if (prefix === 0) return 0;

  let b = x + 1 - a;
  if (Math.abs(b) < FPMIN) b = FPMIN;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;

  for (let i = 1; i <= MAX_SERIES_ITERS; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) <= CF_EPS) {
      break;
    }
  }

  return clampUnit(prefix * h);
}

/**
 * Regularized lower incomplete gamma function P(a, x) = γ(a, x) / Γ(a).
 * Uses series expansion for x < a + 1 and Lentz continued fraction for x >= a + 1.
 */
export function regularizedLowerGamma(a: number, x: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(x) || a <= 0 || x < 0) return NaN;
  if (x === 0) return 0;
  if (x < a + 1) {
    return lowerGammaSeries(a, x);
  }
  return clampUnit(1 - upperGammaContinuedFraction(a, x));
}

function regularizedUpperGamma(a: number, x: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(x) || a <= 0 || x < 0) return NaN;
  if (x === 0) return 1;
  if (x < a + 1) {
    return clampUnit(1 - lowerGammaSeries(a, x));
  }
  return upperGammaContinuedFraction(a, x);
}

/**
 * Modified Lentz continued fraction for the incomplete beta function I_x(a, b).
 */
function betaContinuedFraction(a: number, b: number, x: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;

  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= MAX_SERIES_ITERS; m++) {
    const m2 = 2 * m;

    // Even step
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;

    // Odd step
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;

    if (Math.abs(del - 1) <= CF_EPS) {
      break;
    }
  }

  return h;
}

/**
 * Regularized incomplete beta function I_x(a, b).
 * Uses Lentz continued fraction with the symmetry relation for x > (a + 1) / (a + b + 2).
 */
export function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(a) ||
    !Number.isFinite(b) ||
    a <= 0 ||
    b <= 0 ||
    x < 0 ||
    x > 1
  ) {
    return NaN;
  }
  if (x === 0) return 0;
  if (x === 1) return 1;

  const useDirect = x <= (a + 1) / (a + b + 2);
  const lnBt =
    lnGamma(a + b) -
    lnGamma(a) -
    lnGamma(b) +
    a * Math.log(x) +
    b * Math.log(1 - x);
  const bt = Math.exp(lnBt);
  if (bt === 0) {
    return useDirect ? 0 : 1;
  }

  if (useDirect) {
    return clampUnit((bt * betaContinuedFraction(a, b, x)) / a);
  }
  return clampUnit(1 - (bt * betaContinuedFraction(b, a, 1 - x)) / b);
}

/**
 * Normal probability density function N(mean, stdDev^2).
 */
export function normalPdf(x: number, mean = 0, stdDev = 1): number {
  if (!Number.isFinite(x) || !Number.isFinite(mean) || !Number.isFinite(stdDev) || stdDev <= 0) {
    return NaN;
  }
  const z = (x - mean) / stdDev;
  return Math.exp(-0.5 * z * z) / (stdDev * SQRT_2PI);
}

/**
 * Normal cumulative distribution function Φ((x - mean) / stdDev).
 * Computed via regularized incomplete gamma for full precision across tails.
 */
export function normalCdf(x: number, mean = 0, stdDev = 1): number {
  if (!Number.isFinite(mean) || !Number.isFinite(stdDev) || stdDev <= 0 || Number.isNaN(x)) {
    return NaN;
  }
  if (x === -Infinity) return 0;
  if (x === Infinity) return 1;

  const z = (x - mean) / stdDev;
  if (z === 0) return 0.5;

  const halfZ2 = 0.5 * z * z;
  if (halfZ2 < 1.5) {
    const erfAbs = regularizedLowerGamma(0.5, halfZ2);
    return clampUnit(z > 0 ? 0.5 + 0.5 * erfAbs : 0.5 - 0.5 * erfAbs);
  }

  const tail = 0.5 * regularizedUpperGamma(0.5, halfZ2);
  return clampUnit(z > 0 ? 1 - tail : tail);
}

/**
 * Inverse normal CDF (quantile function) using Acklam's rational approximation
 * (relative error < 1.15e-9).
 */
export function normalInvCdf(p: number, mean = 0, stdDev = 1): number {
  if (
    Number.isNaN(p) ||
    p < 0 ||
    p > 1 ||
    !Number.isFinite(mean) ||
    !Number.isFinite(stdDev) ||
    stdDev <= 0
  ) {
    return NaN;
  }
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return mean;

  let z: number;
  if (p < ACKLAM_P_LOW) {
    const q = Math.sqrt(-2 * Math.log(p));
    z =
      (((((ACKLAM_C[0] * q + ACKLAM_C[1]) * q + ACKLAM_C[2]) * q + ACKLAM_C[3]) * q +
        ACKLAM_C[4]) *
        q +
        ACKLAM_C[5]) /
      ((((ACKLAM_D[0] * q + ACKLAM_D[1]) * q + ACKLAM_D[2]) * q + ACKLAM_D[3]) * q + 1);
  } else if (p <= ACKLAM_P_HIGH) {
    const q = p - 0.5;
    const r = q * q;
    z =
      ((((((ACKLAM_A[0] * r + ACKLAM_A[1]) * r + ACKLAM_A[2]) * r + ACKLAM_A[3]) * r +
        ACKLAM_A[4]) *
        r +
        ACKLAM_A[5]) *
        q) /
      (((((ACKLAM_B[0] * r + ACKLAM_B[1]) * r + ACKLAM_B[2]) * r + ACKLAM_B[3]) * r +
        ACKLAM_B[4]) *
        r +
        1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    z =
      -(
        (((((ACKLAM_C[0] * q + ACKLAM_C[1]) * q + ACKLAM_C[2]) * q + ACKLAM_C[3]) * q +
          ACKLAM_C[4]) *
          q +
          ACKLAM_C[5]) /
        ((((ACKLAM_D[0] * q + ACKLAM_D[1]) * q + ACKLAM_D[2]) * q + ACKLAM_D[3]) * q + 1)
      );
  }

  return mean + stdDev * z;
}

/**
 * Student's t probability density function with df > 0 degrees of freedom.
 */
export function studentTPdf(x: number, df: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(df) || df <= 0) return NaN;

  const lnPdf =
    lnGamma(0.5 * (df + 1)) -
    lnGamma(0.5 * df) -
    0.5 * Math.log(df * Math.PI) -
    0.5 * (df + 1) * Math.log1p((x * x) / df);
  return Math.exp(lnPdf);
}

/**
 * Student's t cumulative distribution function with df > 0 degrees of freedom.
 */
export function studentTCdf(x: number, df: number): number {
  if (Number.isNaN(x) || !Number.isFinite(df) || df <= 0) return NaN;
  if (x === -Infinity) return 0;
  if (x === Infinity) return 1;
  if (x === 0) return 0.5;

  const ib = regularizedIncompleteBeta(df / (df + x * x), 0.5 * df, 0.5);
  return clampUnit(x > 0 ? 1 - 0.5 * ib : 0.5 * ib);
}

/**
 * Inverse Student's t CDF via safeguarded Newton-Raphson / bracketed bisection (< 1e-8 accuracy).
 */
export function studentTInvCdf(p: number, df: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1 || !Number.isFinite(df) || df <= 0) return NaN;
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return 0;

  if (p < 0.5) {
    return -studentTInvCdf(1 - p, df);
  }

  let lo = 0;
  let hi = Math.max(1, normalInvCdf(p));
  while (studentTCdf(hi, df) < p && hi < 1e15) {
    lo = hi;
    hi *= 2;
  }

  let x = 0.5 * (lo + hi);
  for (let i = 0; i < INV_MAX_ITERS; i++) {
    const fx = studentTCdf(x, df) - p;
    if (fx < 0) {
      lo = x;
    } else {
      hi = x;
    }
    if (Math.abs(hi - lo) <= INV_TOL * Math.max(1, Math.abs(x)) || Math.abs(fx) <= 1e-13) {
      break;
    }

    const pdf = studentTPdf(x, df);
    const xNew = pdf > 0 ? x - fx / pdf : NaN;
    if (Number.isFinite(xNew) && xNew > lo && xNew < hi) {
      x = xNew;
    } else {
      x = 0.5 * (lo + hi);
    }
  }

  return x;
}

/**
 * Chi-square probability density function with df > 0 degrees of freedom.
 */
export function chiSquarePdf(x: number, df: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(df) || df <= 0) return NaN;
  if (x < 0) return 0;
  if (x === 0) {
    if (df < 2) return Infinity;
    if (df === 2) return 0.5;
    return 0;
  }

  const k = 0.5 * df;
  return Math.exp((k - 1) * Math.log(x) - 0.5 * x - k * Math.LN2 - lnGamma(k));
}

/**
 * Chi-square cumulative distribution function with df > 0 degrees of freedom.
 */
export function chiSquareCdf(x: number, df: number): number {
  if (Number.isNaN(x) || !Number.isFinite(df) || df <= 0) return NaN;
  if (x <= 0) return 0;
  if (x === Infinity) return 1;
  return regularizedLowerGamma(0.5 * df, 0.5 * x);
}

/**
 * Inverse chi-square CDF via exact bracketed bisection (< 1e-8 accuracy).
 */
export function chiSquareInvCdf(p: number, df: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1 || !Number.isFinite(df) || df <= 0) return NaN;
  if (p === 0) return 0;
  if (p === 1) return Infinity;

  // Wilson-Hilferty approximation only to choose a tight starting upper bracket
  const z = normalInvCdf(p);
  const h = 2 / (9 * df);
  const wh = df * Math.pow(Math.max(1e-6, 1 - h + z * Math.sqrt(h)), 3);

  let lo = 0;
  let hi = Math.max(1, Number.isFinite(wh) ? wh * 1.5 : df + 10 * Math.sqrt(2 * df));
  while (chiSquareCdf(hi, df) < p && hi < 1e15) {
    lo = hi;
    hi *= 2;
  }

  let mid = 0.5 * (lo + hi);
  for (let i = 0; i < INV_MAX_ITERS; i++) {
    mid = 0.5 * (lo + hi);
    const cdf = chiSquareCdf(mid, df);
    if (cdf < p) {
      lo = mid;
    } else {
      hi = mid;
    }
    if (hi - lo <= INV_TOL * Math.max(1e-12, mid)) {
      break;
    }
  }

  return 0.5 * (lo + hi);
}

/**
 * F-distribution probability density function with df1 > 0, df2 > 0 degrees of freedom.
 */
export function fDistPdf(x: number, df1: number, df2: number): number {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(df1) ||
    !Number.isFinite(df2) ||
    df1 <= 0 ||
    df2 <= 0
  ) {
    return NaN;
  }
  if (x < 0) return 0;
  if (x === 0) {
    if (df1 < 2) return Infinity;
    if (df1 === 2) return 1;
    return 0;
  }

  const a = 0.5 * df1;
  const b = 0.5 * df2;
  const lnNum =
    a * Math.log(df1) +
    b * Math.log(df2) +
    (a - 1) * Math.log(x) -
    (a + b) * Math.log(df1 * x + df2);
  const lnDen = lnGamma(a) + lnGamma(b) - lnGamma(a + b);
  return Math.exp(lnNum - lnDen);
}

/**
 * F-distribution cumulative distribution function with df1 > 0, df2 > 0 degrees of freedom.
 */
export function fDistCdf(x: number, df1: number, df2: number): number {
  if (
    Number.isNaN(x) ||
    !Number.isFinite(df1) ||
    !Number.isFinite(df2) ||
    df1 <= 0 ||
    df2 <= 0
  ) {
    return NaN;
  }
  if (x <= 0) return 0;
  if (x === Infinity) return 1;

  const d1x = df1 * x;
  if (!Number.isFinite(d1x)) return 1;
  return regularizedIncompleteBeta(d1x / (d1x + df2), 0.5 * df1, 0.5 * df2);
}

/**
 * Inverse F-distribution CDF via exact bracketed bisection (< 1e-8 accuracy).
 */
export function fDistInvCdf(p: number, df1: number, df2: number): number {
  if (
    Number.isNaN(p) ||
    p < 0 ||
    p > 1 ||
    !Number.isFinite(df1) ||
    !Number.isFinite(df2) ||
    df1 <= 0 ||
    df2 <= 0
  ) {
    return NaN;
  }
  if (p === 0) return 0;
  if (p === 1) return Infinity;

  let lo = 0;
  const approxMean = df2 > 2 ? df2 / (df2 - 2) : 2;
  let hi = Math.max(2, approxMean * 2);
  while (fDistCdf(hi, df1, df2) < p && hi < 1e15) {
    lo = hi;
    hi *= 2;
  }

  let mid = 0.5 * (lo + hi);
  for (let i = 0; i < INV_MAX_ITERS; i++) {
    mid = 0.5 * (lo + hi);
    const cdf = fDistCdf(mid, df1, df2);
    if (cdf < p) {
      lo = mid;
    } else {
      hi = mid;
    }
    if (hi - lo <= INV_TOL * Math.max(1e-12, mid)) {
      break;
    }
  }

  return 0.5 * (lo + hi);
}

/**
 * Deterministic mulberry32 PRNG producing values uniformly in [0, 1).
 */
export function createSeededRng(seed: number): () => number {
  let state = Number.isFinite(seed) ? seed >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draws a standard normal sample N(0, 1) using the Box–Muller transform.
 * Guards against log(0) via Math.max(1e-12, rng()).
 */
export function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
