'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CournotOligopolyParams,
  CournotProfitGrid,
} from '@/math/economics/cournot-oligopoly';
import {
  computeDcfSensitivityGrid,
  type DcfParams,
  type DcfSensitivityGrid,
} from '@/math/equities/dcf-growth';
import type {
  HypothesisTestingParams,
  PowerSensitivityGrid,
} from '@/math/quant/hypothesis-testing';
import type {
  SimpleLinearRegressionParams,
  SseGrid2D,
} from '@/math/quant/simple-linear-regression';
import type { SensitivityGrid } from '@/math/quant/simulation-lab';
import type {
  SurfaceWorkerRequest,
  SurfaceWorkerResponse,
} from '@/math/workers/surface-grid.worker';

function useWorkerGrid<TGrid>(
  enabled: boolean,
  fallback: TGrid,
  buildRequest: (requestId: number) => SurfaceWorkerRequest,
  depsKey: string,
): TGrid {
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const [workerGrid, setWorkerGrid] = useState<TGrid | null>(null);

  useEffect(() => {
    if (!enabled || typeof Worker === 'undefined') {
      setWorkerGrid(null);
      return;
    }
    let worker: Worker | null = null;
    try {
      worker = new Worker(
        new URL('../math/workers/surface-grid.worker.ts', import.meta.url),
      );
      worker.onmessage = (event: MessageEvent<SurfaceWorkerResponse>) => {
        if (event.data.requestId === requestIdRef.current) {
          setWorkerGrid(event.data.grid as TGrid);
        }
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
    return () => {
      worker?.terminate();
      workerRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const worker = workerRef.current;
    if (!worker) return;
    requestIdRef.current += 1;
    worker.postMessage(buildRequest(requestIdRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, depsKey]);

  return enabled && workerGrid ? workerGrid : fallback;
}

export function useSurfaceGrid(params: DcfParams, gridSize = 28): DcfSensitivityGrid {
  const {
    d0,
    shortTermGrowth,
    highGrowthYears,
    longTermGrowth,
    requiredReturn,
    marketPrice,
  } = params;

  const fallbackGrid = useMemo(
    () =>
      computeDcfSensitivityGrid(
        {
          d0,
          shortTermGrowth,
          highGrowthYears,
          longTermGrowth,
          requiredReturn,
          marketPrice,
        },
        { gridSize },
      ),
    [
      d0,
      shortTermGrowth,
      highGrowthYears,
      longTermGrowth,
      requiredReturn,
      marketPrice,
      gridSize,
    ],
  );

  const depsKey = `${params.d0}|${params.shortTermGrowth}|${params.highGrowthYears}|${params.longTermGrowth}|${params.requiredReturn}|${params.marketPrice}|${gridSize}`;

  return useWorkerGrid<DcfSensitivityGrid>(
    true,
    fallbackGrid,
    (requestId) => ({
      kind: 'dcf-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useOptionSurfaceGrid(
  strikePrice: number,
  riskFreeRate: number,
  horizonYears: number,
  fallback: SensitivityGrid,
  enabled: boolean,
  gridSize = 30,
): SensitivityGrid {
  const depsKey = `${strikePrice}|${riskFreeRate}|${horizonYears}|${gridSize}`;

  return useWorkerGrid<SensitivityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'option-surface-grid',
      requestId,
      strikePrice,
      riskFreeRate,
      horizonYears,
      gridSize,
    }),
    depsKey,
  );
}

export function useHypothesisPowerGrid(
  params: HypothesisTestingParams,
  fallback: PowerSensitivityGrid,
  enabled: boolean,
  gridSize = 28,
): PowerSensitivityGrid {
  const depsKey = `${params.testFamily}|${params.tailType}|${params.alpha}|${params.sampleMean}|${params.nullMean}|${params.sampleStdDev}|${params.sampleSize}|${params.altMean}|${params.secondaryStat}|${gridSize}`;

  return useWorkerGrid<PowerSensitivityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'hypothesis-power-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useRegressionSseGrid(
  params: SimpleLinearRegressionParams,
  fallback: SseGrid2D,
  enabled: boolean,
  gridSize = 35,
): SseGrid2D {
  const depsKey = `${params.datasetPreset}|${params.functionalForm}|${params.forecastX}|${params.alpha}|${params.nullSlope}|${params.outlierShift}|${gridSize}`;

  return useWorkerGrid<SseGrid2D>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'regression-sse-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useCournotProfitGrid(
  params: CournotOligopolyParams,
  fallback: CournotProfitGrid,
  enabled: boolean,
  gridSize = 35,
): CournotProfitGrid {
  const depsKey = `${params.demandIntercept}|${params.demandSlope}|${params.marginalCost}|${gridSize}`;

  return useWorkerGrid<CournotProfitGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'cournot-profit-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}
