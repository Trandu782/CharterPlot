'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Pin, PinOff } from 'lucide-react';
import {
  buildModuleKey,
  getDefaultParams,
  type ChartViewMode,
  type PresetSpec,
  type StoryStepSpec,
  type VisualizerDefinition,
} from '@/engine/schema';
import { canonicalizeParams, decodeParams, encodeParams } from '@/engine/url-codec';
import { useVisualizerUiStore } from '@/engine/store';
import { userStatePort } from '@/ports/user-state.port';
import { ExportPopover } from './ExportPopover';
import { KpiStrip } from './KpiStrip';
import { LinkedFormula } from './LinkedFormula';
import { ParameterControls } from './ParameterControls';
import { ScrollytellingRail } from './ScrollytellingRail';

export interface VisualizerChartProps<
  TParams extends Record<string, number>,
  TComputed,
> {
  params: TParams;
  computed: TComputed;
  viewMode: ChartViewMode;
  activeOverlays: string[];
  onChangeParams: (partial: Partial<TParams>) => void;
  height?: number;
}

interface VisualizerWorkspaceProps<
  TParams extends Record<string, number>,
  TComputed,
> {
  definition: VisualizerDefinition<TParams, TComputed>;
  ChartComponent: React.ComponentType<VisualizerChartProps<TParams, TComputed>>;
  initialEncodedParams?: string | null;
  initialParamsOverride?: Record<string, number> | null;
  embedMode?: boolean;
}

const VIEW_LABELS: Record<ChartViewMode, string> = {
  'primary-2d': '2D curve',
  'heatmap-2d': 'Heatmap',
  'surface-3d': '3D surface',
};

export function VisualizerWorkspace<
  TParams extends Record<string, number>,
  TComputed,
>({
  definition,
  ChartComponent,
  initialEncodedParams,
  initialParamsOverride,
  embedMode = false,
}: VisualizerWorkspaceProps<TParams, TComputed>) {
  const defaults = useMemo(
    () => getDefaultParams(definition as VisualizerDefinition<TParams, unknown>),
    [definition],
  );

  const initialParams = useMemo(() => {
    if (initialParamsOverride) {
      return canonicalizeParams(
        { ...defaults, ...initialParamsOverride } as TParams,
        definition.parameters,
      );
    }
    if (initialEncodedParams) {
      return decodeParams(
        initialEncodedParams,
        definition.schemaVersion,
        definition.parameters,
      );
    }
    return defaults;
  }, [defaults, definition.parameters, definition.schemaVersion, initialEncodedParams, initialParamsOverride]);

  const [params, setParams] = useState<TParams>(initialParams);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    definition.presets[0]?.id ?? null,
  );
  const [isStackedViewport, setIsStackedViewport] = useState(false);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartCardRef = useRef<HTMLDivElement>(null);
  const paramsRef = useRef<TParams>(params);
  paramsRef.current = params;
  const pendingPartialRef = useRef<Partial<TParams> | null>(null);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsStackedViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const viewMode = useVisualizerUiStore((s) => s.viewMode);
  const setViewMode = useVisualizerUiStore((s) => s.setViewMode);
  const desktopPinned = useVisualizerUiStore((s) => s.desktopPinned);
  const setDesktopPinned = useVisualizerUiStore((s) => s.setDesktopPinned);
  const mobilePinned = useVisualizerUiStore((s) => s.mobilePinned);
  const setMobilePinned = useVisualizerUiStore((s) => s.setMobilePinned);
  const mobileTab = useVisualizerUiStore((s) => s.mobileTab);
  const setMobileTab = useVisualizerUiStore((s) => s.setMobileTab);
  const activeOverlays = useVisualizerUiStore((s) => s.activeOverlays);
  const resetForVisualizer = useVisualizerUiStore((s) => s.resetForVisualizer);

  useEffect(() => {
    resetForVisualizer();
    // Quietly mark module explored in local or cloud progress tracker
    if (!embedMode) {
      const moduleKey = buildModuleKey(definition.curriculum);
      void userStatePort.setModuleProgress(moduleKey, 'explored');
    }
  }, [definition.id, definition.curriculum, embedMode, resetForVisualizer]);

  // Debounced URL query sync (zero server round-trip; encodeParams runs off the hot render path)
  useEffect(() => {
    if (embedMode || typeof window === 'undefined') return;
    const handle = window.setTimeout(() => {
      const encoded = encodeParams(
        params,
        definition.schemaVersion,
        definition.parameters,
      );
      const url = new URL(window.location.href);
      url.searchParams.set('p', encoded);
      window.history.replaceState(null, '', url.toString());
    }, 180);
    return () => window.clearTimeout(handle);
  }, [params, definition.schemaVersion, definition.parameters, embedMode]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  const computed = useMemo(() => definition.compute(params), [definition, params]);

  const flushPendingParams = useCallback(() => {
    if (rafIdRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    const pending = pendingPartialRef.current;
    if (!pending) return;
    pendingPartialRef.current = null;
    setParams((prev) =>
      canonicalizeParams({ ...prev, ...pending } as TParams, definition.parameters),
    );
  }, [definition.parameters]);

  const cancelPendingParams = useCallback(() => {
    if (rafIdRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    pendingPartialRef.current = null;
  }, []);

  const schedulePendingFlush = useCallback(() => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      flushPendingParams();
      return;
    }
    if (rafIdRef.current === null) {
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        const pending = pendingPartialRef.current;
        if (!pending) return;
        pendingPartialRef.current = null;
        setParams((prev) =>
          canonicalizeParams({ ...prev, ...pending } as TParams, definition.parameters),
        );
      });
    }
  }, [definition.parameters, flushPendingParams]);

  const handleChangeParam = useCallback(
    (id: keyof TParams & string, value: number) => {
      setActivePresetId((prev) => (prev === null ? prev : null));
      pendingPartialRef.current = {
        ...(pendingPartialRef.current ?? {}),
        [id]: value,
      } as Partial<TParams>;
      schedulePendingFlush();
    },
    [schedulePendingFlush],
  );

  const handleChangeParams = useCallback(
    (partial: Partial<TParams>) => {
      setActivePresetId((prev) => (prev === null ? prev : null));
      pendingPartialRef.current = {
        ...(pendingPartialRef.current ?? {}),
        ...partial,
      };
      schedulePendingFlush();
    },
    [schedulePendingFlush],
  );

  const handleSelectPreset = useCallback(
    (preset: PresetSpec<TParams>) => {
      cancelPendingParams();
      setActivePresetId(preset.id);
      setParams(
        canonicalizeParams({ ...defaults, ...preset.params } as TParams, definition.parameters),
      );
    },
    [cancelPendingParams, defaults, definition.parameters],
  );

  const handleLoadStepParams = useCallback(
    (step: StoryStepSpec<TParams>) => {
      if (!step.params) return;
      cancelPendingParams();
      setActivePresetId(null);
      setParams((prev) =>
        canonicalizeParams({ ...prev, ...step.params } as TParams, definition.parameters),
      );
      if (isStackedViewport && chartCardRef.current && typeof window !== 'undefined') {
        const rect = chartCardRef.current.getBoundingClientRect();
        const isOffScreen = rect.bottom < 80 || rect.top > window.innerHeight - 80;
        if (!mobilePinned || isOffScreen) {
          chartCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    },
    [cancelPendingParams, definition.parameters, isStackedViewport, mobilePinned],
  );

  const handleReset = useCallback(() => {
    cancelPendingParams();
    setActivePresetId(definition.presets[0]?.id ?? null);
    setParams(defaults);
  }, [cancelPendingParams, defaults, definition.presets]);

  const getParams = useCallback(() => paramsRef.current, []);
  const getEncodedQuery = useCallback(
    () =>
      encodeParams(
        paramsRef.current,
        definition.schemaVersion,
        definition.parameters,
      ),
    [definition.schemaVersion, definition.parameters],
  );

  const effectiveViewMode = definition.supportedViews.includes(viewMode)
    ? viewMode
    : definition.supportedViews[0] ?? 'primary-2d';

  if (embedMode) {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-[var(--bg-surface)] p-4">
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-[20px] font-normal text-[var(--text-primary)]">
                {definition.title}
              </h1>
              <p className="text-[12px] text-[var(--text-muted)]">
                {definition.curriculum.topicTitle} · Vol. {definition.curriculum.volumeNumber}
              </p>
            </div>
            {definition.supportedViews.length > 1 && (
              <div className="inline-flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5">
                {definition.supportedViews.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`rounded-[4px] px-2 py-1 text-[11px] font-medium transition-colors ${
                      effectiveViewMode === mode
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {VIEW_LABELS[mode]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div ref={chartContainerRef}>
            <ChartComponent
              params={params}
              computed={computed}
              viewMode={effectiveViewMode}
              activeOverlays={activeOverlays}
              onChangeParams={handleChangeParams}
              height={320}
            />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-muted)]">
          <span className="font-mono-num">CharterPlot · 2027 Level I</span>
          <Link
            href={`/cfa/${definition.curriculum.level}/${definition.curriculum.topicSlug}/${definition.slug}?p=${encodeParams(params, definition.schemaVersion, definition.parameters)}`}
            target="_blank"
            className="text-[var(--accent-primary)] hover:underline"
          >
            Open interactive studio
          </Link>
        </div>
      </div>
    );
  }

  const lmLabels = definition.curriculum.learningModules
    .map((m) => `LM ${m.number}`)
    .join(', ');

  return (
    <>
    <div className="viz-studio-shell viz-entrance mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Quiet breadcrumb & header */}
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1 font-mono-num text-[12px] text-[var(--text-muted)]">
            <Link href="/cfa/level-1" className="hover:text-[var(--text-primary)]">
              Level I
            </Link>
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            <Link
              href={`/cfa/${definition.curriculum.level}/${definition.curriculum.topicSlug}`}
              className="hover:text-[var(--text-primary)]"
            >
              {definition.curriculum.topicTitle}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>
              Vol. {definition.curriculum.volumeNumber} · {lmLabels}
            </span>
          </nav>

          <h1 className="font-display text-[28px] sm:text-[34px] font-normal leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
            {definition.title}
          </h1>
          <p className="mt-1.5 max-w-[66ch] text-[15px] leading-relaxed text-[var(--text-secondary)]">
            {definition.subtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setDesktopPinned(!desktopPinned)}
            className="hidden h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] md:inline-flex"
            aria-pressed={desktopPinned}
          >
            {desktopPinned ? (
              <PinOff className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Pin className="h-4 w-4" strokeWidth={1.5} />
            )}
            {desktopPinned ? 'Unpin stage' : 'Pin stage'}
          </button>

          <ExportPopover
            visualizerId={definition.id}
            slug={definition.slug}
            schemaVersion={definition.schemaVersion}
            title={definition.title}
            subtitle={`${definition.curriculum.topicTitle} · 2027 Level I`}
            getParams={getParams}
            getEncodedQuery={getEncodedQuery}
            chartContainerRef={chartContainerRef}
          />
        </div>
      </header>

      {/* Main Split-Pane Studio (adapts cleanly for Desktop, Tablet, Foldable Duo, Mobile) */}
      <div className="viz-studio-grid">
        {/* Primary Stage Column */}
        <div className={`viz-stage-column ${desktopPinned ? 'viz-stage-sticky' : ''}`}>
          <KpiStrip kpis={definition.kpis} computed={computed} />

          <div
            ref={chartCardRef}
            className={`viz-stage-chart-card rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 sm:p-4 lg:p-5 ${
              mobilePinned ? 'viz-stage-chart-sticky viz-chart-pinned-compact' : ''
            } ${desktopPinned ? 'viz-stage-chart-desktop-pinned' : ''}`}
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <div
              className={`mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5 md:mb-3 md:pb-3 ${
                definition.supportedViews.length <= 1 ? 'md:hidden' : ''
              }`}
            >
              {definition.supportedViews.length > 1 ? (
                <div
                  role="tablist"
                  aria-label="Chart visualization mode"
                  className="inline-flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5"
                >
                  {definition.supportedViews.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={effectiveViewMode === mode}
                      onClick={() => setViewMode(mode)}
                      className={`rounded-[4px] px-2.5 py-0.5 text-[11px] font-medium transition-colors md:px-3 md:py-1 md:text-[12px] ${
                        effectiveViewMode === mode
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                      }`}
                    >
                      {VIEW_LABELS[mode]}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] font-medium text-[var(--text-muted)] md:hidden">
                  Chart
                </span>
              )}

              <div className="flex items-center gap-2">
                <span className="hidden font-mono-num text-[11px] text-[var(--text-muted)] md:inline">
                  2027 Level I · {lmLabels}
                </span>
                <button
                  type="button"
                  onClick={() => setMobilePinned(!mobilePinned)}
                  aria-pressed={mobilePinned}
                  className="inline-flex h-6 items-center gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:hidden"
                >
                  {mobilePinned ? (
                    <PinOff className="h-3 w-3" strokeWidth={1.5} />
                  ) : (
                    <Pin className="h-3 w-3" strokeWidth={1.5} />
                  )}
                  {mobilePinned ? 'Unpin' : 'Pin'}
                </button>
              </div>
            </div>

            <div ref={chartContainerRef} className="viz-mobile-chart-box">
              <ChartComponent
                params={params}
                computed={computed}
                viewMode={effectiveViewMode}
                activeOverlays={activeOverlays}
                onChangeParams={handleChangeParams}
                height={isStackedViewport ? (mobilePinned ? 175 : 235) : 400}
              />
            </div>
          </div>
        </div>

        {/* Right Inspector Column */}
        <div className="viz-inspector-column">
          <div className={`${mobileTab === 'formula' ? 'block' : 'hidden md:block'}`}>
            <LinkedFormula
              formulas={definition.formulas}
              params={params}
              computed={computed}
            />
          </div>

          <div className={`${mobileTab === 'controls' ? 'block' : 'hidden md:block'}`}>
            <ParameterControls
              parameters={definition.parameters}
              presets={definition.presets}
              params={params}
              activePresetId={activePresetId}
              onChangeParam={handleChangeParam}
              onFlushParamUpdates={flushPendingParams}
              onSelectPreset={handleSelectPreset}
              onReset={handleReset}
            />
          </div>
        </div>
      </div>

      {/* Below-the-fold Guided Intuition Scrollytelling */}
      <div className={`${mobileTab === 'guide' ? 'block' : 'hidden md:block'}`}>
        <ScrollytellingRail
          steps={definition.storySteps}
          onLoadStepParams={handleLoadStepParams}
        />
      </div>
    </div>

    {/* Docked Mobile Sheet Tabs (rendered outside viz-studio-shell so position:fixed anchors to viewport) */}
    <div className="viz-mobile-tabs" role="tablist" aria-label="Studio panel tabs">
      {(['controls', 'formula', 'guide'] as const).map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={mobileTab === tab}
          onClick={() => setMobileTab(tab)}
          className={`h-9 rounded-[6px] text-[13px] font-medium capitalize transition-colors ${
            mobileTab === tab
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
              : 'text-[var(--text-secondary)] border border-transparent'
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
    </>
  );
}
