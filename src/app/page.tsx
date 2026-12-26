import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  FlagshipStudiosSection,
  type StudioCardMeta,
} from '@/components/layout/FlagshipStudiosSection';
import { HomeBondPreview } from '@/components/layout/HomeBondPreview';
import { FLAGSHIP_STUDIO_IDS, VISUALIZER_REGISTRY } from '@/curriculum/registry';
import { LEVEL_1_TOPICS_2027 } from '@/curriculum/taxonomy-2027';

export default function HomePage() {
  const studioCards: StudioCardMeta[] = VISUALIZER_REGISTRY.map(
    ({ definition }) => ({
      id: definition.id,
      slug: definition.slug,
      title: definition.title,
      subtitle: definition.subtitle,
      level: definition.curriculum.level,
      volumeNumber: definition.curriculum.volumeNumber,
      topicSlug: definition.curriculum.topicSlug,
      topicTitle: definition.curriculum.topicTitle,
      supportedViews: definition.supportedViews,
    }),
  );

  return (
    <div className="mx-auto w-full max-w-[1480px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Asymmetric Editorial Split Hero */}
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12">
        <div className="viz-entrance">
          <div className="mb-4 font-mono-num text-[12px] text-[var(--text-muted)]">
            CharterPlot · 2027 CFA Program Curriculum · Level I
          </div>
          <h1 className="font-display text-[40px] sm:text-[52px] font-normal leading-[1.06] tracking-[-0.025em] text-[var(--text-primary)]">
            CFA math, made visible
          </h1>
          <p className="mt-5 max-w-[48ch] text-[16px] leading-[1.6] text-[var(--text-secondary)]">
            Interactive charts paired with live-linked KaTeX equations and exam-style presets. Drag any assumption to see how duration, diversification, and terminal growth actually behave.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/cfa/level-1"
              className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[var(--accent-primary)] px-5 text-[14px] font-medium text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              Open Level I library
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
            <Link
              href="/cfa/level-1/fixed-income/bond-price-yield-convexity"
              className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-[14px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
            >
              Explore Bond Convexity
            </Link>
          </div>
        </div>

        {/* Real interactive product preview */}
        <HomeBondPreview />
      </section>

      {/* Curated Flagship Level I Studios */}
      <FlagshipStudiosSection
        studios={studioCards}
        flagshipIds={FLAGSHIP_STUDIO_IDS}
      />

      {/* 2027 Level I Curriculum Strip */}
      <section className="mt-16 border-t border-[var(--border-hairline)] pt-12">
        <h2 className="font-display text-[26px] font-normal tracking-[-0.02em] text-[var(--text-primary)]">
          2027 Level I curriculum map
        </h2>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          Organized directly around the ten official 2027 Level I volume titles, with structural headroom for Levels II and III.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {LEVEL_1_TOPICS_2027.map((topic) => {
            const liveCount = topic.modules.filter((m) => m.status === 'live').length;
            return (
              <Link
                key={topic.slug}
                href={`/cfa/level-1/${topic.slug}`}
                className="flex flex-col justify-between rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between font-mono-num text-[11px] text-[var(--text-muted)]">
                    <span>Vol. {topic.volumeNumber}</span>
                    <span>{topic.examWeight}</span>
                  </div>
                  <div className="mt-2 text-[14px] font-medium leading-snug text-[var(--text-primary)]">
                    {topic.title}
                  </div>
                </div>
                <div className="mt-4 font-mono-num text-[11px] text-[var(--text-muted)]">
                  {liveCount > 0 ? (
                    <span className="text-[var(--semantic-positive)]">
                      {liveCount} live {liveCount === 1 ? 'module' : 'modules'}
                    </span>
                  ) : topic.modules.length > 0 ? (
                    <span>Queued next</span>
                  ) : (
                    <span>Planned</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
