import { describe, expect, it } from 'vitest';
import { canonicalizeParams } from '@/engine/url-codec';
import { twrMwrDefinition } from '@/visualizers/qm-twr-vs-mwr/definition';
import {
  computeNpv,
  computeNpvDerivative,
  computeTwrFromReturns,
  computeTwrMwr,
  DEFAULT_TWR_MWR_PARAMS,
  solveIrr,
  solveIrrDetailed,
} from './twr-mwr';

describe('twr-mwr math engine (2027 CFA L1 Vol 1 LM 3)', () => {
  it('reproduces Exhibit 1 Panel A (early large contribution, V1 LM 3)', () => {
    const result = computeTwrMwr({
      r1: -0.5,
      r2: 0.1,
      r3: 0.1,
      c0: 10000,
      c1: 1000,
      c2: 1000,
      periodsPerYear: 1,
    });

    expect(result.endingValue).toBeCloseTo(8360, 6);
    expect(result.cashFlows).toEqual([-10000, -1000, -1000, result.endingValue]);
    expect(result.grossTwr).toBeCloseTo(-0.395, 6);
    expect(result.annualizedTwr).toBeCloseTo(-0.154231, 5);
    expect(result.arithmeticMean).toBeCloseTo(-0.1, 6);
    expect(result.mwrConverged).toBe(true);
    expect(result.periodicMwr).toBeCloseTo(-0.124217, 5);
    expect(result.annualizedMwr).toBeCloseTo(-0.124217, 5);
    expect(computeNpv(result.cashFlows, result.periodicMwr)).toBeCloseTo(0, 6);
  });

  it('reproduces Exhibit 1 Panel B (late large contribution, V1 LM 3)', () => {
    const result = computeTwrMwr({
      r1: -0.5,
      r2: 0.1,
      r3: 0.1,
      c0: 1000,
      c1: 10000,
      c2: 1000,
      periodsPerYear: 1,
    });

    expect(result.endingValue).toBeCloseTo(13805, 6);
    expect(result.grossTwr).toBeCloseTo(-0.395, 6);
    expect(result.annualizedTwr).toBeCloseTo(-0.154231, 5);
    expect(result.arithmeticMean).toBeCloseTo(-0.1, 6);
    expect(result.mwrConverged).toBe(true);
    expect(result.periodicMwr).toBeCloseTo(0.072357, 5);
    expect(result.annualizedMwr).toBeCloseTo(0.072357, 5);
    expect(result.timingSpreadAnnual).toBeGreaterThan(0.22);
    expect(computeNpv(result.cashFlows, result.periodicMwr)).toBeCloseTo(0, 6);
  });

  it('reproduces Albright Fund worked example (Exhibits 2–4, V1 LM 3, m = 3)', () => {
    // Subperiod returns from Exhibit 4: +15%, (130-135)/135 = -1/27, (140-130)/130 = +1/13
    const albrightReturns = [0.15, -5 / 135, 10 / 130];
    const twr = computeTwrFromReturns(albrightReturns, 3);

    expect(twr.totalYears).toBeCloseTo(1, 8);
    expect(twr.grossTwr).toBeCloseTo(0.192593, 5);
    expect(twr.annualizedTwr).toBeCloseTo(0.192593, 5);

    // Textbook Exhibit 3 cash flows [-100, -30, 0, +140] (includes reinvested realized gains)
    const textbookCf = [-100, -30, 0, 140];
    const fourMonthMwr = solveIrr(textbookCf);
    const annualizedMwr = Math.pow(1 + fourMonthMwr, 3) - 1;

    expect(fourMonthMwr).toBeCloseTo(0.027099, 5);
    expect(annualizedMwr).toBeCloseTo(0.08352, 4);
    expect(computeNpv(textbookCf, fourMonthMwr)).toBeCloseTo(0, 6);

    // Economically self-consistent external contribution model (c = [100, 20, 0])
    const sim = computeTwrMwr({
      r1: 0.15,
      r2: -5 / 135,
      r3: 10 / 130,
      c0: 100,
      c1: 20,
      c2: 0,
      periodsPerYear: 3,
    });
    expect(sim.timeline[1]?.preFlowValue).toBeCloseTo(115, 6);
    expect(sim.timeline[1]?.postFlowValue).toBeCloseTo(135, 6);
    expect(sim.timeline[2]?.preFlowValue).toBeCloseTo(130, 6);
    expect(sim.endingValue).toBeCloseTo(140, 6);
    expect(sim.annualizedTwr).toBeCloseTo(0.192593, 5);
  });

  it('keeps TWR strictly invariant to cash-flow size and timing', () => {
    const baseReturns = { r1: -0.25, r2: 0.35, r3: 0.12, periodsPerYear: 1 };
    const early = computeTwrMwr({ ...baseReturns, c0: 25000, c1: 500, c2: 500 });
    const late = computeTwrMwr({ ...baseReturns, c0: 500, c1: 500, c2: 25000 });
    const flat = computeTwrMwr({ ...baseReturns, c0: 10000, c1: 10000, c2: 10000 });

    expect(early.grossTwr).toBeCloseTo(late.grossTwr, 10);
    expect(early.annualizedTwr).toBeCloseTo(flat.annualizedTwr, 10);
    expect(early.annualizedMwr).not.toBeCloseTo(late.annualizedMwr, 2);
  });

  it('collapses MWR exactly onto TWR when interim cash flows are zero', () => {
    const result = computeTwrMwr({
      r1: 0.12,
      r2: -0.05,
      r3: 0.18,
      c0: 10000,
      c1: 0,
      c2: 0,
      periodsPerYear: 4,
    });

    expect(result.mwrConverged).toBe(true);
    expect(result.periodicMwr).toBeCloseTo(result.periodicTwr, 9);
    expect(result.annualizedMwr).toBeCloseTo(result.annualizedTwr, 9);
    expect(result.timingSpreadAnnual).toBeCloseTo(0, 9);
  });

  it('detects multiple sign changes and handles degenerate cash flows safely', () => {
    // Classic non-conventional cash-flow sequence with multiple roots
    const multi = solveIrrDetailed([-100, 230, -132]);
    expect(multi.multipleSignChanges).toBe(true);
    expect(multi.signChanges).toBe(2);
    expect(multi.converged).toBe(true);
    expect(computeNpv([-100, 230, -132], multi.irr)).toBeCloseTo(0, 6);

    // Same-sign cash flows have no IRR
    const noRoot = solveIrrDetailed([-100, -50, -20]);
    expect(noRoot.converged).toBe(false);
    expect(Number.isNaN(noRoot.irr)).toBe(true);
  });

  it('sanitizes NaN/extreme inputs and clamps withdrawals above portfolio balance', () => {
    const extreme = computeTwrMwr({
      ...DEFAULT_TWR_MWR_PARAMS,
      r1: Number.NaN,
      r2: -5,
      r3: 20,
      c0: -100,
      c1: -99999,
      c2: 500,
      periodsPerYear: 7,
    });

    expect(extreme.periodsPerYear).toBe(4);
    expect(extreme.anyWithdrawalClamped).toBe(true);
    expect(extreme.endingValue).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(extreme.annualizedTwr)).toBe(true);
    expect(extreme.npvCurvePoints.every((p) => Number.isFinite(p.rate) && Number.isFinite(p.npv))).toBe(true);
  });

  it('matches finite-difference derivative of NPV(r) analytically', () => {
    const cfs = [-1000, -10000, -1000, 13805];
    const h = 1e-6;
    for (const r of [-0.35, 0.0, 0.072357, 0.25]) {
      const analytic = computeNpvDerivative(cfs, r);
      const numeric = (computeNpv(cfs, r + h) - computeNpv(cfs, r - h)) / (2 * h);
      expect(analytic).toBeCloseTo(numeric, 4);
    }
    expect(Number.isNaN(computeNpvDerivative(cfs, -1))).toBe(true);
  });

  it('enforces withdrawal dynamicBounds and handles early full liquidation cleanly', () => {
    // At c0 = 1000, r1 = -0.50 -> v1Pre = 500; c1 should be dynamically bounded to -500
    const bounded = canonicalizeParams(
      { ...DEFAULT_TWR_MWR_PARAMS, c0: 1000, r1: -0.5, c1: -8000, c2: -5000 },
      twrMwrDefinition.parameters,
    );
    expect(bounded.c1).toBe(-500);
    expect(bounded.c2).toBe(0);

    // Early liquidation at t = 1 yields exact IRR = r1 = -50%
    const res = computeTwrMwr(bounded);
    expect(res.endingValue).toBeCloseTo(0, 8);
    expect(res.mwrConverged).toBe(true);
    expect(res.periodicMwr).toBeCloseTo(-0.5, 6);
  });
});
