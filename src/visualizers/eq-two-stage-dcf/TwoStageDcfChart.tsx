'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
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
import { useSurfaceGrid } from '@/engine/use-surface-grid';
import type { DcfParams, DcfResult } from '@/math/equities/dcf-growth';

// Lazy-load WebGL Three.js 3D surface only when user explicitly selects it (5C)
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

export function TwoStageDcfChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<DcfParams, DcfResult>) {
  const sensitivityGrid = useSurfaceGrid(params, 26);

  const heatmapGrid = useMemo(
    () => ({
      xValues: sensitivityGrid.reValues,
      yValues: sensitivityGrid.glValues,
      values: sensitivityGrid.values,
      minVal: sensitivityGrid.minVal,
      clampedMaxVal: sensitivityGrid.clampedMaxVal,
    }),
    [sensitivityGrid],
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Required return on equity (rₑ) · Click any valid cell to jump"
        yLabel="Long-term growth (gₗ)"
        formatX={(x) => `${(x * 100).toFixed(2)}%`}
        formatY={(y) => `${(y * 100).toFixed(2)}%`}
        formatValue={(v) => `$${v.toFixed(2)}`}
        formatLegendValue={(v) => `$${v.toFixed(0)}`}
        xShortLabel="rₑ"
        yShortLabel="gₗ"
        valuePrefix="IV₀ "
        currentX={params.requiredReturn}
        currentY={computed.effectiveLongTermGrowth}
        undefinedLabel="Undefined (gₗ ≥ rₑ)"
        footnote={`Hatched region: gₗ ≥ rₑ − 25 bps (divergent) · P₀ = $${params.marketPrice.toFixed(2)}`}
        ariaLabel="Sensitivity heatmap of intrinsic value across required return and long-term growth"
        height={height}
        onSelectPoint={(re, gl) =>
          onChangeParams({
            requiredReturn: Math.round(re * 400) / 400,
            longTermGrowth: Math.round(gl * 400) / 400,
          })
        }
      />
    );
  }

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={heatmapGrid}
        caption="Drag to orbit · Scroll to zoom · Height shows intrinsic value IV₀(rₑ, gₗ)"
        height={height}
      />
    );
  }

  const bars = computed.cashFlows;
  const maxPv = Math.max(10, ...bars.map((b) => b.presentValue));
  const stage1SharePct = (1 - computed.terminalValueShare) * 100;
  const tvSharePct = computed.terminalValueShare * 100;

  return (
    <div>
      {/* Compact Stage-1 vs Terminal Value share bar */}
      <div className="mb-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Intrinsic value composition (${computed.intrinsicValue.toFixed(2)} vs market ${params.marketPrice.toFixed(2)})
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Stage-1 {stage1SharePct.toFixed(1)}% · Terminal {tvSharePct.toFixed(1)}%
          </span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-[4px] bg-[var(--bg-raised)]">
          <div
            className="h-full bg-[var(--accent-primary)] transition-[width] duration-200"
            style={{ width: `${Math.max(0, Math.min(100, stage1SharePct))}%` }}
          />
          <div
            className="h-full bg-[var(--series-secondary)] transition-[width] duration-200"
            style={{ width: `${Math.max(0, Math.min(100, tvSharePct))}%` }}
          />
        </div>
      </div>

      <PlotFrame
        title="Discounted cash flow present value breakdown by year and terminal value"
        height={Math.max(270, height - 64)}
        margin={{ top: 24, right: 20, bottom: 62, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.28,
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxPv * 1.24],
            range: [innerHeight, 0],
            nice: true,
          });

          const barBoxes: CalloutBox[] = [];
          const calloutRequests: CalloutRequest[] = [];

          for (const bar of bars) {
            const bx = xScale(bar.label) ?? 0;
            const bw = xScale.bandwidth();
            const by = yScale(bar.presentValue);
            const bh = Math.max(0, innerHeight - by);
            const isTerminal = bar.kind === 'terminal';

            barBoxes.push({ x: bx, y: by, width: bw, height: bh });

            if (!isCompact || isTerminal || bars.length <= 6) {
              calloutRequests.push({
                id: bar.label,
                target: { x: bx + bw / 2, y: by },
                lines: [
                  {
                    text: `$${bar.presentValue.toFixed(1)}`,
                    fill: isTerminal ? 'var(--series-secondary)' : 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['above', 'below'],
                priority: isTerminal ? 10 : 1,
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
            return {
              ...c,
              showLeader: displaced,
            };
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

              {bars.map((bar, idx) => {
                const rect = barBoxes[idx];
                if (!rect) return null;
                const isTerminal = bar.kind === 'terminal';

                return (
                  <rect
                    key={bar.label}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={4}
                    fill={isTerminal ? 'var(--series-secondary)' : 'var(--accent-primary)'}
                    fillOpacity={isTerminal ? 0.92 : 0.85}
                  />
                );
              })}

              {/* Collision-free value pills rendered above bars */}
              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(0)}`}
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
                label="Present value contribution ($ per share)"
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

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Stage-1 discounted dividends
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Discounted terminal value (PV of TVₙ)
        </span>
      </div>
    </div>
  );
}
