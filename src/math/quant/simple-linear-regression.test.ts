import { describe, expect, it } from 'vitest';
import { canonicalizeParams } from '@/engine/url-codec';
import { simpleLinearRegressionDefinition } from '@/visualizers/qm-simple-linear-regression/definition';
import {
  DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
  computeOlsFromData,
  computeOlsFromSummaryStats,
  computeRegressionSseGrid,
  computeSimpleLinearRegression,
  computeSlopeInference,
  computeSseAt,
} from './simple-linear-regression';
import { studentTInvCdf } from './distributions-core';

describe('simple-linear-regression (CFA 2027 L1 Vol 1 LM 10)', () => {
  it('reproduces Worked Example 1: Real GDP Growth vs. Inflation OLS & ANOVA (Exhibits 2, 11, 13)', () => {
    const res = computeOlsFromSummaryStats({
      n: 20,
      xBar: 2.63,
      yBar: 4.92,
      sxy: 62.13,
      sxx: 49.1,
      sst: 122.37,
    });

    expect(res.valid).toBe(true);
    expect(res.df).toBe(18);
    expect(res.b1).toBeCloseTo(1.2654, 3);
    expect(res.b0).toBeCloseTo(1.5921, 3);
    expect(res.ssr).toBeCloseTo(78.62, 2);
    expect(res.sse).toBeCloseTo(43.75, 2);
    expect(res.r2).toBeCloseTo(0.6425, 3);
    expect(res.mse).toBeCloseTo(2.43, 2);
    expect(res.fStat).toBeCloseTo(32.34, 1);
    expect(res.see).toBeCloseTo(1.56, 2);

    // Preset 0 full point dataset reproduces the exact same summary moments
    const preset0 = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 0,
      functionalForm: 0,
    });
    expect(preset0.ols.n).toBe(20);
    expect(preset0.ols.b1).toBeCloseTo(1.27, 2);
    expect(preset0.ols.b0).toBeCloseTo(1.59, 2);
    expect(preset0.ols.ssr).toBeCloseTo(78.62, 2);
    expect(preset0.ols.sse).toBeCloseTo(43.75, 2);
    expect(preset0.ols.r2).toBeCloseTo(0.6425, 3);
    expect(preset0.ols.fStat).toBeCloseTo(32.34, 1);
    expect(preset0.ols.see).toBeCloseTo(1.56, 2);
  });

  it('reproduces Worked Example 2: Swedish Inflation Unbiasedness Test (Exhibit 14)', () => {
    const slopeTest = computeSlopeInference({
      estimate: 0.983,
      se: 0.0155,
      hypothesized: 1.0,
      df: 58,
      alpha: 0.05,
    });
    const interceptTest = computeSlopeInference({
      estimate: 0.0001,
      se: 0.0002,
      hypothesized: 0.0,
      df: 58,
      alpha: 0.05,
    });

    expect(slopeTest.tCrit).toBeCloseTo(2.0017, 4);
    expect(slopeTest.tStat).toBeCloseTo(-1.0968, 4);
    expect(slopeTest.rejectNull).toBe(false);

    expect(interceptTest.tCrit).toBeCloseTo(2.0017, 4);
    expect(interceptTest.tStat).toBeCloseTo(0.5, 4);
    expect(interceptTest.rejectNull).toBe(false);
  });

  it('reproduces Worked Example 3: Swiss Companies Log-Lin Prediction (Exhibit 26)', () => {
    const preset1 = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 1,
      functionalForm: 1,
      forecastX: 2.0,
      alpha: 0.05,
    });

    expect(preset1.ols.n).toBe(34);
    expect(preset1.ols.df).toBe(32);
    expect(preset1.ols.b0).toBeCloseTo(0.5987, 4);
    expect(preset1.ols.b1).toBeCloseTo(0.2951, 4);
    expect(preset1.ols.ssr).toBeCloseTo(102.9152, 3);
    expect(preset1.ols.sse).toBeCloseTo(2.2152, 3);
    expect(preset1.ols.r2).toBeCloseTo(0.9789, 4);
    expect(preset1.ols.see).toBeCloseTo(0.2631, 4);
    expect(preset1.ols.yHatF).toBeCloseTo(1.1889, 4);
    expect(preset1.ols.backTransformedYHatF).toBeCloseTo(3.2835, 3);
  });

  it('reproduces Worked Example 4: LVMH CAPM Beta Regression (Exhibits 27 & 29)', () => {
    const preset2 = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 2,
      functionalForm: 0,
      forecastX: 0.05,
      alpha: 0.05,
      nullSlope: 0.0,
    });

    expect(preset2.ols.n).toBe(104);
    expect(preset2.ols.df).toBe(102);
    expect(preset2.ols.ssr).toBeCloseTo(0.108622, 5);
    expect(preset2.ols.sse).toBeCloseTo(0.041994, 5);
    expect(preset2.ols.sst).toBeCloseTo(0.150616, 5);
    expect(preset2.ols.r2).toBeCloseTo(0.7212, 3);
    expect(preset2.ols.b1).toBeCloseTo(1.3684, 4);
    expect(preset2.ols.seB1).toBeCloseTo(0.08425, 4);
    expect(preset2.ols.tB1).toBeCloseTo(16.243, 2);

    // Textbook uses rounded 1.96 * 0.084 = 0.1646 -> (1.2038, 1.5330); exact tCrit gives (1.2013, 1.5355)
    const tCrit = studentTInvCdf(0.975, 102);
    expect(preset2.ols.ciB1[0]).toBeCloseTo(1.3684 - tCrit * preset2.ols.seB1, 4);
    expect(preset2.ols.ciB1[1]).toBeCloseTo(1.3684 + tCrit * preset2.ols.seB1, 4);
    expect(preset2.ols.ciB1[0]).toBeCloseTo(1.2038, 2);
    expect(preset2.ols.ciB1[1]).toBeCloseTo(1.533, 2);
  });

  it('satisfies core OLS invariants: sum(e_i)=0, SST=SSR+SSE, and F=t_b1^2', () => {
    const out = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 0,
      functionalForm: 0,
      nullSlope: 0,
    });
    const sumResiduals = out.ols.points.reduce((acc, p) => acc + p.residual, 0);
    expect(sumResiduals).toBeCloseTo(0, 10);
    expect(out.ols.sst).toBeCloseTo(out.ols.ssr + out.ols.sse, 10);
    expect(out.ols.fStat).toBeCloseTo(out.ols.tB1 * out.ols.tB1, 8);
  });

  it('ensures prediction interval is strictly narrowest at X_f = xBar', () => {
    const base = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 0,
    });
    const atMean = computeOlsFromData(
      base.ols.points.map((p) => ({ x: p.rawX, y: p.rawY })),
      { forecastX: base.ols.xBar, alpha: 0.05 },
    );
    const farRight = computeOlsFromData(
      base.ols.points.map((p) => ({ x: p.rawX, y: p.rawY })),
      { forecastX: base.ols.xBar + 3.5, alpha: 0.05 },
    );
    const farLeft = computeOlsFromData(
      base.ols.points.map((p) => ({ x: p.rawX, y: p.rawY })),
      { forecastX: base.ols.xBar - 3.5, alpha: 0.05 },
    );

    expect(farRight.sf).toBeGreaterThan(atMean.sf);
    expect(farLeft.sf).toBeGreaterThan(atMean.sf);
    expect(farRight.piUpper - farRight.piLower).toBeGreaterThan(
      atMean.piUpper - atMean.piLower,
    );
  });

  it('minimizes SSE strictly at (b0Hat, b1Hat) across the heatmap grid', () => {
    const out = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 0,
    });
    const { sseHeatmapGrid, ols } = out;
    const center = Math.floor(sseHeatmapGrid.xValues.length / 2);
    const centerVal = sseHeatmapGrid.values[center]?.[center];
    expect(centerVal).toBeCloseTo(ols.sse, 10);
    expect(sseHeatmapGrid.minVal).toBeCloseTo(ols.sse, 10);

    // Every off-center perturbation strictly increases SSE
    const pts = ols.points.map((p) => ({ x: p.x, y: p.y }));
    expect(computeSseAt(pts, ols.b0 + 0.1, ols.b1)).toBeGreaterThan(ols.sse);
    expect(computeSseAt(pts, ols.b0, ols.b1 - 0.1)).toBeGreaterThan(ols.sse);
  });

  it('guards non-positive values under log transforms and sanitizes NaN inputs', () => {
    const capmLogLog = computeSimpleLinearRegression({
      datasetPreset: 2, // contains negative excess returns
      functionalForm: 3, // log-log
      forecastX: Number.NaN,
      alpha: Number.NaN,
      nullSlope: Number.NaN,
      outlierShift: Number.NaN,
    });
    expect(capmLogLog.ols.droppedCount).toBeGreaterThan(0);
    expect(Number.isFinite(capmLogLog.ols.b1)).toBe(true);
    expect(Number.isFinite(capmLogLog.ols.r2)).toBe(true);

    // Tiny all-negative dataset under log-lin cleanly returns valid=false
    const invalidLog = computeOlsFromData(
      [
        { x: 1, y: -2 },
        { x: 2, y: -3 },
        { x: 3, y: -1 },
      ],
      { functionalForm: 1 },
    );
    expect(invalidLog.valid).toBe(false);
    expect(invalidLog.droppedCount).toBe(3);

    // All-positive datasets support all 4 functional forms with zero dropped points
    for (const preset of [0, 1, 3] as const) {
      const check = computeSimpleLinearRegression({
        ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
        datasetPreset: preset,
        functionalForm: 3,
        forecastX: 2.0,
      });
      expect(check.ols.droppedCount).toBe(0);
      expect(check.ols.valid).toBe(true);
    }
  });

  it('shifts slope and leverage metrics deterministically under outlierShift', () => {
    const clean = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 3,
      outlierShift: 0,
    });
    const shifted = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 3,
      outlierShift: 6,
    });
    expect(shifted.ols.b1).toBeGreaterThan(clean.ols.b1);
    expect(shifted.ols.see).toBeGreaterThan(clean.ols.see);
  });

  it('handles perfect zero-noise collinearity, worker SSE grid, and log-X dynamicBounds cleanly', () => {
    // Perfect linear relationship: SSE = 0, R^2 = 1 -> no NaN anywhere
    const perfect = computeOlsFromData(
      [
        { x: 1, y: 3 },
        { x: 2, y: 5 },
        { x: 3, y: 7 },
        { x: 4, y: 9 },
      ],
      { functionalForm: 0, forecastX: 5 },
    );
    expect(perfect.valid).toBe(true);
    expect(perfect.b0).toBeCloseTo(1, 10);
    expect(perfect.b1).toBeCloseTo(2, 10);
    expect(perfect.sse).toBeCloseTo(0, 10);
    expect(perfect.r2).toBeCloseTo(1, 10);
    expect(perfect.yHatF).toBeCloseTo(11, 10);

    // Off-thread 35x35 SSE grid attains global minimum at center cell
    const highResGrid = computeRegressionSseGrid(DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS, 35);
    expect(highResGrid.xValues).toHaveLength(35);
    const center = Math.floor(35 / 2);
    expect(highResGrid.values[center]![center]).toBeCloseTo(highResGrid.minVal, 10);

    // dynamicBounds forces strictly positive forecastX for Lin-Log & Log-Log
    const logXBounded = canonicalizeParams(
      { ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS, datasetPreset: 0, functionalForm: 2, forecastX: -3 },
      simpleLinearRegressionDefinition.parameters,
    );
    expect(logXBounded.forecastX).toBeGreaterThan(0);

    const capmLogXBounded = canonicalizeParams(
      { ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS, datasetPreset: 2, functionalForm: 3, forecastX: -0.1 },
      simpleLinearRegressionDefinition.parameters,
    );
    expect(capmLogXBounded.forecastX).toBeGreaterThan(0);

    // Extreme negative outlierShift on GDP preset under Log-Lin preserves all 20 points (clamped >= 0.05)
    const gdpLogNegOutlier = computeSimpleLinearRegression({
      ...DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
      datasetPreset: 0,
      functionalForm: 1,
      outlierShift: -10,
    });
    expect(gdpLogNegOutlier.ols.droppedCount).toBe(0);
    expect(gdpLogNegOutlier.ols.valid).toBe(true);
  });
});
