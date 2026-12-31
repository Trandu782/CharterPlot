import { describe, expect, it } from 'vitest';
import {
  computeInterestRateSwap,
  computePeriodicSettlement,
  computeSwapMtmGrid,
  computeSyntheticFixedLoan,
  DEFAULT_INTEREST_RATE_SWAP_PARAMS,
  LM7_EX1_ZERO_RATES,
  solveParSwapRateFromZeros,
} from './interest-rate-swap';

describe('interest-rate-swap math engine (2027 CFA L1 V7 LM 2 & LM 7)', () => {
  it('matches LM 7 Example 1 — 3-Year Par Swap Rate from bootstrapped zero rates', () => {
    const res = solveParSwapRateFromZeros(LM7_EX1_ZERO_RATES, 1);

    // Implied forward rates: 2.3960%, 4.4536%, 5.1719%
    expect(res.impliedForwards[0]).toBeCloseTo(0.02396, 6);
    expect(res.impliedForwards[1]).toBeCloseTo(0.044536, 5);
    expect(res.impliedForwards[2]).toBeCloseTo(0.051719, 5);

    // PV(floating) ≈ 0.111016–0.111017, sum(DF) ≈ 2.800545, s_3 ≈ 3.9641%
    expect(res.pvFloating).toBeCloseTo(0.111017, 5);
    expect(res.sumDiscountFactors).toBeCloseTo(2.800545, 5);
    expect(res.parSwapRate).toBeCloseTo(0.039641, 5);

    // Engine preset 1 matches LM 7 Ex. 1 directly
    const engine = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 1,
      notional: 100_000_000,
      parallelShift: 0,
      elapsedPeriods: 0,
    });
    expect(engine.originalParRate).toBeCloseTo(0.039641, 5);
    expect(engine.initialSumDf).toBeCloseTo(2.800545, 5);
    expect(engine.mtmValue).toBeCloseTo(0, 6);
  });

  it('satisfies analytical identities: par rate equivalence, V_0 = 0, and pay-fixed = -receive-fixed', () => {
    for (const freq of [1, 2, 4] as const) {
      const zeros = [0.015, 0.022, 0.028, 0.033, 0.037, 0.041];
      const par = solveParSwapRateFromZeros(zeros, freq);
      expect(Math.abs(par.parSwapRateByIfr - par.parSwapRateByDf)).toBeLessThan(1e-9);
    }

    const inception = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 0,
      tenorYears: 4,
      frequency: 2,
      shortRate: 0.02,
      curveSlope: 0.025,
      parallelShift: 0,
      elapsedPeriods: 0,
    });
    expect(Math.abs(inception.mtmValue)).toBeLessThan(1e-6);

    const payFixed = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 0,
      positionSide: 1,
      parallelShift: 0.0075,
      elapsedPeriods: 2,
    });
    const receiveFixed = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 0,
      positionSide: -1,
      parallelShift: 0.0075,
      elapsedPeriods: 2,
    });
    expect(payFixed.mtmValue).toBeCloseTo(-receiveFixed.mtmValue, 6);
    expect(payFixed.mtmValue).toBeGreaterThan(0);
    expect(receiveFixed.mtmValue).toBeLessThan(0);
  });

  it('matches LM 7 Examples 2 & 3 — Esterr Inc. CAD 250M quarterly pay-fixed swap', () => {
    const notional = 250_000_000;
    const sN = 0.0205;
    const period = 0.25;
    const loanSpread = 0.015;

    // LM 7 Ex. 2: Synthetic fixed rate = 3.55% (CAD 2,218,750/quarter) regardless of MRR
    const highMrr = computeSyntheticFixedLoan(0.0375, sN, loanSpread, notional, period);
    const lowMrr = computeSyntheticFixedLoan(0.0125, sN, loanSpread, notional, period);
    expect(highMrr.syntheticFixedRate).toBeCloseTo(0.0355, 8);
    expect(highMrr.netInterestExpense).toBeCloseTo(2_218_750, 2);
    expect(lowMrr.netInterestExpense).toBeCloseTo(2_218_750, 2);

    // LM 7 Ex. 3: Period 1 (MRR 0.50%) -> -968,750; Period 2 (MRR 0.74%) -> -818,750
    const p1 = computePeriodicSettlement(0.005, sN, notional, period, 1);
    const p2 = computePeriodicSettlement(0.0074, sN, notional, period, 1);
    expect(p1).toBeCloseTo(-968_750, 2);
    expect(p2).toBeCloseTo(-818_750, 2);

    // Engine preset 2 (Esterr Inc. 14Q) reproduces exact par rate, settlements, and positive roll-down MTM after Period 2
    const atInception = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 2,
      positionSide: 1,
      notional,
      loanSpread,
      parallelShift: 0,
      elapsedPeriods: 0,
    });
    expect(atInception.originalParRate).toBeCloseTo(0.0205, 5);
    expect(atInception.periods[0]!.periodicSettlement).toBeCloseTo(-968_750, 1);
    expect(atInception.periods[1]!.periodicSettlement).toBeCloseTo(-818_750, 1);
    expect(atInception.syntheticFixedRate).toBeCloseTo(0.0355, 5);
    expect(atInception.syntheticFixedPeriodicExpense).toBeCloseTo(2_218_750, 1);

    const afterPeriod2 = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 2,
      positionSide: 1,
      notional,
      parallelShift: 0,
      elapsedPeriods: 2,
    });
    expect(afterPeriod2.newParRate).toBeGreaterThan(afterPeriod2.originalParRate);
    expect(afterPeriod2.mtmValue).toBeGreaterThan(0);
    expect(afterPeriod2.rollDownMtm).toBeCloseTo(afterPeriod2.mtmValue, 6);
  });

  it('matches LM 2 Ex. 4 and LM 7 Ex. 4 — Fyleton GBP 200M receive-fixed settlements', () => {
    const notional = 200_000_000;
    const period = 0.5;

    // LM 2 Ex. 4: receive 2.25%, pay 6m MRR 1.95% -> +GBP 300,000
    const lm2Ex4 = computePeriodicSettlement(0.0195, 0.0225, notional, period, -1);
    expect(lm2Ex4).toBeCloseTo(300_000, 2);

    // LM 7 Ex. 4: receive 2.38%, pay 6m MRR 0.71% -> +GBP 1,670,000
    const lm7Ex4 = computePeriodicSettlement(0.0071, 0.0238, notional, period, -1);
    expect(lm7Ex4).toBeCloseTo(1_670_000, 2);

    // Engine preset 3 (Fyleton 6S) reproduces exact Period 1 receipt and negative roll-down MTM for receive-fixed
    const fyleton = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 3,
      positionSide: -1,
      notional,
      parallelShift: 0,
      elapsedPeriods: 0,
    });
    expect(fyleton.originalParRate).toBeCloseTo(0.0238, 5);
    expect(fyleton.periods[0]!.periodicSettlement).toBeCloseTo(1_670_000, 1);

    const fyletonAfter1 = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 3,
      positionSide: -1,
      notional,
      parallelShift: 0,
      elapsedPeriods: 1,
    });
    expect(fyletonAfter1.mtmValue).toBeLessThan(0);
  });

  it('handles edge cases: flat curve, inverted roll-down, k clamping, extreme negative shifts, NaN sanitization, and grid generation', () => {
    // Flat curve: IFR_i = z_i = s_N and roll-down MTM = 0 for all k
    const flat = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 0,
      tenorYears: 3,
      frequency: 2,
      shortRate: 0.04,
      curveSlope: 0,
      parallelShift: 0,
      elapsedPeriods: 3,
    });
    expect(flat.originalParRate).toBeCloseTo(0.04, 8);
    expect(flat.newParRate).toBeCloseTo(0.04, 8);
    expect(Math.abs(flat.mtmValue)).toBeLessThan(1e-6);

    // Inverted curve roll-down: pay-fixed MTM < 0 as early high IFRs drop off
    const inverted = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 0,
      positionSide: 1,
      tenorYears: 3,
      frequency: 2,
      shortRate: 0.055,
      curveSlope: -0.025,
      parallelShift: 0,
      elapsedPeriods: 2,
    });
    expect(inverted.newParRate).toBeLessThan(inverted.originalParRate);
    expect(inverted.mtmValue).toBeLessThan(0);

    // Elapsed period k clamping (k > N - 1 and k < 0)
    const clampedHigh = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 1,
      elapsedPeriods: 99,
    });
    expect(clampedHigh.elapsedPeriods).toBe(2);
    expect(clampedHigh.remainingPeriods).toBe(1);

    const clampedLow = computeInterestRateSwap({
      ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
      curvePreset: 1,
      elapsedPeriods: -5,
    });
    expect(clampedLow.elapsedPeriods).toBe(0);

    // Extreme negative shift + NaN sanitization stay finite
    const extreme = computeInterestRateSwap({
      curvePreset: Number.NaN,
      positionSide: Number.NaN,
      notional: Number.NaN,
      tenorYears: Number.NaN,
      frequency: Number.NaN,
      shortRate: -0.02,
      curveSlope: -0.04,
      parallelShift: -0.05,
      elapsedPeriods: Number.NaN,
      loanSpread: Number.NaN,
    });
    expect(Number.isFinite(extreme.originalParRate)).toBe(true);
    expect(Number.isFinite(extreme.newParRate)).toBe(true);
    expect(Number.isFinite(extreme.mtmValue)).toBe(true);

    // 2D Heatmap grid dimensions and monotonicity across Δr for pay-fixed
    const grid = computeSwapMtmGrid(
      {
        ...DEFAULT_INTEREST_RATE_SWAP_PARAMS,
        curvePreset: 2,
        positionSide: 1,
      },
      15,
    );
    expect(grid.xValues.length).toBe(15);
    expect(grid.yValues.length).toBe(14);
    expect(grid.values.length).toBe(14);
    expect(grid.values[0]!.length).toBe(15);
    expect(grid.values[0]![14]!).toBeGreaterThan(grid.values[0]![0]!);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
  });
});
