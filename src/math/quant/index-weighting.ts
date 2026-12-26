export interface IndexStock {
  id: 'A' | 'B' | 'C' | 'D' | 'E' | string;
  label: string;
  /** Beginning price P_{i,0} */
  price0: number;
  /** Ending price P_{i,1} */
  price1: number;
  /** Shares outstanding Q_i */
  shares: number;
  /** Free-float factor f_i in (0, 1] */
  floatFactor: number;
  /** Cash dividend per share at t=1 (Div_{i,1}) */
  dividend1: number;
  /** Fundamental metric proxy (e.g., normalized earnings/cash flow) for fundamental weighting */
  fundamentalValue: number;
}

export interface IndexWeightingParams {
  [key: string]: number;
  /** Discrete split ratio applied to Stock A (1 = no split, 2 = 2-for-1, 3 = 3-for-1, 5 = 5-for-1) */
  stockASplitRatio: number;
  /** Ending price of Stock A (default 55) */
  stockAEndPrice: number;
  /** Ending price of Stock E — small-cap high-return stock (default 10) */
  stockEEndPrice: number;
  /** Free-float factor of Stock D (default 0.20) */
  stockDFloatFactor: number;
  /** Multiplier applied to all t=1 dividends (default 1.0) */
  dividendScale: number;
  /** Chart mode: 0 = Returns comparison, 1 = Constituent weight shift */
  chartMode: number;
}

export type WeightingSchemeKey =
  | 'floatCap'
  | 'fullCap'
  | 'price'
  | 'equal'
  | 'fundamental';

export interface IndexSchemeResult {
  key: WeightingSchemeKey;
  label: string;
  shortLabel: string;
  /** Initial divisor before any stock split adjustment (V0 = 100) */
  divisorInitial: number;
  /** Effective divisor after Stock A split adjustment */
  divisorEffective: number;
  /** Base index value V0 (always 100) */
  value0: number;
  /** Ending price-only index value V1_price */
  value1Price: number;
  /** Ending total-return index value V1_total */
  value1Total: number;
  /** Price return (V1_price / V0 - 1) */
  priceReturn: number;
  /** Total return (V1_total / V0 - 1) */
  totalReturn: number;
  /** Income / dividend return component (totalReturn - priceReturn) */
  incomeReturn: number;
  /** Pre-split constituent weights at t=0 (sum = 1) */
  initialWeights: number[];
  /** Post-split constituent weights at t=0 (sum = 1) */
  postSplitWeights: number[];
  /** Ending constituent weights at t=1 (price-only, sum = 1) */
  endingWeights: number[];
}

export interface IndexComparisonResult {
  stocks: IndexStock[];
  postSplitStocks: IndexStock[];
  splitRatio: number;
  schemes: Record<WeightingSchemeKey, IndexSchemeResult>;
  orderedSchemes: IndexSchemeResult[];
  /** Pre-split vs post-split Stock A weight drop under price weighting */
  stockAPriceWeightShift: number;
  /** Pre-split vs post-split Stock B weight shift under price weighting */
  stockBPriceWeightShift: number;
  /** Float-cap minus price-weighted price return spread */
  floatVsPriceSpread: number;
  /** Equal-weighted minus float-cap price return spread */
  equalVsFloatSpread: number;
  /** Average income contribution across schemes for summary KPI */
  floatCapIncomeReturn: number;
}

export interface IndexWeightingResult extends IndexComparisonResult {
  chartMode: 0 | 1;
}

export const BASE_INDEX_VALUE = 100;
const EQUAL_WEIGHT_NOTIONAL = 15000;
const ALLOWED_SPLIT_RATIOS = [1, 2, 3, 5] as const;

/**
 * 5-security baseline universe matching 2027 CFA Level I Vol 1 LM 3 Exhibits 9–21.
 */
export const DEFAULT_UNIVERSE: readonly IndexStock[] = [
  {
    id: 'A',
    label: 'Stock A',
    price0: 50,
    price1: 55,
    shares: 15000,
    floatFactor: 1.0,
    dividend1: 2.0,
    fundamentalValue: 60000,
  },
  {
    id: 'B',
    label: 'Stock B',
    price0: 40,
    price1: 50,
    shares: 10000,
    floatFactor: 0.9,
    dividend1: 3.0,
    fundamentalValue: 45000,
  },
  {
    id: 'C',
    label: 'Stock C',
    price0: 30,
    price1: 35,
    shares: 20000,
    floatFactor: 0.8,
    dividend1: 0.0,
    fundamentalValue: 50000,
  },
  {
    id: 'D',
    label: 'Stock D',
    price0: 25,
    price1: 15,
    shares: 20000,
    floatFactor: 0.2,
    dividend1: 1.0,
    fundamentalValue: 35000,
  },
  {
    id: 'E',
    label: 'Stock E',
    price0: 5,
    price1: 10,
    shares: 50000,
    floatFactor: 0.75,
    dividend1: 0.5,
    fundamentalValue: 10000,
  },
] as const;

export const DEFAULT_INDEX_WEIGHTING_PARAMS: IndexWeightingParams = {
  stockASplitRatio: 1,
  stockAEndPrice: 55,
  stockEEndPrice: 10,
  stockDFloatFactor: 0.2,
  dividendScale: 1.0,
  chartMode: 0,
};

function sanitizePositive(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return value;
}

function sanitizeNonNegative(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value < 0) return fallback;
  return value;
}

function sanitizeFloatFactor(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0.05, value));
}

function sanitizeSplitRatio(value: number): number {
  if (!Number.isFinite(value) || value <= 1) return 1;
  // Snap to closest valid discrete split choice when non-integer
  let best: number = 1;
  let minDiff = Infinity;
  for (const candidate of ALLOWED_SPLIT_RATIOS) {
    const diff = Math.abs(value - candidate);
    if (diff < minDiff) {
      minDiff = diff;
      best = candidate;
    }
  }
  return best;
}

function normalizeWeights(values: number[]): number[] {
  const sum = values.reduce((acc, v) => acc + v, 0);
  if (!Number.isFinite(sum) || sum <= 0) {
    const uniform = values.length > 0 ? 1 / values.length : 0;
    return values.map(() => uniform);
  }
  return values.map((v) => v / sum);
}

function sumValues(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}

function applySplitToUniverse(
  stocks: readonly IndexStock[],
  splitRatio: number,
): IndexStock[] {
  return stocks.map((stock, idx) => {
    const price0 = sanitizePositive(stock.price0, 1);
    const price1 = sanitizePositive(stock.price1, price0);
    const shares = sanitizePositive(stock.shares, 1);
    const floatFactor = sanitizeFloatFactor(stock.floatFactor, 1);
    const dividend1 = sanitizeNonNegative(stock.dividend1, 0);
    const fundamentalValue = sanitizePositive(stock.fundamentalValue, 1);

    if (idx === 0 && splitRatio > 1) {
      return {
        ...stock,
        price0: price0 / splitRatio,
        price1: price1 / splitRatio,
        shares: shares * splitRatio,
        floatFactor,
        dividend1: dividend1 / splitRatio,
        fundamentalValue,
      };
    }
    return {
      ...stock,
      price0,
      price1,
      shares,
      floatFactor,
      dividend1,
      fundamentalValue,
    };
  });
}

function buildSchemeResult(
  key: WeightingSchemeKey,
  label: string,
  shortLabel: string,
  initialNumeratorValues: number[],
  postSplitNumeratorValues: number[],
  endingPriceValues: number[],
  endingDividendValues: number[],
  divisorInitialOverride?: number,
): IndexSchemeResult {
  const sum0 = sumValues(initialNumeratorValues);
  const sumPost = sumValues(postSplitNumeratorValues);
  const sumEndPrice = sumValues(endingPriceValues);
  const sumEndDiv = sumValues(endingDividendValues);

  const divisorInitial =
    divisorInitialOverride !== undefined && divisorInitialOverride > 0
      ? divisorInitialOverride
      : Math.max(1e-9, sum0 / BASE_INDEX_VALUE);
  const divisorEffective = Math.max(1e-9, sumPost / BASE_INDEX_VALUE);

  const value0 = sumPost / divisorEffective;
  const value1Price = sumEndPrice / divisorEffective;
  const value1Total = (sumEndPrice + sumEndDiv) / divisorEffective;
  const priceReturn = value1Price / value0 - 1;
  const totalReturn = value1Total / value0 - 1;

  return {
    key,
    label,
    shortLabel,
    divisorInitial,
    divisorEffective,
    value0,
    value1Price,
    value1Total,
    priceReturn,
    totalReturn,
    incomeReturn: totalReturn - priceReturn,
    initialWeights: normalizeWeights(initialNumeratorValues),
    postSplitWeights: normalizeWeights(postSplitNumeratorValues),
    endingWeights: normalizeWeights(endingPriceValues),
  };
}

/**
 * Pure index comparison engine across all 5 CFA weighting schemes:
 * Float-Adjusted Market-Cap, Full Market-Cap, Price-Weighted, Equal-Weighted, and Fundamental-Weighted.
 */
export function computeIndexComparisonFromUniverse(
  stocksInput: readonly IndexStock[],
  stockASplitRatio = 1,
): IndexComparisonResult {
  const source = stocksInput.length > 0 ? stocksInput : DEFAULT_UNIVERSE;
  const splitRatio = sanitizeSplitRatio(stockASplitRatio);

  const stocks: IndexStock[] = source.map((s) => ({
    ...s,
    price0: sanitizePositive(s.price0, 1),
    price1: sanitizePositive(s.price1, 1),
    shares: sanitizePositive(s.shares, 1),
    floatFactor: sanitizeFloatFactor(s.floatFactor, 1),
    dividend1: sanitizeNonNegative(s.dividend1, 0),
    fundamentalValue: sanitizePositive(s.fundamentalValue, 1),
  }));
  const postSplitStocks = applySplitToUniverse(stocks, splitRatio);

  // 1. Float-Adjusted Market-Cap Weighted
  const floatCap0 = stocks.map((s) => s.floatFactor * s.shares * s.price0);
  const floatCapPost = postSplitStocks.map((s) => s.floatFactor * s.shares * s.price0);
  const floatCap1 = postSplitStocks.map((s) => s.floatFactor * s.shares * s.price1);
  const floatDiv1 = postSplitStocks.map((s) => s.floatFactor * s.shares * s.dividend1);
  const floatCap = buildSchemeResult(
    'floatCap',
    'Float-adjusted market-cap',
    'Float cap',
    floatCap0,
    floatCapPost,
    floatCap1,
    floatDiv1,
  );

  // 2. Full Market-Cap Weighted
  const fullCap0 = stocks.map((s) => s.shares * s.price0);
  const fullCapPost = postSplitStocks.map((s) => s.shares * s.price0);
  const fullCap1 = postSplitStocks.map((s) => s.shares * s.price1);
  const fullDiv1 = postSplitStocks.map((s) => s.shares * s.dividend1);
  const fullCap = buildSchemeResult(
    'fullCap',
    'Full market-cap',
    'Full cap',
    fullCap0,
    fullCapPost,
    fullCap1,
    fullDiv1,
  );

  // 3. Price-Weighted
  const price0 = stocks.map((s) => s.price0);
  const pricePost = postSplitStocks.map((s) => s.price0);
  const price1 = postSplitStocks.map((s) => s.price1);
  const priceDiv1 = postSplitStocks.map((s) => s.dividend1);
  const price = buildSchemeResult(
    'price',
    'Price-weighted',
    'Price',
    price0,
    pricePost,
    price1,
    priceDiv1,
  );

  // 4. Equal-Weighted (initialized to $15,000 total notional => D = 150 at V0 = 100)
  const perStockNotional = EQUAL_WEIGHT_NOTIONAL / stocks.length;
  const equalUnits0 = stocks.map((s) => perStockNotional / s.price0);
  const equalUnitsPost = postSplitStocks.map((s) => perStockNotional / s.price0);
  const equal0 = stocks.map((s, i) => (equalUnits0[i] ?? 0) * s.price0);
  const equalPost = postSplitStocks.map((s, i) => (equalUnitsPost[i] ?? 0) * s.price0);
  const equal1 = postSplitStocks.map((s, i) => (equalUnitsPost[i] ?? 0) * s.price1);
  const equalDiv1 = postSplitStocks.map((s, i) => (equalUnitsPost[i] ?? 0) * s.dividend1);
  const equal = buildSchemeResult(
    'equal',
    'Equal-weighted',
    'Equal',
    equal0,
    equalPost,
    equal1,
    equalDiv1,
    EQUAL_WEIGHT_NOTIONAL / BASE_INDEX_VALUE,
  );

  // 5. Fundamental-Weighted (shares initialized proportional to fundamentalValue at t=0)
  const fundTotal = sumValues(stocks.map((s) => s.fundamentalValue));
  const fundNotional0 = stocks.map((s) => (s.fundamentalValue / fundTotal) * EQUAL_WEIGHT_NOTIONAL);
  const fundUnitsPost = postSplitStocks.map((s, i) => (fundNotional0[i] ?? 0) / s.price0);
  const fund1 = postSplitStocks.map((s, i) => (fundUnitsPost[i] ?? 0) * s.price1);
  const fundDiv1 = postSplitStocks.map((s, i) => (fundUnitsPost[i] ?? 0) * s.dividend1);
  const fundamental = buildSchemeResult(
    'fundamental',
    'Fundamental-weighted',
    'Fundamental',
    fundNotional0,
    fundNotional0,
    fund1,
    fundDiv1,
    EQUAL_WEIGHT_NOTIONAL / BASE_INDEX_VALUE,
  );

  const schemes: Record<WeightingSchemeKey, IndexSchemeResult> = {
    floatCap,
    fullCap,
    price,
    equal,
    fundamental,
  };

  const orderedSchemes: IndexSchemeResult[] = [
    floatCap,
    fullCap,
    price,
    equal,
    fundamental,
  ];

  const stockAPriceWeightShift =
    (price.postSplitWeights[0] ?? 0) - (price.initialWeights[0] ?? 0);
  const stockBPriceWeightShift =
    (price.postSplitWeights[1] ?? 0) - (price.initialWeights[1] ?? 0);

  return {
    stocks,
    postSplitStocks,
    splitRatio,
    schemes,
    orderedSchemes,
    stockAPriceWeightShift,
    stockBPriceWeightShift,
    floatVsPriceSpread: floatCap.priceReturn - price.priceReturn,
    equalVsFloatSpread: equal.priceReturn - floatCap.priceReturn,
    floatCapIncomeReturn: floatCap.incomeReturn,
  };
}

/**
 * Interactive CharterPlot entry point applying parameter overrides to DEFAULT_UNIVERSE.
 */
export function computeIndexWeighting(
  rawParams: Partial<IndexWeightingParams> = {},
): IndexWeightingResult {
  const splitRatio = sanitizeSplitRatio(
    rawParams.stockASplitRatio ?? DEFAULT_INDEX_WEIGHTING_PARAMS.stockASplitRatio,
  );
  const stockAEndPrice = sanitizePositive(
    rawParams.stockAEndPrice ?? DEFAULT_INDEX_WEIGHTING_PARAMS.stockAEndPrice,
    DEFAULT_INDEX_WEIGHTING_PARAMS.stockAEndPrice,
  );
  const stockEEndPrice = sanitizePositive(
    rawParams.stockEEndPrice ?? DEFAULT_INDEX_WEIGHTING_PARAMS.stockEEndPrice,
    DEFAULT_INDEX_WEIGHTING_PARAMS.stockEEndPrice,
  );
  const stockDFloatFactor = sanitizeFloatFactor(
    rawParams.stockDFloatFactor ?? DEFAULT_INDEX_WEIGHTING_PARAMS.stockDFloatFactor,
    DEFAULT_INDEX_WEIGHTING_PARAMS.stockDFloatFactor,
  );
  const dividendScale = sanitizeNonNegative(
    rawParams.dividendScale ?? DEFAULT_INDEX_WEIGHTING_PARAMS.dividendScale,
    DEFAULT_INDEX_WEIGHTING_PARAMS.dividendScale,
  );
  const chartMode: 0 | 1 = (rawParams.chartMode ?? 0) >= 0.5 ? 1 : 0;

  const adjustedUniverse: IndexStock[] = DEFAULT_UNIVERSE.map((stock) => {
    const scaledDiv = stock.dividend1 * dividendScale;
    if (stock.id === 'A') {
      return { ...stock, price1: stockAEndPrice, dividend1: scaledDiv };
    }
    if (stock.id === 'D') {
      return { ...stock, floatFactor: stockDFloatFactor, dividend1: scaledDiv };
    }
    if (stock.id === 'E') {
      return { ...stock, price1: stockEEndPrice, dividend1: scaledDiv };
    }
    return { ...stock, dividend1: scaledDiv };
  });

  const comparison = computeIndexComparisonFromUniverse(adjustedUniverse, splitRatio);
  return {
    ...comparison,
    chartMode,
  };
}
