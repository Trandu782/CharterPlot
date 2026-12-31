import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeInflationElasticity,
  DEFAULT_INFLATION_ELASTICITY_PARAMS,
  type InflationElasticityOutput,
  type InflationElasticityParams,
} from '@/math/fsa/inflation-elasticity-margins';

export const inflationElasticityMarginsDefinition: VisualizerDefinition<
  InflationElasticityParams,
  InflationElasticityOutput
> = {
  id: 'fsa-inflation-elasticity-margins',
  slug: 'inflation-elasticity-margins',
  schemaVersion: 1,
  title: 'Price elasticity, cost structure, and inflation pass-through',
  subtitle:
    'Analyze how demand elasticity, fixed-cost leverage, and incomplete input-cost pass-through reshape gross profit, operating margins, and pre-tax ROIC.',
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
      'price elasticity of demand',
      'fixed vs variable costs',
      'operating leverage',
      'input-cost inflation pass-through',
      'gross profit vs gross margin',
      'pre-tax ROIC',
      'margin vulnerability',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d', 'surface-3d'],
  parameters: [
    {
      id: 'mode',
      label: 'Case study mode',
      symbolLatex: '\\text{Case}',
      varKey: 'caseMode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.mode,
      options: [
        { value: 0, label: 'EuroAlco (Ex. 7)' },
        { value: 1, label: 'Carrefour (Ex. 8)' },
        { value: 2, label: 'Sweet B vs Choco A (Ex. 9)' },
      ],
      group: 'Scenario setup',
    },
    {
      id: 'netPriceMode',
      label: 'Price shock attribution (EuroAlco)',
      symbolLatex: '\\text{P-mode}',
      varKey: 'pMode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.netPriceMode,
      options: [
        { value: 0, label: 'Excise / retail only' },
        { value: 1, label: 'Firm price hike' },
      ],
      group: 'Scenario setup',
    },
    {
      id: 'priceChange',
      label: 'Price change (%ΔP)',
      symbolLatex: 'g_P',
      varKey: 'gP',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.1,
      max: 0.2,
      step: 0.005,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.priceChange,
      group: 'Demand & pricing',
    },
    {
      id: 'elasticity',
      label: 'Price elasticity of demand (ε)',
      symbolLatex: '\\varepsilon',
      varKey: 'eps',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 1,
      min: 0.0,
      max: 2.0,
      step: 0.1,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.elasticity,
      group: 'Demand & pricing',
    },
    {
      id: 'fixedCogsShare',
      label: 'Fixed share of COGS',
      symbolLatex: 'f_{\\text{COGS}}',
      varKey: 'fCogs',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.0,
      max: 0.9,
      step: 0.05,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.fixedCogsShare,
      group: 'Cost structure',
    },
    {
      id: 'sellingExpPct',
      label: 'Variable selling expense % of sales',
      symbolLatex: 's_{\\text{var}}',
      varKey: 'sVar',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0.0,
      max: 0.5,
      step: 0.001,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.sellingExpPct,
      group: 'Cost structure',
    },
    {
      id: 'inputInflation',
      label: 'Input-cost inflation (πc)',
      symbolLatex: '\\pi_c',
      varKey: 'piC',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.25,
      max: 0.25,
      step: 0.01,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.inputInflation,
      group: 'Input inflation',
    },
    {
      id: 'inputWeight',
      label: 'Single-input weight in COGS',
      symbolLatex: 'w_{\\text{in}}',
      varKey: 'wIn',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.0,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_INFLATION_ELASTICITY_PARAMS.inputWeight,
      group: 'Input inflation',
    },
  ],
  formulas: [
    {
      id: 'elasticity-operating-profit',
      title: 'Operating profit under demand elasticity and fixed costs',
      symbolicLatex:
        '\\text{OP} = \\text{Rev}\\,(1 - \\htmlData{var=sVar}{s_{\\text{var}}}) - \\bigl(\\htmlData{var=fCogs}{f_{\\text{COGS}}}\\,\\text{COGS}_0 + Q_0(1 - \\htmlData{var=eps}{\\varepsilon}\\,\\htmlData{var=gP}{g_P})\\,c_{\\text{var}}\\bigr) - \\text{Admin}_{\\text{fixed}}',
      substitutedLatex: (_p, r) => {
        const ea = r.euroAlco;
        const rev = ea.sales.toFixed(0);
        const sVar = (r.sellingExpPct * 100).toFixed(1);
        const fCogs = ea.fixedCogs.toFixed(0);
        const vCogs = ea.variableCogs.toFixed(0);
        const op = ea.operatingProfit.toFixed(0);
        const opm = (ea.operatingMargin * 100).toFixed(1);
        const roic = (ea.preTaxRoic * 100).toFixed(1);
        return `\\text{OP} = ${rev}(1 - ${sVar}\\%) - (${fCogs} + ${vCogs}) - 145 = ${op} \\; (${opm}\\%\\text{ OPM},\\; ${roic}\\%\\text{ ROIC})`;
      },
      linkedVars: [
        { varKey: 'gP', label: 'g_P', meaning: 'Price change applied to retail or unit selling price', colorRole: 'accent' },
        { varKey: 'eps', label: 'ε', meaning: 'Price elasticity of demand (%ΔQ = −ε · %ΔP)', colorRole: 'series-b' },
        { varKey: 'fCogs', label: 'f_COGS', meaning: 'Share of base COGS that stays fixed when volume shifts', colorRole: 'neutral' },
        { varKey: 'sVar', label: 's_var', meaning: 'Variable selling expenses as a share of revenue', colorRole: 'neutral' },
      ],
    },
    {
      id: 'inflation-margin-passthrough',
      title: 'Inflation pass-through and single-input margin hit',
      symbolicLatex:
        'g_{\\text{Rev}} = (1 + \\htmlData{var=gP}{g_P})(1 + g_V) - 1, \\quad g_{\\text{COGS}} = (1 + \\htmlData{var=piC}{\\pi_c})(1 + g_V) - 1, \\quad \\Delta\\text{GPM} = -\\frac{\\text{COGS}_0 \\cdot \\htmlData{var=wIn}{w_{\\text{in}}} \\cdot \\htmlData{var=piC}{\\pi_c}}{\\text{Sales}_0}',
      substitutedLatex: (_p, r) => {
        const gRev = (r.carrefourActive.revenueGrowth * 100).toFixed(1);
        const gCogs = (r.carrefourActive.cogsGrowth * 100).toFixed(1);
        const dGmBps = r.singleInputDeltaGmBps.toFixed(0);
        const sign = r.singleInputDeltaGmBps > 0 ? '+' : '';
        const wPct = (r.inputWeight * 100).toFixed(0);
        const piPct = (r.inputInflation * 100).toFixed(0);
        return `g_{\\text{Rev}} = ${gRev}\\%, \\quad g_{\\text{COGS}} = ${gCogs}\\%, \\quad \\Delta\\text{GPM}_{\\text{input}} = ${sign}${dGmBps}\\text{ bps}\\; (w=${wPct}\\%,\\; \\pi_c=${piPct}\\%)`;
      },
      linkedVars: [
        { varKey: 'gP', label: 'g_P', meaning: 'Unit selling price change passed to customers', colorRole: 'accent' },
        { varKey: 'piC', label: 'π_c', meaning: 'Input or COGS inflation rate', colorRole: 'series-a' },
        { varKey: 'wIn', label: 'w_in', meaning: 'Single input share inside total COGS', colorRole: 'neutral' },
      ],
    },
  ],
  kpis: [
    {
      id: 'volume-change',
      label: 'Volume response (%ΔQ)',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.volumeChangePct,
      getDeltaLabel: (r) => ({
        text: `${r.priceChange >= 0 ? '+' : ''}${(r.priceChange * 100).toFixed(1)}% price · ε = ${r.elasticity.toFixed(1)}`,
        tone:
          r.volumeChangePct > 0.001
            ? 'positive'
            : r.volumeChangePct < -0.001
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'gross-margin',
      label: 'Gross margin',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.grossMargin,
      getDeltaLabel: (r) => {
        const bps = r.grossMarginDeltaBps;
        const sign = bps > 0 ? '+' : '';
        return {
          text: `${sign}${bps.toFixed(0)} bps vs base`,
          tone: bps > 1 ? 'positive' : bps < -1 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'operating-margin',
      label: 'Operating / EBIT margin',
      format: 'percent',
      precision: 1,
      getValue: (r) => r.operatingMargin,
      getDeltaLabel: (r) => {
        if (r.mode === 0) {
          const ea = r.euroAlco;
          return {
            text: `OP EUR ${ea.operatingProfit.toFixed(0)}M · ROIC ${(ea.preTaxRoic * 100).toFixed(1)}%`,
            tone: ea.opChangePct > 0.001 ? 'positive' : ea.opChangePct < -0.001 ? 'negative' : 'neutral',
          };
        }
        if (r.mode === 1) {
          const gp = r.carrefourActive.newGrossProfit;
          return {
            text: `GP ${Math.round(gp).toLocaleString('en-US')} vs base 15,445`,
            tone:
              r.carrefourActive.grossProfitDelta > 0.5
                ? 'positive'
                : r.carrefourActive.grossProfitDelta < -0.5
                  ? 'negative'
                  : 'neutral',
          };
        }
        return {
          text: `Sweet B ${(r.sweetChoco.sweetB.newEbitMargin * 100).toFixed(1)}% · Choco A ${(r.sweetChoco.chocoA.newEbitMargin * 100).toFixed(1)}%`,
          tone: r.sweetChoco.chocoA.ebitDeltaAbs < -0.001 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'single-input-hit',
      label: 'Single-input ΔGPM',
      format: 'bps',
      precision: 0,
      getValue: (r) => r.singleInputDeltaGmBps,
      getDeltaLabel: (r) => ({
        text: `${(r.inputWeight * 100).toFixed(0)}% COGS at ${r.inputInflation >= 0 ? '+' : ''}${(r.inputInflation * 100).toFixed(0)}%`,
        tone:
          r.singleInputDeltaGmBps > 0.5
            ? 'positive'
            : r.singleInputDeltaGmBps < -0.5
              ? 'negative'
              : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'euroalco-excise-shock',
      label: 'EuroAlco +10% tax (ε = 0.8)',
      tag: 'OP 608 · −25%',
      params: {
        mode: 0,
        netPriceMode: 0,
        priceChange: 0.1,
        elasticity: 0.8,
        fixedCogsShare: 0.5,
        sellingExpPct: 0.3349,
        inputInflation: 0.04,
        inputWeight: 0.25,
      },
      intuitionNote:
        'A 10% retail excise increase with unchanged net selling price cuts volume 8%, and fixed costs amplify that drop into a 25% fall in operating profit.',
    },
    {
      id: 'euroalco-barley-deflation',
      label: 'EuroAlco barley −20% input',
      tag: 'GPM 51.4% · +256 bps',
      params: {
        mode: 0,
        netPriceMode: 0,
        priceChange: 0,
        elasticity: 0.8,
        fixedCogsShare: 0.5,
        sellingExpPct: 0.3349,
        inputInflation: -0.2,
        inputWeight: 0.25,
      },
      intuitionNote:
        'When a single raw material representing 25% of COGS falls 20% with flat selling prices, gross margin expands roughly 256 bps directly into operating profit.',
    },
    {
      id: 'carrefour-inflation-paradox',
      label: 'Carrefour +4% COGS pass-through',
      tag: 'GP vs GM paradox',
      params: {
        mode: 1,
        netPriceMode: 1,
        priceChange: 0.04,
        elasticity: 1.0,
        fixedCogsShare: 0.5,
        sellingExpPct: 0.3349,
        inputInflation: 0.04,
        inputWeight: 1.0,
      },
      intuitionNote:
        'Matching 4% input inflation with a 4% price hike preserves the 21.4% gross margin percentage, yet Analyst C (+3% P, +1% V) generates higher dollar gross profit.',
    },
    {
      id: 'sweet-choco-unpassed',
      label: 'Sweet B vs Choco A (+10%)',
      tag: 'EBIT −50% vs −62%',
      params: {
        mode: 2,
        netPriceMode: 1,
        priceChange: 0,
        elasticity: 0.8,
        fixedCogsShare: 0.5,
        sellingExpPct: 0.3349,
        inputInflation: 0.1,
        inputWeight: 0.22,
      },
      intuitionNote:
        'Unpassed 10% inflation hits Sweet B harder on percentage gross margin, yet erodes a larger share of Choco A EBIT because Choco A carries thinner operating margins.',
    },
  ],
  storySteps: [
    {
      id: 'step-euroalco-cliff',
      stepIndex: 1,
      title: 'Fixed costs turn modest volume losses into steep profit drops',
      body: 'In EuroAlco, half of COGS and all admin expenses remain fixed when sales volume declines. A 10% retail excise increase with elasticity 0.8 reduces volume by only 8%, yet operating profit slides 25% from EUR 812M to EUR 608M and OPM compresses from 13.0% to 10.6%.',
      params: {
        mode: 0,
        netPriceMode: 0,
        priceChange: 0.1,
        elasticity: 0.8,
        fixedCogsShare: 0.5,
        sellingExpPct: 0.3349,
      },
      highlightVarKey: 'eps',
    },
    {
      id: 'step-firm-hike-surface',
      stepIndex: 2,
      title: 'Compare retail-only taxes with firm-retained price hikes',
      body: 'Switch the price shock attribution to firm price hike and inspect the 2D Heatmap or 3D Surface. When the producer keeps higher unit prices, modest hikes lift profit at low elasticity before volume attrition pulls earnings back down along the high-elasticity ridge.',
      params: {
        mode: 0,
        netPriceMode: 1,
        priceChange: 0.1,
        elasticity: 0.8,
        fixedCogsShare: 0.5,
        sellingExpPct: 0.3349,
      },
      highlightVarKey: 'gP',
    },
    {
      id: 'step-carrefour-paradox',
      stepIndex: 3,
      title: 'Maximizing gross margin percentage differs from maximizing gross profit',
      body: 'Under 4% COGS inflation at Carrefour, Analyst D passes the full 4% hike with a 4% volume drop and preserves the 21.4% gross margin. Analyst C accepts a lower 20.6% margin with +3% price and +1% volume, delivering higher absolute gross profit at 15,495.',
      params: {
        mode: 1,
        netPriceMode: 1,
        priceChange: 0.03,
        elasticity: 1.0,
        inputInflation: 0.04,
      },
      highlightVarKey: 'piC',
    },
    {
      id: 'step-sweet-vs-choco',
      stepIndex: 4,
      title: 'Thin operating margins magnify unpassed cost shocks',
      body: 'Comparing Sweet B and Choco A under 10% unpassed inflation shows why investors should inspect EBIT rather than gross margin alone. Even with a higher starting gross margin, Choco A carries heavier SG&A and suffers a steeper relative EBIT decline.',
      params: {
        mode: 2,
        netPriceMode: 1,
        priceChange: 0,
        inputInflation: 0.1,
        inputWeight: 0.22,
      },
      highlightVarKey: 'wIn',
    },
  ],
  compute: (params) => computeInflationElasticity(params),
};
