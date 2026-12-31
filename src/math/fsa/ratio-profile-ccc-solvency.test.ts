import katex from 'katex';
import { describe, expect, it } from 'vitest';
import {
  computeCashConversionCycle,
  computeCashRatio,
  computeCurrentRatio,
  computeDaysFromTurnover,
  computeDebtToAssets,
  computeDebtToCapital,
  computeDebtToEquity,
  computeDefensiveIntervalRatio,
  computeFinancialLeverage,
  computeFixedChargeCoverage,
  computeInterestCoverage,
  computeQuickRatio,
  computeRatioProfile,
  computeReceivablesChangeForTargetDso,
  computeReceivablesTurnover,
  DEFAULT_RATIO_PROFILE_PARAMS,
} from './ratio-profile-ccc-solvency';
import { ratioProfileCccSolvencyDefinition } from '@/visualizers/fsa-ratio-profile-ccc-solvency/definition';

describe('fsa-ratio-profile-ccc-solvency', () => {
  // 1. V4 LM 11 Example 9 — Apple CCC FY15-FY17 (PDF pp. 425-426 / Exhibit 23)
  it('matches V4 LM 11 Example 9 Apple CCC FY15-FY17 (-53 / -67 / -76 days)', () => {
    const out = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      casePreset: 0,
      daysInPeriod: 365,
    });
    const [fy15, fy16, fy17] = out.periods;
    expect(fy15).toBeDefined();
    expect(fy16).toBeDefined();
    expect(fy17).toBeDefined();

    expect(fy15!.dso).toBeCloseTo(27, 4);
    expect(fy15!.doh).toBeCloseTo(6, 4);
    expect(fy15!.dpo).toBeCloseTo(86, 4);
    expect(fy15!.ccc).toBeCloseTo(-53, 4);

    expect(fy16!.dso).toBeCloseTo(28, 4);
    expect(fy16!.doh).toBeCloseTo(6, 4);
    expect(fy16!.dpo).toBeCloseTo(101, 4);
    expect(fy16!.ccc).toBeCloseTo(-67, 4);

    expect(fy17!.dso).toBeCloseTo(27, 4);
    expect(fy17!.doh).toBeCloseTo(9, 4);
    expect(fy17!.dpo).toBeCloseTo(112, 4);
    expect(fy17!.ccc).toBeCloseTo(-76, 4);
  });

  // 2. V4 LM 11 Example 6 — Lenovo FY17 AR Turnover & DSO (PDF p. 419 / Exhibit 18)
  it('matches V4 LM 11 Example 6 Lenovo FY17 AR turnover (9.61x) and DSO (38.0 days)', () => {
    const begAr = 4_468_392;
    const endAr = 4_972_722;
    const avgAr = (begAr + endAr) / 2;
    const revenue = 45_349_943;

    const arTo = computeReceivablesTurnover(revenue, avgAr);
    const dso = computeDaysFromTurnover(arTo, 365);

    expect(avgAr).toBeCloseTo(4_720_557, 2);
    expect(arTo).toBeCloseTo(9.6069, 3);
    expect(Number(arTo.toFixed(2))).toBe(9.61);
    expect(dso).toBeCloseTo(38.0, 1);
  });

  // 3. V4 LM 11 Example 11 — Eskom Solvency FY15-FY17 (PDF pp. 430-431 / Exhibit 26)
  it('matches V4 LM 11 Example 11 Eskom FY15-FY17 solvency and Appendix errata leverage', () => {
    const out = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      casePreset: 1,
    });
    const [fy15, fy16, fy17] = out.periods;
    expect(fy15).toBeDefined();
    expect(fy16).toBeDefined();
    expect(fy17).toBeDefined();

    // D/A: 53.1% (FY15), 48.7% (FY16), 50.0% (FY17)
    expect(fy15!.debtToAssets).toBeCloseTo(0.531, 3);
    expect(fy16!.debtToAssets).toBeCloseTo(0.487, 3);
    expect(fy17!.debtToAssets).toBeCloseTo(0.500, 3);

    // D/C: 71.5% (FY15), 63.9% (FY16), 66.9% (FY17)
    expect(fy15!.debtToCapital).toBeCloseTo(0.715, 3);
    expect(fy16!.debtToCapital).toBeCloseTo(0.639, 3);
    expect(fy17!.debtToCapital).toBeCloseTo(0.669, 3);

    // D/E: 2.51 (FY15), 1.77 (FY16), 2.02 (FY17)
    expect(fy15!.debtToEquity).toBeCloseTo(2.51, 2);
    expect(fy16!.debtToEquity).toBeCloseTo(1.77, 2);
    expect(fy17!.debtToEquity).toBeCloseTo(2.02, 2);

    // Appendix errata: FY17 Financial Leverage uses 686,590 / 179,147 = 3.8325 (not 179,942)
    expect(fy17!.financialLeverage).toBeCloseTo(3.8325, 3);
    expect(computeFinancialLeverage(686_590, 179_147)).toBeCloseTo(3.8325, 3);
    expect(fy16!.financialLeverage).toBeCloseTo(4.0657, 3);
    expect(Number(fy16!.financialLeverage.toFixed(2))).toBe(4.07);

    // Direct helper consistency checks
    expect(computeDebtToAssets(355_300, 710_009)).toBeCloseTo(0.5004, 3);
    expect(computeDebtToCapital(355_300, 175_942)).toBeCloseTo(0.6688, 3);
    expect(computeDebtToEquity(355_300, 175_942)).toBeCloseTo(2.0194, 3);
  });

  // 4. V4 LM 3 SAP Knowledge Check Q1-Q3 (PDF pp. 127-128) + Cash Ratio erratum
  it('matches V4 LM 3 SAP FY16-FY17 liquidity/solvency and Cash Ratio erratum (0.49 < 0.50)', () => {
    const out = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      casePreset: 3,
    });
    const [fy16, fy17] = out.periods;
    expect(fy16).toBeDefined();
    expect(fy17).toBeDefined();

    // 2017 vs 2016 Liquidity
    expect(fy17!.currentRatio).toBeCloseTo(1.17, 2);
    expect(fy16!.currentRatio).toBeCloseTo(1.20, 2);
    expect(fy17!.quickRatio).toBeCloseTo(1.07, 2);
    expect(fy16!.quickRatio).toBeCloseTo(1.11, 2);
    // Appendix erratum: Cash Ratio 2017 = 0.49 < 2016 = 0.50
    expect(fy17!.cashRatio).toBeCloseTo(0.49, 2);
    expect(fy16!.cashRatio).toBeCloseTo(0.50, 2);
    expect(fy17!.cashRatio).toBeLessThan(fy16!.cashRatio);

    // 2017 vs 2016 Solvency
    expect(fy17!.longTermDebtToEquity).toBeCloseTo(0.197, 3);
    expect(fy16!.longTermDebtToEquity).toBeCloseTo(0.246, 3);
    expect(fy17!.debtToEquity).toBeCloseTo(0.258, 3);
    expect(fy16!.debtToEquity).toBeCloseTo(0.314, 3);
    expect(fy17!.financialLeverage).toBeCloseTo(1.66, 2);
    expect(fy16!.financialLeverage).toBeCloseTo(1.68, 2);

    // Direct helper verification
    expect(computeCurrentRatio(11_930, 10_210)).toBeCloseTo(1.1685, 3);
    expect(computeQuickRatio(4_011, 990, 5_899, 10_210)).toBeCloseTo(1.0676, 3);
    expect(computeCashRatio(4_011, 990, 10_210)).toBeCloseTo(0.4898, 3);
  });

  // 5. V4 LM 11 Practice Problem 4 — Brown Corp. Target AR Change (PDF p. 455)
  it('matches V4 LM 11 PP 4 Brown Corp. target AR increase (+$0.41M)', () => {
    const res = computeReceivablesChangeForTargetDso(300, 19, 390, 15, 365);
    expect(res.currentAvgAr).toBeCloseTo(15.62, 2);
    expect(res.targetAvgAr).toBeCloseTo(16.03, 2);
    expect(res.deltaAr).toBeCloseTo(0.41, 2);
  });

  // Canadian Mfg preset baseline verification (LM 11 Ex. 13)
  it('preserves Canadian Mfg Current rising (1.6→2.1) and Quick falling (1.0→0.8)', () => {
    const out = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      casePreset: 2,
    });
    const [fy8, fy9, fy10] = out.periods;
    expect(fy8!.currentRatio).toBeCloseTo(1.6, 2);
    expect(fy9!.currentRatio).toBeCloseTo(1.9, 2);
    expect(fy10!.currentRatio).toBeCloseTo(2.1, 2);

    expect(fy8!.quickRatio).toBeCloseTo(1.0, 2);
    expect(fy9!.quickRatio).toBeCloseTo(0.9, 2);
    expect(fy10!.quickRatio).toBeCloseTo(0.8, 2);

    expect(fy8!.doh).toBeCloseTo(30, 2);
    expect(fy9!.doh).toBeCloseTo(45, 2);
    expect(fy10!.doh).toBeCloseTo(55, 2);
  });

  // Inventory shock divergence test: Current rises while Quick falls
  it('shows Current rising and Quick falling under a positive inventory shock', () => {
    const base = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      casePreset: 3, // SAP
      invShock: 0,
    });
    const shocked = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      casePreset: 3,
      invShock: 0.6,
    });
    expect(shocked.latest.currentRatio).toBeGreaterThan(base.latest.currentRatio);
    expect(shocked.latest.quickRatio).toBeLessThan(base.latest.quickRatio);
    expect(shocked.latest.doh).toBeGreaterThan(base.latest.doh);
    expect(shocked.latest.invTurnover).toBeLessThan(base.latest.invTurnover);
    expect(shocked.latest.ccc).toBeGreaterThan(base.latest.ccc);
  });

  // Fixed Charge vs Interest Coverage compression test
  it('compresses Fixed Charge Coverage toward 1.0x as lease payments rise', () => {
    const ic = computeInterestCoverage(24_036, 15_600);
    const fcc0 = computeFixedChargeCoverage(24_036, 15_600, 0);
    const fcc10k = computeFixedChargeCoverage(24_036, 15_600, 10_000);
    const fcc100k = computeFixedChargeCoverage(24_036, 15_600, 100_000);

    expect(fcc0).toBeCloseTo(ic, 8);
    expect(fcc10k).toBeLessThan(fcc0);
    expect(fcc100k).toBeLessThan(fcc10k);
    expect(fcc100k).toBeGreaterThan(1.0);

    // Via computeRatioProfile on Eskom
    const out = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      casePreset: 1,
      leasePayment: 500,
    });
    expect(out.latest.fixedChargeCoverage).toBeLessThan(out.latest.interestCoverage);
    expect(out.coverageCompression).toBeLessThan(0);

    // Defensive interval & CCC helpers
    expect(computeDefensiveIntervalRatio(100, 50, 150, 3650, 365)).toBeCloseTo(30, 6);
    expect(computeCashConversionCycle(9, 27, 112)).toBe(-76);
  });

  // NaN / invalid input sanitization & boundary guards
  it('sanitizes non-finite and out-of-range parameters safely', () => {
    const out = computeRatioProfile({
      ...DEFAULT_RATIO_PROFILE_PARAMS,
      categoryTab: Number.NaN,
      casePreset: 99,
      invShock: Number.POSITIVE_INFINITY,
      debtShock: -10,
      leasePayment: -50,
      daysInPeriod: 999,
    });
    expect(Number.isFinite(out.latest.currentRatio)).toBe(true);
    expect(Number.isFinite(out.latest.ccc)).toBe(true);
    expect(Number.isFinite(out.latest.debtToEquity)).toBe(true);
    expect(Number.isFinite(out.latest.fixedChargeCoverage)).toBe(true);
    expect(out.daysInPeriod).toBe(366);
    expect(out.casePreset).toBe(3);
  });

  // KaTeX validity across defaults and all presets + linkedVar alignment
  it('renders valid KaTeX formulas across defaults and all presets', () => {
    const renderOpts = { throwOnError: true, trust: true, strict: false as const };
    const defaultComputed = ratioProfileCccSolvencyDefinition.compute(
      DEFAULT_RATIO_PROFILE_PARAMS,
    );

    for (const formula of ratioProfileCccSolvencyDefinition.formulas) {
      expect(() => katex.renderToString(formula.symbolicLatex, renderOpts)).not.toThrow();
      const subDefault = formula.substitutedLatex(DEFAULT_RATIO_PROFILE_PARAMS, defaultComputed);
      expect(subDefault).not.toMatch(/NaN|Infinity|undefined/);
      expect(() => katex.renderToString(subDefault, renderOpts)).not.toThrow();

      for (const preset of ratioProfileCccSolvencyDefinition.presets) {
        const merged = {
          ...DEFAULT_RATIO_PROFILE_PARAMS,
          ...preset.params,
        } as typeof DEFAULT_RATIO_PROFILE_PARAMS;
        const computed = ratioProfileCccSolvencyDefinition.compute(merged);
        const sub = formula.substitutedLatex(merged, computed);
        expect(sub).not.toMatch(/NaN|Infinity|undefined/);
        expect(() => katex.renderToString(sub, renderOpts)).not.toThrow();
      }
    }

    // Verify every linkedVar in formulas[0] matches \htmlData{var=...} in symbolicLatex
    const primary = ratioProfileCccSolvencyDefinition.formulas[0]!;
    for (const lv of primary.linkedVars) {
      expect(primary.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}`);
    }
  });
});
