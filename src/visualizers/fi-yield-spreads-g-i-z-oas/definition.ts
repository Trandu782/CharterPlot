import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeYieldSpreads,
  DEFAULT_YIELD_SPREADS_PARAMS,
  type YieldSpreadsOutput,
  type YieldSpreadsParams,
} from '@/math/fixed-income/yield-spreads';

function fmtSignedBps(bps: number, decimals = 1): string {
  if (!Number.isFinite(bps)) return '0.0';
  const sign = bps > 0 ? '+' : '';
  return `${sign}${bps.toFixed(decimals)}`;
}

function fmtPct(dec: number, decimals = 3): string {
  if (!Number.isFinite(dec)) return '0.000\\%';
  return `${(dec * 100).toFixed(decimals)}\\%`;
}

export const yieldSpreadsDefinition: VisualizerDefinition<
  YieldSpreadsParams,
  YieldSpreadsOutput
> = {
  id: 'fi-yield-spreads-g-i-z-oas',
  slug: 'yield-spreads-g-i-z-oas',
  schemaVersion: 1,
  title: 'Fixed-rate yield spreads: G-spread, I-spread, Z-spread, and OAS',
  subtitle:
    'Decompose credit and option spreads over government spot curves, swap rates, and linearly interpolated sovereign benchmarks.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 6,
    topicSlug: 'fixed-income',
    topicTitle: 'Fixed Income',
    learningModules: [
      {
        number: 7,
        title: 'Yield and Yield Spread Measures for Fixed-Rate Bonds',
      },
    ],
    losKeywords: [
      'G-spread',
      'interpolated benchmark yield',
      'I-spread',
      'Z-spread',
      'zero-volatility spread',
      'option-adjusted spread',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Spread analysis view',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.mode,
      options: [
        { value: 0, label: 'Spot & Z-Spread / OAS' },
        { value: 1, label: 'Interpolated G-Spread' },
      ],
      group: 'Analysis mode',
    },
    {
      id: 'marketPrice',
      label: 'Bond market price (per 100)',
      symbolLatex: 'PV',
      varKey: 'pv',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 60,
      max: 140,
      step: 0.1,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.marketPrice,
      group: 'Bond terms',
    },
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
      step: 0.0025,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.couponRate,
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
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.maturityYears,
      dynamicBounds: (curr) => {
        if (Math.round(curr.mode) === 1) {
          const lo = Math.min(curr.benchShortTenor, curr.benchLongTenor);
          const hi = Math.max(curr.benchShortTenor, curr.benchLongTenor);
          return {
            min: lo,
            max: hi,
            reason:
              curr.maturityYears <= lo || curr.maturityYears >= hi
                ? 'In G-spread interpolation mode, target maturity T stays within the bracketing benchmark tenors [T₁, T₂].'
                : undefined,
          };
        }
        return {
          min: 2,
          max: 10,
          reason:
            curr.maturityYears >= 10
              ? 'Spot-curve Z-spread mode spans 2 to 10 years so each cash-flow tenor stays legible.'
              : undefined,
        };
      },
      group: 'Bond terms',
    },
    {
      id: 'frequency',
      label: 'Coupon periodicity',
      symbolLatex: 'm',
      varKey: 'freq',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.frequency,
      options: [
        { value: 1, label: 'Annual (1/yr)' },
        { value: 2, label: 'Semiannual (2/yr)' },
      ],
      group: 'Bond terms',
    },
    {
      id: 'spotBase1Y',
      label: 'Short spot rate anchor (z₁)',
      symbolLatex: 'z_1',
      varKey: 'z1',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 3,
      min: -0.01,
      max: 0.08,
      step: 0.001,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.spotBase1Y,
      group: 'Spot curve & OAS',
    },
    {
      id: 'spotSlope',
      label: 'Spot curve slope (z_N − z₁)',
      symbolLatex: '\\Delta z',
      varKey: 'z1',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 3,
      min: -0.03,
      max: 0.05,
      step: 0.001,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.spotSlope,
      group: 'Spot curve & OAS',
    },
    {
      id: 'swapRate',
      label: 'Maturity-matched swap rate',
      symbolLatex: 'r_{\\text{swap}}',
      varKey: 'swap',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 3,
      min: 0,
      max: 0.1,
      step: 0.001,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.swapRate,
      group: 'Spot curve & OAS',
    },
    {
      id: 'optionCostBps',
      label: 'Embedded option value',
      symbolLatex: 'V_{\\text{opt}}',
      varKey: 'opt',
      colorRole: 'series-b',
      unit: 'bps',
      format: 'bps',
      precision: 0,
      min: -50,
      max: 150,
      step: 1,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.optionCostBps,
      group: 'Spot curve & OAS',
    },
    {
      id: 'benchShortTenor',
      label: 'Short benchmark tenor (T₁)',
      symbolLatex: 'T_1',
      varKey: 't1',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 1,
      max: 25,
      step: 1,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.benchShortTenor,
      dynamicBounds: (curr) => ({
        max: Math.max(1, curr.benchLongTenor - 1),
        reason:
          curr.benchShortTenor >= curr.benchLongTenor - 1
            ? 'Short benchmark tenor T₁ must remain strictly shorter than long tenor T₂.'
            : undefined,
      }),
      group: 'G-spread interpolation',
    },
    {
      id: 'benchLongTenor',
      label: 'Long benchmark tenor (T₂)',
      symbolLatex: 'T_2',
      varKey: 't2',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 2,
      max: 30,
      step: 1,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.benchLongTenor,
      dynamicBounds: (curr) => ({
        min: Math.min(30, curr.benchShortTenor + 1),
        reason:
          curr.benchLongTenor <= curr.benchShortTenor + 1
            ? 'Long benchmark tenor T₂ must remain strictly longer than short tenor T₁.'
            : undefined,
      }),
      group: 'G-spread interpolation',
    },
    {
      id: 'benchShortYield',
      label: 'Short benchmark yield (r_{T1})',
      symbolLatex: 'r_{T_1}',
      varKey: 'r1',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.1,
      step: 0.001,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.benchShortYield,
      group: 'G-spread interpolation',
    },
    {
      id: 'benchLongYield',
      label: 'Long benchmark yield (r_{T2})',
      symbolLatex: 'r_{T_2}',
      varKey: 'r2',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.1,
      step: 0.001,
      defaultValue: DEFAULT_YIELD_SPREADS_PARAMS.benchLongYield,
      group: 'G-spread interpolation',
    },
  ],
  formulas: [
    {
      id: 'z-spread-and-oas',
      title: 'Zero-volatility spread (Z-spread) and OAS',
      symbolicLatex:
        '\\htmlData{var=pv}{PV} = \\sum_{t=1}^{\\htmlData{var=maturity}{N}} \\frac{CF_t}{\\left(1 + \\htmlData{var=z1}{z_t} + \\htmlData{var=zspread}{Z}\\right)^t}, \\qquad \\htmlData{var=oas}{\\text{OAS}} = \\htmlData{var=zspread}{Z} - \\htmlData{var=opt}{V_{\\text{opt}}}',
      substitutedLatex: (_p, c) => {
        const optSign = c.optionCostBps >= 0 ? '-' : '+';
        const absOpt = Math.abs(c.optionCostBps).toFixed(0);
        return `PV = ${c.marketPrice.toFixed(2)} \\;\\Rightarrow\\; Z = ${fmtSignedBps(c.zSpreadBps, 2)}\\text{ bps}, \\quad \\text{OAS} = ${c.zSpreadBps.toFixed(2)} ${optSign} ${absOpt} = ${fmtSignedBps(c.oasBps, 2)}\\text{ bps}`;
      },
      linkedVars: [
        {
          varKey: 'pv',
          label: 'PV',
          meaning: 'Bond market price per 100 par',
          colorRole: 'neutral',
        },
        {
          varKey: 'z1',
          label: 'zₜ',
          meaning: 'Benchmark government spot curve',
          colorRole: 'series-b',
        },
        {
          varKey: 'zspread',
          label: 'Z',
          meaning: 'Constant zero-volatility spread',
          colorRole: 'accent',
        },
        {
          varKey: 'opt',
          label: 'Vₒₚₜ',
          meaning: 'Embedded option cost (bps/yr)',
          colorRole: 'series-b',
        },
        {
          varKey: 'oas',
          label: 'OAS',
          meaning: 'Option-adjusted credit spread',
          colorRole: 'accent',
        },
        {
          varKey: 'maturity',
          label: 'N',
          meaning: 'Number of cash-flow periods',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'g-and-i-spread',
      title: 'Interpolated G-spread and I-spread',
      symbolicLatex:
        'r_T = \\frac{\\htmlData{var=t2}{T_2} - \\htmlData{var=maturity}{T}}{\\htmlData{var=t2}{T_2} - \\htmlData{var=t1}{T_1}}\\htmlData{var=r1}{r_{T_1}} + (1 - w_{T_1})\\htmlData{var=r2}{r_{T_2}}, \\qquad \\text{G-spread} = \\text{YTM} - r_T, \\quad \\text{I-spread} = \\text{YTM} - \\htmlData{var=swap}{r_{\\text{swap}}}',
      substitutedLatex: (_p, c) => {
        if (c.mode === 1) {
          return `r_{${c.interpolated.targetMaturity}} = ${(c.interpolated.weightShort * 100).toFixed(0)}\\%(${fmtPct(c.interpolated.shortYield, 2)}) + ${(c.interpolated.weightLong * 100).toFixed(0)}\\%(${fmtPct(c.interpolated.longYield, 2)}) = ${fmtPct(c.interpolated.interpolatedBenchmarkYield, 2)}, \\quad \\text{G} = ${fmtSignedBps(c.gSpreadBps, 1)}\\text{ bps}`;
        }
        return `\\text{G-spread} = ${fmtPct(c.ytm, 3)} - ${fmtPct(c.benchmarkYield, 3)} = ${fmtSignedBps(c.gSpreadBps, 1)}\\text{ bps}, \\quad \\text{I-spread} = ${fmtPct(c.ytm, 3)} - ${fmtPct(c.swapRate, 3)} = ${fmtSignedBps(c.iSpreadBps, 1)}\\text{ bps}`;
      },
      linkedVars: [
        { varKey: 't1', label: 'T₁', meaning: 'Short benchmark tenor', colorRole: 'neutral' },
        { varKey: 't2', label: 'T₂', meaning: 'Long benchmark tenor', colorRole: 'neutral' },
        { varKey: 'r1', label: 'r_{T₁}', meaning: 'Short benchmark yield', colorRole: 'series-b' },
        { varKey: 'r2', label: 'r_{T₂}', meaning: 'Long benchmark yield', colorRole: 'series-b' },
        { varKey: 'swap', label: 'r_swap', meaning: 'Swap benchmark rate', colorRole: 'series-a' },
      ],
    },
  ],
  kpis: [
    {
      id: 'bond-ytm',
      label: 'Bond YTM',
      format: 'percent',
      precision: 3,
      getValue: (c) => c.ytm,
      getDeltaLabel: (c) => ({
        text: `Bench ${(c.benchmarkYield * 100).toFixed(3)}% · ${c.curveShapeLabel}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'g-spread',
      label: 'G-spread',
      format: 'bps',
      precision: 1,
      getValue: (c) => c.gSpreadBps,
      getDeltaLabel: (c) =>
        c.mode === 1
          ? {
              text: `Weights ${(c.interpolated.weightShort * 100).toFixed(0)}% / ${(c.interpolated.weightLong * 100).toFixed(0)}%`,
              tone: 'neutral',
            }
          : {
              text: `I-spread ${fmtSignedBps(c.iSpreadBps, 1)} bps`,
              tone: 'neutral',
            },
    },
    {
      id: 'z-spread',
      label: 'Z-spread',
      format: 'bps',
      precision: 2,
      getValue: (c) => c.zSpreadBps,
      getDeltaLabel: (c) => ({
        text: `Z − G: ${fmtSignedBps(c.zMinusGBps, 2)} bps`,
        tone:
          Math.abs(c.zMinusGBps) < 0.05
            ? 'neutral'
            : c.zMinusGBps > 0
              ? 'positive'
              : 'negative',
      }),
    },
    {
      id: 'oas',
      label: 'Option-adjusted spread',
      format: 'bps',
      precision: 2,
      getValue: (c) => c.oasBps,
      getDeltaLabel: (c) => {
        if (c.optionCostBps > 0) {
          return {
            text: `Call cost −${c.optionCostBps.toFixed(0)} bps/yr`,
            tone: 'negative',
          };
        }
        if (c.optionCostBps < 0) {
          return {
            text: `Put value +${Math.abs(c.optionCostBps).toFixed(0)} bps/yr`,
            tone: 'positive',
          };
        }
        return {
          text: 'Option-free (OAS = Z)',
          tone: 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'qwe-3y-base',
      label: 'QWE 3Y annual base',
      tag: '98.70 · 2.25%',
      params: {
        mode: 0,
        marketPrice: 98.7,
        couponRate: 0.0225,
        maturityYears: 3,
        frequency: 1,
        spotBase1Y: 0.00899,
        spotSlope: 0.01005,
        swapRate: 0.0184,
        optionCostBps: 0,
        benchShortTenor: 2,
        benchLongTenor: 5,
        benchShortYield: 0.0126,
        benchLongYield: 0.022,
      },
      intuitionNote:
        'On an upward-sloping 3-year spot curve, discounting interim coupons at lower short rates pushes the Z-spread just above the maturity-matched G-spread, while the lower swap rate widens the I-spread.',
    },
    {
      id: 'steep-curve-divergence',
      label: 'Steep curve Z vs. G divergence',
      tag: '+400 bps slope',
      params: {
        mode: 0,
        marketPrice: 96.5,
        couponRate: 0.065,
        maturityYears: 10,
        frequency: 1,
        spotBase1Y: 0.015,
        spotSlope: 0.04,
        swapRate: 0.052,
        optionCostBps: 0,
      },
      intuitionNote:
        'A steep 400 bps spot slope paired with heavy 6.5% interim coupons forces Z-spread significantly above G-spread because early cash flows sit far below the 10-year benchmark rate.',
    },
    {
      id: 'callable-oas-compression',
      label: 'Callable bond OAS compression',
      tag: 'Call −35 bps/yr',
      params: {
        mode: 0,
        marketPrice: 99.2,
        couponRate: 0.055,
        maturityYears: 7,
        frequency: 2,
        spotBase1Y: 0.032,
        spotSlope: 0.014,
        swapRate: 0.044,
        optionCostBps: 35,
      },
      intuitionNote:
        'A callable bond demands extra headline Z-spread to compensate investors for reinvestment risk if rates drop; subtracting the 35 bps/yr call value isolates the tighter underlying credit OAS.',
    },
    {
      id: 'russian-24y-g-interp',
      label: '24Y off-the-run G-spread interp',
      tag: '20Y / 30Y chord',
      params: {
        mode: 1,
        marketPrice: 123.5,
        couponRate: 0.0525,
        maturityYears: 24,
        frequency: 2,
        spotBase1Y: 0.015,
        spotSlope: 0.01,
        swapRate: 0.0205,
        optionCostBps: 0,
        benchShortTenor: 20,
        benchLongTenor: 30,
        benchShortYield: 0.02,
        benchLongYield: 0.0225,
      },
      intuitionNote:
        'When no on-the-run 24-year sovereign trades, weighting the 20-year benchmark at 60% and the 30-year at 40% anchors a 2.10% interpolated yield and a 165.6 bps G-spread.',
    },
  ],
  storySteps: [
    {
      id: 'step-flat-identity',
      stepIndex: 1,
      title: 'On a flat spot curve, Z-spread and G-spread collapse together',
      body: 'Set the spot curve slope to zero so every cash flow faces the same benchmark rate. Adding a constant spread Z to every tenor reproduces the exact single-rate YTM calculation, making Z-spread identical to G-spread.',
      params: {
        mode: 0,
        marketPrice: 98.7,
        couponRate: 0.0225,
        maturityYears: 3,
        frequency: 1,
        spotBase1Y: 0.019,
        spotSlope: 0,
        optionCostBps: 0,
      },
      highlightVarKey: 'z1',
    },
    {
      id: 'step-steep-divergence',
      stepIndex: 2,
      title: 'A steep spot curve pulls Z-spread apart from G-spread',
      body: 'Once short-term spot rates sit well below the 10-year yield, early coupons receive lighter benchmark discounting. To match the same market price across all cash flows, the constant parallel shift Z must exceed the single-point G-spread.',
      params: {
        mode: 0,
        marketPrice: 96.5,
        couponRate: 0.065,
        maturityYears: 10,
        frequency: 1,
        spotBase1Y: 0.015,
        spotSlope: 0.04,
        swapRate: 0.052,
        optionCostBps: 0,
      },
      highlightVarKey: 'zspread',
    },
    {
      id: 'step-g-vs-i',
      stepIndex: 3,
      title: 'G-spread and I-spread differ by the swap spread',
      body: 'Returning to the 3-year annual base bond, notice how G-spread anchors on the sovereign yield whereas I-spread anchors on the maturity-matched swap curve. When swap rates trade below government yields, I-spread prints wider than G-spread.',
      params: {
        mode: 0,
        marketPrice: 98.7,
        couponRate: 0.0225,
        maturityYears: 3,
        frequency: 1,
        spotBase1Y: 0.00899,
        spotSlope: 0.01005,
        swapRate: 0.0184,
        optionCostBps: 0,
      },
      highlightVarKey: 'swap',
    },
    {
      id: 'step-callable-oas',
      stepIndex: 4,
      title: 'Removing embedded option value converts Z-spread into OAS',
      body: 'Z-spread assumes cash flows never change when rates move, which overstates pure credit compensation on a callable bond. Subtracting the issuer call option value in basis points per year strips out option risk to reveal OAS.',
      params: {
        mode: 0,
        marketPrice: 99.2,
        couponRate: 0.055,
        maturityYears: 7,
        frequency: 2,
        spotBase1Y: 0.032,
        spotSlope: 0.014,
        swapRate: 0.044,
        optionCostBps: 35,
      },
      highlightVarKey: 'opt',
    },
    {
      id: 'step-linear-interp',
      stepIndex: 5,
      title: 'Linear interpolation bridges off-the-run maturities',
      body: 'Switch to Interpolated G-Spread mode to price a 24-year bond between 20-year and 30-year sovereigns. The chord assigns 60% weight to the closer 20-year point and 40% to the 30-year point, measuring G-spread vertically up to YTM.',
      params: {
        mode: 1,
        marketPrice: 123.5,
        couponRate: 0.0525,
        maturityYears: 24,
        frequency: 2,
        benchShortTenor: 20,
        benchLongTenor: 30,
        benchShortYield: 0.02,
        benchLongYield: 0.0225,
      },
      highlightVarKey: 'maturity',
    },
  ],
  compute: (params) => computeYieldSpreads(params),
};
