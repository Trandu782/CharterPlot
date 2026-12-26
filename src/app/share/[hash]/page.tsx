import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { VisualizerLoader } from '@/components/studio/VisualizerLoader';
import { getVisualizerById } from '@/curriculum/registry';
import { getR2PublicUrl, isR2Configured } from '@/lib/r2/client';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface SnapshotRow {
  share_hash: string;
  visualizer_id: string;
  schema_version: number;
  params_json: Record<string, number>;
  r2_png_key: string;
}

async function fetchSnapshot(hash: string): Promise<SnapshotRow | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('shared_snapshots')
    .select('share_hash, visualizer_id, schema_version, params_json, r2_png_key')
    .eq('share_hash', hash)
    .maybeSingle();
  if (error || !data) return null;
  return data as SnapshotRow;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ hash: string }>;
}): Promise<Metadata> {
  const { hash } = await params;
  const snapshot = await fetchSnapshot(hash);
  if (!snapshot) return { title: 'Shared snapshot' };

  const entry = getVisualizerById(snapshot.visualizer_id);
  const title = entry ? `${entry.definition.title} snapshot` : 'Shared snapshot';
  const imageUrl =
    isR2Configured() && snapshot.r2_png_key
      ? getR2PublicUrl(snapshot.r2_png_key)
      : undefined;

  return {
    title,
    openGraph: {
      title,
      description: entry?.definition.subtitle,
      images: imageUrl ? [{ url: imageUrl, width: 1200, height: 630 }] : undefined,
    },
  };
}

export default async function ShareSnapshotPage({
  params,
}: {
  params: Promise<{ hash: string }>;
}) {
  const { hash } = await params;
  const snapshot = await fetchSnapshot(hash);
  const entry = snapshot ? getVisualizerById(snapshot.visualizer_id) : undefined;

  if (!snapshot || !entry) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-[30px] font-normal text-[var(--text-primary)]">
          Snapshot unavailable
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          This permalink was not found or cloud snapshot storage is not configured in this environment. Shareable studio URLs with <code className="font-mono-num text-[12px]">?p=...</code> parameters always work without a backend.
        </p>
        <Link
          href="/cfa/level-1"
          className="mt-6 inline-flex h-10 items-center rounded-[8px] bg-[var(--accent-primary)] px-4 text-[13px] font-medium text-[var(--accent-on-primary)]"
        >
          Return to Level I library
        </Link>
      </div>
    );
  }

  return (
    <VisualizerLoader
      visualizerId={entry.definition.id}
      initialParamsOverride={snapshot.params_json}
    />
  );
}
