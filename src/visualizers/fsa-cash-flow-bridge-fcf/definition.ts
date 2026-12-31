import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
  computeCashFlowBridge,
  type CashFlowBridgeParams,
  type CashFlowBridgeResult,
} from '@/math/fsa/cash-flow-bridge-fcf';

function fmtDollar(v: number): string {
  const rounded = Math.round(v);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-\\$${abs}` : `\\$${abs}`;
}

export const cashFlowBridgeFcfDefinition: VisualizerDefinition<
  CashFlowBridgeParams,
  CashFlowBridgeResult
> = {
  id: 'fsa-cash-flow-bridge-fcf',
  slug: 'cash-flow-bridge-fcf',
  schemaVersion: 1,
  title: 'Cash flow bridge, FCFF/FCFE, and coverage ratios',
  subtitle:
    'Trace how net income reconciles to operating cash flow under both direct and indirect methods, flows into FCFF and FCFE, and shifts across US GAAP and IFRS interest classification.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      { number: 4, title: 'Analyzing Statements of Cash Flows I' },
      { number: 5, title: 'Analyzing Statements of Cash Flows II' },
    ],
    losKeywords: [
      'direct and indirect cash flow methods',
      'free cash flow to the firm',
      'free cash flow to equity',
      'common-size cash flow statement',
      'cash flow coverage ratios',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'viewMode',
      label: 'Analysis view',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.viewMode,
      options: [
        { value: 0, label: 'Waterfall' },
        { value: 1, label: 'Direct vs Indirect' },
        { value: 2, label: 'Ratios & %' },
      ],
      group: 'View & standard',
    },
    {
      id: 'ifrsInterestInCff',
      label: 'Interest paid classification',
      symbolLatex: '\\text{Std}',
      varKey: 'std',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.ifrsInterestInCff,
      options: [
        { value: 0, label: 'US GAAP (CFO)' },
        { value: 1, label: 'IFRS (CFF)' },
      ],
      group: 'View & standard',
    },
    {
      id: 'revenue',
      label: 'Net revenue',
      symbolLatex: '\\text{Rev}',
      varKey: 'rev',
      colorRole: 'neutral',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: 10000,
      max: 40000,
      step: 100,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.revenue,
      group: 'Income & non-cash',
    },
    {
      id: 'cogs',
      label: 'Cost of goods sold',
      symbolLatex: '\\text{COGS}',
      varKey: 'cogs',
      colorRole: 'neutral',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: 4000,
      max: 25000,
      step: 100,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cogs,
      group: 'Income & non-cash',
    },
    {
      id: 'depreciation',
      label: 'Depreciation expense',
      symbolLatex: 'D',
      varKey: 'depr',
      colorRole: 'series-a',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 4000,
      step: 20,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.depreciation,
      group: 'Income & non-cash',
    },
    {
      id: 'gainOnSale',
      label: 'Gain (loss) on PP&E sale',
      symbolLatex: 'G',
      varKey: 'gain',
      colorRole: 'series-b',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: -1000,
      max: 1500,
      step: 10,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.gainOnSale,
      group: 'Income & non-cash',
    },
    {
      id: 'taxRate',
      label: 'Effective tax rate',
      symbolLatex: 't',
      varKey: 'tax',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.taxRate,
      group: 'Income & non-cash',
    },
    {
      id: 'deltaAR',
      label: 'Change in accounts receivable',
      symbolLatex: '\\Delta\\text{AR}',
      varKey: 'dar',
      colorRole: 'series-b',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: -2000,
      max: 2500,
      step: 10,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaAR,
      group: 'Working capital',
    },
    {
      id: 'deltaInventory',
      label: 'Change in inventory',
      symbolLatex: '\\Delta\\text{Inv}',
      varKey: 'dinv',
      colorRole: 'series-b',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: -2000,
      max: 2500,
      step: 10,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaInventory,
      group: 'Working capital',
    },
    {
      id: 'deltaAP',
      label: 'Change in accounts payable',
      symbolLatex: '\\Delta\\text{AP}',
      varKey: 'dap',
      colorRole: 'series-a',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: -2000,
      max: 3000,
      step: 10,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.deltaAP,
      group: 'Working capital',
    },
    {
      id: 'netCapex',
      label: 'Net capital expenditure',
      symbolLatex: '\\text{FCInv}',
      varKey: 'fcinv',
      colorRole: 'series-b',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 5000,
      step: 10,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.netCapex,
      group: 'Capital & financing',
    },
    {
      id: 'cashInterestPaid',
      label: 'Cash interest paid',
      symbolLatex: '\\text{Int}',
      varKey: 'int',
      colorRole: 'accent',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 2000,
      step: 10,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.cashInterestPaid,
      group: 'Capital & financing',
    },
    {
      id: 'netBorrowing',
      label: 'Net borrowing (repayment)',
      symbolLatex: '\\Delta D',
      varKey: 'debt',
      colorRole: 'neutral',
      unit: 'USD',
      format: 'currency',
      precision: 0,
      min: -3000,
      max: 3000,
      step: 25,
      defaultValue: DEFAULT_CASH_FLOW_BRIDGE_PARAMS.netBorrowing,
      group: 'Capital & financing',
    },
  ],
  formulas: [
    {
      id: 'fcff-fcfe-identity',
      title: 'Free cash flow to firm (FCFF) and equity (FCFE)',
      symbolicLatex:
        '\\begin{aligned} \\text{FCFF} &= \\htmlData{var=cfo}{\\text{CFO}} + \\htmlData{var=int}{\\text{Int}}(1 - \\htmlData{var=tax}{t}) - \\htmlData{var=fcinv}{\\text{FCInv}} \\\\[4pt] \\text{FCFE} &= \\htmlData{var=cfo}{\\text{CFO}} - \\htmlData{var=fcinv}{\\text{FCInv}} + \\htmlData{var=debt}{\\Delta D} \\end{aligned}',
      substitutedLatex: (p, c) => {
        const fcffTerm = c.isIfrsInterestInCff
          ? `- ${fmtDollar(Math.abs(c.fcf.interestTaxAdjustment))}`
          : `+ ${fmtDollar(p.cashInterestPaid)}\\cdot(1 - ${(p.taxRate * 100).toFixed(0)}\\%)`;
        const fcfeIntTerm = c.isIfrsInterestInCff
          ? `- ${fmtDollar(p.cashInterestPaid)}`
          : '';
        const debtSign = p.netBorrowing < 0 ? '-' : '+';
        const debtAbs = fmtDollar(Math.abs(p.netBorrowing));
        return `\\begin{aligned} \\text{FCFF} &= ${fmtDollar(c.indirect.cfoReported)} ${fcffTerm} - ${fmtDollar(p.netCapex)} = ${fmtDollar(c.fcf.fcffFromCfo)} \\\\[4pt] \\text{FCFE} &= ${fmtDollar(c.indirect.cfoReported)} ${fcfeIntTerm} - ${fmtDollar(p.netCapex)} ${debtSign} ${debtAbs} = ${fmtDollar(c.fcf.fcfe)} \\end{aligned}`;
      },
      linkedVars: [
        { varKey: 'cfo', label: 'CFO', meaning: 'Operating cash flow', colorRole: 'accent' },
        { varKey: 'int', label: 'Int', meaning: 'Cash interest paid', colorRole: 'accent' },
        { varKey: 'tax', label: 't', meaning: 'Tax rate', colorRole: 'neutral' },
        { varKey: 'fcinv', label: 'FCInv', meaning: 'Net CapEx', colorRole: 'series-b' },
        { varKey: 'debt', label: 'ΔD', meaning: 'Net borrowing', colorRole: 'neutral' },
      ],
    },
    {
      id: 'indirect-cfo-bridge',
      title: 'Indirect operating cash flow reconciliation',
      symbolicLatex:
        '\\text{CFO} = \\text{NI} + \\htmlData{var=depr}{D} - \\htmlData{var=gain}{G} - \\htmlData{var=dar}{\\Delta\\text{AR}} - \\htmlData{var=dinv}{\\Delta\\text{Inv}} + \\htmlData{var=dap}{\\Delta\\text{AP}} + \\text{Other }\\Delta\\text{WC}',
      substitutedLatex: (p, c) => {
        const otherWc =
          c.indirect.deltaPrepaidAdjustment +
          c.indirect.deltaSalaryPayableAdjustment +
          c.indirect.deltaInterestPayableAdjustment +
          c.indirect.deltaTaxPayableAdjustment +
          c.indirect.deltaOtherAccruedAdjustment;
        const ifrsTerm = c.isIfrsInterestInCff ? ` + ${fmtDollar(p.cashInterestPaid)}` : '';
        return `\\text{CFO} = ${fmtDollar(c.netIncome)} + ${fmtDollar(p.depreciation)} - ${fmtDollar(p.gainOnSale)} - ${fmtDollar(p.deltaAR)} - ${fmtDollar(p.deltaInventory)} + ${fmtDollar(p.deltaAP)} + ${fmtDollar(otherWc)}${ifrsTerm} = ${fmtDollar(c.indirect.cfoReported)}`;
      },
      linkedVars: [
        { varKey: 'depr', label: 'D', meaning: 'Depreciation add-back', colorRole: 'series-a' },
        { varKey: 'gain', label: 'G', meaning: 'Non-op. gain reversal', colorRole: 'series-b' },
        { varKey: 'dap', label: 'ΔAP', meaning: 'Payables expansion', colorRole: 'series-a' },
      ],
    },
  ],
  kpis: [
    {
      id: 'cfo',
      label: 'Operating cash flow (CFO)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.indirect.cfoReported,
      getDeltaLabel: (c) => ({
        text: c.isIfrsInterestInCff
          ? `IFRS (incl. +$${Math.round(c.params.cashInterestPaid)} from CFF)`
          : `${(c.commonSize.cfoPct * 100).toFixed(2)}% of revenue`,
        tone: c.indirect.cfoReported >= 0 ? 'positive' : 'negative',
      }),
    },
    {
      id: 'fcff',
      label: 'Free cash flow to firm (FCFF)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.fcf.fcffFromCfo,
      getDeltaLabel: (c) => ({
        text: c.isIfrsInterestInCff ? 'Invariant vs US GAAP' : 'Available to debt & equity',
        tone: c.fcf.fcffFromCfo >= 0 ? 'positive' : 'negative',
      }),
    },
    {
      id: 'fcfe',
      label: 'Free cash flow to equity (FCFE)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.fcf.fcfe,
      getDeltaLabel: (c) => ({
        text: `After net borrowing of $${Math.round(c.params.netBorrowing)}`,
        tone: c.fcf.fcfe >= 0 ? 'neutral' : 'negative',
      }),
    },
    {
      id: 'cfo-ni',
      label: 'Cash quality (CFO / NI)',
      format: 'ratio',
      precision: 2,
      getValue: (c) => c.ratios.cfoToNi,
      getDeltaLabel: (c) => ({
        text:
          c.qualityStatus === 'strong'
            ? 'Healthy cash conversion'
            : c.qualityStatus === 'ap-stretched'
              ? 'AP stretching flag'
              : c.qualityStatus === 'weak'
                ? 'Weak accrual quality'
                : 'Watch working capital',
        tone:
          c.qualityStatus === 'strong'
            ? 'positive'
            : c.qualityStatus === 'acceptable'
              ? 'neutral'
              : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'acme-2018',
      label: 'Acme 2018 base',
      tag: 'US GAAP',
      params: { ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS },
      intuitionNote:
        'Baseline reconciliation where direct receipts less payments and the indirect bridge both land at $2,606, with healthy 1.18x cash conversion.',
    },
    {
      id: 'ifrs-interest-cff',
      label: 'IFRS interest in CFF',
      tag: 'Classification',
      params: { ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS, ifrsInterestInCff: 1 },
      intuitionNote:
        'Reclassifying cash interest paid from CFO to CFF lifts reported CFO and CFO/NI immediately, yet FCFF, FCFE, and interest coverage remain identical.',
    },
    {
      id: 'ap-stretching',
      label: 'AP stretching flag',
      tag: 'Quality risk',
      params: { ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS, deltaAP: 1800, viewMode: 0 },
      intuitionNote:
        'Delaying supplier payments generates a one-time surge in CFO and FCFF without changing net income, masking weaker sustainable cash generation.',
    },
    {
      id: 'accrual-warning',
      label: 'Working capital drain',
      tag: 'CFO/NI < 1',
      params: {
        ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
        deltaAR: 1500,
        deltaInventory: 1200,
        deltaAP: -200,
        viewMode: 2,
      },
      intuitionNote:
        'Rapid receivables and inventory buildup alongside shrinking payables pushes CFO sharply below net income, signaling fragile earnings quality.',
    },
  ],
  storySteps: [
    {
      id: 'step-waterfall',
      stepIndex: 1,
      title: 'Accrual earnings bridge into firm and equity cash flows',
      body: 'Start at net income, add back non-cash depreciation, remove non-operating gains, and adjust for working capital shifts to reach CFO. From there, add after-tax interest and deduct net CapEx for FCFF, then account for debt cash flows to reach FCFE.',
      params: { ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS, viewMode: 0 },
      highlightVarKey: 'fcinv',
    },
    {
      id: 'step-parity',
      stepIndex: 2,
      title: 'Direct and indirect methods converge to the exact dollar',
      body: 'Whether you sum customer collections less cash paid to suppliers, employees, taxes, and interest, or adjust net income for accruals, both columns arrive at identical operating cash flow.',
      params: { ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS, viewMode: 1 },
      highlightVarKey: 'cfo',
    },
    {
      id: 'step-ifrs',
      stepIndex: 3,
      title: 'Interest classification shifts CFO but never changes FCFF',
      body: 'Moving cash interest paid into financing cash flows under IFRS raises reported CFO and the CFO-to-NI ratio. Deducting the interest tax shield from IFRS CFO leaves FCFF unchanged because underlying economics did not move.',
      params: { ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS, ifrsInterestInCff: 1, viewMode: 0 },
      highlightVarKey: 'int',
    },
    {
      id: 'step-quality',
      stepIndex: 4,
      title: 'Common-size shares and CFO/NI test earnings durability',
      body: 'Dividing each cash flow section by accrual net revenue reveals how much top-line activity turns into cash. A CFO/NI ratio falling below 1.0x or propped up by surging payables warns analysts to scrutinize working capital.',
      params: {
        ...DEFAULT_CASH_FLOW_BRIDGE_PARAMS,
        deltaAR: 1500,
        deltaInventory: 1200,
        deltaAP: -200,
        viewMode: 2,
      },
      highlightVarKey: 'dap',
    },
  ],
  compute: (params) => computeCashFlowBridge(params),
};
