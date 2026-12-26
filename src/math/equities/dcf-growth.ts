export const DCF_MIN_SPREAD = 0.0025; // 25 bps floor between r_e and g_l

export interface DcfParams {
  [key: string]: number;
  d0: number;              // Current dividend / CF0 ($)
  shortTermGrowth: number; // g_s decimal, e.g. 0.14
  highGrowthYears: number; // n integer, 0 to 10 (0 = Constant Growth GGM)
  longTermGrowth: number;  // g_l decimal, e.g. 0.035
  requiredReturn: number;  // r_e decimal, e.g. 0.095
  marketPrice: number;     // Observed price P0 ($)
}

export interface DcfCashFlowBar {
  year: number;
  label: string;
  nominalAmount: number;
  presentValue: number;
  kind: 'stage1' | 'terminal';
}

export interface DcfResult {
  intrinsicValue: number;
  stage1PvSum: number;
  terminalValueAtN: number;
  pvTerminalValue: number;
  terminalValueShare: number;   // 0 to 1
  nextDividend: number;         // D1
  effectiveLongTermGrowth: number;
  domainClamped: boolean;
  spreadBps: number;
  impliedConstantGrowth: number;
  valuationGapPct: number;      // (IV0 - P0) / P0
  cashFlows: DcfCashFlowBar[];
}

export interface DcfSensitivityGrid {
  reValues: number[];
  glValues: number[];
  /** matrix[glIndex][reIndex] = IV0 or null if invalid (g_l >= r_e - 25 bps) */
  values: Array<Array<number | null>>;
  minVal: number;
  maxVal: number;
  clampedMaxVal: number;
}

export const DEFAULT_DCF_PARAMS: DcfParams = {
  d0: 3.2,
  shortTermGrowth: 0.14,
  highGrowthYears: 5,
  longTermGrowth: 0.035,
  requiredReturn: 0.095,
  marketPrice: 88,
};

export function computeTwoStageDcf(params: DcfParams): DcfResult {
  const d0 = Math.max(0.01, params.d0);
  const re = Math.max(0.01, params.requiredReturn);
  const n = Math.max(0, Math.min(12, Math.round(params.highGrowthYears)));
  const gs = params.shortTermGrowth;
  const maxAllowedGl = re - DCF_MIN_SPREAD;
  const domainClamped = params.longTermGrowth > maxAllowedGl;
  const gl = Math.min(params.longTermGrowth, maxAllowedGl);
  const spread = re - gl;

  const cashFlows: DcfCashFlowBar[] = [];
  let stage1PvSum = 0;
  let lastDiv = d0;

  for (let t = 1; t <= n; t++) {
    lastDiv = lastDiv * (1 + gs);
    const pv = lastDiv / Math.pow(1 + re, t);
    stage1PvSum += pv;
    cashFlows.push({
      year: t,
      label: `Y${t}`,
      nominalAmount: lastDiv,
      presentValue: pv,
      kind: 'stage1',
    });
  }

  const divAtNPlus1 = lastDiv * (1 + gl);
  const terminalValueAtN = divAtNPlus1 / spread;
  const pvTerminalValue = terminalValueAtN / Math.pow(1 + re, n);

  const intrinsicValue = stage1PvSum + pvTerminalValue;
  const terminalValueShare = intrinsicValue > 0 ? pvTerminalValue / intrinsicValue : 1;

  cashFlows.push({
    year: n,
    label: n === 0 ? 'TV₀' : `TV${n}`,
    nominalAmount: terminalValueAtN,
    presentValue: pvTerminalValue,
    kind: 'terminal',
  });

  const nextDividend = n === 0 ? d0 * (1 + gl) : d0 * (1 + gs);
  const p0 = Math.max(0.01, params.marketPrice);
  // Constant-growth implied g solving P0 = D0 * (1 + g) / (r_e - g)
  const impliedConstantGrowth = (p0 * re - d0) / (p0 + d0);
  const valuationGapPct = (intrinsicValue - p0) / p0;

  return {
    intrinsicValue,
    stage1PvSum,
    terminalValueAtN,
    pvTerminalValue,
    terminalValueShare,
    nextDividend,
    effectiveLongTermGrowth: gl,
    domainClamped,
    spreadBps: spread * 10000,
    impliedConstantGrowth,
    valuationGapPct,
    cashFlows,
  };
}

export interface SensitivityGridOptions {
  gridSize?: number;
  reMin?: number;
  reMax?: number;
  glMin?: number;
  glMax?: number;
}

export function computeDcfSensitivityGrid(
  params: DcfParams,
  options: SensitivityGridOptions = {},
): DcfSensitivityGrid {
  const size = options.gridSize ?? 28;
  const reMin = options.reMin ?? Math.max(0.04, params.requiredReturn - 0.04);
  const reMax = options.reMax ?? Math.min(0.18, params.requiredReturn + 0.05);
  const glMin = options.glMin ?? 0;
  const glMax = options.glMax ?? Math.min(0.12, Math.max(0.08, params.longTermGrowth + 0.045));

  const reValues: number[] = [];
  const glValues: number[] = [];

  for (let i = 0; i < size; i++) {
    reValues.push(reMin + ((reMax - reMin) * i) / (size - 1));
    glValues.push(glMin + ((glMax - glMin) * i) / (size - 1));
  }

  const values: Array<Array<number | null>> = [];
  const allFinite: number[] = [];

  for (let gIdx = 0; gIdx < size; gIdx++) {
    const gl = glValues[gIdx] ?? 0;
    const row: Array<number | null> = [];
    for (let rIdx = 0; rIdx < size; rIdx++) {
      const re = reValues[rIdx] ?? 0.09;
      if (gl > re - DCF_MIN_SPREAD) {
        row.push(null);
      } else {
        const res = computeTwoStageDcf({
          ...params,
          requiredReturn: re,
          longTermGrowth: gl,
        });
        row.push(res.intrinsicValue);
        allFinite.push(res.intrinsicValue);
      }
    }
    values.push(row);
  }

  allFinite.sort((a, b) => a - b);
  const minVal = allFinite[0] ?? 0;
  const maxVal = allFinite[allFinite.length - 1] ?? 100;
  // Cap color ramp at 94th percentile so the g_l -> r_e asymptote doesn't crush mid-range contrast
  const p94Idx = Math.min(allFinite.length - 1, Math.floor(allFinite.length * 0.94));
  const p94Val = allFinite[p94Idx] ?? maxVal;
  const clampedMaxVal = Math.max(
    minVal + 1,
    Math.min(maxVal, p94Val, params.marketPrice * 4.5),
  );

  return {
    reValues,
    glValues,
    values,
    minVal,
    maxVal,
    clampedMaxVal,
  };
}
