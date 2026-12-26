import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { getDefaultParams, type VisualizerDefinition } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import { realOptionsDecisionTreeDefinition } from '@/visualizers/cf-real-options-decision-tree/definition';
import {
  DEFAULT_REAL_OPTIONS_PARAMS,
  SCOLARCORP_REAL_OPTIONS_PARAMS,
  computeRealOptionsDecisionTree,
  computeRealOptionsNpvGrid,
  solveOptionValueFromBridge,
  type RealOptionsParams,
} from './real-options-decision-tree';

describe('Real options decision tree math engine (2027 CFA L1V3 LM 5)', () => {
  it('reproduces Example 9 (Gerhardt Corporation abandonment & redeployment tree)', () => {
    const out = computeRealOptionsDecisionTree(DEFAULT_REAL_OPTIONS_PARAMS);

    // NPV (without options) = -500 + (0.60 * 750) / 1.10 = -90.9091
    expect(out.npvWithoutOptions).toBeCloseTo(-90.9091, 4);
    expect(out.decisionWithoutOptions).toBe('reject');

    // Option value = [(0.12 * 600) + (0.12 * 400)] / 1.10^2 = 120 / 1.21 = 99.1736
    expect(out.optionValue).toBeCloseTo(99.1736, 4);
    expect(out.optionCost).toBe(0);

    // Project NPV (with options) = -90.9091 + 99.1736 = +8.2645
    expect(out.projectNpv).toBeCloseTo(8.2645, 4);
    expect(out.decisionWithOptions).toBe('accept');
    expect(out.optionsFlipDecision).toBe(true);

    // Joint unconditional probabilities: 0.60, 0.12, 0.12, 0.16 => sum = 1.0
    const [bSucc, bAlt, bSale, bAbandon] = out.terminalBranches;
    expect(bSucc.jointProb).toBeCloseTo(0.6, 10);
    expect(bAlt.jointProb).toBeCloseTo(0.12, 10);
    expect(bSale.jointProb).toBeCloseTo(0.12, 10);
    expect(bAbandon.jointProb).toBeCloseTo(0.16, 10);
    expect(out.jointProbSum).toBeCloseTo(1.0, 10);

    // Sum of terminal weighted PVs + initial outlay - optionCost === projectNpv
    const sumWeightedPv = out.terminalBranches.reduce((acc, b) => acc + b.weightedPv, 0);
    expect(out.initialOutlay - out.optionCost + sumWeightedPv).toBeCloseTo(out.projectNpv, 10);

    // Breakeven success probabilities: static 73.33% vs option-embedded 58.10%
    expect(out.breakevenProbWithoutOptions).toBeCloseTo(550 / 750, 6);
    expect(out.breakevenProbWithOptions).toBeCloseTo(0.58095238, 6);
    expect(out.breakevenProbWithOptions!).toBeLessThan(out.breakevenProbWithoutOptions!);
  });

  it('reproduces Question Set 2 (ScolarCorp research & staged upgrade tree)', () => {
    const out = computeRealOptionsDecisionTree(SCOLARCORP_REAL_OPTIONS_PARAMS);

    // NPV = -30 + (-38.5 + 27)/1.075 + (70 - 22.4 + 7)/1.075^2 = 6.5495
    expect(out.projectNpv).toBeCloseTo(6.5495, 4);
    expect(out.decisionWithOptions).toBe('accept');

    // Exact Stage-1 and Stage-2 expected cash flows
    expect(out.expectedStage1CashFlow).toBeCloseTo(-11.5, 8);
    expect(out.expectedStage2CashFlow).toBeCloseTo(54.6, 8);

    // Joint unconditional probabilities: 0.30, 0.35, 0.07, 0.28 => sum = 1.0
    const [bSaleNow, bUpSucc, bUpSale, bUpFail] = out.terminalBranches;
    expect(bSaleNow.jointProb).toBeCloseTo(0.3, 10);
    expect(bUpSucc.jointProb).toBeCloseTo(0.35, 10);
    expect(bUpSale.jointProb).toBeCloseTo(0.07, 10);
    expect(bUpFail.jointProb).toBeCloseTo(0.28, 10);
    expect(out.jointProbSum).toBeCloseTo(1.0, 10);

    // Sum of terminal weighted PVs + CF_0 === projectNpv
    const sumWeightedPv = out.terminalBranches.reduce((acc, b) => acc + b.weightedPv, 0);
    expect(out.initialOutlay + sumWeightedPv).toBeCloseTo(out.projectNpv, 10);
  });

  it('reproduces Question Set 3 (Distribution center timing option) and Eq (4) identity', () => {
    // Option value = 9.7 - 8.9 + 1.8 = 2.6 ($M)
    const optionValue = solveOptionValueFromBridge(9.7, 8.9, 1.8);
    expect(optionValue).toBeCloseTo(2.6, 10);

    // Verify algebraic Eq (4) identity across custom option costs
    const out = computeRealOptionsDecisionTree({
      ...DEFAULT_REAL_OPTIONS_PARAMS,
      optionCost: 45,
    });
    expect(out.projectNpv).toBeCloseTo(
      out.npvWithoutOptions - out.optionCost + out.optionValue,
      10,
    );
    expect(
      solveOptionValueFromBridge(out.projectNpv, out.npvWithoutOptions, out.optionCost),
    ).toBeCloseTo(out.optionValue, 10);
  });

  it('strictly enforces the probability simplex in compute and dynamicBounds', () => {
    // Defensive clamping when probAlt + probSale > 1 and probSuccess out of [0, 1]
    const clamped = computeRealOptionsDecisionTree({
      ...DEFAULT_REAL_OPTIONS_PARAMS,
      probSuccess: 1.4,
      probAltGivenFail: 0.75,
      probSaleGivenFail: 0.65,
    });

    expect(clamped.simplexClamped).toBe(true);
    expect(clamped.probSuccess).toBe(1);
    expect(clamped.probFail).toBe(0);
    expect(clamped.probAltGivenFail).toBeCloseTo(0.75, 10);
    expect(clamped.probSaleGivenFail).toBeCloseTo(0.25, 10);
    expect(clamped.probAbandonGivenFail).toBeCloseTo(0, 10);
    expect(clamped.jointProbSum).toBeCloseTo(1.0, 10);

    // Check dynamicBounds on definition.ts
    const altSpec = realOptionsDecisionTreeDefinition.parameters.find(
      (p) => p.id === 'probAltGivenFail',
    );
    const saleSpec = realOptionsDecisionTreeDefinition.parameters.find(
      (p) => p.id === 'probSaleGivenFail',
    );
    expect(altSpec?.dynamicBounds).toBeDefined();
    expect(saleSpec?.dynamicBounds).toBeDefined();

    const altBounds = altSpec!.dynamicBounds!({
      ...DEFAULT_REAL_OPTIONS_PARAMS,
      probSaleGivenFail: 0.7,
    });
    expect(altBounds.max).toBeCloseTo(0.3, 6);
    expect(altBounds.reason?.length).toBeGreaterThan(10);

    const saleBounds = saleSpec!.dynamicBounds!({
      ...DEFAULT_REAL_OPTIONS_PARAMS,
      probAltGivenFail: 0.65,
    });
    expect(saleBounds.max).toBeCloseTo(0.35, 6);
    expect(saleBounds.reason?.length).toBeGreaterThan(10);

    // canonicalizeParams respects simplex dynamicBounds
    const canonical = canonicalizeParams(
      {
        ...DEFAULT_REAL_OPTIONS_PARAMS,
        probAltGivenFail: 0.8,
        probSaleGivenFail: 0.5,
      },
      realOptionsDecisionTreeDefinition.parameters,
    );
    expect(canonical.probAltGivenFail + canonical.probSaleGivenFail).toBeLessThanOrEqual(
      1 + 1e-6,
    );
  });

  it('satisfies monotonicity in p_succ and discountRate r', () => {
    const pValues = [0.0, 0.25, 0.5, 0.75, 1.0];
    let prevNpv = Number.NEGATIVE_INFINITY;
    for (const p of pValues) {
      const out = computeRealOptionsDecisionTree({
        ...DEFAULT_REAL_OPTIONS_PARAMS,
        probSuccess: p,
      });
      expect(out.projectNpv).toBeGreaterThan(prevNpv);
      expect(out.jointProbSum).toBeCloseTo(1.0, 10);
      prevNpv = out.projectNpv;
    }

    const rValues = [0.0, 0.05, 0.1, 0.2, 0.35];
    let prevRateNpv = Number.POSITIVE_INFINITY;
    for (const r of rValues) {
      const out = computeRealOptionsDecisionTree({
        ...DEFAULT_REAL_OPTIONS_PARAMS,
        discountRate: r,
      });
      expect(out.projectNpv).toBeLessThan(prevRateNpv);
      prevRateNpv = out.projectNpv;
    }
  });

  it('sanitizes non-finite inputs without producing NaN or Infinity', () => {
    const out = computeRealOptionsDecisionTree({
      treePreset: Number.NaN,
      initialOutlay: Number.NaN,
      discountRate: Number.POSITIVE_INFINITY,
      probSuccess: Number.NaN,
      stage1SuccessCashFlow: Number.NaN,
      probAltGivenFail: Number.NaN,
      probSaleGivenFail: Number.NaN,
      stage2AltCashFlow: Number.NaN,
      stage2SaleCashFlow: Number.NaN,
      optionCost: Number.NEGATIVE_INFINITY,
    });

    expect(Number.isFinite(out.projectNpv)).toBe(true);
    expect(Number.isFinite(out.npvWithoutOptions)).toBe(true);
    expect(Number.isFinite(out.optionValue)).toBe(true);
    expect(out.jointProbSum).toBeCloseTo(1.0, 10);
  });

  it('computes a finite 2D sensitivity grid matching SensitivityGrid2D over (p_succ, r)', () => {
    const grid = computeRealOptionsNpvGrid(DEFAULT_REAL_OPTIONS_PARAMS, 20);
    expect(grid.xValues).toHaveLength(20);
    expect(grid.yValues).toHaveLength(20);
    expect(grid.values).toHaveLength(20);
    expect(grid.xValues[0]).toBeCloseTo(0, 10);
    expect(grid.xValues[19]).toBeCloseTo(1, 10);
    expect(grid.yValues[0]).toBeCloseTo(0, 10);
    expect(grid.yValues[19]).toBeCloseTo(0.35, 10);
    expect(Number.isFinite(grid.minVal)).toBe(true);
    expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

    for (const row of grid.values) {
      expect(row).toHaveLength(20);
      for (const cell of row) {
        expect(cell).not.toBeNull();
        expect(Number.isFinite(cell!)).toBe(true);
      }
    }

    // Bottom-right corner (p=1, r=0) should strictly exceed top-left corner (p=0, r=0.35)
    expect(grid.values[0]![19]!).toBeGreaterThan(grid.values[19]![0]!);
  });

  it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
    const defaults = getDefaultParams(
      realOptionsDecisionTreeDefinition as VisualizerDefinition<
        RealOptionsParams,
        unknown
      >,
    );
    const paramVarKeys = new Set(
      realOptionsDecisionTreeDefinition.parameters.map((p) => p.varKey),
    );
    const scenarios = [
      defaults,
      ...realOptionsDecisionTreeDefinition.presets.map((preset) =>
        canonicalizeParams(
          { ...defaults, ...preset.params } as RealOptionsParams,
          realOptionsDecisionTreeDefinition.parameters,
        ),
      ),
    ];

    for (const formula of realOptionsDecisionTreeDefinition.formulas) {
      for (const linked of formula.linkedVars) {
        expect(paramVarKeys.has(linked.varKey)).toBe(true);
        expect(formula.symbolicLatex).toContain(`\\htmlData{var=${linked.varKey}}`);
      }
    }

    for (const params of scenarios) {
      const computed = realOptionsDecisionTreeDefinition.compute(params);
      for (const formula of realOptionsDecisionTreeDefinition.formulas) {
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
    }
  });
});
