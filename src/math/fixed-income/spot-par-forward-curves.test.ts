import { describe, expect, it } from 'vitest';
import {
  CANADA_5Y_SPOTS,
  computeForwardSurfaceGrid,
  computeImpliedForwardRate,
  computeSpotParForward,
  DEFAULT_SPOT_PAR_FORWARD_PARAMS,
  deriveParRatesFromSpots,
  deriveSpotsFromOneYearForwards,
  priceBondByForwardRates,
  priceBondBySpotRates,
  solveBondYtm,
  SWITZERLAND_NEG_SPOTS,
  type SpotParForwardParams,
} from './spot-par-forward-curves';

describe('spot-par-forward-curves — 2027 CFA Level I V6 LM 9 worked examples', () => {
  it('1. Derives par rates from 4Y spot curve (V6 LM 9, PDF p. 231 / Curriculum p. 221)', () => {
    const spots = [0.05263, 0.05616, 0.06359, 0.07008];
    const parRates = deriveParRatesFromSpots(spots);

    expect(parRates).toHaveLength(4);
    expect(parRates[0]).toBeCloseTo(0.05263, 5);
    expect(parRates[1]).toBeCloseTo(0.05606, 4);
    // Exact unrounded algebra gives 6.3079% (curriculum rounds intermediate DFs to 6.306%)
    expect(parRates[2]).toBeCloseTo(0.06306, 3);
    expect(parRates[3]).toBeCloseTo(0.06899, 4);

    // Every par bond priced on these spots must equal 100.000
    for (let n = 1; n <= 4; n++) {
      const pv = priceBondBySpotRates(parRates[n - 1]!, spots.slice(0, n), 100);
      expect(pv).toBeCloseTo(100, 10);
    }
  });

  it('2. Computes implied forward rate 3y1y from Z_3 = 3.65% and Z_4 = 4.18% (V6 LM 9, PDF pp. 233-234)', () => {
    const ifr3y1y = computeImpliedForwardRate(0.0365, 3, 0.0418, 4);
    expect(ifr3y1y).toBeCloseTo(0.057863, 5);
  });

  it('3. Proves spot-vs-forward pricing equivalence on 4Y 3.75% bond (V6 LM 9, PDF p. 235)', () => {
    const oneYearForwards = [0.0188, 0.0277, 0.0354, 0.0412];
    const spots = deriveSpotsFromOneYearForwards(oneYearForwards);

    expect(spots[0]).toBeCloseTo(0.0188, 5);
    expect(spots[1]).toBeCloseTo(0.02324, 4);
    expect(spots[2]).toBeCloseTo(0.02728, 4);
    expect(spots[3]).toBeCloseTo(0.03074, 4);

    const pvSpot = priceBondBySpotRates(0.0375, spots, 100);
    const pvFwd = priceBondByForwardRates(0.0375, oneYearForwards, 100);

    expect(pvSpot).toBeCloseTo(102.637, 3);
    expect(pvFwd).toBeCloseTo(102.637, 3);
    expect(Math.abs(pvSpot - pvFwd)).toBeLessThan(1e-10);
  });

  it('4. Computes positive 9y1y forward rate (+0.537%) from Swiss negative spots (V6 LM 9, Exhibit 10 & QSet Q2)', () => {
    const ifr9y1y = computeImpliedForwardRate(-0.001945, 9, -0.001216, 10);
    expect(ifr9y1y).toBeGreaterThan(0);
    expect(ifr9y1y).toBeCloseTo(0.00537, 4);

    const out = computeSpotParForward({
      ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
      curveRegime: 2,
      forwardStart: 9,
      forwardTenor: 1,
    });
    expect(out.selectedForwardRate).toBeCloseTo(0.00537, 4);
    expect(out.hasNegativeRates).toBe(true);
    expect(out.tenors[8]!.spotRate).toBeCloseTo(SWITZERLAND_NEG_SPOTS[8]!, 6);
    expect(out.tenors[9]!.spotRate).toBeCloseTo(SWITZERLAND_NEG_SPOTS[9]!, 6);
  });

  it('5. Prices Canadian 5Y 1.00% bond and solves YTM = 1.104% (V6 LM 9, Example 1, PDF pp. 228-229)', () => {
    const spots5y = CANADA_5Y_SPOTS.slice(0, 5);
    const pv = priceBondBySpotRates(0.01, spots5y, 100);
    const ytm = solveBondYtm(pv, 0.01, 5, 100);

    expect(pv).toBeCloseTo(99.5, 2);
    expect(ytm).toBeCloseTo(0.01104, 4);

    const out = computeSpotParForward({
      ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
      curveRegime: 3,
      testBondCoupon: 0.01,
      testBondMaturity: 5,
    });
    expect(out.bondPriceBySpots).toBeCloseTo(99.5, 2);
    expect(out.bondYtm).toBeCloseTo(0.01104, 4);
    expect(out.pricingDiscrepancy).toBeLessThan(1e-10);
  });
});

describe('spot-par-forward-curves — analytical ordering identities & invariants', () => {
  it('enforces Fwd > Spot > Par on an upward-sloping positive spot curve', () => {
    const out = computeSpotParForward({
      ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
      curveRegime: 0,
      shortRateZ1: 0.015,
      curveSlope: 0.025,
      curveCurvature: 0.004,
    });

    expect(out.curveOrdering).toBe('upward-positive');
    expect(out.tenors[0]!.oneYearForward).toBeCloseTo(out.tenors[0]!.spotRate, 12);
    expect(out.tenors[0]!.parRate).toBeCloseTo(out.tenors[0]!.spotRate, 12);

    for (let i = 1; i < out.tenors.length; i++) {
      const pt = out.tenors[i]!;
      expect(pt.oneYearForward).toBeGreaterThan(pt.spotRate);
      expect(pt.spotRate).toBeGreaterThan(pt.parRate);
    }
  });

  it('enforces Fwd === Spot === Par on a flat term structure', () => {
    const out = computeSpotParForward({
      ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
      curveRegime: 0,
      shortRateZ1: 0.04,
      curveSlope: 0,
      curveCurvature: 0,
    });

    expect(out.curveOrdering).toBe('flat');
    for (const pt of out.tenors) {
      expect(pt.spotRate).toBeCloseTo(0.04, 12);
      expect(pt.parRate).toBeCloseTo(0.04, 12);
      expect(pt.oneYearForward).toBeCloseTo(0.04, 12);
    }
    expect(out.selectedForwardRate).toBeCloseTo(0.04, 12);
  });

  it('enforces Par > Spot > Fwd on an inverted spot curve', () => {
    const out = computeSpotParForward({
      ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
      curveRegime: 1,
    });

    expect(out.curveOrdering).toBe('inverted');
    for (let i = 1; i < out.tenors.length; i++) {
      const pt = out.tenors[i]!;
      expect(pt.parRate).toBeGreaterThan(pt.spotRate);
      expect(pt.spotRate).toBeGreaterThan(pt.oneYearForward);
    }
  });

  it('enforces Par > Spot on an upward-sloping negative spot curve (Switzerland)', () => {
    const out = computeSpotParForward({
      ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
      curveRegime: 2,
    });

    expect(out.curveOrdering).toBe('upward-negative');
    for (let i = 1; i < out.tenors.length; i++) {
      const pt = out.tenors[i]!;
      expect(pt.spotRate).toBeLessThan(0);
      expect(pt.parRate).toBeGreaterThan(pt.spotRate);
    }
  });

  it('guarantees PV_spot === PV_fwd to < 1e-10 across all regimes and maturities', () => {
    const regimes: Array<Partial<SpotParForwardParams>> = [
      { curveRegime: 0, shortRateZ1: 0.02, curveSlope: 0.03, curveCurvature: 0.015 },
      { curveRegime: 1 },
      { curveRegime: 2 },
      { curveRegime: 3 },
    ];

    for (const override of regimes) {
      for (const maturity of [2, 5, 10]) {
        const out = computeSpotParForward({
          ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
          ...override,
          testBondCoupon: 0.0425,
          testBondMaturity: maturity,
        });
        expect(Math.abs(out.bondPriceBySpots - out.bondPriceByForwards)).toBeLessThan(1e-10);
        expect(out.pricingDiscrepancy).toBeLessThan(1e-10);
      }
    }
  });

  it('masks A + tau > 10 with null in computeForwardSurfaceGrid and matches integer IFRs', () => {
    const params: SpotParForwardParams = {
      ...DEFAULT_SPOT_PAR_FORWARD_PARAMS,
      curveRegime: 0,
      shortRateZ1: 0.015,
      curveSlope: 0.025,
      curveCurvature: 0.004,
    };

    const grid = computeForwardSurfaceGrid(params, 25);
    expect(grid.xValues).toHaveLength(25);
    expect(grid.yValues).toHaveLength(25);
    expect(grid.values).toHaveLength(25);

    let nullCount = 0;
    let validCount = 0;
    for (let yIdx = 0; yIdx < grid.yValues.length; yIdx++) {
      const tau = grid.yValues[yIdx]!;
      for (let xIdx = 0; xIdx < grid.xValues.length; xIdx++) {
        const a = grid.xValues[xIdx]!;
        const val = grid.values[yIdx]![xIdx]!;
        if (a + tau > 10 + 1e-9) {
          expect(val).toBeNull();
          nullCount += 1;
        } else {
          expect(val).not.toBeNull();
          expect(Number.isFinite(val)).toBe(true);
          validCount += 1;
        }
      }
    }

    expect(nullCount).toBeGreaterThan(0);
    expect(validCount).toBeGreaterThan(0);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

    // At gridSize = 9, xValues = [1..9] and yValues = [1..9] exactly -> must match computeSpotParForward
    const exactGrid = computeForwardSurfaceGrid(params, 9);
    const computed = computeSpotParForward({ ...params, forwardStart: 3, forwardTenor: 2 });
    // xIdx = 2 -> A = 3; yIdx = 1 -> tau = 2
    expect(exactGrid.values[1]![2]).toBeCloseTo(computed.selectedForwardRate, 12);
  });

  it('sanitizes non-finite inputs, extreme negative rates, and out-of-range forward tenors', () => {
    const out = computeSpotParForward({
      curveRegime: Number.NaN,
      shortRateZ1: -0.99,
      curveSlope: -0.99,
      curveCurvature: Number.POSITIVE_INFINITY,
      forwardStart: 9,
      forwardTenor: 7, // exceeds 10 - 9 = 1
      testBondCoupon: -0.5,
      testBondMaturity: 25,
    });

    expect(out.selectedForwardStart).toBe(9);
    expect(out.selectedForwardTenor).toBe(1);
    expect(out.selectedForwardEnd).toBe(10);
    expect(out.testBondMaturity).toBe(10);
    expect(Number.isFinite(out.selectedForwardRate)).toBe(true);
    expect(Number.isFinite(out.bondPriceBySpots)).toBe(true);
    expect(Number.isFinite(out.bondYtm)).toBe(true);
    for (const pt of out.tenors) {
      expect(1 + pt.spotRate).toBeGreaterThanOrEqual(0.05 - 1e-12);
      expect(Number.isFinite(pt.parRate)).toBe(true);
      expect(Number.isFinite(pt.oneYearForward)).toBe(true);
    }
  });
});
