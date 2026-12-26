import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS,
  computeDebtEquityPayoff,
  type DebtEquityPayoffOutput,
  type DebtEquityPayoffParams,
} from '@/math/corporate-finance/debt-equity-payoff';

function fmtDollar(value: number, precision = 1): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(value).toFixed(precision)}`;
}

function fmtPlainDollar(value: number, precision = 1): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toFixed(precision)}`;
}

function fmtPct(value: number, precision = 1): string {
  if (!Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(precision)}\\%`;
}

export const debtEquityPayoffDefinition: VisualizerDefinition<
  DebtEquityPayoffParams,
  DebtEquityPayoffOutput
> = {
  id: 'cf-debt-equity-payoff-leverage',
  slug: 'debt-equity-payoff-leverage',
  schemaVersion: 1,
  title: 'Debt and equity payoffs with financial leverage',
  subtitle:
    'Contrast asymmetric creditor and shareholder payoffs at solvency boundaries, trace how debt magnifies ROE across revenue shocks, and compare share, debt, and cash financing choices.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 3,
    topicSlug: 'corporate-finance',
    topicTitle: 'Corporate Finance',
    learningModules: [{ number: 2, title: 'Investors and Other Stakeholders' }],
    losKeywords: [
      'debt versus equity payoffs',
      'solvency threshold',
      'financial leverage',
      'return on equity',
      'financing choice',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Analysis view',
      symbolLatex: 'M',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 1,
      step: 1,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.mode,
      options: [
        { value: 0, label: 'Leverage (Ex 1)' },
        { value: 1, label: 'Financing (Ex 2)' },
      ],
      group: 'Mode',
    },
    {
      id: 'totalAssets',
      label: 'Total assets',
      symbolLatex: 'A',
      varKey: 'A',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 50,
      max: 500,
      step: 10,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.totalAssets,
      group: 'Capital structure',
    },
    {
      id: 'debtShare',
      label: 'Debt share of financing',
      symbolLatex: 'w_d',
      varKey: 'wd',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.9,
      step: 0.05,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.debtShare,
      group: 'Capital structure',
    },
    {
      id: 'debtRate',
      label: 'Interest rate on debt',
      symbolLatex: 'r_d',
      varKey: 'rd',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.35,
      step: 0.01,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.debtRate,
      group: 'Capital structure',
    },
    {
      id: 'baseRevenue',
      label: 'Base revenue',
      symbolLatex: '\\text{Rev}_0',
      varKey: 'rev0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 20,
      max: 400,
      step: 5,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.baseRevenue,
      group: 'Operations & shock',
    },
    {
      id: 'fixedOpEx',
      label: 'Fixed operating expenses',
      symbolLatex: '\\text{OpEx}',
      varKey: 'opex',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 300,
      step: 5,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.fixedOpEx,
      group: 'Operations & shock',
    },
    {
      id: 'revenueShock',
      label: 'Revenue shock',
      symbolLatex: '\\Delta\\text{Rev}',
      varKey: 'drev',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: -0.5,
      max: 0.5,
      step: 0.05,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.revenueShock,
      group: 'Operations & shock',
    },
    {
      id: 'firmValueProbe',
      label: 'Firm value probe',
      symbolLatex: 'V',
      varKey: 'V',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 250,
      step: 5,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.firmValueProbe,
      group: 'Operations & shock',
    },
    {
      id: 'newInvestment',
      label: 'New investment size',
      symbolLatex: 'I',
      varKey: 'I',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 5,
      max: 100,
      step: 5,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.newInvestment,
      group: 'Financing choice (Ex 2)',
    },
    {
      id: 'investmentReturn',
      label: 'Return on new investment',
      symbolLatex: 'r_I',
      varKey: 'rI',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0,
      max: 0.6,
      step: 0.01,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.investmentReturn,
      group: 'Financing choice (Ex 2)',
    },
    {
      id: 'initialCash',
      label: 'Initial cash balance',
      symbolLatex: '\\text{Cash}_0',
      varKey: 'cash0',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 200,
      step: 5,
      defaultValue: DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS.initialCash,
      group: 'Financing choice (Ex 2)',
    },
  ],
  formulas: [
    {
      id: 'debt-equity-payoff-sum',
      title: 'Residual equity and priority debt payoffs',
      symbolicLatex:
        '\\text{Equity} = \\max(\\htmlData{var=V}{V} - \\htmlData{var=wd}{D},\\, 0), \\quad \\text{Debt} = \\min(\\htmlData{var=V}{V},\\, \\htmlData{var=wd}{D}), \\quad \\text{Sum} = \\htmlData{var=V}{V}',
      substitutedLatex: (_params, out) => {
        const vStr = fmtDollar(out.firmValueProbe, 0);
        const dStr = fmtDollar(out.debt, 0);
        const eqStr = fmtDollar(out.equityPayoff, 0);
        const dtStr = fmtDollar(out.debtPayoff, 0);
        return `\\text{Equity} = \\max(${vStr} - ${dStr},\\, 0) = ${eqStr}, \\quad \\text{Debt} = \\min(${vStr},\\, ${dStr}) = ${dtStr}`;
      },
      linkedVars: [
        {
          varKey: 'V',
          label: 'V',
          meaning: 'Firm value at claim settlement',
          colorRole: 'accent',
        },
        {
          varKey: 'wd',
          label: 'D',
          meaning: 'Face value of debt claim (w_d × A)',
          colorRole: 'series-b',
        },
      ],
    },
    {
      id: 'roe-leverage-identity',
      title: 'Pre-tax ROE financial leverage identity',
      symbolicLatex:
        '\\text{ROE}_L = \\text{ROA} + (\\text{ROA} - \\htmlData{var=rd}{r_d})\\frac{\\htmlData{var=wd}{D}}{E}, \\quad \\text{ROA} = \\frac{\\htmlData{var=rev0}{\\text{Rev}_0}(1 + \\htmlData{var=drev}{\\Delta\\text{Rev}}) - \\htmlData{var=opex}{\\text{OpEx}}}{\\htmlData{var=A}{A}}',
      substitutedLatex: (_params, out) => {
        const roaPct = fmtPct(out.roa, 1);
        const rdPct = fmtPct(out.debtRate, 1);
        const roePct = fmtPct(out.leveredRoe, 1);
        return `\\text{ROE}_L = ${roaPct} + (${roaPct} - ${rdPct})(${out.debtToEquity.toFixed(2)}) = ${roePct}`;
      },
      linkedVars: [
        {
          varKey: 'rd',
          label: 'r_d',
          meaning: 'Annualized interest rate on debt',
          colorRole: 'series-b',
        },
        {
          varKey: 'drev',
          label: 'ΔRev',
          meaning: 'Revenue shock applied to base revenue',
          colorRole: 'accent',
        },
        {
          varKey: 'rev0',
          label: 'Rev₀',
          meaning: 'Base period revenue',
          colorRole: 'neutral',
        },
        {
          varKey: 'opex',
          label: 'OpEx',
          meaning: 'Fixed operating expenses',
          colorRole: 'neutral',
        },
        {
          varKey: 'A',
          label: 'A',
          meaning: 'Total assets (D + E)',
          colorRole: 'neutral',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'levered-roe',
      label: 'Levered ROE',
      format: 'percent',
      precision: 1,
      getValue: (out) =>
        out.mode === 1 ? out.financingChoices.borrow.roe : out.leveredRoe,
      getDeltaLabel: (out) =>
        out.mode === 1
          ? {
              text: `Cash ${(out.financingChoices.cash.roe * 100).toFixed(1)}% · Shares ${(out.financingChoices.issueShares.roe * 100).toFixed(1)}%`,
              tone:
                out.financingChoices.borrow.roe >= out.financingChoices.issueShares.roe
                  ? 'positive'
                  : 'negative',
            }
          : {
              text: `D/E ${out.debtToEquity.toFixed(2)}x · NI ${fmtPlainDollar(out.leveredNetIncome, 1)}`,
              tone:
                out.leveredRoe > out.allEquityRoe
                  ? 'positive'
                  : out.leveredRoe < out.allEquityRoe
                    ? 'negative'
                    : 'neutral',
            },
    },
    {
      id: 'all-equity-roe',
      label: 'All-equity ROE (ROA)',
      format: 'percent',
      precision: 1,
      getValue: (out) =>
        out.mode === 1 ? out.financingChoices.issueShares.roe : out.allEquityRoe,
      getDeltaLabel: (out) => {
        if (out.mode === 1) {
          return {
            text: `Issue shares NI ${fmtPlainDollar(out.financingChoices.issueShares.netIncome, 1)}`,
            tone: 'neutral',
          };
        }
        const spreadPp = (out.roa - out.debtRate) * 100;
        const sign = spreadPp >= 0 ? '+' : '';
        return {
          text: `${sign}${spreadPp.toFixed(1)} pp vs r_d`,
          tone: spreadPp > 0 ? 'positive' : spreadPp < 0 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'shareholder-payoff',
      label: 'Equity payoff',
      format: 'currency',
      precision: 1,
      getValue: (out) => out.equityPayoff,
      getDeltaLabel: (out) => ({
        text: `Debt ${fmtPlainDollar(out.debtPayoff, 1)} · ${out.isSolvent ? 'Solvent' : 'Insolvent'}`,
        tone: out.isSolvent ? 'positive' : 'negative',
      }),
    },
    {
      id: 'breakeven-shock',
      label: 'Breakeven shock',
      format: 'percent',
      precision: 1,
      getValue: (out) => out.breakevenShock,
      getDeltaLabel: (out) => ({
        text: `ROE_L = 0 at ${(out.zeroRoeLeveredShock * 100).toFixed(1)}%`,
        tone: out.revenueShock < out.breakevenShock ? 'negative' : 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'ex1-base',
      label: 'Example 1 base (75% debt)',
      tag: 'ROE 30% / 60%',
      params: {
        mode: 0,
        totalAssets: 100,
        debtShare: 0.75,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: 0,
        firmValueProbe: 100,
      },
      intuitionNote:
        'Because ROA (30%) exceeds the 20% borrowing cost, financing 75% of assets with debt lifts pre-tax ROE from 30% to 60%.',
    },
    {
      id: 'ex1-upside-shock',
      label: 'Example 1 upside (+20% rev)',
      tag: 'ROE 50% / 140%',
      params: {
        mode: 0,
        totalAssets: 100,
        debtShare: 0.75,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: 0.2,
        firmValueProbe: 135,
      },
      intuitionNote:
        'With fixed operating expenses and fixed interest, a 20% revenue gain pushes unlevered ROE to 50% and levered ROE to 140%.',
    },
    {
      id: 'ex1-downside-shock',
      label: 'Example 1 downside (−20% rev)',
      tag: 'ROE 10% / −20%',
      params: {
        mode: 0,
        totalAssets: 100,
        debtShare: 0.75,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: -0.2,
        firmValueProbe: 65,
      },
      intuitionNote:
        'When revenue drops 20%, ROA falls to 10% below the 20% debt rate, flipping levered ROE negative while a V = $65 firm value wipes out equity.',
    },
    {
      id: 'ex2-financing-choice',
      label: 'Example 2 financing choice',
      tag: '30% / 32% / 36%',
      params: {
        mode: 1,
        totalAssets: 100,
        debtShare: 0,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: 0,
        firmValueProbe: 100,
        newInvestment: 20,
        investmentReturn: 0.3,
        initialCash: 30,
      },
      intuitionNote:
        'Funding a $20 project earning 30% with idle cash avoids both dilution and interest expense, yielding the highest ROE at 36%.',
    },
    {
      id: 'practice-80-debt',
      label: 'Practice problem (80% debt)',
      tag: 'ROE 30% / 70%',
      params: {
        mode: 0,
        totalAssets: 200,
        debtShare: 0.8,
        debtRate: 0.2,
        baseRevenue: 200,
        fixedOpEx: 140,
        revenueShock: 0,
        firmValueProbe: 200,
      },
      intuitionNote:
        'Raising leverage from 75% to 80% on doubled assets raises the D/E ratio from 3.0x to 4.0x, widening the ROE swing between −30% and 170%.',
    },
  ],
  storySteps: [
    {
      id: 'step-payoff-asymmetry',
      stepIndex: 1,
      title: 'Creditors hold a capped claim while equity keeps the upside',
      body: 'Debtholders receive priority payment up to face value D, creating a flat payoff ceiling once firm value exceeds D. Shareholders act as residual claimants who receive nothing in insolvency and capture every dollar above D.',
      params: {
        mode: 0,
        totalAssets: 100,
        debtShare: 0.75,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: 0,
        firmValueProbe: 120,
      },
      highlightVarKey: 'V',
    },
    {
      id: 'step-insolvency-zone',
      stepIndex: 2,
      title: 'Below the solvency threshold V = D, equity absorbs total loss',
      body: 'Slide firm value below the $75 debt face value. Equity payoff clamps at zero under limited liability while debtholders absorb dollar-for-dollar shortfalls, ensuring both claims always sum to total firm value.',
      params: {
        mode: 0,
        totalAssets: 100,
        debtShare: 0.75,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: 0,
        firmValueProbe: 60,
      },
      highlightVarKey: 'wd',
    },
    {
      id: 'step-upside-magnification',
      stepIndex: 3,
      title: 'Positive revenue shocks amplify levered returns steeply',
      body: 'At 75% debt (D/E = 3.0x), a +20% revenue increase pushes unlevered ROE from 30% to 50%, yet sends levered ROE from 60% to 140%. Fixed operating expenses and fixed interest leave every marginal dollar for equity.',
      params: {
        mode: 0,
        totalAssets: 100,
        debtShare: 0.75,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: 0.2,
        firmValueProbe: 135,
      },
      highlightVarKey: 'drev',
    },
    {
      id: 'step-breakeven-crossover',
      stepIndex: 4,
      title: 'Leverage turns destructive once ROA falls below the debt rate',
      body: 'The two ROE lines intersect where ROA equals r_d (a −10% revenue shock here). Past that crossover, borrowing costs more than assets earn, pushing levered ROE to −20% at a −20% shock while the unlevered firm stays profitable at 10%.',
      params: {
        mode: 0,
        totalAssets: 100,
        debtShare: 0.75,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: -0.2,
        firmValueProbe: 65,
      },
      highlightVarKey: 'rd',
    },
    {
      id: 'step-financing-choice',
      stepIndex: 5,
      title: 'Compare issuing shares, borrowing, and cash on hand',
      body: 'For a new $20 investment returning 30%, issuing shares preserves a 30% ROE by expanding the equity base. Borrowing at 20% leaves a positive 10% spread for 32% ROE, while spending idle cash achieves 36% ROE with zero interest cost.',
      params: {
        mode: 1,
        totalAssets: 100,
        debtShare: 0,
        debtRate: 0.2,
        baseRevenue: 100,
        fixedOpEx: 70,
        revenueShock: 0,
        firmValueProbe: 100,
        newInvestment: 20,
        investmentReturn: 0.3,
        initialCash: 30,
      },
      highlightVarKey: 'rI',
    },
  ],
  compute: (params) => computeDebtEquityPayoff(params),
};
