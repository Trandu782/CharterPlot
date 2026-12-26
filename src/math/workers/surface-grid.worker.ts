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
    };

export type SurfaceWorkerResponse =
  | { kind: 'dcf-grid'; requestId: number; grid: DcfSensitivityGrid }
  | { kind: 'option-surface-grid'; requestId: number; grid: SensitivityGrid }
  | { kind: 'hypothesis-power-grid'; requestId: number; grid: PowerSensitivityGrid }
  | { kind: 'regression-sse-grid'; requestId: number; grid: SseGrid2D }
  | { kind: 'cournot-profit-grid'; requestId: number; grid: CournotProfitGrid }
  | { kind: 'real-options-npv-grid'; requestId: number; grid: RealOptionsNpvGrid }
  | { kind: 'mm-value-surface-grid'; requestId: number; grid: MmValueSurfaceGrid };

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
