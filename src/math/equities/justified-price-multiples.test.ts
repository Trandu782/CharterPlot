import { describe, expect, it } from 'vitest';
import {
  computeJustifiedMultipleGrid,
  computeJustifiedPriceMultiples,
  DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
  JUSTIFIED_MIN_SPREAD,
  LM7_PEER_FIRMS,
  solveOlsTwoVariable,
} from './justified-price-multiples';

describe('justified-price-multiples — 2027 CFA L1 V5 LM 7 worked examples & invariants', () => {
  it('reproduces LM 7 KC justified P/E, P/S, and trailing dividend yield (pp. 232, 236, 245)', () => {
    const res = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      multipleMode: 0,
      linkGrowthToSgr: 0,
      payoutRatio: 0.8,
      growthRate: 0.03,
      requiredReturn: 0.08,
      netProfitMargin: 0.15,
      roe: 0.15,
    });

    expect(res.trailingPe).toBeCloseTo(16.48, 6);
    expect(res.leadingPe).toBeCloseTo(16.0, 6);
    expect(res.justifiedPs).toBeCloseTo(2.472, 6);
    expect(res.trailingDividendYield).toBeCloseTo(0.05 / 1.03, 6);
    expect(res.trailingDividendYield * 100).toBeCloseTo(4.8544, 3);
    expect(res.pegRatio).toBeCloseTo(16.0 / 3.0, 6);
    expect(res.domainClamped).toBe(false);
  });

  it('reproduces LM 7 Exhibit 9 justified trailing P/E sensitivity table (p. 233)', () => {
    const cases: Array<{ re: number; g: number; expected: number }> = [
      { re: 0.08, g: 0.0, expected: 10.0 },
      { re: 0.08, g: 0.03, expected: 16.48 },
      { re: 0.08, g: 0.05, expected: 28.0 },
      { re: 0.12, g: 0.03, expected: 9.1556 },
      { re: 0.12, g: 0.05, expected: 12.0 },
    ];

    for (const c of cases) {
      const res = computeJustifiedPriceMultiples({
        ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
        payoutRatio: 0.8,
        requiredReturn: c.re,
        growthRate: c.g,
      });
      expect(res.trailingPe).toBeCloseTo(c.expected, 2);
    }
  });

  it('reproduces LM 7 KC SGR-linked payout drop from 80% to 70% (p. 245)', () => {
    const res = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      multipleMode: 2,
      linkGrowthToSgr: 1,
      roe: 0.15,
      payoutRatio: 0.7,
      requiredReturn: 0.08,
      growthRate: 0.03, // ignored because linkGrowthToSgr = 1
    });

    expect(res.sgr).toBeCloseTo(0.045, 6);
    expect(res.effectiveGrowth).toBeCloseTo(0.045, 6);
    expect(res.trailingDividendYield).toBeCloseTo(0.035 / 1.045, 6);
    expect(res.trailingDividendYield * 100).toBeCloseTo(3.3493, 3);
  });

  it('reproduces LM 7 KC Ardfield, Bantry, and Cloyne justified P/B and mispricing signals (p. 220)', () => {
    const bantry = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      multipleMode: 1,
      linkGrowthToSgr: 0,
      roe: 0.1,
      growthRate: 0.03,
      requiredReturn: 0.08,
      observedMultiple: 1.32,
    });
    expect(bantry.justifiedPb).toBeCloseTo(1.4, 4);
    expect(bantry.valuationSignal).toBe('undervalued');

    const ardfield = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      multipleMode: 1,
      linkGrowthToSgr: 0,
      roe: 0.13,
      growthRate: 0.02,
      requiredReturn: 0.082,
      observedMultiple: 2.42,
    });
    expect(ardfield.justifiedPb).toBeCloseTo(1.7742, 3);
    expect(ardfield.valuationSignal).toBe('overvalued');

    const cloyne = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      multipleMode: 1,
      linkGrowthToSgr: 0,
      roe: 0.18,
      growthRate: 0.05,
      requiredReturn: 0.083,
      observedMultiple: 4.56,
    });
    expect(cloyne.justifiedPb).toBeCloseTo(3.9394, 3);
    expect(cloyne.valuationSignal).toBe('overvalued');
  });

  it('reproduces LM 7 KC 10-firm cross-sectional OLS P/B regression and Firm 3 residual (p. 222)', () => {
    expect(LM7_PEER_FIRMS).toHaveLength(10);

    const res = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      multipleMode: 3,
      linkGrowthToSgr: 0,
      roe: 0.18,
      growthRate: 0.05,
      requiredReturn: 0.083,
      observedMultiple: 4.56,
    });

    expect(res.ols.singular).toBe(false);
    expect(res.ols.b0).toBeCloseTo(-2.58, 2);
    expect(res.ols.bRoe).toBeCloseTo(29.02, 2);
    expect(res.ols.bGrowth).toBeCloseTo(46.53, 2);
    expect(res.ols.rSquared).toBeGreaterThan(0.85);
    expect(res.ols.rSquared).toBeLessThanOrEqual(1);

    const firm3 = res.peerEvaluations.find((f) => f.id === 3);
    expect(firm3).toBeDefined();
    expect(firm3!.ggmJustifiedPb).toBeCloseTo(3.94, 2);
    expect(firm3!.predictedPb).toBeCloseTo(4.97, 2);
    expect(firm3!.residual).toBeCloseTo(-0.41, 2);
    expect(firm3!.valuationSignal).toBe('undervalued');

    // Active firm matching Firm 3 inputs reproduces the same OLS valuation
    expect(res.activeOlsPredictedPb).toBeCloseTo(4.97, 2);
    expect(res.activeOlsResidual).toBeCloseTo(-0.41, 2);
    expect(res.valuationSignal).toBe('undervalued');
  });

  it('enforces exact analytical identities across multiples and SGR linkage', () => {
    const res = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      multipleMode: 0,
      linkGrowthToSgr: 1,
      payoutRatio: 0.65,
      roe: 0.16,
      requiredReturn: 0.1,
      netProfitMargin: 0.18,
    });

    // P/S === Trailing P/E * NPM
    expect(res.justifiedPs).toBeCloseTo(res.trailingPe * res.netProfitMargin, 10);
    // Trailing P/E === Leading P/E * (1 + g)
    expect(res.trailingPe).toBeCloseTo(
      res.leadingPe * (1 + res.effectiveGrowth),
      10,
    );
    // Trailing Div Yield * Trailing P/E === payout ratio
    expect(res.trailingDividendYield * res.trailingPe).toBeCloseTo(
      res.payoutRatio,
      10,
    );
    // Under SGR link (unclamped), P/B Eq. 5 === P/B Eq. 3
    expect(res.domainClamped).toBe(false);
    expect(res.justifiedPb).toBeCloseTo(res.justifiedPbFromPayout, 10);
  });

  it('guards asymptote divergence, zero-growth PEG, non-finite inputs, and singular OLS matrices', () => {
    // 1. Asymptote clamp when g >= r_e
    const clamped = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      requiredReturn: 0.08,
      growthRate: 0.11,
    });
    expect(clamped.domainClamped).toBe(true);
    expect(clamped.effectiveGrowth).toBeCloseTo(0.08 - JUSTIFIED_MIN_SPREAD, 8);
    expect(Number.isFinite(clamped.trailingPe)).toBe(true);
    expect(Number.isFinite(clamped.justifiedPb)).toBe(true);
    expect(Number.isFinite(clamped.justifiedPs)).toBe(true);
    expect(Number.isFinite(clamped.trailingDividendYield)).toBe(true);

    // 2. Zero / negative growth PEG returns null safely (never Infinity or NaN)
    const zeroG = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      growthRate: 0,
    });
    expect(zeroG.pegRatio).toBeNull();
    expect(Number.isFinite(zeroG.trailingPe)).toBe(true);

    // 3. Non-finite inputs sanitize gracefully
    const badInputs = computeJustifiedPriceMultiples({
      ...DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      requiredReturn: Number.NaN,
      growthRate: Number.POSITIVE_INFINITY,
      payoutRatio: Number.NaN,
    });
    expect(Number.isFinite(badInputs.trailingPe)).toBe(true);
    expect(Number.isFinite(badInputs.justifiedPb)).toBe(true);

    // 4. Collinear / singular OLS dataset returns clean fallback without NaN
    const singularOls = solveOlsTwoVariable([
      { x1: 0.1, x2: 0.02, y: 2.0 },
      { x1: 0.2, x2: 0.04, y: 3.0 },
      { x1: 0.3, x2: 0.06, y: 4.0 },
    ]);
    expect(singularOls.singular).toBe(true);
    expect(Number.isFinite(singularOls.b0)).toBe(true);
    expect(Number.isFinite(singularOls.b1)).toBe(true);
    expect(Number.isFinite(singularOls.b2)).toBe(true);
    expect(Number.isNaN(singularOls.rSquared)).toBe(false);
  });

  it('builds a clean (r_e, g) sensitivity heatmap with null divergent cells and zero NaNs', () => {
    const grid = computeJustifiedMultipleGrid(DEFAULT_JUSTIFIED_MULTIPLES_PARAMS, 26);

    expect(grid.xValues).toHaveLength(26);
    expect(grid.yValues).toHaveLength(26);
    expect(grid.values).toHaveLength(26);

    let nullCount = 0;
    let finiteCount = 0;

    for (let yIdx = 0; yIdx < grid.yValues.length; yIdx++) {
      const g = grid.yValues[yIdx]!;
      const row = grid.values[yIdx]!;
      expect(row).toHaveLength(26);
      for (let xIdx = 0; xIdx < grid.xValues.length; xIdx++) {
        const re = grid.xValues[xIdx]!;
        const v = row[xIdx];
        if (g >= re - JUSTIFIED_MIN_SPREAD) {
          expect(v).toBeNull();
          nullCount += 1;
        } else {
          expect(v).not.toBeNull();
          expect(Number.isFinite(v as number)).toBe(true);
          finiteCount += 1;
        }
      }
    }

    expect(nullCount).toBeGreaterThan(0);
    expect(finiteCount).toBeGreaterThan(0);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

    // Also verify div-yield override produces strictly finite values in valid domain
    const divGrid = computeJustifiedMultipleGrid(
      DEFAULT_JUSTIFIED_MULTIPLES_PARAMS,
      14,
      'div-yield',
    );
    expect(divGrid.minVal).toBeGreaterThan(0);
    expect(divGrid.clampedMaxVal).toBeLessThan(0.25);
  });
});
