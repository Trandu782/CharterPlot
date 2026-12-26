import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_REAL_OPTIONS_PARAMS,
  SCOLARCORP_REAL_OPTIONS_PARAMS,
  computeRealOptionsDecisionTree,
  type RealOptionsOutput,
  type RealOptionsParams,
} from '@/math/corporate-finance/real-options-decision-tree';

function fmtLatexCurrency(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '\\$0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(value).toFixed(decimals)}`;
}

function fmtPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'n/a';
  return `${(value * 100).toFixed(1)}%`;
}

export const realOptionsDecisionTreeDefinition: VisualizerDefinition<
  RealOptionsParams,
  RealOptionsOutput
> = {
  id: 'cf-real-options-decision-tree',
  slug: 'real-options-decision-tree',
  schemaVersion: 1,
  title: 'Real options value and two-stage decision tree',
  subtitle:
    'Map two-stage capital allocation trees, weight terminal payoffs by joint unconditional probabilities, and separate static NPV from embedded managerial flexibility.',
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
      'real options valuation',
      'abandonment and redeployment options',
      'two-stage decision tree NPV',
      'joint unconditional branch probability',
      'option cost versus option value',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'treePreset',
      label: 'Decision tree structure',
      symbolLatex: 'T',
      varKey: 'preset',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.treePreset,
      options: [
        { value: 0, label: 'Gerhardt (Ex 9)' },
        { value: 1, label: 'ScolarCorp (QS 2)' },
      ],
      group: 'Tree structure & outlay',
    },
    {
      id: 'initialOutlay',
      label: 'Initial outlay',
      symbolLatex: 'CF_0',
      varKey: 'cf0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: -1000,
      max: 0,
      step: 10,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.initialOutlay,
      group: 'Tree structure & outlay',
    },
    {
      id: 'discountRate',
      label: 'Required rate of return',
      symbolLatex: 'r',
      varKey: 'r',
      colorRole: 'series-b',
      format: 'percent',
      precision: 1,
      min: 0,
      max: 0.35,
      step: 0.005,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.discountRate,
      group: 'Tree structure & outlay',
    },
    {
      id: 'optionCost',
      label: 'Incremental option cost',
      symbolLatex: 'C_{\\text{opt}}',
      varKey: 'copt',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 200,
      step: 5,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.optionCost,
      group: 'Tree structure & outlay',
    },
    {
      id: 'probSuccess',
      label: 'Stage-1 primary probability',
      symbolLatex: 'p_{\\text{succ}}',
      varKey: 'psucc',
      colorRole: 'series-a',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 1,
      step: 0.05,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.probSuccess,
      group: 'Stage 1 (t = 1)',
    },
    {
      id: 'stage1SuccessCashFlow',
      label: 'Stage-1 primary payoff',
      symbolLatex: 'CF_{1,\\text{succ}}',
      varKey: 'cf1',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 1500,
      step: 10,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.stage1SuccessCashFlow,
      group: 'Stage 1 (t = 1)',
    },
    {
      id: 'probAltGivenFail',
      label: 'Stage-2 alt. / upgrade prob.',
      symbolLatex: 'p_{\\text{alt}\\mid\\text{fail}}',
      varKey: 'palt',
      colorRole: 'accent',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 1,
      step: 0.05,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.probAltGivenFail,
      dynamicBounds: (current) => {
        const sale = Math.max(0, Math.min(1, current.probSaleGivenFail));
        return {
          min: 0,
          max: Math.max(0, Number((1 - sale).toFixed(6))),
          reason:
            'Stage-2 conditional probabilities must stay on the simplex (p_alt + p_sale ≤ 100%).',
        };
      },
      group: 'Stage 2 embedded options (t = 2)',
    },
    {
      id: 'probSaleGivenFail',
      label: 'Stage-2 facility sale prob.',
      symbolLatex: 'p_{\\text{sale}\\mid\\text{fail}}',
      varKey: 'psale',
      colorRole: 'series-b',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 1,
      step: 0.05,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.probSaleGivenFail,
      dynamicBounds: (current) => {
        const alt = Math.max(0, Math.min(1, current.probAltGivenFail));
        return {
          min: 0,
          max: Math.max(0, Number((1 - alt).toFixed(6))),
          reason:
            'Stage-2 conditional probabilities must stay on the simplex (p_alt + p_sale ≤ 100%).',
        };
      },
      group: 'Stage 2 embedded options (t = 2)',
    },
    {
      id: 'stage2AltCashFlow',
      label: 'Stage-2 alt. / upgrade payoff',
      symbolLatex: 'CF_{2,\\text{alt}}',
      varKey: 'cf2alt',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 1200,
      step: 10,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.stage2AltCashFlow,
      group: 'Stage 2 embedded options (t = 2)',
    },
    {
      id: 'stage2SaleCashFlow',
      label: 'Stage-2 facility sale payoff',
      symbolLatex: 'CF_{2,\\text{sale}}',
      varKey: 'cf2sale',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 1200,
      step: 10,
      defaultValue: DEFAULT_REAL_OPTIONS_PARAMS.stage2SaleCashFlow,
      group: 'Stage 2 embedded options (t = 2)',
    },
  ],
  formulas: [
    {
      id: 'real-options-npv-bridge',
      title: 'Project NPV with real options (Equation 4)',
      symbolicLatex:
        '\\text{Project NPV} = \\text{NPV}_{\\text{no opt}} - \\htmlData{var=copt}{C_{\\text{opt}}} + \\text{Option value}, \\quad \\text{NPV}_{\\text{no opt}} = \\htmlData{var=cf0}{CF_0} + \\frac{\\htmlData{var=psucc}{p_{\\text{succ}}}\\cdot\\htmlData{var=cf1}{CF_{1,\\text{succ}}}}{1 + \\htmlData{var=r}{r}}',
      substitutedLatex: (_params, out) => {
        const staticStr = fmtLatexCurrency(out.npvWithoutOptions, 2);
        const costStr = fmtLatexCurrency(out.optionCost, 2);
        const optStr = fmtLatexCurrency(out.optionValue, 2);
        const totalStr = fmtLatexCurrency(out.projectNpv, 2);
        const cf0Str = fmtLatexCurrency(out.initialOutlay, 0);
        const pSuccStr = out.probSuccess.toFixed(2);
        const cf1Str = fmtLatexCurrency(out.stage1SuccessCashFlow, 0);
        const rStr = (1 + out.discountRate).toFixed(3);
        return `\\text{Project NPV} = ${staticStr} - ${costStr} + ${optStr} = ${totalStr} \\quad \\left(\\text{NPV}_{\\text{no opt}} = ${cf0Str} + \\frac{${pSuccStr}\\times ${cf1Str}}{${rStr}}\\right)`;
      },
      linkedVars: [
        {
          varKey: 'cf0',
          label: 'CF_0',
          meaning: 'Initial project outlay',
          colorRole: 'neutral',
        },
        {
          varKey: 'r',
          label: 'r',
          meaning: 'Required rate of return',
          colorRole: 'series-b',
        },
        {
          varKey: 'psucc',
          label: 'p_succ',
          meaning: 'Stage-1 primary probability',
          colorRole: 'series-a',
        },
        {
          varKey: 'cf1',
          label: 'CF_{1,succ}',
          meaning: 'Stage-1 primary payoff',
          colorRole: 'series-a',
        },
        {
          varKey: 'copt',
          label: 'C_opt',
          meaning: 'Incremental option cost',
          colorRole: 'series-b',
        },
      ],
    },
    {
      id: 'two-stage-tree-pv',
      title: 'Two-stage conditional option branch PV',
      symbolicLatex:
        '\\text{Option value} = (1 - \\htmlData{var=psucc}{p_{\\text{succ}}})\\left[\\frac{CF_{1,\\text{cont}}}{1 + \\htmlData{var=r}{r}} + \\frac{\\htmlData{var=palt}{p_{\\text{alt}\\mid\\text{fail}}}\\htmlData{var=cf2alt}{CF_{2,\\text{alt}}} + \\htmlData{var=psale}{p_{\\text{sale}\\mid\\text{fail}}}\\htmlData{var=cf2sale}{CF_{2,\\text{sale}}} + p_{\\text{rem}\\mid\\text{fail}}CF_{2,\\text{rem}}}{(1 + \\htmlData{var=r}{r})^2}\\right]',
      substitutedLatex: (_params, out) => {
        const pFail = out.probFail.toFixed(2);
        const d1 = (1 + out.discountRate).toFixed(3);
        const pAlt = out.probAltGivenFail.toFixed(2);
        const cfAlt = fmtLatexCurrency(out.stage2AltCashFlow, 0);
        const pSale = out.probSaleGivenFail.toFixed(2);
        const cfSale = fmtLatexCurrency(out.stage2SaleCashFlow, 0);
        const pRem = out.probAbandonGivenFail.toFixed(2);
        const cfRem = fmtLatexCurrency(out.stage2ResidualCashFlow, 0);
        const optVal = fmtLatexCurrency(out.optionValue, 2);
        const contTerm =
          Math.abs(out.stage1ContinueCashFlow) > 1e-9
            ? `\\frac{${fmtLatexCurrency(out.stage1ContinueCashFlow, 0)}}{${d1}} + `
            : '';
        return `\\text{Option value} = ${pFail}\\left[${contTerm}\\frac{${pAlt}(${cfAlt}) + ${pSale}(${cfSale}) + ${pRem}(${cfRem})}{${d1}^2}\\right] = ${optVal}`;
      },
      linkedVars: [
        {
          varKey: 'palt',
          label: 'p_alt|fail',
          meaning: 'Conditional alt./upgrade probability',
          colorRole: 'accent',
        },
        {
          varKey: 'cf2alt',
          label: 'CF_{2,alt}',
          meaning: 'Stage-2 alt./upgrade payoff',
          colorRole: 'accent',
        },
        {
          varKey: 'psale',
          label: 'p_sale|fail',
          meaning: 'Conditional facility sale probability',
          colorRole: 'series-b',
        },
        {
          varKey: 'cf2sale',
          label: 'CF_{2,sale}',
          meaning: 'Stage-2 facility sale payoff',
          colorRole: 'series-b',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'project-npv',
      label: 'Project NPV (with options)',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.projectNpv,
      getDeltaLabel: (out) => {
        if (out.optionsFlipDecision && out.decisionWithOptions === 'accept') {
          return { text: 'Accept · Options flip decision', tone: 'positive' };
        }
        if (out.optionsFlipDecision && out.decisionWithOptions === 'reject') {
          return { text: 'Reject · Option cost drags below zero', tone: 'negative' };
        }
        return out.decisionWithOptions === 'accept'
          ? { text: 'Accept · Positive NPV', tone: 'positive' }
          : { text: 'Reject · Negative NPV', tone: 'negative' };
      },
    },
    {
      id: 'static-npv',
      label: 'Static NPV (no options)',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.npvWithoutOptions,
      getDeltaLabel: (out) => ({
        text: `Static breakeven p* = ${fmtPct(out.breakevenProbWithoutOptions)}`,
        tone: out.decisionWithoutOptions === 'accept' ? 'positive' : 'negative',
      }),
    },
    {
      id: 'option-value',
      label: 'Implied option value',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.optionValue,
      getDeltaLabel: (out) => ({
        text: `Continuation branch weight ${(out.probFail * 100).toFixed(0)}%`,
        tone: out.optionValue > 0 ? 'positive' : out.optionValue < 0 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'net-option-lift',
      label: 'Net option lift (Value − Cost)',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.netOptionLift,
      getDeltaLabel: (out) => ({
        text: `Cost $${out.optionCost.toFixed(0)} · Option p* = ${fmtPct(out.breakevenProbWithOptions)}`,
        tone:
          out.netOptionLift > 0
            ? 'positive'
            : out.netOptionLift < 0
              ? 'negative'
              : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'gerhardt-ex9',
      label: 'Gerhardt abandonment (Ex 9)',
      tag: 'NPV +$8.26',
      params: { ...DEFAULT_REAL_OPTIONS_PARAMS },
      intuitionNote:
        'Static launch evaluation shows -$90.91 and signals rejection, yet $99.17 of redeployment and facility-sale optionality turns total Project NPV positive at +$8.26.',
    },
    {
      id: 'scolarcorp-qs2',
      label: 'ScolarCorp upgrade tree (QS 2)',
      tag: 'NPV +$6.55',
      params: { ...SCOLARCORP_REAL_OPTIONS_PARAMS },
      intuitionNote:
        'A $30 upfront research outlay unlocks either immediate plant sale ($90) or a -$55 staged upgrade whose upside pushes probability-weighted Project NPV to +$6.55.',
    },
    {
      id: 'costly-timing-option',
      label: 'Costly timing option (C_opt)',
      tag: 'C_opt $45',
      params: {
        ...DEFAULT_REAL_OPTIONS_PARAMS,
        probSuccess: 0.65,
        optionCost: 45,
      },
      intuitionNote:
        'Even when embedded flexibility adds $86.78 of gross option value, paying $45 upfront reduces net lift to $41.78 and leaves Project NPV below zero at -$15.04.',
    },
    {
      id: 'high-discount-stress',
      label: 'High-discount rate stress',
      tag: 'r = 22.0%',
      params: {
        ...DEFAULT_REAL_OPTIONS_PARAMS,
        discountRate: 0.22,
      },
      intuitionNote:
        'Raising the hurdle rate to 22% compounds heavily against Year-2 option cash flows via (1 + r)^2, compressing option value to $80.62 and tipping Project NPV to -$50.52.',
    },
  ],
  storySteps: [
    {
      id: 'step-static-blindspot',
      stepIndex: 1,
      title: 'Static NPV ignores managerial flexibility after Year 1',
      body: 'Under Gerhardt defaults, a 60% launch success chance earning $750 at a 10% hurdle delivers -$90.91 without options. Any static capital budgeting screen rejects the project because it prices a 40% failure outcome as a total write-off.',
      params: { ...DEFAULT_REAL_OPTIONS_PARAMS },
      highlightVarKey: 'psucc',
    },
    {
      id: 'step-downside-redeploy',
      stepIndex: 2,
      title: 'Conditional Year-2 redeployment adds $99.17 of option value',
      body: 'If launch fails (40% probability), management can pivot to an alternative product (30% conditional, 12% joint) or sell the facility (30% conditional, 12% joint). Discounting both expected Year-2 recoveries at (1.10)^2 lifts total Project NPV to +$8.26.',
      params: { ...DEFAULT_REAL_OPTIONS_PARAMS },
      highlightVarKey: 'palt',
    },
    {
      id: 'step-option-cost-drag',
      stepIndex: 3,
      title: 'Flexibility only creates wealth when option value exceeds cost',
      body: 'Equation (4) deducts explicit option cost before adding gross option value. Adding a $45 upfront flexibility fee trims net lift enough to push a 65%-success project back into negative NPV territory, illustrating why managers must price flexibility carefully.',
      params: {
        ...DEFAULT_REAL_OPTIONS_PARAMS,
        probSuccess: 0.65,
        optionCost: 45,
      },
      highlightVarKey: 'copt',
    },
    {
      id: 'step-staged-upgrade',
      stepIndex: 4,
      title: 'Staged research outlays unlock asymmetric follow-on upgrades',
      body: 'In the ScolarCorp decision tree, spending $30 today buys information before committing -$55 to a facility upgrade. Weighting all four terminal paths by their joint unconditional probabilities (30%, 35%, 7%, and 28%) yields +$6.55 at 7.5%.',
      params: { ...SCOLARCORP_REAL_OPTIONS_PARAMS },
      highlightVarKey: 'cf0',
    },
    {
      id: 'step-discount-erosion',
      stepIndex: 5,
      title: 'Higher hurdle rates penalize Year-2 optionality quadratically',
      body: 'Because embedded redeployment payoffs arrive a full period later than Year-1 launch proceeds, pushing the required return to 22% erodes option value faster than static inflows. Switch to the Heatmap view to inspect how the zero-NPV frontier shifts across (p_succ, r).',
      params: {
        ...DEFAULT_REAL_OPTIONS_PARAMS,
        discountRate: 0.22,
      },
      highlightVarKey: 'r',
    },
  ],
  compute: (params) => computeRealOptionsDecisionTree(params),
};
