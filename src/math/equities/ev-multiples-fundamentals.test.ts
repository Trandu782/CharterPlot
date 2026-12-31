import { describe, expect, it } from 'vitest';
import {
  AIRLINE_PEERS_EXHIBIT_13,
  computeEvMultipleGrid,
  computeEvMultiplesFundamentals,
  DEFAULT_EV_MULTIPLES_PARAMS,
  EV_MULT_MIN_SPREAD,
} from './ev-multiples-fundamentals';

describe('ev-multiples-fundamentals (2027 CFA L1 Vol 5 LM 7)', () => {
  it('matches Drayton Company Base Case EV/EBITDA decomposition (LM 7 Eq. 21)', () => {
    const res = computeEvMultiplesFundamentals({
      ...DEFAULT_EV_MULTIPLES_PARAMS,
      ebitda: 300,
      depreciation: 150,
      capex: 190,
      deltaWc: 0,
      taxRate: 0.3,
      wacc: 0.071,
      growthRate: 0.02,
      observedEvEbitda: 3.52,
    });

    expect(res.afterTaxEbitdaTerm).toBeCloseTo(13.7255, 4);
    expect(res.depShieldTerm).toBeCloseTo(2.9412, 4);
    expect(res.capexDragTerm).toBeCloseTo(-12.4183, 4);
    expect(res.dwcDragTerm).toBeCloseTo(0, 6);
    expect(res.justifiedEvEbitda).toBeCloseTo(4.2484, 4);
    expect(res.justifiedEvEbitda).toBeCloseTo(4.25, 2);
    expect(res.valuationGapMultiple).toBeCloseTo(4.248366 - 3.52, 4);
    expect(res.domainClamped).toBe(false);
    expect(res.justifiedEvFcff).toBeCloseTo(1 / 0.051, 6);
  });

  it('matches Drayton Company Updated Case EV/EBITDA after CapEx shock (LM 7 Eq. 21)', () => {
    const res = computeEvMultiplesFundamentals({
      ...DEFAULT_EV_MULTIPLES_PARAMS,
      ebitda: 300,
      depreciation: 180,
      capex: 230,
      deltaWc: 0,
      taxRate: 0.25,
      wacc: 0.071,
      growthRate: 0.025,
      observedEvEbitda: 3.52,
    });

    expect(res.afterTaxEbitdaTerm).toBeCloseTo(16.3043, 4);
    expect(res.depShieldTerm).toBeCloseTo(3.2609, 4);
    expect(res.capexDragTerm).toBeCloseTo(-16.6667, 4);
    expect(res.justifiedEvEbitda).toBeCloseTo(2.8986, 4);
    expect(res.justifiedEvEbitda).toBeCloseTo(2.9, 2);
  });

  it('reconciles Exhibit 13 EasyJet vs Ryanair EV bridges and EV/EBITDA multiples', () => {
    const easyjet = AIRLINE_PEERS_EXHIBIT_13.find((p) => p.id === 'easyjet');
    const ryanair = AIRLINE_PEERS_EXHIBIT_13.find((p) => p.id === 'ryanair');

    expect(easyjet).toBeDefined();
    expect(ryanair).toBeDefined();

    // EasyJet (GBP M): 3,532.3 + 3,186.0 - 3,363.0 = 3,355.3
    expect(easyjet!.enterpriseValue).toBeCloseTo(3355.3, 1);
    expect(easyjet!.netDebt).toBeCloseTo(-177.0, 1);
    expect(easyjet!.evEbitda).toBeCloseTo(2.93, 2);

    // Ryanair (EUR M): 20,526.5 + 2,746.8 - 4,133.2 = 19,140.1
    expect(ryanair!.enterpriseValue).toBeCloseTo(19140.1, 1);
    expect(ryanair!.netDebt).toBeCloseTo(-1386.4, 1);
    expect(ryanair!.evEbitda).toBeCloseTo(6.18, 2);
  });

  it('satisfies exact analytical identities for Eq. 21 and Eq. 26', () => {
    const res = computeEvMultiplesFundamentals({
      ...DEFAULT_EV_MULTIPLES_PARAMS,
      ebitda: 420,
      depreciation: 95,
      capex: 140,
      deltaWc: 25,
      taxRate: 0.24,
      wacc: 0.09,
      growthRate: 0.03,
    });

    // 4-component sum === (FCFF_1 / EBITDA) / (WACC - g)
    const componentSum =
      res.afterTaxEbitdaTerm +
      res.depShieldTerm +
      res.capexDragTerm +
      res.dwcDragTerm;
    expect(componentSum).toBeCloseTo(res.justifiedEvEbitda, 10);
    expect(res.justifiedEvEbitda).toBeCloseTo(
      (res.impliedFcff1 / 420) / (0.09 - 0.03),
      10,
    );

    // Waterfall final step matches justified EV/EBITDA
    const lastStep = res.waterfallSteps[res.waterfallSteps.length - 1];
    expect(lastStep?.end).toBeCloseTo(res.justifiedEvEbitda, 10);

    // Eq. 26: when ROC === WACC and g === ROC * RR, EV / Book Capital === 1.0
    const wacc = 0.085;
    const rr = 0.35;
    const eq26 = computeEvMultiplesFundamentals({
      ...DEFAULT_EV_MULTIPLES_PARAMS,
      mode: 1,
      roc: wacc,
      reinvestmentRate: rr,
      wacc,
      growthRate: wacc * rr,
    });
    expect(eq26.justifiedEvCapital).toBeCloseTo(1.0, 10);
    expect(eq26.valueCreationSpread).toBeCloseTo(0, 10);
  });

  it('guards g >= WACC, negative implied FCFF, grid divergence, and NaN inputs', () => {
    const clamped = computeEvMultiplesFundamentals({
      ...DEFAULT_EV_MULTIPLES_PARAMS,
      wacc: 0.07,
      growthRate: 0.09,
    });
    expect(clamped.domainClamped).toBe(true);
    expect(clamped.effectiveGrowth).toBeCloseTo(0.07 - EV_MULT_MIN_SPREAD, 6);
    expect(Number.isFinite(clamped.justifiedEvEbitda)).toBe(true);

    // Heavy CapEx makes implied FCFF negative -> negative justified EV/EBITDA
    const negativeFcff = computeEvMultiplesFundamentals({
      ...DEFAULT_EV_MULTIPLES_PARAMS,
      ebitda: 200,
      depreciation: 50,
      capex: 300,
      deltaWc: 20,
      taxRate: 0.25,
      wacc: 0.08,
      growthRate: 0.02,
    });
    expect(negativeFcff.impliedFcff1).toBeLessThan(0);
    expect(negativeFcff.justifiedEvEbitda).toBeLessThan(0);

    // NaN / Infinity sanitization
    const sanitized = computeEvMultiplesFundamentals({
      mode: Number.NaN,
      ebitda: Number.NaN,
      depreciation: Number.POSITIVE_INFINITY,
      capex: Number.NaN,
      deltaWc: Number.NaN,
      taxRate: Number.NaN,
      wacc: Number.NaN,
      growthRate: Number.NaN,
      roc: Number.NaN,
      reinvestmentRate: Number.NaN,
      observedEvEbitda: Number.NaN,
    });
    expect(Number.isFinite(sanitized.justifiedEvEbitda)).toBe(true);
    expect(Number.isFinite(sanitized.justifiedEvCapital)).toBe(true);
    expect(sanitized.mode).toBe(0);

    // Grid contains nulls where g >= wacc - EV_MULT_MIN_SPREAD and clamps upper range
    const grid = computeEvMultipleGrid(DEFAULT_EV_MULTIPLES_PARAMS, 26);
    expect(grid.xValues).toHaveLength(26);
    expect(grid.yValues).toHaveLength(26);
    expect(grid.values).toHaveLength(26);

    let nullCount = 0;
    let finiteMax = Number.NEGATIVE_INFINITY;
    for (let yIdx = 0; yIdx < grid.yValues.length; yIdx++) {
      const g = grid.yValues[yIdx]!;
      for (let xIdx = 0; xIdx < grid.xValues.length; xIdx++) {
        const wacc = grid.xValues[xIdx]!;
        const v = grid.values[yIdx]![xIdx]!;
        if (g >= wacc - EV_MULT_MIN_SPREAD) {
          expect(v).toBeNull();
          nullCount++;
        } else {
          expect(v).not.toBeNull();
          if (v !== null && v > finiteMax) finiteMax = v;
        }
      }
    }
    expect(nullCount).toBeGreaterThan(0);
    expect(grid.clampedMaxVal).toBeLessThanOrEqual(finiteMax);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
  });
});
