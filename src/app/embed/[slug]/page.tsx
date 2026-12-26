import React from 'react';
import { notFound } from 'next/navigation';
import { VisualizerLoader } from '@/components/studio/VisualizerLoader';
import { getVisualizerBySlug, VISUALIZER_REGISTRY } from '@/curriculum/registry';

export function generateStaticParams() {
  return VISUALIZER_REGISTRY.map(({ definition }) => ({
    slug: definition.slug,
  }));
}

export default async function EmbedPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string; theme?: string }>;
}) {
  const { slug } = await params;
  const resolvedSearch = await searchParams;
  const entry = getVisualizerBySlug(slug);
  if (!entry) notFound();

  const themeAttr = resolvedSearch.theme === 'dark' ? 'dark' : 'light';

  return (
    <div data-theme={themeAttr} className="min-h-screen bg-[var(--bg-surface)]">
      <VisualizerLoader
        visualizerId={entry.definition.id}
        initialEncodedParams={resolvedSearch.p ?? null}
        embedMode
      />
    </div>
  );
}
