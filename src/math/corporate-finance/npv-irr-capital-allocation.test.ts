import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  DEFAULT_NPV_IRR_PARAMS,
  MUTUALLY_EXCLUSIVE_PROJECT_B,
  applyAfterTax,
  applyDelayShift,
  computeNpv,
  computeNpvDerivative,
  computeNpvIrrCapitalAllocation,
  countSignChanges,
  findAllIrrs,
  findCrossoverRates,
  type CashFlowItem,
  type NpvIrrCapitalAllocationParams,
} from './npv-irr-capital-allocation';
import { npvIrrCapitalAllocationDefinition } from '@/visualizers/cf-npv-irr-capital-allocation/definition';

describe('Volume 3 LM 5: NPV, IRR, XNPV, XIRR, Multiple IRRs & Crossover Engine', () => {
  it('matches 2027 CFA L1 V3 LM5 Examples 4 & 6 (Gerhardt standard NPV and IRR)', () => {
    const gerhardt: CashFlowItem[] = [
      { t: 0, cf: -50 },
      { t: 1, cf: 16 },
      { t: 2, cf: 16 },
      { t: 3, cf: 16 },
      { t: 4, cf: 16 },
      { t: 5, cf: 20 },
    ];

    const npv = computeNpv(gerhardt, 0.1);
    const irrs = findAllIrrs(gerhardt);

    expect(npv).toBeCloseTo(13.136274, 5);
    expect(irrs).toHaveLength(1);
    expect(irrs[0]).toBeCloseTo(0.195197, 5);

    const out = computeNpvIrrCapitalAllocation(DEFAULT_NPV_IRR_PARAMS);
    expect(out.pvInflows).toBeCloseTo(63.136274, 5);
    expect(out.pvOutflows).toBeCloseTo(50, 6);
    expect(out.npv).toBeCloseTo(13.136274, 5);
    expect(out.profitabilityIndex).toBeCloseTo(63.136274 / 50, 5);
    expect(out.primaryIrr).toBeCloseTo(0.195197, 5);
    expect(out.signChanges).toBe(1);
    expect(out.decision).toBe('accept');
  });

  it('matches 2027 CFA L1 V3 LM5 Example 5 (Gerhardt unconventional fractional XNPV)', () => {
    const schedule: CashFlowItem[] = [
      { t: 0, cf: -50 },
      { t: 1, cf: 10 },
      { t: 1.5, cf: -5 },
      { t: 2, cf: 13 },
      { t: 3, cf: 16 },
      { t: 4, cf: 19 },
      { t: 5, cf: 23 },
    ];

    const xnpv = computeNpv(schedule, 0.1);
    expect(xnpv).toBeCloseTo(4.780273, 5);
    expect(countSignChanges(schedule)).toBe(3);

    // Also verify Mode 3 preset reproduces Example 5 identically
    const out = computeNpvIrrCapitalAllocation({
      ...DEFAULT_NPV_IRR_PARAMS,
      scenarioMode: 3,
      discountRate: 0.1,
      cf0: -50,
      cf1: 10,
      cf2: 13,
      cf3: 16,
      cf4: 19,
      cf5: 23,
    });
    expect(out.usesFractionalTiming).toBe(true);
    expect(out.npv).toBeCloseTo(4.780273, 5);
    expect(out.decision).toBe('accept');
  });

  it('matches 2027 CFA L1 V3 LM5 Example 7 (Gerhardt fractional XIRR)', () => {
    const schedule: CashFlowItem[] = [
      { t: 0, cf: -50 },
      { t: 1, cf: 0 },
      { t: 2, cf: 1 },
      { t: 2.5, cf: 3 },
      { t: 3, cf: 16 },
      { t: 4, cf: 20 },
      { t: 5, cf: 25 },
    ];

    const irrs = findAllIrrs(schedule);
    expect(irrs).toHaveLength(1);
    const xirr = irrs[0]!;
    expect(xirr).toBeCloseTo(0.067575, 5);
    expect(computeNpv(schedule, xirr)).toBeCloseTo(0, 8);

    // Also verify Mode 3 delayed ramp preset reproduces Example 7 identically
    const out = computeNpvIrrCapitalAllocation({
      ...DEFAULT_NPV_IRR_PARAMS,
      scenarioMode: 3,
      discountRate: 0.1,
      cf0: -50,
      cf1: 0,
      cf2: 1,
      cf3: 16,
      cf4: 20,
      cf5: 25,
    });
    expect(out.fractionalVariant).toBe('xirr-delayed-ramp');
    expect(out.primaryIrr).toBeCloseTo(0.067575, 5);
    expect(out.decision).toBe('reject');
  });

  it('discovers exact dual IRRs (100% and 200%) for 2027 CFA L1 V3 LM5 Multiple IRRs illustration', () => {
    const schedule: CashFlowItem[] = [
      { t: 0, cf: -1000 },
      { t: 1, cf: 5000 },
      { t: 2, cf: -6000 },
    ];

    expect(countSignChanges(schedule)).toBe(2);

    const irrs = findAllIrrs(schedule);
    expect(irrs).toHaveLength(2);
    expect(irrs[0]).toBeCloseTo(1.0, 7);
    expect(irrs[1]).toBeCloseTo(2.0, 7);
    expect(computeNpv(schedule, 1.0)).toBeCloseTo(0, 8);
    expect(computeNpv(schedule, 2.0)).toBeCloseTo(0, 8);
    expect(computeNpv(schedule, 1.4)).toBeGreaterThan(0);
    expect(computeNpv(schedule, 0.5)).toBeLessThan(0);
    expect(computeNpv(schedule, 2.5)).toBeLessThan(0);

    // Verify Mode 1 default produces both roots and positive NPV inside (100%, 200%)
    const out = computeNpvIrrCapitalAllocation({
      ...DEFAULT_NPV_IRR_PARAMS,
      scenarioMode: 1,
      discountRate: 1.4,
    });
    expect(out.positiveIrrs).toHaveLength(2);
    expect(out.positiveIrrs[0]).toBeCloseTo(1.0, 6);
    expect(out.positiveIrrs[1]).toBeCloseTo(2.0, 6);
    expect(out.npv).toBeCloseTo(41.666667, 4);
    expect(out.decision).toBe('accept');
  });

  it('matches 2027 CFA L1 V3 LM5 Question Set 4 (delayed inflow NPV and IRR)', () => {
    const qs4: CashFlowItem[] = [
      { t: 0, cf: -33 },
      { t: 1, cf: 0 },
      { t: 2, cf: 16 },
      { t: 3, cf: 24 },
      { t: 4, cf: 7 },
    ];

    expect(computeNpv(qs4, 0.075)).toBeCloseTo(5.405979, 5);
    const irrs = findAllIrrs(qs4);
    expect(irrs).toHaveLength(1);
    expect(irrs[0]).toBeCloseTo(0.135657, 5);
    expect(countSignChanges(qs4)).toBe(1);
  });

  it('applies 2027 CFA L1 V3 LM5 after-tax adjustment CF * (1 - t) to future cash flows', () => {
    // 2027 CFA L1 V3 LM5 QS 4 (Bradshaw, PDF p. 171): gross [-7.5, 4.5, 4.5, 6.0], tax 18%, r = 6%
    const gross: CashFlowItem[] = [
      { t: 0, cf: -7.5 },
      { t: 1, cf: 4.5 },
      { t: 2, cf: 4.5 },
      { t: 3, cf: 6.0 },
    ];
    const afterTax = applyAfterTax(gross, 0.18);

    expect(afterTax[0]!.cf).toBeCloseTo(-7.5, 6);
    expect(afterTax[1]!.cf).toBeCloseTo(3.69, 6);
    expect(afterTax[2]!.cf).toBeCloseTo(3.69, 6);
    expect(afterTax[3]!.cf).toBeCloseTo(4.92, 6);
    expect(computeNpv(afterTax, 0.06)).toBeCloseTo(3.396146, 5);

    // Higher tax rate strictly lowers NPV and IRR for conventional projects
    const lowTax = computeNpvIrrCapitalAllocation({
      ...DEFAULT_NPV_IRR_PARAMS,
      taxRate: 0.1,
    });
    const highTax = computeNpvIrrCapitalAllocation({
      ...DEFAULT_NPV_IRR_PARAMS,
      taxRate: 0.3,
    });
    expect(highTax.npv).toBeLessThan(lowTax.npv);
    expect(highTax.primaryIrr!).toBeLessThan(lowTax.primaryIrr!);
  });

  it('matches exact analytical derivative against central finite differences', () => {
    const schedules: CashFlowItem[][] = [
      [
        { t: 0, cf: -50 },
        { t: 1, cf: 16 },
        { t: 2, cf: 16 },
        { t: 3, cf: 16 },
        { t: 4, cf: 16 },
        { t: 5, cf: 20 },
      ],
      [
        { t: 0, cf: -50 },
        { t: 1, cf: 10 },
        { t: 1.5, cf: -5 },
        { t: 2, cf: 13 },
        { t: 3, cf: 16 },
        { t: 4, cf: 19 },
        { t: 5, cf: 23 },
      ],
      [
        { t: 0, cf: -1000 },
        { t: 1, cf: 5000 },
        { t: 2, cf: -6000 },
      ],
    ];
    const rates = [0.02, 0.1, 0.25, 1.2];
    const h = 1e-6;

    for (const schedule of schedules) {
      for (const r of rates) {
        const analytical = computeNpvDerivative(schedule, r);
        const finiteDiff =
          (computeNpv(schedule, r + h) - computeNpv(schedule, r - h)) / (2 * h);
        expect(analytical).toBeCloseTo(finiteDiff, 5);
      }
    }
  });

  it('satisfies crossover rate identity NPV_A(r*) === NPV_B(r*) and detects NPV-IRR conflict zone', () => {
    const scheduleA: CashFlowItem[] = [
      { t: 0, cf: -50 },
      { t: 1, cf: 16 },
      { t: 2, cf: 16 },
      { t: 3, cf: 16 },
      { t: 4, cf: 16 },
      { t: 5, cf: 20 },
    ];
    const crossovers = findCrossoverRates(scheduleA, MUTUALLY_EXCLUSIVE_PROJECT_B);
    expect(crossovers.length).toBeGreaterThanOrEqual(1);

    for (const rStar of crossovers) {
      const npvA = computeNpv(scheduleA, rStar);
      const npvB = computeNpv(MUTUALLY_EXCLUSIVE_PROJECT_B, rStar);
      expect(npvA).toBeCloseTo(npvB, 6);
    }

    const out = computeNpvIrrCapitalAllocation({
      ...DEFAULT_NPV_IRR_PARAMS,
      scenarioMode: 2,
      discountRate: 0.1,
    });
    expect(out.primaryCrossoverRate).not.toBeNull();
    expect(out.primaryCrossoverRate!).toBeGreaterThan(0.1);
    expect(out.primaryCrossoverRate!).toBeLessThan(out.primaryIrr!);
    expect(out.isInConflictZone).toBe(true);
    expect(out.preferredProject).toBe('B');
    expect(out.primaryIrr!).toBeGreaterThan(out.primaryIrrB!);
    expect(out.npvB!).toBeGreaterThan(out.npv);
  });

  it('enforces delay-shift monotonicity on NPV and IRR while preserving unshifted ghost baseline', () => {
    const delays = [0, 0.5, 1.0, 1.5, 2.0];
    const results = delays.map((delayShift) =>
      computeNpvIrrCapitalAllocation({
        ...DEFAULT_NPV_IRR_PARAMS,
        delayShift,
      }),
    );

    // Unshifted baseline stays identical regardless of delayShift
    const baseNpv = results[0]!.npv;
    for (const res of results) {
      expect(res.unshiftedNpv).toBeCloseTo(baseNpv, 6);
    }

    // Strict monotonic decrease in NPV and IRR as inflows are pushed further out
    for (let i = 1; i < results.length; i += 1) {
      expect(results[i]!.npv).toBeLessThan(results[i - 1]!.npv);
      expect(results[i]!.primaryIrr!).toBeLessThan(results[i - 1]!.primaryIrr!);
    }

    // Verify applyDelayShift leaves t = 0 intact and shifts all t > 0
    const shifted = applyDelayShift(
      [
        { t: 0, cf: -50 },
        { t: 1, cf: 20 },
        { t: 2.5, cf: 40 },
      ],
      0.5,
    );
    expect(shifted.map((s) => s.t)).toEqual([0, 1.5, 3.0]);
  });

  it('handles zero-root schedules and extreme/NaN domain inputs cleanly without NaN or Infinity', () => {
    // Zero sign changes -> empty roots
    expect(countSignChanges([{ t: 0, cf: 10 }, { t: 1, cf: 20 }])).toBe(0);
    expect(findAllIrrs([{ t: 0, cf: 10 }, { t: 1, cf: 20 }])).toEqual([]);
    expect(findAllIrrs([{ t: 0, cf: -50 }, { t: 1, cf: -10 }])).toEqual([]);

    // Sign changes present (2) but negative quadratic discriminant -> zero real roots
    const noRealRoots: CashFlowItem[] = [
      { t: 0, cf: -100 },
      { t: 1, cf: 150 },
      { t: 2, cf: -100 },
    ];
    expect(countSignChanges(noRealRoots)).toBe(2);
    expect(findAllIrrs(noRealRoots)).toEqual([]);

    // Denominator guard 1 + r >= 0.01 prevents division by zero or complex powers
    const sample: CashFlowItem[] = [
      { t: 0, cf: -50 },
      { t: 1.5, cf: 30 },
      { t: 2.5, cf: 40 },
    ];
    for (const badR of [-1.0, -5.0, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const npv = computeNpv(sample, badR);
      const deriv = computeNpvDerivative(sample, badR);
      expect(Number.isFinite(npv)).toBe(true);
      expect(Number.isFinite(deriv)).toBe(true);
    }

    // Sanitization inside main compute function
    const sanitized = computeNpvIrrCapitalAllocation({
      scenarioMode: Number.NaN,
      discountRate: Number.POSITIVE_INFINITY,
      delayShift: -4,
      taxRate: 3,
      cf0: Number.NaN,
      cf1: Number.NaN,
      cf2: 16,
      cf3: 16,
      cf4: 16,
      cf5: 20,
    });
    expect(Number.isFinite(sanitized.npv)).toBe(true);
    expect(Number.isFinite(sanitized.npvDerivative)).toBe(true);
    expect(sanitized.curvePoints.every((pt) => Number.isFinite(pt.npvA))).toBe(true);
  });

  it('renders valid KaTeX with zero NaN/Infinity across defaults, presets, storySteps, and zero-IRR regimes', () => {
    const def = npvIrrCapitalAllocationDefinition;
    const defaults: NpvIrrCapitalAllocationParams = { ...DEFAULT_NPV_IRR_PARAMS };

    const mergeParams = (
      partial?: Partial<NpvIrrCapitalAllocationParams>,
    ): NpvIrrCapitalAllocationParams => {
      const merged: NpvIrrCapitalAllocationParams = { ...defaults };
      if (partial) {
        for (const [k, v] of Object.entries(partial)) {
          if (typeof v === 'number') {
            merged[k] = v;
          }
        }
      }
      return canonicalizeParams(merged, def.parameters);
    };

    const paramVarKeys = new Set(def.parameters.map((p) => p.varKey));
    const primaryFormula = def.formulas[0]!;
    for (const lv of primaryFormula.linkedVars) {
      expect(paramVarKeys.has(lv.varKey)).toBe(true);
      expect(primaryFormula.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}`);
    }

    const scenarios: NpvIrrCapitalAllocationParams[] = [
      canonicalizeParams(defaults, def.parameters),
      ...def.presets.map((p) => mergeParams(p.params)),
      ...def.storySteps
        .filter((s) => s.params !== undefined)
        .map((s) => mergeParams(s.params)),
      // Zero-IRR stress case (all outflows)
      mergeParams({
        scenarioMode: 0,
        cf0: -50,
        cf1: -10,
        cf2: -10,
        cf3: 0,
        cf4: 0,
        cf5: 0,
      }),
    ];

    for (const params of scenarios) {
      const computed = def.compute(params);
      for (const formula of def.formulas) {
        const symHtml = katex.renderToString(formula.symbolicLatex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: (ctx) =>
            ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
        });
        expect(symHtml.length).toBeGreaterThan(0);

        const subLatex = formula.substitutedLatex(params, computed);
        expect(subLatex).not.toMatch(/NaN|Infinity|undefined/);
        const subHtml = katex.renderToString(subLatex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: (ctx) =>
            ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
        });
        expect(subHtml.length).toBeGreaterThan(0);
      }
    }
  });
});
