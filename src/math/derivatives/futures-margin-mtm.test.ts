import { describe, expect, it } from 'vitest';
import {
  computeForwardVsFuturesMtm,
  computeFuturesMarginMtm,
  computeImplicitLeverage,
  computeMarginPathFromPrices,
  DEFAULT_FUTURES_MARGIN_MTM_PARAMS,
} from './futures-margin-mtm';

describe('futures-margin-mtm (CFA L1 V7 LM 2, LM 3, LM 6)', () => {
  it('matches LM 2 Ex. 3 Procam 6-Day Gold Futures margin account exactly', () => {
    const prices = [1792.13, 1797.13, 1786.25, 1782.19, 1777.45, 1779.5, 1780.5];
    const res = computeMarginPathFromPrices(prices, {
      contractSize: 100,
      initialMargin: 4950,
      maintenanceMargin: 4500,
      positionSide: 1,
    });

    // Day T-5: +500 / 5450 / call 0
    expect(res.days[1]!.dailyMtm).toBeCloseTo(500, 6);
    expect(res.days[1]!.preCallBalance).toBeCloseTo(5450, 6);
    expect(res.days[1]!.marginCall).toBeCloseTo(0, 6);
    expect(res.days[1]!.postCallBalance).toBeCloseTo(5450, 6);

    // Day T-4: -1088 / pre 4362 / call 588 / post 4950
    expect(res.days[2]!.dailyMtm).toBeCloseTo(-1088, 6);
    expect(res.days[2]!.preCallBalance).toBeCloseTo(4362, 6);
    expect(res.days[2]!.breachedMaintenance).toBe(true);
    expect(res.days[2]!.marginCall).toBeCloseTo(588, 6);
    expect(res.days[2]!.postCallBalance).toBeCloseTo(4950, 6);

    // Day T-3: -406 / 4544 / call 0
    expect(res.days[3]!.dailyMtm).toBeCloseTo(-406, 6);
    expect(res.days[3]!.preCallBalance).toBeCloseTo(4544, 6);
    expect(res.days[3]!.breachedMaintenance).toBe(false);
    expect(res.days[3]!.marginCall).toBeCloseTo(0, 6);
    expect(res.days[3]!.postCallBalance).toBeCloseTo(4544, 6);

    // Day T-2: -474 / pre 4070 / call 880 / post 4950
    expect(res.days[4]!.dailyMtm).toBeCloseTo(-474, 6);
    expect(res.days[4]!.preCallBalance).toBeCloseTo(4070, 6);
    expect(res.days[4]!.breachedMaintenance).toBe(true);
    expect(res.days[4]!.marginCall).toBeCloseTo(880, 6);
    expect(res.days[4]!.postCallBalance).toBeCloseTo(4950, 6);

    // Day T-1: +205 / 5155 / call 0
    expect(res.days[5]!.dailyMtm).toBeCloseTo(205, 6);
    expect(res.days[5]!.preCallBalance).toBeCloseTo(5155, 6);
    expect(res.days[5]!.marginCall).toBeCloseTo(0, 6);
    expect(res.days[5]!.postCallBalance).toBeCloseTo(5155, 6);

    // Day T: +100 / 5255 / call 0
    expect(res.days[6]!.dailyMtm).toBeCloseTo(100, 6);
    expect(res.days[6]!.preCallBalance).toBeCloseTo(5255, 6);
    expect(res.days[6]!.marginCall).toBeCloseTo(0, 6);
    expect(res.days[6]!.postCallBalance).toBeCloseTo(5255, 6);

    // Totals & reconciliation
    expect(res.totalMarginCalls).toBeCloseTo(1468, 6);
    expect(res.netMarginReturn).toBeCloseTo(305, 6);
    expect(res.cumulativeMtm).toBeCloseTo(-1163, 6);
    expect(res.breachCount).toBe(2);
    expect(Math.abs(res.reconciliationDiff)).toBeLessThan(1e-9);
  });

  it('matches default computeFuturesMarginMtm output to LM 2 Ex. 3', () => {
    const res = computeFuturesMarginMtm(DEFAULT_FUTURES_MARGIN_MTM_PARAMS);
    expect(res.totalMarginCalls).toBeCloseTo(1468, 6);
    expect(res.netMarginReturn).toBeCloseTo(305, 6);
    expect(res.cumulativeMtm).toBeCloseTo(-1163, 6);
    expect(res.endingBalance).toBeCloseTo(5255, 6);
    expect(Math.abs(res.reconciliationDiff)).toBeLessThan(1e-9);
  });

  it('matches LM 3 Ex. 4 & 5 Spot vs. Futures implicit leverage', () => {
    const lev = computeImplicitLeverage({
      spotInitial: 1770,
      futuresInitial: 1792.13,
      spotTerminal: 1780.5,
      contractSize: 100,
      initialMargin: 4950,
      borrowingRate: 0.05,
      tenorYears: 0.25,
      positionSide: 1,
    });

    expect(lev.spotFinancingCost).toBeCloseTo(2212.5, 2);
    expect(lev.futuresMarginFinancingCost).toBeCloseTo(61.875, 4);
    expect(Number(lev.futuresMarginFinancingCost.toFixed(2))).toBe(61.88);
    expect(lev.spotReturn * 100).toBeCloseTo(0.593, 2);
    expect(lev.futuresReturnOnMargin * 100).toBeCloseTo(-23.495, 2);
    expect(lev.leveragedSpotReturn * 100).toBeCloseTo(47.46, 1);
    // Unrounded 61.875 gives -1879.60%; PDF rounded 61.88 gives -1879.44%
    expect(lev.leveragedFuturesReturn * 100).toBeCloseTo(-1879.44, 0);
  });

  it('matches LM 6 Ex. 3 Forward vs. Futures Day 1 MTM reset', () => {
    const res = computeForwardVsFuturesMtm({
      initialForwardPrice: 1778.76,
      initialFuturesPrice: 1778.76,
      riskFreeRate: 0.02,
      day1FuturesPrice: 1773.76,
      day1SpotPrice: 1765.12,
      remainingYears: 90 / 365,
      contractSize: 100,
      positionSide: 1,
    });

    expect(res.futuresRealizedMtm).toBeCloseTo(-500, 6);
    expect(res.futuresResetValue).toBe(0);
    expect(res.futuresMarginCall).toBeCloseTo(500, 6);
    expect(res.forwardUnrealizedMtmPerUnit).toBeCloseTo(-4.98, 2);
    expect(res.forwardUnrealizedMtmTotal).toBeCloseTo(-497.64, 0);
  });

  it('satisfies cumulative MTM reconciliation identity and short position mirror', () => {
    const longRes = computeFuturesMarginMtm({
      ...DEFAULT_FUTURES_MARGIN_MTM_PARAMS,
      positionSide: 1,
      shockMultiplier: 1.5,
    });
    const shortRes = computeFuturesMarginMtm({
      ...DEFAULT_FUTURES_MARGIN_MTM_PARAMS,
      positionSide: -1,
      shockMultiplier: 1.5,
    });

    expect(Math.abs(longRes.reconciliationDiff)).toBeLessThan(1e-9);
    expect(Math.abs(shortRes.reconciliationDiff)).toBeLessThan(1e-9);
    expect(shortRes.cumulativeMtm).toBeCloseTo(-longRes.cumulativeMtm, 6);
    expect(longRes.days.slice(1).map((d) => d.dailyMtm)).toEqual(
      shortRes.days.slice(1).map((d) => (d.dailyMtm === 0 ? 0 : -d.dailyMtm)),
    );
  });

  it('clamps maintenanceMargin <= initialMargin and sanitizes non-finite inputs', () => {
    const clamped = computeFuturesMarginMtm({
      ...DEFAULT_FUTURES_MARGIN_MTM_PARAMS,
      initialMargin: 4000,
      maintenanceMargin: 6000,
    });
    expect(clamped.effectiveMaintenanceMargin).toBe(4000);
    expect(clamped.effectiveMaintenanceMargin).toBeLessThanOrEqual(
      clamped.effectiveInitialMargin,
    );

    const sanitized = computeFuturesMarginMtm({
      positionSide: Number.NaN,
      viewMode: Number.POSITIVE_INFINITY,
      initialFuturesPrice: Number.NaN,
      contractSize: Number.NEGATIVE_INFINITY,
      initialMargin: Number.NaN,
      maintenanceMargin: Number.NaN,
      shockMultiplier: Number.NaN,
      borrowingRate: Number.NaN,
    });

    expect(Number.isFinite(sanitized.endingBalance)).toBe(true);
    expect(Number.isFinite(sanitized.cumulativeMtm)).toBe(true);
    expect(Number.isFinite(sanitized.totalMarginCalls)).toBe(true);
    expect(Number.isFinite(sanitized.leverage.spotReturn)).toBe(true);
    expect(Number.isFinite(sanitized.leverage.futuresReturnOnMargin)).toBe(true);
    expect(sanitized.sanitizedPositionSide).toBe(1);
    expect(sanitized.sanitizedViewMode).toBe(0);
    expect(Math.abs(sanitized.reconciliationDiff)).toBeLessThan(1e-9);
  });
});
