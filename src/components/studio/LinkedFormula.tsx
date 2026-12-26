'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import katex from 'katex';
import type { FormulaSpec } from '@/engine/schema';
import { useVisualizerUiStore } from '@/engine/store';

interface LinkedFormulaProps<TParams extends Record<string, number>, TComputed> {
  formulas: Array<FormulaSpec<TParams, TComputed>>;
  params: TParams;
  computed: TComputed;
}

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

export function LinkedFormula<TParams extends Record<string, number>, TComputed>({
  formulas,
  params,
  computed,
}: LinkedFormulaProps<TParams, TComputed>) {
  const activeVarKey = useVisualizerUiStore((s) => s.activeVarKey);
  const setActiveVarKey = useVisualizerUiStore((s) => s.setActiveVarKey);
  const formulaMode = useVisualizerUiStore((s) => s.formulaMode);
  const setFormulaMode = useVisualizerUiStore((s) => s.setFormulaMode);
  const containerRef = useRef<HTMLDivElement>(null);

  const renderedItems = useMemo(() => {
    return formulas.map((formula) => ({
      formula,
      html: renderSafeKatex(
        formulaMode === 'symbolic'
          ? formula.symbolicLatex
          : formula.substitutedLatex(params, computed),
      ),
    }));
  }, [formulas, formulaMode, params, computed]);

  // Apply data-role & data-highlighted directly on DOM spans (zero KaTeX re-parse on hover)
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const roleMap = new Map<string, string>();
    for (const f of formulas) {
      for (const v of f.linkedVars) {
        roleMap.set(v.varKey, v.colorRole ?? 'accent');
      }
    }

    const spans = root.querySelectorAll<HTMLElement>('[data-var]');
    spans.forEach((span) => {
      const varKey = span.getAttribute('data-var') ?? '';
      span.setAttribute('data-role', roleMap.get(varKey) ?? 'accent');
      span.setAttribute('data-highlighted', varKey === activeVarKey ? 'true' : 'false');
    });
  }, [activeVarKey, renderedItems, formulas]);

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
        {renderedItems.map(({ formula, html }) => (
          <div
            key={formula.id}
            className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-3"
          >
            <div className="mb-1 text-[12px] text-[var(--text-muted)]">{formula.title}</div>
            <div
              className="overflow-x-auto tabular-nums"
              dangerouslySetInnerHTML={{ __html: html }}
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
