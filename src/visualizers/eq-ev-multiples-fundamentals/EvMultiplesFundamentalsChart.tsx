'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { LinePath } from '@visx/shape';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  closestPointOnBox,
  resolveCalloutLayout,
  type CalloutBox,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useEqEvMultipleGrid } from '@/engine/use-surface-grid';
import {
  computeEvMultipleGrid,
  DEFAULT_EV_MULTIPLES_PARAMS,
  type EvMultiplesParams,
  type EvMultiplesResult,
} from '@/math/equities/ev-multiples-fundamentals';

const Surface3DCanvas = dynamic(
  () => import('@/components/charts/Surface3DCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] items-center justify-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[13px] text-[var(--text-muted)]">
        Loading 3D surface…
      </div>
    ),
  },
);

export function EvMultiplesFundamentalsChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<EvMultiplesParams, EvMultiplesResult>) {
  const isCapitalMode = computed.mode === 1;

  const fallbackGrid = useMemo(
    () =>
      computeEvMultipleGrid(
        {
          mode: params.mode,
          ebitda: params.ebitda,
          depreciation: params.depreciation,
          capex: params.capex,
          deltaWc: params.deltaWc,
          taxRate: params.taxRate,
          wacc: DEFAULT_EV_MULTIPLES_PARAMS.wacc,
          growthRate: DEFAULT_EV_MULTIPLES_PARAMS.growthRate,
          roc: params.roc,
          reinvestmentRate: params.reinvestmentRate,
          observedEvEbitda: DEFAULT_EV_MULTIPLES_PARAMS.observedEvEbitda,
        },
        26,
      ),
    [
      params.mode,
      params.ebitda,
      params.depreciation,
      params.capex,
      params.deltaWc,
      params.taxRate,
      params.roc,
      params.reinvestmentRate,
    ],
  );
  const grid = useEqEvMultipleGrid(
    params,
    fallbackGrid,
    viewMode === 'heatmap-2d' || viewMode === 'surface-3d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    const metricLabel = isCapitalMode ? 'EV/Capital' : 'EV/EBITDA';
    return (
      <Heatmap2D
        grid={grid}
        xLabel="Weighted average cost of capital (WACC) · Click any valid cell to jump"
        yLabel="Long-run FCFF growth (g)"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${(y * 100).toFixed(1)}%`}
        formatValue={(v) => `${v.toFixed(2)}x`}
        formatLegendValue={(v) => `${v.toFixed(1)}x`}
        xShortLabel="WACC"
        yShortLabel="g"
        valuePrefix={`${metricLabel} `}
        currentX={computed.effectiveWacc}
        currentY={computed.effectiveGrowth}
        undefinedLabel="Undefined (g ≥ WACC)"
        footnote="Hatched region: g ≥ WACC − 25 bps (divergent) · Upper ramp clamped at 94th percentile"
        ariaLabel={`Sensitivity heatmap of justified ${metricLabel} across WACC and growth rate`}
        height={height}
        onSelectPoint={(wacc, g) =>
          onChangeParams({
            wacc: Math.round(wacc * 500) / 500,
            growthRate: Math.round(g * 500) / 500,
          })
        }
      />
    );
  }

  if (viewMode === 'surface-3d') {
    const metricLabel = isCapitalMode ? 'EV/Capital' : 'EV/EBITDA';
    return (
      <Surface3DCanvas
        grid={grid}
        caption={`Drag to orbit · Scroll to zoom · Height shows justified ${metricLabel}(WACC, g)`}
        height={height}
      />
    );
  }

  if (computed.mode === 1) {
    return (
      <EvCapitalCurveView
        params={params}
        computed={computed}
        height={height}
      />
    );
  }

  if (computed.mode === 2) {
    return <AirlinePeersView computed={computed} height={height} />;
  }

  return (
    <EvEbitdaWaterfallView
      params={params}
      computed={computed}
      height={height}
    />
  );
}

function EvEbitdaWaterfallView({
  params,
  computed,
  height,
}: {
  params: EvMultiplesParams;
  computed: EvMultiplesResult;
  height: number;
}) {
  const steps = computed.waterfallSteps;
  const values = [0, params.observedEvEbitda];
  for (const s of steps) {
    values.push(s.start, s.end);
  }
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = Math.max(1.2, (rawMax - rawMin) * 0.16);
  const yMin = rawMin < 0 ? rawMin - pad : 0;
  const yMax = rawMax + pad;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Four-component justified EV/EBITDA bridge (Eq. 21)
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Justified {computed.justifiedEvEbitda.toFixed(2)}x vs observed{' '}
          {params.observedEvEbitda.toFixed(2)}x
        </span>
      </div>

      <PlotFrame
        title="Waterfall decomposition of justified EV/EBITDA multiple into after-tax EBITDA, depreciation tax shield, CapEx drag, and working capital drag"
        height={Math.max(270, height - 56)}
        margin={{ top: 28, right: 24, bottom: 62, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: steps.map((s) => s.shortLabel),
            range: [0, innerWidth],
            padding: 0.28,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });
          const zeroY = yScale(0);
          const obsY = yScale(params.observedEvEbitda);

          const barBoxes: CalloutBox[] = [];
          const calloutRequests: CalloutRequest[] = [];

          for (const step of steps) {
            const bx = xScale(step.shortLabel) ?? 0;
            const bw = xScale.bandwidth();
            const topVal = Math.max(step.start, step.end);
            const botVal = Math.min(step.start, step.end);
            const by = yScale(topVal);
            const bh = Math.max(2, Math.abs(yScale(botVal) - by));

            barBoxes.push({ x: bx, y: by, width: bw, height: bh });

            const signPrefix =
              step.kind === 'total' ? '' : step.value > 0 ? '+' : '';
            const labelText = `${signPrefix}${step.value.toFixed(2)}x`;
            const isTotal = step.kind === 'total';
            const fill = isTotal
              ? 'var(--accent-primary)'
              : step.kind === 'positive'
                ? 'var(--semantic-positive)'
                : 'var(--semantic-negative)';

            if (!isCompact || isTotal || step.id === 'after-tax-ebitda' || step.id === 'capex-drag') {
              calloutRequests.push({
                id: step.id,
                target: { x: bx + bw / 2, y: step.value >= 0 || isTotal ? by : by + bh },
                lines: [{ text: labelText, fill }],
                preferredPlacements:
                  step.value >= 0 || isTotal ? ['above', 'below'] : ['below', 'above'],
                priority: isTotal ? 10 : 5,
                fontSize: 11,
                lineHeight: 13,
                padX: 5,
                padY: 3,
                gapX: 0,
                gapY: 6,
              });
            }
          }

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidBoxes: barBoxes,
            innerWidth,
            innerHeight,
            boxMargin: 4,
            edgePad: 6,
          }).map((c) => {
            const edge = closestPointOnBox(c.box, c.target);
            const displaced =
              Math.abs(edge.x - c.target.x) > 4 || Math.abs(edge.y - c.target.y) > 12;
            return { ...c, showLeader: displaced };
          });

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Zero baseline */}
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />

              {/* Connector lines between cumulative waterfall steps */}
              {steps.slice(0, -1).map((step, idx) => {
                const next = steps[idx + 1];
                if (!next) return null;
                const x1 = (xScale(step.shortLabel) ?? 0) + xScale.bandwidth();
                const x2 = xScale(next.shortLabel) ?? 0;
                const cy = yScale(step.end);
                return (
                  <line
                    key={`conn-${step.id}`}
                    x1={x1}
                    x2={x2}
                    y1={cy}
                    y2={cy}
                    stroke="var(--border-strong)"
                    strokeDasharray="2,2"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Waterfall bars */}
              {steps.map((step, idx) => {
                const rect = barBoxes[idx];
                if (!rect) return null;
                const fill =
                  step.kind === 'total'
                    ? 'var(--accent-primary)'
                    : step.kind === 'positive'
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)';
                return (
                  <rect
                    key={step.id}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={4}
                    fill={fill}
                    fillOpacity={step.kind === 'total' ? 0.92 : 0.82}
                  />
                );
              })}

              {/* Observed EV/EBITDA dashed reference line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={obsY}
                y2={obsY}
                stroke="var(--series-secondary)"
                strokeWidth={1.5}
                strokeDasharray="5,4"
              />
              {!isCompact && (
                <text
                  x={innerWidth - 4}
                  y={Math.max(10, obsY - 6)}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  Observed {params.observedEvEbitda.toFixed(2)}x
                </text>
              )}

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}x`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="EV/EBITDA multiple contribution (x)"
                labelOffset={28}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />
            </Group>
          );
        }}
      </PlotFrame>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          Positive earnings and tax shield
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
          Reinvestment drag (CapEx, ΔWC)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Justified EV/EBITDA
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Observed market multiple
        </span>
      </div>
    </div>
  );
}

function EvCapitalCurveView({
  params,
  computed,
  height,
}: {
  params: EvMultiplesParams;
  computed: EvMultiplesResult;
  height: number;
}) {
  const fixedPoints = computed.evCapitalCurve.map((p) => ({
    roc: p.roc,
    val: p.evCapitalFixedG,
  }));
  const consistentPoints = computed.evCapitalCurve
    .filter((p): p is { roc: number; evCapitalFixedG: number; evCapitalConsistent: number } =>
      p.evCapitalConsistent !== null && p.evCapitalConsistent <= 6.5,
    )
    .map((p) => ({
      roc: p.roc,
      val: p.evCapitalConsistent,
    }));

  const maxY = Math.min(
    7,
    Math.max(
      2.2,
      computed.justifiedEvCapital * 1.25,
      ...fixedPoints.map((p) => p.val),
      ...consistentPoints.map((p) => p.val),
    ),
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          EV / Invested Capital vs Return on Capital (Eq. 26)
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          ROC {(params.roc * 100).toFixed(1)}% vs WACC{' '}
          {(computed.effectiveWacc * 100).toFixed(1)}% ·{' '}
          {computed.justifiedEvCapital.toFixed(2)}x book
        </span>
      </div>

      <PlotFrame
        title="EV to Book Value of Invested Capital plotted against Return on Capital showing the 1.0x threshold where ROC equals WACC"
        height={Math.max(270, height - 56)}
        margin={{ top: 24, right: 24, bottom: 58, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0.04, 0.3],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxY],
            range: [innerHeight, 0],
            nice: true,
          });

          const oneXY = yScale(1);
          const waccX = xScale(Math.min(0.3, Math.max(0.04, computed.effectiveWacc)));
          const activeX = xScale(Math.min(0.3, Math.max(0.04, params.roc)));
          const activeY = yScale(Math.min(maxY, Math.max(0, computed.justifiedEvCapital)));

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests: [
                  {
                    id: 'active-eq26',
                    target: { x: activeX, y: activeY },
                    lines: [
                      {
                        text: `EV/Cap ${computed.justifiedEvCapital.toFixed(2)}x`,
                        fill: 'var(--accent-primary)',
                      },
                      {
                        text: `ROC ${(params.roc * 100).toFixed(1)}%`,
                        fill: 'var(--text-secondary)',
                      },
                    ],
                    preferredPlacements: ['top-left', 'top-right', 'bottom-right'],
                    priority: 10,
                    fontSize: 11,
                    lineHeight: 14,
                    padX: 7,
                    padY: 5,
                  },
                ],
                avoidPoints: [{ x: activeX, y: activeY }, { x: waccX, y: oneXY }],
                innerWidth,
                innerHeight,
              });

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* 1.0x book capital threshold */}
              <line
                x1={0}
                x2={innerWidth}
                y1={oneXY}
                y2={oneXY}
                stroke="var(--border-strong)"
                strokeDasharray="4,4"
                strokeWidth={1.2}
              />
              <text
                x={4}
                y={Math.max(10, oneXY - 6)}
                fontSize={10}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                1.0x book capital
              </text>

              {/* Vertical ROC = WACC line */}
              <line
                x1={waccX}
                x2={waccX}
                y1={0}
                y2={innerHeight}
                stroke="var(--series-secondary)"
                strokeDasharray="4,4"
                strokeWidth={1.2}
              />
              {!isCompact && (
                <text
                  x={Math.min(innerWidth - 4, waccX + 6)}
                  y={14}
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  ROC = WACC ({(computed.effectiveWacc * 100).toFixed(1)}%)
                </text>
              )}

              {/* Fixed g curve */}
              <LinePath
                data={fixedPoints}
                x={(d) => xScale(d.roc)}
                y={(d) => yScale(Math.min(maxY, Math.max(0, d.val)))}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.2}
              />

              {/* Self-consistent g = ROC * RR curve */}
              {consistentPoints.length > 1 && (
                <LinePath
                  data={consistentPoints}
                  x={(d) => xScale(d.roc)}
                  y={(d) => yScale(d.val)}
                  curve={curveMonotoneX}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                  strokeDasharray="6,3"
                />
              )}

              {/* Intersection marker at ROC = WACC, EV/Capital = 1.0 */}
              <circle
                cx={waccX}
                cy={oneXY}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />

              {/* Active user point */}
              <circle
                cx={activeX}
                cy={activeY}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Return on invested capital (ROC)"
                labelOffset={28}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />
            </Group>
          );
        }}
      </PlotFrame>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          Eq. 26 at fixed g ({(computed.effectiveGrowth * 100).toFixed(1)}%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Consistent g = ROC × RR (crosses 1.0x at ROC = WACC)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          WACC hurdle
        </span>
      </div>
    </div>
  );
}

function AirlinePeersView({
  computed,
  height,
}: {
  computed: EvMultiplesResult;
  height: number;
}) {
  const peers = computed.airlinePeers;
  const maxMultiple = Math.max(8, ...peers.map((p) => p.evEbitda));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Exhibit 13: EasyJet vs Ryanair net-cash EV bridge
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Spread: +{computed.evEbitdaGapAirlines.toFixed(2)}x (Ryanair vs easyJet)
        </span>
      </div>

      {/* Currency-native EV bridge cards */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        {peers.map((peer) => {
          const totalBar = peer.marketCap + peer.debt;
          const mktPct = totalBar > 0 ? (peer.marketCap / totalBar) * 100 : 0;
          const debtPct = totalBar > 0 ? (peer.debt / totalBar) * 100 : 0;
          const evPct = totalBar > 0 ? (peer.enterpriseValue / totalBar) * 100 : 0;
          return (
            <div
              key={peer.id}
              className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5"
            >
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--text-primary)]">
                  {peer.name} ({peer.currency} M)
                </span>
                <span className="font-mono-num text-[12px] font-medium text-[var(--accent-primary)]">
                  {peer.evEbitda.toFixed(2)}x EV/EBITDA
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono-num text-[11px] text-[var(--text-secondary)]">
                <span>Mkt cap</span>
                <span className="text-right">{peer.marketCap.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
                <span>+ Total debt</span>
                <span className="text-right">{peer.debt.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
                <span>− Cash</span>
                <span className="text-right text-[var(--semantic-positive)]">
                  −{peer.cash.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
                <span className="font-medium text-[var(--text-primary)]">= Enterprise value</span>
                <span className="text-right font-medium text-[var(--text-primary)]">
                  {peer.enterpriseValue.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
              </div>
              <div className="mt-2 space-y-1">
                <div className="flex h-2 w-full overflow-hidden rounded-[3px] bg-[var(--bg-raised)]">
                  <div
                    className="h-full bg-[var(--accent-primary)]"
                    style={{ width: `${mktPct}%` }}
                  />
                  <div
                    className="h-full bg-[var(--series-secondary)]"
                    style={{ width: `${debtPct}%` }}
                  />
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-[3px] bg-[var(--bg-raised)]">
                  <div
                    className="h-full bg-[var(--semantic-positive)]"
                    style={{ width: `${evPct}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono-num text-[10px] text-[var(--text-muted)]">
                  <span>EV / Mkt cap: {((peer.enterpriseValue / peer.marketCap) * 100).toFixed(1)}%</span>
                  <span>Net cash: {Math.abs(peer.netDebt).toFixed(1)} {peer.currency} M</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <PlotFrame
        title="Comparison of EV/EBITDA multiples for easyJet and Ryanair from Exhibit 13"
        height={Math.max(210, height - 190)}
        margin={{ top: 20, right: 24, bottom: 50, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: peers.map((p) => `${p.name} (${p.currency})`),
            range: [0, innerWidth],
            padding: 0.42,
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxMultiple],
            range: [innerHeight, 0],
            nice: true,
          });

          const barBoxes: CalloutBox[] = [];
          const requests: CalloutRequest[] = [];

          for (const peer of peers) {
            const label = `${peer.name} (${peer.currency})`;
            const bx = xScale(label) ?? 0;
            const bw = xScale.bandwidth();
            const by = yScale(peer.evEbitda);
            const bh = Math.max(0, innerHeight - by);
            barBoxes.push({ x: bx, y: by, width: bw, height: bh });
            requests.push({
              id: peer.id,
              target: { x: bx + bw / 2, y: by },
              lines: [
                {
                  text: `${peer.evEbitda.toFixed(2)}x`,
                  fill: peer.id === 'ryanair' ? 'var(--series-secondary)' : 'var(--accent-primary)',
                },
              ],
              preferredPlacements: ['above'],
              priority: 10,
              fontSize: 11,
              lineHeight: 13,
              padX: 6,
              padY: 3,
              gapY: 6,
            });
          }

          const callouts = resolveCalloutLayout({
            requests,
            avoidBoxes: barBoxes,
            innerWidth,
            innerHeight,
            boxMargin: 4,
            edgePad: 6,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 3 : 4}
              />

              {peers.map((peer, idx) => {
                const rect = barBoxes[idx];
                if (!rect) return null;
                return (
                  <rect
                    key={peer.id}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={4}
                    fill={
                      peer.id === 'ryanair'
                        ? 'var(--series-secondary)'
                        : 'var(--accent-primary)'
                    }
                    fillOpacity={0.9}
                  />
                );
              })}

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 3 : 4}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}x`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Currency-neutral EV/EBITDA comparison"
                labelOffset={24}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />
            </Group>
          );
        }}
      </PlotFrame>
    </div>
  );
}
