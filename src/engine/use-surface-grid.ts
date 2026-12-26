'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeDcfSensitivityGrid,
  type DcfParams,
  type DcfSensitivityGrid,
} from '@/math/equities/dcf-growth';

export function useSurfaceGrid(params: DcfParams, gridSize = 28): DcfSensitivityGrid {
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  // Instant synchronous initial grid so SSR & first paint are never empty
  const fallbackGrid = useMemo(
    () => computeDcfSensitivityGrid(params, { gridSize }),
    [
      params.d0,
      params.shortTermGrowth,
      params.highGrowthYears,
      params.longTermGrowth,
      params.requiredReturn,
      params.marketPrice,
      gridSize,
    ],
  );

  const [workerGrid, setWorkerGrid] = useState<DcfSensitivityGrid | null>(null);

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    let worker: Worker | null = null;
    try {
      worker = new Worker(
        new URL('../math/workers/surface-grid.worker.ts', import.meta.url),
      );
      worker.onmessage = (event: MessageEvent<{ requestId: number; grid: DcfSensitivityGrid }>) => {
        if (event.data.requestId === requestIdRef.current) {
          setWorkerGrid(event.data.grid);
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
  }, []);

  useEffect(() => {
    const worker = workerRef.current;
    if (!worker) return;
    requestIdRef.current += 1;
    worker.postMessage({
      requestId: requestIdRef.current,
      params,
      gridSize,
    });
  }, [params, gridSize]);

  return workerGrid ?? fallbackGrid;
}
