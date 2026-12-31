/**
 * Pure TypeScript math engine for CFA Level I (2027) Volume 5, Learning Module 12:
 * APT & Four-Factor Cost-of-Equity Attribution Model (Equations 12–13, Exhibits 9–10).
 *
 * Zero React, DOM, window, or Next.js imports. Deterministic and safe for Node/workers.
 */

export const APT_FOUR_FACTOR_VIEW_MODES = {
  WATERFALL: 0,
  BETAS_PEERS: 1,
} as const;

export type AptFourFactorViewMode =
  (typeof APT_FOUR_FACTOR_VIEW_MODES)[keyof typeof APT_FOUR_FACTOR_VIEW_MODES];

export interface AptFourFactorParams {
  [key: string]: number;
  viewMode: number;
  /** Annual risk-free rate (decimal, e.g. 0.056 for 5.60%). */
  rf: number;
  /** Market factor sensitivity (beta_{i, Market}). */
  betaMkt: number;
  /** Size factor sensitivity (beta_{i, SMB}; negative = large-cap tilt). */
  betaSmb: number;
  /** Value factor sensitivity (beta_{i, HML}; negative = growth tilt). */
  betaHml: number;
  /** Momentum factor sensitivity (beta_{i, UMD}; negative = contrarian tilt). */
  betaUmd: number;
  /** Monthly expected market risk premium E(r_m - r_f)_m (decimal). */
  monthlyPremMkt: number;
  /** Monthly expected size risk premium E(SMB)_m (decimal). */
  monthlyPremSmb: number;
  /** Monthly expected value risk premium E(HML)_m (decimal). */
  monthlyPremHml: number;
  /** Monthly expected momentum risk premium E(UMD)_m (decimal). */
  monthlyPremUmd: number;
}

export interface Exhibit9Stock {
  id: 'nvda' | 'aapl' | 'msft' | 'mstr';
  ticker: 'NVDA' | 'AAPL' | 'MSFT' | 'MSTR';
  name: string;
  styleSummary: string;
  betaMkt: number;
  betaSmb: number;
  betaHml: number;
  betaUmd: number;
}

export const EXHIBIT_9_STOCKS: readonly Exhibit9Stock[] = [
  {
    id: 'nvda',
    ticker: 'NVDA',
    name: 'NVIDIA',
    styleSummary: 'High-beta large growth',
    betaMkt: 1.58,
    betaSmb: -0.34,
    betaHml: -1.17,
    betaUmd: -0.27,
  },
  {
    id: 'aapl',
    ticker: 'AAPL',
    name: 'Apple',
    styleSummary: 'Large-cap growth',
    betaMkt: 1.36,
    betaSmb: -0.4,
    betaHml: -0.46,
    betaUmd: 0.08,
  },
  {
    id: 'msft',
    ticker: 'MSFT',
    name: 'Microsoft',
    styleSummary: 'Defensive large growth',
    betaMkt: 0.96,
    betaSmb: -0.58,
    betaHml: -0.48,
    betaUmd: 0.03,
  },
  {
    id: 'mstr',
    ticker: 'MSTR',
    name: 'MicroStrategy',
    styleSummary: 'High-beta small tilt',
    betaMkt: 1.86,
    betaSmb: 3.21,
    betaHml: -1.01,
    betaUmd: -0.59,
  },
] as const;

export const DEFAULT_APT_FOUR_FACTOR_PARAMS: AptFourFactorParams = {
  viewMode: APT_FOUR_FACTOR_VIEW_MODES.WATERFALL,
  rf: 0.056,
  betaMkt: 1.58,
  betaSmb: -0.34,
  betaHml: -1.17,
  betaUmd: -0.27,
  monthlyPremMkt: 0.0069,
  monthlyPremSmb: 0.0018,
  monthlyPremHml: 0.0034,
  monthlyPremUmd: 0.0063,
};

export type WaterfallStepKind = 'base' | 'market' | 'add' | 'sub' | 'total';

export interface AptWaterfallStep {
  id: 'rf' | 'market' | 'size' | 'value' | 'momentum' | 'total';
  label: string;
  shortLabel: string;
  kind: WaterfallStepKind;
  delta: number;
  start: number;
  end: number;
}

export interface AptFactorProfileEntry {
  id: 'market' | 'size' | 'value' | 'momentum';
  label: string;
  shortLabel: string;
  beta: number;
  monthlyPremium: number;
  annualPremium: number;
  contribution: number;
  tiltLabel: string;
}

export interface AptPeerEvaluation {
  id: Exhibit9Stock['id'];
  ticker: Exhibit9Stock['ticker'];
  name: string;
  styleSummary: string;
  betaMkt: number;
  betaSmb: number;
  betaHml: number;
  betaUmd: number;
  marketContrib: number;
  sizeContrib: number;
  valueContrib: number;
  momentumContrib: number;
  capmExpectedReturn: number;
  fourFactorExpectedReturn: number;
  styleOffsetTotal: number;
  isMatchedActive: boolean;
}

export interface AptFourFactorResult {
  viewMode: AptFourFactorViewMode;
  rf: number;
  betaMkt: number;
  betaSmb: number;
  betaHml: number;
  betaUmd: number;
  monthlyPremMkt: number;
  monthlyPremSmb: number;
  monthlyPremHml: number;
  monthlyPremUmd: number;
  annualPremMkt: number;
  annualPremSmb: number;
  annualPremHml: number;
  annualPremUmd: number;
  marketContrib: number;
  sizeContrib: number;
  valueContrib: number;
  momentumContrib: number;
  capmExpectedReturn: number;
  fourFactorExpectedReturn: number;
  styleOffsetTotal: number;
  matchedPeerTicker: Exhibit9Stock['ticker'] | null;
  waterfallSteps: AptWaterfallStep[];
  factorProfile: AptFactorProfileEntry[];
  peers: AptPeerEvaluation[];
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function marketTiltLabel(beta: number): string {
  if (beta > 1.05) return 'Aggressive';
  if (beta < 0.95) return 'Defensive';
  return 'Market-like';
}

function styleTiltLabel(
  beta: number,
  positiveLabel: string,
  negativeLabel: string,
): string {
  if (beta > 0.05) return positiveLabel;
  if (beta < -0.05) return negativeLabel;
  return 'Neutral';
}

function isClose(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

export function computeAptFourFactor(
  params: AptFourFactorParams,
): AptFourFactorResult {
  const rawView = Math.round(
    finiteOr(params.viewMode, DEFAULT_APT_FOUR_FACTOR_PARAMS.viewMode),
  );
  const viewMode: AptFourFactorViewMode =
    rawView === APT_FOUR_FACTOR_VIEW_MODES.BETAS_PEERS
      ? APT_FOUR_FACTOR_VIEW_MODES.BETAS_PEERS
      : APT_FOUR_FACTOR_VIEW_MODES.WATERFALL;

  const rf = finiteOr(params.rf, DEFAULT_APT_FOUR_FACTOR_PARAMS.rf);
  const betaMkt = finiteOr(params.betaMkt, DEFAULT_APT_FOUR_FACTOR_PARAMS.betaMkt);
  const betaSmb = finiteOr(params.betaSmb, DEFAULT_APT_FOUR_FACTOR_PARAMS.betaSmb);
  const betaHml = finiteOr(params.betaHml, DEFAULT_APT_FOUR_FACTOR_PARAMS.betaHml);
  const betaUmd = finiteOr(params.betaUmd, DEFAULT_APT_FOUR_FACTOR_PARAMS.betaUmd);

  const monthlyPremMkt = finiteOr(
    params.monthlyPremMkt,
    DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremMkt,
  );
  const monthlyPremSmb = finiteOr(
    params.monthlyPremSmb,
    DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremSmb,
  );
  const monthlyPremHml = finiteOr(
    params.monthlyPremHml,
    DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremHml,
  );
  const monthlyPremUmd = finiteOr(
    params.monthlyPremUmd,
    DEFAULT_APT_FOUR_FACTOR_PARAMS.monthlyPremUmd,
  );

  // Annualize monthly factor premiums (LM 12 Exhibit 10)
  const annualPremMkt = 12 * monthlyPremMkt;
  const annualPremSmb = 12 * monthlyPremSmb;
  const annualPremHml = 12 * monthlyPremHml;
  const annualPremUmd = 12 * monthlyPremUmd;

  // Individual factor contributions (LM 12 Eq. 12–13)
  const marketContrib = betaMkt * annualPremMkt;
  const sizeContrib = betaSmb * annualPremSmb;
  const valueContrib = betaHml * annualPremHml;
  const momentumContrib = betaUmd * annualPremUmd;

  const capmExpectedReturn = rf + marketContrib;
  const fourFactorExpectedReturn =
    rf + marketContrib + sizeContrib + valueContrib + momentumContrib;
  const styleOffsetTotal = fourFactorExpectedReturn - capmExpectedReturn;

  // Build waterfall steps from r_f -> + Market -> Size -> Value -> Momentum -> Four-Factor E[r]
  const afterRf = rf;
  const afterMkt = afterRf + marketContrib;
  const afterSmb = afterMkt + sizeContrib;
  const afterHml = afterSmb + valueContrib;
  const afterUmd = afterHml + momentumContrib;

  const waterfallSteps: AptWaterfallStep[] = [
    {
      id: 'rf',
      label: 'Risk-free rate (r_f)',
      shortLabel: 'r_f',
      kind: 'base',
      delta: rf,
      start: 0,
      end: afterRf,
    },
    {
      id: 'market',
      label: 'Market factor',
      shortLabel: 'Market',
      kind: marketContrib < 0 ? 'sub' : 'market',
      delta: marketContrib,
      start: afterRf,
      end: afterMkt,
    },
    {
      id: 'size',
      label: 'Size (SMB)',
      shortLabel: 'SMB',
      kind: sizeContrib < 0 ? 'sub' : 'add',
      delta: sizeContrib,
      start: afterMkt,
      end: afterSmb,
    },
    {
      id: 'value',
      label: 'Value (HML)',
      shortLabel: 'HML',
      kind: valueContrib < 0 ? 'sub' : 'add',
      delta: valueContrib,
      start: afterSmb,
      end: afterHml,
    },
    {
      id: 'momentum',
      label: 'Momentum (UMD)',
      shortLabel: 'UMD',
      kind: momentumContrib < 0 ? 'sub' : 'add',
      delta: momentumContrib,
      start: afterHml,
      end: afterUmd,
    },
    {
      id: 'total',
      label: 'Four-factor E[r]',
      shortLabel: '4-Factor',
      kind: 'total',
      delta: fourFactorExpectedReturn,
      start: 0,
      end: fourFactorExpectedReturn,
    },
  ];

  const factorProfile: AptFactorProfileEntry[] = [
    {
      id: 'market',
      label: 'Market (r_m − r_f)',
      shortLabel: 'Market',
      beta: betaMkt,
      monthlyPremium: monthlyPremMkt,
      annualPremium: annualPremMkt,
      contribution: marketContrib,
      tiltLabel: marketTiltLabel(betaMkt),
    },
    {
      id: 'size',
      label: 'Size (SMB)',
      shortLabel: 'Size (SMB)',
      beta: betaSmb,
      monthlyPremium: monthlyPremSmb,
      annualPremium: annualPremSmb,
      contribution: sizeContrib,
      tiltLabel: styleTiltLabel(betaSmb, 'Small-cap', 'Large-cap'),
    },
    {
      id: 'value',
      label: 'Value (HML)',
      shortLabel: 'Value (HML)',
      beta: betaHml,
      monthlyPremium: monthlyPremHml,
      annualPremium: annualPremHml,
      contribution: valueContrib,
      tiltLabel: styleTiltLabel(betaHml, 'Value', 'Growth'),
    },
    {
      id: 'momentum',
      label: 'Momentum (UMD)',
      shortLabel: 'Mom (UMD)',
      beta: betaUmd,
      monthlyPremium: monthlyPremUmd,
      annualPremium: annualPremUmd,
      contribution: momentumContrib,
      tiltLabel: styleTiltLabel(betaUmd, 'Momentum', 'Contrarian'),
    },
  ];

  let matchedPeerTicker: Exhibit9Stock['ticker'] | null = null;
  const peers: AptPeerEvaluation[] = EXHIBIT_9_STOCKS.map((stock) => {
    const pMkt = stock.betaMkt * annualPremMkt;
    const pSmb = stock.betaSmb * annualPremSmb;
    const pHml = stock.betaHml * annualPremHml;
    const pUmd = stock.betaUmd * annualPremUmd;
    const pCapm = rf + pMkt;
    const pFour = rf + pMkt + pSmb + pHml + pUmd;
    const pOffset = pFour - pCapm;
    const isMatchedActive =
      isClose(betaMkt, stock.betaMkt) &&
      isClose(betaSmb, stock.betaSmb) &&
      isClose(betaHml, stock.betaHml) &&
      isClose(betaUmd, stock.betaUmd);

    if (isMatchedActive) {
      matchedPeerTicker = stock.ticker;
    }

    return {
      id: stock.id,
      ticker: stock.ticker,
      name: stock.name,
      styleSummary: stock.styleSummary,
      betaMkt: stock.betaMkt,
      betaSmb: stock.betaSmb,
      betaHml: stock.betaHml,
      betaUmd: stock.betaUmd,
      marketContrib: pMkt,
      sizeContrib: pSmb,
      valueContrib: pHml,
      momentumContrib: pUmd,
      capmExpectedReturn: pCapm,
      fourFactorExpectedReturn: pFour,
      styleOffsetTotal: pOffset,
      isMatchedActive,
    };
  });

  return {
    viewMode,
    rf,
    betaMkt,
    betaSmb,
    betaHml,
    betaUmd,
    monthlyPremMkt,
    monthlyPremSmb,
    monthlyPremHml,
    monthlyPremUmd,
    annualPremMkt,
    annualPremSmb,
    annualPremHml,
    annualPremUmd,
    marketContrib,
    sizeContrib,
    valueContrib,
    momentumContrib,
    capmExpectedReturn,
    fourFactorExpectedReturn,
    styleOffsetTotal,
    matchedPeerTicker,
    waterfallSteps,
    factorProfile,
    peers,
  };
}
