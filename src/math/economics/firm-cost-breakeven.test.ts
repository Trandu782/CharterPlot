import { describe, expect, it } from 'vitest';
import {
  classifyShutdownDecision,
  computeFirmCostBreakeven,
  DEFAULT_FIRM_COST_PARAMS,
  evaluateDiscreteCostSchedule,
  getMaxSafeV2,
} from './firm-cost-breakeven';

describe('Firm cost, breakeven, and shutdown engine (2027 CFA L1 V2 LM 1)', () => {
  it('verifies Example 1 — WR International discrete schedule (V2 LM 1, PDF pp. 19–20)', () => {
    const tcValues = [
      100000, 170000, 240000, 300000, 360000, 420000, 480000, 550000, 640000,
      710000, 800000,
    ];
    const rows = tcValues.map((tc, i) => {
      const q = i * 10;
      return { q, tc, price: 10000 - 25 * q };
    });

    const summary = evaluateDiscreteCostSchedule(rows);

    expect(summary.breakevenQuantities).toEqual([40, 80]);
    expect(summary.rows[4]?.tr).toBe(360000);
    expect(summary.rows[4]?.tc).toBe(360000);
    expect(summary.rows[4]?.profit).toBe(0);
    expect(summary.rows[8]?.tr).toBe(640000);
    expect(summary.rows[8]?.tc).toBe(640000);
    expect(summary.rows[8]?.profit).toBe(0);

    expect(summary.profitableRange).toEqual({ minQ: 40, maxQ: 80 });
    expect(summary.maxProfitRow.q).toBe(60);
    expect(summary.maxProfitRow.price).toBe(8500);
    expect(summary.maxProfitRow.tr).toBe(510000);
    expect(summary.maxProfitRow.tc).toBe(480000);
    expect(summary.maxProfitRow.profit).toBe(30000);
    expect(summary.zeroOutputLoss).toBe(-100000);
  });

  it('verifies Example 2 — London business SR operate vs shutdown decision (V2 LM 1, PDF p. 21)', () => {
    const tfc = 1_000_000;
    const tvc = 1_500_000;

    // Case A: TR = 2,000,000 -> loss 500,000 < TFC -> operate in SR, exit in LR
    const caseA = classifyShutdownDecision(2_000_000, tvc, tfc);
    expect(caseA.profit).toBe(-500_000);
    expect(caseA.netAdvantageOfOperating).toBe(500_000);
    expect(caseA.shortRunAction).toBe('operate');
    expect(caseA.longRunAction).toBe('exit');
    expect(caseA.decision).toBe('operate-sr-exit-lr');

    // Case B: TR = 1,300,000 -> loss 1,200,000 > TFC -> shut down in SR (saves 200,000), exit in LR
    const caseB = classifyShutdownDecision(1_300_000, tvc, tfc);
    expect(caseB.profit).toBe(-1_200_000);
    expect(caseB.netAdvantageOfOperating).toBe(-200_000);
    expect(caseB.shortRunAction).toBe('shutdown');
    expect(caseB.longRunAction).toBe('exit');
    expect(caseB.decision).toBe('shutdown-sr-exit-lr');
  });

  it('verifies Practice Problem 4 — minimum LR stay-in-market TR (V2 LM 1, PDF pp. 53, 56)', () => {
    const result = classifyShutdownDecision(7_000_000, 4_000_000, 3_000_000);
    expect(result.minLongRunTr).toBe(7_000_000);
    expect(result.profit).toBe(0);
    expect(result.longRunAction).toBe('stay');

    const below = classifyShutdownDecision(6_999_999, 4_000_000, 3_000_000);
    expect(below.longRunAction).toBe('exit');
  });

  it('satisfies analytical identities: SMC crosses AVC and ATC at their exact minimums', () => {
    const res = computeFirmCostBreakeven(DEFAULT_FIRM_COST_PARAMS);
    const { v1, v3 } = DEFAULT_FIRM_COST_PARAMS;
    const v2 = res.effectiveV2;

    const smcAtMinAvc = v1 - 2 * v2 * res.minAvcQ + 3 * v3 * res.minAvcQ ** 2;
    const smcAtMinAtc = v1 - 2 * v2 * res.minAtcQ + 3 * v3 * res.minAtcQ ** 2;

    expect(smcAtMinAvc).toBeCloseTo(res.shutdownPrice, 8);
    expect(smcAtMinAtc).toBeCloseTo(res.breakevenPrice, 8);
    expect(res.minAtcQ).toBeGreaterThan(res.minAvcQ);
    expect(res.breakevenPrice).toBeGreaterThan(res.shutdownPrice);
  });

  it('matches finite-difference dSTC/dQ against analytical SMC(Q)', () => {
    const p = DEFAULT_FIRM_COST_PARAMS;
    const res = computeFirmCostBreakeven(p);
    const h = 1e-4;
    const stc = (q: number) => p.tfc + p.v1 * q - res.effectiveV2 * q ** 2 + p.v3 * q ** 3;

    for (const q of [20, 50, 75, 100]) {
      const fd = (stc(q + h) - stc(q - h)) / (2 * h);
      const exact = p.v1 - 2 * res.effectiveV2 * q + 3 * p.v3 * q ** 2;
      expect(fd).toBeCloseTo(exact, 5);
    }
  });

  it('classifies perfect competition regimes accurately across price thresholds', () => {
    const base = computeFirmCostBreakeven(DEFAULT_FIRM_COST_PARAMS);

    const profitable = computeFirmCostBreakeven({
      ...DEFAULT_FIRM_COST_PARAMS,
      marketPrice: base.breakevenPrice + 15,
    });
    expect(profitable.optimalDecision.decision).toBe('operate-profit');
    expect(profitable.qStar).toBeGreaterThan(base.minAtcQ);
    expect(profitable.mrAtQStar).toBeCloseTo(profitable.smcAtQStar, 6);

    const srOperateLrExit = computeFirmCostBreakeven({
      ...DEFAULT_FIRM_COST_PARAMS,
      marketPrice: (base.shutdownPrice + base.breakevenPrice) / 2,
    });
    expect(srOperateLrExit.optimalDecision.decision).toBe('operate-sr-exit-lr');
    expect(srOperateLrExit.qStar).toBeGreaterThan(base.minAvcQ);
    expect(srOperateLrExit.profitAtQStar).toBeLessThan(0);
    expect(srOperateLrExit.profitAtQStar).toBeGreaterThan(-DEFAULT_FIRM_COST_PARAMS.tfc);

    const shutdown = computeFirmCostBreakeven({
      ...DEFAULT_FIRM_COST_PARAMS,
      marketPrice: base.shutdownPrice - 5,
    });
    expect(shutdown.optimalDecision.decision).toBe('shutdown-sr-exit-lr');
    expect(shutdown.qStar).toBe(0);
    expect(shutdown.profitAtQStar).toBe(-DEFAULT_FIRM_COST_PARAMS.tfc);
  });

  it('solves imperfect competition profit maximization with MR = SMC and P > MR', () => {
    const res = computeFirmCostBreakeven({
      ...DEFAULT_FIRM_COST_PARAMS,
      marketRegime: 1,
      demandIntercept: 150,
      demandSlope: 0.8,
    });

    expect(res.qStar).toBeGreaterThan(0);
    expect(res.mrAtQStar).toBeCloseTo(res.smcAtQStar, 6);
    expect(res.priceAtQStar).toBeGreaterThan(res.mrAtQStar);
    expect(res.profitBand).not.toBeNull();
    expect(res.qStar).toBeGreaterThan(res.profitBand!.lowerQ);
    expect(res.qStar).toBeLessThan(res.profitBand!.upperQ);
  });

  it('builds a valid LRAC lower envelope tangent to all 5 SATC plant curves', () => {
    const res = computeFirmCostBreakeven({
      ...DEFAULT_FIRM_COST_PARAMS,
      marketRegime: 2,
    });

    expect(res.lrac.plantCurves).toHaveLength(5);
    expect(res.lrac.mesQ).toBeCloseTo(res.minAtcQ, 6);
    for (const plant of res.lrac.plantCurves) {
      // Every sampled SATC point sits on or above the LRAC envelope
      for (const pt of plant.points) {
        const rel = (pt.q - res.lrac.mesQ) / res.lrac.mesQ;
        const lracVal = res.lrac.mesCost * (1 + 0.58 * rel * rel);
        expect(pt.satc).toBeGreaterThanOrEqual(lracVal - 1e-6);
      }
    }
  });

  it('guards v2 domain constraint and sanitizes NaN/invalid inputs', () => {
    const maxSafe = getMaxSafeV2(80, 0.01);
    const clamped = computeFirmCostBreakeven({
      ...DEFAULT_FIRM_COST_PARAMS,
      v2: 9.99,
    });
    expect(clamped.v2WasClamped).toBe(true);
    expect(clamped.effectiveV2).toBeCloseTo(maxSafe, 10);
    expect(clamped.minSmc).toBeGreaterThan(0);

    const sanitized = computeFirmCostBreakeven({
      marketRegime: Number.NaN,
      marketPrice: Number.POSITIVE_INFINITY,
      demandIntercept: Number.NaN,
      demandSlope: -5,
      tfc: -100,
      v1: Number.NaN,
      v2: Number.NaN,
      v3: 0,
      probeQ: Number.NaN,
    });
    expect(Number.isFinite(sanitized.shutdownPrice)).toBe(true);
    expect(Number.isFinite(sanitized.breakevenPrice)).toBe(true);
    expect(Number.isFinite(sanitized.profitAtQStar)).toBe(true);
    expect(sanitized.curvePoints.every((pt) => Number.isFinite(pt.smc))).toBe(true);
  });
});
