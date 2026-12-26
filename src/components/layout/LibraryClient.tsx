'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, CheckCircle2, Circle, Trash2 } from 'lucide-react';
import { VISUALIZER_REGISTRY } from '@/curriculum/registry';
import { buildModuleKey } from '@/engine/schema';
import { encodeParams } from '@/engine/url-codec';
import {
  userStatePort,
  type ModuleProgressRecord,
  type SavedScenarioRecord,
  type StudyStatus,
} from '@/ports/user-state.port';

export function LibraryClient() {
  const [scenarios, setScenarios] = useState<SavedScenarioRecord[]>([]);
  const [progress, setProgress] = useState<ModuleProgressRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void Promise.all([
      userStatePort.listScenarios(),
      userStatePort.listProgress(),
    ]).then(([s, p]) => {
      setScenarios(s);
      setProgress(p);
      setLoading(false);
    });
  }, []);

  const progressMap = new Map<string, StudyStatus>();
  for (const rec of progress) {
    progressMap.set(rec.moduleKey, rec.status);
  }

  const handleDelete = async (id: string) => {
    await userStatePort.deleteScenario(id);
    setScenarios((prev) => prev.filter((item) => item.id !== id));
  };

  const handleToggleConfidence = async (moduleKey: string, current?: StudyStatus) => {
    const next: StudyStatus = current === 'confident' ? 'explored' : 'confident';
    const saved = await userStatePort.setModuleProgress(moduleKey, next);
    setProgress((prev) => [
      saved,
      ...prev.filter((item) => item.moduleKey !== moduleKey),
    ]);
  };

  if (loading) {
    return (
      <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-[14px] text-[var(--text-muted)]">
        Loading your library…
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.3fr_1fr]">
      {/* Saved scenarios */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-[22px] font-normal text-[var(--text-primary)]">
            Saved scenarios
          </h2>
          <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
            {scenarios.length} saved
          </span>
        </div>

        {scenarios.length === 0 ? (
          <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-[14px] leading-relaxed text-[var(--text-secondary)]">
            No scenarios saved yet. Open any visualizer and choose <span className="font-medium text-[var(--text-primary)]">Export → Save to library</span> to bookmark a custom parameter set.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {scenarios.map((scenario) => {
              const entry = VISUALIZER_REGISTRY.find(
                (v) => v.definition.id === scenario.visualizerId,
              );
              const href = entry
                ? `/cfa/${entry.definition.curriculum.level}/${entry.definition.curriculum.topicSlug}/${entry.definition.slug}?p=${encodeParams(scenario.params, entry.definition.schemaVersion, entry.definition.parameters)}`
                : '/cfa/level-1';

              return (
                <div
                  key={scenario.id}
                  className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <Link
                      href={href}
                      className="flex items-center gap-2 text-[14px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      <Bookmark className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                      <span className="truncate">{scenario.title}</span>
                    </Link>
                    <div className="mt-0.5 flex items-center gap-2 font-mono-num text-[11px] text-[var(--text-muted)]">
                      <span>{entry?.definition.curriculum.topicTitle ?? scenario.visualizerId}</span>
                      <span>·</span>
                      <span>{scenario.source === 'cloud' ? 'Synced' : 'Local browser'}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(scenario.id)}
                    aria-label={`Delete ${scenario.title}`}
                    className="rounded-[6px] p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--semantic-negative)]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Level I progress tracker */}
      <section>
        <h2 className="mb-4 font-display text-[22px] font-normal text-[var(--text-primary)]">
          Level I module progress
        </h2>
        <div className="flex flex-col gap-2.5">
          {VISUALIZER_REGISTRY.map(({ definition }) => {
            const moduleKey = buildModuleKey(definition.curriculum);
            const status = progressMap.get(moduleKey);
            const isConfident = status === 'confident';

            return (
              <div
                key={definition.id}
                className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5"
              >
                <div className="min-w-0">
                  <Link
                    href={`/cfa/${definition.curriculum.level}/${definition.curriculum.topicSlug}/${definition.slug}`}
                    className="text-[14px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                  >
                    {definition.title}
                  </Link>
                  <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    Vol. {definition.curriculum.volumeNumber} · {definition.curriculum.topicTitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleConfidence(moduleKey, status)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                    isConfident
                      ? 'border-[var(--semantic-positive)]/35 bg-[var(--semantic-positive-soft)] text-[var(--semantic-positive)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
                  }`}
                >
                  {isConfident ? (
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <Circle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  {isConfident ? 'Confident' : status === 'explored' ? 'Explored' : 'Mark confident'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
