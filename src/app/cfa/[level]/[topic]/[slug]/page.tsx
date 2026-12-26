import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VisualizerLoader } from '@/components/studio/VisualizerLoader';
import { getVisualizerBySlug, VISUALIZER_REGISTRY } from '@/curriculum/registry';

export function generateStaticParams() {
  return VISUALIZER_REGISTRY.map(({ definition }) => ({
    level: definition.curriculum.level,
    topic: definition.curriculum.topicSlug,
    slug: definition.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ level: string; topic: string; slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = getVisualizerBySlug(slug);
  if (!entry) return { title: 'Visualizer not found' };
  return {
    title: entry.definition.title,
    description: entry.definition.subtitle,
  };
}

export default async function VisualizerPage({
  params,
  searchParams,
}: {
  params: Promise<{ level: string; topic: string; slug: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const { level, topic, slug } = await params;
  const resolvedSearch = await searchParams;
  const entry = getVisualizerBySlug(slug);

  if (
    !entry ||
    entry.definition.curriculum.level !== level ||
    entry.definition.curriculum.topicSlug !== topic
  ) {
    notFound();
  }

  return (
    <VisualizerLoader
      visualizerId={entry.definition.id}
      initialEncodedParams={resolvedSearch.p ?? null}
    />
  );
}
