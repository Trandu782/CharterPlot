import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeEffectiveDurationKrd,
  DEFAULT_EFFDUR_KRD_PARAMS,
  type EffectiveDurationKrdOutput,
  type EffectiveDurationKrdParams,
} from '@/math/fixed-income/effective-duration-krd';

function fmtSigned(val: number, decimals = 2): string {
  if (!Number.isFinite(val)) return '0.00';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}`;
}

export const effectiveDurationKrdDefinition: VisualizerDefinition<
  EffectiveDurationKrdParams,
  EffectiveDurationKrdOutput
> = {
  id: 'fi-effective-duration-krd-embedded-options',
  slug: 'effective-duration-krd-embedded-options',
  schemaVersion: 1,
  title: 'Effective duration, key rate duration, and empirical duration',
  subtitle:
    'Analyze callable negative convexity, putable price floors, non-parallel key rate curve twists, and flight-to-quality empirical duration compression.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 6,
    topicSlug: 'fixed-income',
    topicTitle: 'Fixed Income',
    learningModules: [
      {
        number: 13,
        title: 'Curve-Based and Empirical Fixed-Income Risk Measures',
      },
    ],
    losKeywords: [
      'effective duration',
      'effective convexity',
      'negative convexity',
      'callable bond price cap',
      'putable bond price floor',
      'key rate duration',
      'empirical duration',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Risk measure focus',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.mode,
      options: [
        { value: 0, label: 'Embedded options' },
        { value: 1, label: 'KRD shaping' },
        { value: 2, label: 'Empirical dur.' },
      ],
      group: 'Analysis mode',
    },
    {
      id: 'optionType',
      label: 'Embedded option structure',
      symbolLatex: '\\text{Opt}',
      varKey: 'opt',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.optionType,
      options: [
        { value: 0, label: 'Callable (cap)' },
        { value: 1, label: 'Putable (floor)' },
      ],
      group: 'Embedded option',
    },
    {
      id: 'initialPrice',
      label: 'Initial full price',
      symbolLatex: 'PV_0',
      varKey: 'pv0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 2,
      min: 80,
      max: 120,
      step: 0.1,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.initialPrice,
      group: 'Embedded option',
    },
    {
      id: 'effDur',
      label: 'Effective / analytical duration',
      symbolLatex: '\\text{EffDur}',
      varKey: 'effdur',
      colorRole: 'accent',
      unit: 'yrs',
      format: 'years',
      precision: 3,
      min: 0.5,
      max: 20,
      step: 0.1,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.effDur,
      group: 'Curve risk measures',
    },
    {
      id: 'effCon',
      label: 'Effective convexity',
      symbolLatex: '\\text{EffCon}',
      varKey: 'effcon',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 1,
      min: -1000,
      max: 500,
      step: 5,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.effCon,
      group: 'Curve risk measures',
    },
    {
      id: 'curveShiftBps',
      label: 'Benchmark curve shift',
      symbolLatex: '\\Delta\\text{Curve}',
      varKey: 'dcurve',
      colorRole: 'series-b',
      unit: 'bps',
      format: 'bps',
      precision: 0,
      min: -300,
      max: 300,
      step: 25,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.curveShiftBps,
      group: 'Curve risk measures',
    },
    {
      id: 'krdScenario',
      label: 'Non-parallel curve twist',
      symbolLatex: '\\Delta r_k',
      varKey: 'krd',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.krdScenario,
      options: [
        { value: 0, label: 'Ex. 3 Flattener' },
        { value: 1, label: 'Bear Steepener' },
        { value: 2, label: 'Bull Flattener' },
        { value: 3, label: 'Butterfly' },
      ],
      group: 'Key rate shaping',
    },
    {
      id: 'krdShortTiltBps',
      label: 'Short-end tilt (1Y & 5Y)',
      symbolLatex: '\\Delta r_{\\text{short}}',
      varKey: 'krd',
      colorRole: 'series-b',
      unit: 'bps',
      format: 'bps',
      precision: 0,
      min: -100,
      max: 100,
      step: 5,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.krdShortTiltBps,
      group: 'Key rate shaping',
    },
    {
      id: 'krdLongTiltBps',
      label: 'Long-end tilt (10Y & 20Y)',
      symbolLatex: '\\Delta r_{\\text{long}}',
      varKey: 'krd',
      colorRole: 'series-b',
      unit: 'bps',
      format: 'bps',
      precision: 0,
      min: -100,
      max: 100,
      step: 5,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.krdLongTiltBps,
      group: 'Key rate shaping',
    },
    {
      id: 'benchmarkSpreadCorr',
      label: 'Benchmark–spread correlation',
      symbolLatex: '\\rho_{\\Delta y,\\Delta s}',
      varKey: 'rho',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 2,
      min: -1,
      max: 0.5,
      step: 0.05,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.benchmarkSpreadCorr,
      group: 'Empirical duration',
    },
    {
      id: 'spreadVolRatio',
      label: 'Spread volatility ratio',
      symbolLatex: '\\sigma_s / \\sigma_y',
      varKey: 'rho',
      colorRole: 'neutral',
      format: 'ratio',
      precision: 2,
      min: 0.1,
      max: 1.5,
      step: 0.05,
      defaultValue: DEFAULT_EFFDUR_KRD_PARAMS.spreadVolRatio,
      group: 'Empirical duration',
    },
  ],
  formulas: [
    {
      id: 'curve-pct-change',
      title: 'Curve-based percentage full price change',
      symbolicLatex:
        '\\%\\Delta \\htmlData{var=pv0}{PV^{\\text{Full}}} \\approx (-\\htmlData{var=effdur}{\\text{EffDur}} \\times \\htmlData{var=dcurve}{\\Delta\\text{Curve}}) + \\tfrac{1}{2}\\,\\htmlData{var=effcon}{\\text{EffCon}} \\times (\\htmlData{var=dcurve}{\\Delta\\text{Curve}})^2',
      substitutedLatex: (_params, c) => {
        const shiftPct = c.curveShiftBps / 100;
        const pct = c.embedded.activeChange.totalPctChange * 100;
        return `\\%\\Delta PV^{\\text{Full}} \\approx (-${c.effDur.toFixed(3)})(${fmtSigned(shiftPct, 2)}\\%) + \\tfrac{1}{2}(${c.effCon.toFixed(1)})(${fmtSigned(shiftPct, 2)}\\%)^2 = ${fmtSigned(pct, 2)}\\% \\quad (\\$${c.embedded.activeShockedPrice.toFixed(2)})`;
      },
      linkedVars: [
        {
          varKey: 'effdur',
          label: 'EffDur',
          meaning: 'Parallel benchmark curve slope',
          colorRole: 'accent',
        },
        {
          varKey: 'effcon',
          label: 'EffCon',
          meaning: 'Curvature (negative for callable)',
          colorRole: 'series-a',
        },
        {
          varKey: 'dcurve',
          label: 'ΔCurve',
          meaning: 'Parallel benchmark shift',
          colorRole: 'series-b',
        },
        {
          varKey: 'pv0',
          label: 'PV₀',
          meaning: 'Initial full bond price',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'krd-and-empirical',
      title: 'Key rate attribution and empirical duration',
      symbolicLatex:
        '\\begin{aligned} \\frac{\\Delta PV}{PV} &= -\\sum_{k} \\htmlData{var=krd}{\\text{KeyRateDur}_k} \\cdot \\Delta r_k, \\qquad \\sum_{k} \\htmlData{var=krd}{\\text{KeyRateDur}_k} = \\htmlData{var=effdur}{\\text{EffDur}} \\\\[4pt] \\text{EmpDur} &= \\htmlData{var=effdur}{\\text{AnaDur}} \\cdot \\left(1 + \\htmlData{var=rho}{\\rho}\\,\\frac{\\sigma_s}{\\sigma_y}\\right) \\end{aligned}',
      substitutedLatex: (_params, c) => {
        const krdPct = c.krd.totalPctChange * 100;
        return `\\begin{aligned} \\sum \\text{KRD}_k &= ${c.krd.sumKrd.toFixed(3)} \\implies \\%\\Delta PV_{\\text{twist}} = ${fmtSigned(krdPct, 3)}\\% \\\\[4pt] \\text{EmpDur} &= ${c.empirical.analyticalDuration.toFixed(2)} \\times (1 + (${fmtSigned(c.empirical.benchmarkSpreadCorr, 2)})(${c.empirical.spreadVolRatio.toFixed(2)})) = ${c.empirical.empiricalDuration.toFixed(2)}\\text{ yrs} \\end{aligned}`;
      },
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'pct-change',
      label: 'Estimated %ΔPVFull',
      format: 'percent',
      precision: 2,
      getValue: (c) => {
        if (c.mode === 1) return c.krd.totalPctChange;
        if (c.mode === 2) return c.empirical.empiricalPctChange;
        return c.embedded.activeChange.totalPctChange;
      },
      getDeltaLabel: (c) => {
        if (c.mode === 1) {
          return {
            text: c.krd.scenarioName,
            tone: c.krd.totalPctChange >= 0 ? 'positive' : 'negative',
          };
        }
        if (c.mode === 2) {
          return {
            text: `Analytical ${fmtSigned(c.empirical.analyticalPctChange * 100, 2)}%`,
            tone:
              c.empirical.empiricalPctChange >= c.empirical.analyticalPctChange
                ? 'positive'
                : 'negative',
          };
        }
        return {
          text: `Shocked $${c.embedded.activeShockedPrice.toFixed(2)}`,
          tone: c.embedded.activeShockedPrice >= c.initialPrice ? 'positive' : 'negative',
        };
      },
    },
    {
      id: 'effective-duration',
      label: 'Active duration',
      format: 'years',
      precision: 3,
      getValue: (c) => {
        if (c.mode === 1) return c.krd.sumKrd;
        if (c.mode === 2) return c.empirical.empiricalDuration;
        return c.effDur;
      },
      getDeltaLabel: (c) => {
        if (c.mode === 1) {
          return { text: 'Σ KRD₁..₂₀ = EffDur', tone: 'neutral' };
        }
        if (c.mode === 2) {
          return {
            text: `AnaDur ${c.empirical.analyticalDuration.toFixed(2)} yrs`,
            tone:
              c.empirical.empiricalDuration < c.empirical.analyticalDuration
                ? 'negative'
                : 'positive',
          };
        }
        return {
          text: c.optionType === 0 ? 'Callable curve' : 'Putable curve',
          tone: 'neutral',
        };
      },
    },
    {
      id: 'effective-convexity',
      label: 'Effective convexity',
      format: 'decimal',
      precision: 1,
      getValue: (c) => c.effCon,
      getDeltaLabel: (c) => {
        if (c.mode === 1) {
          return {
            text: `Ex. 5 Gov ΣKRD ${c.krd.exhibit5Portfolio.sumKrd.toFixed(3)}`,
            tone: 'neutral',
          };
        }
        if (c.mode === 2) {
          return {
            text: `Pass-through ${(c.empirical.passThroughFactor * 100).toFixed(0)}%`,
            tone: c.empirical.passThroughFactor < 1 ? 'negative' : 'positive',
          };
        }
        return {
          text: c.effCon < 0 ? 'Negative convexity' : 'Positive convexity',
          tone: c.effCon < 0 ? 'negative' : 'positive',
        };
      },
    },
    {
      id: 'curvature-or-compression',
      label: 'Convexity / spread gap',
      format: 'percent',
      precision: 2,
      getValue: (c) => {
        if (c.mode === 1) {
          return (c.krd.tenors[2]?.pctChange ?? 0) + (c.krd.tenors[3]?.pctChange ?? 0);
        }
        if (c.mode === 2) {
          return c.empirical.compressionGapPct;
        }
        return c.embedded.activeChange.convexityComponent;
      },
      getDeltaLabel: (c) => {
        if (c.mode === 1) {
          return { text: '10Y + 20Y contribution', tone: 'neutral' };
        }
        if (c.mode === 2) {
          return {
            text: `Δs ${fmtSigned(c.empirical.impliedSpreadShiftBps, 0)} bps`,
            tone: c.empirical.impliedSpreadShiftBps > 0 ? 'negative' : 'positive',
          };
        }
        return {
          text: `Down vs up gap ${fmtSigned(c.embedded.asymmetryGapPct * 100, 2)}%`,
          tone: c.embedded.asymmetryGapPct > 0 ? 'negative' : 'positive',
        };
      },
    },
  ],
  presets: [
    {
      id: 'callable-negative-convexity',
      label: 'Callable negative convexity',
      tag: 'EffCon -285',
      params: {
        mode: 0,
        optionType: 0,
        initialPrice: 101.06,
        effDur: 7.601,
        effCon: -285.2,
        curveShiftBps: 100,
      },
      intuitionNote:
        'Near its call price, negative effective convexity accelerates losses on a +100 bps hike (-9.03%) while capping gains on a -100 bps rally (+6.17%).',
    },
    {
      id: 'putable-price-floor',
      label: 'Putable bond price floor',
      tag: 'EffCon +165',
      params: {
        mode: 0,
        optionType: 1,
        initialPrice: 100.8,
        effDur: 6.1,
        effCon: 165,
        curveShiftBps: 150,
      },
      intuitionNote:
        'The investor-held put option establishes a smooth price floor when yields climb, keeping effective convexity strictly positive across every yield level.',
    },
    {
      id: 'krd-flattener-ladder',
      label: 'Four-bond KRD flattener',
      tag: '1Y–20Y twist',
      params: {
        mode: 1,
        krdScenario: 0,
        krdShortTiltBps: 0,
        krdLongTiltBps: 0,
      },
      intuitionNote:
        'Under a non-parallel flattening shift, intermediate 5Y and 10Y bonds capture the largest gains because their combined KRD and rate drop dominate.',
    },
    {
      id: 'hy-flight-to-quality',
      label: 'High-yield flight to quality',
      tag: 'ρ = -0.75',
      params: {
        mode: 2,
        effDur: 7.2,
        effCon: 45,
        curveShiftBps: -100,
        benchmarkSpreadCorr: -0.75,
        spreadVolRatio: 0.7,
      },
      intuitionNote:
        'When Treasury yields fall during risk-off episodes, widening credit spreads offset part of the rate rally and pull empirical duration sharply below analytical duration.',
    },
  ],
  storySteps: [
    {
      id: 'step-callable-cap',
      stepIndex: 1,
      title: 'Embedded call options bend price upside into a ceiling',
      body: 'Because the issuer can redeem a callable bond when benchmark yields decline, its price pulls below an otherwise identical straight bond. Past the inflection yield, effective convexity turns negative.',
      params: {
        mode: 0,
        optionType: 0,
        initialPrice: 101.06,
        effDur: 7.601,
        effCon: -285.2,
        curveShiftBps: 100,
      },
      highlightVarKey: 'effcon',
    },
    {
      id: 'step-asymmetric-repricing',
      stepIndex: 2,
      title: 'Negative convexity hurts in both rate directions',
      body: 'A negative quadratic term subtracts value whether the benchmark curve shifts up or down. Compare the +100 bps drop against the smaller -100 bps gain to see the investor paying for the sold call.',
      params: {
        mode: 0,
        optionType: 0,
        initialPrice: 101.06,
        effDur: 7.601,
        effCon: -285.2,
        curveShiftBps: -100,
      },
      highlightVarKey: 'dcurve',
    },
    {
      id: 'step-putable-floor',
      stepIndex: 3,
      title: 'Putable bonds add positive convexity when yields surge',
      body: 'Switching to a putable structure hands the exercise right to the bondholder. As benchmark yields climb, the put option grows more valuable, cushioning downside losses above the put price floor.',
      params: {
        mode: 0,
        optionType: 1,
        initialPrice: 100.8,
        effDur: 6.1,
        effCon: 165,
        curveShiftBps: 150,
      },
      highlightVarKey: 'effcon',
    },
    {
      id: 'step-krd-shaping',
      stepIndex: 4,
      title: 'Key rate durations isolate non-parallel curve twists',
      body: 'Effective duration assumes a flat parallel shift across maturities. Decomposing duration into 1Y, 5Y, 10Y, and 20Y key rates attributes each tenor’s exact return while summing back to total portfolio duration.',
      params: {
        mode: 1,
        krdScenario: 0,
        krdShortTiltBps: 0,
        krdLongTiltBps: 0,
      },
      highlightVarKey: 'krd',
    },
    {
      id: 'step-empirical-flight',
      stepIndex: 5,
      title: 'Negative benchmark–spread correlation compresses empirical duration',
      body: 'Analytical duration holds credit spreads fixed when government yields move. In stress markets, falling Treasury yields coincide with widening high-yield spreads, shrinking realized gains and lowering empirical duration.',
      params: {
        mode: 2,
        effDur: 7.2,
        effCon: 45,
        curveShiftBps: -100,
        benchmarkSpreadCorr: -0.75,
        spreadVolRatio: 0.7,
      },
      highlightVarKey: 'rho',
    },
  ],
  compute: (params) => computeEffectiveDurationKrd(params),
};
