export interface RepoMarginParams {
  [key: string]: number;
  /** 0 = Financing Repo (standard), 1 = Reverse-Repo Short Sale */
  mode: number;
  /** Initial security value at par in USD millions (e.g. 100 = USD 100M) */
  securityPrice0: number;
  /** Initial Margin ratio >= 1.00 (e.g. 1.02 = 102%) */
  initialMargin: number;
  /** Annualized repo rate as decimal (allows negative special rates, e.g. -0.01) */
  repoRate: number;
  /** Repo term T in calendar days (>= 1) */
  repoTermDays: number;
  /** Mark-to-market elapsed days t, clamped to [1, T] */
  elapsedDays: number;
  /** Money-market day-count convention: 360 or 365 */
  dayCountBasis: number;
  /** Mark-to-market (or buyback) collateral price ratio vs par (e.g. 1.03 = 103%) */
  collateralPriceRatio: number;
}

export interface RepoMarginCurvePoint {
  collateralPriceRatio: number;
  /** Variation margin in USD (Financing Repo mode) */
  variationMargin: number;
  /** Variation margin in USD millions */
  variationMarginM: number;
  /** Reverse-repo short-sale P&L in USD */
  reverseRepoProfit: number;
  /** Reverse-repo short-sale P&L in USD millions */
  reverseRepoProfitM: number;
}

export interface RepoMarginGrid2D {
  xValues: number[];
  yValues: number[];
  /** Variation margin in USD millions, indexed as values[yIdx][xIdx] */
  values: Array<Array<number | null>>;
  minVal: number;
  clampedMaxVal: number;
}

export interface RepoMarginAnalytics {
  mode: 0 | 1;
  dayCountBasis: 360 | 365;
  securityPrice0Usd: number;
  initialMargin: number;
  haircut: number;
  repoRate: number;
  repoTermDays: number;
  elapsedDays: number;
  collateralPriceRatio: number;
  /** Initial cash lent / borrowed (USD) */
  purchasePrice0: number;
  purchasePrice0M: number;
  /** Self-funded equity gap at inception: SecurityPrice_0 - PurchasePrice_0 (USD) */
  selfFundedGap: number;
  selfFundedGapM: number;
  /** Accrued purchase price at day t (USD) */
  purchasePriceT: number;
  purchasePriceTM: number;
  /** Repo interest accrued through day t (USD) */
  accruedInterestT: number;
  /** Total repurchase price at maturity T (USD) */
  repurchasePriceT: number;
  repurchasePriceTM: number;
  /** Repo interest over full term T (USD) */
  totalRepoInterest: number;
  /** Required collateral at day t: IM * PurchasePrice_t (USD) */
  requiredCollateralT: number;
  requiredCollateralTM: number;
  /** Current collateral market value at day t (USD) */
  securityPriceT: number;
  securityPriceTM: number;
  /** Variation Margin at day t: (IM * PurchasePrice_t) - SecurityPrice_t (USD) */
  variationMargin: number;
  variationMarginM: number;
  /** 'call' if VM > 0, 'release' if VM < 0, 'balanced' if |VM| < $0.01 */
  marginStatus: 'call' | 'release' | 'balanced';
  /** Face value of collateral to post (VM > 0) or release (VM < 0), |VM| / priceRatio (USD) */
  collateralActionFaceValue: number;
  collateralActionFaceValueM: number;
  /** Breakeven collateral price ratio where VM = 0 */
  breakevenCollateralRatio: number;
  /** Breakeven collateral value where VM = 0 (USD) */
  breakevenCollateralPrice: number;
  /** Reverse-repo short-sale P&L: RepurchasePrice_T - SecurityPrice_T (USD) */
  reverseRepoProfit: number;
  reverseRepoProfitM: number;
  /** Ending bond price ratio at which reverse-repo short-sale breaks even */
  breakevenShortPriceRatio: number;
  /** Ending bond price value at which reverse-repo short-sale breaks even (USD) */
  breakevenShortPrice: number;
  /** Sampled curve points across collateral price % [0.85, 1.15] */
  curvePoints: RepoMarginCurvePoint[];
}

export const DEFAULT_REPO_MARGIN_PARAMS: RepoMarginParams = {
  mode: 0,
  securityPrice0: 100,
  initialMargin: 1.02,
  repoRate: 0.0025,
  repoTermDays: 30,
  elapsedDays: 5,
  dayCountBasis: 360,
  collateralPriceRatio: 1.03,
};

function sanitizeNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function normalizeMode(mode: number): 0 | 1 {
  return Math.round(sanitizeNumber(mode, 0)) === 1 ? 1 : 0;
}

function normalizeDayCount(basis: number): 360 | 365 {
  return Math.round(sanitizeNumber(basis, 360)) === 365 ? 365 : 360;
}

interface SanitizedRepoInputs {
  mode: 0 | 1;
  securityPrice0M: number;
  securityPrice0Usd: number;
  initialMargin: number;
  repoRate: number;
  repoTermDays: number;
  elapsedDays: number;
  dayCountBasis: 360 | 365;
  collateralPriceRatio: number;
}

function sanitizeRepoParams(params: RepoMarginParams): SanitizedRepoInputs {
  const mode = normalizeMode(params.mode);
  const securityPrice0M = Math.max(
    1,
    sanitizeNumber(params.securityPrice0, DEFAULT_REPO_MARGIN_PARAMS.securityPrice0),
  );
  const initialMargin = Math.max(
    1,
    sanitizeNumber(params.initialMargin, DEFAULT_REPO_MARGIN_PARAMS.initialMargin),
  );
  const repoRate = Math.min(
    0.5,
    Math.max(
      -0.25,
      sanitizeNumber(params.repoRate, DEFAULT_REPO_MARGIN_PARAMS.repoRate),
    ),
  );
  const repoTermDays = Math.max(
    1,
    Math.min(
      365,
      Math.round(
        sanitizeNumber(params.repoTermDays, DEFAULT_REPO_MARGIN_PARAMS.repoTermDays),
      ),
    ),
  );
  const rawElapsed = Math.round(
    sanitizeNumber(params.elapsedDays, DEFAULT_REPO_MARGIN_PARAMS.elapsedDays),
  );
  const elapsedDays = Math.min(repoTermDays, Math.max(1, rawElapsed));
  const dayCountBasis = normalizeDayCount(params.dayCountBasis);
  const rawRatio = sanitizeNumber(
    params.collateralPriceRatio,
    DEFAULT_REPO_MARGIN_PARAMS.collateralPriceRatio,
  );
  const collateralPriceRatio = Math.max(0.01, rawRatio);

  return {
    mode,
    securityPrice0M,
    securityPrice0Usd: securityPrice0M * 1_000_000,
    initialMargin,
    repoRate,
    repoTermDays,
    elapsedDays,
    dayCountBasis,
    collateralPriceRatio,
  };
}

/**
 * Computes full Repo Margin, Haircut, Variation Margin, and Reverse-Repo Short-Sale
 * analytics following the 2027 CFA Level I Volume 6 LM 4 formulas.
 */
export function computeRepoMarginAnalytics(
  params: RepoMarginParams,
): RepoMarginAnalytics {
  const s = sanitizeRepoParams(params);
  const {
    mode,
    securityPrice0Usd,
    initialMargin,
    repoRate,
    repoTermDays,
    elapsedDays,
    dayCountBasis,
    collateralPriceRatio,
  } = s;

  const purchasePrice0 = securityPrice0Usd / initialMargin;
  const selfFundedGap = securityPrice0Usd - purchasePrice0;
  const haircut = 1 - 1 / initialMargin;

  const accrualFactorT = 1 + (repoRate * elapsedDays) / dayCountBasis;
  const accrualFactorMaturity = 1 + (repoRate * repoTermDays) / dayCountBasis;

  const purchasePriceT = purchasePrice0 * accrualFactorT;
  const accruedInterestT = purchasePriceT - purchasePrice0;
  const repurchasePriceT = purchasePrice0 * accrualFactorMaturity;
  const totalRepoInterest = repurchasePriceT - purchasePrice0;

  const requiredCollateralT = initialMargin * purchasePriceT;
  const securityPriceT = securityPrice0Usd * collateralPriceRatio;

  // VM > 0 => undercollateralized (margin call); VM < 0 => overcollateralized (release)
  const variationMargin = requiredCollateralT - securityPriceT;
  const marginStatus: 'call' | 'release' | 'balanced' =
    Math.abs(variationMargin) < 0.01
      ? 'balanced'
      : variationMargin > 0
        ? 'call'
        : 'release';

  const collateralActionFaceValue = Math.abs(variationMargin) / collateralPriceRatio;

  const breakevenCollateralPrice = requiredCollateralT;
  const breakevenCollateralRatio = breakevenCollateralPrice / securityPrice0Usd;

  // Reverse-Repo Short-Sale P&L (at maturity repurchase price vs ending security price)
  const reverseRepoProfit = repurchasePriceT - securityPriceT;
  const breakevenShortPrice = repurchasePriceT;
  const breakevenShortPriceRatio = breakevenShortPrice / securityPrice0Usd;

  const minRatio = Math.min(0.85, Math.max(0.5, collateralPriceRatio - 0.04));
  const maxRatio = Math.max(1.15, Math.min(1.5, collateralPriceRatio + 0.04));
  const steps = 60;
  const curvePoints: RepoMarginCurvePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const ratio = minRatio + ((maxRatio - minRatio) * i) / steps;
    const secVal = securityPrice0Usd * ratio;
    const vm = requiredCollateralT - secVal;
    const profit = repurchasePriceT - secVal;
    curvePoints.push({
      collateralPriceRatio: ratio,
      variationMargin: vm,
      variationMarginM: vm / 1_000_000,
      reverseRepoProfit: profit,
      reverseRepoProfitM: profit / 1_000_000,
    });
  }

  return {
    mode,
    dayCountBasis,
    securityPrice0Usd,
    initialMargin,
    haircut,
    repoRate,
    repoTermDays,
    elapsedDays,
    collateralPriceRatio,
    purchasePrice0,
    purchasePrice0M: purchasePrice0 / 1_000_000,
    selfFundedGap,
    selfFundedGapM: selfFundedGap / 1_000_000,
    purchasePriceT,
    purchasePriceTM: purchasePriceT / 1_000_000,
    accruedInterestT,
    repurchasePriceT,
    repurchasePriceTM: repurchasePriceT / 1_000_000,
    totalRepoInterest,
    requiredCollateralT,
    requiredCollateralTM: requiredCollateralT / 1_000_000,
    securityPriceT,
    securityPriceTM: securityPriceT / 1_000_000,
    variationMargin,
    variationMarginM: variationMargin / 1_000_000,
    marginStatus,
    collateralActionFaceValue,
    collateralActionFaceValueM: collateralActionFaceValue / 1_000_000,
    breakevenCollateralRatio,
    breakevenCollateralPrice,
    reverseRepoProfit,
    reverseRepoProfitM: reverseRepoProfit / 1_000_000,
    breakevenShortPriceRatio,
    breakevenShortPrice,
    curvePoints,
  };
}

/**
 * Generates a 2D SensitivityGrid2D-compatible grid of Variation Margin (in USD millions)
 * across (Collateral Price % of Par x Required Initial Margin %).
 *
 * Holds the existing loan's accrued PurchasePrice_t fixed at the current parameter state
 * so varying required Initial Margin along the y-axis cleanly exposes the diagonal
 * margin-call (VM > 0) vs. collateral-release (VM < 0) frontier.
 */
export function computeRepoMarginGrid(
  params: RepoMarginParams,
  xSteps = 41,
  ySteps = 41,
): RepoMarginGrid2D {
  const s = sanitizeRepoParams(params);
  const {
    securityPrice0Usd,
    initialMargin,
    repoRate,
    elapsedDays,
    dayCountBasis,
    collateralPriceRatio,
  } = s;

  const purchasePrice0 = securityPrice0Usd / initialMargin;
  const purchasePriceT =
    purchasePrice0 * (1 + (repoRate * elapsedDays) / dayCountBasis);

  const cols = Math.max(2, Math.round(sanitizeNumber(xSteps, 41)));
  const rows = Math.max(2, Math.round(sanitizeNumber(ySteps, 41)));

  const xMin = Math.min(0.85, Math.max(0.5, collateralPriceRatio - 0.03));
  const xMax = Math.max(1.15, Math.min(1.5, collateralPriceRatio + 0.03));
  const yMin = 1.0;
  const yMax = Math.max(1.2, initialMargin + 0.02);

  const xValues: number[] = [];
  for (let i = 0; i < cols; i++) {
    xValues.push(xMin + ((xMax - xMin) * i) / (cols - 1));
  }

  const yValues: number[] = [];
  for (let j = 0; j < rows; j++) {
    yValues.push(yMin + ((yMax - yMin) * j) / (rows - 1));
  }

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const values: Array<Array<number | null>> = [];

  for (let yIdx = 0; yIdx < rows; yIdx++) {
    const im = yValues[yIdx]!;
    const requiredCollateral = im * purchasePriceT;
    const row: Array<number | null> = [];
    for (let xIdx = 0; xIdx < cols; xIdx++) {
      const priceRatio = xValues[xIdx]!;
      const vmMillions = (requiredCollateral - securityPrice0Usd * priceRatio) / 1_000_000;
      if (Number.isFinite(vmMillions)) {
        if (vmMillions < minVal) minVal = vmMillions;
        if (vmMillions > maxVal) maxVal = vmMillions;
        row.push(vmMillions);
      } else {
        row.push(null);
      }
    }
    values.push(row);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  }

  return {
    xValues,
    yValues,
    values,
    minVal,
    clampedMaxVal: maxVal,
  };
}
