import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeProformaModel,
  DEFAULT_PROFORMA_MODEL_PARAMS,
  type ProformaModelOutput,
  type ProformaModelParams,
} from '@/math/fsa/proforma-model-fcff';

export const proformaModelFcffDefinition: VisualizerDefinition<
  ProformaModelParams,
  ProformaModelOutput
> = {
  id: 'fsa-proforma-model-fcff',
  slug: 'proforma-model-fcff',
  schemaVersion: 1,
  title: 'Driver-based pro forma 3-statement model and normalized revenue',
  subtitle:
    'Link organic revenue growth, gross margin shifts, and working-capital days into a self-balancing 3-statement FCFF forecast, or extract mid-cycle normalized revenue via OLS linear trend.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      {
        number: 12,
        title: 'Introduction to Financial Statement Modeling',
      },
    ],
    losKeywords: [
      'pro forma financial statements',
      'organic revenue growth',
      'working capital days',
      'free cash flow to the firm',
      'scenario analysis',
      'normalized revenue',
      'balance sheet identity',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Analysis view',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.mode,
      options: [
        { value: 0, label: '3-Statement FCFF' },
        { value: 1, label: 'Normalized OLS' },
      ],
      group: 'Model mode',
    },
    {
      id: 'scenarioPreset',
      label: 'Scenario structure',
      symbolLatex: '\\text{Scen}',
      varKey: 'scen',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.scenarioPreset,
      options: [
        { value: 0, label: 'Base (days)' },
        { value: 1, label: 'Alt 1 (86% WC)' },
        { value: 2, label: 'Alt 2 (90% WC)' },
      ],
      group: 'Model mode',
    },
    {
      id: 'volumeGrowth',
      label: 'Volume growth (gᵥ)',
      symbolLatex: 'g_v',
      varKey: 'gv',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.1,
      max: 0.2,
      step: 0.005,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.volumeGrowth,
      dynamicBounds: (current) => {
        const minVolForPositiveFloor = 0.85 / Math.max(0.5, 1 + current.priceMixGrowth) - 1;
        if (minVolForPositiveFloor > -0.1) {
          return {
            min: Number(minVolForPositiveFloor.toFixed(4)),
            reason: 'Keeps compounded organic revenue change above -15%.',
          };
        }
        return {};
      },
      group: 'Revenue & margins',
    },
    {
      id: 'priceMixGrowth',
      label: 'Price / mix growth (gₚ)',
      symbolLatex: 'g_p',
      varKey: 'gp',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.05,
      max: 0.12,
      step: 0.005,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.priceMixGrowth,
      group: 'Revenue & margins',
    },
    {
      id: 'annualGmShiftBps',
      label: 'Annual margin shift (ΔGM)',
      symbolLatex: '\\Delta\\text{GM}',
      varKey: 'dgm',
      colorRole: 'series-b',
      format: 'bps',
      precision: 0,
      min: -200,
      max: 250,
      step: 25,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.annualGmShiftBps,
      dynamicBounds: (current) => {
        if (Math.round(current.scenarioPreset) !== 0) {
          return {
            min: -200,
            max: 250,
            reason: 'Applies an annual EBIT margin drift relative to the selected scenario anchor.',
          };
        }
        return {};
      },
      group: 'Revenue & margins',
    },
    {
      id: 'dohAnnualChange',
      label: 'Inventory DOH change (ΔDOH)',
      symbolLatex: '\\Delta\\text{DOH}',
      varKey: 'ddoh',
      colorRole: 'series-a',
      unit: 'days/yr',
      format: 'decimal',
      precision: 0,
      min: -250,
      max: 150,
      step: 25,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.dohAnnualChange,
      dynamicBounds: () => ({
        min: -250,
        max: 150,
        reason: 'Inventory days remain strictly positive above the 30-day operational floor.',
      }),
      group: 'Working capital & CapEx',
    },
    {
      id: 'capexPctSales',
      label: 'CapEx (% of sales)',
      symbolLatex: 'c_{\\text{capex}}',
      varKey: 'capex',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.01,
      max: 0.15,
      step: 0.005,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.capexPctSales,
      group: 'Working capital & CapEx',
    },
    {
      id: 'daPctPriorFa',
      label: 'D&A (% of prior net FA)',
      symbolLatex: 'd_{\\text{fa}}',
      varKey: 'da',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.02,
      max: 0.12,
      step: 0.002,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.daPctPriorFa,
      group: 'Working capital & CapEx',
    },
    {
      id: 'taxRate',
      label: 'Effective tax rate (t)',
      symbolLatex: 't',
      varKey: 'tax',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.15,
      max: 0.4,
      step: 0.01,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.taxRate,
      group: 'Financing & tax',
    },
    {
      id: 'dividends',
      label: 'Annual dividends (EUR M)',
      symbolLatex: '\\text{Div}',
      varKey: 'div',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 100,
      step: 5,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.dividends,
      group: 'Financing & tax',
    },
    {
      id: 'debtInterestRate',
      label: 'Debt interest rate (r)',
      symbolLatex: 'r',
      varKey: 'rd',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.005,
      max: 0.1,
      step: 0.001,
      defaultValue: DEFAULT_PROFORMA_MODEL_PARAMS.debtInterestRate,
      group: 'Financing & tax',
    },
  ],
  formulas: [
    {
      id: 'proforma-fcff-bridge',
      title: 'Pro forma free cash flow to the firm (FCFF)',
      symbolicLatex:
        '\\text{FCFF}_t = \\text{EBIT}_t(\\htmlData{var=dgm}{\\Delta\\text{GM}})\\,(1 - \\htmlData{var=tax}{t}) + \\htmlData{var=da}{\\text{D\\&A}_t} + \\htmlData{var=ddoh}{\\Delta\\text{WC}_{\\text{CF},t}} - \\htmlData{var=capex}{\\text{CapEx}_t}',
      substitutedLatex: (p, r) => {
        const fy24 = r.activeScenario.years[3]!;
        const ebit = fy24.ebit.toFixed(1);
        const taxPct = (p.taxRate * 100).toFixed(0);
        const da = fy24.da.toFixed(1);
        const dwc = fy24.deltaWcCf;
        const dwcSign = dwc >= 0 ? '+' : '-';
        const dwcAbs = Math.abs(dwc).toFixed(1);
        const capex = fy24.capex.toFixed(1);
        const fcff = fy24.fcff.toFixed(1);
        const cum = r.cumulative3YrFcff.toFixed(1);
        return `\\text{FCFF}_{\\text{FY24E}} = ${ebit}(1 - ${taxPct}\\%) + ${da} ${dwcSign} ${dwcAbs} - ${capex} = ${fcff}\\text{M} \\quad (\\Sigma\\text{3Y} = ${cum}\\text{M})`;
      },
      linkedVars: [
        {
          varKey: 'dgm',
          label: 'ΔGM',
          meaning: 'Annual gross or EBIT margin shift driving operating profit',
          colorRole: 'series-b',
        },
        {
          varKey: 'tax',
          label: 't',
          meaning: 'Effective corporate income tax rate applied to EBIT',
          colorRole: 'neutral',
        },
        {
          varKey: 'da',
          label: 'D&A',
          meaning: 'Non-cash depreciation and amortization based on prior net fixed assets',
          colorRole: 'neutral',
        },
        {
          varKey: 'ddoh',
          label: 'ΔWC_CF',
          meaning: 'Cash release (NWC_{t-1} − NWC_t) driven by inventory days on hand',
          colorRole: 'series-a',
        },
        {
          varKey: 'capex',
          label: 'CapEx',
          meaning: 'Capital investment in PP&E and intangibles as a share of sales',
          colorRole: 'series-b',
        },
      ],
    },
    {
      id: 'organic-growth-and-ols-trend',
      title: 'Organic growth identity and OLS normalized revenue',
      symbolicLatex:
        'g_{\\text{org}} = (1 + \\htmlData{var=gv}{g_v})(1 + \\htmlData{var=gp}{g_p}) - 1, \\qquad \\hat{R}_t = \\hat{\\alpha} + \\hat{\\beta}\\,t, \\qquad \\text{Dev}_t = \\frac{R_t - \\hat{R}_t}{\\hat{R}_t}',
      substitutedLatex: (p, r) => {
        if (r.mode === 1) {
          const ols = r.normalizedRevenue;
          const alpha = ols.alpha.toFixed(2);
          const beta = ols.beta.toFixed(2);
          const dev20 = (ols.deviation2020TroughPct * 100).toFixed(1);
          const dev18 = (ols.deviation2018TruePct * 100).toFixed(1);
          const norm24 = ols.normalized2024E.toFixed(1);
          return `\\hat{R}_t = ${alpha} + ${beta}\\,t, \\quad \\text{Dev}_{2018} = +${dev18}\\%, \\quad \\text{Dev}_{2020} = ${dev20}\\%, \\quad \\hat{R}_{2024\\text{E}} = ${norm24}\\text{B}`;
        }
        const gvPct = (p.volumeGrowth * 100).toFixed(1);
        const gpPct = (p.priceMixGrowth * 100).toFixed(1);
        const orgPct = (r.organicGrowth * 100).toFixed(2);
        const bsErr = r.maxBalanceSheetError.toFixed(2);
        return `g_{\\text{org}} = (1 + ${gvPct}\\%)(1 + ${gpPct}\\%) - 1 = ${orgPct}\\%, \\qquad |\\text{Assets} - (\\text{L} + \\text{E})| = ${bsErr}`;
      },
      linkedVars: [
        {
          varKey: 'gv',
          label: 'g_v',
          meaning: 'Annual unit volume growth rate',
          colorRole: 'accent',
        },
        {
          varKey: 'gp',
          label: 'g_p',
          meaning: 'Annual price and product-mix growth contribution',
          colorRole: 'series-a',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'cumulative-3yr-fcff',
      label: 'Cumulative 3-yr FCFF (EUR M)',
      format: 'decimal',
      precision: 1,
      getValue: (r) => r.cumulative3YrFcff,
      getDeltaLabel: (r) => ({
        text: `22E ${r.fy22Fcff.toFixed(0)} · 23E ${r.fy23Fcff.toFixed(0)} · 24E ${r.fy24Fcff.toFixed(0)}`,
        tone: r.cumulative3YrFcff >= 600 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'fy24-ebit-margin',
      label: 'FY24E EBIT margin',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.fy24EbitMargin,
      getDeltaLabel: (r) => ({
        text: `Sales ${r.fy24Sales.toFixed(0)}M · EBIT ${r.fy24Ebit.toFixed(0)}M`,
        tone: r.fy24EbitMargin >= 0.25 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'fy24-nwc-pct',
      label: 'FY24E NWC (% of sales)',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.fy24NwcPctSales,
      getDeltaLabel: (r) => {
        const sign = r.cumulativeDeltaWcCf >= 0 ? '+' : '';
        return {
          text: `3-yr WC cash flow ${sign}${r.cumulativeDeltaWcCf.toFixed(0)}M`,
          tone:
            r.cumulativeDeltaWcCf > 0
              ? 'positive'
              : r.cumulativeDeltaWcCf < 0
                ? 'negative'
                : 'neutral',
        };
      },
    },
    {
      id: 'fy24-ending-cash',
      label: 'FY24E ending cash (EUR M)',
      format: 'decimal',
      precision: 1,
      getValue: (r) => r.fy24EndCash,
      getDeltaLabel: (r) => {
        if (r.mode === 1) {
          return {
            text: `OLS 2024E ${r.normalizedRevenue.normalized2024E.toFixed(1)}B · R² ${(r.normalizedRevenue.rSquared * 100).toFixed(0)}%`,
            tone: 'neutral',
          };
        }
        return {
          text: r.isBalanced
            ? 'Balanced: A − (L+E) = 0.0'
            : `Imbalance: ${r.maxBalanceSheetError.toFixed(2)}`,
          tone: r.isBalanced ? 'positive' : 'negative',
        };
      },
    },
  ],
  presets: [
    {
      id: 'remy-base-case',
      label: 'Base case (days-driven)',
      tag: 'FCFF 230 / 267 / 300',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
      },
      intuitionNote:
        'Steady double-digit flagship segment growth, 100 bps annual gross margin accretion, and inventory days unwinding from 1,650 to 1,200 lift annual FCFF from 230M to 300M while cash builds to 958M.',
    },
    {
      id: 'remy-alt1-slow-growth',
      label: 'Alt 1: slow growth & 86% WC',
      tag: 'FCFF 318 / 133 / 129',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        mode: 0,
        scenarioPreset: 1,
        volumeGrowth: 0.02,
        priceMixGrowth: 0.02,
        annualGmShiftBps: 0,
        dohAnnualChange: 0,
      },
      intuitionNote:
        'Slower 4% growth with working capital reverting to 86% of sales releases a one-time working-capital surge in FY22E (318M FCFF), before recurring cash generation drops sharply to 133M and 129M.',
    },
    {
      id: 'remy-alt2-flat-margin',
      label: 'Alt 2: reinvestment & 90% WC',
      tag: 'FCFF 240 / 109 / 105',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        mode: 0,
        scenarioPreset: 2,
        volumeGrowth: 0.06,
        priceMixGrowth: 0.04,
        annualGmShiftBps: 0,
        dohAnnualChange: 0,
      },
      intuitionNote:
        'High top-line growth paired with flat 25% EBIT margins and sticky 90% working-capital intensity absorbs cash into aging inventory, leaving FY23E–FY24E FCFF near 105M–109M.',
    },
    {
      id: 'continental-ols-trend',
      label: 'Normalized revenue (OLS)',
      tag: '2020 -15.3% · 2018 +6.6%',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        mode: 1,
      },
      intuitionNote:
        'Fitting an ordinary least-squares trend across ten years of cyclical automotive revenue separates temporary pandemic troughs (-15.3% in 2020) and cycle peaks (+6.6% in 2018) from mid-cycle earning power.',
    },
  ],
  storySteps: [
    {
      id: 'step-coupled-three-statements',
      stepIndex: 1,
      title: 'Couple revenue drivers, working capital, and CapEx into one balancing model',
      body: 'In a driver-based 3-statement forecast, top-line volume and price/mix determine sales, operating margins determine EBIT and net income, and working-capital days plus CapEx tie the income statement directly to cash flows. Because cash and retained equity update from the same flows, total assets equal liabilities plus equity in every forecast period.',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
      },
      highlightVarKey: 'gv',
    },
    {
      id: 'step-wc-release-paradox',
      stepIndex: 2,
      title: 'Diagnose the Year-1 working-capital cash release paradox',
      body: 'Switching to Alternative Scenario 1 slows flagship organic growth to 4% and lowers EBIT margin to 23.6%, yet Year-1 FCFF jumps to 318M—higher than the Base Case 230M. That spike comes from liquidating excess working capital down to 86% of sales; once working capital stabilizes, FY23E–FY24E FCFF falls to less than half the Base Case.',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        mode: 0,
        scenarioPreset: 1,
        volumeGrowth: 0.02,
        priceMixGrowth: 0.02,
        annualGmShiftBps: 0,
        dohAnnualChange: 0,
      },
      highlightVarKey: 'ddoh',
    },
    {
      id: 'step-growth-reinvestment-tradeoff',
      stepIndex: 3,
      title: 'Compare capital-heavy growth against margin expansion on the sensitivity grid',
      body: 'Alternative Scenario 2 keeps full Base Case revenue growth while holding EBIT margin at 25% and net working capital at 90% of sales, trapping cash in inventory as volume expands. Open the 2D Heatmap tab to inspect how cumulative 3-year FCFF responds across both organic growth and annual margin shifts.',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        mode: 0,
        scenarioPreset: 2,
        volumeGrowth: 0.06,
        priceMixGrowth: 0.04,
        annualGmShiftBps: 0,
        dohAnnualChange: 0,
      },
      highlightVarKey: 'dgm',
    },
    {
      id: 'step-normalized-revenue-ols',
      stepIndex: 4,
      title: 'Extract mid-cycle normalized revenue before setting terminal cash flows',
      body: 'For cyclical manufacturers, anchoring a perpetuity valuation on a boom or recession year distorts intrinsic value. Regressing ten years of actual revenue on time isolates the linear trend, quantifying both the 2020 trough (-15.3%) and the 2018 above-trend peak (+6.6%) before projecting normalized sales through 2024E.',
      params: {
        ...DEFAULT_PROFORMA_MODEL_PARAMS,
        mode: 1,
      },
      highlightVarKey: 'mode',
    },
  ],
  compute: (params) => computeProformaModel(params),
};
