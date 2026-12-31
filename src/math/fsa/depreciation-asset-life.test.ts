import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { depreciationAssetLifeDefinition } from '@/visualizers/fsa-depreciation-asset-life/definition';
import {
  computeAssetAgeDecomposition,
  computeDepreciationAssetLife,
  computeDepreciationSchedule,
  computeDerecognition,
  DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS,
  EX19_UNITS_SCHEDULE_10Y,
  EX22_UNITS_SCHEDULE_5Y,
  PEER_COMPANIES_RAW,
  type DepreciationAssetLifeParams,
} from './depreciation-asset-life';

describe('depreciation-asset-life pure math engine', () => {
  it('matches 2027 CFA L1 V4 LM 10 Exhibit 22 (5-yr, $1M cost, 10% salvage)', () => {
    const sched = computeDepreciationSchedule({
      historicalCost: 1000,
      salvagePct: 0.1,
      usefulLife: 5,
      annualRevenue: 500,
      annualCashOpex: 200,
      unitsSchedule: EX22_UNITS_SCHEDULE_5Y,
      totalUnits: 400000,
    });

    expect(sched.salvageValue).toBeCloseTo(100, 6);
    expect(sched.depreciableBase).toBeCloseTo(900, 6);
    expect(sched.ddbRate).toBeCloseTo(0.4, 6);
    expect(sched.uopRatePerUnit).toBeCloseTo(0.00225, 8); // $2.25/unit = $0.00225k/unit

    // SL: $180k/yr, total $900k
    expect(sched.years.map((y) => y.slDepreciation)).toEqual([180, 180, 180, 180, 180]);
    expect(sched.slTotal).toBeCloseTo(900, 6);

    // DDB (40%) clamped at $100k salvage floor in Year 5 ($51.84k -> $29.6k)
    const ddb = sched.years.map((y) => y.ddbDepreciation);
    expect(ddb[0]).toBeCloseTo(400, 6);
    expect(ddb[1]).toBeCloseTo(240, 6);
    expect(ddb[2]).toBeCloseTo(144, 6);
    expect(ddb[3]).toBeCloseTo(86.4, 6);
    expect(ddb[4]).toBeCloseTo(29.6, 6);
    expect(sched.years[4]?.ddbSalvageClamped).toBe(true);
    expect(sched.years[4]?.ddbRawExpense).toBeCloseTo(51.84, 6);
    expect(sched.ddbTotal).toBeCloseTo(900, 6);
    expect(sched.ddbEndingNbv).toBeCloseTo(100, 6);
    expect(sched.ddbResidualAboveSalvage).toBeCloseTo(0, 6);

    // UoP: $225k, $202.5k, $180k, $157.5k, $135k -> total $900k
    const uop = sched.years.map((y) => y.uopDepreciation);
    expect(uop[0]).toBeCloseTo(225, 6);
    expect(uop[1]).toBeCloseTo(202.5, 6);
    expect(uop[2]).toBeCloseTo(180, 6);
    expect(uop[3]).toBeCloseTo(157.5, 6);
    expect(uop[4]).toBeCloseTo(135, 6);
    expect(sched.uopTotal).toBeCloseTo(900, 6);

    // All three methods never breach salvage floor
    for (const pt of sched.years) {
      expect(pt.slEndNbv).toBeGreaterThanOrEqual(100 - 1e-9);
      expect(pt.ddbEndNbv).toBeGreaterThanOrEqual(100 - 1e-9);
      expect(pt.uopEndNbv).toBeGreaterThanOrEqual(100 - 1e-9);
    }

    // Crossover occurs in Year 3 (DDB 144 < SL 180)
    expect(sched.crossoverYear).toBe(3);
  });

  it('matches 2027 CFA L1 V4 LM 10 Exhibits 19 & 21 (10-yr, $1M cost, $0 salvage)', () => {
    const result = computeDepreciationAssetLife({
      ...DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS,
      historicalCost: 1000,
      salvagePct: 0,
      usefulLife: 10,
      annualRevenue: 500,
      annualCashOpex: 200,
    });

    const y = result.schedule.years;
    // SL: $100k/yr, OPM 40.0%
    expect(y[0]?.slDepreciation).toBeCloseTo(100, 6);
    expect(y[0]?.slOpm).toBeCloseTo(0.4, 6);
    expect(result.schedule.slTotal).toBeCloseTo(1000, 6);

    // DDB Year 1: $200k, OPM 20.0%
    expect(y[0]?.ddbDepreciation).toBeCloseTo(200, 6);
    expect(y[0]?.ddbOpm).toBeCloseTo(0.2, 6);

    // DDB Year 9: $33,554.43 -> OPM 53.3%
    expect(y[8]?.ddbDepreciation).toBeCloseTo(33.554432, 4);
    expect((y[8]?.ddbOpm ?? 0) * 100).toBeCloseTo(53.3, 1);

    // Pure DDB Year 10: $26,843.55, total $892,625.82, residual $107,374.18
    expect(y[9]?.ddbDepreciation).toBeCloseTo(26.8435456, 4);
    expect(result.schedule.ddbTotal).toBeCloseTo(892.6258176, 3);
    expect(result.schedule.ddbResidualAboveSalvage).toBeCloseTo(107.3741824, 3);

    // Exhibit 21 final-year true-up to $0 salvage: $134,218 expense, OPM 33.2%
    expect(result.ddbTrueUpFinalYearExpense).toBeCloseTo(134.217728, 4);
    expect(result.ddbTrueUpFinalYearOpm * 100).toBeCloseTo(33.2, 1);

    // UoP Exhibit 19: $225k Y1, $25k Y6-Y10, total $1M
    expect(y[0]?.uopDepreciation).toBeCloseTo(225, 6);
    expect(y[5]?.uopDepreciation).toBeCloseTo(25, 6);
    expect(result.schedule.uopTotal).toBeCloseTo(1000, 6);

    // Verify true-up schedule helper directly matches Exhibit 21
    const trueUpSched = computeDepreciationSchedule({
      historicalCost: 1000,
      salvagePct: 0,
      usefulLife: 10,
      annualRevenue: 500,
      annualCashOpex: 200,
      unitsSchedule: EX19_UNITS_SCHEDULE_10Y,
      depreciateToSalvageInFinalYear: true,
    });
    expect(trueUpSched.years[9]?.ddbDepreciation).toBeCloseTo(134.217728, 4);
    expect(trueUpSched.ddbTotal).toBeCloseTo(1000, 6);
    expect(trueUpSched.ddbEndingNbv).toBeCloseTo(0, 6);

    // Crossover: Y4 DDB ($102.4k) > SL ($100k), Y5 DDB ($81.92k) < SL ($100k)
    expect(result.schedule.crossoverYear).toBe(5);
    expect(result.schedule.crossoverExactYear).toBeGreaterThan(4);
    expect(result.schedule.crossoverExactYear).toBeLessThan(5);
  });

  it('matches 2027 CFA L1 V4 LM 7 Example 6 (Verizon, Orange, BCE 2017 asset age)', () => {
    const verizonRaw = PEER_COMPANIES_RAW.find((p) => p.id === 'verizon')!;
    const vz = computeAssetAgeDecomposition(verizonRaw, { excludeLand: true });

    // Ex-land Verizon: 245,692 / 14,741 = 16.667 (~16.7 yrs)
    expect(vz.totalUsefulLife).toBeCloseTo(16.7, 1);
    expect(vz.totalUsefulLifeInclLand).toBeCloseTo(16.7, 1);
    expect(vz.estimatedAge).toBeCloseTo(10.7, 1);
    expect(vz.remainingUsefulLife).toBeCloseTo(6.0, 1);
    // Exact identity: Total Life = Age + Remaining Life
    expect(vz.estimatedAge + vz.remainingUsefulLife).toBeCloseTo(vz.totalUsefulLife, 6);
    expect(vz.pctUsefulLifePassed).toBeCloseTo(0.64, 2);
    expect(vz.fixedAssetTurnover).toBeCloseTo(1.4544, 3);
    expect(Math.round((vz.fixedAssetTurnover ?? 0) * 10) / 10).toBe(1.5);
    expect(vz.reinvestmentRatio).toBeCloseTo(17247 / 14741, 4);
    expect(vz.reinvestmentFlag).toBe('expanding');

    const orange = computeAssetAgeDecomposition(
      PEER_COMPANIES_RAW.find((p) => p.id === 'orange')!,
    );
    expect(orange.totalUsefulLife).toBeCloseTo(20.6, 1);
    expect(orange.estimatedAge).toBeCloseTo(15.0, 1);
    expect(orange.remainingUsefulLife).toBeCloseTo(5.7, 1);
    expect(orange.pctUsefulLifePassed).toBeCloseTo(0.73, 2);

    const bce = computeAssetAgeDecomposition(
      PEER_COMPANIES_RAW.find((p) => p.id === 'bce')!,
    );
    expect(bce.totalUsefulLife).toBeCloseTo(22.8, 1);
    expect(bce.estimatedAge).toBeCloseTo(14.9, 1);
    expect(bce.remainingUsefulLife).toBeCloseTo(7.9, 1);
    expect(bce.pctUsefulLifePassed).toBeCloseTo(0.65, 2);
  });

  it('matches 2027 CFA L1 V4 LM 7 Example 4 (Moussilauke Diners derecognition)', () => {
    const sale = computeDerecognition({
      historicalCost: 5.1,
      accumulatedDepreciation: 3.2,
      saleProceeds: 3.1,
    });
    expect(sale.carryingAmount).toBeCloseTo(1.9, 6);
    expect(sale.gainOrLoss).toBeCloseTo(1.2, 6);
    expect(sale.classification).toBe('gain');

    const lossSale = computeDerecognition({
      historicalCost: 5.1,
      accumulatedDepreciation: 3.2,
      saleProceeds: 1.5,
    });
    expect(lossSale.gainOrLoss).toBeCloseTo(-0.4, 6);
    expect(lossSale.classification).toBe('loss');
  });

  it('matches 2027 CFA L1 V4 LM 2 KC Q6 & LM 7 PP 7 (AMRC remaining useful life)', () => {
    const amrcRaw = PEER_COMPANIES_RAW.find((p) => p.id === 'amrc')!;
    const amrc = computeAssetAgeDecomposition(amrcRaw, { excludeLand: true });
    expect(amrc.remainingUsefulLife).toBeCloseTo(20.75, 6);
    expect(amrc.estimatedAge).toBeCloseTo(9.25, 6);
    expect(amrc.totalUsefulLife).toBeCloseTo(30.0, 6);
  });

  it('computes life-estimate override (L_alt) earnings-management delta cleanly', () => {
    const r = computeDepreciationAssetLife({
      ...DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS,
      historicalCost: 1000,
      salvagePct: 0,
      usefulLife: 10,
      altUsefulLife: 20,
      annualRevenue: 500,
      annualCashOpex: 200,
    });
    expect(r.lifeOverrideDelta.baselineSlAnnual).toBeCloseTo(100, 6);
    expect(r.lifeOverrideDelta.altSlAnnual).toBeCloseTo(50, 6);
    expect(r.lifeOverrideDelta.annualDeprDelta).toBeCloseTo(-50, 6);
    expect(r.lifeOverrideDelta.operatingProfitDelta).toBeCloseTo(50, 6);
    expect(r.lifeOverrideDelta.opmDelta).toBeCloseTo(0.1, 6); // +10% OPM inflation
  });

  it('sanitizes NaN/Infinity and out-of-range inputs deterministically', () => {
    const r = computeDepreciationAssetLife({
      viewMode: Number.NaN,
      historicalCost: Number.POSITIVE_INFINITY,
      salvagePct: 0.99,
      usefulLife: 1,
      annualRevenue: -50,
      annualCashOpex: Number.NaN,
      saleYear: 99,
      saleProceeds: -20,
      altUsefulLife: 0,
    });
    expect(r.viewMode).toBe(0);
    expect(r.usefulLife).toBe(3);
    expect(r.saleYear).toBe(3);
    expect(r.salvagePct).toBeCloseTo(0.3, 6);
    expect(Number.isFinite(r.derecognition.sl.gainOrLoss)).toBe(true);
    expect(Number.isFinite(r.schedule.slTotal)).toBe(true);
  });

  it('renders all definition KaTeX formulas validly across defaults and presets', () => {
    const defaults: DepreciationAssetLifeParams = {
      ...DEFAULT_DEPRECIATION_ASSET_LIFE_PARAMS,
    };
    const scenarios: DepreciationAssetLifeParams[] = [
      defaults,
      ...depreciationAssetLifeDefinition.presets.map(
        (p) => ({ ...defaults, ...p.params }) as DepreciationAssetLifeParams,
      ),
    ];

    for (const formula of depreciationAssetLifeDefinition.formulas) {
      expect(() =>
        katex.renderToString(formula.symbolicLatex, {
          throwOnError: true,
          trust: true,
          strict: false,
        }),
      ).not.toThrow();

      for (const scenario of scenarios) {
        const computed = depreciationAssetLifeDefinition.compute(scenario);
        const sub = formula.substitutedLatex(scenario, computed);
        expect(sub).not.toContain('NaN');
        expect(sub).not.toContain('Infinity');
        expect(() =>
          katex.renderToString(sub, {
            throwOnError: true,
            trust: true,
            strict: false,
          }),
        ).not.toThrow();
      }
    }

    // Verify formulas[0].linkedVars match \htmlData{var=...} tokens
    const formula0 = depreciationAssetLifeDefinition.formulas[0];
    expect(formula0).toBeDefined();
    for (const lv of formula0?.linkedVars ?? []) {
      expect(formula0?.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}`);
    }
  });
});
