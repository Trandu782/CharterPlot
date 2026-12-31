import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeCapVsExpense,
  DEFAULT_CAP_VS_EXPENSE_PARAMS,
  type CapVsExpenseOutput,
  type CapVsExpenseParams,
} from '@/math/fsa/cap-vs-expense-rev-rec';

export const capVsExpenseRevRecDefinition: VisualizerDefinition<
  CapVsExpenseParams,
  CapVsExpenseOutput
> = {
  id: 'fsa-cap-vs-expense-rev-rec',
  slug: 'cap-vs-expense-rev-rec',
  schemaVersion: 1,
  title: 'Capitalizing versus expensing and revenue recognition timing',
  subtitle:
    'Compare earnings, ROE, cash flow classification, ongoing CapEx convergence, capitalized development adjustments, and contract revenue timing under IFRS and US GAAP.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      { number: 2, title: 'Analyzing Income Statements' },
      { number: 3, title: 'Analyzing Balance Sheets' },
    ],
    losKeywords: [
      'capitalizing versus expensing',
      'capitalized interest',
      'software development costs',
      'ongoing capital expenditure convergence',
      'percentage of completion',
      'completed contract',
      'principal versus agent',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Analysis mode',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.mode,
      options: [
        { value: 0, label: 'Cap vs. Exp.' },
        { value: 1, label: 'Ongoing' },
        { value: 2, label: 'Software Adj.' },
        { value: 3, label: 'Rev. Rec.' },
      ],
      group: 'Framework',
    },
    {
      id: 'initialEquity',
      label: 'Initial cash and equity',
      symbolLatex: 'E_0',
      varKey: 'e0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 200,
      max: 5000,
      step: 100,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.initialEquity,
      group: 'Single-purchase model',
    },
    {
      id: 'annualRevenue',
      label: 'Annual cash revenue',
      symbolLatex: '\\text{Rev}',
      varKey: 'rev',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 500,
      max: 5000,
      step: 100,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.annualRevenue,
      group: 'Single-purchase model',
    },
    {
      id: 'annualOpEx',
      label: 'Annual cash OpEx (excl. CapEx)',
      symbolLatex: '\\text{OpEx}',
      varKey: 'opex',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 3000,
      step: 50,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.annualOpEx,
      group: 'Single-purchase model',
    },
    {
      id: 'capexCost',
      label: 'Asset cost / annual CapEx',
      symbolLatex: 'C',
      varKey: 'capex',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 2000,
      step: 50,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.capexCost,
      group: 'Asset & tax policy',
    },
    {
      id: 'usefulLife',
      label: 'Useful life (years)',
      symbolLatex: 'L',
      varKey: 'life',
      colorRole: 'series-b',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 2,
      max: 10,
      step: 1,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.usefulLife,
      group: 'Asset & tax policy',
    },
    {
      id: 'taxRate',
      label: 'Marginal tax rate',
      symbolLatex: 't',
      varKey: 'tax',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.taxRate,
      group: 'Asset & tax policy',
    },
    {
      id: 'capexGrowth',
      label: 'Ongoing CapEx growth rate',
      symbolLatex: 'g_C',
      varKey: 'gc',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.1,
      max: 0.3,
      step: 0.02,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.capexGrowth,
      group: 'Ongoing & adjustments',
    },
    {
      id: 'capDevCost',
      label: 'Capitalized software dev. (USD k)',
      symbolLatex: '\\text{Dev}',
      varKey: 'dev',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 10000,
      step: 250,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.capDevCost,
      group: 'Ongoing & adjustments',
    },
    {
      id: 'contractPrice',
      label: 'Contract price (USD M)',
      symbolLatex: 'P_K',
      varKey: 'pk',
      colorRole: 'accent',
      format: 'currency',
      precision: 1,
      min: 2,
      max: 30,
      step: 0.5,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.contractPrice,
      group: 'Contract revenue timing',
    },
    {
      id: 'estimatedCost',
      label: 'Estimated contract cost (USD M)',
      symbolLatex: 'C_{\\text{est}}',
      varKey: 'cest',
      colorRole: 'series-b',
      format: 'currency',
      precision: 1,
      min: 2,
      max: 30,
      step: 0.5,
      defaultValue: DEFAULT_CAP_VS_EXPENSE_PARAMS.estimatedCost,
      group: 'Contract revenue timing',
    },
  ],
  formulas: [
    {
      id: 'cap-vs-expense-delta',
      title: 'Year-1 earnings, ROE, and operating cash flow distortion',
      symbolicLatex:
        '\\Delta\\text{NI}_1 = \\left(\\htmlData{var=capex}{C} - \\frac{\\htmlData{var=capex}{C}}{\\htmlData{var=life}{L}}\\right)(1 - \\htmlData{var=tax}{t}), \\qquad \\text{ROE}_{1,\\text{cap}} = \\frac{\\text{NI}_{1,\\text{cap}}}{\\htmlData{var=e0}{E_0} + \\tfrac{1}{2}\\text{NI}_{1,\\text{cap}}}',
      substitutedLatex: (_p, r) => {
        const y1 = r.singleYears[0]!;
        const c = r.capexCost.toFixed(0);
        const l = r.usefulLife.toFixed(0);
        const t = (r.taxRate * 100).toFixed(0);
        const dNi = y1.niDelta.toFixed(0);
        const roePct = (y1.capRoe * 100).toFixed(1);
        const e0 = r.initialEquity.toFixed(0);
        const capNi = y1.capNetIncome.toFixed(0);
        return `\\Delta\\text{NI}_1 = \\left(\\$${c} - \\frac{\\$${c}}{${l}}\\right)(1 - ${t}\\%) = \\$${dNi}, \\qquad \\text{ROE}_{1,\\text{cap}} = \\frac{\\$${capNi}}{\\$${e0} + \\tfrac{1}{2}(\\$${capNi})} = ${roePct}\\%`;
      },
      linkedVars: [
        {
          varKey: 'capex',
          label: 'C',
          meaning: 'Asset cost or annual capital expenditure',
          colorRole: 'accent',
        },
        {
          varKey: 'life',
          label: 'L',
          meaning: 'Straight-line useful life in years',
          colorRole: 'series-b',
        },
        {
          varKey: 'tax',
          label: 't',
          meaning: 'Marginal income tax rate',
          colorRole: 'neutral',
        },
        {
          varKey: 'e0',
          label: 'E_0',
          meaning: 'Beginning shareholders equity',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'adjustments-and-poc',
      title: 'Capitalization adjustments and contract completion',
      symbolicLatex:
        '\\text{OI}_{\\text{adj}} = \\text{OI}_{\\text{rep}} - \\htmlData{var=dev}{\\text{Dev}} + \\text{Amort.}, \\qquad \\text{IC}_{\\text{adj}} = \\frac{\\text{EBIT} + \\text{Amort.}}{\\text{Int.} + \\text{Cap. Int.}}, \\qquad \\text{Rev}_t = \\frac{\\text{Cum. Cost}_t}{\\htmlData{var=cest}{C_{\\text{est}}}}\\cdot \\htmlData{var=pk}{P_K}',
      substitutedLatex: (_p, r) => {
        if (r.mode === 1) {
          const last = r.ongoingYears[r.ongoingYears.length - 1]!;
          const conv =
            r.ongoingConvergenceYear !== null
              ? `\\text{Converges at Year } ${r.ongoingConvergenceYear}`
              : `\\text{Ongoing spread at Year } ${last.year}: \\$${last.preTaxDiff.toFixed(1)}`;
          return `g_C = ${(r.capexGrowth * 100).toFixed(0)}\\%, \\quad \\text{Depr.}_1 = \\$${r.ongoingYears[0]!.depreciation.toFixed(1)}, \\quad ${conv}`;
        }
        if (r.mode === 2) {
          const sw = r.softwareDev;
          const ic = r.capInterest;
          return `\\text{OI}_{\\text{adj}} = \\$${sw.adjustedOi.toFixed(0)}\\text{k}, \\quad \\text{P/E}_{\\text{adj}} = ${sw.adjustedPe.toFixed(1)}\\text{x}, \\quad \\text{IC}_{\\text{adj}} = ${ic.adjustedCoverage.toFixed(2)}\\text{x}`;
        }
        if (r.mode === 3) {
          const p1 = r.pocYears[0]!;
          return `\\text{Y1 \\% Complete} = ${(p1.percentComplete * 100).toFixed(0)}\\%, \\quad \\text{Y1 Rev} = \\$${p1.pocPeriodRevenue.toFixed(2)}\\text{M}, \\quad \\text{Y1 Profit} = \\$${p1.pocPeriodProfit.toFixed(2)}\\text{M}`;
        }
        const y1 = r.singleYears[0]!;
        return `\\Delta\\text{CFO}_1 = \\$${y1.cfoDelta.toFixed(0)}, \\quad \\text{Cum. NI}_{\\text{cap}} = \\$${r.cumulativeCapNi.toFixed(0)} = \\text{Cum. NI}_{\\text{exp}} = \\$${r.cumulativeExpNi.toFixed(0)}`;
      },
      linkedVars: [
        {
          varKey: 'dev',
          label: 'Dev',
          meaning: 'Current period capitalized software development cost',
          colorRole: 'accent',
        },
        {
          varKey: 'pk',
          label: 'P_K',
          meaning: 'Total long-term contract price',
          colorRole: 'accent',
        },
        {
          varKey: 'cest',
          label: 'C_est',
          meaning: 'Total estimated contract cost',
          colorRole: 'series-b',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'kpi-primary',
      label: 'Year-1 NI delta (CAP − NOW)',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.year1NiDelta,
      getDeltaLabel: (r) => ({
        text: `CAP $${r.singleYears[0]!.capNetIncome.toFixed(0)} vs NOW $${r.singleYears[0]!.expNetIncome.toFixed(0)}`,
        tone: r.year1NiDelta > 0 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'kpi-roe-delta',
      label: 'Year-1 ROE gap (CAP − NOW)',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.year1RoeDelta,
      getDeltaLabel: (r) => ({
        text: `${(r.year1CapRoe * 100).toFixed(1)}% vs ${(r.year1ExpRoe * 100).toFixed(1)}%`,
        tone: r.year1RoeDelta > 0 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'kpi-cfo-delta',
      label: 'Year-1 CFO reclassification',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.year1CfoDelta,
      getDeltaLabel: () => ({
        text: `CapEx in CFI vs CFO`,
        tone: 'neutral',
      }),
    },
    {
      id: 'kpi-context',
      label: 'Adjusted P/E (expensed dev.)',
      format: 'ratio',
      precision: 1,
      getValue: (r) => r.softwareDev.adjustedPe,
      getDeltaLabel: (r) => ({
        text: `Reported ${r.softwareDev.reportedPe.toFixed(1)}x`,
        tone: r.softwareDev.adjustedPe > r.softwareDev.reportedPe ? 'negative' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'cap-vs-now-baseline',
      label: 'Single-purchase baseline',
      tag: 'CAP vs NOW · L=3',
      params: {
        mode: 0,
        initialEquity: 1000,
        annualRevenue: 1500,
        annualOpEx: 500,
        capexCost: 900,
        usefulLife: 3,
        taxRate: 0.3,
        capexGrowth: 0,
      },
      intuitionNote:
        'Capitalizing spreads a single equipment outlay over three years, lifting Year-1 net income and ROE before reversing in Years 2 and 3 to match cumulative profit and ending cash.',
    },
    {
      id: 'ongoing-capex-growing',
      label: 'Ongoing CapEx with 10% growth',
      tag: 'Permanent boost',
      params: {
        mode: 1,
        capexCost: 300,
        usefulLife: 3,
        taxRate: 0.3,
        capexGrowth: 0.1,
      },
      intuitionNote:
        'When annual capital spending grows at 10% instead of staying flat, depreciation always lags current outlays so the capitalization earnings boost never converges to zero.',
    },
    {
      id: 'software-dev-adjustment',
      label: 'Software dev. capitalization reversal',
      tag: 'P/E 30.0x → 42.9x',
      params: {
        mode: 2,
        capDevCost: 6000,
        taxRate: 0.29,
      },
      intuitionNote:
        'Reclassifying capitalized software development back to operating expense cuts earnings, EBITDA, and CFO, revealing markedly higher valuation multiples than reported figures suggest.',
    },
    {
      id: 'poc-vs-completed-contract',
      label: 'Long-term contract timing',
      tag: '60% Y1 progress',
      params: {
        mode: 3,
        contractPrice: 10,
        estimatedCost: 7,
      },
      intuitionNote:
        'Input-based percentage-of-completion recognizes revenue smoothly as costs are incurred, whereas completed-contract defers the entire top line and profit until final delivery.',
    },
  ],
  storySteps: [
    {
      id: 'step-single-purchase',
      stepIndex: 1,
      title: 'Capitalizing inflates Year-1 income and reverses afterward',
      body: 'Spreading an asset cost across its useful life lowers Year-1 expense, pushing net income, equity, and ROE higher right away. Over Years 2 through L, however, lingering depreciation depresses earnings below the expensing peer so cumulative net income and ending cash match exactly.',
      params: {
        mode: 0,
        initialEquity: 1000,
        annualRevenue: 1500,
        annualOpEx: 500,
        capexCost: 900,
        usefulLife: 3,
        taxRate: 0.3,
      },
      highlightVarKey: 'capex',
    },
    {
      id: 'step-ongoing-convergence',
      stepIndex: 2,
      title: 'Steady ongoing CapEx converges at the useful life mark',
      body: 'Switch to Ongoing mode with zero growth to watch annual depreciation catch up to recurring capital spending exactly at Year L. Raise CapEx growth above zero and the pre-tax profit spread stays permanently positive because newer cohorts outsize older depreciation layers.',
      params: {
        mode: 1,
        capexCost: 300,
        usefulLife: 3,
        capexGrowth: 0,
      },
      highlightVarKey: 'gc',
    },
    {
      id: 'step-software-multiples',
      stepIndex: 3,
      title: 'Expensing capitalized software and interest exposes true leverage',
      body: 'When a firm capitalizes software development or interest costs, operating cash flow looks stronger and valuation multiples appear cheaper. Moving those outlays back to the income statement lowers EBIT, CFO, and interest coverage while expanding P/E, P/CFO, and EV/EBITDA.',
      params: {
        mode: 2,
        capDevCost: 6000,
        taxRate: 0.29,
      },
      highlightVarKey: 'dev',
    },
    {
      id: 'step-rev-rec-timing',
      stepIndex: 4,
      title: 'Revenue timing reshapes margins without altering total profit',
      body: 'Compare smooth percentage-of-completion recognition against the completed-contract step jump to see how cost progress determines reported profit timing. Similarly, reporting revenue gross as a principal versus net as an agent changes gross and net margin percentages even when profit dollars match.',
      params: {
        mode: 3,
        contractPrice: 10,
        estimatedCost: 7,
      },
      highlightVarKey: 'pk',
    },
  ],
  compute: (params) => computeCapVsExpense(params),
};
