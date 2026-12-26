import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_NPV_IRR_PARAMS,
  computeNpvIrrCapitalAllocation,
  type NpvIrrCapitalAllocationOutput,
  type NpvIrrCapitalAllocationParams,
} from '@/math/corporate-finance/npv-irr-capital-allocation';

function fmtSignedCurrency(value: number, precision = 2): string {
  if (!Number.isFinite(value)) return '0.00';
  const sign = value < 0 ? '-' : '+';
  return `${sign}\\$${Math.abs(value).toFixed(precision)}`;
}

function fmtPlainCurrency(value: number, precision = 2): string {
  if (!Number.isFinite(value)) return '0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(value).toFixed(precision)}`;
}

function fmtTermCf(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.abs(value - Math.round(value)) < 0.05
    ? Math.round(value).toFixed(0)
    : value.toFixed(1);
}

function fmtTimeExp(t: number): string {
  if (!Number.isFinite(t)) return '0';
  return Math.abs(t - Math.round(t)) < 1e-6
    ? Math.round(t).toFixed(0)
    : Number(t.toFixed(2)).toString();
}

function fmtPct(rate: number, precision = 2): string {
  if (!Number.isFinite(rate)) return '0.00\\%';
  return `${(rate * 100).toFixed(precision)}\\%`;
}

function buildSubstitutedNpvLatex(out: NpvIrrCapitalAllocationOutput): string {
  const rows = out.schedule;
  if (rows.length === 0) {
    return '\\text{NPV} = \\$0.00';
  }

  const rStr = out.discountRate.toFixed(3).replace(/0$/, '');
  const formatTerm = (item: { t: number; cf: number }, isFirst: boolean): string => {
    const absCf = Math.abs(item.cf);
    const cfStr = fmtTermCf(absCf);
    const sign = item.cf < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
    if (Math.abs(item.t) <= 1e-9) {
      return `${sign}${cfStr}`;
    }
    return `${sign}\\frac{${cfStr}}{(1 + ${rStr})^{${fmtTimeExp(item.t)}}}`;
  };

  let expr = '';
  if (rows.length <= 4) {
    expr = rows.map((row, idx) => formatTerm(row, idx === 0)).join('');
  } else {
    const head = rows.slice(0, 2).map((row, idx) => formatTerm(row, idx === 0)).join('');
    const last = rows[rows.length - 1];
    const tail = last ? formatTerm(last, false) : '';
    expr = `${head} + \\dots ${tail}`;
  }

  const label = out.usesFractionalTiming ? '\\text{XNPV}' : '\\text{NPV}';
  return `${label} = ${expr} = ${fmtSignedCurrency(out.npv, 2)}`;
}

function buildSubstitutedIrrLatex(out: NpvIrrCapitalAllocationOutput): string {
  const irrLabel = out.usesFractionalTiming ? '\\text{XIRR}' : '\\text{IRR}';

  if (out.scenarioMode === 2) {
    const irrAStr =
      out.primaryIrr !== null ? fmtPct(out.primaryIrr, 2) : '\\text{none}';
    const irrBStr =
      out.primaryIrrB !== null ? fmtPct(out.primaryIrrB, 2) : '\\text{none}';
    if (out.primaryCrossoverRate !== null && out.crossoverNpv !== null) {
      return `\\text{IRR}_A = ${irrAStr}, \\quad \\text{IRR}_B = ${irrBStr}, \\quad r^* = ${fmtPct(out.primaryCrossoverRate, 2)} \\;(\\text{NPV} = ${fmtPlainCurrency(out.crossoverNpv, 2)})`;
    }
    return `\\text{IRR}_A = ${irrAStr}, \\quad \\text{IRR}_B = ${irrBStr}, \\quad r^* = \\text{none}`;
  }

  if (out.positiveIrrs.length >= 2) {
    const rootsList = out.positiveIrrs
      .slice(0, 3)
      .map((root, idx) => `\\text{IRR}_${idx + 1} = ${fmtPct(root, 2)}`)
      .join(', \\quad ');
    return `\\text{Sign flips} = ${out.signChanges} \\;\\Rightarrow\\; ${rootsList}`;
  }

  if (out.primaryIrr === null) {
    return `${irrLabel} = \\text{no real root in }[-95\\%, 500\\%], \\quad \\text{NPV}(r) = ${fmtSignedCurrency(out.npv, 2)}`;
  }

  const cmp = out.primaryIrr >= out.discountRate - 1e-9 ? '\\ge' : '<';
  const verdict = out.decision === 'accept' ? '\\text{Accept}' : '\\text{Reject}';
  return `${irrLabel} = ${fmtPct(out.primaryIrr, 2)} \\;${cmp}\\; r = ${fmtPct(out.discountRate, 1)} \\;\\Rightarrow\\; ${verdict}`;
}

export const npvIrrCapitalAllocationDefinition: VisualizerDefinition<
  NpvIrrCapitalAllocationParams,
  NpvIrrCapitalAllocationOutput
> = {
  id: 'cf-npv-irr-capital-allocation',
  slug: 'npv-irr-capital-allocation',
  schemaVersion: 1,
  title: 'NPV, IRR, crossover rate and multiple-IRR lab',
  subtitle:
    'Evaluate project NPV profiles, fractional XNPV/XIRR timing, multiple real IRRs under sign reversals, and mutually exclusive crossover conflicts.',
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
      'Net present value (NPV) and XNPV',
      'Internal rate of return (IRR) and XIRR',
      'Multiple IRRs under unconventional cash flows',
      'Mutually exclusive project crossover rate',
      'After-tax cash flow discounting and delay sensitivity',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'scenarioMode',
      label: 'Capital allocation regime',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.scenarioMode,
      options: [
        { value: 0, label: 'Conventional' },
        { value: 1, label: 'Multi-IRR' },
        { value: 2, label: 'Crossover' },
        { value: 3, label: 'XNPV/XIRR' },
      ],
      group: 'Capital allocation regime',
    },
    {
      id: 'discountRate',
      label: 'Required return (hurdle)',
      symbolLatex: 'r',
      varKey: 'r',
      colorRole: 'accent',
      format: 'percent',
      precision: 1,
      min: 0,
      max: 2.5,
      step: 0.005,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.discountRate,
      unit: '%',
      dynamicBounds: (current) => ({
        max: Math.round(current.scenarioMode) === 1 ? 2.5 : 0.4,
      }),
      group: 'Discounting & timing',
    },
    {
      id: 'delayShift',
      label: 'Cash-flow delay shift',
      symbolLatex: '\\Delta t',
      varKey: 'delay',
      colorRole: 'series-b',
      format: 'years',
      precision: 2,
      min: 0,
      max: 2.0,
      step: 0.25,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.delayShift,
      unit: 'yrs',
      group: 'Discounting & timing',
    },
    {
      id: 'taxRate',
      label: 'Corporate tax rate',
      symbolLatex: 't_c',
      varKey: 'tax',
      colorRole: 'neutral',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.taxRate,
      unit: '%',
      group: 'Discounting & timing',
    },
    {
      id: 'cf0',
      label: 'Initial outlay (CF₀)',
      symbolLatex: 'CF_0',
      varKey: 'cf0',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: -100,
      max: 0,
      step: 1,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.cf0,
      group: 'Cash flow schedule',
    },
    {
      id: 'cf1',
      label: 'Year 1 cash flow (CF₁)',
      symbolLatex: 'CF_1',
      varKey: 'cf1',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: -100,
      max: 100,
      step: 1,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.cf1,
      group: 'Cash flow schedule',
    },
    {
      id: 'cf2',
      label: 'Year 2 cash flow (CF₂)',
      symbolLatex: 'CF_2',
      varKey: 'cf2',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: -100,
      max: 100,
      step: 1,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.cf2,
      group: 'Cash flow schedule',
    },
    {
      id: 'cf3',
      label: 'Year 3 cash flow (CF₃)',
      symbolLatex: 'CF_3',
      varKey: 'cf3',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: -100,
      max: 100,
      step: 1,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.cf3,
      group: 'Cash flow schedule',
    },
    {
      id: 'cf4',
      label: 'Year 4 cash flow (CF₄)',
      symbolLatex: 'CF_4',
      varKey: 'cf4',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: -100,
      max: 100,
      step: 1,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.cf4,
      group: 'Cash flow schedule',
    },
    {
      id: 'cf5',
      label: 'Year 5 cash flow (CF₅)',
      symbolLatex: 'CF_5',
      varKey: 'cf5',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: -100,
      max: 100,
      step: 1,
      defaultValue: DEFAULT_NPV_IRR_PARAMS.cf5,
      group: 'Cash flow schedule',
    },
  ],
  formulas: [
    {
      id: 'npv-after-tax-timing',
      title: 'Net present value with after-tax and delay timing adjustment',
      symbolicLatex:
        '\\text{NPV} = \\htmlData{var=cf0}{CF_0} + \\sum_{k=1}^{T} \\frac{\\htmlData{var=cf1}{CF_k}\\,(1 - \\htmlData{var=tax}{t_c})}{(1 + \\htmlData{var=r}{r})^{\\,t_k + \\htmlData{var=delay}{\\Delta t}}}',
      substitutedLatex: (_params, out) => buildSubstitutedNpvLatex(out),
      linkedVars: [
        {
          varKey: 'cf0',
          label: 'CF₀',
          meaning: 'Initial capital outlay',
          colorRole: 'accent',
        },
        {
          varKey: 'cf1',
          label: 'CF_k',
          meaning: 'Future project cash flows',
          colorRole: 'series-a',
        },
        {
          varKey: 'r',
          label: 'r',
          meaning: 'Required return (hurdle rate)',
          colorRole: 'accent',
        },
        {
          varKey: 'delay',
          label: 'Δt',
          meaning: 'Uniform inflow delay shift',
          colorRole: 'series-b',
        },
        {
          varKey: 'tax',
          label: 't_c',
          meaning: 'Marginal corporate tax rate',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'irr-crossover-condition',
      title: 'Internal rate of return and mutually exclusive crossover identity',
      symbolicLatex:
        '\\sum_{k=0}^{T} \\frac{CF_k}{(1 + \\text{IRR})^{\\,t_k + \\htmlData{var=delay}{\\Delta t}}} = 0, \\qquad \\text{NPV}_A(r^*) = \\text{NPV}_B(r^*)',
      substitutedLatex: (_params, out) => buildSubstitutedIrrLatex(out),
      linkedVars: [
        {
          varKey: 'r',
          label: 'r',
          meaning: 'Discount rate compared against IRR',
          colorRole: 'accent',
        },
        {
          varKey: 'delay',
          label: 'Δt',
          meaning: 'Delay shift compressing IRR',
          colorRole: 'series-b',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'project-npv',
      label: 'Net present value (NPV)',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.npv,
      getDeltaLabel: (out) => {
        if (out.scenarioMode === 2 && out.npvB !== null) {
          const winnerText =
            out.preferredProject === 'B'
              ? `Project B leads ($${out.npvB.toFixed(2)})`
              : out.preferredProject === 'A'
                ? `Project A leads (B: $${out.npvB.toFixed(2)})`
                : out.preferredProject === 'tie'
                  ? `Tied with B ($${out.npvB.toFixed(2)})`
                  : `Both negative (B: $${out.npvB.toFixed(2)})`;
          return {
            text: winnerText,
            tone: out.preferredProject === 'neither' ? 'negative' : 'positive',
          };
        }

        if (out.delayShift > 1e-6) {
          const sign = out.npvDeltaFromDelay >= 0 ? '+' : '-';
          return {
            text: `${out.decision === 'accept' ? 'Accept' : 'Reject'} · ${sign}$${Math.abs(out.npvDeltaFromDelay).toFixed(2)} vs unshifted`,
            tone: out.decision === 'accept' ? 'positive' : 'negative',
          };
        }

        return {
          text:
            out.decision === 'accept'
              ? 'Accept · Creates shareholder value'
              : 'Reject · Destroys shareholder value',
          tone: out.decision === 'accept' ? 'positive' : 'negative',
        };
      },
    },
    {
      id: 'primary-irr',
      label: 'Internal rate of return (IRR)',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.primaryIrr ?? Number.NaN,
      getDeltaLabel: (out) => {
        if (out.positiveIrrs.length >= 2) {
          const roots = out.positiveIrrs
            .slice(0, 3)
            .map((r) => `${(r * 100).toFixed(0)}%`)
            .join(' & ');
          return {
            text: `${out.positiveIrrs.length} real roots (${roots}) · ${out.signChanges} sign flips`,
            tone: 'neutral',
          };
        }

        if (out.primaryIrr === null) {
          return {
            text: `No real root · ${out.signChanges} sign changes`,
            tone: 'negative',
          };
        }

        const spreadBps = (out.primaryIrr - out.discountRate) * 10000;
        const sign = spreadBps >= 0 ? '+' : '';
        const flips = out.signChanges === 1 ? '1 sign flip' : `${out.signChanges} sign flips`;
        return {
          text: `${sign}${spreadBps.toFixed(0)} bps vs hurdle · ${flips}`,
          tone: spreadBps >= 0 ? 'positive' : 'negative',
        };
      },
    },
    {
      id: 'pv-inflows',
      label: 'PV of inflows',
      format: 'currency',
      precision: 2,
      getValue: (out) => out.pvInflows,
      getDeltaLabel: (out) => ({
        text: `PI ${out.profitabilityIndex.toFixed(2)}x · PV outflows $${out.pvOutflows.toFixed(2)}`,
        tone: out.profitabilityIndex >= 1 ? 'positive' : 'negative',
      }),
    },
    {
      id: 'decision-crossover',
      label: 'Crossover / hurdle cushion',
      format: 'percent',
      precision: 2,
      getValue: (out) => {
        if (out.scenarioMode === 2) {
          return out.primaryCrossoverRate ?? Number.NaN;
        }
        return out.primaryIrr !== null
          ? out.primaryIrr - out.discountRate
          : Number.NaN;
      },
      getDeltaLabel: (out) => {
        if (out.scenarioMode === 2) {
          if (out.primaryCrossoverRate === null) {
            return {
              text: 'No crossover in [0%, 500%]',
              tone: 'neutral',
            };
          }
          if (out.isInConflictZone && out.conflictRange) {
            return {
              text: `NPV–IRR conflict · Choose Project ${out.conflictRange.npvWinner}`,
              tone: 'negative',
            };
          }
          return {
            text:
              out.preferredProject === 'neither'
                ? 'Both projects below hurdle'
                : `NPV and IRR agree · Project ${out.preferredProject}`,
            tone: out.preferredProject === 'neither' ? 'negative' : 'positive',
          };
        }

        if (out.positiveIrrs.length >= 2) {
          const rLo = out.positiveIrrs[0] ?? 0;
          const rHi = out.positiveIrrs[1] ?? 0;
          const lo = (rLo * 100).toFixed(0);
          const hi = (rHi * 100).toFixed(0);
          return {
            text:
              out.decision === 'accept'
                ? `Inside (${lo}%, ${hi}%) accept arch`
                : `Outside (${lo}%, ${hi}%) accept arch`,
            tone: out.decision === 'accept' ? 'positive' : 'negative',
          };
        }

        if (out.primaryIrr === null) {
          return {
            text: 'Use NPV rule directly',
            tone: 'neutral',
          };
        }

        return {
          text:
            out.decision === 'accept'
              ? 'Decision: Accept (NPV ≥ 0)'
              : 'Decision: Reject (NPV < 0)',
          tone: out.decision === 'accept' ? 'positive' : 'negative',
        };
      },
    },
  ],
  presets: [
    {
      id: 'gerhardt-base',
      label: 'Gerhardt conventional base',
      tag: 'NPV $13.14 · IRR 19.5%',
      params: {
        scenarioMode: 0,
        discountRate: 0.1,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      intuitionNote:
        'A single sign change yields a smooth convex NPV profile crossing zero once at 19.52%, so NPV and IRR agree to accept at a 10% hurdle rate.',
    },
    {
      id: 'multi-irr-dual-roots',
      label: 'Multiple IRRs (dual roots)',
      tag: '100% & 200% · 2 flips',
      params: {
        scenarioMode: 1,
        discountRate: 1.4,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      intuitionNote:
        'Two sign reversals (-1000, +5000, -6000) bend the NPV curve into an arch cutting zero at both 100% and 200%, creating value only strictly between the two roots.',
    },
    {
      id: 'mutually-exclusive-conflict',
      label: 'Mutually exclusive conflict',
      tag: 'r* 14.3% · NPV vs IRR',
      params: {
        scenarioMode: 2,
        discountRate: 0.1,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      intuitionNote:
        'Below the 14.3% crossover rate, Project B delivers higher dollar NPV despite Project A carrying a higher IRR; capital allocation always follows NPV.',
    },
    {
      id: 'irregular-xnpv-mid-outflow',
      label: 'Irregular XNPV (mid-year outflow)',
      tag: 'XNPV $4.78 · t = 1.5',
      params: {
        scenarioMode: 3,
        discountRate: 0.1,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 10,
        cf2: 13,
        cf3: 16,
        cf4: 19,
        cf5: 23,
      },
      intuitionNote:
        'Including a -$5 mid-year maintenance outflow at t = 1.5 requires fractional compounding (1 + r)^1.5, trimming XNPV to $4.78 while keeping the project acceptable.',
    },
    {
      id: 'irregular-xirr-delayed-ramp',
      label: 'Irregular XIRR (delayed ramp)',
      tag: 'XIRR 6.76% < 10%',
      params: {
        scenarioMode: 3,
        discountRate: 0.1,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 0,
        cf2: 1,
        cf3: 16,
        cf4: 20,
        cf5: 25,
      },
      intuitionNote:
        'Back-loaded cash flows with a fractional t = 2.5 inflow earn an XIRR of only 6.76%, falling short of the 10% hurdle rate and producing negative NPV.',
    },
    {
      id: 'delayed-cash-flows',
      label: 'Delayed cash flows (+0.5 yr)',
      tag: 'Δt +0.5y · Ghost curve',
      params: {
        scenarioMode: 0,
        discountRate: 0.1,
        delayShift: 0.5,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      intuitionNote:
        'Pushing every future inflow out by six months discounts each dollar by an extra (1 + r)^0.5, shifting the entire NPV profile downward relative to the dashed unshifted ghost curve.',
    },
  ],
  storySteps: [
    {
      id: 'step-conventional-profile',
      stepIndex: 1,
      title: 'Conventional cash flows trace a downward-sloping NPV profile',
      body: 'With one sign change from initial outlay to positive inflows, NPV falls monotonically as the required return rises. At a 10% hurdle rate the project adds $13.14 of wealth and stays acceptable until r crosses the 19.52% IRR.',
      params: {
        scenarioMode: 0,
        discountRate: 0.1,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      highlightVarKey: 'r',
    },
    {
      id: 'step-delay-erosion',
      stepIndex: 2,
      title: 'Delaying future inflows shrinks both NPV and IRR',
      body: 'Adding a 0.5-year delay shift leaves CF₀ untouched while compounding every future inflow for an extra half-year. Compare the solid shifted curve against the dashed unshifted ghost to see present value compress across every positive discount rate.',
      params: {
        scenarioMode: 0,
        discountRate: 0.1,
        delayShift: 0.5,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      highlightVarKey: 'delay',
    },
    {
      id: 'step-after-tax-drag',
      stepIndex: 3,
      title: 'Taxes scale future operating cash flows without shrinking CF₀',
      body: 'Applying a 20% corporate tax rate multiplies future gross cash flows by (1 − t_c) while leaving the upfront capital outlay intact. Because the inflow numerator drops relative to CF₀, both NPV and IRR move lower together.',
      params: {
        scenarioMode: 0,
        discountRate: 0.1,
        delayShift: 0,
        taxRate: 0.2,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      highlightVarKey: 'tax',
    },
    {
      id: 'step-multiple-irrs',
      stepIndex: 4,
      title: 'Sign reversals generate multiple IRRs and break the IRR rule',
      body: 'When a project requires a large terminal reclamation outflow (-1000, +5000, -6000), two sign changes bend the profile into an inverted arch crossing zero at 100% and 200%. Only NPV identifies the bounded acceptance interval between the two roots.',
      params: {
        scenarioMode: 1,
        discountRate: 1.4,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      highlightVarKey: 'cf0',
    },
    {
      id: 'step-mutually-exclusive-crossover',
      stepIndex: 5,
      title: 'Mutually exclusive rankings diverge below the crossover rate',
      body: 'Project B requires a larger outlay and delivers back-loaded cash flows, giving it a steeper NPV profile than Project A. At r = 10% (inside the shaded conflict zone below the 14.3% crossover), NPV selects Project B even though Project A posts a higher IRR.',
      params: {
        scenarioMode: 2,
        discountRate: 0.1,
        delayShift: 0,
        taxRate: 0,
        cf0: -50,
        cf1: 16,
        cf2: 16,
        cf3: 16,
        cf4: 16,
        cf5: 20,
      },
      highlightVarKey: 'cf1',
    },
  ],
  compute: (params) => computeNpvIrrCapitalAllocation(params),
};
