import { describe, expect, it } from 'vitest';
import {
  buildLinearCallSchedule,
  computeContinuousRate,
  computeCurrentYield,
  computeEffectiveAnnualRate,
  computeGovernmentEquivalentYield,
  computePeriodicityYtw,
  convertPeriodicity,
  DEFAULT_PERIODICITY_YTW_PARAMS,
  priceBondToRedemption,
  solveBondYield,
  type CallScheduleEntry,
} from './periodicity-ytw';

describe('Periodicity Conversion, GEY & Yield-to-Worst Engine (2027 CFA L1 Vol. 6 LM 7)', () => {
  describe('2027 Curriculum Worked Examples', () => {
    it('Example 1 & Exhibit 2: 5Y zero-coupon bond at 80 periodicity conversions', () => {
      const apr1 = solveBondYield(80, 0, 5, 1, 100, 100);
      const apr2 = convertPeriodicity(apr1, 1, 2);
      const apr4 = convertPeriodicity(apr1, 1, 4);
      const apr12 = convertPeriodicity(apr1, 1, 12);

      expect(apr1).toBeCloseTo(0.04564, 5);
      expect(apr2).toBeCloseTo(0.04513, 5);
      expect(apr4).toBeCloseTo(0.044879, 5);
      expect(apr12).toBeCloseTo(0.044712, 5);

      // Direct zero-coupon IRR solve at each periodicity matches conversion exactly
      expect(solveBondYield(80, 0, 5, 2, 100, 100)).toBeCloseTo(apr2, 10);
      expect(solveBondYield(80, 0, 5, 4, 100, 100)).toBeCloseTo(apr4, 10);
      expect(solveBondYield(80, 0, 5, 12, 100, 100)).toBeCloseTo(apr12, 10);
    });

    it('Example 3: German 5Y negative-yield zero-coupon bond at 103.72', () => {
      const apr1 = solveBondYield(103.72, 0, 5, 1, 100, 100);
      const apr2 = convertPeriodicity(apr1, 1, 2);
      const apr12 = convertPeriodicity(apr1, 1, 12);

      expect(apr1).toBeCloseTo(-0.007278, 5);
      expect(apr2).toBeCloseTo(-0.007292, 5);
      expect(apr12).toBeCloseTo(-0.007303, 5);

      const res = computePeriodicityYtw({
        ...DEFAULT_PERIODICITY_YTW_PARAMS,
        mode: 1,
        statedApr: apr1,
        sourcePeriodicity: 1,
        targetPeriodicity: 12,
      });
      expect(res.convertedApr).toBeCloseTo(-0.007303, 5);
      expect(res.continuousRate).toBeLessThan(res.convertedApr);
      expect(Number.isFinite(res.ear)).toBe(true);
    });

    it('Example 6: VIVU 7Y 6.5% semiannual callable bond at 106.50 binds at first call', () => {
      // Exact VIVU call schedule from 2027 Vol. 6 LM 7 (PDF pp. 179-181):
      // Yr 3 @ 103.25, stepping -0.75/yr through Yr 6 @ 101.00, then Yr 7 @ 100.00 maturity
      const vivuSchedule: CallScheduleEntry[] = [
        { year: 3, redemptionPrice: 103.25, isMaturity: false, label: 'YTC 1 (Yr 3)' },
        { year: 4, redemptionPrice: 102.5, isMaturity: false, label: 'YTC 2 (Yr 4)' },
        { year: 5, redemptionPrice: 101.75, isMaturity: false, label: 'YTC 3 (Yr 5)' },
        { year: 6, redemptionPrice: 101.0, isMaturity: false, label: 'YTC 4 (Yr 6)' },
        { year: 7, redemptionPrice: 100.0, isMaturity: true, label: 'YTM (Yr 7)' },
      ];

      const res = computePeriodicityYtw(
        {
          ...DEFAULT_PERIODICITY_YTW_PARAMS,
          mode: 0,
          bondPrice: 106.5,
          couponRate: 0.065,
          couponFrequency: 2,
          maturityYears: 7,
          firstCallYear: 3,
          initialCallPrice: 103.25,
        },
        vivuSchedule,
      );

      expect(res.redemptionYields).toHaveLength(5);
      expect(res.redemptionYields[0]?.yieldValue).toBeCloseTo(0.0515, 4);
      expect(res.redemptionYields[1]?.yieldValue).toBeCloseTo(0.05247, 4);
      expect(res.redemptionYields[2]?.yieldValue).toBeCloseTo(0.05313, 4);
      expect(res.redemptionYields[3]?.yieldValue).toBeCloseTo(0.05362, 4);
      expect(res.redemptionYields[4]?.yieldValue).toBeCloseTo(0.05374, 4);

      expect(res.ytw).toBeCloseTo(0.0515, 4);
      expect(res.bindingYear).toBe(3);
      expect(res.isCallBinding).toBe(true);
      expect(res.currentYield).toBeCloseTo(6.5 / 106.5, 6);
    });

    it('Practice Problem 5: Discount 6Y 2.50% semiannual callable bond at 98.90 binds at maturity', () => {
      const pp5Schedule: CallScheduleEntry[] = [
        { year: 4, redemptionPrice: 101.5, isMaturity: false, label: 'YTC 1 (Yr 4)' },
        { year: 5, redemptionPrice: 101.0, isMaturity: false, label: 'YTC 2 (Yr 5)' },
        { year: 6, redemptionPrice: 100.0, isMaturity: true, label: 'YTM (Yr 6)' },
      ];

      const res = computePeriodicityYtw(
        {
          ...DEFAULT_PERIODICITY_YTW_PARAMS,
          mode: 0,
          bondPrice: 98.9,
          couponRate: 0.025,
          couponFrequency: 2,
          maturityYears: 6,
          firstCallYear: 4,
          initialCallPrice: 101.5,
        },
        pp5Schedule,
      );

      expect(res.redemptionYields).toHaveLength(3);
      expect(res.redemptionYields[0]?.yieldValue).toBeCloseTo(0.031497, 5);
      expect(res.redemptionYields[1]?.yieldValue).toBeCloseTo(0.029253, 5);
      expect(res.redemptionYields[2]?.yieldValue).toBeCloseTo(0.026998, 5);

      expect(res.ytw).toBeCloseTo(0.026998, 5);
      expect(res.ytm).toBeCloseTo(0.026998, 5);
      expect(res.bindingYear).toBe(6);
      expect(res.isCallBinding).toBe(false);
    });
  });

  describe('Analytical Identities & Invariants', () => {
    it('periodicity conversion round-trip identity: convert(convert(r, m, n), n, m) === r', () => {
      const rates = [-0.015, -0.007278, 0, 0.025, 0.065, 0.14];
      const periods = [1, 2, 4, 12];

      for (const r of rates) {
        for (const m of periods) {
          for (const n of periods) {
            const forward = convertPeriodicity(r, m, n);
            const roundTrip = convertPeriodicity(forward, n, m);
            expect(roundTrip).toBeCloseTo(r, 11);
          }
        }
      }
    });

    it('APR_n is strictly monotonically decreasing in n for non-zero yields and approaches ln(1 + EAR)', () => {
      for (const r of [0.06, -0.008]) {
        const apr1 = convertPeriodicity(r, 2, 1);
        const apr2 = convertPeriodicity(r, 2, 2);
        const apr4 = convertPeriodicity(r, 2, 4);
        const apr12 = convertPeriodicity(r, 2, 12);
        const cont = computeContinuousRate(r, 2);

        expect(apr1).toBeGreaterThan(apr2);
        expect(apr2).toBeGreaterThan(apr4);
        expect(apr4).toBeGreaterThan(apr12);
        expect(apr12).toBeGreaterThan(cont);

        // Continuous limit identity: ln(1 + EAR) === m * ln(1 + APR_m / m)
        const ear = computeEffectiveAnnualRate(r, 2);
        expect(cont).toBeCloseTo(Math.log(1 + ear), 12);
      }

      // Zero rate is invariant to periodicity
      expect(convertPeriodicity(0, 1, 12)).toBe(0);
      expect(computeContinuousRate(0, 2)).toBe(0);
    });

    it('IRR pricing identity: |PV(r*) - PV_target| < 1e-8 across diverse bonds', () => {
      const cases = [
        { price: 106.5, coupon: 0.065, years: 3, freq: 2, red: 103.25 },
        { price: 98.9, coupon: 0.025, years: 6, freq: 2, red: 100.0 },
        { price: 80.0, coupon: 0.0, years: 5, freq: 2, red: 100.0 },
        { price: 103.72, coupon: 0.0, years: 5, freq: 1, red: 100.0 },
        { price: 122.4, coupon: 0.015, years: 10, freq: 1, red: 100.0 }, // negative YTM coupon bond
        { price: 72.5, coupon: 0.04, years: 15, freq: 4, red: 104.0 },
      ];

      for (const c of cases) {
        const solvedYield = solveBondYield(c.price, c.coupon, c.years, c.freq, c.red, 100);
        const repriced = priceBondToRedemption(c.coupon, solvedYield, c.years, c.freq, c.red, 100);
        expect(Math.abs(repriced - c.price)).toBeLessThan(1e-8);
      }
    });

    it('Government Equivalent Yield (30/360 to ACT/ACT) and Current Yield identities', () => {
      expect(computeGovernmentEquivalentYield(0.05)).toBeCloseTo((365 / 360) * 0.05, 12);
      expect(computeCurrentYield(0.065, 106.5)).toBeCloseTo(6.5 / 106.5, 12);
    });

    it('price-vs-YTW sweep captures the switch from maturity (discount) to first call (premium)', () => {
      const res = computePeriodicityYtw(DEFAULT_PERIODICITY_YTW_PARAMS);
      expect(res.priceYtwSweep.length).toBeGreaterThan(20);

      const discountPt = res.priceYtwSweep[0];
      const premiumPt = res.priceYtwSweep[res.priceYtwSweep.length - 1];
      expect(discountPt).toBeDefined();
      expect(premiumPt).toBeDefined();
      expect(discountPt!.price).toBeLessThan(95);
      expect(discountPt!.isCallBinding).toBe(false);
      expect(discountPt!.bindingYear).toBe(DEFAULT_PERIODICITY_YTW_PARAMS.maturityYears);

      expect(premiumPt!.price).toBeGreaterThan(110);
      expect(premiumPt!.isCallBinding).toBe(true);
      expect(premiumPt!.bindingYear).toBe(DEFAULT_PERIODICITY_YTW_PARAMS.firstCallYear);

      expect(res.switchoverPrice).not.toBeNull();
      expect(res.switchoverPrice!).toBeGreaterThan(100);
      expect(res.switchoverPrice!).toBeLessThan(106.5);
    });
  });

  describe('Boundary, Extreme & NaN Guards', () => {
    it('guards extreme negative APR_m so 1 + APR_m/m >= 0.01 without NaN or complex roots', () => {
      const extreme = convertPeriodicity(-5.0, 1, 2);
      expect(Number.isFinite(extreme)).toBe(true);
      expect(extreme).toBeCloseTo(2 * (Math.pow(0.01, 0.5) - 1), 10);

      const cont = computeContinuousRate(-5.0, 1);
      expect(Number.isFinite(cont)).toBe(true);
      expect(cont).toBeCloseTo(Math.log(0.01), 10);
    });

    it('sanitizes NaN/Infinity inputs and clamps firstCallYear < maturityYears', () => {
      const res = computePeriodicityYtw({
        mode: Number.NaN,
        statedApr: Number.NaN,
        sourcePeriodicity: Number.NaN,
        targetPeriodicity: Number.POSITIVE_INFINITY,
        bondPrice: Number.NaN,
        couponRate: -0.05,
        couponFrequency: 0,
        maturityYears: 4,
        firstCallYear: 10, // exceeds maturity -> must clamp to 3
        initialCallPrice: 95, // below par -> clamps to 100
      });

      expect(res.firstCallYear).toBe(3);
      expect(res.maturityYears).toBe(4);
      expect(res.initialCallPrice).toBe(100);
      expect(Number.isFinite(res.ytw)).toBe(true);
      expect(Number.isFinite(res.convertedApr)).toBe(true);
      expect(Number.isFinite(res.currentYield)).toBe(true);
      expect(res.redemptionYields.every((pt) => Number.isFinite(pt.yieldValue))).toBe(true);
    });

    it('linear call schedule steps smoothly from initialCallPrice down to par = 100', () => {
      const schedule = buildLinearCallSchedule(3, 7, 104, 100);
      expect(schedule.map((s) => s.year)).toEqual([3, 4, 5, 6, 7]);
      expect(schedule.map((s) => s.redemptionPrice)).toEqual([104, 103, 102, 101, 100]);
      expect(schedule[schedule.length - 1]?.isMaturity).toBe(true);
    });
  });
});
