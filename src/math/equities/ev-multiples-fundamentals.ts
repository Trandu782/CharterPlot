export const EV_MULT_MIN_SPREAD = 0.0025; // 25 bps floor between WACC and g

export type EvMultiplesMode = 0 | 1 | 2; // 0 = EV/EBITDA, 1 = EV/Capital, 2 = Airline Peers

export interface EvMultiplesParams {
  [key: string]: number;
  mode: number;              // 0 = EV/EBITDA, 1 = EV/Capital, 2 = Airline Peers
  ebitda: number;            // Base EBITDA ($M)
  depreciation: number;      // Depreciation & amortization ($M)
  capex: number;             // Capital expenditures ($M)
  deltaWc: number;           // Change in working capital ($M), positive = cash drain
  taxRate: number;           // Effective tax rate decimal [0..0.45]
  wacc: number;              // Weighted average cost of capital decimal [0.04..0.16]
  growthRate: number;        // Long-run FCFF growth rate decimal [0.00..0.10]
  roc: number;               // Return on invested capital decimal [0.04..0.30]
  reinvestmentRate: number;  // Reinvestment rate decimal [0.00..0.85]
  observedEvEbitda: number;  // Observed market EV/EBITDA multiple (x)
}

export interface EvEbitdaWaterfallStep {
  id: 'after-tax-ebitda' | 'dep-shield' | 'capex-drag' | 'dwc-drag' | 'total';
  label: string;
  shortLabel: string;
  value: number;
  start: number;
  end: number;
  kind: 'positive' | 'negative' | 'total';
}

export interface EvCapitalCurvePoint {
  roc: number;
  evCapitalFixedG: number;
  evCapitalConsistent: number | null;
}

export interface AirlinePeerMetric {
  id: 'easyjet' | 'ryanair';
  name: string;
  currency: string;
  marketCap: number;
  debt: number;
  cash: number;
  netDebt: number;
  enterpriseValue: number;
  evEbitda: number;
  impliedEbitda: number;
  netCashPctOfMktCap: number;
}

export interface EvMultipleGrid {
  xValues: number[];
  yValues: number[];
  /** Indexed as values[yIdx][xIdx] (y = growthRate, x = wacc). Null where divergent. */
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface EvMultiplesResult {
  mode: EvMultiplesMode;
  effectiveGrowth: number;
  effectiveWacc: number;
  spread: number;
  spreadBps: number;
  domainClamped: boolean;

  // LM 7 Eq. 21 four-component EV/EBITDA decomposition
  afterTaxEbitdaTerm: number;
  depShieldTerm: number;
  capexDragTerm: number;
  dwcDragTerm: number;
  justifiedEvEbitda: number;
  impliedFcff1: number;
  fcffToEbitda: number;
  valuationGapMultiple: number; // justifiedEvEbitda - observedEvEbitda
  waterfallSteps: EvEbitdaWaterfallStep[];

  // LM 7 Eq. 18 EV/FCFF
  justifiedEvFcff: number;

  // LM 7 Eq. 26 EV/Invested Capital
  justifiedEvCapital: number;
  valueCreationSpread: number; // roc - wacc
  impliedSustainableGrowth: number; // roc * reinvestmentRate
  breakevenRocFixedG: number; // (wacc - g) / (1 - rr)
  evCapitalCurve: EvCapitalCurvePoint[];

  // LM 7 Exhibit 13 peers
  airlinePeers: readonly AirlinePeerMetric[];
  evEbitdaGapAirlines: number; // Ryanair - EasyJet
}

export const DEFAULT_EV_MULTIPLES_PARAMS: EvMultiplesParams = {
  mode: 0,
  ebitda: 300,
  depreciation: 150,
  capex: 190,
  deltaWc: 0,
  taxRate: 0.3,
  wacc: 0.071,
  growthRate: 0.02,
  roc: 0.12,
  reinvestmentRate: 0.3,
  observedEvEbitda: 3.52,
};

function buildAirlinePeer(
  id: 'easyjet' | 'ryanair',
  name: string,
  currency: string,
  marketCap: number,
  debt: number,
  cash: number,
  evEbitda: number,
): AirlinePeerMetric {
  const netDebt = debt - cash;
  const enterpriseValue = marketCap + debt - cash;
  const impliedEbitda = evEbitda > 0 ? enterpriseValue / evEbitda : 0;
  const netCashPctOfMktCap = marketCap > 0 ? (cash - debt) / marketCap : 0;
  return {
    id,
    name,
    currency,
    marketCap,
    debt,
    cash,
    netDebt,
    enterpriseValue,
    evEbitda,
    impliedEbitda,
    netCashPctOfMktCap,
  };
}

/**
 * 2027 CFA Level I Volume 5, Learning Module 7, Exhibit 13:
 * EasyJet (GBP M) and Ryanair (EUR M) EV bridges and EV/EBITDA multiples.
 */
export const AIRLINE_PEERS_EXHIBIT_13: readonly AirlinePeerMetric[] = [
  buildAirlinePeer('easyjet', 'easyJet', 'GBP', 3532.3, 3186.0, 3363.0, 2.93),
  buildAirlinePeer('ryanair', 'Ryanair', 'EUR', 20526.5, 2746.8, 4133.2, 6.18),
] as const;

function sanitizeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function normalizeMode(rawMode: number): EvMultiplesMode {
  const rounded = Math.round(sanitizeFinite(rawMode, 0));
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 0;
}

export function computeEvMultiplesFundamentals(
  params: EvMultiplesParams,
): EvMultiplesResult {
  const mode = normalizeMode(params.mode);
  const ebitda = Math.max(1, sanitizeFinite(params.ebitda, DEFAULT_EV_MULTIPLES_PARAMS.ebitda));
  const depreciation = Math.max(
    0,
    sanitizeFinite(params.depreciation, DEFAULT_EV_MULTIPLES_PARAMS.depreciation),
  );
  const capex = Math.max(0, sanitizeFinite(params.capex, DEFAULT_EV_MULTIPLES_PARAMS.capex));
  const deltaWc = sanitizeFinite(params.deltaWc, DEFAULT_EV_MULTIPLES_PARAMS.deltaWc);
  const taxRate = Math.min(
    0.95,
    Math.max(0, sanitizeFinite(params.taxRate, DEFAULT_EV_MULTIPLES_PARAMS.taxRate)),
  );
  const effectiveWacc = Math.max(
    0.01,
    sanitizeFinite(params.wacc, DEFAULT_EV_MULTIPLES_PARAMS.wacc),
  );
  const rawGrowth = sanitizeFinite(params.growthRate, DEFAULT_EV_MULTIPLES_PARAMS.growthRate);
  const maxAllowedGrowth = effectiveWacc - EV_MULT_MIN_SPREAD;
  const domainClamped = rawGrowth > maxAllowedGrowth;
  const effectiveGrowth = Math.min(rawGrowth, maxAllowedGrowth);
  const spread = Math.max(EV_MULT_MIN_SPREAD, effectiveWacc - effectiveGrowth);

  const roc = Math.min(
    0.6,
    Math.max(0, sanitizeFinite(params.roc, DEFAULT_EV_MULTIPLES_PARAMS.roc)),
  );
  const reinvestmentRate = Math.min(
    0.98,
    Math.max(
      0,
      sanitizeFinite(params.reinvestmentRate, DEFAULT_EV_MULTIPLES_PARAMS.reinvestmentRate),
    ),
  );
  const observedEvEbitda = Math.max(
    0.01,
    sanitizeFinite(params.observedEvEbitda, DEFAULT_EV_MULTIPLES_PARAMS.observedEvEbitda),
  );

  // LM 7 Eq. 21: Four-component EV/EBITDA decomposition
  const afterTaxEbitdaTerm = (1 - taxRate) / spread;
  const depShieldTerm = (depreciation * taxRate) / ebitda / spread;
  const capexDragTerm = -(capex / ebitda) / spread;
  const dwcDragTerm = -(deltaWc / ebitda) / spread;
  const justifiedEvEbitda =
    afterTaxEbitdaTerm + depShieldTerm + capexDragTerm + dwcDragTerm;

  const impliedFcff1 =
    ebitda * (1 - taxRate) + depreciation * taxRate - capex - deltaWc;
  const fcffToEbitda = impliedFcff1 / ebitda;

  // Build waterfall cumulative positions
  let cursor = 0;
  const step1Start = cursor;
  cursor += afterTaxEbitdaTerm;
  const step1End = cursor;

  const step2Start = cursor;
  cursor += depShieldTerm;
  const step2End = cursor;

  const step3Start = cursor;
  cursor += capexDragTerm;
  const step3End = cursor;

  const step4Start = cursor;
  cursor += dwcDragTerm;
  const step4End = cursor;

  const waterfallSteps: EvEbitdaWaterfallStep[] = [
    {
      id: 'after-tax-ebitda',
      label: 'After-tax EBITDA',
      shortLabel: '(1−t) EBITDA',
      value: afterTaxEbitdaTerm,
      start: step1Start,
      end: step1End,
      kind: 'positive',
    },
    {
      id: 'dep-shield',
      label: 'Dep. tax shield',
      shortLabel: '+Dep·t',
      value: depShieldTerm,
      start: step2Start,
      end: step2End,
      kind: 'positive',
    },
    {
      id: 'capex-drag',
      label: 'CapEx drag',
      shortLabel: '−CapEx',
      value: capexDragTerm,
      start: step3Start,
      end: step3End,
      kind: 'negative',
    },
    {
      id: 'dwc-drag',
      label: 'ΔWC drag',
      shortLabel: '−ΔWC',
      value: dwcDragTerm,
      start: step4Start,
      end: step4End,
      kind: dwcDragTerm > 0 ? 'positive' : 'negative',
    },
    {
      id: 'total',
      label: 'Justified EV/EBITDA',
      shortLabel: 'EV/EBITDA',
      value: justifiedEvEbitda,
      start: 0,
      end: justifiedEvEbitda,
      kind: 'total',
    },
  ];

  // LM 7 Eq. 18: EV / FCFF_{t+1}
  const justifiedEvFcff = 1 / spread;

  // LM 7 Eq. 26: EV / Book Value of Invested Capital
  const justifiedEvCapital = (roc * (1 - reinvestmentRate)) / spread;
  const valueCreationSpread = roc - effectiveWacc;
  const impliedSustainableGrowth = roc * reinvestmentRate;
  const retentionDenom = Math.max(0.02, 1 - reinvestmentRate);
  const breakevenRocFixedG = spread / retentionDenom;

  const evCapitalCurve: EvCapitalCurvePoint[] = [];
  const curveSteps = 27;
  const rocMin = 0.04;
  const rocMax = 0.3;
  for (let i = 0; i < curveSteps; i++) {
    const r = rocMin + ((rocMax - rocMin) * i) / (curveSteps - 1);
    const evCapitalFixedG = (r * (1 - reinvestmentRate)) / spread;
    const consistentG = r * reinvestmentRate;
    const consistentSpread = effectiveWacc - consistentG;
    const evCapitalConsistent =
      consistentSpread >= EV_MULT_MIN_SPREAD
        ? (r * (1 - reinvestmentRate)) / consistentSpread
        : null;
    evCapitalCurve.push({
      roc: r,
      evCapitalFixedG,
      evCapitalConsistent,
    });
  }

  const easyjet = AIRLINE_PEERS_EXHIBIT_13[0];
  const ryanair = AIRLINE_PEERS_EXHIBIT_13[1];
  const evEbitdaGapAirlines =
    easyjet && ryanair ? ryanair.evEbitda - easyjet.evEbitda : 0;

  return {
    mode,
    effectiveGrowth,
    effectiveWacc,
    spread,
    spreadBps: spread * 10000,
    domainClamped,
    afterTaxEbitdaTerm,
    depShieldTerm,
    capexDragTerm,
    dwcDragTerm,
    justifiedEvEbitda,
    impliedFcff1,
    fcffToEbitda,
    valuationGapMultiple: justifiedEvEbitda - observedEvEbitda,
    waterfallSteps,
    justifiedEvFcff,
    justifiedEvCapital,
    valueCreationSpread,
    impliedSustainableGrowth,
    breakevenRocFixedG,
    evCapitalCurve,
    airlinePeers: AIRLINE_PEERS_EXHIBIT_13,
    evEbitdaGapAirlines,
  };
}

/**
 * Generates a sensitivity grid over x = WACC [0.04..0.16] and y = g [0.00..0.10].
 * Cells where g >= WACC - EV_MULT_MIN_SPREAD are marked null (divergent zone).
 * Upper color bound is clamped at the 94th percentile so the asymptote preserves
 * mid-range contrast across the heatmap and 3D surface.
 */
export function computeEvMultipleGrid(
  params: EvMultiplesParams,
  gridSize = 26,
): EvMultipleGrid {
  const size = Math.max(4, Math.min(60, Math.round(sanitizeFinite(gridSize, 26))));
  const mode = normalizeMode(params.mode);
  const waccMin = 0.04;
  const waccMax = 0.16;
  const gMin = 0.0;
  const gMax = 0.1;

  const xValues: number[] = [];
  const yValues: number[] = [];
  for (let i = 0; i < size; i++) {
    xValues.push(waccMin + ((waccMax - waccMin) * i) / (size - 1));
    yValues.push(gMin + ((gMax - gMin) * i) / (size - 1));
  }

  const values: Array<Array<number | null>> = [];
  const allFinite: number[] = [];

  for (let yIdx = 0; yIdx < size; yIdx++) {
    const g = yValues[yIdx] ?? 0;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < size; xIdx++) {
      const wacc = xValues[xIdx] ?? 0.071;
      if (g >= wacc - EV_MULT_MIN_SPREAD) {
        row.push(null);
        continue;
      }
      const res = computeEvMultiplesFundamentals({
        ...params,
        wacc,
        growthRate: g,
      });
      const metric =
        mode === 1 ? res.justifiedEvCapital : res.justifiedEvEbitda;
      if (Number.isFinite(metric)) {
        row.push(metric);
        allFinite.push(metric);
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  allFinite.sort((a, b) => a - b);
  const minVal = allFinite[0] ?? 0;
  const maxVal = allFinite[allFinite.length - 1] ?? 10;
  const p94Idx = Math.min(allFinite.length - 1, Math.floor(allFinite.length * 0.94));
  const p94Val = allFinite[p94Idx] ?? maxVal;
  const clampedMaxVal = Math.max(minVal + 0.5, Math.min(maxVal, p94Val));

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal,
  };
}
