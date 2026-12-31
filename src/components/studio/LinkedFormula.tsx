'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import type { FormulaSpec } from '@/engine/schema';
import { useVisualizerUiStore } from '@/engine/store';

interface LinkedFormulaProps<TParams extends Record<string, number>, TComputed> {
  formulas: Array<FormulaSpec<TParams, TComputed>>;
  params: TParams;
  computed: TComputed;
}

interface RenderedFormulaItem<TParams extends Record<string, number>, TComputed> {
  formula: FormulaSpec<TParams, TComputed>;
  latex: string;
  markup: { __html: string };
}

const LIVE_VALUES_THROTTLE_MS = 64;

function renderSafeKatex(latex: string): string {
  try {
    return katex.renderToString(latex, {
      displayMode: true,
      throwOnError: false,
      strict: 'ignore',
      trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
    });
  } catch {
    return '';
  }
}

function LinkedFormulaInner<TParams extends Record<string, number>, TComputed>({
  formulas,
  params,
  computed,
}: LinkedFormulaProps<TParams, TComputed>) {
  const activeVarKey = useVisualizerUiStore((s) => s.activeVarKey);
  const setActiveVarKey = useVisualizerUiStore((s) => s.setActiveVarKey);
  const formulaMode = useVisualizerUiStore((s) => s.formulaMode);
  const setFormulaMode = useVisualizerUiStore((s) => s.setFormulaMode);
  const containerRef = useRef<HTMLDivElement>(null);
  const varSpansRef = useRef<HTMLElement[]>([]);

  // Pre-compute symbolic KaTeX once per visualizer — never re-parsed during slider drags
  const symbolicItems = useMemo<Array<RenderedFormulaItem<TParams, TComputed>>>(() => {
    return formulas.map((formula) => ({
      formula,
      latex: formula.symbolicLatex,
      markup: { __html: renderSafeKatex(formula.symbolicLatex) },
    }));
  }, [formulas]);

  // Throttle live-value updates during rapid slider drags (no-op in symbolic mode)
  const [throttledSnapshot, setThrottledSnapshot] = useState(() => ({ params, computed }));
  const latestSnapshotRef = useRef({ params, computed });
  latestSnapshotRef.current = { params, computed };
  const lastUpdateTimeRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (formulaMode !== 'values') {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = now - lastUpdateTimeRef.current;

    if (elapsed >= LIVE_VALUES_THROTTLE_MS) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      lastUpdateTimeRef.current = now;
      setThrottledSnapshot({ params, computed });
    } else if (timerRef.current === null) {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        lastUpdateTimeRef.current =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
        setThrottledSnapshot(latestSnapshotRef.current);
      }, LIVE_VALUES_THROTTLE_MS - elapsed);
    }
  }, [formulaMode, params, computed]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // Cache per-formula substituted HTML so unchanged formulas skip KaTeX parsing
  const valuesCacheRef = useRef<
    Map<string, { latex: string; markup: { __html: string } }>
  >(new Map());
  const prevValuesItemsRef = useRef<Array<RenderedFormulaItem<TParams, TComputed>> | null>(
    null,
  );

  const valuesItems = useMemo<Array<RenderedFormulaItem<TParams, TComputed>> | null>(() => {
    if (formulaMode !== 'values') return null;

    const cache = valuesCacheRef.current;
    const prev = prevValuesItemsRef.current;
    let allIdentical = prev !== null && prev.length === formulas.length;

    const next = formulas.map((formula, idx) => {
      const latex = formula.substitutedLatex(
        throttledSnapshot.params,
        throttledSnapshot.computed,
      );
      const cached = cache.get(formula.id);
      let markup: { __html: string };
      if (cached && cached.latex === latex) {
        markup = cached.markup;
      } else {
        markup = { __html: renderSafeKatex(latex) };
        cache.set(formula.id, { latex, markup });
      }
      if (allIdentical && (!prev || prev[idx]?.formula !== formula || prev[idx]?.latex !== latex)) {
        allIdentical = false;
      }
      return { formula, latex, markup };
    });

    if (allIdentical && prev) {
      return prev;
    }
    prevValuesItemsRef.current = next;
    return next;
  }, [formulaMode, formulas, throttledSnapshot]);

  const renderedItems = formulaMode === 'symbolic' ? symbolicItems : (valuesItems ?? symbolicItems);

  const roleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of formulas) {
      for (const v of f.linkedVars) {
        map.set(v.varKey, v.colorRole ?? 'accent');
      }
    }
    return map;
  }, [formulas]);

  // Query [data-var] spans and stamp data-role only when rendered HTML actually changes
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const spans = Array.from(root.querySelectorAll<HTMLElement>('[data-var]'));
    varSpansRef.current = spans;
    const currentActive = useVisualizerUiStore.getState().activeVarKey;
    for (const span of spans) {
      const varKey = span.getAttribute('data-var') ?? '';
      span.setAttribute('data-role', roleMap.get(varKey) ?? 'accent');
      span.setAttribute('data-highlighted', varKey === currentActive ? 'true' : 'false');
    }
  }, [renderedItems, roleMap]);

  // Update data-highlighted directly on cached spans on hover (zero querySelectorAll)
  useEffect(() => {
    for (const span of varSpansRef.current) {
      const varKey = span.getAttribute('data-var') ?? '';
      const next = varKey === activeVarKey ? 'true' : 'false';
      if (span.getAttribute('data-highlighted') !== next) {
        span.setAttribute('data-highlighted', next);
      }
    }
  }, [activeVarKey]);

  // Event delegation for bidirectional hover between equation symbols & sliders
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const handleOver = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const varNode = target?.closest<HTMLElement>('[data-var]');
      if (varNode) {
        setActiveVarKey(varNode.getAttribute('data-var'));
      }
    };
    const handleLeave = () => {
      setActiveVarKey(null);
    };

    root.addEventListener('pointerover', handleOver);
    root.addEventListener('pointerleave', handleLeave);
    return () => {
      root.removeEventListener('pointerover', handleOver);
      root.removeEventListener('pointerleave', handleLeave);
    };
  }, [setActiveVarKey]);

  const primaryFormula = formulas[0];

  return (
    <section
      aria-label="Live-linked mathematical formulas"
      className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-medium text-[var(--text-primary)]">
          Formula reference
        </h2>
        <div
          role="tablist"
          aria-label="Formula display mode"
          className="inline-flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={formulaMode === 'symbolic'}
            onClick={() => setFormulaMode('symbolic')}
            className={`rounded-[4px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
              formulaMode === 'symbolic'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            Symbols
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={formulaMode === 'values'}
            onClick={() => setFormulaMode('values')}
            className={`rounded-[4px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
              formulaMode === 'values'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            Live values
          </button>
        </div>
      </div>

      <div ref={containerRef} className="katex-linked-formula flex flex-col gap-3">
        {renderedItems.map(({ formula, markup }) => (
          <div
            key={formula.id}
            className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-3"
          >
            <div className="mb-1 text-[12px] text-[var(--text-muted)]">{formula.title}</div>
            <div
              className="overflow-x-auto tabular-nums"
              dangerouslySetInnerHTML={markup}
            />
          </div>
        ))}
      </div>

      {primaryFormula && primaryFormula.linkedVars.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-[var(--border-hairline)] pt-3">
          {primaryFormula.linkedVars.map((item) => {
            const isActive = activeVarKey === item.varKey;
            const roleColor =
              item.colorRole === 'series-b'
                ? 'var(--series-secondary)'
                : item.colorRole === 'series-a'
                  ? 'var(--semantic-positive)'
                  : 'var(--accent-primary)';
            return (
              <button
                key={item.varKey}
                type="button"
                onMouseEnter={() => setActiveVarKey(item.varKey)}
                onMouseLeave={() => setActiveVarKey(null)}
                onFocus={() => setActiveVarKey(item.varKey)}
                onBlur={() => setActiveVarKey(null)}
                className={`text-left text-[12px] transition-colors ${
                  isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
                style={{
                  borderBottom: `2px solid ${isActive ? roleColor : 'transparent'}`,
                }}
              >
                <span className="font-mono-num font-medium">{item.label}</span>{' '}
                <span>{item.meaning}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export const LinkedFormula = React.memo(
  LinkedFormulaInner,
) as typeof LinkedFormulaInner;
