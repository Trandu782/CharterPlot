import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_ROIC_PARAMS,
  ROIC_LIMITS,
  computeRoicMarginTurnover,
  type RoicMarginTurnoverOutput,
  type RoicMarginTurnoverParams,
} from '@/math/corporate-finance/roic-margin-turnover';

function fmtComma(val: number, decimals = 0): string {
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtPct(val: number, decimals = 2): string {
  if (!Number.isFinite(val)) return '0%';
  return `${(val * 100).toFixed(decimals)}\\%`;
}

export const roicMarginTurnoverDefinition: VisualizerDefinition<
  RoicMarginTurnoverParams,
  RoicMarginTurnoverOutput
> = {
  id: 'cf-roic-margin-turnover-tree',
  slug: 'roic-margin-turnover-tree',
  schemaVersion: 1,
  title: 'ROIC margin and turnover decomposition',
  subtitle:
    'Decompose return on invested capital into after-tax operating margin and capital turnover along hyperbolic iso-ROIC frontiers separated by the investor hurdle rate.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 3,
    topicSlug: 'corporate-finance',
    topicTitle: 'Corporate Finance',
    learningModules: [
      { number: 5, title: 'Capital Investments and Capital Allocation' },
    ],
    losKeywords: [
      'ROIC',
      'after-tax operating profit',
      'invested capital',
      'capital turnover',
      'operating margin',
      'economic profit',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'operatingProfit',
      label: 'Operating profit (EBIT)',
      symbolLatex: '\\text{OP}_t',
      varKey: 'op',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: ROIC_LIMITS.minOperatingProfit,
      max: ROIC_LIMITS.maxOperatingProfit,
      step: 500,
      defaultValue: DEFAULT_ROIC_PARAMS.operatingProfit,
      group: 'Operating earnings',
    },
    {
      id: 'taxRate',
      label: 'Corporate tax rate',
      symbolLatex: 't',
      varKey: 't',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: ROIC_LIMITS.minTaxRate,
      max: ROIC_LIMITS.maxTaxRate,
      step: 0.01,
      defaultValue: DEFAULT_ROIC_PARAMS.taxRate,
      group: 'Operating earnings',
    },
    {
      id: 'sales',
      label: 'Annual sales',
      symbolLatex: 'S',
      varKey: 's',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: ROIC_LIMITS.minSales,
      max: ROIC_LIMITS.maxSales,
      step: 1000,
      defaultValue: DEFAULT_ROIC_PARAMS.sales,
      group: 'Operating earnings',
    },
    {
      id: 'beginningIC',
      label: 'Beginning invested capital',
      symbolLatex: '\\text{IC}_{t-1}',
      varKey: 'ic0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: ROIC_LIMITS.minIC,
      max: ROIC_LIMITS.maxIC,
      step: 1000,
      defaultValue: DEFAULT_ROIC_PARAMS.beginningIC,
      group: 'Invested capital & hurdle',
    },
    {
      id: 'endingIC',
      label: 'Ending invested capital',
      symbolLatex: '\\text{IC}_t',
      varKey: 'ic1',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: ROIC_LIMITS.minIC,
      max: ROIC_LIMITS.maxIC,
      step: 1000,
      defaultValue: DEFAULT_ROIC_PARAMS.endingIC,
      group: 'Invested capital & hurdle',
    },
    {
      id: 'hurdleRate',
      label: 'Required return (hurdle)',
      symbolLatex: 'r',
      varKey: 'r',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: ROIC_LIMITS.minHurdleRate,
      max: ROIC_LIMITS.maxHurdleRate,
      step: 0.005,
      defaultValue: DEFAULT_ROIC_PARAMS.hurdleRate,
      group: 'Invested capital & hurdle',
    },
  ],
  formulas: [
    {
      id: 'roic-margin-turnover',
      title: 'Margin × turnover decomposition and value spread',
      symbolicLatex:
        '\\text{ROIC} = \\frac{(1 - \\htmlData{var=t}{t})\\,\\htmlData{var=op}{\\text{OP}_t}}{\\htmlData{var=s}{S}} \\times \\frac{\\htmlData{var=s}{S}}{(\\htmlData{var=ic0}{\\text{IC}_{t-1}} + \\htmlData{var=ic1}{\\text{IC}_t})/2}, \\quad \\text{Spread} = \\text{ROIC} - \\htmlData{var=r}{r}',
      substitutedLatex: (_params, out) => {
        const marginPct = fmtPct(out.afterTaxMargin, 2);
        const roicPct = fmtPct(out.roic, 2);
        const rPct = fmtPct(out.hurdleRate, 1);
        const sign = out.valueSpread >= 0 ? '+' : '';
        const spreadPct = `${sign}${(out.valueSpread * 100).toFixed(2)}\\%`;
        return `\\text{ROIC} = \\frac{${fmtComma(out.nopat, 1)}}{${fmtComma(out.sales, 0)}} \\times \\frac{${fmtComma(out.sales, 0)}}{${fmtComma(out.averageIC, 1)}} = ${marginPct} \\times ${out.capitalTurnover.toFixed(2)}\\text{x} = ${roicPct}, \\quad \\text{Spread} = ${roicPct} - ${rPct} = ${spreadPct}`;
      },
      linkedVars: [
        { varKey: 'op', label: 'OP_t', meaning: 'Pre-tax operating profit', colorRole: 'accent' },
        { varKey: 't', label: 't', meaning: 'Effective corporate tax rate', colorRole: 'neutral' },
        { varKey: 's', label: 'S', meaning: 'Annual sales revenue', colorRole: 'series-a' },
        { varKey: 'ic0', label: 'IC_{t-1}', meaning: 'Beginning LT debt plus equity', colorRole: 'neutral' },
        { varKey: 'ic1', label: 'IC_t', meaning: 'Ending LT debt plus equity', colorRole: 'neutral' },
        { varKey: 'r', label: 'r', meaning: 'Investor required return hurdle', colorRole: 'series-b' },
      ],
    },
    {
      id: 'roic-economic-profit',
      title: 'Average invested capital and economic profit',
      symbolicLatex:
        '\\overline{\\text{IC}} = \\frac{\\htmlData{var=ic0}{\\text{IC}_{t-1}} + \\htmlData{var=ic1}{\\text{IC}_t}}{2}, \\quad \\text{EP} = (\\text{ROIC} - \\htmlData{var=r}{r}) \\times \\overline{\\text{IC}}',
      substitutedLatex: (_params, out) => {
        const epSign = out.economicProfit < 0 ? '-' : '';
        return `\\overline{\\text{IC}} = \\frac{${fmtComma(out.beginningIC, 0)} + ${fmtComma(out.endingIC, 0)}}{2} = ${fmtComma(out.averageIC, 1)}, \\quad \\text{EP} = ${epSign}${fmtComma(Math.abs(out.economicProfit), 1)}`;
      },
      linkedVars: [],
    },
  ],
  kpis: [
    {
      id: 'roic',
      label: 'ROIC',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.roic,
      getDeltaLabel: (out) => ({
        text: out.createsValue
          ? `Above ${(out.hurdleRate * 100).toFixed(1)}% hurdle`
          : `Below ${(out.hurdleRate * 100).toFixed(1)}% hurdle`,
        tone: out.createsValue ? 'positive' : 'negative',
      }),
    },
    {
      id: 'value-spread-bps',
      label: 'Value spread (ROIC − r)',
      format: 'bps',
      precision: 1,
      getValue: (out) => out.valueSpreadBps,
      getDeltaLabel: (out) => ({
        text: `EP ${out.economicProfit < 0 ? '-' : '+'}${fmtComma(Math.abs(out.economicProfit), 0)}`,
        tone: out.economicProfit > 0 ? 'positive' : out.economicProfit < 0 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'after-tax-margin',
      label: 'After-tax margin',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.afterTaxMargin,
      getDeltaLabel: (out) => ({
        text: `NOPAT ${fmtComma(out.nopat, 0)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'capital-turnover',
      label: 'Capital turnover',
      format: 'ratio',
      precision: 2,
      getValue: (out) => out.capitalTurnover,
      getDeltaLabel: (out) => ({
        text: `Avg IC ${fmtComma(out.averageIC, 0)}`,
        tone: 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'base-below-hurdle',
      label: 'Capital-heavy industrial (8.73%)',
      tag: 'ROIC 8.73% · r 10%',
      params: {
        operatingProfit: 30493.75,
        taxRate: 0.2,
        sales: 150000,
        beginningIC: 276387,
        endingIC: 282280,
        hurdleRate: 0.1,
      },
      intuitionNote:
        'A healthy 16.3% after-tax margin cannot offset sluggish 0.54x capital turnover, leaving ROIC 127 bps below the 10% hurdle rate.',
    },
    {
      id: 'value-creator-balanced',
      label: 'Balanced value creator (12.48%)',
      tag: 'ROIC 12.48% · t 17%',
      params: {
        operatingProfit: 3890,
        taxRate: 0.17,
        sales: 28000,
        beginningIC: 24970,
        endingIC: 26770,
        hurdleRate: 0.1,
      },
      intuitionNote:
        'Combining an 11.5% after-tax margin with 1.08x turnover clears the 10% frontier by nearly 248 bps and generates positive economic profit.',
    },
    {
      id: 'marginal-underperformer',
      label: 'Narrow shortfall issuer (9.50%)',
      tag: 'ROIC 9.50% · t 22%',
      params: {
        operatingProfit: 8830,
        taxRate: 0.22,
        sales: 65000,
        beginningIC: 71340,
        endingIC: 73680,
        hurdleRate: 0.1,
      },
      intuitionNote:
        'A higher 22% tax rate trims NOPAT margin to 10.6%, and 0.90x capital turnover leaves the business just 50 bps shy of earning its cost of capital.',
    },
    {
      id: 'high-turnover-retailer',
      label: 'High-turnover retailer (12.47%)',
      tag: 'Margin 3.0% · 4.2x',
      params: {
        operatingProfit: 12000,
        taxRate: 0.21,
        sales: 320000,
        beginningIC: 74000,
        endingIC: 78000,
        hurdleRate: 0.1,
      },
      intuitionNote:
        'Thin retail margins near 3% still beat a 10% hurdle when rapid inventory and asset velocity push capital turnover above 4.2x.',
    },
    {
      id: 'high-margin-software',
      label: 'High-margin franchise (19.13%)',
      tag: 'Margin 23.9% · 0.8x',
      params: {
        operatingProfit: 35000,
        taxRate: 0.18,
        sales: 120000,
        beginningIC: 145000,
        endingIC: 155000,
        hurdleRate: 0.1,
      },
      intuitionNote:
        'Strong pricing power and intangible moats anchor the upper-left corner of the iso-ROIC plane, earning nearly double the required return at modest turnover.',
    },
  ],
  storySteps: [
    {
      id: 'step-two-levers',
      stepIndex: 1,
      title: 'ROIC splits into margin and capital velocity',
      body: 'Sales cancels cleanly in the decomposition, showing that every firm reaches ROIC through profitability per sales dollar multiplied by revenue generated per dollar of long-term capital.',
      params: {
        operatingProfit: 30493.75,
        taxRate: 0.2,
        sales: 150000,
        beginningIC: 276387,
        endingIC: 282280,
        hurdleRate: 0.1,
      },
      highlightVarKey: 's',
    },
    {
      id: 'step-hurdle-frontier',
      stepIndex: 2,
      title: 'The hurdle frontier divides value creation from erosion',
      body: 'Every point along the bold hyperbola delivers ROIC exactly equal to r. At 0.54x turnover and a 16.3% margin, this capital-heavy business sits just below the 10% frontier.',
      params: {
        operatingProfit: 30493.75,
        taxRate: 0.2,
        sales: 150000,
        beginningIC: 276387,
        endingIC: 282280,
        hurdleRate: 0.1,
      },
      highlightVarKey: 'r',
    },
    {
      id: 'step-tax-drag',
      stepIndex: 3,
      title: 'Taxes compress the vertical margin axis',
      body: 'Only after-tax operating profit (NOPAT) accrues to debt and equity investors. Shifting the corporate tax rate downward lifts the dot vertically without changing capital turnover.',
      params: {
        operatingProfit: 8830,
        taxRate: 0.22,
        sales: 65000,
        beginningIC: 71340,
        endingIC: 73680,
        hurdleRate: 0.1,
      },
      highlightVarKey: 't',
    },
    {
      id: 'step-retail-path',
      stepIndex: 4,
      title: 'Distinct business models occupy the same iso-ROIC curve',
      body: 'A discount retailer running a 3% after-tax margin at 4.2x turnover clears the same 12.5% iso-ROIC contour as a balanced manufacturer operating near 11.5% margin and 1.1x turnover.',
      params: {
        operatingProfit: 12000,
        taxRate: 0.21,
        sales: 320000,
        beginningIC: 74000,
        endingIC: 78000,
        hurdleRate: 0.1,
      },
      highlightVarKey: 'ic1',
    },
  ],
  compute: (params) => computeRoicMarginTurnover(params),
};
