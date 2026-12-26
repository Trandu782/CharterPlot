import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FISCAL_MULTIPLIER_PARAMS,
  computeBalancedBudgetImpact,
  computeFiscalMultiplier,
  computeFiscalMultiplierHeatmap,
} from './fiscal-multiplier';

describe('fiscal-multiplier math engine (2027 CFA L1 V2 LM 3: Fiscal Policy)', () => {
  it('matches Worked Example 1 — Exhibit 10 MPC, MPS, and simple multiplier (V2 LM 3 PDF p. 104)', () => {
    const disposableIncome = 100 - 20;
    const mpc = 72 / disposableIncome; // 0.90
    const out = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      mpc,
      taxRate: 0,
      spendingImpulse: 1,
      policyMode: 0,
    });

    expect(out.mpc).toBeCloseTo(0.9, 6);
    expect(out.mps).toBeCloseTo(0.1, 6);
    expect(out.simpleMultiplier).toBeCloseTo(10.0, 6);
    expect(out.fiscalMultiplier).toBeCloseTo(10.0, 6);
  });

  it('matches Worked Example 2 — tax-adjusted fiscal multiplier (V2 LM 3 PDF p. 105)', () => {
    const out = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      mpc: 0.9,
      taxRate: 0.2,
      spendingImpulse: 1,
      rounds: 12,
      policyMode: 0,
    });

    expect(out.commonRatio).toBeCloseTo(0.72, 6);
    expect(out.fiscalMultiplier).toBeCloseTo(1 / 0.28, 6);
    expect(out.fiscalMultiplier).toBeCloseTo(3.57, 2);
    expect(out.asymptoteDeltaY).toBeCloseTo(1 / 0.28, 6);
    expect(out.series[0]?.roundDeltaY).toBeCloseTo(1.0, 6);
    expect(out.series[1]?.roundDeltaY).toBeCloseTo(0.72, 6);
    expect(out.series[2]?.roundDeltaY).toBeCloseTo(0.5184, 6);
    // Round leakage identity: t + s(1 - t) === 1 - c(1 - t)
    expect(out.taxLeakagePerRound + out.savingLeakagePerRound).toBeCloseTo(
      out.perRoundLeakage,
      8,
    );
  });

  it('matches Worked Example 3 — balanced-budget initial impulse and multiplier (V2 LM 3 PDF p. 105)', () => {
    const bb = computeBalancedBudgetImpact(200, 0.9);
    expect(bb.spendingChange).toBe(200);
    expect(bb.taxChange).toBe(200);
    expect(bb.consumptionDrop).toBeCloseTo(180, 6);
    expect(bb.initialNetImpulse).toBeCloseTo(20, 6);
    expect(bb.endogenousBalancedBudgetMultiplier).toBeCloseTo(1.0, 6);
    expect(bb.fullOutputChange).toBeCloseTo(200, 6);

    const out = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      mpc: 0.9,
      taxRate: 0.2,
      spendingImpulse: 20,
      rounds: 16,
      policyMode: 1,
    });
    expect(out.balancedBudget.consumptionDrop).toBeCloseTo(18, 6);
    expect(out.balancedBudget.initialNetImpulse).toBeCloseTo(2, 6);
    expect(out.effectiveMultiplier).toBeCloseTo(1.0, 6);
    expect(out.asymptoteDeltaY).toBeCloseTo(20, 6);
    expect(out.series[0]?.roundDeltaY).toBeCloseTo(2, 6);
  });

  it('enforces monotonic partial-sum convergence toward asymptote in both modes', () => {
    for (const policyMode of [0, 1] as const) {
      const out = computeFiscalMultiplier({
        mpc: 0.85,
        taxRate: 0.2,
        spendingImpulse: 10,
        rounds: 16,
        policyMode,
      });

      for (let i = 1; i < out.series.length; i++) {
        expect(out.series[i]!.cumulativeDeltaY).toBeGreaterThan(
          out.series[i - 1]!.cumulativeDeltaY,
        );
        expect(Math.abs(out.series[i]!.roundDeltaY)).toBeLessThan(
          Math.abs(out.series[i - 1]!.roundDeltaY),
        );
      }
      expect(out.displayedCumulativeDeltaY).toBeLessThan(out.asymptoteDeltaY);
      expect(out.convergenceFraction).toBeGreaterThan(0);
      expect(out.convergenceFraction).toBeLessThan(1);
    }
  });

  it('strictly decreases fiscalMultiplier as tax rate rises and collapses to simpleMultiplier at t = 0', () => {
    const t0 = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      taxRate: 0,
    });
    const t15 = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      taxRate: 0.15,
    });
    const t40 = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      taxRate: 0.4,
    });

    expect(t0.fiscalMultiplier).toBeCloseTo(t0.simpleMultiplier, 10);
    expect(t0.fiscalMultiplier).toBeGreaterThan(t15.fiscalMultiplier);
    expect(t15.fiscalMultiplier).toBeGreaterThan(t40.fiscalMultiplier);
  });

  it('mirrors signs cleanly for negative spending impulses (fiscal contraction)', () => {
    const pos = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      spendingImpulse: 15,
      policyMode: 0,
    });
    const neg = computeFiscalMultiplier({
      ...DEFAULT_FISCAL_MULTIPLIER_PARAMS,
      spendingImpulse: -15,
      policyMode: 0,
    });

    expect(neg.asymptoteDeltaY).toBeCloseTo(-pos.asymptoteDeltaY, 8);
    expect(neg.displayedCumulativeDeltaY).toBeCloseTo(
      -pos.displayedCumulativeDeltaY,
      8,
    );
    expect(neg.series[0]!.roundDeltaY).toBeCloseTo(-pos.series[0]!.roundDeltaY, 8);
    expect(neg.convergenceFraction).toBeCloseTo(pos.convergenceFraction, 8);
  });

  it('sanitizes NaN, Infinity, and out-of-bounds inputs safely', () => {
    const out = computeFiscalMultiplier({
      mpc: Number.NaN,
      taxRate: Number.POSITIVE_INFINITY,
      spendingImpulse: 999,
      rounds: -5,
      policyMode: 99,
    });

    expect(Number.isFinite(out.fiscalMultiplier)).toBe(true);
    expect(Number.isFinite(out.asymptoteDeltaY)).toBe(true);
    expect(out.mpc).toBe(DEFAULT_FISCAL_MULTIPLIER_PARAMS.mpc);
    expect(out.taxRate).toBe(DEFAULT_FISCAL_MULTIPLIER_PARAMS.taxRate);
    expect(out.spendingImpulse).toBe(50);
    expect(out.rounds).toBe(4);
    expect(out.policyMode).toBe(0);
  });

  it('generates a finite positive 25x25 multiplier heatmap monotonic in c and t', () => {
    const grid = computeFiscalMultiplierHeatmap(25);
    expect(grid.xValues).toHaveLength(25);
    expect(grid.yValues).toHaveLength(25);
    expect(grid.values).toHaveLength(25);

    for (let y = 0; y < 25; y++) {
      expect(grid.values[y]).toHaveLength(25);
      for (let x = 0; x < 25; x++) {
        const val = grid.values[y]![x];
        expect(val).not.toBeNull();
        expect(Number.isFinite(val)).toBe(true);
        expect(val!).toBeGreaterThanOrEqual(1.0);
        if (x > 0) {
          expect(val!).toBeGreaterThan(grid.values[y]![x - 1]!);
        }
        if (y > 0) {
          expect(val!).toBeLessThan(grid.values[y - 1]![x]!);
        }
      }
    }
  });
});
