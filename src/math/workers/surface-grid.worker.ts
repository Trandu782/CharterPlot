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
  | { kind: 'fi-effdur-grid'; requestId: number; grid: EffDurGrid };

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
