import type { ComponentType } from 'react';
import type { VisualizerDefinition } from '@/engine/schema';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { bondConvexityDefinition } from '@/visualizers/fi-bond-convexity/definition';
import { BondConvexityChart } from '@/visualizers/fi-bond-convexity/BondConvexityChart';
import { twoAssetCalDefinition } from '@/visualizers/pm-two-asset-cal/definition';
import { TwoAssetCalChart } from '@/visualizers/pm-two-asset-cal/TwoAssetCalChart';
import { twoStageDcfDefinition } from '@/visualizers/eq-two-stage-dcf/definition';
import { TwoStageDcfChart } from '@/visualizers/eq-two-stage-dcf/TwoStageDcfChart';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface RegisteredVisualizer {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  definition: VisualizerDefinition<any, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ChartComponent: ComponentType<VisualizerChartProps<any, any>>;
}

export const VISUALIZER_REGISTRY: RegisteredVisualizer[] = [
  {
    definition: bondConvexityDefinition,
    ChartComponent: BondConvexityChart,
  },
  {
    definition: twoAssetCalDefinition,
    ChartComponent: TwoAssetCalChart,
  },
  {
    definition: twoStageDcfDefinition,
    ChartComponent: TwoStageDcfChart,
  },
];

export function getVisualizerBySlug(slug: string): RegisteredVisualizer | undefined {
  return VISUALIZER_REGISTRY.find((entry) => entry.definition.slug === slug);
}

export function getVisualizerById(id: string): RegisteredVisualizer | undefined {
  return VISUALIZER_REGISTRY.find((entry) => entry.definition.id === id);
}

export function getVisualizersForTopic(
  level: string,
  topicSlug: string,
): RegisteredVisualizer[] {
  return VISUALIZER_REGISTRY.filter(
    (entry) =>
      entry.definition.curriculum.level === level &&
      entry.definition.curriculum.topicSlug === topicSlug,
  );
}
