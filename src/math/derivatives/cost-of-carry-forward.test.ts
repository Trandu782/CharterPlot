import { describe, expect, it } from 'vitest';
import {
  computeCostOfCarry,
  computeCostOfCarryGrid,
  DEFAULT_COST_OF_CARRY_PARAMS,
  presentValueDiscreteCashFlow,
  type CostOfCarryParams,
} from './cost-of-carry-forward';

function makeParams(overrides: Partial<CostOfCarryParams>): CostOfCarryParams {
  return {
    ...DEFAULT_COST_OF_CARRY_PARAMS,
    ...overrides,
  } as CostOfCarryParams;
}

describe('computeCostOfCarry — 2027 CFA Level I V7 LM 4 worked examples', () => {
  it('verifies LM 4 Ex. 1: Procam Gold cash-and-carry arbitrage', () => {
    const res = computeCostOfCarry(
      makeParams({
        mode: 0,
        spotPrice: 1770,
        riskFreeRate: 0.02,
        pvIncome: 0,
        pvStorageCost: 0,
        maturity: 0.25,
        marketForwardPrice: 1792.13,
      }),
    );

    const multiplier = 100;
    const loanRepaymentTotal = res.noArbitrageForward * multiplier;
    const arbProfitTotal = res.arbitrageProfit * multiplier;

    expect(res.noArbitrageForward).toBeCloseTo(1778.7844, 3);
    expect(loanRepaymentTotal).toBeCloseTo(177878.44, 2);
    expect(res.arbitrageDirection).toBe('cash-and-carry');
    expect(res.arbitrageProfit).toBeCloseTo(13.3456, 3);
    expect(arbProfitTotal).toBeCloseTo(1334.56, 2);
  });

  it('verifies LM 4 Ex. 4: Hightest Unilever equity forward with quarterly dividends', () => {
    const pvDiv1 = presentValueDiscreteCashFlow(0.3, 0.05, 0.25);
    const pvDiv2 = presentValueDiscreteCashFlow(0.3, 0.05, 0.5);
    const pvDividends = pvDiv1 + pvDiv2;

    expect(pvDividends).toBeCloseTo(0.5891, 4);

    const res = computeCostOfCarry(
      makeParams({
        mode: 0,
        spotPrice: 50,
        riskFreeRate: 0.05,
        pvIncome: pvDividends,
        pvStorageCost: 0,
        maturity: 0.5,
        marketForwardPrice: 50.6311,
      }),
    );

    expect(res.baselineForward).toBeCloseTo(51.2348, 2);
    expect(res.noArbitrageForward).toBeCloseTo(50.6311, 4);
  });

  it('verifies LM 4 Ex. 5: VFO NIFTY 50 continuous index futures', () => {
    const res = computeCostOfCarry(
      makeParams({
        mode: 1,
        spotPrice: 15200,
        riskFreeRate: 0.04,
        dividendYield: 0.022,
        carryCostRate: 0,
        maturity: 0.25,
        marketForwardPrice: 15268.55,
      }),
    );

    expect(res.noArbitrageForward).toBeCloseTo(15268.55, 2);
    expect(res.carryRegime).toBe('Contango');
    expect(res.netCarryRate).toBeCloseTo(0.018, 6);
  });

  it('verifies LM 4 Ex. 6: AUD/USD continuous FX forward (forward premium)', () => {
    const res = computeCostOfCarry(
      makeParams({
        mode: 2,
        spotPrice: 1.3335,
        foreignRate: 0.0005,
        riskFreeRate: 0.002,
        maturity: 0.5,
        marketForwardPrice: 1.3325,
      }),
    );

    expect(res.noArbitrageForward).toBeCloseTo(1.3325, 4);
    expect(res.carryRegime).toBe('Backwardation');
    expect(res.netCarryRate).toBeCloseTo(-0.0015, 6);
  });

  it('verifies LM 4 Ex. 7: Montau KRW/EUR FX forward with negative domestic rate', () => {
    const res = computeCostOfCarry(
      makeParams({
        mode: 2,
        spotPrice: 1300,
        foreignRate: 0.0075,
        riskFreeRate: -0.0025,
        maturity: 75 / 365,
        marketForwardPrice: 1302.67,
      }),
    );

    expect(res.noArbitrageForward).toBeCloseTo(1302.67, 2);
    expect(res.carryRegime).toBe('Contango');
    expect(res.netCarryRate).toBeCloseTo(0.01, 6);
  });

  it('verifies LM 4 Ex. 8: Procam Gold forward with storage cost at maturity', () => {
    const pvStorage = presentValueDiscreteCashFlow(2.0, 0.02, 0.25);
    expect(pvStorage).toBeCloseTo(1.9901, 4);

    const res = computeCostOfCarry(
      makeParams({
        mode: 0,
        spotPrice: 1783.28,
        riskFreeRate: 0.02,
        pvIncome: 0,
        pvStorageCost: pvStorage,
        maturity: 0.25,
        marketForwardPrice: 1794.13,
      }),
    );

    expect(res.noArbitrageForward).toBeCloseTo(1794.13, 2);
    expect(res.carryRegime).toBe('Contango');
  });
});

describe('computeCostOfCarry — invariants, arbitrage direction & edge-case guards', () => {
  it('identifies reverse cash-and-carry when market forward is below no-arbitrage value', () => {
    const res = computeCostOfCarry(
      makeParams({
        mode: 0,
        spotPrice: 100,
        riskFreeRate: 0.05,
        pvIncome: 0,
        pvStorageCost: 0,
        maturity: 1.0,
        marketForwardPrice: 102,
      }),
    );

    expect(res.noArbitrageForward).toBeCloseTo(105, 6);
    expect(res.arbitrageDirection).toBe('reverse-cash-and-carry');
    expect(res.mispricing).toBeCloseTo(-3, 6);
    expect(res.arbitrageProfit).toBeCloseTo(3, 6);
  });

  it('collapses to flat carry and zero basis on the zero net-carry contour', () => {
    const indexFlat = computeCostOfCarry(
      makeParams({
        mode: 1,
        spotPrice: 100,
        riskFreeRate: 0.04,
        carryCostRate: 0.01,
        dividendYield: 0.05,
        maturity: 2.0,
        marketForwardPrice: 100,
      }),
    );

    expect(indexFlat.netCarryRate).toBeCloseTo(0, 8);
    expect(indexFlat.forwardBasis).toBeCloseTo(0, 8);
    expect(indexFlat.carryRegime).toBe('Flat carry');
    expect(indexFlat.arbitrageDirection).toBe('fair-value');
    expect(indexFlat.arbitrageProfit).toBe(0);

    const fxFlat = computeCostOfCarry(
      makeParams({
        mode: 2,
        spotPrice: 1.25,
        foreignRate: 0.03,
        riskFreeRate: 0.03,
        maturity: 1.5,
        marketForwardPrice: 1.25,
      }),
    );

    expect(fxFlat.forwardBasis).toBeCloseTo(0, 8);
    expect(fxFlat.carryRegime).toBe('Flat carry');
  });

  it('produces valid term-structure curve starting at S_0 and matching F_0(T) at maturity', () => {
    const res = computeCostOfCarry(
      makeParams({
        mode: 1,
        spotPrice: 100,
        riskFreeRate: 0.04,
        dividendYield: 0.02,
        carryCostRate: 0.01,
        maturity: 1.0,
      }),
    );

    expect(res.curve.length).toBeGreaterThan(20);
    expect(res.curve[0]!.t).toBe(0);
    expect(res.curve[0]!.activeForward).toBeCloseTo(100, 6);
    expect(res.curve[0]!.baselineForward).toBeCloseTo(100, 6);
    for (const pt of res.curve) {
      expect(Number.isFinite(pt.activeForward)).toBe(true);
      expect(pt.costDominatedForward).toBeGreaterThanOrEqual(pt.benefitDominatedForward);
    }
  });

  it('builds a finite 2D basis grid spanning contango and backwardation', () => {
    const grid = computeCostOfCarryGrid(DEFAULT_COST_OF_CARRY_PARAMS, 21);

    expect(grid.xValues).toHaveLength(21);
    expect(grid.yValues).toHaveLength(21);
    expect(grid.values).toHaveLength(21);
    expect(grid.minVal).toBeLessThan(0);
    expect(grid.clampedMaxVal).toBeGreaterThan(0);

    for (const row of grid.values) {
      expect(row).toHaveLength(21);
      for (const cell of row) {
        expect(cell).not.toBeNull();
        expect(Number.isFinite(cell)).toBe(true);
      }
    }
  });

  it('sanitizes NaN and Infinity inputs cleanly without throwing or returning NaN', () => {
    const res = computeCostOfCarry(
      makeParams({
        mode: Number.NaN,
        spotPrice: Number.NaN,
        riskFreeRate: Number.POSITIVE_INFINITY,
        foreignRate: Number.NEGATIVE_INFINITY,
        pvIncome: Number.NaN,
        pvStorageCost: -10,
        dividendYield: Number.NaN,
        carryCostRate: Number.POSITIVE_INFINITY,
        maturity: Number.NaN,
        marketForwardPrice: Number.NaN,
      }),
    );

    expect(Number.isFinite(res.noArbitrageForward)).toBe(true);
    expect(Number.isFinite(res.forwardBasis)).toBe(true);
    expect(Number.isFinite(res.netCarryRate)).toBe(true);
    expect(Number.isFinite(res.arbitrageProfit)).toBe(true);
  });
});
