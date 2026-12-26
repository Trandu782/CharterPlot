import { describe, expect, it } from 'vitest';
import {
  buildBinomialHeatmapGrid,
  computeBinomialOption,
  computeCashflowAdditivity,
  computeForwardRateBridge,
  computeFxForwardParity,
  DEFAULT_CASHFLOW_ADDITIVITY_PARAMS,
} from './cashflow-additivity';

describe('cashflow-additivity math engine (2027 CFA L1 Vol 1 LM 4)', () => {
  it('verifies implied 1-year forward rate worked example (Vol 1 LM 4, PDF p. 175)', () => {
    const res = computeForwardRateBridge(0.025, 0.035, 0.04509756, 100);
    expect(res.fv2).toBeCloseTo(107.1225, 4);
    expect(res.fv2).toBeCloseTo(107.12, 2);
    expect(res.impliedF12).toBeCloseTo(0.04509756, 6);
    expect(res.impliedF12 * 100).toBeCloseTo(4.51, 2);
    expect(res.hasArbitrage).toBe(false);
    expect(res.arbitrageDirection).toBe('none');
  });

  it('detects forward rate arbitrage when market quote deviates from implied F_{1,2}', () => {
    const highQuote = computeForwardRateBridge(0.025, 0.035, 0.06, 100);
    expect(highQuote.hasArbitrage).toBe(true);
    expect(highQuote.arbitrageDirection).toBe('lend-rollover');
    expect(highQuote.arbitrageProfitAtT2).toBeCloseTo(100 * 1.025 * 1.06 - 107.1225, 4);

    const lowQuote = computeForwardRateBridge(0.025, 0.035, 0.03, 100);
    expect(lowQuote.hasArbitrage).toBe(true);
    expect(lowQuote.arbitrageDirection).toBe('lock-2y');
    expect(lowQuote.arbitrageProfitAtT2).toBeCloseTo(107.1225 - 100 * 1.025 * 1.03, 4);
  });

  it('verifies USD/JPY 6-month FX forward parity worked example (Vol 1 LM 4, Exhibit 17, PDF pp. 177-178)', () => {
    const res = computeFxForwardParity(134.4, 0.0005, 0.02, 0.5);
    expect(res.forwardRate).toBeCloseTo(133.096, 3);
    expect(res.isDiscount).toBe(true);
    expect(res.isPremium).toBe(false);
    expect(res.forwardPoints).toBeLessThan(0);
  });

  it('verifies one-period binomial call & put worked example (Vol 1 LM 4, Exhibits 18-20, PDF pp. 180-184)', () => {
    const callTree = computeBinomialOption(40, 56, 32, 50, 0.05, 0);
    expect(callTree.isNoArbitrage).toBe(true);
    expect(callTree.violationReason).toBeNull();

    // Call assertions
    expect(callTree.call.payoffUp).toBeCloseTo(6, 6);
    expect(callTree.call.payoffDown).toBeCloseTo(0, 6);
    expect(callTree.call.hedgeRatio).toBeCloseTo(0.25, 6);
    expect(callTree.call.replicatedValueUp).toBeCloseTo(8, 6);
    expect(callTree.call.replicatedValueDown).toBeCloseTo(8, 6);
    expect(callTree.call.optionPrice).toBeCloseTo(2.380952, 5);

    // Put assertions
    expect(callTree.put.payoffUp).toBeCloseTo(0, 6);
    expect(callTree.put.payoffDown).toBeCloseTo(18, 6);
    expect(callTree.put.hedgeRatio).toBeCloseTo(0.75, 6);
    expect(callTree.put.replicatedValueUp).toBeCloseTo(42, 6);
    expect(callTree.put.replicatedValueDown).toBeCloseTo(42, 6);
    expect(callTree.put.optionPrice).toBeCloseTo(10.0, 6);

    // Put mode sets active to put
    const putTree = computeBinomialOption(40, 56, 32, 50, 0.05, 1);
    expect(putTree.active.optionPrice).toBeCloseTo(10.0, 6);
  });

  it('satisfies put-call parity and risk-free replicating portfolio invariants', () => {
    const cases = [
      { s: 40, u: 56, d: 32, k: 50, r: 0.05 },
      { s: 100, u: 125, d: 80, k: 95, r: 0.04 },
      { s: 75, u: 90, d: 60, k: 75, r: 0.02 },
    ];
    for (const c of cases) {
      const res = computeBinomialOption(c.s, c.u, c.d, c.k, c.r, 0);
      expect(res.parityHolds).toBe(true);
      expect(res.parityLhs).toBeCloseTo(res.parityRhs, 10);
      expect(res.call.replicatedValueUp).toBeCloseTo(res.call.replicatedValueDown, 10);
      expect(res.put.replicatedValueUp).toBeCloseTo(res.put.replicatedValueDown, 10);
    }
  });

  it('detects no-arbitrage bound violations S1d < S0*(1+r) < S1u', () => {
    const lowSpot = computeBinomialOption(25, 56, 32, 50, 0.05, 0);
    expect(lowSpot.isNoArbitrage).toBe(false);
    expect(lowSpot.violationReason).toContain('≤ S₁ᵈ');

    const highSpot = computeBinomialOption(60, 56, 32, 50, 0.05, 0);
    expect(highSpot.isNoArbitrage).toBe(false);
    expect(highSpot.violationReason).toContain('≥ S₁ᵘ');

    const degenerate = computeBinomialOption(40, 32, 32, 50, 0.05, 0);
    expect(degenerate.isNoArbitrage).toBe(false);
    expect(degenerate.violationReason).toContain('non-degenerate');
  });

  it('masks out-of-bounds no-arbitrage cells as null in the 2D heatmap grid', () => {
    const grid = buildBinomialHeatmapGrid(56, 32, 0.05, 0, 20, 12);
    expect(grid.xValues).toHaveLength(20);
    expect(grid.yValues).toHaveLength(12);
    const flat = grid.values.flat();
    expect(flat.some((v) => v === null)).toBe(true);
    expect(flat.some((v) => v !== null && Number.isFinite(v))).toBe(true);
  });

  it('sanitizes NaN and undefined inputs safely inside computeCashflowAdditivity', () => {
    const res = computeCashflowAdditivity({
      ...DEFAULT_CASHFLOW_ADDITIVITY_PARAMS,
      spotPrice: Number.NaN,
      spotRate1Y: Number.POSITIVE_INFINITY,
      fxSpot: Number.NaN,
      workspaceMode: 99,
      optionType: -3,
    });
    expect(res.workspaceMode).toBe(0);
    expect(res.optionType).toBe(0);
    expect(Number.isFinite(res.binomial.call.optionPrice)).toBe(true);
    expect(Number.isFinite(res.forward.impliedF12)).toBe(true);
    expect(Number.isFinite(res.fx.forwardRate)).toBe(true);
  });
});
