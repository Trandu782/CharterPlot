import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CASH_CONVERSION_PARAMS,
  HEATMAP_EAR_CLAMP_MAX,
  INDITEX_CCC_HISTORY,
  SP1500_CCC_BENCHMARKS,
  US_DISCOUNT_RETAILERS_2021,
  computeBreakevenNetDays,
  computeCashConversion,
  computeCashConversionCycle,
  computeEarCurve,
  computeEarHeatmap,
  computeOperatingCycle,
  computeSupplierEar,
} from './cash-conversion-trade-credit';

describe('cash-conversion-trade-credit (2027 CFA L1 V3 LM 4)', () => {
  it('verifies Example 1 — Keown Corporation trade credit (2/10, net 30, Y=365)', () => {
    // 2027 CFA Level I Volume 3, LM 4, Example 1 (PDF p. 113 / Curriculum p. 105)
    const ear = computeSupplierEar(0.02, 10, 30, 365);
    expect(ear).toBeCloseTo(0.445853, 5);

    const out = computeCashConversion({
      ...DEFAULT_CASH_CONVERSION_PARAMS,
      discountRate: 0.02,
      discountPeriod: 10,
      paymentPeriod: 30,
      daysInYear: 365,
      bankRate: 0.077,
    });
    expect(out.ear).toBeCloseTo(0.445853, 5);
    expect(out.netCreditDays).toBe(20);
    expect(out.shouldTakeDiscount).toBe(true);
    expect(out.earSpread).toBeGreaterThan(0);
  });

  it('verifies Question Set 4 — comparing supplier credit terms (Y=365)', () => {
    // 2027 CFA Level I Volume 3, LM 4, Question Set 4 (PDF p. 118 / Curriculum p. 110)
    const optionA = computeSupplierEar(0.01, 10, 50, 365); // 1/10, net 50
    const optionB = computeSupplierEar(0.02, 15, 40, 365); // 2/15, net 40
    const optionC = computeSupplierEar(0.03, 15, 60, 365); // 3/15, net 60

    expect(optionA).toBeCloseTo(0.096046, 5);
    expect(optionB).toBeCloseTo(0.343072, 5);
    expect(optionC).toBeCloseTo(0.280253, 5);
    expect(optionA).toBeLessThan(optionC);
    expect(optionC).toBeLessThan(optionB);
  });

  it('verifies Question Set 5 — 1/14, net 30 vs. 15% bank loan', () => {
    // 2027 CFA Level I Volume 3, LM 4, Question Set 5 (PDF pp. 118-119 / Curriculum pp. 110-111)
    const out = computeCashConversion({
      ...DEFAULT_CASH_CONVERSION_PARAMS,
      discountRate: 0.01,
      discountPeriod: 14,
      paymentPeriod: 30,
      daysInYear: 365,
      bankRate: 0.15,
    });
    expect(out.ear).toBeCloseTo(0.257686, 5);
    expect(out.shouldTakeDiscount).toBe(true);
  });

  it('verifies Example 2 — US discount retailers 2021 CCC values', () => {
    // 2027 CFA Level I Volume 3, LM 4, Example 2 (PDF p. 114 / Curriculum p. 106)
    const expected: Record<string, number> = {
      walmart: 6,
      target: -5,
      costco: -2,
      tjx: 23,
      ross: 0,
    };

    for (const r of US_DISCOUNT_RETAILERS_2021) {
      expect(computeCashConversionCycle(r.doh, r.dso, r.dpo)).toBe(expected[r.id]);
      expect(r.ccc).toBe(expected[r.id]);
    }
  });

  it('verifies Inditex negative CCC history (2021 and 2020)', () => {
    // 2027 CFA Level I Volume 3, LM 4, Inditex (PDF p. 112 / Curriculum p. 104)
    const ind2021 = INDITEX_CCC_HISTORY.find((r) => r.id === 'inditex-2021')!;
    const ind2020 = INDITEX_CCC_HISTORY.find((r) => r.id === 'inditex-2020')!;

    expect(computeCashConversionCycle(ind2021.doh, ind2021.dso, ind2021.dpo)).toBe(-86);
    expect(computeCashConversionCycle(ind2020.doh, ind2020.dso, ind2020.dpo)).toBe(-82);

    const out = computeCashConversion({
      ...DEFAULT_CASH_CONVERSION_PARAMS,
      doh: 93,
      dso: 11,
      dpo: 190,
    });
    expect(out.operatingCycle).toBe(104);
    expect(out.ccc).toBe(-86);
    expect(out.fundingStatus).toBe('negative-float');
  });

  it('exposes S&P 1500 industry benchmarks matching Exhibit 5', () => {
    const byId = Object.fromEntries(SP1500_CCC_BENCHMARKS.map((b) => [b.id, b.ccc]));
    expect(byId.pharma).toBe(180);
    expect(byId['apparel-retail']).toBe(123);
    expect(byId.semiconductors).toBe(121);
    expect(byId['all-companies']).toBe(78);
    expect(byId.auto).toBe(66);
    expect(byId['oil-gas']).toBe(61);
    expect(byId.software).toBe(40);
    expect(byId.media).toBe(22);
    expect(byId.airlines).toBe(12);
  });

  it('satisfies monotonicity invariants across discount rate, net days, and CCC', () => {
    // Higher discount rate raises EAR
    expect(computeSupplierEar(0.03, 10, 30, 365)).toBeGreaterThan(
      computeSupplierEar(0.02, 10, 30, 365),
    );
    // Longer net credit window lowers EAR strictly
    expect(computeSupplierEar(0.02, 10, 60, 365)).toBeLessThan(
      computeSupplierEar(0.02, 10, 30, 365),
    );
    // 365-day year gives higher EAR than 360-day year for identical terms
    expect(computeSupplierEar(0.02, 10, 30, 365)).toBeGreaterThan(
      computeSupplierEar(0.02, 10, 30, 360),
    );

    const curve = computeEarCurve(0.02, 365, 5, 80);
    expect(curve).toHaveLength(76);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i]!.ear).toBeLessThan(curve[i - 1]!.ear);
    }

    // Operating cycle and CCC signs
    expect(computeOperatingCycle(40, 20)).toBe(60);
    expect(computeCashConversionCycle(40, 20, 30)).toBe(30);
    expect(computeCashConversionCycle(40, 20, 80)).toBe(-20);
  });

  it('matches breakeven net credit days against direct EAR inversion', () => {
    const d = 0.02;
    const rBank = 0.077;
    const nBreak = computeBreakevenNetDays(d, rBank, 365);
    expect(nBreak).not.toBeNull();
    expect(computeSupplierEar(d, 0, nBreak!, 365)).toBeCloseTo(rBank, 6);
  });

  it('guards denominators, extreme discounts, and non-finite inputs', () => {
    // Payment period <= discount period guarded to netCreditDays = 1
    const zeroGap = computeSupplierEar(0.02, 30, 30, 365);
    const negGap = computeSupplierEar(0.02, 40, 30, 365);
    const oneDay = computeSupplierEar(0.02, 10, 11, 365);
    expect(zeroGap).toBeCloseTo(oneDay, 10);
    expect(negGap).toBeCloseTo(oneDay, 10);
    expect(Number.isFinite(zeroGap)).toBe(true);

    // Discount >= 1 guarded to 0.99
    const clampedHigh = computeSupplierEar(1.0, 10, 30, 365);
    const atGuard = computeSupplierEar(0.99, 10, 30, 365);
    expect(clampedHigh).toBe(atGuard);

    // Non-finite sanitization
    const safeOut = computeCashConversion({
      doh: Number.NaN,
      dso: Number.POSITIVE_INFINITY,
      dpo: Number.NEGATIVE_INFINITY,
      discountRate: Number.NaN,
      discountPeriod: Number.NaN,
      paymentPeriod: Number.NaN,
      daysInYear: Number.NaN,
      bankRate: Number.NaN,
    });
    expect(safeOut.doh).toBe(DEFAULT_CASH_CONVERSION_PARAMS.doh);
    expect(safeOut.dso).toBe(DEFAULT_CASH_CONVERSION_PARAMS.dso);
    expect(safeOut.dpo).toBe(DEFAULT_CASH_CONVERSION_PARAMS.dpo);
    expect(safeOut.daysInYear).toBe(365);
    expect(Number.isFinite(safeOut.ear)).toBe(true);

    // Heatmap grid integrity and visual clamp ceiling
    const grid = computeEarHeatmap(365);
    expect(grid.values.length).toBe(grid.yValues.length);
    expect(grid.values[0]!.length).toBe(grid.xValues.length);
    expect(grid.clampedMaxVal).toBeLessThanOrEqual(HEATMAP_EAR_CLAMP_MAX);
    expect(grid.minVal).toBeGreaterThan(0);
  });

  it('classifies forgo-discount regime when bank rate exceeds EAR', () => {
    const out = computeCashConversion({
      ...DEFAULT_CASH_CONVERSION_PARAMS,
      discountRate: 0.01,
      discountPeriod: 10,
      paymentPeriod: 50,
      daysInYear: 365,
      bankRate: 0.12,
    });
    expect(out.ear).toBeCloseTo(0.096046, 5);
    expect(out.shouldTakeDiscount).toBe(false);
    expect(out.earSpread).toBeLessThan(0);
  });
});
