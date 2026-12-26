import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS,
  computeSimpleLinearRegression,
  type SimpleLinearRegressionOutput,
  type SimpleLinearRegressionParams,
} from '@/math/quant/simple-linear-regression';

function formatBound(value: number, absScale: number): string {
  if (!Number.isFinite(value)) return '—';
  return absScale < 0.2 ? value.toFixed(3) : value.toFixed(2);
}

export const simpleLinearRegressionDefinition: VisualizerDefinition<
  SimpleLinearRegressionParams,
  SimpleLinearRegressionOutput
> = {
  id: 'qm-simple-linear-regression',
  slug: 'simple-linear-regression-capm',
  schemaVersion: 1,
  title: 'Simple linear regression and CAPM beta',
  subtitle:
    'Fit ordinary least squares lines across linear and log functional forms, inspect ANOVA variance splits, test slope hypotheses, and map the SSE(b₀, b₁) loss bowl.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 1,
    topicSlug: 'quantitative-methods',
    topicTitle: 'Quantitative Methods',
    learningModules: [
      { number: 10, title: 'Applications of Simple Linear Regression in Finance' },
    ],
    losKeywords: [
      'ordinary least squares regression',
      'ANOVA table and F-statistic',
      'prediction interval',
      'log-lin functional form',
      'CAPM beta estimation',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'datasetPreset',
      label: 'Dataset',
      symbolLatex: 'D',
      varKey: 'dataset',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS.datasetPreset,
      options: [
        { value: 0, label: 'GDP' },
        { value: 1, label: 'Swiss' },
        { value: 2, label: 'CAPM' },
        { value: 3, label: 'Outlier' },
      ],
      group: 'Data & model',
    },
    {
      id: 'functionalForm',
      label: 'Functional form',
      symbolLatex: 'f',
      varKey: 'form',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS.functionalForm,
      options: [
        { value: 0, label: 'Linear' },
        { value: 1, label: 'Log-Lin' },
        { value: 2, label: 'Lin-Log' },
        { value: 3, label: 'Log-Log' },
      ],
      group: 'Data & model',
    },
    {
      id: 'forecastX',
      label: 'Forecast input',
      symbolLatex: 'X_f',
      varKey: 'xf',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: -5,
      max: 10,
      step: 0.05,
      defaultValue: DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS.forecastX,
      dynamicBounds: (current) => {
        const isCapm = Math.round(current.datasetPreset) === 2;
        const form = Math.round(current.functionalForm);
        const needsLogX = form === 2 || form === 3;
        if (isCapm && needsLogX) {
          return {
            min: 0.005,
            max: 0.15,
            reason: 'CAPM log-X forecast requires strictly positive excess return (0.005–0.15).',
          };
        }
        if (isCapm) {
          return {
            min: -0.15,
            max: 0.15,
            reason: 'Monthly CAPM excess market returns span −0.15 to +0.15.',
          };
        }
        if (needsLogX) {
          return {
            min: 0.1,
            max: 10,
            reason: 'Log-X functional forms require strictly positive forecast input (X_f > 0).',
          };
        }
        return {};
      },
      group: 'Inference & forecast',
    },
    {
      id: 'alpha',
      label: 'Significance level',
      symbolLatex: '\\alpha',
      varKey: 'alpha',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.01,
      max: 0.1,
      step: 0.01,
      defaultValue: DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS.alpha,
      group: 'Inference & forecast',
    },
    {
      id: 'nullSlope',
      label: 'Hypothesized slope',
      symbolLatex: 'B_1',
      varKey: 'b1null',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 1,
      min: -2.0,
      max: 2.0,
      step: 0.1,
      defaultValue: DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS.nullSlope,
      group: 'Inference & forecast',
    },
    {
      id: 'outlierShift',
      label: 'High-leverage Y shift',
      symbolLatex: '\\Delta Y_{\\text{out}}',
      varKey: 'outlier',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 1,
      min: -10,
      max: 10,
      step: 0.1,
      defaultValue: DEFAULT_SIMPLE_LINEAR_REGRESSION_PARAMS.outlierShift,
      group: 'Diagnostics',
    },
  ],
  formulas: [
    {
      id: 'ols-fit',
      title: 'Fitted OLS line and prediction interval',
      symbolicLatex:
        '\\hat{Y}_i = \\htmlData{var=b0}{\\hat{b}_0} + \\htmlData{var=b1}{\\hat{b}_1} X_i, \\quad \\text{PI} = \\hat{Y}_f \\pm \\htmlData{var=alpha}{t_{\\alpha/2}}\\, s_f',
      substitutedLatex: (_params, out) => {
        const c = out.ols;
        if (!c.valid) return '\\text{Insufficient valid observations after transform}';
        const sign = c.b1 >= 0 ? '+' : '-';
        const b0Str = Math.abs(c.b0) < 0.05 ? c.b0.toFixed(4) : c.b0.toFixed(3);
        const b1Str = Math.abs(c.b1).toFixed(3);
        const yHatStr = Math.abs(c.yHatF) < 0.2 ? c.yHatF.toFixed(4) : c.yHatF.toFixed(3);
        const sfStr = Math.abs(c.sf) < 0.2 ? c.sf.toFixed(4) : c.sf.toFixed(3);
        return `\\hat{Y}_i = ${b0Str} ${sign} ${b1Str} X_i, \\quad \\text{PI} = ${yHatStr} \\pm ${c.tCrit.toFixed(3)}(${sfStr})`;
      },
      linkedVars: [
        { varKey: 'b0', label: 'b̂₀', meaning: 'Intercept estimate', colorRole: 'neutral' },
        { varKey: 'b1', label: 'b̂₁', meaning: 'Slope / CAPM beta', colorRole: 'accent' },
        { varKey: 'alpha', label: 'α', meaning: 'Significance level', colorRole: 'series-a' },
      ],
    },
    {
      id: 'anova-inference',
      title: 'ANOVA decomposition and slope t-test',
      symbolicLatex:
        'R^2 = \\frac{\\text{SSR}}{\\text{SST}}, \\quad F = \\frac{\\text{MSR}}{\\text{MSE}}, \\quad t = \\frac{\\hat{b}_1 - \\htmlData{var=b1null}{B_1}}{s_{\\hat{b}_1}}',
      substitutedLatex: (_params, out) => {
        const c = out.ols;
        if (!c.valid) return '\\text{ANOVA unavailable}';
        const fStr = Number.isFinite(c.fStat) ? c.fStat.toFixed(2) : '\\infty';
        const tStr = Number.isFinite(c.tB1) ? c.tB1.toFixed(2) : '\\infty';
        return `R^2 = ${(c.r2 * 100).toFixed(1)}\\%, \\quad F = ${fStr}, \\quad t = \\frac{${c.b1.toFixed(3)} - ${c.nullSlope.toFixed(1)}}{${c.seB1.toFixed(4)}} = ${tStr}`;
      },
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'r2',
      label: 'Coefficient of determination (R²)',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.ols.r2,
      getDeltaLabel: (out) => {
        const c = out.ols;
        if (!c.valid) return null;
        const pText = c.fPValue < 0.001 ? '<0.001' : c.fPValue.toFixed(3);
        return {
          text: `F ${Number.isFinite(c.fStat) ? c.fStat.toFixed(2) : '∞'} (p ${pText})`,
          tone: c.fPValue < c.alpha ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'slope',
      label: 'Slope estimate (b̂₁)',
      format: 'decimal',
      precision: 3,
      getValue: (out) => out.ols.b1,
      getDeltaLabel: (out) => {
        const c = out.ols;
        if (!c.valid) return null;
        const tText = Number.isFinite(c.tB1) ? c.tB1.toFixed(2) : '∞';
        return {
          text: `t ${tText} vs B₁=${c.nullSlope.toFixed(1)} · ${c.rejectB1 ? 'Reject' : 'Fail to reject'}`,
          tone: c.rejectB1 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'see',
      label: 'Standard error of estimate (sₑ)',
      format: 'decimal',
      precision: 3,
      getValue: (out) => out.ols.see,
      getDeltaLabel: (out) => ({
        text: `b̂₀ ${formatBound(out.ols.b0, Math.abs(out.ols.b0))} · n=${out.ols.n}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'forecast',
      label: 'Forecast (Ŷ_f)',
      format: 'decimal',
      precision: 3,
      getValue: (out) => out.ols.backTransformedYHatF ?? out.ols.yHatF,
      getDeltaLabel: (out) => {
        const c = out.ols;
        if (!c.valid) return null;
        const lo = c.backTransformedPiLower ?? c.piLower;
        const hi = c.backTransformedPiUpper ?? c.piUpper;
        const scale = Math.max(Math.abs(lo), Math.abs(hi));
        const pct = Math.round((1 - c.alpha) * 100);
        return {
          text: `${pct}% PI [${formatBound(lo, scale)}, ${formatBound(hi, scale)}]`,
          tone: 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'gdp-inflation',
      label: 'GDP vs. inflation',
      tag: 'n = 20 · OLS',
      params: {
        datasetPreset: 0,
        functionalForm: 0,
        forecastX: 4.0,
        alpha: 0.05,
        nullSlope: 0.0,
        outlierShift: 0.0,
      },
      intuitionNote:
        'Reproduces the classic 20-observation macro regression: R² reaches 64.3%, F equals 32.35, and every extra point of GDP growth adds 1.27 points of expected inflation.',
    },
    {
      id: 'swiss-log-lin',
      label: 'Swiss Log-Lin fit',
      tag: 'n = 34 · Exp',
      params: {
        datasetPreset: 1,
        functionalForm: 1,
        forecastX: 2.0,
        alpha: 0.05,
        nullSlope: 0.0,
        outlierShift: 0.0,
      },
      intuitionNote:
        'Taking ln(market cap) straightens exponential compounding into a linear fit with R² = 97.9% and back-transforms X_f = 2 to CHF 3.28B.',
    },
    {
      id: 'lvmh-capm',
      label: 'LVMH CAPM beta',
      tag: 'n = 104 · β',
      params: {
        datasetPreset: 2,
        functionalForm: 0,
        forecastX: 0.05,
        alpha: 0.05,
        nullSlope: 1.0,
        outlierShift: 0.0,
      },
      intuitionNote:
        'Tests whether luxury equity excess returns exhibit aggressive market beta (β̂ = 1.368 vs. B₁ = 1.0) across 104 monthly observations.',
    },
    {
      id: 'leverage-stress',
      label: 'Leverage outlier stress',
      tag: 'ΔY = +6.0',
      params: {
        datasetPreset: 3,
        functionalForm: 0,
        forecastX: 6.5,
        alpha: 0.05,
        nullSlope: 0.0,
        outlierShift: 6.0,
      },
      intuitionNote:
        'Pulling a single far-from-mean observation sharply rotates the fitted slope toward it and inflates the standard error of estimate.',
    },
  ],
  storySteps: [
    {
      id: 'step-ols',
      stepIndex: 1,
      title: 'OLS minimizes total squared vertical residuals',
      body: 'Every fitted line passes through the sample centroid (X̄, Ȳ). Shifting either the intercept or the slope in the SSE(b₀, b₁) heatmap strictly increases the sum of squared vertical stems.',
      params: { datasetPreset: 0, functionalForm: 0, forecastX: 2.63, outlierShift: 0 },
      highlightVarKey: 'b1',
    },
    {
      id: 'step-anova',
      stepIndex: 2,
      title: 'ANOVA splits total variance into explained and residual parts',
      body: 'Total variation (SST) divides cleanly into regression variation (SSR) and unexplained error (SSE). Their ratio R² measures goodness of fit, while F equals t² for a zero-slope test.',
      params: { datasetPreset: 0, functionalForm: 0, nullSlope: 0.0, outlierShift: 0 },
      highlightVarKey: 'b0',
    },
    {
      id: 'step-pi',
      stepIndex: 3,
      title: 'Prediction intervals flare outward during extrapolation',
      body: 'Uncertainty around a forecast depends on both residual noise and squared distance from X̄. Moving X_f far away from the sample average widens the hyperbolic band.',
      params: { datasetPreset: 0, functionalForm: 0, forecastX: 6.2, alpha: 0.05, outlierShift: 0 },
      highlightVarKey: 'xf',
    },
    {
      id: 'step-log-lin',
      stepIndex: 4,
      title: 'Log-Lin linearizes exponential market-cap relationships',
      body: 'Compound growth curves look heteroskedastic and bowed in levels. Logging the dependent variable restores a tight straight line and well-behaved residuals around zero.',
      params: { datasetPreset: 1, functionalForm: 1, forecastX: 2.0, outlierShift: 0 },
      highlightVarKey: 'alpha',
    },
    {
      id: 'step-capm-outlier',
      stepIndex: 5,
      title: 'One high-leverage point can swing beta and inference',
      body: 'Observations far from X̄ exert disproportionate pull on b̂₁. Test how shifting the rightmost point alters the estimated slope, residual spread, and t-statistic.',
      params: { datasetPreset: 3, functionalForm: 0, forecastX: 6.5, nullSlope: 1.0, outlierShift: 6.0 },
      highlightVarKey: 'b1',
    },
  ],
  compute: (params) => computeSimpleLinearRegression(params),
};
