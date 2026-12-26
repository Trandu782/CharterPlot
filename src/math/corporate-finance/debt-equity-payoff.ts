export interface DebtEquityPayoffParams {
  /** 0 = Leverage sensitivity (Example 1), 1 = Financing choice (Example 2) */
  mode: number;
  totalAssets: number;
  debtShare: number;
  debtRate: number;
  baseRevenue: number;
  fixedOpEx: number;
  revenueShock: number;
  firmValueProbe: number;
  newInvestment: number;
  investmentReturn: number;
  initialCash: number;
  [key: string]: number;
}

export const DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS: DebtEquityPayoffParams = {
  mode: 0,
  totalAssets: 100,
  debtShare: 0.75,
  debtRate: 0.2,
  baseRevenue: 100,
  fixedOpEx: 70,
  revenueShock: 0,
  firmValueProbe: 100,
  newInvestment: 20,
  investmentReturn: 0.3,
  initialCash: 30,
};

export interface PayoffCurvePoint {
  firmValue: number;
  equityPayoff: number;
  debtPayoff: number;
  totalPayoff: number;
  isSolvent: boolean;
}

export interface RoeShockPoint {
  revenueShock: number;
  revenue: number;
  ebit: number;
  roa: number;
  allEquityNetIncome: number;
  allEquityRoe: number;
  leveredNetIncome: number;
  leveredRoe: number;
}

export interface FinancingOptionResult {
  id: 'issue-shares' | 'borrow' | 'cash';
  label: string;
  debt: number;
  equity: number;
  assets: number;
  cashRemaining: number;
  incrementalInterest: number;
  netIncome: number;
  roe: number;
  feasible: boolean;
}

export interface FinancingChoiceSummary {
  baseEquity: number;
  baseNetIncome: number;
  baseRoe: number;
  newInvestment: number;
  investmentReturn: number;
  incrementalRevenue: number;
  newRevenue: number;
  newEbit: number;
  cashShortfall: number;
  issueShares: FinancingOptionResult;
  borrow: FinancingOptionResult;
  cash: FinancingOptionResult;
  options: FinancingOptionResult[];
}

export interface DebtEquityPayoffOutput {
  mode: 0 | 1;
  totalAssets: number;
  debtShare: number;
  equityShare: number;
  debt: number;
  equity: number;
  debtToEquity: number;
  debtRate: number;
  baseRevenue: number;
  fixedOpEx: number;
  revenueShock: number;
  firmValueProbe: number;
  initialCash: number;
  newInvestment: number;
  investmentReturn: number;
  /** Payoffs at firmValueProbe */
  solvencyThreshold: number;
  equityPayoff: number;
  debtPayoff: number;
  totalPayoff: number;
  isSolvent: boolean;
  /** Operating & ROE metrics at current revenueShock */
  shockedRevenue: number;
  ebit: number;
  roa: number;
  interestExpense: number;
  allEquityNetIncome: number;
  allEquityRoe: number;
  leveredNetIncome: number;
  leveredRoe: number;
  leveredRoeIdentity: number;
  leverageEffect: number;
  /** Analytical thresholds in revenue-shock space */
  breakevenShock: number;
  zeroRoeLeveredShock: number;
  zeroRoeAllEquityShock: number;
  /** Curve arrays for Mode 0 */
  payoffMaxV: number;
  payoffCurve: PayoffCurvePoint[];
  roeShockCurve: RoeShockPoint[];
  /** Comparison results for Mode 1 */
  financingChoices: FinancingChoiceSummary;
}

const MIN_ASSETS = 50;
const MAX_ASSETS = 500;
const MIN_DEBT_SHARE = 0;
const MAX_DEBT_SHARE = 0.9;
const MIN_DEBT_RATE = 0;
const MAX_DEBT_RATE = 0.35;
const MIN_REVENUE = 20;
const MAX_REVENUE = 400;
const MIN_OPEX = 0;
const MAX_OPEX = 300;
const MIN_SHOCK = -0.5;
const MAX_SHOCK = 0.5;
const MIN_PROBE_V = 0;
const MAX_PROBE_V = 500;
const MIN_INVESTMENT = 5;
const MAX_INVESTMENT = 100;
const MIN_INV_RETURN = 0;
const MAX_INV_RETURN = 0.6;
const MIN_CASH = 0;
const MAX_CASH = 200;
const MIN_EQUITY_GUARD = 1e-6;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeFinite(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function computeEquityPayoff(firmValue: number, debt: number): number {
  const v = Math.max(0, sanitizeFinite(firmValue, 0));
  const d = Math.max(0, sanitizeFinite(debt, 0));
  return Math.max(v - d, 0);
}

export function computeDebtPayoff(firmValue: number, debt: number): number {
  const v = Math.max(0, sanitizeFinite(firmValue, 0));
  const d = Math.max(0, sanitizeFinite(debt, 0));
  return Math.min(v, d);
}

export function computeDebtEquityPayoff(
  rawParams: Partial<DebtEquityPayoffParams> = {},
): DebtEquityPayoffOutput {
  const dflt = DEFAULT_DEBT_EQUITY_PAYOFF_PARAMS;

  const rawMode = sanitizeFinite(rawParams.mode, dflt.mode);
  const mode: 0 | 1 = rawMode >= 0.5 ? 1 : 0;

  const totalAssets = clamp(
    sanitizeFinite(rawParams.totalAssets, dflt.totalAssets),
    MIN_ASSETS,
    MAX_ASSETS,
  );
  const debtShare = clamp(
    sanitizeFinite(rawParams.debtShare, dflt.debtShare),
    MIN_DEBT_SHARE,
    MAX_DEBT_SHARE,
  );
  const equityShare = 1 - debtShare;
  const debtRate = clamp(
    sanitizeFinite(rawParams.debtRate, dflt.debtRate),
    MIN_DEBT_RATE,
    MAX_DEBT_RATE,
  );
  const baseRevenue = clamp(
    sanitizeFinite(rawParams.baseRevenue, dflt.baseRevenue),
    MIN_REVENUE,
    MAX_REVENUE,
  );
  const fixedOpEx = clamp(
    sanitizeFinite(rawParams.fixedOpEx, dflt.fixedOpEx),
    MIN_OPEX,
    MAX_OPEX,
  );
  const revenueShock = clamp(
    sanitizeFinite(rawParams.revenueShock, dflt.revenueShock),
    MIN_SHOCK,
    MAX_SHOCK,
  );
  const firmValueProbe = clamp(
    sanitizeFinite(rawParams.firmValueProbe, dflt.firmValueProbe),
    MIN_PROBE_V,
    MAX_PROBE_V,
  );
  const newInvestment = clamp(
    sanitizeFinite(rawParams.newInvestment, dflt.newInvestment),
    MIN_INVESTMENT,
    MAX_INVESTMENT,
  );
  const investmentReturn = clamp(
    sanitizeFinite(rawParams.investmentReturn, dflt.investmentReturn),
    MIN_INV_RETURN,
    MAX_INV_RETURN,
  );
  const initialCash = clamp(
    sanitizeFinite(rawParams.initialCash, dflt.initialCash),
    MIN_CASH,
    MAX_CASH,
  );

  // Capital structure
  const debt = totalAssets * debtShare;
  const equity = Math.max(MIN_EQUITY_GUARD, totalAssets * equityShare);
  const debtToEquity = debt / equity;
  const interestExpense = debt * debtRate;

  // Payoffs at firmValueProbe
  const solvencyThreshold = debt;
  const equityPayoff = computeEquityPayoff(firmValueProbe, debt);
  const debtPayoff = computeDebtPayoff(firmValueProbe, debt);
  const totalPayoff = equityPayoff + debtPayoff;
  const isSolvent = firmValueProbe >= debt;

  // Operating & ROE metrics at current revenueShock (pre-tax, fixed OpEx)
  const shockedRevenue = baseRevenue * (1 + revenueShock);
  const ebit = shockedRevenue - fixedOpEx;
  const roa = ebit / totalAssets;
  const allEquityNetIncome = ebit;
  const allEquityRoe = ebit / totalAssets;
  const leveredNetIncome = ebit - interestExpense;
  const leveredRoe = leveredNetIncome / equity;
  const leveredRoeIdentity = roa + (roa - debtRate) * debtToEquity;
  const leverageEffect = leveredRoe - allEquityRoe;

  // Analytical shock thresholds (baseRevenue >= 20 guaranteed)
  const breakevenShock = (fixedOpEx + debtRate * totalAssets) / baseRevenue - 1;
  const zeroRoeLeveredShock = (fixedOpEx + interestExpense) / baseRevenue - 1;
  const zeroRoeAllEquityShock = fixedOpEx / baseRevenue - 1;

  // Payoff curve across firm value V, explicitly including V = D and V = probe
  const payoffMaxV = Math.max(
    200,
    Math.ceil((Math.max(totalAssets * 2, debt * 1.4, firmValueProbe * 1.15, 250)) / 50) * 50,
  );
  const vSet = new Set<number>();
  const vSteps = 40;
  for (let i = 0; i <= vSteps; i++) {
    vSet.add(Number(((payoffMaxV * i) / vSteps).toFixed(4)));
  }
  vSet.add(Number(debt.toFixed(4)));
  vSet.add(Number(firmValueProbe.toFixed(4)));

  const sortedVs = Array.from(vSet).sort((a, b) => a - b);
  const payoffCurve: PayoffCurvePoint[] = sortedVs.map((v) => {
    const eqPay = computeEquityPayoff(v, debt);
    const dtPay = computeDebtPayoff(v, debt);
    return {
      firmValue: v,
      equityPayoff: eqPay,
      debtPayoff: dtPay,
      totalPayoff: eqPay + dtPay,
      isSolvent: v >= debt,
    };
  });

  // ROE vs Revenue shock curve from -50% to +50% in 5% increments
  const roeShockCurve: RoeShockPoint[] = [];
  for (let i = -10; i <= 10; i++) {
    const shock = Number((i * 0.05).toFixed(4));
    const rev = baseRevenue * (1 + shock);
    const opIncome = rev - fixedOpEx;
    const roaAtShock = opIncome / totalAssets;
    const levNi = opIncome - interestExpense;
    roeShockCurve.push({
      revenueShock: shock,
      revenue: rev,
      ebit: opIncome,
      roa: roaAtShock,
      allEquityNetIncome: opIncome,
      allEquityRoe: roaAtShock,
      leveredNetIncome: levNi,
      leveredRoe: levNi / equity,
    });
  }

  // Mode 1: Financing Choice (Example 2 — starts from unlevered balance sheet of size totalAssets)
  const baseEquity = totalAssets;
  const baseNetIncome = baseRevenue - fixedOpEx;
  const baseRoe = baseNetIncome / baseEquity;
  const incrementalRevenue = newInvestment * investmentReturn;
  const newRevenue = baseRevenue + incrementalRevenue;
  const newEbit = newRevenue - fixedOpEx;
  const borrowInterest = newInvestment * debtRate;
  const cashRemaining = initialCash - newInvestment;
  const cashShortfall = Math.max(0, newInvestment - initialCash);

  const issueShares: FinancingOptionResult = {
    id: 'issue-shares',
    label: 'Issue shares',
    debt: 0,
    equity: baseEquity + newInvestment,
    assets: totalAssets + newInvestment,
    cashRemaining: initialCash,
    incrementalInterest: 0,
    netIncome: newEbit,
    roe: newEbit / (baseEquity + newInvestment),
    feasible: true,
  };

  const borrow: FinancingOptionResult = {
    id: 'borrow',
    label: 'Borrow',
    debt: newInvestment,
    equity: baseEquity,
    assets: totalAssets + newInvestment,
    cashRemaining: initialCash,
    incrementalInterest: borrowInterest,
    netIncome: newEbit - borrowInterest,
    roe: (newEbit - borrowInterest) / baseEquity,
    feasible: true,
  };

  const cash: FinancingOptionResult = {
    id: 'cash',
    label: 'Cash on hand',
    debt: 0,
    equity: baseEquity,
    assets: totalAssets,
    cashRemaining,
    incrementalInterest: 0,
    netIncome: newEbit,
    roe: newEbit / baseEquity,
    feasible: cashShortfall <= 1e-9,
  };

  const financingChoices: FinancingChoiceSummary = {
    baseEquity,
    baseNetIncome,
    baseRoe,
    newInvestment,
    investmentReturn,
    incrementalRevenue,
    newRevenue,
    newEbit,
    cashShortfall,
    issueShares,
    borrow,
    cash,
    options: [issueShares, borrow, cash],
  };

  return {
    mode,
    totalAssets,
    debtShare,
    equityShare,
    debt,
    equity,
    debtToEquity,
    debtRate,
    baseRevenue,
    fixedOpEx,
    revenueShock,
    firmValueProbe,
    initialCash,
    newInvestment,
    investmentReturn,
    solvencyThreshold,
    equityPayoff,
    debtPayoff,
    totalPayoff,
    isSolvent,
    shockedRevenue,
    ebit,
    roa,
    interestExpense,
    allEquityNetIncome,
    allEquityRoe,
    leveredNetIncome,
    leveredRoe,
    leveredRoeIdentity,
    leverageEffect,
    breakevenShock,
    zeroRoeLeveredShock,
    zeroRoeAllEquityShock,
    payoffMaxV,
    payoffCurve,
    roeShockCurve,
    financingChoices,
  };
}
