import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { getVisualizersForTopic } from '@/curriculum/registry';
import { getTopicBySlug, LEVEL_1_TOPICS_2027 } from '@/curriculum/taxonomy-2027';

export function generateStaticParams() {
  return LEVEL_1_TOPICS_2027.map((topic) => ({
    level: 'level-1',
    topic: topic.slug,
  }));
}

export default async function TopicIndexPage({
  params,
}: {
  params: Promise<{ level: string; topic: string }>;
}) {
  const { level, topic: topicSlug } = await params;
  const topic = getTopicBySlug(level, topicSlug);
  if (!topic) notFound();

  const liveVisualizers = getVisualizersForTopic(level, topicSlug);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1 font-mono-num text-[12px] text-[var(--text-muted)]">
        <Link href="/cfa/level-1" className="hover:text-[var(--text-primary)]">
          Level I
        </Link>
        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span>Volume {topic.volumeNumber}</span>
      </nav>

      <h1 className="font-display text-[34px] font-normal tracking-[-0.02em] text-[var(--text-primary)]">
        {topic.title}
      </h1>
      <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-[var(--text-secondary)]">
        {topic.description}
      </p>

      {liveVisualizers.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-[14px] font-medium text-[var(--text-muted)]">
            Live interactive studios
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {liveVisualizers.map(({ definition }) => (
              <Link
                key={definition.id}
                href={`/cfa/${level}/${topicSlug}/${definition.slug}`}
                className="flex flex-col justify-between rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--accent-primary)]"
              >
                <div>
                  <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    {definition.curriculum.learningModules.map((m) => `LM ${m.number}`).join(' · ')}
                  </div>
                  <h3 className="mt-2 font-display text-[22px] font-normal text-[var(--text-primary)]">
                    {definition.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                    {definition.subtitle}
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)]">
                  Open visualizer
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-3 text-[14px] font-medium text-[var(--text-muted)]">
          2027 Learning module coverage
        </h2>
        {topic.modules.length === 0 ? (
          <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-[14px] text-[var(--text-secondary)]">
            Visualizers for {topic.title} are scheduled for a subsequent release. Explore the active flagship studios in Fixed Income, Portfolio Construction, and Equities.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {topic.modules.map((mod) => {
              const content = (
                <div className="flex flex-col justify-between gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
                        LM {mod.number}
                      </span>
                      <span className="text-[14px] font-medium text-[var(--text-primary)]">
                        {mod.title}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                      {mod.summary}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono-num text-[11px] ${
                      mod.status === 'live'
                        ? 'text-[var(--semantic-positive)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {mod.status === 'live' ? 'Live' : 'Queued'}
                  </span>
                </div>
              );

              return mod.visualizerSlug ? (
                <Link
                  key={`${mod.number}-${mod.title}`}
                  href={`/cfa/${level}/${topicSlug}/${mod.visualizerSlug}`}
                >
                  {content}
                </Link>
              ) : (
                <div key={`${mod.number}-${mod.title}`}>{content}</div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
