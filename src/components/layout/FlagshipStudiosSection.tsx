'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Grid2x2, Layers, TrendingUp } from 'lucide-react';
import type { ChartViewMode } from '@/engine/schema';

export interface StudioCardMeta {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  level: string;
  volumeNumber: number;
  topicSlug: string;
  topicTitle: string;
  supportedViews: ChartViewMode[];
}

interface FlagshipStudiosSectionProps {
  studios: StudioCardMeta[];
  flagshipIds: readonly string[];
}

const MAX_CARDS_PER_TAB = 6;

function getViewBadge(supportedViews: ChartViewMode[]): string {
  const hasHeatmap = supportedViews.includes('heatmap-2d');
  const has3d = supportedViews.includes('surface-3d');
  if (hasHeatmap && has3d) return '2D · Heatmap · 3D';
  if (has3d) return '2D · 3D surface';
  if (hasHeatmap) return '2D · Heatmap';
  return 'Interactive 2D curve';
}

function getVisualModeIcon(supportedViews: ChartViewMode[]) {
  if (supportedViews.includes('surface-3d')) return Layers;
  if (supportedViews.includes('heatmap-2d')) return Grid2x2;
  return TrendingUp;
}

export function FlagshipStudiosSection({
  studios,
  flagshipIds,
}: FlagshipStudiosSectionProps) {
  const [activeTab, setActiveTab] = useState<string>('featured');

  const featuredStudios = useMemo(() => {
    const byId = new Map(studios.map((s) => [s.id, s]));
    return flagshipIds
      .map((id) => byId.get(id))
      .filter((s): s is StudioCardMeta => Boolean(s));
  }, [studios, flagshipIds]);

  const volumes = useMemo(() => {
    const map = new Map<
      string,
      {
        topicSlug: string;
        topicTitle: string;
        volumeNumber: number;
        items: StudioCardMeta[];
      }
    >();

    for (const studio of studios) {
      const existing = map.get(studio.topicSlug);
      if (existing) {
        existing.items.push(studio);
      } else {
        map.set(studio.topicSlug, {
          topicSlug: studio.topicSlug,
          topicTitle: studio.topicTitle,
          volumeNumber: studio.volumeNumber,
          items: [studio],
        });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => a.volumeNumber - b.volumeNumber,
    );
  }, [studios]);

  const activeVolume =
    activeTab === 'featured'
      ? null
      : volumes.find((v) => v.topicSlug === activeTab) ?? null;

  const visibleStudios = activeVolume
    ? activeVolume.items.slice(0, MAX_CARDS_PER_TAB)
    : featuredStudios;

  const hasOverflow =
    activeVolume !== null && activeVolume.items.length > MAX_CARDS_PER_TAB;

  return (
    <section className="mt-16 border-t border-[var(--border-hairline)] pt-12">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-[28px] font-normal tracking-[-0.02em] text-[var(--text-primary)]">
            Flagship Level I studios
          </h2>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Curated 2027 Level I modules across interactive curves, sensitivity heatmaps, and 3D surfaces. No account required.
          </p>
        </div>
        <Link
          href="/cfa/level-1"
          className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline"
        >
          View full 10-volume index
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Link>
      </div>

      {/* Horizontal filter pill bar */}
      <div className="mb-6 -mx-1 overflow-x-auto px-1 pb-1">
        <div
          role="tablist"
          aria-label="Filter flagship studios by volume"
          className="inline-flex min-w-full flex-nowrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'featured'}
            onClick={() => setActiveTab('featured')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[13px] transition-colors ${
              activeTab === 'featured'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] font-medium text-[var(--accent-primary)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>Featured</span>
            <span className="font-mono-num text-[11px] opacity-75">
              {featuredStudios.length}
            </span>
          </button>

          {volumes.map((vol) => {
            const selected = activeTab === vol.topicSlug;
            return (
              <button
                key={vol.topicSlug}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(vol.topicSlug)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[13px] transition-colors ${
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] font-medium text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{vol.topicTitle}</span>
                <span className="font-mono-num text-[11px] opacity-75">
                  {vol.items.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-column desktop grid (capped to 6 cards / 2 neat rows) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleStudios.map((studio) => {
          const Icon = getVisualModeIcon(studio.supportedViews);
          return (
            <Link
              key={studio.id}
              href={`/cfa/${studio.level}/${studio.topicSlug}/${studio.slug}`}
              className="group flex flex-col justify-between rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--border-strong)]"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <Icon
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                    strokeWidth={1.5}
                  />
                  <span className="truncate font-mono-num text-[11px] text-[var(--text-muted)]">
                    Vol. {studio.volumeNumber} · {studio.topicTitle}
                  </span>
                </div>
                <h3 className="font-display text-[21px] font-normal leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
                  {studio.title}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  {studio.subtitle}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[12px]">
                <span className="font-mono-num text-[var(--text-muted)]">
                  {getViewBadge(studio.supportedViews)}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
                  Launch
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {hasOverflow && activeVolume && (
        <div className="mt-5 flex justify-end">
          <Link
            href={`/cfa/level-1/${activeVolume.topicSlug}`}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--accent-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]"
          >
            View all {activeVolume.items.length} {activeVolume.topicTitle} studios
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      )}
    </section>
  );
}
