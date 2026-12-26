'use client';

import React from 'react';
import { getVisualizerById } from '@/curriculum/registry';
import { VisualizerWorkspace } from './VisualizerWorkspace';

interface VisualizerLoaderProps {
  visualizerId: string;
  initialEncodedParams?: string | null;
  initialParamsOverride?: Record<string, number> | null;
  embedMode?: boolean;
}

export function VisualizerLoader({
  visualizerId,
  initialEncodedParams,
  initialParamsOverride,
  embedMode = false,
}: VisualizerLoaderProps) {
  const entry = getVisualizerById(visualizerId);
  if (!entry) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-[14px] text-[var(--text-secondary)]">
        Visualizer not found.
      </div>
    );
  }

  return (
    <VisualizerWorkspace
      definition={entry.definition}
      ChartComponent={entry.ChartComponent}
      initialEncodedParams={initialEncodedParams}
      initialParamsOverride={initialParamsOverride}
      embedMode={embedMode}
    />
  );
}
