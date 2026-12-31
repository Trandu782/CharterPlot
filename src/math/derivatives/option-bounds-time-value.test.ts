import { describe, expect, it } from 'vitest';
import {
  computeBsmPrice,
  computeOptionBounds,
  computeOptionBoundsGrid,
  DEFAULT_OPTION_BOUNDS_PARAMS,
  normalCdf,
  type OptionBoundsParams,
} from './option-bounds-time-value';

describe('option-bounds-time-value (2027 CFA L1 V7 LM 8)', () => {
  describe('Curriculum worked examples', () => {
    it('LM 8 Examples 1–3: European Put Exercise Value, Moneyness & Time Value', () => {
      // X = €1,000, S_t = €950, r = 1%, T - t = 0.5, observed p_t = €50
      const out = computeOptionBounds({
        ...DEFAULT_OPTION_BOUNDS_PARAMS,
        optionType: 1,
        exercisePrice: 1000,
        spotPrice: 950,
        riskFreeRate: 0.01,
        timeToExpiry: 0.5,
        observedPrice: 50,
        netIncomeYield: 0,
      });

      expect(out.moneyness).toBe('ITM');
      expect(out.moneynessAmount).toBeCloseTo(50, 6);
      expect(out.pvExercisePrice).toBeCloseTo(995.03719, 4);
      expect(out.exerciseValue).toBeCloseTo(45.04, 2);
      expect(out.observedTimeValue).toBeCloseTo(4.96, 2);
      expect(out.lowerBound).toBeCloseTo(45.04, 2);
      expect(out.upperBound).toBe(1000);
      expect(out.boundViolation).toBe('none');
    });

    it('LM 8 Example 4: European Call No-Arbitrage Lower & Upper Bounds', () => {
      // X = €1,000, S_t = €1,050, r = 1%, T - t = 0.5
      const out = computeOptionBounds({
        ...DEFAULT_OPTION_BOUNDS_PARAMS,
        optionType: 0,
        exercisePrice: 1000,
        spotPrice: 1050,
        riskFreeRate: 0.01,
        timeToExpiry: 0.5,
        observedPrice: 70,
        netIncomeYield: 0,
      });

      expect(out.moneyness).toBe('ITM');
      expect(out.moneynessAmount).toBeCloseTo(50, 6);
      expect(out.lowerBound).toBeCloseTo(54.96, 2);
      expect(out.upperBound).toBe(1050);
      expect(out.boundViolation).toBe('none');
    });

    it('LM 8 Introduction Q3: European Call Exercise & Time Value', () => {
      // X = GBP 50, S_t = GBP 57.50, r = 2%, T - t = 0.25, c_t = GBP 10
      const out = computeOptionBounds({
        ...DEFAULT_OPTION_BOUNDS_PARAMS,
        optionType: 0,
        exercisePrice: 50,
        spotPrice: 57.5,
        riskFreeRate: 0.02,
        timeToExpiry: 0.25,
        observedPrice: 10,
        netIncomeYield: 0,
      });

      expect(out.moneyness).toBe('ITM');
      expect(out.exerciseValue).toBeCloseTo(7.75, 2);
      expect(out.observedTimeValue).toBeCloseTo(2.25, 2);
      expect(out.boundViolation).toBe('none');
    });
  });

  describe('Analytical identities and no-arbitrage bounds', () => {
    it('BSM curve obeys no-arbitrage bounds everywhere for calls and puts (r >= 0, q = 0)', () => {
      const scenarios: OptionBoundsParams[] = [
        { ...DEFAULT_OPTION_BOUNDS_PARAMS, optionType: 0, exercisePrice: 100, riskFreeRate: 0.05, timeToExpiry: 1.0, volatility: 0.25, netIncomeYield: 0 },
        { ...DEFAULT_OPTION_BOUNDS_PARAMS, optionType: 1, exercisePrice: 100, riskFreeRate: 0.05, timeToExpiry: 1.0, volatility: 0.25, netIncomeYield: 0 },
        { ...DEFAULT_OPTION_BOUNDS_PARAMS, optionType: 0, exercisePrice: 500, riskFreeRate: 0.0, timeToExpiry: 0.25, volatility: 0.5, netIncomeYield: 0 },
        { ...DEFAULT_OPTION_BOUNDS_PARAMS, optionType: 1, exercisePrice: 500, riskFreeRate: 0.08, timeToExpiry: 2.5, volatility: 0.15, netIncomeYield: 0 },
      ];

      for (const s of scenarios) {
        const out = computeOptionBounds(s);
        for (const pt of out.spotCurve) {
          expect(pt.modelValue).toBeGreaterThanOrEqual(pt.lowerBound - 1e-6);
          expect(pt.modelValue).toBeLessThanOrEqual(pt.upperBound + 1e-6);
        }
      }
    });

    it('BSM call and put satisfy discrete put-call parity S e^{-qT} + p = c + X(1+r)^{-T}', () => {
      const cases = [
        { S: 950, X: 1000, tau: 0.5, r: 0.01, sigma: 0.2, q: 0 },
        { S: 120, X: 100, tau: 1.5, r: 0.06, sigma: 0.35, q: 0.025 },
        { S: 75, X: 100, tau: 2.0, r: 0.08, sigma: 0.15, q: -0.02 },
        { S: 100, X: 100, tau: 0.25, r: -0.005, sigma: 0.4, q: 0.01 },
      ];

      for (const c of cases) {
        const call = computeBsmPrice(c.S, c.X, c.tau, c.r, c.sigma, c.q, false);
        const put = computeBsmPrice(c.S, c.X, c.tau, c.r, c.sigma, c.q, true);
        const lhs = c.S * Math.exp(-c.q * c.tau) + put;
        const rhs = call + c.X * Math.pow(1 + c.r, -c.tau);
        expect(lhs).toBeCloseTo(rhs, 9);
      }
    });

    it('collapses to exact hockey stick with zero time value when tau = 0', () => {
      for (const optionType of [0, 1]) {
        const out = computeOptionBounds({
          ...DEFAULT_OPTION_BOUNDS_PARAMS,
          optionType,
          exercisePrice: 100,
          spotPrice: 112,
          timeToExpiry: 0,
          riskFreeRate: 0.05,
          volatility: 0.3,
        });

        expect(out.pvExercisePrice).toBe(100);
        expect(out.modelValue).toBeCloseTo(out.exerciseValue, 9);
        expect(out.modelTimeValue).toBeCloseTo(0, 9);

        for (const pt of out.spotCurve) {
          expect(pt.modelValue).toBeCloseTo(pt.intrinsicValue, 9);
          expect(pt.modelTimeValue).toBeCloseTo(0, 9);
        }
      }
    });

    it('deep-ITM European put dips below undiscounted intrinsic X - S_t while staying above PV(X) - S_t', () => {
      const out = computeOptionBounds({
        ...DEFAULT_OPTION_BOUNDS_PARAMS,
        optionType: 1,
        spotPrice: 650,
        exercisePrice: 1000,
        riskFreeRate: 0.08,
        timeToExpiry: 2.0,
        volatility: 0.15,
        observedPrice: 215,
        netIncomeYield: 0,
      });

      expect(out.intrinsicValue).toBeCloseTo(350, 6);
      expect(out.exerciseValue).toBeLessThan(out.intrinsicValue);
      expect(out.modelValue).toBeLessThan(out.intrinsicValue);
      expect(out.modelValue).toBeGreaterThanOrEqual(out.exerciseValue);
      expect(out.isDeepItmPutBelowIntrinsic).toBe(true);
    });

    it('detects below-lower and above-upper no-arbitrage bound violations', () => {
      const belowCall = computeOptionBounds({
        ...DEFAULT_OPTION_BOUNDS_PARAMS,
        optionType: 0,
        exercisePrice: 1000,
        spotPrice: 1050,
        riskFreeRate: 0.01,
        timeToExpiry: 0.5,
        observedPrice: 40, // below 54.96
      });
      expect(belowCall.boundViolation).toBe('below-lower');
      expect(belowCall.boundViolationAmount).toBeGreaterThan(14.9);

      const abovePut = computeOptionBounds({
        ...DEFAULT_OPTION_BOUNDS_PARAMS,
        optionType: 1,
        exercisePrice: 1000,
        spotPrice: 950,
        riskFreeRate: 0.01,
        timeToExpiry: 0.5,
        observedPrice: 1050, // above X = 1000
      });
      expect(abovePut.boundViolation).toBe('above-upper');
      expect(abovePut.boundViolationAmount).toBeCloseTo(50, 6);
    });
  });

  describe('Guards, extreme parameters, and surface grid', () => {
    it('guards NaN, zero/negative spot/strike, extreme rates, and tiny volatility without NaN/Infinity', () => {
      const extremeCases: OptionBoundsParams[] = [
        {
          optionType: Number.NaN,
          spotPrice: -50,
          exercisePrice: 0,
          timeToExpiry: -1,
          riskFreeRate: -5,
          observedPrice: Number.NaN,
          volatility: -0.5,
          netIncomeYield: Number.POSITIVE_INFINITY,
        },
        {
          optionType: 0,
          spotPrice: 1e7,
          exercisePrice: 1,
          timeToExpiry: 10,
          riskFreeRate: 0.5,
          observedPrice: 1e6,
          volatility: 1e-8,
          netIncomeYield: 0,
        },
        {
          optionType: 1,
          spotPrice: 1e-5,
          exercisePrice: 1000,
          timeToExpiry: 5,
          riskFreeRate: -0.995, // hits 1 + r <= 0.01 guard
          observedPrice: 10,
          volatility: 5.0,
          netIncomeYield: -2.0,
        },
      ];

      for (const params of extremeCases) {
        const out = computeOptionBounds(params);
        expect(Number.isFinite(out.pvExercisePrice)).toBe(true);
        expect(Number.isFinite(out.exerciseValue)).toBe(true);
        expect(Number.isFinite(out.observedTimeValue)).toBe(true);
        expect(Number.isFinite(out.modelValue)).toBe(true);
        expect(Number.isFinite(out.modelTimeValue)).toBe(true);
        for (const pt of out.spotCurve) {
          expect(Number.isFinite(pt.modelValue)).toBe(true);
          expect(Number.isFinite(pt.lowerBound)).toBe(true);
        }
      }

      expect(normalCdf(0)).toBeCloseTo(0.5, 7);
      expect(normalCdf(Number.POSITIVE_INFINITY)).toBe(1);
      expect(normalCdf(Number.NEGATIVE_INFINITY)).toBe(0);
    });

    it('computeOptionBoundsGrid returns valid (Spot × Time) Time Value surface peaking near ATM', () => {
      const grid = computeOptionBoundsGrid(DEFAULT_OPTION_BOUNDS_PARAMS, 26);
      expect(grid.xValues).toHaveLength(26);
      expect(grid.yValues).toHaveLength(26);
      expect(grid.values).toHaveLength(26);
      expect(grid.values[0]).toHaveLength(26);
      expect(grid.minVal).toBeGreaterThanOrEqual(0);
      expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

      // At tau = 0 (yIdx = 0), time value is 0 across all spot prices
      for (const v of grid.values[0]!) {
        expect(v).toBeCloseTo(0, 8);
      }

      // At longest maturity, time value near ATM (middle xIdx) exceeds deep OTM/ITM wings
      const topRow = grid.values[25]!;
      const midVal = topRow[12]!;
      expect(midVal).toBeGreaterThan(topRow[0]!);
      expect(midVal).toBeGreaterThan(topRow[25]!);
    });
  });
});
