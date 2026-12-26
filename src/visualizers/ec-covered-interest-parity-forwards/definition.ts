import type { VisualizerDefinition } from '@/engine/schema';
import {
  DEFAULT_CIP_PARAMS,
  computeCoveredInterestParity,
  type CoveredInterestParityOutput,
  type CoveredInterestParityParams,
} from '@/math/economics/covered-interest-parity';

function fmtForward(value: number, pipScale: 100 | 10000): string {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(pipScale === 100 ? 3 : 4);
}

export const coveredInterestParityDefinition: VisualizerDefinition<
  CoveredInterestParityParams,
  CoveredInterestParityOutput
> = {
  id: 'ec-covered-interest-parity-forwards',
  slug: 'covered-interest-parity-forwards',
  schemaVersion: 1,
  title: 'Covered interest parity and forward points',
  subtitle:
    'Price no-arbitrage FX forwards under Actual/360 money-market compounding, inspect swap-point curvature along the term curve, and detect misquoted covered arbitrage.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 2,
    topicSlug: 'economics',
    topicTitle: 'Economics',
    learningModules: [{ number: 8, title: 'Exchange Rate Calculations' }],
    losKeywords: [
      'covered interest rate parity',
      'forward exchange rate',
      'forward points',
      'swap points',
      'arbitrage',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'spotRate',
      label: 'Spot exchange rate (f/d)',
      symbolLatex: 'S_{f/d}',
      varKey: 'spot',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 4,
      min: 0.05,
      max: 200,
      step: 0.0001,
      defaultValue: DEFAULT_CIP_PARAMS.spotRate,
      group: 'Spot & quote',
    },
    {
      id: 'domesticRate',
      label: 'Domestic risk-free rate (base d)',
      symbolLatex: 'r_d',
      varKey: 'rd',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.2,
      step: 0.0005,
      defaultValue: DEFAULT_CIP_PARAMS.domesticRate,
      group: 'Money-market rates',
    },
    {
      id: 'foreignRate',
      label: 'Foreign risk-free rate (price f)',
      symbolLatex: 'r_f',
      varKey: 'rf',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.2,
      step: 0.0005,
      defaultValue: DEFAULT_CIP_PARAMS.foreignRate,
      group: 'Money-market rates',
    },
    {
      id: 'maturityDays',
      label: 'Maturity',
      symbolLatex: '\\text{days}',
      varKey: 'days',
      colorRole: 'neutral',
      unit: 'd',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 365,
      step: 1,
      defaultValue: DEFAULT_CIP_PARAMS.maturityDays,
      group: 'Tenor & convention',
    },
    {
      id: 'quotedForward',
      label: 'Quoted forward rate',
      symbolLatex: 'F_{\\text{quote}}',
      varKey: 'fquote',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 4,
      min: 0.05,
      max: 250,
      step: 0.0001,
      defaultValue: DEFAULT_CIP_PARAMS.quotedForward,
      group: 'Spot & quote',
    },
    {
      id: 'pipScale',
      label: 'Pip scaling convention',
      symbolLatex: '\\text{Scale}',
      varKey: 'scale',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 100,
      max: 10000,
      step: 9900,
      defaultValue: DEFAULT_CIP_PARAMS.pipScale,
      options: [
        { value: 10000, label: 'Standard (4-dp)' },
        { value: 100, label: 'JPY (2-dp)' },
      ],
      group: 'Tenor & convention',
    },
  ],
  formulas: [
    {
      id: 'cip-forward-points',
      title: 'Covered interest parity forward rate and swap points',
      symbolicLatex:
        'F_{f/d} = \\htmlData{var=spot}{S_{f/d}}\\left(\\frac{1 + \\htmlData{var=rf}{r_f}\\htmlData{var=days}{\\tau}}{1 + \\htmlData{var=rd}{r_d}\\htmlData{var=days}{\\tau}}\\right), \\quad \\text{Pts} = \\htmlData{var=spot}{S_{f/d}}\\left(\\frac{\\htmlData{var=rf}{r_f} - \\htmlData{var=rd}{r_d}}{1 + \\htmlData{var=rd}{r_d}\\htmlData{var=days}{\\tau}}\\right)\\htmlData{var=days}{\\tau} \\times \\htmlData{var=scale}{\\text{Scale}}',
      substitutedLatex: (_params, out) => {
        const s = fmtForward(out.spotRate, out.pipScale);
        const f = fmtForward(out.fairForward, out.pipScale);
        const rfPct = (out.foreignRate * 100).toFixed(2);
        const rdPct = (out.domesticRate * 100).toFixed(2);
        const tauStr = out.tau.toFixed(4);
        const ptsSign = out.forwardPoints >= 0 ? '+' : '';
        return `F_{f/d} = ${s}\\left(\\frac{1 + ${rfPct}\\%\\cdot${tauStr}}{1 + ${rdPct}\\%\\cdot${tauStr}}\\right) = ${f}, \\quad \\text{Pts} = ${ptsSign}${out.forwardPoints.toFixed(1)}`;
      },
      linkedVars: [
        {
          varKey: 'spot',
          label: 'S',
          meaning: 'Spot FX rate (price currency f per 1 base unit d)',
          colorRole: 'neutral',
        },
        {
          varKey: 'rf',
          label: 'r_f',
          meaning: 'Foreign (price currency) annualized money-market rate',
          colorRole: 'accent',
        },
        {
          varKey: 'rd',
          label: 'r_d',
          meaning: 'Domestic (base currency) annualized money-market rate',
          colorRole: 'series-b',
        },
        {
          varKey: 'days',
          label: 'days',
          meaning: 'Contract tenor with τ = days / 360 (Actual/360)',
          colorRole: 'neutral',
        },
        {
          varKey: 'scale',
          label: 'Scale',
          meaning: 'Pip multiplier (10,000 standard FX or 100 for JPY pairs)',
          colorRole: 'neutral',
        },
      ],
    },
    {
      id: 'cip-arbitrage-parity',
      title: 'Hedged return check and arbitrage spread',
      symbolicLatex:
        'R_{\\text{hedged}} = \\frac{\\htmlData{var=spot}{S_{f/d}}(1 + \\htmlData{var=rf}{r_f}\\frac{\\htmlData{var=days}{\\text{days}}}{360})}{\\htmlData{var=fquote}{F_{\\text{quote}}}} - 1, \\quad \\text{Arb} = \\left(\\htmlData{var=rd}{r_d}\\tau - R_{\\text{hedged}}\\right) \\times 10{,}000',
      substitutedLatex: (_params, out) => {
        const domPct = (out.domesticReturn * 100).toFixed(2);
        const hPct = (out.hedgedForeignReturn * 100).toFixed(2);
        const arbSign = out.arbSpreadBps >= 0 ? '+' : '';
        return `R_d\\tau = ${domPct}\\%, \\quad R_{\\text{hedged}} = ${hPct}\\%, \\quad \\text{Arb} = ${arbSign}${out.arbSpreadBps.toFixed(1)}\\text{ bps}`;
      },
      linkedVars: [
        {
          varKey: 'fquote',
          label: 'F_quote',
          meaning: 'Dealer quoted forward rate tested against fair CIP',
          colorRole: 'series-a',
        },
      ],
    },
  ],
  kpis: [
    {
      id: 'fair-forward',
      label: 'Fair CIP forward',
      format: 'decimal',
      precision: 4,
      getValue: (out) => out.fairForward,
      getDeltaLabel: (out) => ({
        text: `Spot ${fmtForward(out.spotRate, out.pipScale)} · τ = ${out.tau.toFixed(3)}`,
        tone: 'neutral',
      }),
    },
    {
      id: 'forward-points',
      label: 'Forward points',
      format: 'decimal',
      precision: 1,
      getValue: (out) => out.forwardPoints,
      getDeltaLabel: (out) => {
        const gapSign = out.nonlinearityGapPoints >= 0 ? '+' : '';
        return {
          text: `×${out.pipScale.toLocaleString('en-US')} · Curvature ${gapSign}${out.nonlinearityGapPoints.toFixed(1)} pts`,
          tone:
            out.forwardPoints > 0.05
              ? 'positive'
              : out.forwardPoints < -0.05
                ? 'negative'
                : 'neutral',
        };
      },
    },
    {
      id: 'forward-premium',
      label: 'Forward premium / discount',
      format: 'percent',
      precision: 2,
      getValue: (out) => out.forwardPremiumPct,
      getDeltaLabel: (out) => ({
        text:
          out.forwardPremiumPct > 0.0001
            ? 'Base currency at premium'
            : out.forwardPremiumPct < -0.0001
              ? 'Base currency at discount'
              : 'At forward par',
        tone:
          out.forwardPremiumPct > 0.0001
            ? 'positive'
            : out.forwardPremiumPct < -0.0001
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'arbitrage-spread',
      label: 'Arbitrage spread',
      format: 'bps',
      precision: 1,
      getValue: (out) => out.arbSpreadBps,
      getDeltaLabel: (out) => ({
        text:
          out.arbitrageDirection === 'borrow-foreign-invest-domestic'
            ? 'Borrow f · invest d'
            : out.arbitrageDirection === 'borrow-domestic-invest-foreign'
              ? 'Borrow d · invest f'
              : 'Parity holds',
        tone:
          out.arbitrageDirection === 'no-arbitrage'
            ? 'neutral'
            : out.arbSpreadBps > 0
              ? 'positive'
              : 'negative',
      }),
    },
  ],
  presets: [
    {
      id: 'misquoted-12m-arb',
      label: '12M misquoted arbitrage',
      tag: '360d · +77 bps',
      params: {
        spotRate: 1.6535,
        domesticRate: 0.035,
        foreignRate: 0.05,
        maturityDays: 360,
        quotedForward: 1.69,
        pipScale: 10000,
      },
      intuitionNote:
        'A dealer forward quoted at 1.6900 sits 125 pips above the fair 1.6775 CIP rate, creating a riskless 76.8 bps covered return favoring domestic deposits.',
    },
    {
      id: 'swap-points-180d-curvature',
      label: '180D swap points nonlinearity',
      tag: '180d · +82 vs linear',
      params: {
        spotRate: 1.6555,
        domesticRate: 0.02,
        foreignRate: 0.03,
        maturityDays: 180,
        quotedForward: 1.6637,
        pipScale: 10000,
      },
      intuitionNote:
        'Compounding in the 1 + r_d·τ denominator pulls 180-day forward points down to +82.0 pips, visibly below the naive straight-line scaling ray.',
    },
    {
      id: 'gbp-eur-270d-discount',
      label: 'GBP/EUR 270D slight discount',
      tag: '270d · −2.8 pts',
      params: {
        spotRate: 0.8489,
        domesticRate: 0.0137,
        foreignRate: 0.01325,
        maturityDays: 270,
        quotedForward: 0.8486,
        pipScale: 10000,
      },
      intuitionNote:
        'A narrow 4.5 bps rate gap with foreign rates below domestic rates turns forward points slightly negative, placing the base currency at a modest discount.',
    },
    {
      id: 'jpy-aud-90d-carry',
      label: 'JPY/AUD 90D carry discount',
      tag: '90d · ×100 · −97.7 pts',
      params: {
        spotRate: 82.42,
        domesticRate: 0.0495,
        foreignRate: 0.0015,
        maturityDays: 90,
        quotedForward: 81.443,
        pipScale: 100,
      },
      intuitionNote:
        'High domestic AUD rates versus near-zero JPY rates force a steep 90-day forward discount; JPY quotation rules scale the difference by 100 instead of 10,000.',
    },
  ],
  storySteps: [
    {
      id: 'step-fair-cip',
      stepIndex: 1,
      title: 'Interest differentials anchor the fair forward rate',
      body: 'When the price-currency rate exceeds the base-currency rate, the forward trades above spot so higher foreign yield is offset by currency depreciation. Equal rates collapse forward points to exactly zero across every tenor.',
      params: {
        spotRate: 1.6535,
        domesticRate: 0.035,
        foreignRate: 0.05,
        maturityDays: 360,
        quotedForward: 1.6775,
        pipScale: 10000,
      },
      highlightVarKey: 'rf',
    },
    {
      id: 'step-curvature',
      stepIndex: 2,
      title: 'Denominator compounding bends the swap-points curve',
      body: 'Unlike the naive linear ray S(r_f − r_d)τ, exact money-market parity divides by 1 + r_d·τ. As maturity lengthens, this factor bends the curve slightly below linear scaling—explaining why 180-day points equal +82 rather than six times 14.',
      params: {
        spotRate: 1.6555,
        domesticRate: 0.02,
        foreignRate: 0.03,
        maturityDays: 180,
        quotedForward: 1.6637,
        pipScale: 10000,
      },
      highlightVarKey: 'days',
    },
    {
      id: 'step-arbitrage',
      stepIndex: 3,
      title: 'A misquoted forward unlocks riskless covered arbitrage',
      body: 'With a dealer forward at 1.6900 instead of 1.6775, hedging a 5% foreign deposit earns only 2.73% in domestic terms. Arbitrageurs borrow foreign currency, convert at spot, invest domestically at 3.50%, and lock the forward buyback to capture 76.8 bps.',
      params: {
        spotRate: 1.6535,
        domesticRate: 0.035,
        foreignRate: 0.05,
        maturityDays: 360,
        quotedForward: 1.69,
        pipScale: 10000,
      },
      highlightVarKey: 'fquote',
    },
    {
      id: 'step-jpy-scale',
      stepIndex: 4,
      title: 'Quotation convention sets the pip scaling factor',
      body: 'Most FX pairs quote to four decimals and multiply (F − S) by 10,000. JPY pairs quote to two decimals, so switching the convention to ×100 converts a −0.977 yen discount directly into −97.7 forward points.',
      params: {
        spotRate: 82.42,
        domesticRate: 0.0495,
        foreignRate: 0.0015,
        maturityDays: 90,
        quotedForward: 81.443,
        pipScale: 100,
      },
      highlightVarKey: 'scale',
    },
  ],
  compute: (params) => computeCoveredInterestParity(params),
};
