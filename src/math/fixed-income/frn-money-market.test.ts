import { describe, expect, it } from 'vitest';
import {
  beyToSemiannualApr2,
  computeFrnMmGrid,
  computeFrnMoneyMarket,
  convertMoneyMarketQuote,
  DEFAULT_FRN_MM_PARAMS,
  priceFrn,
  solveDiscountMargin,
} from './frn-money-market';

describe('FRN Discount Margin & Money Market Yield Engine (2027 CFA L1 Vol 6 LM 8)', () => {
  describe('Curriculum Worked Examples (2027 L1 Vol 6, LM 8)', () => {
    it('Example 1: Antelas AG 4Y quarterly FRN with negative MRR (-0.55%)', () => {
      // MRR = -0.55%, QM = 250 bps, N = 16 (4Y quarterly), PV = 97.00
      const mrr = -0.0055;
      const qm = 0.025;
      const maturityYears = 4;
      const frequency = 4;
      const observedPrice = 97.0;

      const solvedDm = solveDiscountMargin(
        observedPrice,
        mrr,
        qm,
        maturityYears,
        frequency,
        100,
      );

      const periodicPmt = ((mrr + qm) * 100) / frequency;
      const periodicRate = (mrr + solvedDm) / frequency;

      expect(periodicPmt).toBeCloseTo(0.4875, 6);
      expect(periodicRate).toBeCloseTo(0.00686122, 6);
      expect(solvedDm).toBeCloseTo(0.032945, 5);
      expect(Math.round(solvedDm * 10000)).toBe(329);

      // Forward-pricing with solved DM recovers PV = 97.00
      const repriced = priceFrn(mrr, qm, solvedDm, maturityYears, frequency, 100);
      expect(repriced).toBeCloseTo(97.0, 8);
    });

    it('In-Text 2Y semiannual FRN pricing (premium: QM > DM)', () => {
      // MRR = 1.25%, QM = 50 bps, DM = 40 bps, N = 4 (2Y semiannual) -> PV = 100.196
      const pv = priceFrn(0.0125, 0.005, 0.004, 2, 2, 100);
      expect(pv).toBeCloseTo(100.196, 3);
      expect(pv).toBeGreaterThan(100);
    });

    it('Practice Problem 4: 1Y quarterly FRN pricing (discount: DM > QM)', () => {
      // MRR = 2.50%, QM = 80 bps, DM = 100 bps, N = 4 (1Y quarterly) -> PV = 99.804
      const pv = priceFrn(0.025, 0.008, 0.01, 1, 4, 100);
      expect(pv).toBeCloseTo(99.804, 3);
      expect(pv).toBeLessThan(100);
    });

    it('Example 4: Four 180-day money market instruments compared on 365-day BEY', () => {
      // Instrument A: DR, 360-day, 4.33% -> PV = 97.835, BEY = 4.487%
      const instA = convertMoneyMarketQuote(0.0433, 0, 180, 360, 100);
      expect(instA.pv).toBeCloseTo(97.835, 3);
      expect(instA.bey).toBeCloseTo(0.04487, 5);

      // Instrument B: DR, 365-day, 4.36% -> PV = 97.850, BEY = 4.456%
      const instB = convertMoneyMarketQuote(0.0436, 0, 180, 365, 100);
      expect(instB.pv).toBeCloseTo(97.85, 3);
      expect(instB.bey).toBeCloseTo(0.04456, 5);

      // Instrument C: AOR, 360-day, 4.35% -> BEY = 4.410%
      const instC = convertMoneyMarketQuote(0.0435, 1, 180, 360, 100);
      expect(instC.bey).toBeCloseTo(0.0441, 5);

      // Instrument D: AOR, 365-day, 4.45% -> BEY = 4.450%
      const instD = convertMoneyMarketQuote(0.0445, 1, 180, 365, 100);
      expect(instD.bey).toBeCloseTo(0.0445, 5);

      // Instrument A offers the highest BEY despite the lowest headline quoted rate
      expect(instA.bey).toBeGreaterThan(instB.bey);
      expect(instB.bey).toBeGreaterThan(instD.bey);
      expect(instD.bey).toBeGreaterThan(instC.bey);

      // Also verify computeFrnMoneyMarket example4Comparison matches
      const out = computeFrnMoneyMarket({ ...DEFAULT_FRN_MM_PARAMS, mode: 1 });
      expect(out.example4Comparison).toHaveLength(4);
      expect(out.example4Comparison[0]?.isHighestBey).toBe(true);
      expect(out.example4Comparison[0]?.bey).toBeCloseTo(0.04487, 5);
    });

    it('91-day Indian T-Bill BEY (3.50%) conversion to semiannual bond basis APR_2', () => {
      const apr2Direct = beyToSemiannualApr2(0.035, 91);
      expect(apr2Direct).toBeCloseTo(0.03515, 5);

      // Converting via 365-day AOR (= BEY) gives identical APR_2
      const quote = convertMoneyMarketQuote(0.035, 1, 91, 365, 100);
      expect(quote.bey).toBeCloseTo(0.035, 8);
      expect(quote.semiannualApr2).toBeCloseTo(0.03515, 5);
    });
  });

  describe('Analytical Identities & Monotonicity', () => {
    it('DM === QM implies PV === 100 regardless of MRR (including negative MRR)', () => {
      const mrrSamples = [-0.015, -0.0055, 0, 0.025, 0.06, 0.095];
      const qmSamples = [0.005, 0.025, 0.045];

      for (const mrr of mrrSamples) {
        for (const qm of qmSamples) {
          const pvQuarterly = priceFrn(mrr, qm, qm, 4, 4, 100);
          const pvSemiannual = priceFrn(mrr, qm, qm, 5, 2, 100);
          expect(pvQuarterly).toBeCloseTo(100, 10);
          expect(pvSemiannual).toBeCloseTo(100, 10);
        }
      }
    });

    it('priceFrn(..., solveDiscountMargin(PV)) === PV round-trip across premium, par, and discount prices', () => {
      const testCases = [
        { pv: 92.5, mrr: -0.0055, qm: 0.02, years: 5, freq: 4 },
        { pv: 97.0, mrr: -0.0055, qm: 0.025, years: 4, freq: 4 },
        { pv: 100.0, mrr: 0.03, qm: 0.015, years: 3, freq: 2 },
        { pv: 103.4, mrr: 0.045, qm: 0.035, years: 6, freq: 2 },
        { pv: 108.2, mrr: -0.012, qm: 0.04, years: 8, freq: 4 },
      ];

      for (const tc of testCases) {
        const solvedDm = solveDiscountMargin(
          tc.pv,
          tc.mrr,
          tc.qm,
          tc.years,
          tc.freq,
          100,
        );
        const roundTripPv = priceFrn(
          tc.mrr,
          tc.qm,
          solvedDm,
          tc.years,
          tc.freq,
          100,
        );
        expect(roundTripPv).toBeCloseTo(tc.pv, 8);
      }
    });

    it('FRN price decreases strictly with DM and is far less sensitive to MRR than a comparable fixed bond', () => {
      const pLowDm = priceFrn(0.02, 0.015, 0.01, 5, 4, 100);
      const pMidDm = priceFrn(0.02, 0.015, 0.02, 5, 4, 100);
      const pHighDm = priceFrn(0.02, 0.015, 0.04, 5, 4, 100);
      expect(pLowDm).toBeGreaterThan(pMidDm);
      expect(pMidDm).toBeGreaterThan(pHighDm);

      const out = computeFrnMoneyMarket({
        ...DEFAULT_FRN_MM_PARAMS,
        mode: 0,
        mrr: 0.03,
        quotedMargin: 0.02,
        discountMargin: 0.025,
        frnMaturityYears: 5,
        frnFrequency: 4,
      });

      expect(Math.abs(out.frn.frnMrrDelta100bps)).toBeLessThan(0.1);
      expect(Math.abs(out.frn.fixedMrrDelta100bps)).toBeGreaterThan(3.0);
    });

    it('BEY > DR strictly for all positive DR and Days > 0 (on both 360 and 365 bases)', () => {
      const drSamples = [0.001, 0.01, 0.0433, 0.08, 0.14];
      const daySamples = [7, 30, 90, 180, 360];

      for (const dr of drSamples) {
        for (const days of daySamples) {
          const res360 = convertMoneyMarketQuote(dr, 0, days, 360, 100);
          const res365 = convertMoneyMarketQuote(dr, 0, days, 365, 100);
          expect(res360.bey).toBeGreaterThan(dr);
          expect(res365.bey).toBeGreaterThan(dr);
          expect(res360.beyMinusDrBps).toBeGreaterThan(0);
          expect(res365.beyMinusDrBps).toBeGreaterThan(0);
          // 360-day DR quote produces strictly higher BEY than same numerical 365-day DR quote
          expect(res360.bey).toBeGreaterThan(res365.bey);
        }
      }
    });
  });

  describe('Edge Cases, Negative MRR, NaN Guards & Sensitivity Grids', () => {
    it('handles deep negative MRR and extreme gross factor floor safely without NaN/Infinity', () => {
      const guardedPrice = priceFrn(-5.0, 0.01, 0.0, 4, 4, 100);
      expect(Number.isFinite(guardedPrice)).toBe(true);

      const solvedExtreme = solveDiscountMargin(95, -0.02, 0.005, 4, 4, 100);
      expect(Number.isFinite(solvedExtreme)).toBe(true);
      expect(priceFrn(-0.02, 0.005, solvedExtreme, 4, 4, 100)).toBeCloseTo(95, 6);
    });

    it('sanitizes NaN / Infinity inputs cleanly across computeFrnMoneyMarket and convertMoneyMarketQuote', () => {
      const out = computeFrnMoneyMarket({
        mode: Number.NaN,
        mrr: Number.NaN,
        quotedMargin: Number.POSITIVE_INFINITY,
        discountMargin: Number.NEGATIVE_INFINITY,
        frnFrequency: Number.NaN,
        frnMaturityYears: Number.NaN,
        mmQuoteType: Number.NaN,
        mmQuotedRate: Number.NaN,
        daysToMaturity: 500,
        yearBasis: 360,
      });

      expect(Number.isFinite(out.frn.price)).toBe(true);
      expect(Number.isFinite(out.frn.solvedDmCheck)).toBe(true);
      expect(Number.isFinite(out.mm.bey)).toBe(true);
      expect(Number.isFinite(out.mm.semiannualApr2)).toBe(true);
      expect(out.mm.daysToMaturity).toBeLessThanOrEqual(out.mm.yearBasis);
    });

    it('produces valid 2D sensitivity grids in both FRN and Money Market modes', () => {
      const frnGrid = computeFrnMmGrid({ ...DEFAULT_FRN_MM_PARAMS, mode: 0 }, 16);
      expect(frnGrid.xValues).toHaveLength(16);
      expect(frnGrid.yValues).toHaveLength(16);
      expect(frnGrid.values).toHaveLength(16);
      expect(frnGrid.values[0]).toHaveLength(16);
      expect(frnGrid.clampedMaxVal).toBeGreaterThan(frnGrid.minVal);

      const mmGrid = computeFrnMmGrid(
        { ...DEFAULT_FRN_MM_PARAMS, mode: 1, yearBasis: 360 },
        16,
      );
      expect(mmGrid.xValues).toHaveLength(16);
      expect(mmGrid.yValues).toHaveLength(16);
      expect(mmGrid.values).toHaveLength(16);
      expect(mmGrid.minVal).toBeGreaterThan(0);
      expect(mmGrid.clampedMaxVal).toBeGreaterThan(mmGrid.minVal);
      // Higher DR & longer Days should produce a larger BEY - DR gap
      const bottomLeft = mmGrid.values[0]?.[0] ?? 0;
      const topRight = mmGrid.values[15]?.[15] ?? 0;
      expect(topRight).toBeGreaterThan(bottomLeft);
    });
  });
});
