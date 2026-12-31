import { describe, expect, it } from 'vitest';
import {
  computeEvBookMarketBridge,
  DEFAULT_EV_BRIDGE_PARAMS,
  EV_BRIDGE_VIEW_MODES,
  LM5_PEER_SEEDS,
  type EvBridgeParams,
} from './ev-book-market-bridge';

function makeParams(overrides: Partial<EvBridgeParams>): EvBridgeParams {
  return {
    ...DEFAULT_EV_BRIDGE_PARAMS,
    ...overrides,
  } as EvBridgeParams;
}

describe('ev-book-market-bridge (2027 CFA L1 Volume 5, LM 5)', () => {
  it('matches LM 5 case study: ACL (INR) enterprise value, EV/EBITDA, and P/E', () => {
    // Source: 2027 CFA L1 V5 LM 5, PDF pp. 133-134 (Advani Cargo Ltd.)
    const result = computeEvBookMarketBridge(
      makeParams({
        sharePrice: 95,
        sharesOutstanding: 10,
        bookValueEquity: 600,
        marketValueDebt: 500,
        marketValuePreferred: 0,
        cashAndStInv: 100,
        reportedNetIncome: 100,
        oneTimeGain: 0,
        ebitda: 150,
      }),
    );

    expect(result.marketCap).toBeCloseTo(950, 6);
    expect(result.netDebt).toBeCloseTo(400, 6);
    expect(result.isNetCash).toBe(false);
    expect(result.enterpriseValue).toBeCloseTo(1350, 6);
    expect(result.evToEbitda).toBeCloseTo(9.0, 6);
    expect(result.reportedPe).toBeCloseTo(9.5, 6);
    expect(result.adjustedPe).toBeCloseTo(9.5, 6);
    expect(result.peAdjustmentDelta).toBeCloseTo(0, 6);
  });

  it('matches LM 5 case study: BRW (AUD) with 50% non-recurring one-time gain adjustment', () => {
    // Source: 2027 CFA L1 V5 LM 5, PDF pp. 133-134 & 143 (Bairnsworth)
    const result = computeEvBookMarketBridge(
      makeParams({
        sharePrice: 50,
        sharesOutstanding: 0.4,
        bookValueEquity: 12,
        marketValueDebt: 12,
        marketValuePreferred: 0,
        cashAndStInv: 3,
        reportedNetIncome: 2.75,
        oneTimeGain: 1.375,
        ebitda: 4,
      }),
    );

    expect(result.marketCap).toBeCloseTo(20, 6);
    expect(result.netDebt).toBeCloseTo(9, 6);
    expect(result.enterpriseValue).toBeCloseTo(29, 6);
    expect(result.evToEbitda).toBeCloseTo(7.25, 6);
    expect(result.adjustedNetIncome).toBeCloseTo(1.375, 6);
    expect(result.reportedPe).toBeCloseTo(20 / 2.75, 6);
    expect(result.adjustedPe).toBeCloseTo(14.545455, 5);
    expect(result.adjustedPe!).toBeGreaterThan(result.reportedPe!);
  });

  it('matches LM 5 case study: CEC (JPY) enterprise value, EV/EBITDA, and P/E', () => {
    // Source: 2027 CFA L1 V5 LM 5, PDF pp. 133-134 (Chidori Express)
    const result = computeEvBookMarketBridge(
      makeParams({
        sharePrice: 450,
        sharesOutstanding: 2,
        bookValueEquity: 750,
        marketValueDebt: 1100,
        marketValuePreferred: 0,
        cashAndStInv: 200,
        reportedNetIncome: 120,
        oneTimeGain: 0,
        ebitda: 300,
      }),
    );

    expect(result.marketCap).toBeCloseTo(900, 6);
    expect(result.netDebt).toBeCloseTo(900, 6);
    expect(result.enterpriseValue).toBeCloseTo(1800, 6);
    expect(result.evToEbitda).toBeCloseTo(6.0, 6);
    expect(result.reportedPe).toBeCloseTo(7.5, 6);
    expect(result.adjustedPe).toBeCloseTo(7.5, 6);
  });

  it('matches LM 5 knowledge check: price-value convergence expected return', () => {
    // Source: 2027 CFA L1 V5 LM 5, PDF p. 122: IV = 26.59, P = 21.65 -> E(r) = 22.82%
    const result = computeEvBookMarketBridge(
      makeParams({
        sharePrice: 21.65,
        intrinsicValue: 26.59,
      }),
    );

    expect(result.convergenceReturn).toBeCloseTo(0.2281755, 6);
    expect(result.convergenceReturn * 100).toBeCloseTo(22.82, 2);
  });

  it('handles negative book value of equity (buyback regime like MCD Exhibit 5) without NaN', () => {
    const result = computeEvBookMarketBridge(
      makeParams({
        sharePrice: 95,
        sharesOutstanding: 10,
        bookValueEquity: -200,
      }),
    );

    expect(result.pbValid).toBe(false);
    expect(result.priceToBook).toBeNull();
    expect(result.bookValuePerShare).toBeCloseTo(-20, 6);
    expect(result.marketToBookGap).toBeCloseTo(1150, 6);
    expect(Number.isFinite(result.enterpriseValue)).toBe(true);
    expect(result.bridgeSteps[0]?.kind).toBe('negative-base');
    expect(result.bridgeSteps[0]?.end).toBeCloseTo(-200, 6);
    expect(result.bridgeSteps[1]?.start).toBeCloseTo(-200, 6);
    expect(result.bridgeSteps[1]?.end).toBeCloseTo(950, 6);
  });

  it('flags net-cash firms when cash exceeds debt plus preferred so EV < MVE', () => {
    const result = computeEvBookMarketBridge(
      makeParams({
        sharePrice: 100,
        sharesOutstanding: 10,
        marketValueDebt: 200,
        marketValuePreferred: 50,
        cashAndStInv: 600,
      }),
    );

    expect(result.marketCap).toBeCloseTo(1000, 6);
    expect(result.totalDebtAndPref).toBeCloseTo(250, 6);
    expect(result.netDebt).toBeCloseTo(-350, 6);
    expect(result.isNetCash).toBe(true);
    expect(result.enterpriseValue).toBeCloseTo(650, 6);
    expect(result.enterpriseValue).toBeLessThan(result.marketCap);
  });

  it('guards trailing P/E when adjusted net income is zero or negative', () => {
    const zeroResult = computeEvBookMarketBridge(
      makeParams({
        reportedNetIncome: 100,
        oneTimeGain: 100,
      }),
    );
    expect(zeroResult.adjustedNetIncome).toBeCloseTo(0, 6);
    expect(zeroResult.adjustedPeValid).toBe(false);
    expect(zeroResult.adjustedPe).toBeNull();
    expect(zeroResult.peAdjustmentDelta).toBeNull();

    const negResult = computeEvBookMarketBridge(
      makeParams({
        reportedNetIncome: 80,
        oneTimeGain: 120,
      }),
    );
    expect(negResult.adjustedNetIncome).toBeCloseTo(-40, 6);
    expect(negResult.adjustedPeValid).toBe(false);
    expect(negResult.adjustedPe).toBeNull();
    expect(negResult.reportedPeValid).toBe(true);
    expect(Number.isFinite(negResult.reportedPe!)).toBe(true);
  });

  it('sanitizes non-finite inputs (NaN, Infinity) to safe finite values', () => {
    const result = computeEvBookMarketBridge({
      viewMode: EV_BRIDGE_VIEW_MODES.BRIDGE,
      sharePrice: Number.NaN,
      sharesOutstanding: Number.POSITIVE_INFINITY,
      bookValueEquity: Number.NaN,
      marketValueDebt: Number.NEGATIVE_INFINITY,
      marketValuePreferred: Number.NaN,
      cashAndStInv: Number.POSITIVE_INFINITY,
      reportedNetIncome: Number.NaN,
      oneTimeGain: Number.NaN,
      ebitda: 0,
      intrinsicValue: Number.NaN,
    });

    expect(Number.isFinite(result.marketCap)).toBe(true);
    expect(Number.isFinite(result.enterpriseValue)).toBe(true);
    expect(Number.isFinite(result.convergenceReturn)).toBe(true);
    expect(result.evToEbitda === null || Number.isFinite(result.evToEbitda)).toBe(true);
    expect(result.adjustedPe === null || Number.isFinite(result.adjustedPe)).toBe(true);
    expect(result.priceToBook === null || Number.isFinite(result.priceToBook)).toBe(true);
  });

  it('reconciles waterfall steps and populates all three LM 5 peers consistently', () => {
    const result = computeEvBookMarketBridge(
      makeParams({
        marketValuePreferred: 80,
      }),
    );

    const lastStep = result.bridgeSteps[result.bridgeSteps.length - 1];
    expect(lastStep?.id).toBe('ev');
    expect(lastStep?.end).toBeCloseTo(result.enterpriseValue, 6);
    expect(result.peers).toHaveLength(LM5_PEER_SEEDS.length + 1);

    const acl = result.peers.find((p) => p.id === 'acl');
    const brw = result.peers.find((p) => p.id === 'brw');
    const cec = result.peers.find((p) => p.id === 'cec');

    expect(acl?.evToEbitda).toBeCloseTo(9.0, 6);
    expect(brw?.evToEbitda).toBeCloseTo(7.25, 6);
    expect(brw?.adjustedPe).toBeCloseTo(20 / 1.375, 6);
    expect(cec?.evToEbitda).toBeCloseTo(6.0, 6);
    expect(result.lowestEvEbitdaPeerLabel).toContain('CEC (JPY)');
  });
});
