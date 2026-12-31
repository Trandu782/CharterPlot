import { describe, expect, it } from 'vitest';
import {
  computeCoveredCall,
  computeLongCall,
  computeLongForward,
  computeLongPut,
  computeOptionForwardPayoff,
  computeShortCall,
  computeShortForward,
  computeShortPut,
  DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
  MODE_CALL,
  MODE_COVERED_CALL,
  MODE_PUT,
  MODE_VS_FORWARD,
  SIDE_LONG_OR_CALL,
  SIDE_SHORT_OR_PUT,
} from './option-forward-payoff';

describe('option-forward-payoff math engine (2027 CFA L1 Vol 7 LM 2 & LM 3)', () => {
  it('matches LM 2 Example 1 — Procam Gold Forward settlement', () => {
    // Long forward: F0(T) = $1,792.13/oz, ST = $1,780.50/oz, M = 100 oz
    const longFwd = computeLongForward(1792.13, 1780.5, 100);
    expect(longFwd.payoffPerUnit).toBeCloseTo(-11.63, 4);
    expect(longFwd.profitPerUnit).toBeCloseTo(-11.63, 4);
    expect(longFwd.totalProfit).toBeCloseTo(-1163.0, 2);

    const shortFwd = computeShortForward(1792.13, 1780.5, 100);
    expect(shortFwd.profitPerUnit).toBeCloseTo(11.63, 4);
    expect(shortFwd.totalProfit).toBeCloseTo(1163.0, 2);

    // Also verify via computeOptionForwardPayoff forward output
    const res = computeOptionForwardPayoff({
      ...DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
      mode: MODE_VS_FORWARD,
      side: SIDE_LONG_OR_CALL,
      strikePrice: 1792.13,
      spotAtMaturity: 1780.5,
      multiplier: 100,
    });
    expect(res.forwardProfitPerUnit).toBeCloseTo(-11.63, 4);
    expect(res.totalForwardProfit).toBeCloseTo(-1163.0, 2);
  });

  it('matches LM 2 Example 5 & Q1 — Hightest SIXV Long Call option', () => {
    const X = 1240;
    const c0 = 24.85;
    const M = 100;

    // ST = 1280 -> payoff 40, profit 15.15
    const at1280 = computeOptionForwardPayoff({
      ...DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
      mode: MODE_CALL,
      side: SIDE_LONG_OR_CALL,
      strikePrice: X,
      premium: c0,
      spotAtMaturity: 1280,
      multiplier: M,
    });
    expect(at1280.breakevenPrice).toBeCloseTo(1264.85, 4);
    expect(at1280.payoffPerUnit).toBeCloseTo(40, 4);
    expect(at1280.profitPerUnit).toBeCloseTo(15.15, 4);
    expect(at1280.totalPayoff).toBeCloseTo(4000, 2);
    expect(at1280.totalProfit).toBeCloseTo(1515, 2);
    expect(at1280.isUnlimitedMaxProfit).toBe(true);
    expect(at1280.maxLossPerUnit).toBeCloseTo(-24.85, 4);

    // ST = 1260 -> payoff 20, profit -4.85
    const at1260 = computeLongCall(X, c0, 1260, M);
    expect(at1260.payoffPerUnit).toBeCloseTo(20, 4);
    expect(at1260.profitPerUnit).toBeCloseTo(-4.85, 4);

    // ST = 1240 -> payoff 0, profit -24.85
    const at1240 = computeLongCall(X, c0, 1240, M);
    expect(at1240.payoffPerUnit).toBeCloseTo(0, 4);
    expect(at1240.profitPerUnit).toBeCloseTo(-24.85, 4);

    // ST = 1220 -> payoff 0, profit -24.85
    const at1220 = computeLongCall(X, c0, 1220, M);
    expect(at1220.payoffPerUnit).toBeCloseTo(0, 4);
    expect(at1220.profitPerUnit).toBeCloseTo(-24.85, 4);

    // Short call is exact zero-sum mirror
    const short1280 = computeShortCall(X, c0, 1280, M);
    expect(short1280.payoffPerUnit).toBeCloseTo(-40, 4);
    expect(short1280.profitPerUnit).toBeCloseTo(-15.15, 4);
  });

  it('matches LM 2 Options Question Set Q2 — Short Put max profit and max loss', () => {
    const res = computeOptionForwardPayoff({
      ...DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
      mode: MODE_PUT,
      side: SIDE_SHORT_OR_PUT,
      strikePrice: 30,
      premium: 5,
      spotAtMaturity: 0,
      multiplier: 1,
    });

    expect(res.maxProfitPerUnit).toBeCloseTo(5, 4);
    expect(res.maxLossPerUnit).toBeCloseTo(-25, 4);
    expect(res.breakevenPrice).toBeCloseTo(25, 4);
    expect(res.profitPerUnit).toBeCloseTo(-25, 4);

    const aboveStrike = computeShortPut(30, 5, 35, 1);
    expect(aboveStrike.profitPerUnit).toBeCloseTo(5, 4);
    expect(aboveStrike.payoffPerUnit).toBeCloseTo(0, 4);

    const longZero = computeLongPut(30, 5, 0, 1);
    expect(longZero.payoffPerUnit).toBeCloseTo(30, 4);
    expect(longZero.profitPerUnit).toBeCloseTo(25, 4);
  });

  it('satisfies forward vs. option crossover identities (LM 2 Exhibits 12-13)', () => {
    const F0 = 1240;
    const c0 = 24.85;
    const p0 = 21.5;

    // Long Forward vs. Long Call crossover at ST = F0(T) - c0
    const callCross = F0 - c0;
    const callVsFwd = computeOptionForwardPayoff({
      ...DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
      mode: MODE_VS_FORWARD,
      side: SIDE_LONG_OR_CALL,
      strikePrice: F0,
      premium: c0,
      spotAtMaturity: callCross,
    });
    expect(callVsFwd.crossoverPrice).toBeCloseTo(callCross, 6);
    expect(callVsFwd.profitPerUnit).toBeCloseTo(callVsFwd.forwardProfitPerUnit, 6);
    expect(callVsFwd.profitPerUnit).toBeCloseTo(-c0, 6);

    // Long Forward vs. Short Put crossover at ST = F0(T) + p0
    const putCross = F0 + p0;
    const putVsFwd = computeOptionForwardPayoff({
      ...DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
      mode: MODE_VS_FORWARD,
      side: SIDE_SHORT_OR_PUT,
      strikePrice: F0,
      premium: p0,
      spotAtMaturity: putCross,
    });
    expect(putVsFwd.crossoverPrice).toBeCloseTo(putCross, 6);
    expect(putVsFwd.profitPerUnit).toBeCloseTo(putVsFwd.forwardProfitPerUnit, 6);
    expect(putVsFwd.profitPerUnit).toBeCloseTo(p0, 6);
  });

  it('satisfies covered call decomposition identity (LM 3 Example 2)', () => {
    const s0 = 1180.95;
    const x = 1240;
    const c0 = 24.85;
    const testSpots = [1000, 1180.95, 1240, 1300];

    for (const sT of testSpots) {
      const cov = computeCoveredCall(s0, x, c0, sT, 100);
      const expected = sT - s0 - Math.max(0, sT - x) + c0;
      expect(cov.profitPerUnit).toBeCloseTo(expected, 6);
      expect(cov.profitPerUnit).toBeCloseTo(
        cov.stockPnlPerUnit + cov.shortCallProfitPerUnit,
        6,
      );
    }

    const res = computeOptionForwardPayoff({
      ...DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
      mode: MODE_COVERED_CALL,
      initialSpot: s0,
      strikePrice: x,
      premium: c0,
      spotAtMaturity: 1300,
    });
    // Capped upside above X is X - S0 + c0
    expect(res.maxProfitPerUnit).toBeCloseTo(x - s0 + c0, 6);
    expect(res.profitPerUnit).toBeCloseTo(x - s0 + c0, 6);
    expect(res.breakevenPrice).toBeCloseTo(s0 - c0, 6);
  });

  it('sanitizes non-finite inputs, guards put premium <= strike, and stays deterministic', () => {
    const dirty = computeOptionForwardPayoff({
      mode: Number.NaN,
      side: 99,
      strikePrice: -50,
      premium: Number.POSITIVE_INFINITY,
      spotAtMaturity: Number.NEGATIVE_INFINITY,
      initialSpot: Number.NaN,
      multiplier: 0,
    });
    expect(Number.isFinite(dirty.profitPerUnit)).toBe(true);
    expect(Number.isFinite(dirty.payoffPerUnit)).toBe(true);
    expect(dirty.strikePrice).toBeGreaterThan(0);
    expect(dirty.multiplier).toBeGreaterThanOrEqual(1);
    expect(dirty.curvePoints.length).toBeGreaterThan(20);

    // Put premium clamped to strike
    const clampedPut = computeOptionForwardPayoff({
      ...DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS,
      mode: MODE_PUT,
      side: SIDE_LONG_OR_CALL,
      strikePrice: 50,
      premium: 80,
      spotAtMaturity: 20,
    });
    expect(clampedPut.premium).toBe(50);

    // Determinism check
    const runA = computeOptionForwardPayoff(DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS);
    const runB = computeOptionForwardPayoff(DEFAULT_OPTION_FORWARD_PAYOFF_PARAMS);
    expect(runA).toEqual(runB);
  });
});
