/**
 * CFA Level I (2027) — Volume 4: Financial Statement Analysis,
 * Learning Module 12 (Introduction to Financial Statement Modeling).
 *
 * Pure TypeScript math engine (zero React/DOM imports) covering:
 * - Mode 0: EuroAlco Price Elasticity, Fixed-Cost Leverage & ROIC (LM 12 Ex. 7)
 * - Mode 1: Carrefour Input-Cost Inflation Pass-Through & Dollar-GP vs. %-GM Paradox (LM 12 Ex. 8)
 * - Mode 2: Sweet B vs. Choco A Margin & EBIT Vulnerability (LM 12 Ex. 9)
 * - Single-input unpassed inflation hit (EuroAlco barley Ex. 7 Q3, Omikroon PP 12)
 * - Combined price/volume/inflation gross margin model (Archway Tech PP 4)
 * - 2D/3D sensitivity surface over (priceChange g_P, elasticity ε)
 */

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // indexed as values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface InflationElasticityGrid extends SensitivityGrid2D {
  metric: 'operating-profit' | 'gross-margin' | 'ebit-margin';
  metricLabel: string;
  unitPrefix: string;
  unitSuffix: string;
}

export interface InflationElasticityParams {
  [key: string]: number;
  /**
   * 0 = EuroAlco Elasticity & Fixed-Cost Leverage (Ex. 7)
   * 1 = Carrefour Input Inflation Pass-Through (Ex. 8)
   * 2 = Sweet B vs. Choco A Vulnerability (Ex. 9)
   */
  mode: number;
  /** Retail or unit price change %ΔP (decimal, e.g. 0.10 = +10%) */
  priceChange: number;
  /** Price elasticity of demand ε >= 0 (%ΔQ = -ε · %ΔP) */
  elasticity: number;
  /** Fixed share of base COGS (decimal, e.g. 0.50 = 50%) */
  fixedCogsShare: number;
  /** Input / COGS inflation rate π_c (decimal, e.g. 0.04 = +4%) */
  inputInflation: number;
  /** Single-input weight in COGS w_input (decimal, e.g. 0.25 = 25%) */
  inputWeight: number;
  /** Variable selling expense % of sales s_var (decimal, e.g. 0.3349) */
  sellingExpPct: number;
  /**
   * 0 = Excise tax / retail-only price hike (firm net price unchanged; matches Ex. 7 Q1–Q2)
   * 1 = Firm-retained price hike (firm realizes P0 * (1 + g_P))
   */
  netPriceMode: number;
}

export const DEFAULT_INFLATION_ELASTICITY_PARAMS: InflationElasticityParams = {
  mode: 0,
  priceChange: 0.1,
  elasticity: 0.8,
  fixedCogsShare: 0.5,
  inputInflation: 0.04,
  inputWeight: 0.25,
  sellingExpPct: 0.3349,
  netPriceMode: 0,
};

// Base constants from 2027 CFA L1 V4 LM 12
export const EUROALCO_BASE = {
  volumeHl: 29, // million hl
  netPricePerHl: 215, // EUR/hl
  sales: 6235, // EUR M (29 * 215)
  cogs: 3190, // EUR M (1595 fixed + 1595 variable @ 55/hl)
  selling: 2088, // EUR M (~33.488% of sales)
  adminFixed: 145, // EUR M
  avgInvestedCapital: 3000, // EUR M
} as const;

export const CARREFOUR_BASE = {
  sales: 72150,
  cogs: 56705,
  grossProfit: 15445,
  grossMargin: 15445 / 72150,
} as const;

export const SWEET_B_BASE = {
  sales: 100,
  cogs: 50,
  sgaExDepr: 30,
  depr: 4,
  rawMaterialsShareOfSales: 0.22,
} as const;

export const CHOCO_A_BASE = {
  sales: 100,
  cogs: 36,
  sgaExDepr: 44,
  depr: 7,
  rawMaterialsShareOfSales: 0.22,
} as const;

export interface SingleInputHitResult {
  costDelta: number;
  newCogs: number;
  newGrossProfit: number;
  baseGrossMargin: number;
  newGrossMargin: number;
  deltaGrossMargin: number;
  deltaGrossMarginBps: number;
}

export interface RevenueCogsScenarioResult {
  baseSales: number;
  baseCogs: number;
  baseGrossProfit: number;
  baseGrossMargin: number;
  revenueGrowth: number;
  cogsGrowth: number;
  newSales: number;
  newCogs: number;
  newGrossProfit: number;
  newGrossMargin: number;
  grossProfitDelta: number;
  grossMarginDelta: number;
}

export interface EuroAlcoResult {
  volumeHl: number;
  volumeChangePct: number;
  netPricePerHl: number;
  sales: number;
  fixedCogs: number;
  variableCogs: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  sellingExp: number;
  adminFixed: number;
  operatingProfit: number;
  operatingMargin: number;
  capitalTurnover: number;
  preTaxRoic: number;
  baseOperatingProfit: number;
  baseOperatingMargin: number;
  baseRoic: number;
  opChangePct: number;
  singleInputHit: SingleInputHitResult;
  elasticityCurve: Array<{
    elasticity: number;
    volumeHl: number;
    operatingProfit: number;
    operatingMargin: number;
    opChangePct: number;
    preTaxRoic: number;
  }>;
  priceCurve: Array<{
    priceChange: number;
    volumeHl: number;
    operatingProfit: number;
    operatingMargin: number;
    preTaxRoic: number;
  }>;
}

export interface CarrefourAnalystRow {
  id: 'A' | 'B' | 'C' | 'D';
  label: string;
  priceChange: number;
  volumeChange: number;
  costInflation: number;
  sales: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  gpDelta: number;
  gmDeltaBps: number;
  isMaxGrossProfit: boolean;
  isMaxGrossMargin: boolean;
}

export interface CompanyVulnerabilityResult {
  name: 'Sweet B' | 'Choco A';
  baseSales: number;
  baseCogs: number;
  baseSgaExDepr: number;
  baseDepr: number;
  baseGrossMargin: number;
  baseEbitMargin: number;
  newCogs: number;
  newSgaExDepr: number;
  newGrossProfit: number;
  newGrossMargin: number;
  gmDeltaAbs: number;
  gmDeltaBps: number;
  gmDeltaRelPct: number;
  newEbit: number;
  newEbitMargin: number;
  ebitDeltaAbs: number;
  ebitDeltaBps: number;
  ebitDeltaRelPct: number;
}

export interface SweetChocoComparison {
  costInflation: number;
  rawMaterialsOnly: boolean;
  sweetB: CompanyVulnerabilityResult;
  chocoA: CompanyVulnerabilityResult;
}

export interface InflationElasticityOutput {
  mode: 0 | 1 | 2;
  modeLabel: string;
  priceChange: number;
  elasticity: number;
  volumeChangePct: number;
  fixedCogsShare: number;
  inputInflation: number;
  inputWeight: number;
  sellingExpPct: number;
  netPriceMode: 0 | 1;
  // Primary headline KPIs normalized across modes
  primaryMetricLabel: string;
  primaryMetricValue: number;
  primaryDeltaText: string;
  primaryDeltaTone: 'positive' | 'negative' | 'neutral';
  grossMargin: number;
  grossMarginDeltaBps: number;
  operatingMargin: number;
  operatingMarginDeltaBps: number;
  preTaxRoic: number;
  basePreTaxRoic: number;
  roicDeltaBps: number;
  singleInputDeltaGm: number;
  singleInputDeltaGmBps: number;
  // Detailed case payloads
  euroAlco: EuroAlcoResult;
  carrefourBase: {
    sales: number;
    cogs: number;
    grossProfit: number;
    grossMargin: number;
  };
  carrefourAnalysts: CarrefourAnalystRow[];
  carrefourActive: RevenueCogsScenarioResult;
  sweetChoco: SweetChocoComparison;
  sweetChocoRawMaterials: SweetChocoComparison;
  archwayTech: RevenueCogsScenarioResult;
  omikroonMetalHit: SingleInputHitResult;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function sanitizeParams(params: InflationElasticityParams): InflationElasticityParams {
  const modeRaw = Number.isFinite(params.mode) ? Math.round(params.mode) : 0;
  const mode = modeRaw === 1 ? 1 : modeRaw === 2 ? 2 : 0;
  const netPriceMode = Number.isFinite(params.netPriceMode) && params.netPriceMode >= 0.5 ? 1 : 0;

  return {
    mode,
    priceChange: clamp(
      Number.isFinite(params.priceChange) ? params.priceChange : DEFAULT_INFLATION_ELASTICITY_PARAMS.priceChange,
      -0.25,
      0.5,
    ),
    elasticity: clamp(
      Number.isFinite(params.elasticity) ? params.elasticity : DEFAULT_INFLATION_ELASTICITY_PARAMS.elasticity,
      0,
      3.0,
    ),
    fixedCogsShare: clamp(
      Number.isFinite(params.fixedCogsShare) ? params.fixedCogsShare : DEFAULT_INFLATION_ELASTICITY_PARAMS.fixedCogsShare,
      0,
      0.95,
    ),
    inputInflation: clamp(
      Number.isFinite(params.inputInflation) ? params.inputInflation : DEFAULT_INFLATION_ELASTICITY_PARAMS.inputInflation,
      -0.5,
      0.5,
    ),
    inputWeight: clamp(
      Number.isFinite(params.inputWeight) ? params.inputWeight : DEFAULT_INFLATION_ELASTICITY_PARAMS.inputWeight,
      0,
      1,
    ),
    sellingExpPct: clamp(
      Number.isFinite(params.sellingExpPct) ? params.sellingExpPct : DEFAULT_INFLATION_ELASTICITY_PARAMS.sellingExpPct,
      0,
      0.7,
    ),
    netPriceMode,
  };
}

/**
 * Pure helper: Single-input unpassed cost inflation margin hit.
 * ΔGPM = -(COGS_0 * w_input * %ΔP_input) / Sales_0
 */
export function computeSingleInputMarginHit(
  sales: number,
  cogs: number,
  inputWeight: number,
  inputPriceChange: number,
): SingleInputHitResult {
  const safeSales = Number.isFinite(sales) && sales > 0 ? sales : 1;
  const safeCogs = Number.isFinite(cogs) && cogs >= 0 ? cogs : 0;
  const safeWeight = clamp(inputWeight, 0, 1);
  const safeShock = Number.isFinite(inputPriceChange) ? inputPriceChange : 0;

  const costDelta = safeCogs * safeWeight * safeShock;
  const newCogs = Math.max(0, safeCogs + costDelta);
  const newGrossProfit = safeSales - newCogs;
  const baseGrossMargin = (safeSales - safeCogs) / safeSales;
  const newGrossMargin = newGrossProfit / safeSales;
  const deltaGrossMargin = newGrossMargin - baseGrossMargin;

  return {
    costDelta,
    newCogs,
    newGrossProfit,
    baseGrossMargin,
    newGrossMargin,
    deltaGrossMargin,
    deltaGrossMarginBps: deltaGrossMargin * 10000,
  };
}

/**
 * Pure helper: Combined price change, volume change, and COGS inflation scenario.
 * Rev Growth = (1 + g_P)(1 + g_V) - 1
 * COGS Growth = (1 + π_c)(1 + g_V) - 1
 */
export function computeRevenueCogsInflationScenario(
  baseSales: number,
  baseCogs: number,
  priceChange: number,
  volumeChange: number,
  costInflation: number,
): RevenueCogsScenarioResult {
  const safeSales = Number.isFinite(baseSales) && baseSales > 0 ? baseSales : 1;
  const safeCogs = Number.isFinite(baseCogs) && baseCogs >= 0 ? baseCogs : 0;
  const safeGp = Number.isFinite(priceChange) ? priceChange : 0;
  const safeGv = Math.max(-0.99, Number.isFinite(volumeChange) ? volumeChange : 0);
  const safePi = Math.max(-0.99, Number.isFinite(costInflation) ? costInflation : 0);

  const revenueGrowth = (1 + safeGp) * (1 + safeGv) - 1;
  const cogsGrowth = (1 + safePi) * (1 + safeGv) - 1;
  const newSales = safeSales * (1 + revenueGrowth);
  const newCogs = safeCogs * (1 + cogsGrowth);
  const baseGrossProfit = safeSales - safeCogs;
  const newGrossProfit = newSales - newCogs;
  const baseGrossMargin = baseGrossProfit / safeSales;
  const newGrossMargin = newSales > 1e-9 ? newGrossProfit / newSales : 0;

  return {
    baseSales: safeSales,
    baseCogs: safeCogs,
    baseGrossProfit,
    baseGrossMargin,
    revenueGrowth,
    cogsGrowth,
    newSales,
    newCogs,
    newGrossProfit,
    newGrossMargin,
    grossProfitDelta: newGrossProfit - baseGrossProfit,
    grossMarginDelta: newGrossMargin - baseGrossMargin,
  };
}

function evalEuroAlcoPoint(
  priceChange: number,
  elasticity: number,
  fixedCogsShare: number,
  sellingExpPct: number,
  netPriceMode: 0 | 1,
): {
  volumeHl: number;
  volumeChangePct: number;
  netPricePerHl: number;
  sales: number;
  fixedCogs: number;
  variableCogs: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  sellingExp: number;
  operatingProfit: number;
  operatingMargin: number;
  capitalTurnover: number;
  preTaxRoic: number;
} {
  const volumeChangePct = Math.max(-0.99, -elasticity * priceChange);
  const volumeHl = Math.max(0, EUROALCO_BASE.volumeHl * (1 + volumeChangePct));
  const netPricePerHl =
    netPriceMode === 1
      ? Math.max(0, EUROALCO_BASE.netPricePerHl * (1 + priceChange))
      : EUROALCO_BASE.netPricePerHl;

  const sales = volumeHl * netPricePerHl;
  const fixedCogs = EUROALCO_BASE.cogs * fixedCogsShare;
  const varCostPerHl = (EUROALCO_BASE.cogs * (1 - fixedCogsShare)) / EUROALCO_BASE.volumeHl;
  const variableCogs = volumeHl * varCostPerHl;
  const cogs = fixedCogs + variableCogs;
  const grossProfit = sales - cogs;
  const grossMargin = sales > 1e-9 ? grossProfit / sales : 0;
  const sellingExp = sales * sellingExpPct;
  const operatingProfit = grossProfit - sellingExp - EUROALCO_BASE.adminFixed;
  const operatingMargin = sales > 1e-9 ? operatingProfit / sales : 0;
  const capitalTurnover = sales / EUROALCO_BASE.avgInvestedCapital;
  const preTaxRoic = operatingMargin * capitalTurnover;

  return {
    volumeHl,
    volumeChangePct,
    netPricePerHl,
    sales,
    fixedCogs,
    variableCogs,
    cogs,
    grossProfit,
    grossMargin,
    sellingExp,
    operatingProfit,
    operatingMargin,
    capitalTurnover,
    preTaxRoic,
  };
}

/**
 * Pure helper: EuroAlco scenario (LM 12 Ex. 7).
 */
export function computeEuroAlcoScenario(
  params: InflationElasticityParams,
  overrides?: Partial<Pick<InflationElasticityParams, 'priceChange' | 'elasticity' | 'fixedCogsShare' | 'sellingExpPct' | 'netPriceMode' | 'inputInflation' | 'inputWeight'>>,
): EuroAlcoResult {
  const p = sanitizeParams({ ...params, ...overrides });
  const basePt = evalEuroAlcoPoint(0, 0, p.fixedCogsShare, p.sellingExpPct, p.netPriceMode as 0 | 1);
  const activePt = evalEuroAlcoPoint(
    p.priceChange,
    p.elasticity,
    p.fixedCogsShare,
    p.sellingExpPct,
    p.netPriceMode as 0 | 1,
  );
  const opChangePct =
    Math.abs(basePt.operatingProfit) > 1e-9
      ? (activePt.operatingProfit - basePt.operatingProfit) / Math.abs(basePt.operatingProfit)
      : 0;

  const singleInputHit = computeSingleInputMarginHit(
    EUROALCO_BASE.sales,
    EUROALCO_BASE.cogs,
    p.inputWeight,
    p.inputInflation,
  );

  // Elasticity curve at current priceChange (ε from 0.0 to 2.0)
  const elasticityCurve: EuroAlcoResult['elasticityCurve'] = [];
  for (let i = 0; i <= 20; i++) {
    const eps = i * 0.1;
    const pt = evalEuroAlcoPoint(
      p.priceChange,
      eps,
      p.fixedCogsShare,
      p.sellingExpPct,
      p.netPriceMode as 0 | 1,
    );
    elasticityCurve.push({
      elasticity: eps,
      volumeHl: pt.volumeHl,
      operatingProfit: pt.operatingProfit,
      operatingMargin: pt.operatingMargin,
      opChangePct:
        Math.abs(basePt.operatingProfit) > 1e-9
          ? (pt.operatingProfit - basePt.operatingProfit) / Math.abs(basePt.operatingProfit)
          : 0,
      preTaxRoic: pt.preTaxRoic,
    });
  }

  // Price change curve at current elasticity (g_P from -10% to +20%)
  const priceCurve: EuroAlcoResult['priceCurve'] = [];
  for (let i = 0; i <= 30; i++) {
    const gP = -0.1 + i * 0.01;
    const pt = evalEuroAlcoPoint(
      gP,
      p.elasticity,
      p.fixedCogsShare,
      p.sellingExpPct,
      p.netPriceMode as 0 | 1,
    );
    priceCurve.push({
      priceChange: gP,
      volumeHl: pt.volumeHl,
      operatingProfit: pt.operatingProfit,
      operatingMargin: pt.operatingMargin,
      preTaxRoic: pt.preTaxRoic,
    });
  }

  return {
    volumeHl: activePt.volumeHl,
    volumeChangePct: activePt.volumeChangePct,
    netPricePerHl: activePt.netPricePerHl,
    sales: activePt.sales,
    fixedCogs: activePt.fixedCogs,
    variableCogs: activePt.variableCogs,
    cogs: activePt.cogs,
    grossProfit: activePt.grossProfit,
    grossMargin: activePt.grossMargin,
    sellingExp: activePt.sellingExp,
    adminFixed: EUROALCO_BASE.adminFixed,
    operatingProfit: activePt.operatingProfit,
    operatingMargin: activePt.operatingMargin,
    capitalTurnover: activePt.capitalTurnover,
    preTaxRoic: activePt.preTaxRoic,
    baseOperatingProfit: basePt.operatingProfit,
    baseOperatingMargin: basePt.operatingMargin,
    baseRoic: basePt.preTaxRoic,
    opChangePct,
    singleInputHit,
    elasticityCurve,
    priceCurve,
  };
}

/**
 * Pure helper: Carrefour 4-analyst comparison (LM 12 Ex. 8).
 */
export function computeCarrefourAnalysts(costInflation = 0.04): CarrefourAnalystRow[] {
  const specs: Array<{ id: 'A' | 'B' | 'C' | 'D'; label: string; priceChange: number; volumeChange: number }> = [
    { id: 'A', label: 'Analyst A (0% P, +5% V)', priceChange: 0, volumeChange: 0.05 },
    { id: 'B', label: 'Analyst B (+2% P, +2% V)', priceChange: 0.02, volumeChange: 0.02 },
    { id: 'C', label: 'Analyst C (+3% P, +1% V)', priceChange: 0.03, volumeChange: 0.01 },
    { id: 'D', label: 'Analyst D (+4% P, −4% V)', priceChange: 0.04, volumeChange: -0.04 },
  ];

  const rows = specs.map((spec) => {
    const res = computeRevenueCogsInflationScenario(
      CARREFOUR_BASE.sales,
      CARREFOUR_BASE.cogs,
      spec.priceChange,
      spec.volumeChange,
      costInflation,
    );
    return {
      id: spec.id,
      label: spec.label,
      priceChange: spec.priceChange,
      volumeChange: spec.volumeChange,
      costInflation,
      sales: res.newSales,
      cogs: res.newCogs,
      grossProfit: res.newGrossProfit,
      grossMargin: res.newGrossMargin,
      gpDelta: res.grossProfitDelta,
      gmDeltaBps: res.grossMarginDelta * 10000,
      isMaxGrossProfit: false,
      isMaxGrossMargin: false,
    };
  });

  const maxGp = Math.max(...rows.map((r) => r.grossProfit));
  const maxGm = Math.max(...rows.map((r) => r.grossMargin));
  for (const row of rows) {
    row.isMaxGrossProfit = Math.abs(row.grossProfit - maxGp) < 1e-6;
    row.isMaxGrossMargin = Math.abs(row.grossMargin - maxGm) < 1e-6;
  }

  return rows;
}

function evalCompanyVulnerability(
  name: 'Sweet B' | 'Choco A',
  base: { sales: number; cogs: number; sgaExDepr: number; depr: number; rawMaterialsShareOfSales: number },
  costInflation: number,
  rawMaterialsOnly: boolean,
): CompanyVulnerabilityResult {
  const safeInf = Number.isFinite(costInflation) ? costInflation : 0;
  const baseGp = base.sales - base.cogs;
  const baseGm = baseGp / base.sales;
  const baseEbit = baseGp - base.sgaExDepr - base.depr;
  const baseEbitMargin = baseEbit / base.sales;

  const newCogs = rawMaterialsOnly
    ? base.cogs + base.sales * base.rawMaterialsShareOfSales * safeInf
    : base.cogs * (1 + safeInf);
  const newSgaExDepr = rawMaterialsOnly ? base.sgaExDepr : base.sgaExDepr * (1 + safeInf);
  const newGp = base.sales - newCogs;
  const newGm = newGp / base.sales;
  const newEbit = newGp - newSgaExDepr - base.depr;
  const newEbitMargin = newEbit / base.sales;

  const gmDeltaAbs = newGm - baseGm;
  const ebitDeltaAbs = newEbitMargin - baseEbitMargin;

  return {
    name,
    baseSales: base.sales,
    baseCogs: base.cogs,
    baseSgaExDepr: base.sgaExDepr,
    baseDepr: base.depr,
    baseGrossMargin: baseGm,
    baseEbitMargin,
    newCogs,
    newSgaExDepr,
    newGrossProfit: newGp,
    newGrossMargin: newGm,
    gmDeltaAbs,
    gmDeltaBps: gmDeltaAbs * 10000,
    gmDeltaRelPct: baseGm > 1e-9 ? gmDeltaAbs / baseGm : 0,
    newEbit,
    newEbitMargin,
    ebitDeltaAbs,
    ebitDeltaBps: ebitDeltaAbs * 10000,
    ebitDeltaRelPct: baseEbitMargin > 1e-9 ? ebitDeltaAbs / baseEbitMargin : 0,
  };
}

/**
 * Pure helper: Sweet B vs. Choco A unpassed inflation vulnerability (LM 12 Ex. 9).
 */
export function computeSweetVsChoco(
  costInflation = 0.1,
  rawMaterialsOnly = false,
): SweetChocoComparison {
  return {
    costInflation,
    rawMaterialsOnly,
    sweetB: evalCompanyVulnerability('Sweet B', SWEET_B_BASE, costInflation, rawMaterialsOnly),
    chocoA: evalCompanyVulnerability('Choco A', CHOCO_A_BASE, costInflation, rawMaterialsOnly),
  };
}

/**
 * Pure helper: Archway Tech (LM 12 PP 4).
 * Base COGS 30%, cost inflation +8%, price +5%, volume -3% -> GM = 69.14%.
 */
export function computeArchwayTech(): RevenueCogsScenarioResult {
  return computeRevenueCogsInflationScenario(100, 30, 0.05, -0.03, 0.08);
}

/**
 * Pure helper: Omikroon metal input inflation hit (LM 12 PP 12).
 * Sales 152.38, COGS 105.38, metal 4% of COGS, +20% metal price -> ΔGM = -0.55%.
 */
export function computeOmikroonMetalHit(): SingleInputHitResult {
  return computeSingleInputMarginHit(152.38, 105.38, 0.04, 0.2);
}

/**
 * Main compute entrypoint for Visualizer #12.
 */
export function computeInflationElasticity(
  rawParams: InflationElasticityParams,
): InflationElasticityOutput {
  const p = sanitizeParams(rawParams);
  const mode = p.mode as 0 | 1 | 2;
  const volumeChangePct = Math.max(-0.99, -p.elasticity * p.priceChange);

  const euroAlco = computeEuroAlcoScenario(p);
  const carrefourAnalysts = computeCarrefourAnalysts(p.inputInflation);
  const carrefourActive = computeRevenueCogsInflationScenario(
    CARREFOUR_BASE.sales,
    CARREFOUR_BASE.cogs,
    p.priceChange,
    volumeChangePct,
    p.inputInflation,
  );
  const sweetChoco = computeSweetVsChoco(p.inputInflation, false);
  const sweetChocoRawMaterials = computeSweetVsChoco(p.inputInflation, true);
  const archwayTech = computeArchwayTech();
  const omikroonMetalHit = computeOmikroonMetalHit();

  let modeLabel = 'EuroAlco elasticity & leverage';
  let primaryMetricLabel = 'Operating profit (€M)';
  let primaryMetricValue = euroAlco.operatingProfit;
  let primaryDeltaText = `${euroAlco.opChangePct >= 0 ? '+' : ''}${(euroAlco.opChangePct * 100).toFixed(1)}% vs base €${euroAlco.baseOperatingProfit.toFixed(0)}M`;
  let primaryDeltaTone: 'positive' | 'negative' | 'neutral' =
    euroAlco.opChangePct > 0.001 ? 'positive' : euroAlco.opChangePct < -0.001 ? 'negative' : 'neutral';

  let grossMargin = euroAlco.grossMargin;
  let grossMarginDeltaBps =
    (euroAlco.grossMargin - (EUROALCO_BASE.sales - EUROALCO_BASE.cogs) / EUROALCO_BASE.sales) * 10000;
  let operatingMargin = euroAlco.operatingMargin;
  let operatingMarginDeltaBps = (euroAlco.operatingMargin - euroAlco.baseOperatingMargin) * 10000;
  let preTaxRoic = euroAlco.preTaxRoic;
  let basePreTaxRoic = euroAlco.baseRoic;
  let roicDeltaBps = (euroAlco.preTaxRoic - euroAlco.baseRoic) * 10000;

  if (mode === 1) {
    modeLabel = 'Carrefour pass-through paradox';
    primaryMetricLabel = 'Gross profit (active)';
    primaryMetricValue = carrefourActive.newGrossProfit;
    const gpPct = (carrefourActive.grossProfitDelta / CARREFOUR_BASE.grossProfit) * 100;
    primaryDeltaText = `${gpPct >= 0 ? '+' : ''}${gpPct.toFixed(1)}% vs base ${CARREFOUR_BASE.grossProfit.toLocaleString('en-US')}`;
    primaryDeltaTone =
      carrefourActive.grossProfitDelta > 0.5
        ? 'positive'
        : carrefourActive.grossProfitDelta < -0.5
          ? 'negative'
          : 'neutral';
    grossMargin = carrefourActive.newGrossMargin;
    grossMarginDeltaBps = carrefourActive.grossMarginDelta * 10000;
    operatingMargin = carrefourActive.newGrossMargin;
    operatingMarginDeltaBps = carrefourActive.grossMarginDelta * 10000;
  } else if (mode === 2) {
    modeLabel = 'Sweet B vs. Choco A vulnerability';
    primaryMetricLabel = 'EBIT margin gap (B − A)';
    const gap = sweetChoco.sweetB.newEbitMargin - sweetChoco.chocoA.newEbitMargin;
    primaryMetricValue = gap;
    primaryDeltaText = `Sweet B ${(sweetChoco.sweetB.ebitDeltaRelPct * 100).toFixed(1)}% · Choco A ${(sweetChoco.chocoA.ebitDeltaRelPct * 100).toFixed(1)}%`;
    primaryDeltaTone = gap >= 0 ? 'positive' : 'negative';
    grossMargin = sweetChoco.sweetB.newGrossMargin;
    grossMarginDeltaBps = sweetChoco.sweetB.gmDeltaBps;
    operatingMargin = sweetChoco.chocoA.newEbitMargin;
    operatingMarginDeltaBps = sweetChoco.chocoA.ebitDeltaBps;
    // Reflect turnover sensitivity on ROIC slots safely
    preTaxRoic = sweetChoco.sweetB.newEbitMargin;
    basePreTaxRoic = sweetChoco.sweetB.baseEbitMargin;
    roicDeltaBps = sweetChoco.sweetB.ebitDeltaBps;
  }

  return {
    mode,
    modeLabel,
    priceChange: p.priceChange,
    elasticity: p.elasticity,
    volumeChangePct,
    fixedCogsShare: p.fixedCogsShare,
    inputInflation: p.inputInflation,
    inputWeight: p.inputWeight,
    sellingExpPct: p.sellingExpPct,
    netPriceMode: p.netPriceMode as 0 | 1,
    primaryMetricLabel,
    primaryMetricValue,
    primaryDeltaText,
    primaryDeltaTone,
    grossMargin,
    grossMarginDeltaBps,
    operatingMargin,
    operatingMarginDeltaBps,
    preTaxRoic,
    basePreTaxRoic,
    roicDeltaBps,
    singleInputDeltaGm: euroAlco.singleInputHit.deltaGrossMargin,
    singleInputDeltaGmBps: euroAlco.singleInputHit.deltaGrossMarginBps,
    euroAlco,
    carrefourBase: CARREFOUR_BASE,
    carrefourAnalysts,
    carrefourActive,
    sweetChoco,
    sweetChocoRawMaterials,
    archwayTech,
    omikroonMetalHit,
  };
}

/**
 * 2D/3D sensitivity surface over (priceChange g_P, elasticity ε).
 * - Mode 0 (EuroAlco): Operating Profit (€M)
 * - Mode 1 (Carrefour): Gross Margin (%)
 * - Mode 2 (Sweet B vs Choco A): Choco A EBIT Margin (%) with unpassed inflation vs. price realization
 */
export function computeInflationElasticityGrid(
  rawParams: InflationElasticityParams,
  gridSize = 26,
): InflationElasticityGrid {
  const p = sanitizeParams(rawParams);
  const size = Math.max(8, Math.min(60, Math.round(gridSize)));
  const xMin = -0.1;
  const xMax = 0.2;
  const yMin = 0.0;
  const yMax = 2.0;

  const xValues: number[] = Array.from(
    { length: size },
    (_, i) => xMin + ((xMax - xMin) * i) / (size - 1),
  );
  const yValues: number[] = Array.from(
    { length: size },
    (_, i) => yMin + ((yMax - yMin) * i) / (size - 1),
  );

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  const mode = p.mode as 0 | 1 | 2;
  const netPriceMode = p.netPriceMode as 0 | 1;

  for (let yi = 0; yi < size; yi++) {
    const eps = yValues[yi]!;
    const row: Array<number | null> = [];
    for (let xi = 0; xi < size; xi++) {
      const gP = xValues[xi]!;
      let val: number;

      if (mode === 1) {
        const gV = Math.max(-0.99, -eps * gP);
        const scen = computeRevenueCogsInflationScenario(
          CARREFOUR_BASE.sales,
          CARREFOUR_BASE.cogs,
          gP,
          gV,
          p.inputInflation,
        );
        val = scen.newGrossMargin * 100; // display as %
      } else if (mode === 2) {
        // Choco A EBIT margin (%) when firm passes g_P and faces elasticity ε & cost inflation π_c
        const gV = Math.max(-0.99, -eps * gP);
        const rev = CHOCO_A_BASE.sales * (1 + gP) * (1 + gV);
        const cogs = CHOCO_A_BASE.cogs * (1 + p.inputInflation) * (1 + gV);
        const sga = CHOCO_A_BASE.sgaExDepr * (1 + p.inputInflation) * (1 + 0.5 * gV);
        const ebit = rev - cogs - sga - CHOCO_A_BASE.depr;
        val = rev > 1e-9 ? (ebit / rev) * 100 : 0;
      } else {
        const pt = evalEuroAlcoPoint(gP, eps, p.fixedCogsShare, p.sellingExpPct, netPriceMode);
        val = pt.operatingProfit;
      }

      if (!Number.isFinite(val)) {
        row.push(null);
      } else {
        row.push(val);
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  } else if (Math.abs(maxVal - minVal) < 1e-6) {
    maxVal = minVal + 1;
  }

  if (mode === 1) {
    return {
      xValues,
      yValues,
      values,
      minVal,
      clampedMaxVal: maxVal,
      metric: 'gross-margin',
      metricLabel: 'Gross margin (%)',
      unitPrefix: '',
      unitSuffix: '%',
    };
  }

  if (mode === 2) {
    return {
      xValues,
      yValues,
      values,
      minVal,
      clampedMaxVal: maxVal,
      metric: 'ebit-margin',
      metricLabel: 'Choco A EBIT margin (%)',
      unitPrefix: '',
      unitSuffix: '%',
    };
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
    metric: 'operating-profit',
    metricLabel: 'Operating profit (€M)',
    unitPrefix: '€',
    unitSuffix: 'M',
  };
}
