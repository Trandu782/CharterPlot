import { describe, expect, it } from 'vitest';
import {
  computeCltCiVar,
  computeParametricVar,
  DEFAULT_CLT_CI_VAR_PARAMS,
} from './clt-ci-var';

describe('clt-ci-var (CFA 2027 Vol 1 LM 7: CLT, Confidence Intervals & Parametric VaR)', () => {
  it('matches Gold monthly return 95% CI worked example (Vol 1 LM 7, Exhibit 3, PDF pp. 327–328)', () => {
    const res = computeCltCiVar({
      ...DEFAULT_CLT_CI_VAR_PARAMS,
      sampleSize: 408,
      sampleMean: 0.0049,
      stdDev: 0.0438,
      confidenceLevel: 0.95,
    });

    // SE = 0.0438 / sqrt(408) = 0.00216842...
    expect(res.se).toBeCloseTo(0.002168, 5);
    expect(res.zTwoTail).toBeCloseTo(1.96, 3);
    // Exact 95% CI: [0.000650, 0.009150] -> rounds to CFA [0.06%, 0.92%]
    expect(res.ciLower).toBeCloseTo(0.0006, 4);
    expect(res.ciUpper).toBeCloseTo(0.0092, 4);
    expect(res.containsZero).toBe(false);
    expect(res.cltRuleOfThumbMet).toBe(true);
  });

  it('matches Gold monthly return 99% CI worked example (Vol 1 LM 7, Exhibit 3, PDF pp. 327–328)', () => {
    const res = computeCltCiVar({
      ...DEFAULT_CLT_CI_VAR_PARAMS,
      sampleSize: 408,
      sampleMean: 0.0049,
      stdDev: 0.0438,
      confidenceLevel: 0.99,
    });

    expect(res.zTwoTail).toBeCloseTo(2.5758, 4);
    // Exact 99% CI: [-0.000685, 0.010485] vs CFA rounded [-0.08%, 1.06%]
    expect(res.ciLower).toBeCloseTo(-0.0007, 4);
    expect(res.ciUpper).toBeCloseTo(0.0105, 4);
    expect(Math.abs(res.ciLower - -0.0008)).toBeLessThan(0.0002);
    expect(Math.abs(res.ciUpper - 0.0106)).toBeLessThan(0.0002);
    expect(res.containsZero).toBe(true);
  });

  it('matches Gold monthly 99% parametric VaR worked example (Vol 1 LM 7, PDF pp. 330–331)', () => {
    // Exact CFA rounded Z = 2.33
    expect(computeParametricVar(10_000_000, 0.0502, 2.33)).toBeCloseTo(1_169_660, 4);

    // Exact normalInvCdf(0.99) = 2.326348
    const res = computeCltCiVar({
      ...DEFAULT_CLT_CI_VAR_PARAMS,
      chartFocus: 1,
      portfolioValue: 10_000_000,
      stdDev: 0.0502,
      confidenceLevel: 0.99,
    });

    expect(res.zOneTail).toBeCloseTo(2.3263, 4);
    expect(res.varCurrency).toBeCloseTo(1_167_826.63, 0);
    // Within 0.2% of CFA rounded 1,169,660
    expect(Math.abs(res.varCurrency - 1_169_660) / 1_169_660).toBeLessThan(0.002);
    // Left tail probability under zero-mean normal equals alpha = 0.01
    expect(res.leftTailProbCheck).toBeCloseTo(0.01, 6);
  });

  it('halves standard error and CI width when sample size quadruples (1/sqrt(n) scaling)', () => {
    const small = computeCltCiVar({ ...DEFAULT_CLT_CI_VAR_PARAMS, sampleSize: 25 });
    const quad = computeCltCiVar({ ...DEFAULT_CLT_CI_VAR_PARAMS, sampleSize: 100 });
    const sixteen = computeCltCiVar({ ...DEFAULT_CLT_CI_VAR_PARAMS, sampleSize: 400 });

    expect(quad.se / small.se).toBeCloseTo(0.5, 10);
    expect(quad.ciWidth / small.ciWidth).toBeCloseTo(0.5, 10);
    expect(sixteen.se / small.se).toBeCloseTo(0.25, 10);
    expect(small.cltRuleOfThumbMet).toBe(false);
    expect(quad.cltRuleOfThumbMet).toBe(true);
  });

  it('strictly widens CI and deepens VaR as confidence level increases', () => {
    const c90 = computeCltCiVar({ ...DEFAULT_CLT_CI_VAR_PARAMS, confidenceLevel: 0.9 });
    const c95 = computeCltCiVar({ ...DEFAULT_CLT_CI_VAR_PARAMS, confidenceLevel: 0.95 });
    const c99 = computeCltCiVar({ ...DEFAULT_CLT_CI_VAR_PARAMS, confidenceLevel: 0.99 });

    expect(c90.ciWidth).toBeLessThan(c95.ciWidth);
    expect(c95.ciWidth).toBeLessThan(c99.ciWidth);
    expect(c90.varCurrency).toBeLessThan(c95.varCurrency);
    expect(c95.varCurrency).toBeLessThan(c99.varCurrency);
  });

  it('sanitizes invalid/NaN/non-positive inputs cleanly without returning NaN', () => {
    const sanitized = computeCltCiVar({
      chartFocus: Number.NaN,
      sampleMean: Number.NaN,
      stdDev: -0.5,
      sampleSize: 0,
      confidenceLevel: 5,
      portfolioValue: -100,
    });

    expect(Number.isFinite(sanitized.se)).toBe(true);
    expect(Number.isFinite(sanitized.ciLower)).toBe(true);
    expect(Number.isFinite(sanitized.ciUpper)).toBe(true);
    expect(Number.isFinite(sanitized.varCurrency)).toBe(true);
    expect(sanitized.sampleSize).toBe(2);
    expect(sanitized.samplingCurve.length).toBeGreaterThan(20);
    expect(sanitized.varCurve.length).toBeGreaterThan(20);
    expect(sanitized.seDecayCurve.length).toBeGreaterThan(20);
  });

  it('is strictly deterministic across repeated calls', () => {
    const a = computeCltCiVar(DEFAULT_CLT_CI_VAR_PARAMS);
    const b = computeCltCiVar(DEFAULT_CLT_CI_VAR_PARAMS);
    expect(a).toEqual(b);
  });
});
