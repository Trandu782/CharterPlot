import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeFinanceDistributions,
  DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS,
  DISTRIBUTION_FAMILY,
  type FinanceDistributionsParams,
  type FinanceDistributionsResult,
} from '@/math/quant/finance-distributions';

function familyFormulaLatex(params: FinanceDistributionsParams, c: FinanceDistributionsResult): string {
  switch (c.familyId) {
    case DISTRIBUTION_FAMILY.DISCRETE_UNIFORM: {
      const n = Math.max(2, Math.round(params.binomialN));
      return `p_X(x) = \\frac{1}{${n}} = ${(1 / n).toFixed(3)}, \\quad P(${c.intervalLower} \\le X \\le ${c.intervalUpper}) = ${(c.intervalProbability * 100).toFixed(2)}\\%`;
    }
    case DISTRIBUTION_FAMILY.BINOMIAL:
      return `\\mu = ${c.mean.toFixed(2)}, \\; \\sigma = ${c.stdDev.toFixed(2)}, \\quad P(${c.intervalLower} \\le X \\le ${c.intervalUpper}) = ${(c.intervalProbability * 100).toFixed(2)}\\%`;
    case DISTRIBUTION_FAMILY.POISSON: {
      const h = c.defaultHazard;
      return h
        ? `\\lambda t = ${h.expectedEvents.toFixed(3)}, \\; P(\\text{Default}) = 1 - e^{-${h.expectedEvents.toFixed(3)}} = ${(h.probDefault * 100).toFixed(2)}\\%`
        : '';
    }
    case DISTRIBUTION_FAMILY.CONTINUOUS_UNIFORM:
      return `\\mu = ${c.mean.toFixed(3)}, \\; \\sigma = ${c.stdDev.toFixed(3)}, \\; P(a \\le X \\le b) = ${(c.intervalProbability * 100).toFixed(2)}\\%`;
    case DISTRIBUTION_FAMILY.NORMAL:
      return `\\Phi(${c.intervalUpper.toFixed(2)}) - \\Phi(${c.intervalLower.toFixed(2)}) = ${(c.intervalProbability * 100).toFixed(2)}\\%`;
    case DISTRIBUTION_FAMILY.LOG_NORMAL: {
      const g = c.gbm;
      return g
        ? `E[\\ln S_T] = ${g.expectedLnSt.toFixed(4)}, \\; \\text{Med}(S_T) = \\$${g.medianSt.toFixed(2)}, \\; E[S_T] = \\$${g.meanSt.toFixed(2)}`
        : '';
    }
    case DISTRIBUTION_FAMILY.LOGISTIC:
    default:
      return `\\sigma^2 = \\frac{${params.scaleSigma.toFixed(2)}^2 \\pi^2}{3} = ${c.variance.toFixed(4)}, \\; \\text{Kurt}_E = 1.20`;
  }
}

export const financeDistributionsDefinition: VisualizerDefinition<
  FinanceDistributionsParams,
  FinanceDistributionsResult
> = {
  id: 'qm-finance-distributions',
  slug: 'finance-probability-distributions',
  schemaVersion: 1,
  title: 'Finance probability distributions explorer',
  subtitle:
    'Inspect PMF/PDF shapes, linked CDF interval probabilities, and moment properties across all seven CFA Level I distribution families.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 1,
    topicSlug: 'quantitative-methods',
    topicTitle: 'Quantitative Methods',
    learningModules: [
      {
        number: 6,
        title: 'Statistical Distributions for Financial Asset Prices and Returns',
      },
    ],
    losKeywords: [
      'discrete and continuous distributions',
      'binomial stock price tree',
      'poisson default hazard',
      'log-normal asset prices',
      'logistic fat tails',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'family',
      label: 'Distribution family',
      symbolLatex: 'F_X',
      varKey: 'family',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 6,
      step: 1,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.family,
      group: 'Distribution family',
    },
    {
      id: 'locationMu',
      label: 'Location / drift',
      symbolLatex: '\\mu',
      varKey: 'mu',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.2,
      max: 0.3,
      step: 0.01,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.locationMu,
      group: 'Continuous & GBM',
    },
    {
      id: 'scaleSigma',
      label: 'Scale / volatility',
      symbolLatex: '\\sigma',
      varKey: 'sigma',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.02,
      max: 0.8,
      step: 0.01,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.scaleSigma,
      group: 'Continuous & GBM',
    },
    {
      id: 'spotS0',
      label: 'Initial price',
      symbolLatex: 'S_0',
      varKey: 's0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 10,
      max: 500,
      step: 5,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.spotS0,
      group: 'Continuous & GBM',
    },
    {
      id: 'horizonT',
      label: 'Horizon',
      symbolLatex: 'T',
      varKey: 'horizon',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 1,
      min: 0.5,
      max: 20,
      step: 0.5,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.horizonT,
      group: 'Continuous & GBM',
    },
    {
      id: 'binomialN',
      label: 'Trials / discrete states',
      symbolLatex: 'n',
      varKey: 'n',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 2,
      max: 40,
      step: 1,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.binomialN,
      group: 'Discrete & hazard',
    },
    {
      id: 'binomialP',
      label: 'Up-move probability',
      symbolLatex: 'p',
      varKey: 'p',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.05,
      max: 0.95,
      step: 0.05,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.binomialP,
      group: 'Discrete & hazard',
    },
    {
      id: 'poissonLambda',
      label: 'Default hazard rate',
      symbolLatex: '\\lambda',
      varKey: 'lambda',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.005,
      max: 0.25,
      step: 0.005,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.poissonLambda,
      group: 'Discrete & hazard',
    },
    {
      id: 'lowerZ',
      label: 'Interval lower (z)',
      symbolLatex: 'z_a',
      varKey: 'lowerZ',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 2,
      min: -3,
      max: 3,
      step: 0.1,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.lowerZ,
      dynamicBounds: (curr) => ({
        max: curr.upperZ,
        reason: 'Lower bound must stay at or below upper bound.',
      }),
      group: 'Probability interval',
    },
    {
      id: 'upperZ',
      label: 'Interval upper (z)',
      symbolLatex: 'z_b',
      varKey: 'upperZ',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 2,
      min: -3,
      max: 3,
      step: 0.1,
      defaultValue: DEFAULT_FINANCE_DISTRIBUTIONS_PARAMS.upperZ,
      dynamicBounds: (curr) => ({
        min: curr.lowerZ,
        reason: 'Upper bound must stay at or above lower bound.',
      }),
      group: 'Probability interval',
    },
  ],
  formulas: [
    {
      id: 'interval-prob',
      title: 'Interval probability & CDF jump',
      symbolicLatex:
        'P(\\htmlData{var=lowerZ}{a} \\le X \\le \\htmlData{var=upperZ}{b}) = \\htmlData{var=family}{F_X}(\\htmlData{var=upperZ}{b}) - \\htmlData{var=family}{F_X}(\\htmlData{var=lowerZ}{a})',
      substitutedLatex: familyFormulaLatex,
      linkedVars: [
        { varKey: 'family', label: 'Fₓ', meaning: 'Selected distribution family', colorRole: 'accent' },
        { varKey: 'lowerZ', label: 'a', meaning: 'Lower interval bound', colorRole: 'series-a' },
        { varKey: 'upperZ', label: 'b', meaning: 'Upper interval bound', colorRole: 'series-a' },
      ],
    },
    {
      id: 'gbm-drift',
      title: 'Log-normal drift & Poisson default hazard',
      symbolicLatex:
        '\\ln(\\htmlData{var=s0}{S_T}) \\sim \\mathcal{N}\\!\\left(\\ln \\htmlData{var=s0}{S_0} + \\left(\\htmlData{var=mu}{\\mu} - \\tfrac{\\htmlData{var=sigma}{\\sigma}^2}{2}\\right)\\htmlData{var=horizon}{T},\\; \\htmlData{var=sigma}{\\sigma}^2 \\htmlData{var=horizon}{T}\\right), \\quad P(\\text{Default}) = 1 - e^{-\\htmlData{var=lambda}{\\lambda}\\htmlData{var=horizon}{T}}',
      substitutedLatex: (_params, c) => {
        if (c.gbm) {
          return `\\ln(S_T) \\sim \\mathcal{N}(${c.gbm.expectedLnSt.toFixed(4)},\\; ${(c.gbm.sigmaT ** 2).toFixed(4)}) \\implies \\sigma_T = ${c.gbm.sigmaT.toFixed(4)}`;
        }
        if (c.defaultHazard) {
          return `P(\\text{No default}) = ${(c.defaultHazard.probNoDefault * 100).toFixed(2)}\\%, \\quad E[t_d] = ${c.defaultHazard.expectedTimeToDefault.toFixed(1)}\\text{ yrs}`;
        }
        return `\\text{Skew} = ${c.skewness.toFixed(3)}, \\quad \\text{Kurt}_E = ${c.excessKurtosis.toFixed(3)}`;
      },
      linkedVars: [
        { varKey: 'sigma', label: 'σ / s', meaning: 'Volatility or scale parameter', colorRole: 'series-b' },
      ],
    },
  ],
  kpis: [
    {
      id: 'interval-prob',
      label: 'P(a ≤ X ≤ b)',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.intervalProbability,
      getDeltaLabel: (c) => ({
        text: `F(b) − F(a) on ${c.familyName}`,
        tone: 'positive',
      }),
    },
    {
      id: 'mean',
      label: 'Mean (E[X])',
      format: 'decimal',
      precision: 3,
      getValue: (c) => c.mean,
      getDeltaLabel: (c) => {
        if (c.gbm) {
          return {
            text: `Median: $${c.gbm.medianSt.toFixed(2)}`,
            tone: 'neutral',
          };
        }
        if (c.defaultHazard) {
          return {
            text: `P(Default): ${(c.defaultHazard.probDefault * 100).toFixed(2)}%`,
            tone: 'negative',
          };
        }
        return {
          text: `Var: ${c.variance.toFixed(4)}`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'stddev',
      label: 'Std dev (σ)',
      format: 'decimal',
      precision: 3,
      getValue: (c) => c.stdDev,
      getDeltaLabel: (c) => ({
        text: c.gbm ? `σ_T = ${(c.gbm.sigmaT * 100).toFixed(1)}%` : `Skew: ${c.skewness.toFixed(2)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'excess-kurtosis',
      label: 'Excess kurtosis',
      format: 'decimal',
      precision: 2,
      getValue: (c) => c.excessKurtosis,
      getDeltaLabel: (c) => ({
        text:
          c.excessKurtosis > 0.05
            ? 'Leptokurtic (fat tails)'
            : c.excessKurtosis < -0.05
              ? 'Platykurtic (thin tails)'
              : 'Mesokurtic (Normal)',
        tone: c.excessKurtosis > 0.05 ? 'negative' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'lognormal-gbm',
      label: 'Log-normal 1Y price',
      tag: 'S₀=100, σ=20%',
      params: {
        family: DISTRIBUTION_FAMILY.LOG_NORMAL,
        spotS0: 100,
        locationMu: 0.08,
        scaleSigma: 0.2,
        horizonT: 1,
        lowerZ: -1,
        upperZ: 1,
      },
      intuitionNote:
        'Asset prices stay strictly above zero, creating a right-skewed tail where the mean ($108.33) sits above the median ($106.18).',
    },
    {
      id: 'logistic-fat-tails',
      label: 'Logistic fat tails',
      tag: 'Kurt_E = 1.2',
      params: {
        family: DISTRIBUTION_FAMILY.LOGISTIC,
        locationMu: 0.08,
        scaleSigma: 0.12,
        lowerZ: -1.5,
        upperZ: 1.5,
      },
      intuitionNote:
        'Matched to the same variance as the dashed Normal curve, Logistic places extra density in both the peak and the extreme tails.',
    },
    {
      id: 'poisson-default',
      label: '5Y corporate default',
      tag: 'λ=3%, T=5Y',
      params: {
        family: DISTRIBUTION_FAMILY.POISSON,
        poissonLambda: 0.03,
        horizonT: 5,
        lowerZ: -1,
        upperZ: 1,
      },
      intuitionNote:
        'At a 3% annual hazard rate over 5 years, expected events λt = 0.15 and cumulative default probability rises to 13.93%.',
    },
    {
      id: 'binomial-tree',
      label: 'Binomial 10-step',
      tag: 'n=10, p=0.5',
      params: {
        family: DISTRIBUTION_FAMILY.BINOMIAL,
        binomialN: 10,
        binomialP: 0.5,
        spotS0: 100,
        scaleSigma: 0.2,
        lowerZ: -1,
        upperZ: 1,
      },
      intuitionNote:
        'Symmetric up/down trials create a discrete bell shape that underpins recombining equity and option price trees.',
    },
  ],
  storySteps: [
    {
      id: 'step-lognormal',
      stepIndex: 1,
      title: 'Log-normal prices respect limited liability',
      body: 'Because equity prices cannot fall below zero, compounding normally distributed log-returns yields a right-skewed distribution. The volatility drag term −σ²/2 pulls the median below the mean.',
      params: {
        family: DISTRIBUTION_FAMILY.LOG_NORMAL,
        spotS0: 100,
        locationMu: 0.08,
        scaleSigma: 0.2,
        horizonT: 1,
        lowerZ: -1,
        upperZ: 1,
      },
      highlightVarKey: 'sigma',
    },
    {
      id: 'step-logistic',
      stepIndex: 2,
      title: 'Logistic reveals fat-tail risk vs Normal',
      body: 'Empirical financial returns exhibit heavier tails than the Gaussian bell curve. With fixed excess kurtosis of 1.2, the Logistic PDF rises above the variance-matched Normal overlay far from the mean.',
      params: {
        family: DISTRIBUTION_FAMILY.LOGISTIC,
        locationMu: 0.08,
        scaleSigma: 0.12,
        lowerZ: -1.5,
        upperZ: 1.5,
      },
      highlightVarKey: 'family',
    },
    {
      id: 'step-poisson',
      stepIndex: 3,
      title: 'Poisson models rare default arrivals',
      body: 'Credit hazard rates map directly into survival probabilities: P(No default) = exp(−λt). Extending the horizon T shifts mass from zero defaults into one or more credit events.',
      params: {
        family: DISTRIBUTION_FAMILY.POISSON,
        poissonLambda: 0.03,
        horizonT: 5,
        lowerZ: -1,
        upperZ: 1,
      },
      highlightVarKey: 'lambda',
    },
    {
      id: 'step-interval',
      stepIndex: 4,
      title: 'Area under the density equals the CDF jump',
      body: 'On the linked dual plot, the shaded region between a and b in the top panel always matches the vertical gap F(b) − F(a) traced in the cumulative distribution below.',
      params: {
        family: DISTRIBUTION_FAMILY.NORMAL,
        locationMu: 0.08,
        scaleSigma: 0.2,
        lowerZ: -1,
        upperZ: 1,
      },
      highlightVarKey: 'upperZ',
    },
  ],
  compute: (params) => computeFinanceDistributions(params),
};
