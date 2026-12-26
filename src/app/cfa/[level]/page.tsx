import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { WaitlistForm } from '@/components/layout/WaitlistForm';
import {
  LEVEL_1_TOPICS_2027,
  LEVEL_2_ROADMAP_2027,
  LEVEL_3_ROADMAP_2027,
} from '@/curriculum/taxonomy-2027';

export function generateStaticParams() {
  return [{ level: 'level-1' }, { level: 'level-2' }, { level: 'level-3' }];
}

export default async function LevelHubPage({
  params,
}: {
  params: Promise<{ level: string }>;
}) {
  const { level } = await params;

  if (level === 'level-1') {
    return (
      <div className="mx-auto w-full max-w-[1480px] px-4 py-10 sm:px-6 lg:px-8">
        <header className="mb-8">
          <div className="font-mono-num text-[12px] text-[var(--text-muted)]">
            2027 CFA Program Curriculum
          </div>
          <h1 className="mt-1 font-display text-[36px] font-normal tracking-[-0.02em] text-[var(--text-primary)]">
            Level I visual library
          </h1>
          <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-secondary)]">
            Every Level I studio runs directly in your browser with zero login wall. Select a volume to inspect its learning modules and interactive labs.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {LEVEL_1_TOPICS_2027.map((topic) => {
            const liveModules = topic.modules.filter((m) => m.status === 'live');
            const queuedModules = topic.modules.filter((m) => m.status === 'queued');
            return (
              <Link
                key={topic.slug}
                href={`/cfa/level-1/${topic.slug}`}
                className="flex flex-col justify-between rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between font-mono-num text-[12px] text-[var(--text-muted)]">
                    <span>Volume {topic.volumeNumber}</span>
                    <span>Exam weight {topic.examWeight}</span>
                  </div>
                  <h2 className="mt-2 font-display text-[22px] font-normal text-[var(--text-primary)]">
                    {topic.title}
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                    {topic.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[12px]">
                  <span className="font-mono-num text-[var(--text-muted)]">
                    {liveModules.length > 0
                      ? `${liveModules.length} live`
                      : queuedModules.length > 0
                        ? `${queuedModules.length} queued`
                        : 'Roadmap'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
                    Browse topic
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  if (level === 'level-2' || level === 'level-3') {
    const isL2 = level === 'level-2';
    const items = isL2 ? LEVEL_2_ROADMAP_2027 : LEVEL_3_ROADMAP_2027;
    return (
      <div className="mx-auto w-full max-w-[1040px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="font-mono-num text-[12px] text-[var(--text-muted)]">
          2027 Roadmap · Coming in Milestone 4
        </div>
        <h1 className="mt-1 font-display text-[38px] font-normal tracking-[-0.02em] text-[var(--text-primary)]">
          {isL2 ? 'Level II interactive studios' : 'Level III interactive studios'}
        </h1>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-secondary)]">
          The visualizer engine and entitlement schema are already built for {isL2 ? 'Level II' : 'Level III'}. Leave your email to be notified when these modules launch.
        </p>

        <div className="mt-6">
          <WaitlistForm interestedIn={isL2 ? 'level-2' : 'level-3'} />
        </div>

        <div className="mt-10 grid grid-cols-1 gap-3 md:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.title}
              className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
            >
              <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {item.topic}
              </div>
              <h2 className="mt-2 text-[15px] font-medium text-[var(--text-primary)]">
                {item.title}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  notFound();
}
