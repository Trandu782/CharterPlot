import {
  computeMmValueSurfaceGrid,
  type MmTradeoffParams,
  type MmValueSurfaceGrid,
} from '../corporate-finance/mm-static-tradeoff';
import {
  computeRealOptionsNpvGrid,
  type RealOptionsNpvGrid,
  type RealOptionsParams,
} from '../corporate-finance/real-options-decision-tree';
import {
  computeCournotProfitGrid,
  type CournotOligopolyParams,
  type CournotProfitGrid,
} from '../economics/cournot-oligopoly';
import {
  computeEffDurGrid,
  type EffDurGrid,
  type EffectiveDurationKrdParams,
} from '../fixed-income/effective-duration-krd';
import {
  computeFrnMmGrid,
  type FrnMmGrid,
  type FrnMoneyMarketParams,
} from '../fixed-income/frn-money-market';
import {
  computeForwardSurfaceGrid,
  type ForwardSurfaceGrid,
  type SpotParForwardParams,
} from '../fixed-income/spot-par-forward-curves';
import {
  computeYieldSpreadsGrid,
  type YieldSpreadsGrid,
  type YieldSpreadsParams,
} from '../fixed-income/yield-spreads';
import {
  computeCostOfCarryGrid,
  type CostOfCarryGrid2D,
  type CostOfCarryParams,
} from '../derivatives/cost-of-carry-forward';
import {
  computeForwardMtmGrid,
  type ForwardMtmLifecycleParams,
  type ForwardMtmSensitivityGrid,
} from '../derivatives/forward-mtm-lifecycle';
import {
  computeFraConvexityGrid,
  type FraConvexityGrid,
  type FraStirConvexityParams,
} from '../derivatives/fra-stir-convexity';
import {
  computeSwapMtmGrid,
  type InterestRateSwapParams,
  type SwapMtmGrid,
} from '../derivatives/interest-rate-swap';
import {
  computeBinomialGrid,
  type BinomialSensitivityGrid,
  type OnePeriodBinomialParams,
} from '../derivatives/one-period-binomial';
import {
  computeOptionBoundsGrid,
  type OptionBoundsParams,
  type OptionBoundsSurfaceGrid,
} from '../derivatives/option-bounds-time-value';
import {
  computeDupontRoeGrid,
  type DupontRoeGrid,
  type DupontRoeParams,
} from '../fsa/dupont-roe-decomposition';
import {
  computeInflationElasticityGrid,
  type InflationElasticityGrid,
  type InflationElasticityParams,
} from '../fsa/inflation-elasticity-margins';
import {
  computeLeaseSensitivityGrid,
  type LeaseAccountingParams,
  type LeaseSensitivityGrid,
} from '../fsa/lease-accounting-ifrs-gaap';
import {
  computeProformaFcffGrid,
  type ProformaFcffGrid,
  type ProformaModelParams,
} from '../fsa/proforma-model-fcff';
import {
  computeDcfSensitivityGrid,
  type DcfParams,
  type DcfSensitivityGrid,
} from '../equities/dcf-growth';
import {
  computeHypothesisPowerGrid,
  type HypothesisTestingParams,
  type PowerSensitivityGrid,
} from '../quant/hypothesis-testing';
import {
  computeRegressionSseGrid,
  type SimpleLinearRegressionParams,
  type SseGrid2D,
} from '../quant/simple-linear-regression';
import {
  buildOptionSurfaceGrid,
  type SensitivityGrid,
} from '../quant/simulation-lab';

export type SurfaceWorkerRequest =
  | {
      kind?: 'dcf-grid';
      requestId: number;
      params: DcfParams;
      gridSize?: number;
    }
  | {
      kind: 'option-surface-grid';
      requestId: number;
      strikePrice: number;
      riskFreeRate: number;
      horizonYears: number;
      gridSize?: number;
    }
  | {
      kind: 'hypothesis-power-grid';
      requestId: number;
      params: HypothesisTestingParams;
      gridSize?: number;
    }
  | {
      kind: 'regression-sse-grid';
      requestId: number;
      params: SimpleLinearRegressionParams;
      gridSize?: number;
    }
  | {
      kind: 'cournot-profit-grid';
      requestId: number;
      params: CournotOligopolyParams;
      gridSize?: number;
    }
  | {
      kind: 'real-options-npv-grid';
      requestId: number;
      params: RealOptionsParams;
      gridSize?: number;
    }
  | {
      kind: 'mm-value-surface-grid';
      requestId: number;
      params: MmTradeoffParams;
      gridSize?: number;
    }
  | {
      kind: 'fi-yield-spreads-grid';
      requestId: number;
      params: YieldSpreadsParams;
      gridSize?: number;
    }
  | {
      kind: 'fi-frn-mm-grid';
      requestId: number;
      params: FrnMoneyMarketParams;
      gridSize?: number;
    }
  | {
      kind: 'fi-forward-surface-grid';
      requestId: number;
      params: SpotParForwardParams;
      gridSize?: number;
    }
  | {
      kind: 'fi-effdur-grid';
      requestId: number;
      params: EffectiveDurationKrdParams;
      gridSize?: number;
    }
  | {
      kind: 'dv-cost-of-carry-grid';
      requestId: number;
      params: CostOfCarryParams;
      gridSize?: number;
    }
  | {
      kind: 'dv-forward-mtm-grid';
      requestId: number;
      params: ForwardMtmLifecycleParams;
      gridSize?: number;
    }
  | {
      kind: 'dv-fra-convexity-grid';
      requestId: number;
      params: FraStirConvexityParams;
      gridSize?: number;
    }
  | {
      kind: 'dv-swap-mtm-grid';
      requestId: number;
      params: InterestRateSwapParams;
      gridSize?: number;
    }
  | {
      kind: 'dv-option-bounds-grid';
      requestId: number;
      params: OptionBoundsParams;
      gridSize?: number;
    }
  | {
      kind: 'dv-binomial-grid';
      requestId: number;
      params: OnePeriodBinomialParams;
      gridSize?: number;
    }
  | {
      kind: 'fsa-lease-grid';
      requestId: number;
      params: LeaseAccountingParams;
      gridSize?: number;
    }
  | {
      kind: 'fsa-dupont-grid';
      requestId: number;
      params: DupontRoeParams;
      gridSize?: number;
    }
  | {
      kind: 'fsa-proforma-grid';
      requestId: number;
      params: ProformaModelParams;
      gridSize?: number;
    }
  | {
      kind: 'fsa-inflation-grid';
      requestId: number;
      params: InflationElasticityParams;
      gridSize?: number;
    };

export type SurfaceWorkerResponse =
  | { kind: 'dcf-grid'; requestId: number; grid: DcfSensitivityGrid }
  | { kind: 'option-surface-grid'; requestId: number; grid: SensitivityGrid }
  | { kind: 'hypothesis-power-grid'; requestId: number; grid: PowerSensitivityGrid }
  | { kind: 'regression-sse-grid'; requestId: number; grid: SseGrid2D }
  | { kind: 'cournot-profit-grid'; requestId: number; grid: CournotProfitGrid }
  | { kind: 'real-options-npv-grid'; requestId: number; grid: RealOptionsNpvGrid }
  | { kind: 'mm-value-surface-grid'; requestId: number; grid: MmValueSurfaceGrid }
  | { kind: 'fi-yield-spreads-grid'; requestId: number; grid: YieldSpreadsGrid }
  | { kind: 'fi-frn-mm-grid'; requestId: number; grid: FrnMmGrid }
  | { kind: 'fi-forward-surface-grid'; requestId: number; grid: ForwardSurfaceGrid }
  | { kind: 'fi-effdur-grid'; requestId: number; grid: EffDurGrid }
  | { kind: 'dv-cost-of-carry-grid'; requestId: number; grid: CostOfCarryGrid2D }
  | { kind: 'dv-forward-mtm-grid'; requestId: number; grid: ForwardMtmSensitivityGrid }
  | { kind: 'dv-fra-convexity-grid'; requestId: number; grid: FraConvexityGrid }
  | { kind: 'dv-swap-mtm-grid'; requestId: number; grid: SwapMtmGrid }
  | { kind: 'dv-option-bounds-grid'; requestId: number; grid: OptionBoundsSurfaceGrid }
  | { kind: 'dv-binomial-grid'; requestId: number; grid: BinomialSensitivityGrid }
  | { kind: 'fsa-lease-grid'; requestId: number; grid: LeaseSensitivityGrid }
  | { kind: 'fsa-dupont-grid'; requestId: number; grid: DupontRoeGrid }
  | { kind: 'fsa-proforma-grid'; requestId: number; grid: ProformaFcffGrid }
  | { kind: 'fsa-inflation-grid'; requestId: number; grid: InflationElasticityGrid };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<SurfaceWorkerRequest>) => {
  const msg = event.data;

  switch (msg.kind) {
    case 'option-surface-grid': {
      const grid = buildOptionSurfaceGrid(
        msg.strikePrice,
        msg.riskFreeRate,
        msg.horizonYears,
        msg.gridSize ?? 30,
      );
      ctx.postMessage({
        kind: 'option-surface-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'hypothesis-power-grid': {
      const grid = computeHypothesisPowerGrid(msg.params, msg.gridSize ?? 28);
      ctx.postMessage({
        kind: 'hypothesis-power-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'regression-sse-grid': {
      const grid = computeRegressionSseGrid(msg.params, msg.gridSize ?? 35);
      ctx.postMessage({
        kind: 'regression-sse-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'cournot-profit-grid': {
      const grid = computeCournotProfitGrid(msg.params, msg.gridSize ?? 35);
      ctx.postMessage({
        kind: 'cournot-profit-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'real-options-npv-grid': {
      const grid = computeRealOptionsNpvGrid(msg.params, msg.gridSize ?? 30);
      ctx.postMessage({
        kind: 'real-options-npv-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'mm-value-surface-grid': {
      const grid = computeMmValueSurfaceGrid(msg.params, msg.gridSize ?? 28);
      ctx.postMessage({
        kind: 'mm-value-surface-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fi-yield-spreads-grid': {
      const grid = computeYieldSpreadsGrid(msg.params, msg.gridSize ?? 28);
      ctx.postMessage({
        kind: 'fi-yield-spreads-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fi-frn-mm-grid': {
      const grid = computeFrnMmGrid(msg.params, msg.gridSize ?? 28);
      ctx.postMessage({
        kind: 'fi-frn-mm-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fi-forward-surface-grid': {
      const grid = computeForwardSurfaceGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'fi-forward-surface-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fi-effdur-grid': {
      const grid = computeEffDurGrid(msg.params, msg.gridSize ?? 28);
      ctx.postMessage({
        kind: 'fi-effdur-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'dv-cost-of-carry-grid': {
      const grid = computeCostOfCarryGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'dv-cost-of-carry-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'dv-forward-mtm-grid': {
      const grid = computeForwardMtmGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'dv-forward-mtm-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'dv-fra-convexity-grid': {
      const grid = computeFraConvexityGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'dv-fra-convexity-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'dv-swap-mtm-grid': {
      const grid = computeSwapMtmGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'dv-swap-mtm-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'dv-option-bounds-grid': {
      const grid = computeOptionBoundsGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'dv-option-bounds-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'dv-binomial-grid': {
      const grid = computeBinomialGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'dv-binomial-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fsa-lease-grid': {
      const grid = computeLeaseSensitivityGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'fsa-lease-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fsa-dupont-grid': {
      const grid = computeDupontRoeGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'fsa-dupont-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fsa-proforma-grid': {
      const grid = computeProformaFcffGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'fsa-proforma-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'fsa-inflation-grid': {
      const grid = computeInflationElasticityGrid(msg.params, msg.gridSize ?? 26);
      ctx.postMessage({
        kind: 'fsa-inflation-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
    case 'dcf-grid':
    default: {
      const grid = computeDcfSensitivityGrid(msg.params, {
        gridSize: msg.gridSize ?? 28,
      });
      ctx.postMessage({
        kind: 'dcf-grid',
        requestId: msg.requestId,
        grid,
      } satisfies SurfaceWorkerResponse);
      return;
    }
  }
};
