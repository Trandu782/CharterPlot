'use client';

import React, { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { StoryStepSpec } from '@/engine/schema';
import { useVisualizerUiStore } from '@/engine/store';

interface ScrollytellingRailProps<TParams extends Record<string, number>> {
  steps: Array<StoryStepSpec<TParams>>;
  onLoadStepParams: (step: StoryStepSpec<TParams>) => void;
}

function ScrollytellingRailInner<TParams extends Record<string, number>>({
  steps,
  onLoadStepParams,
}: ScrollytellingRailProps<TParams>) {
  const activeStepId = useVisualizerUiStore((s) => s.activeStepId);
  const setActiveStep = useVisualizerUiStore((s) => s.setActiveStep);
  const setActiveVarKey = useVisualizerUiStore((s) => s.setActiveVarKey);
  const stepRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('data-step-id');
            const step = steps.find((s) => s.id === id);
            if (step) {
              setActiveStep(step.id, step.activeOverlays);
              setActiveVarKey(step.highlightVarKey ?? null);
            }
          }
        }
      },
      {
        rootMargin: '-25% 0px -50% 0px',
        threshold: 0.25,
      },
    );

    stepRefs.current.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [steps, setActiveStep, setActiveVarKey]);

  return (
    <section aria-label="Guided intuition walkthrough" className="mt-8 border-t border-[var(--border-hairline)] pt-8">
      <div className="mb-5">
        <h2 className="font-display text-[24px] font-normal tracking-[-0.015em] text-[var(--text-primary)]">
          Guided intuition
        </h2>
        <p className="mt-1 max-w-[58ch] text-[14px] leading-relaxed text-[var(--text-secondary)]">
          Step through the core relationships behind the formula. Selecting a scenario loads its parameters into the studio without overwriting your place unexpectedly.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((step) => {
          const isActive = step.id === activeStepId;
          return (
            <article
              key={step.id}
              data-step-id={step.id}
              ref={(el) => {
                if (el) {
                  stepRefs.current.set(step.id, el);
                } else {
                  stepRefs.current.delete(step.id);
                }
              }}
              className={`flex flex-col justify-between rounded-[12px] border p-5 transition-colors ${
                isActive
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
              }`}
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div>
                <div className="mb-2 font-mono-num text-[11px] text-[var(--text-muted)]">
                  Step {step.stepIndex}
                </div>
                <h3 className="text-[15px] font-medium leading-snug text-[var(--text-primary)]">
                  {step.title}
                </h3>
                <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  {step.body}
                </p>
              </div>

              {step.params && (
                <div className="mt-4 pt-3 border-t border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStep(step.id, step.activeOverlays);
                      setActiveVarKey(step.highlightVarKey ?? null);
                      onLoadStepParams(step);
                    }}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] transition-colors hover:text-[var(--accent-primary-hover)]"
                  >
                    Load this scenario
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export const ScrollytellingRail = React.memo(
  ScrollytellingRailInner,
) as typeof ScrollytellingRailInner;
