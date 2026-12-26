import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeTwrMwr,
  DEFAULT_TWR_MWR_PARAMS,
  type TwrMwrAnalytics,
  type TwrMwrParams,
} from '@/math/quant/twr-mwr';

function fmtPct(v: number, digits = 2): string {
  return Number.isFinite(v) ? `${(v * 100).toFixed(digits)}\\%` : '\\text{n/a}';
}

function fmtSignedCash(v: number): string {
  const rounded = Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(2).replace(/\.00$/, '');
  return v < 0 ? `-\\$${Math.abs(Number(rounded)).toLocaleString('en-US')}` : `\\$${Number(rounded).toLocaleString('en-US')}`;
}

export const twrMwrDefinition: VisualizerDefinition<TwrMwrParams, TwrMwrAnalytics> = {
  id: 'qm-twr-vs-mwr',
  slug: 'twr-vs-mwr-cashflow-timing',
  schemaVersion: 1,
  title: 'Time-weighted vs. money-weighted return',
  subtitle:
    'See why investor cash-flow timing shifts the money-weighted IRR dramatically while geometrically linked time-weighted return remains unchanged.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 1,
    topicSlug: 'quantitative-methods',
    topicTitle: 'Quantitative Methods',
    learningModules: [
      { number: 3, title: 'Benchmarking Returns' },
    ],
    losKeywords: [
      'time-weighted rate of return',
      'money-weighted rate of return',
      'internal rate of return',
      'cash-flow timing effect',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'r1',
      label: 'Subperiod 1 return',
      symbolLatex: 'r_1',
      varKey: 'r1',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.8,
      max: 1.5,
      step: 0.01,
      defaultValue: DEFAULT_TWR_MWR_PARAMS.r1,
      group: 'Subperiod returns',
    },
    {
      id: 'r2',
      label: 'Subperiod 2 return',
      symbolLatex: 'r_2',
      varKey: 'r2',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.8,
      max: 1.5,
      step: 0.01,
      defaultValue: DEFAULT_TWR_MWR_PARAMS.r2,
      group: 'Subperiod returns',
    },
    {
      id: 'r3',
      label: 'Subperiod 3 return',
      symbolLatex: 'r_3',
      varKey: 'r3',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.8,
      max: 1.5,
      step: 0.01,
      defaultValue: DEFAULT_TWR_MWR_PARAMS.r3,
      group: 'Subperiod returns',
    },
    {
      id: 'c0',
      label: 'Initial contribution (t = 0)',
      symbolLatex: 'C_0',
      varKey: 'c0',
      colorRole: 'accent',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 50000,
      step: 100,
      defaultValue: DEFAULT_TWR_MWR_PARAMS.c0,
      group: 'External cash flows',
    },
    {
      id: 'c1',
      label: 'Net flow at t = 1',
      symbolLatex: 'C_1',
      varKey: 'c1',
      colorRole: 'series-b',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: -10000,
      max: 50000,
      step: 500,
      defaultValue: DEFAULT_TWR_MWR_PARAMS.c1,
      dynamicBounds: (current) => {
        const maxWithdrawal = Math.max(0, Math.floor(current.c0 * (1 + current.r1)));
        const minFlow = -Math.min(10000, maxWithdrawal);
        return current.c1 <= minFlow && minFlow > -10000
          ? {
              min: minFlow,
              reason: `Withdrawal capped at t = 1 balance ($${maxWithdrawal.toLocaleString('en-US')}).`,
            }
          : { min: minFlow };
      },
      group: 'External cash flows',
    },
    {
      id: 'c2',
      label: 'Net flow at t = 2',
      symbolLatex: 'C_2',
      varKey: 'c2',
      colorRole: 'series-b',
      unit: '$',
      format: 'currency',
      precision: 0,
      min: -10000,
      max: 50000,
      step: 500,
      defaultValue: DEFAULT_TWR_MWR_PARAMS.c2,
      dynamicBounds: (current) => {
        const v1Post = Math.max(0, current.c0 * (1 + current.r1) + current.c1);
        const maxWithdrawal = Math.max(0, Math.floor(v1Post * (1 + current.r2)));
        const minFlow = -Math.min(10000, maxWithdrawal);
        return current.c2 <= minFlow && minFlow > -10000
          ? {
              min: minFlow,
              reason: `Withdrawal capped at t = 2 balance ($${maxWithdrawal.toLocaleString('en-US')}).`,
            }
          : { min: minFlow };
      },
      group: 'External cash flows',
    },
    {
      id: 'periodsPerYear',
      label: 'Subperiods per year',
      symbolLatex: 'm',
      varKey: 'm',
      colorRole: 'neutral',
      unit: '/yr',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 12,
      step: 1,
      defaultValue: DEFAULT_TWR_MWR_PARAMS.periodsPerYear,
      options: [
        { value: 1, label: 'Annual (1)' },
        { value: 3, label: '4-Mo (3)' },
        { value: 4, label: 'Qtr (4)' },
        { value: 12, label: 'Mo (12)' },
      ],
      group: 'Annualization',
    },
  ],
  formulas: [
    {
      id: 'twr-and-mwr',
      title: 'Linked time-weighted return vs. IRR money-weighted equation',
      symbolicLatex:
        '\\begin{aligned} \\htmlData{var=rtw}{r_{TW}} &= \\bigl[(1+\\htmlData{var=r1}{r_1})(1+\\htmlData{var=r2}{r_2})(1+\\htmlData{var=r3}{r_3})\\bigr]^{\\htmlData{var=m}{m}/3} - 1 \\\\[4pt] 0 &= -\\htmlData{var=c0}{C_0} + \\frac{-\\htmlData{var=c1}{C_1}}{(1+\\htmlData{var=rmw}{r_{MW}})^1} + \\frac{-\\htmlData{var=c2}{C_2}}{(1+\\htmlData{var=rmw}{r_{MW}})^2} + \\frac{V_3}{(1+\\htmlData{var=rmw}{r_{MW}})^3} \\end{aligned}',
      substitutedLatex: (_p, c) => {
        const [r1, r2, r3] = c.returns;
        const [cf0, cf1, cf2, cf3] = c.cashFlows;
        const mwLabel = Number.isFinite(c.periodicMwr) ? fmtPct(c.periodicMwr) : '\\text{n/a}';
        return `\\begin{aligned} r_{TW} &= \\bigl[(${(1 + r1).toFixed(2)})(${(1 + r2).toFixed(2)})(${(1 + r3).toFixed(2)})\\bigr]^{${c.periodsPerYear}/3} - 1 = ${fmtPct(c.annualizedTwr)} \\\\[4pt] 0 &= ${fmtSignedCash(cf0)} + \\frac{${fmtSignedCash(cf1)}}{1 + r_{MW}} + \\frac{${fmtSignedCash(cf2)}}{(1 + r_{MW})^2} + \\frac{${fmtSignedCash(cf3)}}{(1 + r_{MW})^3} \\implies r_{MW} = ${mwLabel} \\end{aligned}`;
      },
      linkedVars: [
        { varKey: 'rtw', label: 'r_TW', meaning: 'Annualized TWR', colorRole: 'series-a' },
        { varKey: 'rmw', label: 'r_MW', meaning: 'Periodic IRR root', colorRole: 'series-b' },
        { varKey: 'c0', label: 'C₀', meaning: 'Initial flow', colorRole: 'accent' },
        { varKey: 'c1', label: 'C₁', meaning: 'Flow at t = 1', colorRole: 'series-b' },
        { varKey: 'c2', label: 'C₂', meaning: 'Flow at t = 2', colorRole: 'series-b' },
        { varKey: 'r1', label: 'r₁', meaning: 'Subperiod 1 return', colorRole: 'series-a' },
        { varKey: 'r2', label: 'r₂', meaning: 'Subperiod 2 return', colorRole: 'series-a' },
        { varKey: 'r3', label: 'r₃', meaning: 'Subperiod 3 return', colorRole: 'series-a' },
        { varKey: 'm', label: 'm', meaning: 'Subperiods per year', colorRole: 'neutral' },
      ],
    },
    {
      id: 'annualized-mwr-check',
      title: 'Annualization & arithmetic mean comparison',
      symbolicLatex:
        'r_{MW,\\text{annual}} = (1 + \\htmlData{var=rmw}{r_{MW}})^{\\htmlData{var=m}{m}} - 1, \\qquad \\bar{r} = \\frac{\\htmlData{var=r1}{r_1} + \\htmlData{var=r2}{r_2} + \\htmlData{var=r3}{r_3}}{3}',
      substitutedLatex: (_p, c) =>
        `r_{MW,\\text{annual}} = (1 + ${Number.isFinite(c.periodicMwr) ? c.periodicMwr.toFixed(4) : '\\text{n/a}'})^{${c.periodsPerYear}} - 1 = ${fmtPct(c.annualizedMwr)}, \\qquad \\bar{r} = ${fmtPct(c.arithmeticMean)}`,
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'twr-annual',
      label: 'Time-weighted (r_TW)',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.annualizedTwr,
      getDeltaLabel: (c) => ({
        text: `Gross linked: ${(c.grossTwr * 100).toFixed(2)}%`,
        tone: c.grossTwr >= 0 ? 'positive' : 'negative',
      }),
    },
    {
      id: 'mwr-annual',
      label: 'Money-weighted (r_MW)',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.annualizedMwr,
      getDeltaLabel: (c) => {
        if (!c.mwrConverged) {
          return { text: 'No real root in range', tone: 'negative' };
        }
        if (c.mwrHasMultipleRoots) {
          return { text: `${c.mwrSignChanges} sign changes (multi-root)`, tone: 'neutral' };
        }
        return {
          text: `Per period: ${(c.periodicMwr * 100).toFixed(2)}%`,
          tone: c.periodicMwr >= 0 ? 'positive' : 'negative',
        };
      },
    },
    {
      id: 'timing-spread',
      label: 'Timing spread (MWR − TWR)',
      format: 'percent',
      precision: 2,
      getValue: (c) => c.timingSpreadAnnual,
      getDeltaLabel: (c) => {
        if (!c.mwrConverged) return { text: 'Unavailable', tone: 'neutral' };
        if (Math.abs(c.timingSpreadAnnual) < 0.0005) {
          return { text: 'Cash-flow neutral', tone: 'neutral' };
        }
        return c.timingSpreadAnnual > 0
          ? { text: 'Beneficial timing', tone: 'positive' }
          : { text: 'Adverse timing', tone: 'negative' };
      },
    },
    {
      id: 'ending-value',
      label: 'Ending value (V₃)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.endingValue,
      getDeltaLabel: (c) => ({
        text: `Net in: $${c.totalNetContributed.toFixed(0)}`,
        tone: c.totalInvestmentGain >= 0 ? 'positive' : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'exhibit-1b',
      label: 'Exhibit 1B: Late inflow',
      tag: 'r_MW > r_TW',
      params: { r1: -0.5, r2: 0.1, r3: 0.1, c0: 1000, c1: 10000, c2: 1000, periodsPerYear: 1 },
      intuitionNote:
        'A small initial balance cushions the −50% drawdown; adding $10,000 before two +10% years lifts MWR to +7.24% while TWR stays −15.42%.',
    },
    {
      id: 'exhibit-1a',
      label: 'Exhibit 1A: Early inflow',
      tag: 'r_MW < 0',
      params: { r1: -0.5, r2: 0.1, r3: 0.1, c0: 10000, c1: 1000, c2: 1000, periodsPerYear: 1 },
      intuitionNote:
        'Placing $10,000 ahead of the −50% drop leaves $8,360 at year 3, dragging MWR down to −12.42% on the exact same manager returns.',
    },
    {
      id: 'albright-fund',
      label: 'Albright Fund (4-month)',
      tag: 'm = 3',
      params: {
        r1: 0.15,
        r2: -5 / 135,
        r3: 10 / 130,
        c0: 100,
        c1: 20,
        c2: 0,
        periodsPerYear: 3,
      },
      intuitionNote:
        'Three 4-month periods span one year (m = 3), linking 100 → 115 → 135 → 130 → 140 for a 19.26% TWR. Note: CFA Exhibit 3 includes reinvested gains in CF₁ = −30 (8.35% ann. MWR); external-only CF₁ = −20 gives 17.71%.',
    },
    {
      id: 'zero-flow',
      label: 'Zero interim flows',
      tag: 'r_MW = r_TW',
      params: { r1: 0.12, r2: -0.05, r3: 0.18, c0: 10000, c1: 0, c2: 0, periodsPerYear: 1 },
      intuitionNote:
        'With no contributions or withdrawals between t = 0 and t = 3, cash-flow timing disappears and the IRR equals the annualized TWR exactly.',
    },
  ],
  storySteps: [
    {
      id: 'step-early',
      stepIndex: 1,
      title: 'Large early capital magnifies drawdowns',
      body: 'Start with $10,000 entering before a −50% loss and smaller additions later. Because most dollars experienced the downturn, the investor’s money-weighted return falls to −12.42% even though two recovery years followed.',
      params: { r1: -0.5, r2: 0.1, r3: 0.1, c0: 10000, c1: 1000, c2: 1000, periodsPerYear: 1 },
      highlightVarKey: 'c0',
    },
    {
      id: 'step-late',
      stepIndex: 2,
      title: 'TWR ignores timing while MWR reverses sign',
      body: 'Swap the two big cash flows so $10,000 arrives after the crash. Ending wealth jumps from $8,360 to $13,805 and MWR flips to +7.24%, yet the manager’s annualized TWR remains locked at −15.42%.',
      params: { r1: -0.5, r2: 0.1, r3: 0.1, c0: 1000, c1: 10000, c2: 1000, periodsPerYear: 1 },
      highlightVarKey: 'c1',
    },
    {
      id: 'step-subannual',
      stepIndex: 3,
      title: 'Annualizing sub-annual periods keeps scales aligned',
      body: 'With three 4-month periods (m = 3), the full timeline equals exactly one year. The NPV curve still solves for the 4-month periodic IRR, which then compounds by m to produce the annualized MWR.',
      params: {
        r1: 0.15,
        r2: -5 / 135,
        r3: 10 / 130,
        c0: 100,
        c1: 20,
        c2: 0,
        periodsPerYear: 3,
      },
      highlightVarKey: 'm',
    },
    {
      id: 'step-neutral',
      stepIndex: 4,
      title: 'Without interim flows, both metrics converge',
      body: 'Set C₁ and C₂ to zero and watch the vertical TWR and MWR markers lock together on the NPV curve. Only external capital arriving or leaving mid-stream drives the two returns apart.',
      params: { r1: 0.12, r2: -0.05, r3: 0.18, c0: 10000, c1: 0, c2: 0, periodsPerYear: 1 },
      highlightVarKey: 'rmw',
    },
  ],
  compute: (params) => computeTwrMwr(params),
};
