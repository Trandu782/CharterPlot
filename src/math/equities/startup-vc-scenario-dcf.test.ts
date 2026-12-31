import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { getDefaultParams, type VisualizerDefinition } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  computeDistressAdjustedValue,
  computeFoliumScenarioDcf,
  computeImpliedLongRunGrowth,
  computeStartupVcGrid,
  computeStartupVcScenarioDcf,
  computeVcValuation,
  DEFAULT_STARTUP_VC_PARAMS,
  FOLIUM_BASE_WACC,
  FOLIUM_SCENARIOS,
  MERLION_FCFE_SCHEDULE,
  PREMVOL_BENCHMARK,
  STARTUP_VC_MIN_SPREAD,
  type StartupVcParams,
} from './startup-vc-scenario-dcf';
import { startupVcScenarioDcfDefinition } from '@/visualizers/eq-startup-vc-scenario-dcf/definition';

describe('eq-startup-vc-scenario-dcf pure math engine (2027 CFA L1 Vol. 5 LM 8 & LM 11)', () => {
  it('reproduces LM 8 Knowledge Check: RajahCart Start-Up VC Valuation (PDF pp. 317-318)', () => {
    const vc = computeVcValuation({
      exitRevenue: 8000,
      exitPsMultiple: 3,
      targetRoi: 15,
      horizonYears: 6,
      newEquity: 500,
      pDistress: 0,
      liquidationValue: 0,
    });

    expect(vc.exitValue).toBeCloseTo(24000, 6);
    expect(vc.postMoney).toBeCloseTo(1600, 6);
    expect(vc.impliedIrr).toBeCloseTo(0.5704178, 4); // 57.04%
    expect(vc.ownershipPct).toBeCloseTo(0.3125, 6); // 31.25%
    expect(vc.preMoney).toBeCloseTo(1100, 6);
    expect(vc.ownershipClamped).toBe(false);
    expect(vc.distressWeightedValue).toBeCloseTo(1600, 6);
  });

  it('reproduces LM 8 Knowledge Check: PremVol S.A. Distress Adjustment (PDF pp. 321-322)', () => {
    const direct = computeDistressAdjustedValue({
      goingConcernValue: PREMVOL_BENCHMARK.goingConcernValue,
      pDistress: PREMVOL_BENCHMARK.pDistress,
      liquidationValue: PREMVOL_BENCHMARK.liquidationValue,
      targetRoi: PREMVOL_BENCHMARK.targetRoi,
    });

    expect(direct.pvDistress).toBeCloseTo(10_000_000, 2);
    expect(direct.distressWeightedValue).toBeCloseTo(73_248_264.8, 1);
    expect(Math.round(direct.distressWeightedValue)).toBe(73_248_265);

    // Also verify the EUR-millions VC studio parameterization reproduces PremVol accurately
    const studioPremVol = computeVcValuation({
      exitRevenue: PREMVOL_BENCHMARK.year10SalesM,
      exitPsMultiple: PREMVOL_BENCHMARK.impliedExitPs,
      targetRoi: 5,
      horizonYears: 5,
      newEquity: 20,
      pDistress: 0.2,
      liquidationValue: 50,
    });

    expect(studioPremVol.postMoney).toBeCloseTo(89.060331, 4);
    expect(studioPremVol.pvDistress).toBeCloseTo(10.0, 6);
    expect(studioPremVol.distressWeightedValue).toBeCloseTo(73.248265, 4);
    expect(studioPremVol.impliedIrr).toBeCloseTo(0.37973, 4); // 37.97%
  });

  it('reproduces LM 8 Knowledge Check & Exhibit 31: Folium AG FCFF SGR and 4-Scenario DCF (PDF pp. 330-334)', () => {
    const folium = computeFoliumScenarioDcf({
      foliumWacc: FOLIUM_BASE_WACC,
      foliumFcffScale: 1.0,
    });

    expect(folium.reinvestmentRate).toBeCloseTo(0.259194, 4); // 25.92%
    expect(folium.returnOnCapital).toBeCloseTo(0.123506, 4); // 12.35%
    expect(folium.fcffSgr).toBeCloseTo(0.032012, 4); // 3.20%
    expect(folium.sgrClamped).toBe(false);

    // Textbook KC uses rounded 17.46/0.0413 = 422.76, firm = 336.44, equity = 246.44;
    // Exhibit 31 unrounded model reports firm = 336.61, equity = 246.61.
    // Exact arithmetic from Exhibit 27 cash flows yields TV = 422.92, firm = 336.57, equity = 246.57.
    expect(folium.terminalValue).toBeCloseTo(422.92, 1);
    expect(Math.abs(folium.terminalValue - 422.76)).toBeLessThan(0.25);
    expect(folium.firmValue).toBeCloseTo(336.57, 1);
    expect(Math.abs(folium.firmValue - 336.44)).toBeLessThan(0.2);
    expect(folium.equityValue).toBeCloseTo(246.57, 1);
    expect(Math.abs(folium.equityValue - 246.44)).toBeLessThan(0.2);
    expect(Math.abs(folium.equityValue - 246.61)).toBeLessThan(0.1);

    // Verify Exhibit 31 4-scenario table values and probability-weighted equity (EUR 200.10M)
    const byId = Object.fromEntries(FOLIUM_SCENARIOS.map((s) => [s.id, s]));
    expect(byId.optimistic?.equityValue).toBe(346.56);
    expect(byId.base?.equityValue).toBe(246.61);
    expect(byId.stable?.equityValue).toBe(87.41);
    expect(byId.downside?.equityValue).toBe(-1.84);
    expect(folium.probabilityWeightedEquity).toBeCloseTo(200.104, 2);
  });

  it('reproduces LM 11 Knowledge Check: Merlion Microtech Implied Long-Run Growth g_l (PDF pp. 462-463)', () => {
    const resA = computeImpliedLongRunGrowth({
      merlionMarketCap: 30000,
      merlionCostOfEquity: 0.12,
      merlionHorizon: 3,
    });
    const resB = computeImpliedLongRunGrowth({
      merlionMarketCap: 30000,
      merlionCostOfEquity: 0.12,
      merlionHorizon: 5,
    });

    // Analyst A (n = 3)
    expect(resA.impliedGlValid).toBe(true);
    expect(resA.pvExplicit).toBeCloseTo(2111.9944, 3);
    expect(resA.fvFactor).toBeCloseTo(1.404928, 4);
    expect(resA.forwardFcfeYield).toBeCloseTo(0.051046, 4);
    expect(resA.impliedGl).toBeCloseTo(0.068954, 4); // 6.90%

    // Analyst B (n = 5)
    expect(resB.impliedGlValid).toBe(true);
    expect(resB.pvExplicit).toBeCloseTo(4801.5976, 3);
    expect(resB.fvFactor).toBeCloseTo(1.762342, 4);
    expect(resB.forwardFcfeYield).toBeCloseTo(0.067555, 4);
    expect(resB.impliedGl).toBeCloseTo(0.052445, 4); // 5.24%

    // Extending high-growth explicit forecasts strictly lowers implied long-run g_l
    expect(resB.impliedGl).toBeLessThan(resA.impliedGl);
    expect(resA.horizonCurve).toHaveLength(5);
  });

  it('satisfies exact analytical identities across VC, Folium, and Merlion round-trip DCF', () => {
    // VC identities: ROI === (1 + IRR)^n and PreMoney + NewEquity === PostMoney
    const vc = computeVcValuation({
      exitRevenue: 12500,
      exitPsMultiple: 4.5,
      targetRoi: 12.5,
      horizonYears: 7,
      newEquity: 900,
      pDistress: 0.15,
      liquidationValue: 400,
    });
    expect(Math.pow(1 + vc.impliedIrr, vc.horizonYears)).toBeCloseTo(vc.targetRoi, 10);
    expect(vc.preMoney + vc.newEquity).toBeCloseTo(vc.postMoney, 10);
    expect(vc.ownershipPct + vc.founderOwnershipPct).toBeCloseTo(1, 10);

    // Merlion round-trip identity: plugging solved g_l back into 2-stage FCFE DCF recovers exact P_t within 1e-9
    for (const n of [1, 2, 3, 4, 5]) {
      const targetPt = 30000;
      const re = 0.12;
      const solved = computeImpliedLongRunGrowth({
        merlionMarketCap: targetPt,
        merlionCostOfEquity: re,
        merlionHorizon: n,
      });
      expect(solved.impliedGlValid).toBe(true);

      let pvStage1 = 0;
      for (let i = 1; i <= n; i++) {
        pvStage1 += (MERLION_FCFE_SCHEDULE[i - 1] ?? 0) / Math.pow(1 + re, i);
      }
      const fcfeNext = MERLION_FCFE_SCHEDULE[n] ?? 0;
      const pvTv = fcfeNext / (re - solved.impliedGl) / Math.pow(1 + re, n);
      const recoveredPt = pvStage1 + pvTv;

      expect(Math.abs(recoveredPt - targetPt)).toBeLessThan(1e-9);
    }
  });

  it('guards singularities, asymptotes, and invalid/NaN inputs cleanly across all modes and grids', () => {
    // 1. Merlion P_t <= pvExplicit -> impliedGlValid: false, finite fallback, zero NaN/Infinity
    const badMerlion = computeImpliedLongRunGrowth({
      merlionMarketCap: 1500, // strictly below pvExplicit (~4801.6 at n=5)
      merlionCostOfEquity: 0.12,
      merlionHorizon: 5,
    });
    expect(badMerlion.impliedGlValid).toBe(false);
    expect(Number.isFinite(badMerlion.impliedGl)).toBe(true);
    expect(Number.isFinite(badMerlion.forwardFcfeYield)).toBe(true);

    // 2. VC newEquity >= postMoney -> clamps and flags cleanly
    const clampedVc = computeVcValuation({
      exitRevenue: 1000,
      exitPsMultiple: 2,
      targetRoi: 10, // postMoney = 200
      horizonYears: 5,
      newEquity: 350, // exceeds postMoney
      pDistress: 0.1,
      liquidationValue: 50,
    });
    expect(clampedVc.ownershipClamped).toBe(true);
    expect(clampedVc.preMoney).toBe(0);
    expect(clampedVc.ownershipPct).toBe(1);
    expect(clampedVc.rawPreMoney).toBeCloseTo(-150, 6);

    // 3. Folium fcffSgr >= wacc -> clamps effectiveSgr at wacc - STARTUP_VC_MIN_SPREAD
    const clampedFolium = computeFoliumScenarioDcf({
      foliumWacc: 0.05,
      foliumFcffScale: 2.0, // fcffSgr ~ 6.40% > 5.00%
    });
    expect(clampedFolium.sgrClamped).toBe(true);
    expect(clampedFolium.effectiveSgr).toBeCloseTo(0.05 - STARTUP_VC_MIN_SPREAD, 10);
    expect(Number.isFinite(clampedFolium.equityValue)).toBe(true);

    // 4. NaN sanitization in unified entry point
    const sanitized = computeStartupVcScenarioDcf({
      ...DEFAULT_STARTUP_VC_PARAMS,
      studioMode: Number.NaN,
      exitRevenue: Number.NaN,
      targetRoi: Number.POSITIVE_INFINITY,
      foliumWacc: Number.NaN,
      merlionMarketCap: Number.NaN,
    });
    expect(Number.isFinite(sanitized.vc.postMoney)).toBe(true);
    expect(Number.isFinite(sanitized.folium.equityValue)).toBe(true);
    expect(Number.isFinite(sanitized.impliedGl.impliedGl)).toBe(true);

    // 5. All 3 heatmap modes contain zero NaN/Infinity and produce expected null masks
    for (const studioMode of [0, 1, 2] as const) {
      const grid = computeStartupVcGrid({ ...DEFAULT_STARTUP_VC_PARAMS, studioMode }, 18);
      expect(grid.xValues).toHaveLength(18);
      expect(grid.yValues).toHaveLength(18);
      expect(Number.isFinite(grid.minVal)).toBe(true);
      expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
      expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

      let finiteCount = 0;
      for (const row of grid.values) {
        for (const cell of row) {
          if (cell !== null) {
            expect(Number.isFinite(cell)).toBe(true);
            finiteCount++;
          }
        }
      }
      expect(finiteCount).toBeGreaterThan(0);
    }
  });

  it('renders valid KaTeX with zero NaN/Infinity across defaults and every preset in definition.ts', () => {
    const defaults = getDefaultParams(
      startupVcScenarioDcfDefinition as VisualizerDefinition<StartupVcParams, unknown>,
    );
    const scenarios = [
      defaults,
      ...startupVcScenarioDcfDefinition.presets.map((preset) =>
        canonicalizeParams(
          { ...defaults, ...preset.params } as StartupVcParams,
          startupVcScenarioDcfDefinition.parameters,
        ),
      ),
    ];

    const paramVarKeys = new Set(startupVcScenarioDcfDefinition.parameters.map((p) => p.varKey));

    for (const formula of startupVcScenarioDcfDefinition.formulas) {
      for (const lv of formula.linkedVars) {
        expect(formula.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}{`);
        expect(paramVarKeys.has(lv.varKey)).toBe(true);
      }
    }

    for (const step of startupVcScenarioDcfDefinition.storySteps) {
      if (step.highlightVarKey) {
        expect(paramVarKeys.has(step.highlightVarKey)).toBe(true);
      }
      expect(step.title).not.toMatch(/!$/);
      expect(step.body).not.toContain('!');
    }

    for (const params of scenarios) {
      const computed = startupVcScenarioDcfDefinition.compute(params);
      for (const formula of startupVcScenarioDcfDefinition.formulas) {
        const symHtml = katex.renderToString(formula.symbolicLatex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
        });
        expect(symHtml.length).toBeGreaterThan(0);

        const subLatex = formula.substitutedLatex(params, computed);
        expect(subLatex).not.toMatch(/NaN|Infinity|undefined/);
        const subHtml = katex.renderToString(subLatex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
        });
        expect(subHtml.length).toBeGreaterThan(0);
      }

      for (const kpi of startupVcScenarioDcfDefinition.kpis) {
        expect(Number.isFinite(kpi.getValue(computed))).toBe(true);
      }
    }
  });
});
