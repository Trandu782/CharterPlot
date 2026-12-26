import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeHorizonImmunization,
  DEFAULT_HORIZON_IMMUNIZATION_PARAMS,
  type HorizonImmunizationAnalytics,
  type HorizonImmunizationParams,
} from '@/math/fixed-income/horizon-immunization';

export const horizonImmunizationDefinition: VisualizerDefinition<
  HorizonImmunizationParams,
  HorizonImmunizationAnalytics
> = {
  id: 'fi-horizon-yield-macaulay-immunization',
  slug: 'horizon-yield-macaulay-immunization',
  schemaVersion: 1,
  title: 'Horizon yield and Macaulay immunization',
  subtitle:
    'Visualize the price-risk versus reinvestment-risk offset across investment horizons and locate the Macaulay duration immunization point where yield shocks balance out.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 6,
    topicSlug: 'fixed-income',
    topicTitle: 'Fixed Income',
    learningModules: [
      { number: 10, title: 'Interest Rate Risk and Return' },
    ],
    losKeywords: [
      'realized horizon yield',
      'price risk versus reinvestment risk',
      'macaulay duration immunization',
      'duration gap',
      'fractional period macaulay duration',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'couponRate',
      label: 'Annual coupon rate',
      symbolLatex: 'c',
      varKey: 'coupon',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.12,
      step: 0.002,
      defaultValue: DEFAULT_HORIZON_IMMUNIZATION_PARAMS.couponRate,
      group: 'Bond terms',
    },
    {
      id: 'initialYtm',
      label: 'Initial YTM',
      symbolLatex: 'y_0',
      varKey: 'y0',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.01,
      max: 0.12,
      step: 0.002,
      defaultValue: DEFAULT_HORIZON_IMMUNIZATION_PARAMS.initialYtm,
      group: 'Bond terms',
    },
    {
      id: 'maturityYears',
      label: 'Bond maturity',
      symbolLatex: 'T',
      varKey: 'maturity',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 2,
      max: 30,
      step: 1,
      defaultValue: DEFAULT_HORIZON_IMMUNIZATION_PARAMS.maturityYears,
      group: 'Bond terms',
    },
    {
      id: 'frequency',
      label: 'Coupons per year',
      symbolLatex: 'm',
      varKey: 'freq',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_HORIZON_IMMUNIZATION_PARAMS.frequency,
      options: [
        { value: 1, label: 'Annual (1/yr)' },
        { value: 2, label: 'Semiannual (2/yr)' },
      ],
      group: 'Bond terms',
    },
    {
      id: 'horizonYears',
      label: 'Investment horizon',
      symbolLatex: 'H',
      varKey: 'horizon',
      colorRole: 'series-b',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 1,
      max: 30,
      step: 1,
      defaultValue: DEFAULT_HORIZON_IMMUNIZATION_PARAMS.horizonYears,
      dynamicBounds: (current) => ({
        min: 1,
        max: Math.max(1, Math.round(current.maturityYears)),
        reason: 'Investment horizon H cannot exceed bond maturity T.',
      }),
      group: 'Horizon & shock',
    },
    {
      id: 'yieldShockBps',
      label: 'Immediate yield shock',
      symbolLatex: '\\Delta y',
      varKey: 'dy',
      colorRole: 'series-a',
      unit: 'bps',
      format: 'bps',
      precision: 0,
      min: -300,
      max: 300,
      step: 25,
      defaultValue: DEFAULT_HORIZON_IMMUNIZATION_PARAMS.yieldShockBps,
      group: 'Horizon & shock',
    },
    {
      id: 'fractionalPeriod',
      label: 'Elapsed period fraction',
      symbolLatex: 't/T',
      varKey: 'frac',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0,
      max: 0.95,
      step: 0.05,
      defaultValue: DEFAULT_HORIZON_IMMUNIZATION_PARAMS.fractionalPeriod,
      group: 'Horizon & shock',
    },
  ],
  formulas: [
    {
      id: 'duration-gap-horizon-yield',
      title: 'Duration gap and realized horizon yield',
      symbolicLatex:
        '\\htmlData{var=gap}{\\text{Gap}} = \\htmlData{var=macdur}{\\text{MacDur}} - \\htmlData{var=horizon}{H}, \\quad \\htmlData{var=rh}{r_{\\text{horizon}}} = \\left(\\frac{FV_{\\text{coupons}} + P_{\\text{sale},H}}{PV_0}\\right)^{1/\\htmlData{var=horizon}{H}} - 1',
      substitutedLatex: (_params, c) =>
        `\\text{Gap} = ${c.macDurCashflow.toFixed(2)} - ${c.horizonYears} = ${c.durationGap >= 0 ? '+' : ''}${c.durationGap.toFixed(2)}\\text{ yrs}, \\quad r_{\\text{horizon}} = \\left(\\frac{\\$${c.activeShock.fvCoupons.toFixed(2)} + \\$${c.activeShock.salePrice.toFixed(2)}}{\\$${c.initialPrice.toFixed(2)}}\\right)^{1/${c.horizonYears}} - 1 = ${(c.activeShock.realizedHorizonYield * 100).toFixed(2)}\\%`,
      linkedVars: [
        {
          varKey: 'macdur',
          label: 'MacDur',
          meaning: 'Macaulay duration (immunized horizon)',
          colorRole: 'accent',
        },
        {
          varKey: 'horizon',
          label: 'H',
          meaning: 'Investor holding horizon',
          colorRole: 'series-b',
        },
        {
          varKey: 'gap',
          label: 'Gap',
          meaning: 'Positive = price risk; negative = reinvestment risk',
          colorRole: 'neutral',
        },
        {
          varKey: 'rh',
          label: 'r_horizon',
          meaning: 'Annualized realized return',
          colorRole: 'series-a',
        },
      ],
    },
    {
      id: 'macaulay-closed-form',
      title: 'Closed-form Macaulay duration (with fractional t/T)',
      symbolicLatex:
        '\\htmlData{var=macdur}{\\text{MacDur}} = \\frac{1}{m}\\left\\{\\frac{1+r}{r} - \\frac{1+r+N(c_p-r)}{c_p[(1+r)^N-1]+r} - \\htmlData{var=frac}{\\frac{t}{T}}\\right\\}',
      substitutedLatex: (_params, c) =>
        `\\text{MacDur}_{\\text{Eq.3}} = ${c.macDurClosedForm.toFixed(4)}\\text{ yrs} \\quad (\\text{Eq.2} = ${c.macDurCashflow.toFixed(4)}\\text{ yrs},\\; t/T = ${c.fractionalPeriod.toFixed(2)})`,
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'realized-horizon-yield',
      label: 'Realized horizon yield',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.activeShock.realizedHorizonYield,
      getDeltaLabel: (c) => {
        const diffBps = (c.activeShock.realizedHorizonYield - c.initialYtm) * 10000;
        return {
          text: `${diffBps >= 0 ? '+' : ''}${diffBps.toFixed(0)} bps vs y₀`,
          tone:
            Math.abs(diffBps) < 10
              ? 'neutral'
              : diffBps > 0
                ? 'positive'
                : 'negative',
        };
      },
    },
    {
      id: 'macaulay-duration',
      label: 'Macaulay duration',
      format: 'years',
      precision: 2,
      getValue: (c) => c.macDurCashflow,
      getDeltaLabel: (c) => ({
        text: `Eq. 3 match: ${c.macDurClosedForm.toFixed(4)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'duration-gap',
      label: 'Duration gap',
      format: 'years',
      precision: 2,
      getValue: (c) => c.durationGap,
      getDeltaLabel: (c) => ({
        text:
          c.riskRegime === 'immunized'
            ? 'Near immunized'
            : c.riskRegime === 'price-risk'
              ? 'Price-risk dominated'
              : 'Reinvestment-risk dominated',
        tone: c.riskRegime === 'immunized' ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'net-dollar-offset',
      label: 'Net dollar impact',
      format: 'currency',
      precision: 2,
      getValue: (c) => c.netDollarImpact,
      getDeltaLabel: (c) => ({
        text: `Cap ${c.capitalGainLoss >= 0 ? '+' : '-'}$${Math.abs(c.capitalGainLoss).toFixed(2)} · Reinv ${c.reinvestmentGainLoss >= 0 ? '+' : '-'}$${Math.abs(c.reinvestmentGainLoss).toFixed(2)}`,
        tone:
          Math.abs(c.netDollarImpact) < 1
            ? 'neutral'
            : c.netDollarImpact > 0
              ? 'positive'
              : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'brwa-hightest-immunized',
      label: 'BRWA 10Y immunized',
      tag: 'H=8 / MacDur 7.74',
      params: {
        couponRate: 0.062,
        initialYtm: 0.062,
        maturityYears: 10,
        frequency: 1,
        horizonYears: 8,
        yieldShockBps: 100,
        fractionalPeriod: 0,
      },
      intuitionNote:
        'An 8-year horizon sits close to Macaulay duration (7.74 yrs), so coupon reinvestment gains nearly offset the capital loss from a +100 bps rate jump.',
    },
    {
      id: 'baywhite-price-risk',
      label: 'Baywhite short horizon',
      tag: 'H=4 / +3.74 gap',
      params: {
        couponRate: 0.062,
        initialYtm: 0.062,
        maturityYears: 10,
        frequency: 1,
        horizonYears: 4,
        yieldShockBps: 100,
        fractionalPeriod: 0,
      },
      intuitionNote:
        'Selling 4 years in leaves a +3.74-year duration gap; the immediate sale-price drop overwhelms higher coupon reinvestment and cuts realized yield to 5.28%.',
    },
    {
      id: 'romania-30y-immunized',
      label: 'Romania 30Y Eurobond',
      tag: 'H=15 / ±50 bps',
      params: {
        couponRate: 0.0561,
        initialYtm: 0.0561,
        maturityYears: 30,
        frequency: 1,
        horizonYears: 15,
        yieldShockBps: 50,
        fractionalPeriod: 0,
      },
      intuitionNote:
        'Even on a 30-year bond, matching a 15-year horizon to the 15.16-year Macaulay duration keeps realized return near 5.61% despite rate swings.',
    },
    {
      id: 'negative-yield-fractional',
      label: 'Negative-yield fractional',
      tag: '-0.20% / t/T=0.25',
      params: {
        couponRate: 0.005,
        initialYtm: -0.002,
        maturityYears: 5,
        frequency: 1,
        horizonYears: 4,
        yieldShockBps: 75,
        fractionalPeriod: 0.25,
      },
      intuitionNote:
        'Closed-form and cash-flow Macaulay duration remain identical below zero yield and decline linearly by t/T between coupon dates.',
    },
  ],
  storySteps: [
    {
      id: 'step-fan-overview',
      stepIndex: 1,
      title: 'Two opposing risks pull realized return in opposite directions',
      body: 'An immediate yield increase lowers the future sale price but raises coupon reinvestment income. Plotting realized horizon yield across holding periods forms a fan that pinches tightest at Macaulay duration.',
      params: {
        couponRate: 0.062,
        initialYtm: 0.062,
        maturityYears: 10,
        frequency: 1,
        horizonYears: 8,
        yieldShockBps: 100,
        fractionalPeriod: 0,
      },
      highlightVarKey: 'macdur',
    },
    {
      id: 'step-price-risk',
      stepIndex: 2,
      title: 'Short horizons suffer from price-risk dominance',
      body: 'When the horizon is shorter than Macaulay duration, the duration gap is positive. Selling early locks in the mark-to-market loss before higher reinvested coupons have time to catch up.',
      params: {
        couponRate: 0.062,
        initialYtm: 0.062,
        maturityYears: 10,
        frequency: 1,
        horizonYears: 4,
        yieldShockBps: 100,
        fractionalPeriod: 0,
      },
      highlightVarKey: 'gap',
    },
    {
      id: 'step-reinvestment-risk',
      stepIndex: 3,
      title: 'Holding to maturity eliminates sale-price risk',
      body: 'At maturity, principal redeems at par so capital gain or loss disappears completely. The investor faces pure reinvestment risk: falling rates erode coupon compounding and drag realized yield below initial YTM.',
      params: {
        couponRate: 0.062,
        initialYtm: 0.062,
        maturityYears: 10,
        frequency: 1,
        horizonYears: 10,
        yieldShockBps: -100,
        fractionalPeriod: 0,
      },
      highlightVarKey: 'horizon',
    },
    {
      id: 'step-long-bond',
      stepIndex: 4,
      title: 'Long maturities widen the fan away from the pinch point',
      body: 'A 30-year 5.61% bond magnifies both ends of the fan, yet its 15.16-year Macaulay duration still creates a calm immunized knot right near year 15.',
      params: {
        couponRate: 0.0561,
        initialYtm: 0.0561,
        maturityYears: 30,
        frequency: 1,
        horizonYears: 15,
        yieldShockBps: 50,
        fractionalPeriod: 0,
      },
      highlightVarKey: 'rh',
    },
    {
      id: 'step-fractional-negative',
      stepIndex: 5,
      title: 'Fractional periods and negative yields preserve exact identity',
      body: 'Between coupon dates, Macaulay duration drops smoothly by t/T regardless of whether yields are positive, zero, or negative. The closed-form expression matches cash-flow weighting identically.',
      params: {
        couponRate: 0.005,
        initialYtm: -0.002,
        maturityYears: 5,
        frequency: 1,
        horizonYears: 4,
        yieldShockBps: 75,
        fractionalPeriod: 0.25,
      },
      highlightVarKey: 'frac',
    },
  ],
  compute: (params) => computeHorizonImmunization(params),
};
