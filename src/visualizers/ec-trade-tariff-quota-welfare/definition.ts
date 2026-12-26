import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_TRADE_WELFARE_PARAMS,
  computeTradeWelfare,
  type TradeWelfareOutput,
  type TradeWelfareParams,
} from '@/math/economics/trade-welfare';

export const tradeWelfareDefinition: VisualizerDefinition<
  TradeWelfareParams,
  TradeWelfareOutput
> = {
  id: 'ec-trade-tariff-quota-welfare',
  slug: 'trade-tariff-quota-welfare',
  schemaVersion: 1,
  title: 'Tariffs, quotas, VERs, and welfare decomposition',
  subtitle:
    'Decompose consumer surplus losses into producer gains, revenue or leaked quota rents, and deadweight loss triangles for a small importing country.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 2,
    topicSlug: 'economics',
    topicTitle: 'Economics',
    learningModules: [{ number: 6, title: 'International Trade' }],
    losKeywords: [
      'tariff welfare analysis',
      'import quota versus tariff',
      'voluntary export restraint',
      'deadweight loss',
      'quota rent leakage',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'worldPrice',
      label: 'World price',
      symbolLatex: 'P^*',
      varKey: 'pworld',
      colorRole: 'accent',
      unit: '$/t',
      format: 'currency',
      precision: 2,
      min: 1.0,
      max: 6.5,
      step: 0.25,
      defaultValue: DEFAULT_TRADE_WELFARE_PARAMS.worldPrice,
      dynamicBounds: () => ({
        max: 6.5,
        reason: 'World price stays strictly below the $6.80 autarky equilibrium so the country imports.',
      }),
      group: 'Market and policy',
    },
    {
      id: 'tariffRate',
      label: 'Ad-valorem tariff rate',
      symbolLatex: '\\tau',
      varKey: 'tau',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.0,
      max: 0.8,
      step: 0.01,
      defaultValue: DEFAULT_TRADE_WELFARE_PARAMS.tariffRate,
      group: 'Market and policy',
    },
    {
      id: 'policyInstrument',
      label: 'Policy instrument',
      symbolLatex: '\\text{Policy}',
      varKey: 'policy',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_TRADE_WELFARE_PARAMS.policyInstrument,
      options: [
        { value: 0, label: 'Tariff' },
        { value: 1, label: 'Auctioned quota' },
        { value: 2, label: 'Foreign quota' },
        { value: 3, label: 'VER' },
      ],
      group: 'Market and policy',
    },
    {
      id: 'supplyResponsiveness',
      label: 'Supply responsiveness',
      symbolLatex: '1/b_S',
      varKey: 'bsinv',
      colorRole: 'series-a',
      unit: 'k/$',
      format: 'decimal',
      precision: 0,
      min: 5,
      max: 50,
      step: 1,
      defaultValue: DEFAULT_TRADE_WELFARE_PARAMS.supplyResponsiveness,
      group: 'Elasticity',
    },
    {
      id: 'demandResponsiveness',
      label: 'Demand responsiveness',
      symbolLatex: '1/b_D',
      varKey: 'bdinv',
      colorRole: 'series-b',
      unit: 'k/$',
      format: 'decimal',
      precision: 0,
      min: 5,
      max: 60,
      step: 1,
      defaultValue: DEFAULT_TRADE_WELFARE_PARAMS.demandResponsiveness,
      group: 'Elasticity',
    },
  ],
  formulas: [
    {
      id: 'welfare-decomposition',
      title: 'Small-country trade restriction welfare areas',
      symbolicLatex:
        '\\Delta CS = -(\\htmlData{var=areaA}{A} + \\htmlData{var=areaB}{B} + \\htmlData{var=areaC}{C} + \\htmlData{var=areaD}{D}), \\quad P_t = \\min\\!\\big(\\htmlData{var=pworld}{P^*}(1+\\htmlData{var=tau}{\\tau}),\\, P_A\\big)',
      substitutedLatex: (_params, c) =>
        `\\Delta CS = -(${(c.areaA / 1000).toFixed(1)} + ${(c.areaB / 1000).toFixed(1)} + ${(c.areaC / 1000).toFixed(1)} + ${(c.areaD / 1000).toFixed(1)}) = -\\$${(Math.abs(c.deltaCS) / 1000).toFixed(1)}\\text{k}, \\quad P_t = \\$${c.pEff.toFixed(2)}`,
      linkedVars: [
        { varKey: 'areaA', label: 'A (ΔPS)', meaning: 'Domestic producer surplus gain', colorRole: 'series-a' },
        { varKey: 'areaB', label: 'B (Prod DWL)', meaning: 'Production inefficiency loss', colorRole: 'series-b' },
        { varKey: 'areaC', label: 'C (Rev / rent)', meaning: 'Tariff revenue or quota rent', colorRole: 'accent' },
        { varKey: 'areaD', label: 'D (Cons DWL)', meaning: 'Consumption inefficiency loss', colorRole: 'series-b' },
        { varKey: 'pworld', label: 'P*', meaning: 'Free-trade world price', colorRole: 'accent' },
        { varKey: 'tau', label: 'τ', meaning: 'Ad-valorem tariff rate', colorRole: 'series-b' },
      ],
    },
    {
      id: 'net-welfare-rule',
      title: 'Net national welfare and import-gap response',
      symbolicLatex:
        '\\begin{aligned} \\htmlData{var=policy}{\\text{Net}_{\\text{domestic}}} &= -(\\htmlData{var=areaB}{B} + \\htmlData{var=areaD}{D}), \\quad \\htmlData{var=policy}{\\text{Net}_{\\text{foreign}}} = -(\\htmlData{var=areaB}{B} + \\htmlData{var=areaC}{C} + \\htmlData{var=areaD}{D}) \\\\[4pt] Q_2 - Q_1 &= t \\cdot \\htmlData{var=bsinv}{(1/b_S)}, \\quad Q_4 - Q_3 = t \\cdot \\htmlData{var=bdinv}{(1/b_D)} \\end{aligned}',
      substitutedLatex: (_params, c) =>
        `\\begin{aligned} \\text{Net} &= ${c.netWelfare < 0 ? '-' : ''}\\$${(Math.abs(c.netWelfare) / 1000).toFixed(1)}\\text{k} \\;(\\text{${c.policyLabel}}) \\\\[4pt] Q_2 - Q_1 &= ${(c.q2 - c.q1).toFixed(1)}\\text{k t}, \\quad Q_4 - Q_3 = ${(c.q4 - c.q3).toFixed(1)}\\text{k t} \\end{aligned}`,
      linkedVars: [
        { varKey: 'bsinv', label: '1/b_S', meaning: 'Supply responsiveness (k/$)', colorRole: 'series-a' },
        { varKey: 'bdinv', label: '1/b_D', meaning: 'Demand responsiveness (k/$)', colorRole: 'series-b' },
      ],
    },
  ],
  kpis: [
    {
      id: 'delta-cs',
      label: 'Consumer surplus ΔCS',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.deltaCS,
      getDeltaLabel: (c) => ({
        text: `Imports ${c.importsRestricted.toFixed(0)}k vs ${c.importsFree.toFixed(0)}k t`,
        tone: c.deltaCS < 0 ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'area-a',
      label: 'Producer surplus (A)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.areaA,
      getDeltaLabel: (c) => ({
        text: `Q₁ ${c.q1.toFixed(0)}k → Q₂ ${c.q2.toFixed(0)}k t`,
        tone: c.areaA > 0 ? 'positive' : 'neutral',
      }),
    },
    {
      id: 'area-c',
      label: 'Tariff revenue / rent (C)',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.areaC,
      getDeltaLabel: (c) => {
        if (c.isProhibitive) {
          return { text: 'Prohibitive (0 imports)', tone: 'neutral' };
        }
        if (c.isRentLeaked && c.areaC > 0) {
          return { text: 'Leaked to foreign holders', tone: 'negative' };
        }
        return {
          text: c.areaC > 0 ? 'Retained domestically' : 'Free trade baseline',
          tone: c.areaC > 0 ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'net-welfare',
      label: 'Net national welfare',
      format: 'currency',
      precision: 0,
      getValue: (c) => c.netWelfare,
      getDeltaLabel: (c) => ({
        text: `DWL (B+D): $${(c.totalDwl / 1000).toFixed(1)}k`,
        tone: c.netWelfare < 0 ? 'negative' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'sa-paper-baseline',
      label: 'South Africa 20% tariff baseline',
      tag: 'τ = 20%',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.2,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 0,
      },
      intuitionNote:
        'A 20% tariff lifts price from $5.00 to $6.00, cutting imports from 90k to 40k tons while creating $25k in deadweight loss.',
    },
    {
      id: 'ver-rent-leakage',
      label: 'VER / foreign quota rent leakage',
      tag: 'Rent leaked',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.2,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 3,
      },
      intuitionNote:
        'Under a voluntary export restraint, the $40k rectangle C transfers to foreign exporters, raising national loss to $65k.',
    },
    {
      id: 'revenue-max-peak',
      label: 'Revenue-maximizing tariff peak',
      tag: 'τ = 18%',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.18,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 0,
      },
      intuitionNote:
        'Government revenue Area C peaks at half the prohibitive tariff ($0.90/ton, or 18%), yielding $40.5k.',
    },
    {
      id: 'prohibitive-autarky',
      label: 'Prohibitive autarky tariff',
      tag: 'Imports = 0',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.45,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 0,
      },
      intuitionNote:
        'Once the domestic price hits the $6.80 autarky level, imports fall to zero, tariff revenue collapses, and deadweight loss reaches $81k.',
    },
  ],
  storySteps: [
    {
      id: 'step-price-wedge',
      stepIndex: 1,
      title: 'A tariff drives a wedge above the world price',
      body: 'In a small country, world price P* is fixed. Raising the domestic price to P_t encourages higher domestic output (Q₁ to Q₂) and discourages consumption (Q₄ to Q₃), shrinking imports.',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.2,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 0,
      },
      highlightVarKey: 'tau',
    },
    {
      id: 'step-transfers-dwl',
      stepIndex: 2,
      title: 'Triangles B and D are pure deadweight loss',
      body: 'Consumers lose A + B + C + D. Area A transfers to domestic producers and Area C collects revenue, leaving B (costlier domestic production) and D (forgone consumption) as unrecovered loss.',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.2,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 0,
      },
      highlightVarKey: 'areaB',
    },
    {
      id: 'step-laffer-peak',
      stepIndex: 3,
      title: 'Revenue peaks before imports vanish',
      body: 'Tariff revenue Area C rises then falls as the tax base shrinks, peaking at half the prohibitive rate. Meanwhile deadweight loss expands with the square of the tariff wedge.',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.18,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 0,
      },
      highlightVarKey: 'areaC',
    },
    {
      id: 'step-rent-leakage',
      stepIndex: 4,
      title: 'Foreign-held quotas and VERs leak Area C',
      body: 'A tariff or auctioned quota keeps Area C at home. Giving import licenses to foreign exporters or negotiating a VER shifts that entire rectangle abroad, worsening net national welfare.',
      params: {
        worldPrice: 5.0,
        tariffRate: 0.2,
        supplyResponsiveness: 20,
        demandResponsiveness: 30,
        policyInstrument: 3,
      },
      highlightVarKey: 'policy',
    },
  ],
  compute: (params) => computeTradeWelfare(params),
};
