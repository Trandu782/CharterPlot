/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis,
 * Learning Module 6 (Analysis of Inventories) & Learning Module 10 (Financial Reporting Quality).
 *
 * Pure TypeScript math engine (zero React/DOM imports) covering:
 * - Mode 0: Multi-Year LIFO vs. FIFO Inflation/Deflation & LIFO Liquidation Shock (LM 6 Ex. 3)
 * - Mode 1: LIFO-to-FIFO Reserve & Valuation Allowance Conversion (LM 6 PP 22, 29–30)
 * - Mode 2: IFRS NRV vs. US GAAP LCM Corridor & Reversal Cap (LM 6 Ex. 1)
 * - Mode 3: FIFO vs. Weighted-Average Cost Flow Comparison (LM 10 Ex. 6)
 * - 2D Sensitivity Grid over (inflationRate π, unitGrowthRate g) computing Year-5
 *   Inventory Turnover gap (LIFO − FIFO).
 */

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface InventoryLifoFifoParams {
  [key: string]: number;
  /**
   * 0 = Multi-year LIFO vs FIFO inflation/deflation + LIFO liquidation shock
   * 1 = LIFO-to-FIFO reserve & allowance conversion
   * 2 = IFRS NRV vs US GAAP LCM corridor & reversal
   * 3 = FIFO vs Weighted-Average Cost
   */
  mode: number;

  // Mode 0: Multi-Year Inflation / Deflation Model (default = LM 6 Ex. 3)
  q1: number;
  baseInvUnits: number;
  unitPrice: number;
  unitCost: number;
  unitGrowthRate: number;
  inflationRate: number;
  liqUnits: number;

  // Mode 1: LIFO-to-FIFO Reserve Conversion (default = LM 6 PP 22 Crux Corp.)
  convCogsReported: number;
  convWriteDown: number;
  convBegInv: number;
  convEndInv: number;
  convBegReserve: number;
  convEndReserve: number;

  // Mode 2: IFRS NRV vs. US GAAP LCM Corridor (default = LM 6 Ex. 1 Hatsumei, €M)
  nrvCost: number;
  nrvValue: number;
  nrvReplCost: number;
  nrvNormalProfit: number;
  nrvRebound: number;

  // Mode 3: FIFO vs. Weighted-Average Cost (default = LM 10 Ex. 6)
  wacUnitsSold: number;
  wacSalePrice: number;
}

export const DEFAULT_INVENTORY_LIFO_FIFO_PARAMS: InventoryLifoFifoParams = {
  mode: 0,

  // LM 6 Example 3 — Company L vs. Company F
  q1: 20000,
  baseInvUnits: 2000,
  unitPrice: 15,
  unitCost: 8,
  unitGrowthRate: 0.1,
  inflationRate: 0.04,
  liqUnits: 0,

  // LM 6 PP 22 — Crux Corp. (USD millions)
  convCogsReported: 3120,
  convWriteDown: 13,
  convBegInv: 465,
  convEndInv: 480,
  convBegReserve: 72,
  convEndReserve: 55,

  // LM 6 Example 1 — Hatsumei (€ millions)
  nrvCost: 5.2,
  nrvValue: 4.9,
  nrvReplCost: 4.7,
  nrvNormalProfit: 0.5,
  nrvRebound: 0.5,

  // LM 10 Example 6 — 5 lots × 5 units
  wacUnitsSold: 20,
  wacSalePrice: 250,
};

export const WAC_LOTS: ReadonlyArray<{ units: number; unitCost: number }> = [
  { units: 5, unitCost: 100 },
  { units: 5, unitCost: 150 },
  { units: 5, unitCost: 180 },
  { units: 5, unitCost: 200 },
  { units: 5, unitCost: 240 },
];

export interface MultiYearRow {
  year: number;
  unitsSold: number;
  unitPrice: number;
  unitCost: number;
  sales: number;
  lifoBegInv: number;
  lifoEndInv: number;
  lifoCogs: number;
  lifoGp: number;
  lifoGpm: number;
  lifoTurnover: number;
  lifoDoh: number;
  fifoBegInv: number;
  fifoEndInv: number;
  fifoCogs: number;
  fifoGp: number;
  fifoGpm: number;
  fifoTurnover: number;
  fifoDoh: number;
  lifoReserve: number;
  deltaLifoReserve: number;
  turnoverGap: number;
  liquidationGpBoost: number;
}

export interface ReserveConversionResult {
  reportedCogs: number;
  writeDownCharge: number;
  begLifoInv: number;
  endLifoInv: number;
  begReserve: number;
  endReserve: number;
  deltaReserve: number;
  begFifoInv: number;
  endFifoInv: number;
  avgLifoInv: number;
  avgFifoInv: number;
  adjustedCogs: number;
  reportedTurnover: number;
  adjustedTurnover: number;
  reportedDoh: number;
  adjustedDoh: number;
  turnoverGap: number;
}

export interface NrvLcmCorridorResult {
  cost: number;
  nrv2017: number;
  replCost: number;
  normalProfit: number;
  ceiling: number;
  floor: number;
  market: number;
  reboundDelta: number;
  nrv2018: number;
  ifrsCarrying2017: number;
  ifrsWriteDown2017: number;
  ifrsCarrying2018: number;
  ifrsReversal2018: number;
  ifrsAdditionalWriteDown2018: number;
  gaapCarrying2017: number;
  gaapWriteDown2017: number;
  gaapCarrying2018: number;
  gaapReversal2018: number;
  gaapAdditionalWriteDown2018: number;
  carryingGap2018: number;
  marketBindingSide: 'ceiling' | 'floor' | 'replacement';
}

export interface CostFlowMethodSummary {
  cogs: number;
  endingInv: number;
  grossProfit: number;
  gpm: number;
  turnoverEnd: number;
}

export interface FifoWacResult {
  totalUnitsAvailable: number;
  unitsSold: number;
  unitsRemaining: number;
  salePrice: number;
  revenue: number;
  cogas: number;
  wacPerUnit: number;
  fifo: CostFlowMethodSummary;
  wac: CostFlowMethodSummary;
  lifoRef: CostFlowMethodSummary;
  gpSpreadFifoMinusWac: number;
  gpmSpreadFifoMinusWac: number;
}

export interface InventoryLifoFifoOutput {
  mode: 0 | 1 | 2 | 3;
  modeLabel: string;
  priceRegime: 'inflation' | 'stable' | 'deflation';
  sanitizedParams: {
    q1: number;
    baseInvUnits: number;
    unitPrice: number;
    unitCost: number;
    unitGrowthRate: number;
    inflationRate: number;
    liqUnits: number;
  };
  years: MultiYearRow[];
  year5: MultiYearRow;
  cumulativeLifoGp: number;
  cumulativeFifoGp: number;
  isZeroLifoEndingInv: boolean;
  conversion: ReserveConversionResult;
  corridor: NrvLcmCorridorResult;
  fifoWac: FifoWacResult;
  /** Unified headline metrics for KPI cards across all 4 modes */
  headline: {
    lifoOrPrimaryInv: number;
    fifoOrSecondaryInv: number;
    lifoReserveOrGap: number;
    turnoverGap: number;
    gpmPrimary: number;
    gpmSecondary: number;
  };
}

function safeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function safeRatio(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return 0;
  if (Math.abs(denominator) < 1e-9) return 0;
  return numerator / denominator;
}

function safeDoh(turnover: number): number {
  if (!Number.isFinite(turnover) || turnover <= 1e-9) return 0;
  return 365 / turnover;
}

function median3(a: number, b: number, c: number): number {
  const arr = [a, b, c].sort((x, y) => x - y);
  return arr[1]!;
}

function sanitizeMode(raw: number): 0 | 1 | 2 | 3 {
  const rounded = Math.round(safeFinite(raw, 0));
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

function modeLabelFor(mode: 0 | 1 | 2 | 3): string {
  switch (mode) {
    case 0:
      return 'LIFO vs. FIFO inflation model';
    case 1:
      return 'LIFO-to-FIFO reserve conversion';
    case 2:
      return 'IFRS NRV vs. US GAAP LCM';
    case 3:
      return 'FIFO vs. weighted-average cost';
  }
}

export function computeMultiYearSeries(input: {
  q1: number;
  baseInvUnits: number;
  unitPrice: number;
  unitCost: number;
  unitGrowthRate: number;
  inflationRate: number;
  liqUnits: number;
}): { rows: MultiYearRow[]; isZeroLifoEndingInv: boolean } {
  const q1 = Math.max(1, safeFinite(input.q1, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.q1));
  const baseInvUnits = Math.max(
    0,
    safeFinite(input.baseInvUnits, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.baseInvUnits),
  );
  const unitPrice = Math.max(
    0.01,
    safeFinite(input.unitPrice, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitPrice),
  );
  const unitCost = Math.max(
    0.01,
    safeFinite(input.unitCost, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitCost),
  );
  const g = clamp(
    safeFinite(input.unitGrowthRate, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitGrowthRate),
    -0.5,
    0.8,
  );
  const pi = clamp(
    safeFinite(input.inflationRate, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.inflationRate),
    -0.5,
    0.8,
  );
  const liqUnits = clamp(safeFinite(input.liqUnits, 0), 0, baseInvUnits);

  const rows: MultiYearRow[] = [];
  let prevReserve = 0;

  for (let year = 1; year <= 5; year++) {
    const t = year - 1;
    const growthFactor = Math.pow(1 + g, t);
    const inflFactor = Math.pow(1 + pi, t);
    const prevInflFactor = year === 1 ? 1 : Math.pow(1 + pi, t - 1);

    const unitsSold = q1 * growthFactor;
    const pY = unitPrice * inflFactor;
    const cY = unitCost * inflFactor;
    const cPrev = unitCost * prevInflFactor;
    const sales = unitsSold * pY;

    // Year-5 liquidation releases stale c_1 layer into COGS
    const yearLiq = year === 5 ? liqUnits : 0;
    const endUnits = Math.max(0, baseInvUnits - yearLiq);

    // LIFO balances & flow
    const lifoBegInv = baseInvUnits * unitCost;
    const lifoEndInv = endUnits * unitCost;
    const purchasesCurrentUnits = Math.max(0, unitsSold - yearLiq);
    // If liqUnits > unitsSold (edge case when Q_5 < Q_base), cap released layer cost carefully
    const actualLiqSold = yearLiq;
    const lifoCogs =
      year === 5
        ? purchasesCurrentUnits * cY + actualLiqSold * unitCost
        : unitsSold * cY;
    const lifoGp = sales - lifoCogs;
    const lifoGpm = safeRatio(lifoGp, sales);
    const lifoTurnover = safeRatio(lifoCogs, lifoEndInv);
    const lifoDoh = safeDoh(lifoTurnover);

    // FIFO balances & flow (same physical ending units as LIFO)
    const fifoBegInv = baseInvUnits * cPrev;
    const fifoEndInv = endUnits * cY;
    const fifoPurchases = Math.max(0, unitsSold - yearLiq) * cY;
    const fifoCogs = fifoBegInv + fifoPurchases - fifoEndInv;
    const fifoGp = sales - fifoCogs;
    const fifoGpm = safeRatio(fifoGp, sales);
    const fifoTurnover = safeRatio(fifoCogs, fifoEndInv);
    const fifoDoh = safeDoh(fifoTurnover);

    const lifoReserve = fifoEndInv - lifoEndInv;
    const deltaLifoReserve = year === 1 ? 0 : lifoReserve - prevReserve;
    prevReserve = lifoReserve;

    const liquidationGpBoost = actualLiqSold * (cY - unitCost);

    rows.push({
      year,
      unitsSold,
      unitPrice: pY,
      unitCost: cY,
      sales,
      lifoBegInv,
      lifoEndInv,
      lifoCogs,
      lifoGp,
      lifoGpm,
      lifoTurnover,
      lifoDoh,
      fifoBegInv,
      fifoEndInv,
      fifoCogs,
      fifoGp,
      fifoGpm,
      fifoTurnover,
      fifoDoh,
      lifoReserve,
      deltaLifoReserve,
      turnoverGap: lifoTurnover - fifoTurnover,
      liquidationGpBoost,
    });
  }

  return {
    rows,
    isZeroLifoEndingInv: baseInvUnits - liqUnits <= 1e-9,
  };
}

export function computeReserveConversion(input: {
  convCogsReported: number;
  convWriteDown: number;
  convBegInv: number;
  convEndInv: number;
  convBegReserve: number;
  convEndReserve: number;
}): ReserveConversionResult {
  const reportedCogs = Math.max(0, safeFinite(input.convCogsReported, 0));
  const writeDownCharge = safeFinite(input.convWriteDown, 0);
  const begLifoInv = Math.max(0, safeFinite(input.convBegInv, 0));
  const endLifoInv = Math.max(0, safeFinite(input.convEndInv, 0));
  const begReserve = safeFinite(input.convBegReserve, 0);
  const endReserve = safeFinite(input.convEndReserve, 0);

  const deltaReserve = endReserve - begReserve;
  const begFifoInv = begLifoInv + begReserve;
  const endFifoInv = endLifoInv + endReserve;

  const avgLifoInv = (begLifoInv + endLifoInv) / 2;
  const avgFifoInv = (begFifoInv + endFifoInv) / 2;

  const adjustedCogs = reportedCogs - writeDownCharge - deltaReserve;
  const reportedTurnover = safeRatio(reportedCogs, avgLifoInv);
  const adjustedTurnover = safeRatio(adjustedCogs, avgFifoInv);

  return {
    reportedCogs,
    writeDownCharge,
    begLifoInv,
    endLifoInv,
    begReserve,
    endReserve,
    deltaReserve,
    begFifoInv,
    endFifoInv,
    avgLifoInv,
    avgFifoInv,
    adjustedCogs,
    reportedTurnover,
    adjustedTurnover,
    reportedDoh: safeDoh(reportedTurnover),
    adjustedDoh: safeDoh(adjustedTurnover),
    turnoverGap: reportedTurnover - adjustedTurnover,
  };
}

export function computeNrvLcmCorridor(input: {
  nrvCost: number;
  nrvValue: number;
  nrvReplCost: number;
  nrvNormalProfit: number;
  nrvRebound: number;
}): NrvLcmCorridorResult {
  const cost = Math.max(0.01, safeFinite(input.nrvCost, 5.2));
  const nrv2017 = Math.max(0, safeFinite(input.nrvValue, 4.9));
  const replCost = Math.max(0, safeFinite(input.nrvReplCost, 4.7));
  const normalProfit = Math.max(0, safeFinite(input.nrvNormalProfit, 0.5));
  const reboundDelta = safeFinite(input.nrvRebound, 0.5);

  const ceiling = nrv2017;
  const floor = Math.max(0, nrv2017 - normalProfit);
  const market = median3(replCost, ceiling, floor);

  const marketBindingSide: 'ceiling' | 'floor' | 'replacement' =
    replCost > ceiling
      ? 'ceiling'
      : replCost < floor
        ? 'floor'
        : 'replacement';

  // Period 1 (2017) initial carrying values & write-downs
  const ifrsCarrying2017 = Math.min(cost, nrv2017);
  const ifrsWriteDown2017 = Math.max(0, cost - ifrsCarrying2017);

  const gaapCarrying2017 = Math.min(cost, market);
  const gaapWriteDown2017 = Math.max(0, cost - gaapCarrying2017);

  // Period 2 (2018) NRV rebound or further drop
  const nrv2018 = Math.max(0, nrv2017 + reboundDelta);
  const ifrsCarrying2018 = Math.min(cost, nrv2018);
  const ifrsReversal2018 = Math.max(0, ifrsCarrying2018 - ifrsCarrying2017);
  const ifrsAdditionalWriteDown2018 = Math.max(0, ifrsCarrying2017 - ifrsCarrying2018);

  // US GAAP prohibits reversals of prior write-downs, but still writes down if value falls lower
  const market2018Ceiling = nrv2018;
  const market2018Floor = Math.max(0, nrv2018 - normalProfit);
  const market2018 = median3(replCost, market2018Ceiling, market2018Floor);
  const gaapCarrying2018 = Math.min(gaapCarrying2017, market2018);
  const gaapReversal2018 = 0;
  const gaapAdditionalWriteDown2018 = Math.max(0, gaapCarrying2017 - gaapCarrying2018);

  return {
    cost,
    nrv2017,
    replCost,
    normalProfit,
    ceiling,
    floor,
    market,
    reboundDelta,
    nrv2018,
    ifrsCarrying2017,
    ifrsWriteDown2017,
    ifrsCarrying2018,
    ifrsReversal2018,
    ifrsAdditionalWriteDown2018,
    gaapCarrying2017,
    gaapWriteDown2017,
    gaapCarrying2018,
    gaapReversal2018,
    gaapAdditionalWriteDown2018,
    carryingGap2018: ifrsCarrying2018 - gaapCarrying2018,
    marketBindingSide,
  };
}

export function computeFifoVsWac(input: {
  wacUnitsSold: number;
  wacSalePrice: number;
}): FifoWacResult {
  const totalUnitsAvailable = WAC_LOTS.reduce((acc, lot) => acc + lot.units, 0);
  const cogas = WAC_LOTS.reduce((acc, lot) => acc + lot.units * lot.unitCost, 0);
  const unitsSold = Math.round(
    clamp(safeFinite(input.wacUnitsSold, 20), 0, totalUnitsAvailable),
  );
  const unitsRemaining = totalUnitsAvailable - unitsSold;
  const salePrice = Math.max(1, safeFinite(input.wacSalePrice, 250));
  const revenue = unitsSold * salePrice;

  // FIFO: consume oldest lots first
  let remFifo = unitsSold;
  let fifoCogs = 0;
  for (const lot of WAC_LOTS) {
    if (remFifo <= 0) break;
    const take = Math.min(lot.units, remFifo);
    fifoCogs += take * lot.unitCost;
    remFifo -= take;
  }
  const fifoEndInv = cogas - fifoCogs;
  const fifoGp = revenue - fifoCogs;
  const fifoGpm = safeRatio(fifoGp, revenue);

  // LIFO reference: consume newest lots first
  let remLifo = unitsSold;
  let lifoCogs = 0;
  for (let i = WAC_LOTS.length - 1; i >= 0; i--) {
    if (remLifo <= 0) break;
    const lot = WAC_LOTS[i]!;
    const take = Math.min(lot.units, remLifo);
    lifoCogs += take * lot.unitCost;
    remLifo -= take;
  }
  const lifoEndInv = cogas - lifoCogs;
  const lifoGp = revenue - lifoCogs;
  const lifoGpm = safeRatio(lifoGp, revenue);

  // Weighted-Average Cost (periodic)
  const wacPerUnit = safeRatio(cogas, totalUnitsAvailable);
  const wacCogs = unitsSold * wacPerUnit;
  const wacEndInv = unitsRemaining * wacPerUnit;
  const wacGp = revenue - wacCogs;
  const wacGpm = safeRatio(wacGp, revenue);

  return {
    totalUnitsAvailable,
    unitsSold,
    unitsRemaining,
    salePrice,
    revenue,
    cogas,
    wacPerUnit,
    fifo: {
      cogs: fifoCogs,
      endingInv: fifoEndInv,
      grossProfit: fifoGp,
      gpm: fifoGpm,
      turnoverEnd: safeRatio(fifoCogs, fifoEndInv),
    },
    wac: {
      cogs: wacCogs,
      endingInv: wacEndInv,
      grossProfit: wacGp,
      gpm: wacGpm,
      turnoverEnd: safeRatio(wacCogs, wacEndInv),
    },
    lifoRef: {
      cogs: lifoCogs,
      endingInv: lifoEndInv,
      grossProfit: lifoGp,
      gpm: lifoGpm,
      turnoverEnd: safeRatio(lifoCogs, lifoEndInv),
    },
    gpSpreadFifoMinusWac: fifoGp - wacGp,
    gpmSpreadFifoMinusWac: fifoGpm - wacGpm,
  };
}

export function computeInventoryLifoFifo(
  rawParams: InventoryLifoFifoParams,
): InventoryLifoFifoOutput {
  const mode = sanitizeMode(rawParams.mode);

  const q1 = Math.max(1, safeFinite(rawParams.q1, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.q1));
  const baseInvUnits = Math.max(
    0,
    safeFinite(rawParams.baseInvUnits, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.baseInvUnits),
  );
  const unitPrice = Math.max(
    0.01,
    safeFinite(rawParams.unitPrice, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitPrice),
  );
  const unitCost = Math.max(
    0.01,
    safeFinite(rawParams.unitCost, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitCost),
  );
  const unitGrowthRate = clamp(
    safeFinite(rawParams.unitGrowthRate, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitGrowthRate),
    -0.5,
    0.8,
  );
  const inflationRate = clamp(
    safeFinite(rawParams.inflationRate, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.inflationRate),
    -0.5,
    0.8,
  );
  const liqUnits = clamp(safeFinite(rawParams.liqUnits, 0), 0, baseInvUnits);

  const { rows, isZeroLifoEndingInv } = computeMultiYearSeries({
    q1,
    baseInvUnits,
    unitPrice,
    unitCost,
    unitGrowthRate,
    inflationRate,
    liqUnits,
  });

  const year5 = rows[rows.length - 1]!;
  const cumulativeLifoGp = rows.reduce((sum, r) => sum + r.lifoGp, 0);
  const cumulativeFifoGp = rows.reduce((sum, r) => sum + r.fifoGp, 0);

  const conversion = computeReserveConversion({
    convCogsReported: rawParams.convCogsReported,
    convWriteDown: rawParams.convWriteDown,
    convBegInv: rawParams.convBegInv,
    convEndInv: rawParams.convEndInv,
    convBegReserve: rawParams.convBegReserve,
    convEndReserve: rawParams.convEndReserve,
  });

  const corridor = computeNrvLcmCorridor({
    nrvCost: rawParams.nrvCost,
    nrvValue: rawParams.nrvValue,
    nrvReplCost: rawParams.nrvReplCost,
    nrvNormalProfit: rawParams.nrvNormalProfit,
    nrvRebound: rawParams.nrvRebound,
  });

  const fifoWac = computeFifoVsWac({
    wacUnitsSold: rawParams.wacUnitsSold,
    wacSalePrice: rawParams.wacSalePrice,
  });

  const priceRegime: 'inflation' | 'stable' | 'deflation' =
    inflationRate > 1e-6 ? 'inflation' : inflationRate < -1e-6 ? 'deflation' : 'stable';

  let headline = {
    lifoOrPrimaryInv: year5.lifoEndInv,
    fifoOrSecondaryInv: year5.fifoEndInv,
    lifoReserveOrGap: year5.lifoReserve,
    turnoverGap: year5.turnoverGap,
    gpmPrimary: year5.lifoGpm,
    gpmSecondary: year5.fifoGpm,
  };

  if (mode === 1) {
    headline = {
      lifoOrPrimaryInv: conversion.avgLifoInv,
      fifoOrSecondaryInv: conversion.avgFifoInv,
      lifoReserveOrGap: conversion.endReserve,
      turnoverGap: conversion.turnoverGap,
      gpmPrimary: conversion.reportedTurnover,
      gpmSecondary: conversion.adjustedTurnover,
    };
  } else if (mode === 2) {
    headline = {
      lifoOrPrimaryInv: corridor.ifrsCarrying2018,
      fifoOrSecondaryInv: corridor.gaapCarrying2018,
      lifoReserveOrGap: corridor.carryingGap2018,
      turnoverGap: corridor.ifrsWriteDown2017 - corridor.gaapWriteDown2017,
      gpmPrimary: corridor.ifrsReversal2018,
      gpmSecondary: corridor.gaapReversal2018,
    };
  } else if (mode === 3) {
    headline = {
      lifoOrPrimaryInv: fifoWac.fifo.endingInv,
      fifoOrSecondaryInv: fifoWac.wac.endingInv,
      lifoReserveOrGap: fifoWac.gpSpreadFifoMinusWac,
      turnoverGap: fifoWac.wac.turnoverEnd - fifoWac.fifo.turnoverEnd,
      gpmPrimary: fifoWac.fifo.gpm,
      gpmSecondary: fifoWac.wac.gpm,
    };
  }

  return {
    mode,
    modeLabel: modeLabelFor(mode),
    priceRegime,
    sanitizedParams: {
      q1,
      baseInvUnits,
      unitPrice,
      unitCost,
      unitGrowthRate,
      inflationRate,
      liqUnits,
    },
    years: rows,
    year5,
    cumulativeLifoGp,
    cumulativeFifoGp,
    isZeroLifoEndingInv,
    conversion,
    corridor,
    fifoWac,
    headline,
  };
}

/**
 * Computes a 2D Sensitivity Grid over (inflationRate π, unitGrowthRate g)
 * returning Year-5 Inventory Turnover gap (LIFO − FIFO).
 */
export function computeInventoryLifoFifoGrid(
  params: InventoryLifoFifoParams,
  resolution = 26,
): SensitivityGrid2D {
  const n = Math.max(8, Math.min(60, Math.round(resolution)));
  const xMin = -0.1; // inflation π min
  const xMax = 0.2; // inflation π max
  const yMin = -0.15; // unit growth g min
  const yMax = 0.3; // unit growth g max

  const xValues: number[] = Array.from(
    { length: n },
    (_, i) => xMin + ((xMax - xMin) * i) / (n - 1),
  );
  const yValues: number[] = Array.from(
    { length: n },
    (_, i) => yMin + ((yMax - yMin) * i) / (n - 1),
  );

  const values: Array<Array<number | null>> = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  const baseInvUnits = Math.max(
    0,
    safeFinite(params.baseInvUnits, DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.baseInvUnits),
  );
  const liqUnits = clamp(safeFinite(params.liqUnits, 0), 0, baseInvUnits);
  const zeroEndInv = baseInvUnits - liqUnits <= 1e-9;

  for (let yIdx = 0; yIdx < n; yIdx++) {
    const g = yValues[yIdx]!;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < n; xIdx++) {
      const pi = xValues[xIdx]!;
      if (zeroEndInv) {
        row.push(null);
        continue;
      }
      const { rows } = computeMultiYearSeries({
        q1: params.q1,
        baseInvUnits,
        unitPrice: params.unitPrice,
        unitCost: params.unitCost,
        unitGrowthRate: g,
        inflationRate: pi,
        liqUnits,
      });
      const gap = rows[4]!.turnoverGap;
      if (Number.isFinite(gap)) {
        row.push(gap);
        if (gap < minVal) minVal = gap;
        if (gap > maxVal) maxVal = gap;
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = -1;
    maxVal = 1;
  } else if (Math.abs(maxVal - minVal) < 1e-9) {
    maxVal = minVal + 1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
