import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_BOND_CASHFLOW_PARAMS,
  computeBondCashflowStructures,
  type BondCashflowOutput,
  type BondCashflowParams,
} from '@/math/fixed-income/bond-cashflow-structures';

function fmtDollar(value: number, precision = 2): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  })}`;
}

export const bondCashflowStructuresDefinition: VisualizerDefinition<
  BondCashflowParams,
  BondCashflowOutput
> = {
  id: 'fi-bond-cashflow-structures-convertibles',
  slug: 'bond-cashflow-structures-convertibles',
  schemaVersion: 1,
  title: 'Bond cash flow structures, TIPS indexing, and convertible parity',
  subtitle:
    'Compare bullet, partially amortizing balloon, and fully amortizing debt schedules, trace TIPS inflation principal with its maturity deflation floor, and examine convertible bond parity against the straight-bond floor.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 6,
    topicSlug: 'fixed-income',
    topicTitle: 'Fixed Income',
    learningModules: [
      { number: 2, title: 'Fixed-Income Cash Flows and Types' },
    ],
    losKeywords: [
      'bullet versus amortizing bonds',
      'balloon payment present value',
      'TIPS inflation-adjusted principal',
      'deflation floor at par',
      'convertible bond conversion value',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Structure view',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.mode,
      options: [
        { value: 0, label: 'Amortization' },
        { value: 1, label: 'TIPS' },
        { value: 2, label: 'Convertible' },
      ],
      group: 'View',
    },
    {
      id: 'principal',
      label: 'Principal / par value',
      symbolLatex: 'P_0',
      varKey: 'principal',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 1000,
      step: 50,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.principal,
      group: 'Bond terms',
    },
    {
      id: 'annualRate',
      label: 'Annual coupon / loan rate',
      symbolLatex: 'r_{\\text{ann}}',
      varKey: 'rate',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.005,
      max: 0.12,
      step: 0.0025,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.annualRate,
      group: 'Bond terms',
    },
    {
      id: 'frequency',
      label: 'Payment frequency',
      symbolLatex: 'm',
      varKey: 'freq',
      colorRole: 'neutral',
      unit: '/yr',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 12,
      step: 1,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.frequency,
      options: [
        { value: 1, label: '1/yr' },
        { value: 2, label: '2/yr' },
        { value: 4, label: '4/yr' },
        { value: 12, label: '12/yr' },
      ],
      group: 'Bond terms',
    },
    {
      id: 'maturityYears',
      label: 'Maturity',
      symbolLatex: 'T',
      varKey: 'maturity',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 1,
      max: 30,
      step: 1,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.maturityYears,
      group: 'Bond terms',
    },
    {
      id: 'balloonShare',
      label: 'Balloon share of principal',
      symbolLatex: 'b',
      varKey: 'balloon',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 1,
      step: 0.05,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.balloonShare,
      group: 'Amortization',
    },
    {
      id: 'cpiChange',
      label: 'Periodic CPI inflation change',
      symbolLatex: '\\pi',
      varKey: 'cpi',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 3,
      min: -0.05,
      max: 0.1,
      step: 0.0025,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.cpiChange,
      group: 'TIPS indexing',
    },
    {
      id: 'conversionPrice',
      label: 'Conversion price',
      symbolLatex: 'P_{\\text{conv}}',
      varKey: 'pconv',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 10,
      max: 150,
      step: 1,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.conversionPrice,
      group: 'Convertible parity',
    },
    {
      id: 'sharePrice',
      label: 'Current share price',
      symbolLatex: 'S',
      varKey: 'share',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 5,
      max: 150,
      step: 1,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.sharePrice,
      group: 'Convertible parity',
    },
    {
      id: 'straightBondFloor',
      label: 'Straight bond floor',
      symbolLatex: 'V_{\\text{straight}}',
      varKey: 'floor',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 700,
      max: 1100,
      step: 10,
      defaultValue: DEFAULT_BOND_CASHFLOW_PARAMS.straightBondFloor,
      group: 'Convertible parity',
    },
  ],
  formulas: [
    {
      id: 'amortizing-payment',
      title: 'Periodic payment with optional balloon principal',
      symbolicLatex:
        'A = \\frac{\\htmlData{var=rate}{r}\\bigl(\\htmlData{var=principal}{P_0} - \\frac{\\htmlData{var=balloon}{b}\\htmlData{var=principal}{P_0}}{(1+\\htmlData{var=rate}{r})^{N}}\\bigr)}{1 - (1+\\htmlData{var=rate}{r})^{-N}}',
      substitutedLatex: (_params, out) => {
        const a = out.amortization.active;
        const rPct = (out.periodicRate * 100).toFixed(2);
        return `A = \\frac{${rPct}\\%\\bigl(${fmtDollar(out.principal, 0)} - ${fmtDollar(a.pvBalloon, 2)}\\bigr)}{1 - (1+${rPct}\\%)^{-${out.totalPeriods}}} = ${fmtDollar(a.periodicPayment, 2)}`;
      },
      linkedVars: [
        {
          varKey: 'principal',
          label: 'P₀',
          meaning: 'Initial principal / par',
          colorRole: 'neutral',
        },
        {
          varKey: 'rate',
          label: 'r',
          meaning: 'Periodic coupon / loan rate (r_ann / m)',
          colorRole: 'series-b',
        },
        {
          varKey: 'balloon',
          label: 'b',
          meaning: 'Balloon share at maturity (0 = full, 1 = bullet)',
          colorRole: 'accent',
        },
      ],
    },
    {
      id: 'tips-and-convertible',
      title: 'TIPS inflation indexing and convertible value',
      symbolicLatex:
        '\\begin{aligned} P_{\\text{adj},t} &= \\htmlData{var=principal}{P_0}(1+\\htmlData{var=cpi}{\\pi})^t, \\quad P_{\\text{mat}} = \\max(\\htmlData{var=principal}{P_0},\\, P_{\\text{adj},N}) \\\\[4pt] \\text{CV} &= \\frac{\\htmlData{var=principal}{P_0}}{\\htmlData{var=pconv}{P_{\\text{conv}}}} \\times \\htmlData{var=share}{S} \\end{aligned}',
      substitutedLatex: (_params, out) => {
        const t = out.tips;
        const c = out.convertible;
        return `\\begin{aligned} P_{\\text{adj},1} &= ${fmtDollar(t.firstPeriodAdjustedPrincipal, 2)}, \\quad C_1 = ${fmtDollar(t.firstPeriodInterest, 2)} \\\\[4pt] \\text{CV} &= ${c.conversionRatio.toFixed(2)} \\times ${fmtDollar(c.sharePrice, 2)} = ${fmtDollar(c.conversionValue, 2)} \\end{aligned}`;
      },
      linkedVars: [
        {
          varKey: 'cpi',
          label: 'π',
          meaning: 'Periodic CPI change per coupon period',
          colorRole: 'series-a',
        },
        {
          varKey: 'pconv',
          label: 'P_conv',
          meaning: 'Conversion price setting par parity',
          colorRole: 'series-b',
        },
        {
          varKey: 'share',
          label: 'S',
          meaning: 'Current underlying share price',
          colorRole: 'accent',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'periodic-payment',
      label: 'Periodic payment',
      format: 'currency',
      precision: 2,
      getValue: (out) =>
        out.mode === 1
          ? out.tips.firstPeriodInterest
          : out.mode === 2
            ? out.convertible.estimatedConvertibleValue
            : out.amortization.active.periodicPayment,
      getDeltaLabel: (out) => {
        if (out.mode === 1) {
          const diff = out.tips.firstPeriodInterest - out.tips.nominalPeriodicInterest;
          return {
            text: `${diff >= 0 ? '+' : '-'}$${Math.abs(diff).toFixed(2)} vs nominal`,
            tone: diff >= 0 ? 'positive' : 'negative',
          };
        }
        if (out.mode === 2) {
          return {
            text: `Floor $${out.convertible.straightFloor.toFixed(0)}`,
            tone: 'neutral',
          };
        }
        return {
          text: `Final: $${out.amortization.active.finalPayment.toFixed(2)}`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'principal-or-conv-val',
      label: 'Principal / conversion',
      format: 'currency',
      precision: 2,
      getValue: (out) =>
        out.mode === 1
          ? out.tips.maturityPrincipalPaid
          : out.mode === 2
            ? out.convertible.conversionValue
            : out.amortization.active.pvBalloon,
      getDeltaLabel: (out) => {
        if (out.mode === 1) {
          return out.tips.deflationFloorActive
            ? {
                text: `Floor saves $${out.tips.deflationProtectionAmount.toFixed(2)}`,
                tone: 'positive',
              }
            : {
                text: `Unfloored $${out.tips.maturityAdjustedPrincipal.toFixed(2)}`,
                tone: 'neutral',
              };
        }
        if (out.mode === 2) {
          return {
            text: `${out.convertible.conversionRatio.toFixed(2)} shares / bond`,
            tone: out.convertible.isAboveParity ? 'positive' : 'neutral',
          };
        }
        return {
          text: `PV balloon (${(out.amortization.balloonShare * 100).toFixed(0)}% share)`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'total-interest',
      label: 'Total interest',
      format: 'currency',
      precision: 2,
      getValue: (out) =>
        out.mode === 1
          ? out.tips.totalTipsInterest
          : out.mode === 2
            ? out.convertible.optionTimeValue
            : out.amortization.active.totalInterest,
      getDeltaLabel: (out) => {
        if (out.mode === 1) {
          const diff = out.tips.totalTipsInterest - out.tips.totalNominalInterest;
          return {
            text: `${diff >= 0 ? '+' : '-'}$${Math.abs(diff).toFixed(2)} vs nominal`,
            tone: diff >= 0 ? 'positive' : 'negative',
          };
        }
        if (out.mode === 2) {
          return {
            text: `Time value above max(floor, CV)`,
            tone: 'positive',
          };
        }
        const savedVsBullet =
          out.amortization.bullet.totalInterest -
          out.amortization.active.totalInterest;
        return {
          text:
            savedVsBullet > 0.01
              ? `$${savedVsBullet.toFixed(2)} below bullet`
              : 'Matches bullet interest',
          tone: savedVsBullet > 0.01 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'avg-life-or-parity',
      label: 'Avg. life / parity',
      format: 'decimal',
      precision: 2,
      getValue: (out) =>
        out.mode === 2
          ? out.convertible.paritySharePrice
          : out.amortization.active.averageLifeYears,
      getDeltaLabel: (out) => {
        if (out.mode === 2) {
          return {
            text: out.convertible.isAboveParity ? 'Above parity' : 'Below parity',
            tone: out.convertible.isAboveParity ? 'positive' : 'neutral',
          };
        }
        if (out.mode === 1) {
          return {
            text: `CPI ${(out.tips.periodicCpiChange * 100).toFixed(3)}% / period`,
            tone: out.tips.periodicCpiChange >= 0 ? 'neutral' : 'negative',
          };
        }
        return {
          text: `yrs (bullet ${out.amortization.bullet.averageLifeYears.toFixed(2)})`,
          tone: 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'partial-balloon',
      label: 'Partial amortizing (50% balloon)',
      tag: '300 · 3.2% · 5Y',
      params: {
        mode: 0,
        principal: 300,
        annualRate: 0.032,
        frequency: 2,
        maturityYears: 5,
        balloonShare: 0.5,
      },
      intuitionNote:
        'A 50% balloon keeps interim payments moderate ($18.75) while leaving half of principal exposed to refinancing at maturity ($168.75 final payment).',
    },
    {
      id: 'fully-amortizing',
      label: 'Fully amortizing schedule',
      tag: 'b = 0% · Level A',
      params: {
        mode: 0,
        principal: 300,
        annualRate: 0.032,
        frequency: 2,
        maturityYears: 5,
        balloonShare: 0,
      },
      intuitionNote:
        'Every constant $32.70 semiannual payment retires more principal than the last, cutting credit risk and lowering total interest relative to a bullet bond.',
    },
    {
      id: 'tips-deflation-floor',
      label: 'TIPS deflation floor',
      tag: 'CPI -1.5% / period',
      params: {
        mode: 1,
        principal: 1000,
        annualRate: 0.02,
        frequency: 2,
        maturityYears: 5,
        cpiChange: -0.015,
      },
      intuitionNote:
        'Persistent deflation reduces interim coupons below the nominal coupon, yet the maturity principal repayment never drops below par.',
    },
    {
      id: 'convertible-parity',
      label: 'Convertible bond parity check',
      tag: 'Par 1,000 · Pconv 42',
      params: {
        mode: 2,
        principal: 1000,
        annualRate: 0.03,
        frequency: 2,
        maturityYears: 5,
        conversionPrice: 42,
        sharePrice: 35,
        straightBondFloor: 920,
      },
      intuitionNote:
        'Below parity ($42 share price), the straight-bond floor cushions downside while embedded conversion optionality keeps market value smoothly above both lines.',
    },
  ],
  storySteps: [
    {
      id: 'step-balloon-tradeoff',
      stepIndex: 1,
      title: 'Balloon share controls credit risk versus refinancing exposure',
      body: 'Start with a 50% balloon structure on a 5-year 3.2% semiannual note. Interim payments stay compact because the present value of the final balloon ($127.98) reduces the amortized principal base.',
      params: {
        mode: 0,
        principal: 300,
        annualRate: 0.032,
        frequency: 2,
        maturityYears: 5,
        balloonShare: 0.5,
      },
      highlightVarKey: 'balloon',
    },
    {
      id: 'step-full-amortization',
      stepIndex: 2,
      title: 'Zero balloon shifts each level payment from interest to principal',
      body: 'Setting the balloon share to 0% creates a fully amortizing schedule. Interest shrinks as the balance falls, freeing an expanding slice of each payment to retire principal early and lowering average life.',
      params: {
        mode: 0,
        principal: 300,
        annualRate: 0.032,
        frequency: 2,
        maturityYears: 5,
        balloonShare: 0,
      },
      highlightVarKey: 'rate',
    },
    {
      id: 'step-tips-deflation',
      stepIndex: 3,
      title: 'TIPS protect principal at maturity even during deflation',
      body: 'Unlike nominal bonds, capital-indexed bonds adjust principal by cumulative CPI each period. Under negative inflation, interim coupons drift lower, but the deflation floor holds the maturity principal at par.',
      params: {
        mode: 1,
        principal: 1000,
        annualRate: 0.02,
        frequency: 2,
        maturityYears: 5,
        cpiChange: -0.015,
      },
      highlightVarKey: 'cpi',
    },
    {
      id: 'step-convertible-convexity',
      stepIndex: 4,
      title: 'Convertible value curves smoothly above floor and equity rays',
      body: 'At low share prices a convertible behaves like its straight-bond floor; far above parity it tracks the diagonal conversion ray. Near the crossover, embedded optionality produces maximum time value.',
      params: {
        mode: 2,
        principal: 1000,
        maturityYears: 5,
        conversionPrice: 42,
        sharePrice: 35,
        straightBondFloor: 920,
      },
      highlightVarKey: 'share',
    },
  ],
  compute: (params) => computeBondCashflowStructures(params),
};
