import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeHypothesisTest,
  DEFAULT_HYPOTHESIS_TESTING_PARAMS,
  type HypothesisTestComputed,
  type HypothesisTestingParams,
} from '@/math/quant/hypothesis-testing';

function formatCriticalLatex(c: HypothesisTestComputed): string {
  if (c.criticalLow !== null && c.criticalHigh !== null) {
    return `[${c.criticalLow.toFixed(3)},\\; ${c.criticalHigh.toFixed(3)}]`;
  }
  if (c.criticalHigh !== null) {
    return `${c.criticalHigh.toFixed(3)}`;
  }
  if (c.criticalLow !== null) {
    return `${c.criticalLow.toFixed(3)}`;
  }
  return '—';
}

export const hypothesisTestingDefinition: VisualizerDefinition<
  HypothesisTestingParams,
  HypothesisTestComputed
> = {
  id: 'qm-hypothesis-testing-power',
  slug: 'hypothesis-testing-power-suite',
  schemaVersion: 1,
  title: 'Hypothesis testing and statistical power',
  subtitle:
    'Evaluate all seven CFA Level I parametric and non-parametric test families while inspecting critical regions, exact p-values, Type II error, and statistical power.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 1,
    topicSlug: 'quantitative-methods',
    topicTitle: 'Quantitative Methods',
    learningModules: [{ number: 7, title: 'Estimation and Hypothesis Testing' }],
    losKeywords: [
      'parametric and nonparametric hypothesis tests',
      'type I and type II errors',
      'statistical power and p-value',
      'chi-square test of independence',
      'correlation and variance ratio tests',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'testFamily',
      label: 'Test family',
      symbolLatex: 'H',
      varKey: 'family',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 6,
      step: 1,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.testFamily,
      options: [
        { value: 0, label: '1-μ t' },
        { value: 1, label: 'σ² χ²' },
        { value: 2, label: '2-μ t' },
        { value: 3, label: '2-σ² F' },
        { value: 4, label: 'Pair t' },
        { value: 5, label: 'Corr t' },
        { value: 6, label: 'χ² Ind' },
      ],
      group: 'Test specification',
    },
    {
      id: 'tailType',
      label: 'Tail configuration',
      symbolLatex: 'H_a',
      varKey: 'tail',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.tailType,
      options: [
        { value: 0, label: 'Two-tail' },
        { value: 1, label: 'Right' },
        { value: 2, label: 'Left' },
      ],
      dynamicBounds: (current) =>
        Math.round(current.testFamily) === 6
          ? {
              min: 1,
              max: 1,
              reason: 'Chi-square test of independence is strictly upper-tailed.',
            }
          : {},
      group: 'Test specification',
    },
    {
      id: 'alpha',
      label: 'Significance level',
      symbolLatex: '\\alpha',
      varKey: 'alpha',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.005,
      max: 0.1,
      step: 0.005,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.alpha,
      group: 'Test specification',
    },
    {
      id: 'sampleMean',
      label: 'Sample mean / diff',
      symbolLatex: '\\bar{x}',
      varKey: 'xbar',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.2,
      max: 0.3,
      step: 0.001,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.sampleMean,
      group: 'Sample inputs',
    },
    {
      id: 'nullMean',
      label: 'Null mean / group 2',
      symbolLatex: '\\mu_0',
      varKey: 'mu0',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.2,
      max: 0.3,
      step: 0.001,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.nullMean,
      group: 'Sample inputs',
    },
    {
      id: 'sampleStdDev',
      label: 'Sample std dev (s / s₁)',
      symbolLatex: 's',
      varKey: 'stddev',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.01,
      max: 0.5,
      step: 0.001,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.sampleStdDev,
      group: 'Sample inputs',
    },
    {
      id: 'sampleSize',
      label: 'Sample size',
      symbolLatex: 'n',
      varKey: 'n',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 3,
      max: 300,
      step: 1,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.sampleSize,
      group: 'Sample inputs',
    },
    {
      id: 'altMean',
      label: 'Alternative mean (Hₐ)',
      symbolLatex: '\\mu_1',
      varKey: 'mu1',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.95,
      max: 0.95,
      step: 0.001,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.altMean,
      dynamicBounds: (current) =>
        Math.round(current.testFamily) === 5
          ? { min: -0.95, max: 0.95 }
          : { min: -0.2, max: 0.3 },
      group: 'Power and auxiliary',
    },
    {
      id: 'secondaryStat',
      label: 'Auxiliary (r / s₂ / σ₀)',
      symbolLatex: 'r',
      varKey: 'aux',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 4,
      min: -0.99,
      max: 0.99,
      step: 0.001,
      defaultValue: DEFAULT_HYPOTHESIS_TESTING_PARAMS.secondaryStat,
      dynamicBounds: (current) => {
        const fam = Math.round(current.testFamily);
        if (fam === 1 || fam === 2 || fam === 3) {
          return {
            min: 0.01,
            max: 0.5,
            reason:
              fam === 1
                ? 'Null standard deviation σ₀ must be strictly positive (0.01–0.50).'
                : 'Group 2 standard deviation s₂ must be strictly positive (0.01–0.50).',
          };
        }
        return {};
      },
      group: 'Power and auxiliary',
    },
  ],
  formulas: [
    {
      id: 'test-statistic',
      title: 'Test statistic and decision rule',
      symbolicLatex:
        't = \\frac{\\htmlData{var=xbar}{\\bar{x}} - \\htmlData{var=mu0}{\\mu_0}}{\\htmlData{var=stddev}{s} / \\sqrt{\\htmlData{var=n}{n}}}, \\quad \\text{Power} = 1 - \\beta(\\htmlData{var=alpha}{\\alpha}, \\htmlData{var=mu1}{\\mu_1}, \\htmlData{var=n}{n})',
      substitutedLatex: (p, c) => {
        if (c.family === 1) {
          const sigma0 = Math.max(0.005, Math.abs(p.secondaryStat) > 0.005 ? Math.abs(p.secondaryStat) : 0.15);
          return `\\chi^2 = \\frac{(${c.df1})(${(p.sampleStdDev * 100).toFixed(2)}\\%)^2}{(${(sigma0 * 100).toFixed(2)}\\%)^2} = ${c.testStatistic.toFixed(4)}, \\quad p = ${c.pValue.toFixed(4)}`;
        }
        if (c.family === 2 && c.twoMeansDetail) {
          return `t_{\\text{pool}} = ${c.twoMeansDetail.pooled.tStat.toFixed(4)} \\;(df=${c.twoMeansDetail.pooled.df}), \\quad t_{\\text{Welch}} = ${c.twoMeansDetail.unpooled.tStat.toFixed(4)} \\;(df=${c.twoMeansDetail.unpooled.df})`;
        }
        if (c.family === 3) {
          const s2 = Math.max(0.005, Math.abs(p.secondaryStat) > 0.005 ? Math.abs(p.secondaryStat) : 0.1903);
          return `F = \\frac{(${p.sampleStdDev.toFixed(4)})^2}{(${s2.toFixed(4)})^2} = ${c.testStatistic.toFixed(4)} \\;(df=${c.df1}, ${c.df2 ?? c.df1}), \\quad F_{\\text{crit}} = ${formatCriticalLatex(c)}`;
        }
        if (c.family === 4) {
          return `t_{\\text{pair}} = \\frac{${(p.sampleMean * 100).toFixed(2)}\\% - ${(p.nullMean * 100).toFixed(2)}\\%}{${(p.sampleStdDev * 100).toFixed(2)}\\% / \\sqrt{${Math.round(p.sampleSize)}}} = ${c.testStatistic.toFixed(4)}, \\quad p = ${c.pValue.toFixed(4)}`;
        }
        if (c.family === 5) {
          const r = Math.max(-0.999, Math.min(0.999, p.secondaryStat));
          return `t = \\frac{${r.toFixed(4)}\\sqrt{${c.df1}}}{\\sqrt{1 - (${r.toFixed(4)})^2}} = ${c.testStatistic.toFixed(4)}, \\quad p = ${c.pValue.toFixed(4)}`;
        }
        if (c.family === 6 && c.contingencyTable) {
          return `\\chi^2 = \\sum \\frac{(O_{ij} - E_{ij})^2}{E_{ij}} = ${c.contingencyTable.chiSquare.toFixed(2)} \\;(df=${c.contingencyTable.df}), \\quad \\chi^2_{\\text{crit}} = ${c.contingencyTable.criticalValue.toFixed(2)}`;
        }
        return `t = \\frac{${(p.sampleMean * 100).toFixed(2)}\\% - ${(p.nullMean * 100).toFixed(2)}\\%}{${(p.sampleStdDev * 100).toFixed(2)}\\% / \\sqrt{${Math.round(p.sampleSize)}}} = ${c.testStatistic.toFixed(4)}, \\quad p = ${c.pValue.toFixed(4)}`;
      },
      linkedVars: [
        { varKey: 'xbar', label: 'x̄', meaning: 'Sample statistic', colorRole: 'accent' },
        { varKey: 'alpha', label: 'α', meaning: 'Type I error tail', colorRole: 'series-b' },
        { varKey: 'mu1', label: 'μ₁', meaning: 'Alternative center', colorRole: 'series-a' },
        { varKey: 'n', label: 'n', meaning: 'Sample size', colorRole: 'neutral' },
        { varKey: 'stddev', label: 's', meaning: 'Sample dispersion', colorRole: 'neutral' },
        { varKey: 'mu0', label: 'μ₀', meaning: 'Null mean', colorRole: 'neutral' },
      ],
    },
    {
      id: 'power-and-residuals',
      title: 'Type II error, power, and contingency standardized residual',
      symbolicLatex:
        '\\text{Power} = 1 - \\beta, \\qquad r_s = 1 - \\frac{6\\sum d_i^2}{n(n^2 - 1)}, \\qquad z_{ij} = \\frac{O_{ij} - E_{ij}}{\\sqrt{E_{ij}}}',
      substitutedLatex: (_p, c) =>
        `\\alpha = ${(c.alpha * 100).toFixed(1)}\\%, \\quad \\beta = ${(c.beta * 100).toFixed(1)}\\%, \\quad \\text{Power} = ${(c.power * 100).toFixed(1)}\\% \\quad (\\text{crit } ${formatCriticalLatex(c)})`,
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'test-stat',
      label: 'Observed statistic',
      format: 'decimal',
      precision: 4,
      getValue: (c) => c.testStatistic,
      getDeltaLabel: (c) => ({
        text: `${c.statSymbol} · df ${c.df2 !== null ? `${c.df1}, ${c.df2}` : c.df1}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'p-value',
      label: 'Exact p-value',
      format: 'decimal',
      precision: 4,
      getValue: (c) => c.pValue,
      getDeltaLabel: (c) => ({
        text: c.decisionLabel,
        tone: c.rejectNull ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'power',
      label: 'Statistical power (1 − β)',
      format: 'percent',
      precision: 1,
      getValue: (c) => c.power,
      getDeltaLabel: (c) => ({
        text: `Type II β = ${(c.beta * 100).toFixed(1)}%`,
        tone: c.power >= 0.8 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'alpha',
      label: 'Significance level (α)',
      format: 'percent',
      precision: 1,
      getValue: (c) => c.alpha,
      getDeltaLabel: (c) => {
        if (c.criticalLow !== null && c.criticalHigh !== null) {
          return {
            text: `Crit ${c.criticalLow.toFixed(2)} / ${c.criticalHigh.toFixed(2)}`,
            tone: 'neutral',
          };
        }
        const cut = c.criticalHigh ?? c.criticalLow ?? 0;
        return { text: `Crit ${cut.toFixed(3)}`, tone: 'neutral' };
      },
    },
  ],
  presets: [
    {
      id: 'msci-value-right-tail',
      label: 'MSCI Value right-tail',
      tag: 't = 2.50',
      params: {
        testFamily: 0,
        tailType: 1,
        alpha: 0.05,
        sampleMean: 0.0717,
        nullMean: 0,
        sampleStdDev: 0.1902,
        sampleSize: 44,
        altMean: 0.08,
        secondaryStat: 0.3102,
      },
      intuitionNote:
        'A 7.17% mean across 44 annual observations clears the right-tail 5% cutoff (+1.681) with p = 0.0081, rejecting a zero-mean null.',
    },
    {
      id: 'msci-paired-f',
      label: 'MSCI paired & F-test',
      tag: 'F = 1.26',
      params: {
        testFamily: 3,
        tailType: 1,
        alpha: 0.05,
        sampleMean: 0.0164,
        nullMean: 0,
        sampleStdDev: 0.2135,
        sampleSize: 44,
        altMean: 0.08,
        secondaryStat: 0.1903,
      },
      intuitionNote:
        'Variance ratio s₁²/s₂² = 0.0456 / 0.0362 = 1.26 sits well below the 5% critical value (1.661), so equal variance cannot be rejected.',
    },
    {
      id: 'euro-corr-reject',
      label: 'European corr reject',
      tag: 'r = 0.9231',
      params: {
        testFamily: 5,
        tailType: 0,
        alpha: 0.05,
        sampleMean: 0.0717,
        nullMean: 0,
        sampleStdDev: 0.1902,
        sampleSize: 36,
        altMean: 0.55,
        secondaryStat: 0.9231,
      },
      intuitionNote:
        'With n = 36 (df = 34), a correlation of 0.9231 produces t = 14.00, decisively exceeding the ±2.032 two-tail threshold.',
    },
    {
      id: 'etf-chi2-indep',
      label: 'ETF χ² independence',
      tag: 'χ² = 32.07',
      params: {
        testFamily: 6,
        tailType: 1,
        alpha: 0.05,
        sampleMean: 0.0717,
        nullMean: 0,
        sampleStdDev: 0.1902,
        sampleSize: 44,
        altMean: 0.08,
        secondaryStat: 0.3102,
      },
      intuitionNote:
        'Across 1,594 ETFs, size and style are not independent (χ² = 32.07 > 9.49); Medium Growth (+3.69) and Large Growth (−2.72) drive the departure.',
    },
  ],
  storySteps: [
    {
      id: 'step-null-vs-crit',
      stepIndex: 1,
      title: 'Critical values divide evidence from chance',
      body: 'Under the null hypothesis H₀, the ochre tail holds probability α. An observed test statistic landing past that cutoff carries a p-value below α and triggers rejection.',
      params: {
        testFamily: 0,
        tailType: 1,
        alpha: 0.05,
        sampleMean: 0.0717,
        nullMean: 0,
        sampleStdDev: 0.1902,
        sampleSize: 44,
        altMean: 0.08,
      },
      highlightVarKey: 'alpha',
    },
    {
      id: 'step-power-tradeoff',
      stepIndex: 2,
      title: 'Tightening α raises Type II error β',
      body: 'Cutting α from 5% to 1% pushes the critical bar rightward, lowering false positives at the cost of a wider shaded β region under Hₐ and weaker statistical power.',
      params: {
        testFamily: 0,
        tailType: 1,
        alpha: 0.01,
        sampleMean: 0.0717,
        nullMean: 0,
        sampleStdDev: 0.1902,
        sampleSize: 44,
        altMean: 0.08,
      },
      highlightVarKey: 'mu1',
    },
    {
      id: 'step-sample-size',
      stepIndex: 3,
      title: 'Larger samples lift power without sacrificing α',
      body: 'Expanding n shrinks the standard error by √n, pushing the alternative density Hₐ away from H₀. Statistical power climbs rapidly while false-positive risk stays fixed at 5%.',
      params: {
        testFamily: 0,
        tailType: 1,
        alpha: 0.05,
        sampleMean: 0.0717,
        nullMean: 0,
        sampleStdDev: 0.1902,
        sampleSize: 120,
        altMean: 0.08,
      },
      highlightVarKey: 'n',
    },
    {
      id: 'step-skewed-f',
      stepIndex: 4,
      title: 'Variance ratios follow a right-skewed F distribution',
      body: 'Comparing two sample variances replaces the symmetric t curve with F(df₁, df₂). Because ratios are bounded at zero, the critical boundary depends sharply on degrees of freedom.',
      params: {
        testFamily: 3,
        tailType: 1,
        alpha: 0.05,
        sampleStdDev: 0.2135,
        sampleSize: 44,
        secondaryStat: 0.1903,
      },
      highlightVarKey: 'aux',
    },
    {
      id: 'step-chi2-table',
      stepIndex: 5,
      title: 'Standardized residuals pinpoint contingency departures',
      body: 'A significant χ² statistic establishes association across categories without saying where. Switch to the heatmap view to inspect which size-style cells drive the 32.07 total.',
      params: {
        testFamily: 6,
        tailType: 1,
        alpha: 0.05,
      },
      highlightVarKey: 'family',
    },
  ],
  compute: (params) => computeHypothesisTest(params),
};
