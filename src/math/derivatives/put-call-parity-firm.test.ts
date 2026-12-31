import { describe, expect, it } from 'vitest';
import {
  computePutCallParityFirm,
  DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS,
} from './put-call-parity-firm';

describe('put-call-parity-firm math engine', () => {
  it('matches 2027 CFA L1 V7 LM 9 Examples 1 & 2 (VFO Biomian parity & arbitrage)', () => {
    const res = computePutCallParityFirm({
      ...DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS,
      mode: 0,
      spotPrice: 295,
      strikePrice: 265,
      callPrice: 59,
      putPrice: 30,
      riskFreeRate: 0.04,
      timeYears: 0.5,
    });

    expect(res.pvStrike).toBeCloseTo(259.85, 2);
    expect(res.parityPutPrice).toBeCloseTo(23.85, 2);
    expect(res.protectivePutCost).toBeCloseTo(325.0, 2);
    expect(res.fiduciaryCallCost).toBeCloseTo(318.85, 2);
    expect(res.arbitrageProfit).toBeCloseTo(6.15, 2);
    expect(res.isArbitrage).toBe(true);
    expect(res.arbitrageDirection).toBe('sell-protective-buy-fiduciary');

    // Terminal net payoff is strictly 0 across ST < X, ST = X, and ST > X
    expect(res.arbitrageTable).toHaveLength(3);
    for (const row of res.arbitrageTable) {
      expect(row.netTerminalPayoff).toBeCloseTo(0, 10);
    }
  });

  it('reports no arbitrage when put trades at exact parity price', () => {
    const base = computePutCallParityFirm(DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS);
    const atParity = computePutCallParityFirm({
      ...DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS,
      putPrice: base.parityPutPrice,
    });

    expect(atParity.arbitrageProfit).toBeCloseTo(0, 10);
    expect(atParity.isArbitrage).toBe(false);
    expect(atParity.arbitrageDirection).toBe('no-arbitrage');
  });

  it('matches 2027 CFA L1 V7 LM 9 Example 3 (Covered Call replication)', () => {
    const res = computePutCallParityFirm({
      ...DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS,
      mode: 1,
      syntheticTarget: 3, // covered-call
      spotPrice: 295,
      strikePrice: 325,
      riskFreeRate: 0.04,
      timeYears: 0.5,
      putPrice: 56,
    });

    expect(res.parityCallPrice).toBeCloseTo(32.31, 2);
  });

  it('matches 2027 CFA L1 V7 LM 9 Example 4 (Put-Call Forward Parity)', () => {
    const res = computePutCallParityFirm({
      ...DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS,
      mode: 2,
      spotPrice: 295,
      strikePrice: 265,
      callPrice: 59,
      riskFreeRate: 0.04,
      timeYears: 0.5,
    });

    expect(res.forwardPrice).toBeCloseTo(295 * Math.pow(1.04, 0.5), 6);
    expect(res.forwardPrice).toBeCloseTo(300.84, 2);
    expect(res.forwardParityPutPrice).toBeCloseTo(23.85, 2);
    expect(res.forwardParityPutPrice).toBeCloseTo(res.parityPutPrice, 8);
  });

  it('maintains synthetic leg exact equivalence across all terminal prices ST', () => {
    const targets = [0, 1, 2, 3, 4]; // long-put, long-call, underlying, covered-call, rf-bond
    for (const syntheticTarget of targets) {
      const res = computePutCallParityFirm({
        ...DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS,
        mode: 1,
        syntheticTarget,
        spotPrice: 295,
        strikePrice: 265,
        callPrice: 59,
        putPrice: 23.853879,
        riskFreeRate: 0.04,
        timeYears: 0.5,
      });

      for (const pt of res.curvePoints) {
        expect(pt.syntheticReplicatingPayoff).toBeCloseTo(
          pt.syntheticTargetPayoff,
          9,
        );
        expect(pt.protectivePutPayoff).toBeCloseTo(pt.fiduciaryCallPayoff, 9);
        expect(pt.forwardFiduciaryPayoff).toBeCloseTo(
          pt.forwardProtectivePayoff,
          9,
        );
      }
    }
  });

  it('verifies firm value structural identities (Equity + Debt = VT and V0 = c0 + PV(D) - p0)', () => {
    const res = computePutCallParityFirm({
      ...DEFAULT_PUT_CALL_PARITY_FIRM_PARAMS,
      mode: 3,
      spotPrice: 295,
      strikePrice: 265,
      callPrice: 59,
      putPrice: 23.853879,
      riskFreeRate: 0.04,
      timeYears: 0.5,
    });

    expect(res.firmValueParity).toBeCloseTo(res.spotPrice, 9);
    expect(res.firmValueParity).toBeCloseTo(
      res.callPrice + res.pvStrike - res.parityPutPrice,
      9,
    );
    expect(res.riskyDebtValue).toBeCloseTo(
      res.pvStrike - res.defaultPutValue,
      9,
    );

    for (const pt of res.curvePoints) {
      expect(pt.equityPayoff + pt.debtPayoff).toBeCloseTo(pt.terminalPrice, 9);
      if (pt.terminalPrice < res.strikePrice) {
        expect(pt.equityPayoff).toBe(0);
        expect(pt.debtPayoff).toBeCloseTo(pt.terminalPrice, 9);
      } else {
        expect(pt.equityPayoff).toBeCloseTo(
          pt.terminalPrice - res.strikePrice,
          9,
        );
        expect(pt.debtPayoff).toBeCloseTo(res.strikePrice, 9);
      }
    }
  });

  it('sanitizes NaN, Infinity, and extreme domain inputs safely', () => {
    const res = computePutCallParityFirm({
      mode: Number.NaN,
      spotPrice: -50,
      strikePrice: Number.POSITIVE_INFINITY,
      riskFreeRate: -5,
      timeYears: 0,
      callPrice: Number.NaN,
      putPrice: -10,
      syntheticTarget: 99,
    });

    expect(Number.isFinite(res.pvStrike)).toBe(true);
    expect(Number.isFinite(res.parityPutPrice)).toBe(true);
    expect(Number.isFinite(res.forwardPrice)).toBe(true);
    expect(Number.isFinite(res.arbitrageProfit)).toBe(true);
    expect(res.spotPrice).toBeGreaterThan(0);
    expect(res.strikePrice).toBeGreaterThan(0);
    expect(1 + res.riskFreeRate).toBeGreaterThan(0.01);
    expect(res.curvePoints.length).toBeGreaterThan(10);
    for (const pt of res.curvePoints) {
      expect(Number.isFinite(pt.protectivePutPayoff)).toBe(true);
      expect(Number.isFinite(pt.fiduciaryCallPayoff)).toBe(true);
      expect(Number.isFinite(pt.equityPayoff)).toBe(true);
      expect(Number.isFinite(pt.debtPayoff)).toBe(true);
    }
  });
});
