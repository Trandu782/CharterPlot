export const FCFF_SGR_VIEW_MODES = {
  CF_BRIDGE: 0,
  RESIDUAL_INCOME: 1,
  SGR_TRIAD: 2,
} as const;

/** Normalized to 1M shares so per-share figures match $M totals cleanly. */
export const SHARES_OUTSTANDING_M = 1.0;

export interface FcffFcfeRiSgrParams {
  [key: string]: number;
  viewMode: number;    // 0 = CF Bridge, 1 = Residual Income, 2 = SGR Triad
  ni: number;          // Net Income ($M)
  dep: number;         // Depreciation & amortization ($M)
  dWc: number;         // Change in working capital ($M; + = cash outflow)
  capEx: number;       // Capital expenditures ($M)
  intExpense: number;  // Pre-tax interest expense ($M)
  taxRate: number;     // Effective tax rate (decimal, e.g. 0.20)
  dDebt: number;       // Net new debt issuance ($M)
  bve: number;         // Beginning book value of equity BVE_{t-1} ($M)
  totalDebt: number;   // Beginning total debt ($M)
  re: number;          // Cost of equity r_e (decimal, e.g. 0.085)
  dividends: number;   // Cash dividends ($M)
}

export type BridgeStepKind = 'base' | 'add' | 'sub' | 'total' | 'reference';

export interface CashFlowBridgeStep {
  id: string;
  shortLabel: string;
  label: string;
  start: number;
  end: number;
  delta: number;
  kind: BridgeStepKind;
}

export interface SgrTriadBar {
  id: 'div-sgr' | 'fcfe-sgr' | 'fcff-sgr';
  label: string;
  shortLabel: string;
  sgr: number;
  reinvestmentRate: number;
  payoutRatio: number;
  returnRate: number;
  returnLabel: string;
  payoutLabel: string;
}

export interface FcffFcfeRiSgrResult {
  // Sanitized echoes
  ni: number;
  dep: number;
  dWc: number;
  capEx: number;
  intExpense: number;
  taxRate: number;
  dDebt: number;
  bve: number;
  totalDebt: number;
  re: number;
  dividends: number;

  // Cash-flow bridge (LM 6 Eq. 4-13)
  cfo: number;
  afterTaxInterest: number;
  fcfe: number;
  fcff: number;
  ebt: number;
  ebitda: number;
  fcffEbitda: number;
  fcffIdentityDiff: number;
  fcfeFromFcff: number;
  fcfeIdentityDiff: number;
  ebitdaToFcffGap: number;

  // Target debt ratio reference (LM 6 Eq. 7-10)
  totalCapital: number;
  debtRatio: number;
  netInvestment: number;
  targetDrDebtIssuance: number;
  fcfeFromTargetDr: number;
  drDebtGap: number;

  // Residual income per share (LM 6 Eq. 14; 1M shares)
  eps: number;
  bvps: number;
  equityCharge: number;
  residualIncome: number;
  roe: number;
  economicSpread: number;
  isValueCreating: boolean;

  // SGR Triad (LM 6 Eq. 20-22)
  nopat: number;
  roic: number;
  divPayoutRatio: number;
  divRetentionRate: number;
  divSgr: number;
  fcfePayoutRatio: number;
  fcfeReinvestmentRate: number;
  fcfeSgr: number;
  fcffPayoutRatio: number;
  fcffReinvestmentRate: number;
  fcffSgr: number;
  sgrSpreadDivVsFcfe: number;

  // Chart data
  bridgeSteps: CashFlowBridgeStep[];
  sgrBars: SgrTriadBar[];
}

export interface SgrIsoGrid {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

/** Defaults match LM 6 Excelitate FCFE baseline and Swisserv capital structure. */
export const DEFAULT_FCFF_SGR_PARAMS: FcffFcfeRiSgrParams = {
  viewMode: FCFF_SGR_VIEW_MODES.CF_BRIDGE,
  ni: 4.8,
  dep: 0.7,
  dWc: 4.0,
  capEx: 2.0,
  intExpense: 0.84,
  taxRate: 0.2,
  dDebt: 0.6,
  bve: 14.0,
  totalDebt: 9.333,
  re: 0.085,
  dividends: 2.0,
};

function sanitize(value: number, fallback: number, min: number, max: number): number {
  const raw = Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, raw));
}

export function computeFcffFcfeRiSgr(params: FcffFcfeRiSgrParams): FcffFcfeRiSgrResult {
  const ni = sanitize(params.ni, DEFAULT_FCFF_SGR_PARAMS.ni, -50, 100);
  const dep = sanitize(params.dep, DEFAULT_FCFF_SGR_PARAMS.dep, 0, 50);
  const dWc = sanitize(params.dWc, DEFAULT_FCFF_SGR_PARAMS.dWc, -50, 50);
  const capEx = sanitize(params.capEx, DEFAULT_FCFF_SGR_PARAMS.capEx, 0, 100);
  const intExpense = sanitize(params.intExpense, DEFAULT_FCFF_SGR_PARAMS.intExpense, 0, 50);
  const taxRate = sanitize(params.taxRate, DEFAULT_FCFF_SGR_PARAMS.taxRate, 0, 0.99);
  const dDebt = sanitize(params.dDebt, DEFAULT_FCFF_SGR_PARAMS.dDebt, -50, 50);
  const bve = sanitize(params.bve, DEFAULT_FCFF_SGR_PARAMS.bve, 0.01, 500);
  const totalDebt = sanitize(params.totalDebt, DEFAULT_FCFF_SGR_PARAMS.totalDebt, 0, 500);
  const re = sanitize(params.re, DEFAULT_FCFF_SGR_PARAMS.re, 0.001, 0.5);
  const dividends = sanitize(params.dividends, DEFAULT_FCFF_SGR_PARAMS.dividends, 0, 100);

  // LM 6 Eq. 4-6: CFO and FCFE
  const cfo = ni + dep - dWc;
  const fcfe = cfo - capEx + dDebt;

  // LM 6 Eq. 11-13: FCFF (CFO & EBITDA forms) and FCFE bridge
  const afterTaxInterest = intExpense * (1 - taxRate);
  const fcff = cfo + afterTaxInterest - capEx;
  const oneMinusT = Math.max(0.01, 1 - taxRate);
  const ebt = ni / oneMinusT;
  const ebitda = ebt + intExpense + dep;
  const fcffEbitda = ebitda * (1 - taxRate) + dep * taxRate - capEx - dWc;
  const fcffIdentityDiff = Math.abs(fcff - fcffEbitda);
  const fcfeFromFcff = fcff - afterTaxInterest + dDebt;
  const fcfeIdentityDiff = Math.abs(fcfe - fcfeFromFcff);
  const ebitdaToFcffGap = ebitda - fcff;

  // LM 6 Eq. 7-10: Target debt ratio form
  const totalCapital = bve + totalDebt;
  const debtRatio = totalCapital > 0 ? totalDebt / totalCapital : 0;
  const netInvestment = capEx - dep + dWc;
  const targetDrDebtIssuance = debtRatio * netInvestment;
  const fcfeFromTargetDr = ni - (1 - debtRatio) * netInvestment;
  const drDebtGap = dDebt - targetDrDebtIssuance;

  // LM 6 Eq. 14: Residual income per share (1M shares)
  const eps = ni / SHARES_OUTSTANDING_M;
  const bvps = bve / SHARES_OUTSTANDING_M;
  const equityCharge = re * bvps;
  const residualIncome = eps - equityCharge;
  const roe = bve > 0 ? ni / bve : 0;
  const economicSpread = roe - re;
  const isValueCreating = residualIncome >= 0;

  // LM 6 Eq. 20-22: Sustainable Growth Rate Triad
  const nopat = ni + afterTaxInterest;
  const roic = totalCapital > 0 ? nopat / totalCapital : 0;

  const hasPositiveNi = Math.abs(ni) > 1e-9 && ni > 0;
  const hasPositiveNopat = Math.abs(nopat) > 1e-9 && nopat > 0;

  const divPayoutRatio = hasPositiveNi ? dividends / ni : 0;
  const divRetentionRate = hasPositiveNi ? 1 - divPayoutRatio : 0;
  const divSgr = divRetentionRate * roe;

  const fcfePayoutRatio = hasPositiveNi ? fcfe / ni : 0;
  const fcfeReinvestmentRate = hasPositiveNi ? 1 - fcfePayoutRatio : 0;
  const fcfeSgr = fcfeReinvestmentRate * roe;

  // Note: LM 6 PDF p. 196 prints "FCFE/NOPAT" as a label typo while computing FCFF/NOPAT.
  const fcffPayoutRatio = hasPositiveNopat ? fcff / nopat : 0;
  const fcffReinvestmentRate = hasPositiveNopat ? 1 - fcffPayoutRatio : 0;
  const fcffSgr = fcffReinvestmentRate * roic;

  const sgrSpreadDivVsFcfe = divSgr - fcfeSgr;

  // Waterfall bridge steps: NI -> CFO -> FCFF -> FCFE, plus EBITDA benchmark column
  const afterDep = ni + dep;
  const afterWc = afterDep - dWc; // = cfo
  const afterIntAdd = cfo + afterTaxInterest;
  const afterCapEx = afterIntAdd - capEx; // = fcff
  const afterIntSub = fcff - afterTaxInterest;
  const afterDebt = afterIntSub + dDebt; // = fcfe

  const bridgeSteps: CashFlowBridgeStep[] = [
    {
      id: 'ebitda',
      shortLabel: 'EBITDA',
      label: 'EBITDA (pre-tax benchmark)',
      start: 0,
      end: ebitda,
      delta: ebitda,
      kind: 'reference',
    },
    {
      id: 'ni',
      shortLabel: 'NI',
      label: 'Net income',
      start: 0,
      end: ni,
      delta: ni,
      kind: 'base',
    },
    {
      id: 'dep',
      shortLabel: '+Dep',
      label: 'Depreciation',
      start: ni,
      end: afterDep,
      delta: dep,
      kind: 'add',
    },
    {
      id: 'dwc',
      shortLabel: '−ΔWC',
      label: 'Working capital change',
      start: afterDep,
      end: afterWc,
      delta: -dWc,
      kind: -dWc >= 0 ? 'add' : 'sub',
    },
    {
      id: 'cfo',
      shortLabel: 'CFO',
      label: 'Cash flow from operations',
      start: 0,
      end: cfo,
      delta: cfo,
      kind: 'total',
    },
    {
      id: 'int-add',
      shortLabel: '+Int(1−t)',
      label: 'After-tax interest add-back',
      start: cfo,
      end: afterIntAdd,
      delta: afterTaxInterest,
      kind: 'add',
    },
    {
      id: 'capex',
      shortLabel: '−CapEx',
      label: 'Capital expenditures',
      start: afterIntAdd,
      end: afterCapEx,
      delta: -capEx,
      kind: 'sub',
    },
    {
      id: 'fcff',
      shortLabel: 'FCFF',
      label: 'Free cash flow to firm',
      start: 0,
      end: fcff,
      delta: fcff,
      kind: 'total',
    },
    {
      id: 'int-sub',
      shortLabel: '−Int(1−t)',
      label: 'After-tax interest paid',
      start: fcff,
      end: afterIntSub,
      delta: -afterTaxInterest,
      kind: 'sub',
    },
    {
      id: 'ddebt',
      shortLabel: '+ΔDebt',
      label: 'Net new debt issuance',
      start: afterIntSub,
      end: afterDebt,
      delta: dDebt,
      kind: dDebt >= 0 ? 'add' : 'sub',
    },
    {
      id: 'fcfe',
      shortLabel: 'FCFE',
      label: 'Free cash flow to equity',
      start: 0,
      end: fcfe,
      delta: fcfe,
      kind: 'total',
    },
  ];

  const sgrBars: SgrTriadBar[] = [
    {
      id: 'div-sgr',
      label: 'Dividend SGR',
      shortLabel: 'Div SGR',
      sgr: divSgr,
      reinvestmentRate: divRetentionRate,
      payoutRatio: divPayoutRatio,
      returnRate: roe,
      returnLabel: 'ROE',
      payoutLabel: 'Div / NI',
    },
    {
      id: 'fcfe-sgr',
      label: 'FCFE SGR',
      shortLabel: 'FCFE SGR',
      sgr: fcfeSgr,
      reinvestmentRate: fcfeReinvestmentRate,
      payoutRatio: fcfePayoutRatio,
      returnRate: roe,
      returnLabel: 'ROE',
      payoutLabel: 'FCFE / NI',
    },
    {
      id: 'fcff-sgr',
      label: 'FCFF SGR',
      shortLabel: 'FCFF SGR',
      sgr: fcffSgr,
      reinvestmentRate: fcffReinvestmentRate,
      payoutRatio: fcffPayoutRatio,
      returnRate: roic,
      returnLabel: 'ROIC',
      payoutLabel: 'FCFF / NOPAT',
    },
  ];

  return {
    ni,
    dep,
    dWc,
    capEx,
    intExpense,
    taxRate,
    dDebt,
    bve,
    totalDebt,
    re,
    dividends,
    cfo,
    afterTaxInterest,
    fcfe,
    fcff,
    ebt,
    ebitda,
    fcffEbitda,
    fcffIdentityDiff,
    fcfeFromFcff,
    fcfeIdentityDiff,
    ebitdaToFcffGap,
    totalCapital,
    debtRatio,
    netInvestment,
    targetDrDebtIssuance,
    fcfeFromTargetDr,
    drDebtGap,
    eps,
    bvps,
    equityCharge,
    residualIncome,
    roe,
    economicSpread,
    isValueCreating,
    nopat,
    roic,
    divPayoutRatio,
    divRetentionRate,
    divSgr,
    fcfePayoutRatio,
    fcfeReinvestmentRate,
    fcfeSgr,
    fcffPayoutRatio,
    fcffReinvestmentRate,
    fcffSgr,
    sgrSpreadDivVsFcfe,
    bridgeSteps,
    sgrBars,
  };
}

/**
 * Iso-SGR sensitivity grid across Reinvestment Rate [0.05..0.90] (x)
 * and Return on Equity / Capital [0.04..0.40] (y).
 * Matches SensitivityGrid2D: values[yIdx][xIdx] = x * y.
 */
export function computeSgrIsoGrid(
  _params: FcffFcfeRiSgrParams,
  gridSize = 26,
): SgrIsoGrid {
  const size = Math.max(4, Math.min(80, Math.round(Number.isFinite(gridSize) ? gridSize : 26)));
  const xMin = 0.05;
  const xMax = 0.9;
  const yMin = 0.04;
  const yMax = 0.4;

  const xValues: number[] = [];
  const yValues: number[] = [];

  for (let i = 0; i < size; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (size - 1));
    yValues.push(yMin + ((yMax - yMin) * i) / (size - 1));
  }

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const ret = yValues[yIdx] ?? yMin;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < size; xIdx++) {
      const rr = xValues[xIdx] ?? xMin;
      const sgr = rr * ret;
      row.push(sgr);
      if (sgr < minVal) minVal = sgr;
      if (sgr > maxVal) maxVal = sgr;
    }
    values.push(row);
  }

  return {
    xValues,
    yValues,
    values,
    minVal: Number.isFinite(minVal) ? minVal : 0.002,
    clampedMaxVal: Number.isFinite(maxVal) ? maxVal : 0.36,
  };
}
