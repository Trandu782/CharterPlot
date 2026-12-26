import { describe, expect, it } from 'vitest';
import {
  chiSquareCdf,
  chiSquareInvCdf,
  chiSquarePdf,
  createSeededRng,
  fDistCdf,
  fDistInvCdf,
  fDistPdf,
  lnGamma,
  normalCdf,
  normalInvCdf,
  normalPdf,
  regularizedIncompleteBeta,
  regularizedLowerGamma,
  sampleStandardNormal,
  studentTCdf,
  studentTInvCdf,
  studentTPdf,
} from './distributions-core';

describe('distributions-core special functions', () => {
  it('computes lnGamma accurately at integer and half-integer values', () => {
    expect(lnGamma(1)).toBeCloseTo(0, 12);
    expect(lnGamma(2)).toBeCloseTo(0, 12);
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 12);
    expect(lnGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 12);
    expect(lnGamma(0.25)).toBeCloseTo(Math.log(3.6256099082219083), 12);
    expect(lnGamma(10)).toBeCloseTo(Math.log(362880), 11);
  });

  it('computes regularizedLowerGamma across series and CF regimes', () => {
    expect(regularizedLowerGamma(1, 0)).toBe(0);
    // Exponential distribution CDF: P(1, x) = 1 - exp(-x)
    expect(regularizedLowerGamma(1, 0.5)).toBeCloseTo(1 - Math.exp(-0.5), 12);
    expect(regularizedLowerGamma(1, 2.5)).toBeCloseTo(1 - Math.exp(-2.5), 12);
    expect(regularizedLowerGamma(1, 10)).toBeCloseTo(1 - Math.exp(-10), 12);
    // P(a, x) strictly increases with x
    expect(regularizedLowerGamma(5, 3)).toBeLessThan(regularizedLowerGamma(5, 6));
    expect(regularizedLowerGamma(5, 6)).toBeLessThan(regularizedLowerGamma(5, 12));
  });

  it('computes regularizedIncompleteBeta accurately including symmetry branch', () => {
    expect(regularizedIncompleteBeta(0, 2, 3)).toBe(0);
    expect(regularizedIncompleteBeta(1, 2, 3)).toBe(1);
    // I_x(a, b) = 1 - I_{1-x}(b, a)
    for (const x of [0.1, 0.35, 0.5, 0.72, 0.95]) {
      expect(regularizedIncompleteBeta(x, 2.5, 6.5)).toBeCloseTo(
        1 - regularizedIncompleteBeta(1 - x, 6.5, 2.5),
        12
      );
    }
    // Uniform(0,1): I_x(1, 1) = x
    expect(regularizedIncompleteBeta(0.37, 1, 1)).toBeCloseTo(0.37, 12);
    expect(regularizedIncompleteBeta(0.83, 1, 1)).toBeCloseTo(0.83, 12);
  });
});

describe('CFA 2027 Volume 1 Appendices A–D critical values', () => {
  it('matches Appendix A standard normal critical values to 4+ decimals', () => {
    expect(normalInvCdf(0.95)).toBeCloseTo(1.6449, 4);
    expect(normalInvCdf(0.975)).toBeCloseTo(1.96, 4);
    expect(normalInvCdf(0.99)).toBeCloseTo(2.3263, 4);
    expect(normalInvCdf(0.995)).toBeCloseTo(2.5758, 4);
  });

  it('matches Appendix B Student t critical values to 4+ decimals', () => {
    expect(studentTInvCdf(0.95, 43)).toBeCloseTo(1.6811, 4);
    expect(studentTInvCdf(0.99, 43)).toBeCloseTo(2.4163, 4);
    expect(studentTInvCdf(0.975, 43)).toBeCloseTo(2.0167, 4);
    expect(studentTInvCdf(0.975, 34)).toBeCloseTo(2.0322, 4);
    expect(studentTInvCdf(0.975, 58)).toBeCloseTo(2.0017, 4);
  });

  it('matches Appendix C chi-square critical values to 4+ decimals', () => {
    expect(chiSquareInvCdf(0.95, 4)).toBeCloseTo(9.4877, 4);
    expect(chiSquareInvCdf(0.99, 4)).toBeCloseTo(13.2767, 4);
  });

  it('matches Appendix D F-distribution critical value to 4+ decimals', () => {
    expect(fDistInvCdf(0.95, 43, 43)).toBeCloseTo(1.6607, 4);
  });
});

describe('round-trip accuracy, symmetry, monotonicity, and PDFs', () => {
  const probs = [0.0005, 0.005, 0.025, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.975, 0.995, 0.9995];

  it('round-trips Normal CDF/InvCdf including scaled distributions', () => {
    for (const p of probs) {
      const z = normalInvCdf(p);
      expect(Math.abs(normalCdf(z) - p)).toBeLessThan(1e-8);

      const x = normalInvCdf(p, 8.5, 14.2);
      expect(Math.abs(normalCdf(x, 8.5, 14.2) - p)).toBeLessThan(1e-8);
    }
    expect(normalInvCdf(0.975) - normalInvCdf(0.025)).toBeCloseTo(2 * 1.9599639845, 7);
    expect(normalPdf(0)).toBeCloseTo(1 / Math.sqrt(2 * Math.PI), 12);
    expect(normalPdf(-2.3)).toBeCloseTo(normalPdf(2.3), 12);
  });

  it('round-trips Student t CDF/InvCdf and satisfies symmetry', () => {
    for (const df of [1, 3, 10, 43, 120]) {
      for (const p of probs) {
        const t = studentTInvCdf(p, df);
        expect(Math.abs(studentTCdf(t, df) - p)).toBeLessThan(1e-8);
      }
      expect(studentTCdf(0, df)).toBe(0.5);
      for (const x of [0.25, 1.5, 3.2, 7.5]) {
        expect(studentTCdf(-x, df)).toBeCloseTo(1 - studentTCdf(x, df), 12);
        expect(studentTPdf(-x, df)).toBeCloseTo(studentTPdf(x, df), 12);
        expect(studentTPdf(x, df)).toBeGreaterThanOrEqual(0);
      }
    }
    // Cauchy (df = 1) exact closed form: F(1; 1) = 0.75
    expect(studentTCdf(1, 1)).toBeCloseTo(0.75, 12);
    expect(studentTInvCdf(0.75, 1)).toBeCloseTo(1, 9);
  });

  it('round-trips chi-square CDF/InvCdf across small and large df', () => {
    for (const df of [1, 2, 4, 15, 60]) {
      for (const p of probs) {
        const c = chiSquareInvCdf(p, df);
        expect(Math.abs(chiSquareCdf(c, df) - p)).toBeLessThan(1e-8);
        expect(chiSquarePdf(c, df)).toBeGreaterThanOrEqual(0);
      }
    }
    // Exact df = 2 exponential case: F(x; 2) = 1 - exp(-x/2)
    expect(chiSquareCdf(4, 2)).toBeCloseTo(1 - Math.exp(-2), 12);
    expect(chiSquarePdf(0, 2)).toBe(0.5);
    expect(chiSquarePdf(-1, 4)).toBe(0);
    expect(chiSquareCdf(0, 4)).toBe(0);
  });

  it('round-trips F-distribution CDF/InvCdf and satisfies reciprocal identity', () => {
    for (const [df1, df2] of [
      [1, 10],
      [4, 20],
      [10, 4],
      [43, 43],
      [60, 120],
    ] as const) {
      for (const p of probs) {
        const f = fDistInvCdf(p, df1, df2);
        expect(Math.abs(fDistCdf(f, df1, df2) - p)).toBeLessThan(1e-8);
        expect(fDistPdf(f, df1, df2)).toBeGreaterThanOrEqual(0);
      }
    }
    // Reciprocal identity: F(p, df1, df2) = 1 / F(1 - p, df2, df1)
    expect(fDistInvCdf(0.95, 5, 12)).toBeCloseTo(1 / fDistInvCdf(0.05, 12, 5), 8);
    expect(fDistPdf(0, 2, 10)).toBe(1);
    expect(fDistPdf(-0.5, 4, 10)).toBe(0);
    expect(fDistCdf(0, 4, 10)).toBe(0);
  });

  it('verifies strict monotonicity of CDFs over their support', () => {
    const zGrid = [-4, -2, -1, 0, 1, 2, 4];
    for (let i = 1; i < zGrid.length; i++) {
      const prev = zGrid[i - 1]!;
      const curr = zGrid[i]!;
      expect(normalCdf(prev)).toBeLessThan(normalCdf(curr));
      expect(studentTCdf(prev, 12)).toBeLessThan(studentTCdf(curr, 12));
    }
    const posGrid = [0.05, 0.5, 1, 2, 5, 12];
    for (let i = 1; i < posGrid.length; i++) {
      const prev = posGrid[i - 1]!;
      const curr = posGrid[i]!;
      expect(chiSquareCdf(prev, 5)).toBeLessThan(chiSquareCdf(curr, 5));
      expect(fDistCdf(prev, 5, 10)).toBeLessThan(fDistCdf(curr, 5, 10));
    }
  });
});

describe('deterministic PRNG and Box-Muller sampler', () => {
  it('replays identical sequences for the same seed and differs across seeds', () => {
    const rngA = createSeededRng(2027);
    const rngB = createSeededRng(2027);
    const rngC = createSeededRng(2028);

    const seqA = Array.from({ length: 100 }, () => rngA());
    const seqB = Array.from({ length: 100 }, () => rngB());
    const seqC = Array.from({ length: 100 }, () => rngC());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('produces finite standard normal samples with zero-returning RNG guarded', () => {
    const zeroRng = () => 0;
    const sample = sampleStandardNormal(zeroRng);
    expect(Number.isFinite(sample)).toBe(true);

    const rng = createSeededRng(42);
    const n = 5000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const z = sampleStandardNormal(rng);
      expect(Number.isFinite(z)).toBe(true);
      sum += z;
      sumSq += z * z;
    }
    const mean = sum / n;
    const variance = sumSq / n - mean * mean;
    expect(Math.abs(mean)).toBeLessThan(0.08);
    expect(Math.abs(variance - 1)).toBeLessThan(0.1);
  });
});

describe('invalid, NaN, and boundary input guards', () => {
  it('returns NaN for invalid domains and NaN inputs', () => {
    expect(Number.isNaN(lnGamma(0))).toBe(true);
    expect(Number.isNaN(lnGamma(-1))).toBe(true);
    expect(Number.isNaN(lnGamma(NaN))).toBe(true);

    expect(Number.isNaN(regularizedLowerGamma(0, 1))).toBe(true);
    expect(Number.isNaN(regularizedLowerGamma(2, -1))).toBe(true);
    expect(Number.isNaN(regularizedIncompleteBeta(-0.1, 2, 2))).toBe(true);
    expect(Number.isNaN(regularizedIncompleteBeta(1.1, 2, 2))).toBe(true);
    expect(Number.isNaN(regularizedIncompleteBeta(0.5, 0, 2))).toBe(true);

    expect(Number.isNaN(normalPdf(0, 0, 0))).toBe(true);
    expect(Number.isNaN(normalPdf(0, 0, -1))).toBe(true);
    expect(Number.isNaN(normalCdf(NaN))).toBe(true);
    expect(Number.isNaN(normalCdf(0, 0, -2))).toBe(true);
    expect(Number.isNaN(normalInvCdf(-0.01))).toBe(true);
    expect(Number.isNaN(normalInvCdf(1.01))).toBe(true);
    expect(Number.isNaN(normalInvCdf(0.5, 0, 0))).toBe(true);

    expect(Number.isNaN(studentTPdf(0, 0))).toBe(true);
    expect(Number.isNaN(studentTCdf(0, -5))).toBe(true);
    expect(Number.isNaN(studentTInvCdf(1.2, 5))).toBe(true);
    expect(Number.isNaN(studentTInvCdf(0.5, 0))).toBe(true);

    expect(Number.isNaN(chiSquarePdf(1, 0))).toBe(true);
    expect(Number.isNaN(chiSquareCdf(1, -2))).toBe(true);
    expect(Number.isNaN(chiSquareInvCdf(-0.1, 4))).toBe(true);
    expect(Number.isNaN(chiSquareInvCdf(0.5, NaN))).toBe(true);

    expect(Number.isNaN(fDistPdf(1, 0, 5))).toBe(true);
    expect(Number.isNaN(fDistCdf(1, 5, -1))).toBe(true);
    expect(Number.isNaN(fDistInvCdf(1.5, 5, 5))).toBe(true);
    expect(Number.isNaN(fDistInvCdf(0.5, 0, 5))).toBe(true);
  });

  it('handles probability and support boundaries cleanly', () => {
    expect(normalCdf(-Infinity)).toBe(0);
    expect(normalCdf(Infinity)).toBe(1);
    expect(normalInvCdf(0)).toBe(-Infinity);
    expect(normalInvCdf(1)).toBe(Infinity);

    expect(studentTCdf(-Infinity, 10)).toBe(0);
    expect(studentTCdf(Infinity, 10)).toBe(1);
    expect(studentTInvCdf(0, 10)).toBe(-Infinity);
    expect(studentTInvCdf(1, 10)).toBe(Infinity);

    expect(chiSquareCdf(Infinity, 4)).toBe(1);
    expect(chiSquareInvCdf(0, 4)).toBe(0);
    expect(chiSquareInvCdf(1, 4)).toBe(Infinity);

    expect(fDistCdf(Infinity, 4, 8)).toBe(1);
    expect(fDistInvCdf(0, 4, 8)).toBe(0);
    expect(fDistInvCdf(1, 4, 8)).toBe(Infinity);
  });
});
