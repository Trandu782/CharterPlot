'use client';

import React, { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ParameterSpec, PresetSpec } from '@/engine/schema';
import { useVisualizerUiStore } from '@/engine/store';

interface ParameterControlsProps<TParams extends Record<string, number>> {
  parameters: Array<ParameterSpec<TParams>>;
  presets: Array<PresetSpec<TParams>>;
  params: TParams;
  activePresetId: string | null;
  onChangeParam: (id: keyof TParams & string, value: number) => void;
  onSelectPreset: (preset: PresetSpec<TParams>) => void;
  onReset: () => void;
}

function getRoleColor(role?: 'accent' | 'series-a' | 'series-b' | 'neutral'): string {
  switch (role) {
    case 'series-b':
      return 'var(--series-secondary)';
    case 'series-a':
      return 'var(--semantic-positive)';
    case 'neutral':
      return 'var(--text-secondary)';
    case 'accent':
    default:
      return 'var(--accent-primary)';
  }
}

export function ParameterControls<TParams extends Record<string, number>>({
  parameters,
  presets,
  params,
  activePresetId,
  onChangeParam,
  onSelectPreset,
  onReset,
}: ParameterControlsProps<TParams>) {
  const activeVarKey = useVisualizerUiStore((s) => s.activeVarKey);
  const setActiveVarKey = useVisualizerUiStore((s) => s.setActiveVarKey);

  const groups = useMemo(() => {
    const map = new Map<string, Array<ParameterSpec<TParams>>>();
    for (const spec of parameters) {
      const existing = map.get(spec.group) ?? [];
      existing.push(spec);
      map.set(spec.group, existing);
    }
    return Array.from(map.entries());
  }, [parameters]);

  const activePreset = presets.find((p) => p.id === activePresetId) ?? null;

  return (
    <div className="flex flex-col gap-4">
      {/* Exam-style presets */}
      {presets.length > 0 && (
        <section
          aria-label="Exam-style scenarios"
          className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-[var(--text-primary)]">
              Exam presets
            </h2>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[12px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Reset
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {presets.map((preset) => {
              const selected = preset.id === activePresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className={`flex items-center justify-between gap-2 rounded-[8px] border px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="text-[13px] font-medium leading-tight">
                    {preset.label}
                  </span>
                  <span className="shrink-0 font-mono-num text-[11px] text-[var(--text-muted)]">
                    {preset.tag}
                  </span>
                </button>
              );
            })}
          </div>
          {activePreset && (
            <p className="mt-3 border-t border-[var(--border-hairline)] pt-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
              {activePreset.intuitionNote}
            </p>
          )}
        </section>
      )}

      {/* Parameter Sliders */}
      <section
        aria-label="Model parameters"
        className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-col gap-5">
          {groups.map(([groupName, groupSpecs]) => (
            <div key={groupName} className="flex flex-col gap-3">
              <div className="text-[12px] font-medium text-[var(--text-muted)]">
                {groupName}
              </div>

              {groupSpecs.map((spec) => {
                const rawValue = params[spec.id] ?? spec.defaultValue;
                const dyn = spec.dynamicBounds ? spec.dynamicBounds(params) : {};
                const effMin = dyn.min !== undefined ? Math.max(spec.min, dyn.min) : spec.min;
                const effMax = dyn.max !== undefined ? Math.min(spec.max, dyn.max) : spec.max;
                const displayScale =
                  spec.displayScale ?? (spec.format === 'percent' ? 100 : 1);
                const displayValue = Number((rawValue * displayScale).toFixed(spec.precision));
                const displayMin = Number((effMin * displayScale).toFixed(spec.precision));
                const displayMax = Number((effMax * displayScale).toFixed(spec.precision));
                const displayStep = Number((spec.step * displayScale).toFixed(4));
                const pct =
                  effMax > effMin
                    ? Math.min(100, Math.max(0, ((rawValue - effMin) / (effMax - effMin)) * 100))
                    : 0;
                const roleColor = getRoleColor(spec.colorRole);
                const isHighlighted = activeVarKey === spec.varKey;

                return (
                  <div
                    key={spec.id}
                    className="flex flex-col gap-1"
                    onMouseEnter={() => setActiveVarKey(spec.varKey)}
                    onMouseLeave={() => setActiveVarKey(null)}
                    onFocus={() => setActiveVarKey(spec.varKey)}
                    onBlur={() => setActiveVarKey(null)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`param-${spec.id}`}
                        className="text-[13px] text-[var(--text-primary)] pb-0.5 transition-colors"
                        style={{
                          borderBottom: `2px solid ${
                            isHighlighted ? roleColor : 'transparent'
                          }`,
                        }}
                      >
                        {spec.label}
                      </label>

                      <div className="flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5">
                        <input
                          type="number"
                          aria-label={`${spec.label} numeric value`}
                          className="no-spin w-16 bg-transparent text-right font-mono-num text-[13px] text-[var(--text-primary)] focus:outline-none"
                          value={displayValue}
                          min={displayMin}
                          max={displayMax}
                          step={displayStep}
                          onChange={(e) => {
                            const num = Number.parseFloat(e.target.value);
                            if (Number.isFinite(num)) {
                              const next = Math.min(effMax, Math.max(effMin, num / displayScale));
                              onChangeParam(spec.id, next);
                            }
                          }}
                        />
                        {spec.unit && (
                          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            {spec.unit}
                          </span>
                        )}
                      </div>
                    </div>

                    <input
                      id={`param-${spec.id}`}
                      type="range"
                      className="studio-slider"
                      min={effMin}
                      max={effMax}
                      step={spec.step}
                      value={Math.min(effMax, Math.max(effMin, rawValue))}
                      style={
                        {
                          '--slider-pct': `${pct}%`,
                          '--slider-accent': isHighlighted ? roleColor : 'var(--accent-primary)',
                        } as React.CSSProperties
                      }
                      onKeyDown={(e) => {
                        if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowUp')) {
                          e.preventDefault();
                          onChangeParam(
                            spec.id,
                            Math.min(effMax, rawValue + spec.step * 10),
                          );
                        } else if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowDown')) {
                          e.preventDefault();
                          onChangeParam(
                            spec.id,
                            Math.max(effMin, rawValue - spec.step * 10),
                          );
                        }
                      }}
                      onChange={(e) => {
                        const next = Number.parseFloat(e.target.value);
                        if (Number.isFinite(next)) {
                          onChangeParam(spec.id, next);
                        }
                      }}
                    />

                    {dyn.reason && (
                      <p className="text-[11px] text-[var(--semantic-negative)]">
                        {dyn.reason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
