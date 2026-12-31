'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ParameterSpec, PresetSpec } from '@/engine/schema';
import { useVisualizerUiStore } from '@/engine/store';

interface ParameterControlsProps<TParams extends Record<string, number>> {
  parameters: Array<ParameterSpec<TParams>>;
  presets: Array<PresetSpec<TParams>>;
  params: TParams;
  activePresetId: string | null;
  onChangeParam: (id: keyof TParams & string, value: number) => void;
  onFlushParamUpdates?: () => void;
  onSelectPreset: (preset: PresetSpec<TParams>) => void;
  onReset: () => void;
}

const COMPLETE_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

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

function formatDisplayValue(rawValue: number, displayScale: number, precision: number): string {
  return String(Number((rawValue * displayScale).toFixed(precision)));
}

function parseDraftNumber(text: string): number {
  const trimmed = text.trim();
  if (!trimmed || !COMPLETE_NUMBER_RE.test(trimmed)) {
    return Number.NaN;
  }
  return Number(trimmed);
}

interface ParameterNumberInputProps {
  label: string;
  unit?: string;
  rawValue: number;
  displayValue: string;
  displayScale: number;
  precision: number;
  effMin: number;
  effMax: number;
  onCommit: (nextValue: number) => void;
}

function ParameterNumberInput({
  label,
  unit,
  rawValue,
  displayValue,
  displayScale,
  precision,
  effMin,
  effMax,
  onCommit,
}: ParameterNumberInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(displayValue);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);
  const initialRawRef = useRef(rawValue);
  const initialDisplayRef = useRef(displayValue);
  const didLiveCommitRef = useRef(false);

  const displayMin = Number((effMin * displayScale).toFixed(precision));
  const displayMax = Number((effMax * displayScale).toFixed(precision));

  useEffect(() => {
    if (!isEditing) {
      setDraftText(displayValue);
    }
  }, [displayValue, isEditing]);

  const commitDraft = () => {
    const parsed = parseDraftNumber(draftText);
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(effMax, Math.max(effMin, parsed / displayScale));
      onCommit(clamped);
      setDraftText(formatDisplayValue(clamped, displayScale, precision));
    } else {
      setDraftText(displayValue);
    }
  };

  return (
    <div className="flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5 focus-within:border-[var(--accent-primary)]">
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        aria-label={`${label} numeric value`}
        className="w-16 bg-transparent text-right font-mono-num text-[13px] text-[var(--text-primary)] focus:outline-none"
        value={isEditing ? draftText : displayValue}
        onFocus={(e) => {
          cancelledRef.current = false;
          didLiveCommitRef.current = false;
          initialRawRef.current = rawValue;
          initialDisplayRef.current = displayValue;
          setIsEditing(true);
          setDraftText(displayValue);
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const nextText = e.target.value;
          setDraftText(nextText);

          const trimmed = nextText.trim();
          // Skip live updates while empty, signing, or mid-decimal (e.g. "6.")
          if (!trimmed || trimmed.endsWith('.')) {
            return;
          }

          const parsed = parseDraftNumber(trimmed);
          if (
            Number.isFinite(parsed) &&
            parsed >= displayMin - 1e-9 &&
            parsed <= displayMax + 1e-9
          ) {
            const clamped = Math.min(effMax, Math.max(effMin, parsed / displayScale));
            didLiveCommitRef.current = true;
            onCommit(clamped);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            inputRef.current?.blur();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelledRef.current = true;
            if (didLiveCommitRef.current) {
              onCommit(initialRawRef.current);
              didLiveCommitRef.current = false;
            }
            setDraftText(initialDisplayRef.current);
            inputRef.current?.blur();
          }
        }}
        onBlur={() => {
          if (cancelledRef.current) {
            cancelledRef.current = false;
            setDraftText(initialDisplayRef.current);
          } else {
            commitDraft();
          }
          didLiveCommitRef.current = false;
          setIsEditing(false);
        }}
      />
      {unit && (
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {unit}
        </span>
      )}
    </div>
  );
}

interface ParameterSegmentedControlProps {
  label: string;
  options: Array<{ value: number; label: string }>;
  selectedValue: number;
  onChange: (value: number) => void;
}

function ParameterSegmentedControl({
  label,
  options,
  selectedValue,
  onChange,
}: ParameterSegmentedControlProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMatch = options.some((opt) => Math.abs(opt.value - selectedValue) < 1e-9);
  const useTwoColumnGrid =
    options.length >= 4 && options.some((opt) => opt.label.length > 10);
  const columnCount = useTwoColumnGrid ? 2 : Math.min(options.length, 4);

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-1"
      style={{
        gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
      }}
    >
      {options.map((opt, idx) => {
        const selected = Math.abs(opt.value - selectedValue) < 1e-9;
        const tabIndex = selected || (!hasMatch && idx === 0) ? 0 : -1;

        return (
          <button
            key={opt.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={tabIndex}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => {
              let nextIdx = -1;
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                nextIdx = (idx + 1) % options.length;
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                nextIdx = (idx - 1 + options.length) % options.length;
              }
              if (nextIdx >= 0) {
                e.preventDefault();
                const target = options[nextIdx];
                if (target) {
                  onChange(target.value);
                  buttonRefs.current[nextIdx]?.focus();
                }
              }
            }}
            className={`min-w-0 rounded-[6px] border px-2 py-1.5 text-center font-mono-num text-[12px] leading-tight transition-colors ${
              selected
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] font-medium text-[var(--accent-primary)]'
                : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function ParameterControlsInner<TParams extends Record<string, number>>({
  parameters,
  presets,
  params,
  activePresetId,
  onChangeParam,
  onFlushParamUpdates,
  onSelectPreset,
  onReset,
}: ParameterControlsProps<TParams>) {
  const activeVarKey = useVisualizerUiStore((s) => s.activeVarKey);
  const setActiveVarKey = useVisualizerUiStore((s) => s.setActiveVarKey);
  const [dragOverride, setDragOverride] = useState<{ id: string; value: number } | null>(
    null,
  );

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
              onClick={() => {
                setDragOverride(null);
                onReset();
              }}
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
                  onClick={() => {
                    setDragOverride(null);
                    onSelectPreset(preset);
                  }}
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

      {/* Parameter Sliders & Discrete Controls */}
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
                const rawValue =
                  dragOverride && dragOverride.id === spec.id
                    ? dragOverride.value
                    : (params[spec.id] ?? spec.defaultValue);
                const dyn = spec.dynamicBounds ? spec.dynamicBounds(params) : {};
                const effMin = dyn.min !== undefined ? Math.max(spec.min, dyn.min) : spec.min;
                const effMax = dyn.max !== undefined ? Math.min(spec.max, dyn.max) : spec.max;
                const displayScale =
                  spec.displayScale ?? (spec.format === 'percent' ? 100 : 1);
                const displayValue = formatDisplayValue(rawValue, displayScale, spec.precision);
                const pct =
                  effMax > effMin
                    ? Math.min(100, Math.max(0, ((rawValue - effMin) / (effMax - effMin)) * 100))
                    : 0;
                const roleColor = getRoleColor(spec.colorRole);
                const isHighlighted = activeVarKey === spec.varKey;
                const hasOptions = Boolean(spec.options && spec.options.length > 0);

                return (
                  <div
                    key={spec.id}
                    className="flex flex-col gap-1.5"
                    onMouseEnter={() => setActiveVarKey(spec.varKey)}
                    onMouseLeave={() => setActiveVarKey(null)}
                    onFocus={() => setActiveVarKey(spec.varKey)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setActiveVarKey(null);
                      }
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={hasOptions ? undefined : `param-${spec.id}`}
                        className="pb-0.5 text-[13px] text-[var(--text-primary)] transition-colors"
                        style={{
                          borderBottom: `2px solid ${
                            isHighlighted ? roleColor : 'transparent'
                          }`,
                        }}
                      >
                        {spec.label}
                      </label>

                      {!hasOptions && (
                        <ParameterNumberInput
                          label={spec.label}
                          unit={spec.unit}
                          rawValue={rawValue}
                          displayValue={displayValue}
                          displayScale={displayScale}
                          precision={spec.precision}
                          effMin={effMin}
                          effMax={effMax}
                          onCommit={(nextValue) => {
                            setDragOverride(null);
                            onChangeParam(spec.id, nextValue);
                            onFlushParamUpdates?.();
                          }}
                        />
                      )}
                    </div>

                    {hasOptions && spec.options ? (
                      <ParameterSegmentedControl
                        label={spec.label}
                        options={spec.options}
                        selectedValue={rawValue}
                        onChange={(nextValue) => {
                          setDragOverride(null);
                          onChangeParam(spec.id, nextValue);
                          onFlushParamUpdates?.();
                        }}
                      />
                    ) : (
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
                            setDragOverride(null);
                            onChangeParam(
                              spec.id,
                              Math.min(effMax, rawValue + spec.step * 10),
                            );
                            onFlushParamUpdates?.();
                          } else if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowDown')) {
                            e.preventDefault();
                            setDragOverride(null);
                            onChangeParam(
                              spec.id,
                              Math.max(effMin, rawValue - spec.step * 10),
                            );
                            onFlushParamUpdates?.();
                          }
                        }}
                        onChange={(e) => {
                          const next = Number.parseFloat(e.target.value);
                          if (Number.isFinite(next)) {
                            setDragOverride({ id: spec.id, value: next });
                            onChangeParam(spec.id, next);
                          }
                        }}
                        onPointerUp={() => {
                          if (dragOverride && dragOverride.id === spec.id) {
                            setDragOverride(null);
                          }
                          onFlushParamUpdates?.();
                        }}
                        onTouchEnd={() => {
                          if (dragOverride && dragOverride.id === spec.id) {
                            setDragOverride(null);
                          }
                          onFlushParamUpdates?.();
                        }}
                        onBlur={() => {
                          if (dragOverride && dragOverride.id === spec.id) {
                            setDragOverride(null);
                          }
                          onFlushParamUpdates?.();
                        }}
                      />
                    )}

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

export const ParameterControls = React.memo(
  ParameterControlsInner,
) as typeof ParameterControlsInner;
