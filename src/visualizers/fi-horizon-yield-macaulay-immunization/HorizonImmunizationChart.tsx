'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  computeHorizonYieldGrid,
  type HorizonImmunizationAnalytics,
  type HorizonImmunizationParams,
} from '@/math/fixed-income/horizon-immunization';

function formatSignedCurrency(val: number): string {
  const sign = val > 0.005 ? '+' : val < -0.005 ? '-' : '';
  return `${sign}$${Math.abs(val).toFixed(2)}`;
}

export function HorizonImmunizationChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<HorizonImmunizationParams, HorizonImmunizationAnalytics>) {
  const heatmapGrid = useMemo(
    () => (viewMode === 'heatmap-2d' ? computeHorizonYieldGrid(params, 41) : null),
    [viewMode, params],
  );

  if (viewMode === 'heatmap-2d' && heatmapGrid) {
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Investment horizon H (years)"
        yLabel="Immediate yield shock Δy (bps)"
        xShortLabel="H"
        yShortLabel="Δy"
        formatX={(x) => `${Math.round(x)}Y`}
        formatY={(y) => `${y > 0 ? '+' : ''}${Math.round(y)}`}
        formatValue={(v) => `${(v * 100).toFixed(2)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(1)}%`}
        currentX={computed.horizonYears}
        currentY={computed.yieldShockBps}
        ariaLabel="Realized horizon yield heatmap across investment horizon and yield shock"
        footnote={`Immunized band near MacDur = ${computed.macDurCashflow.toFixed(2)} yrs (constant color across Δy)`}
        onSelectPoint={(x, y) =>
          onChangeParams({
            horizonYears: Math.min(
              computed.maturityYears,
              Math.max(1, Math.round(x)),
            ),
            yieldShockBps: Math.round(y / 25) * 25,
          })
        }
        height={height}
      />
    );
  }

  const points = computed.curvePoints;
  const xMin = 1;
  const xMax = Math.max(2, computed.maturityYears);
  const fanBps = Math.max(Math.abs(computed.yieldShockBps), 50);

  const allYields = points.flatMap((p) => [p.yieldDown, p.yieldBase, p.yieldUp]);
  const rawMinY = Math.min(...allYields);
  const rawMaxY = Math.max(...allYields);
  const yPad = Math.max(0.004, (rawMaxY - rawMinY) * 0.16);
  const yMin = rawMinY - yPad;
  const yMax = rawMaxY + yPad;

  const activePoint =
    points.find((p) => p.horizonYears === computed.horizonYears) ??
    points[points.length - 1];

  // Compact decomposition bar scale (capital gain/loss vs reinvestment gain/loss vs net)
  const decompMax = Math.max(
    1,
    Math.abs(computed.capitalGainLoss),
    Math.abs(computed.reinvestmentGainLoss),
    Math.abs(computed.netDollarImpact),
  );
  const decompRows = [
    {
      label: 'Capital gain/loss on sale',
      value: computed.capitalGainLoss,
      color:
        computed.capitalGainLoss >= 0
          ? 'var(--semantic-positive)'
          : 'var(--semantic-negative)',
    },
    {
      label: 'Reinvestment gain/loss',
      value: computed.reinvestmentGainLoss,
      color:
        computed.reinvestmentGainLoss >= 0
          ? 'var(--semantic-positive)'
          : 'var(--semantic-negative)',
    },
    {
      label: 'Net dollar offset',
      value: computed.netDollarImpact,
      color: 'var(--accent-primary)',
    },
  ];

  return (
    <div className="space-y-3">
      <PlotFrame
        title="Realized horizon yield fan pinching at Macaulay duration"
        height={height}
        margin={{ top: 26, right: 24, bottom: 64, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const macDurClamped = Math.min(xMax, Math.max(xMin, computed.macDurCashflow));
          const macDurX = xScale(macDurClamped);
          const horizonX = xScale(computed.horizonYears);
          const activeY = yScale(computed.activeShock.realizedHorizonYield);
          const baseY = yScale(computed.initialYtm);

          const requests: CalloutRequest[] = [
            {
              id: 'active-horizon',
              target: { x: horizonX, y: activeY },
              priority: 2,
              preferredPlacements: ['top-right', 'bottom-right', 'top-left', 'bottom-left'],
              lines: [
                {
                  text: `H=${computed.horizonYears}Y · ${(computed.activeShock.realizedHorizonYield * 100).toFixed(2)}%`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Gap ${computed.durationGap >= 0 ? '+' : ''}${computed.durationGap.toFixed(2)} yrs`,
                  fill:
                    computed.riskRegime === 'immunized'
                      ? 'var(--semantic-positive)'
                      : 'var(--text-secondary)',
                },
              ],
            },
            {
              id: 'macdur-pinch',
              target: { x: macDurX, y: baseY },
              priority: 1,
              preferredPlacements: ['above', 'below', 'top-left', 'top-right'],
              lines: [
                {
                  text: `MacDur ${computed.macDurCashflow.toFixed(2)}Y`,
                  fill: 'var(--accent-primary)',
                },
              ],
            },
          ];

          const avoidPoints: CalloutPoint[] = [
            { x: horizonX, y: activeY },
            { x: macDurX, y: baseY },
          ];
          const curveSamples: CalloutPoint[] = points
            .filter((_, idx) => idx % Math.max(1, Math.floor(points.length / 12)) === 0)
            .flatMap((p) => [
              { x: xScale(p.horizonYears), y: yScale(p.yieldUp) },
              { x: xScale(p.horizonYears), y: yScale(p.yieldDown) },
            ]);

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Shaded regime panels left/right of Macaulay duration */}
              <rect
                x={0}
                y={0}
                width={Math.max(0, macDurX)}
                height={innerHeight}
                fill="var(--series-secondary)"
                fillOpacity={0.07}
              />
              <rect
                x={Math.max(0, macDurX)}
                y={0}
                width={Math.max(0, innerWidth - macDurX)}
                height={innerHeight}
                fill="var(--semantic-positive)"
                fillOpacity={0.07}
              />

              {/* Subtle regime labels at top of chart */}
              {!isCompact && macDurX > 110 && (
                <text
                  x={10}
                  y={16}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-muted)"
                >
                  Price-risk dominated (Gap &gt; 0)
                </text>
              )}
              {!isCompact && innerWidth - macDurX > 140 && (
                <text
                  x={innerWidth - 10}
                  y={16}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  textAnchor="end"
                  fill="var(--text-muted)"
                >
                  Reinvestment-risk dominated (Gap &lt; 0)
                </text>
              )}

              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Vertical MacDur immunization line */}
              <line
                x1={macDurX}
                x2={macDurX}
                y1={0}
                y2={innerHeight}
                stroke="var(--accent-primary)"
                strokeWidth={1.6}
                strokeDasharray="5,4"
              />

              {/* Baseline (Δy = 0) flat initial YTM line */}
              <LinePath
                data={points}
                x={(d) => xScale(d.horizonYears)}
                y={(d) => yScale(d.yieldBase)}
                stroke="var(--text-muted)"
                strokeWidth={1.4}
                strokeDasharray="3,3"
              />

              {/* -Δy fan curve */}
              <LinePath
                data={points}
                x={(d) => xScale(d.horizonYears)}
                y={(d) => yScale(d.yieldDown)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2.2}
              />

              {/* +Δy fan curve */}
              <LinePath
                data={points}
                x={(d) => xScale(d.horizonYears)}
                y={(d) => yScale(d.yieldUp)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.2}
              />

              {/* Selected horizon guide */}
              <line
                x1={horizonX}
                x2={horizonX}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1}
                strokeDasharray="2,2"
              />

              {/* Markers on selected horizon H */}
              {activePoint && (
                <g>
                  <circle
                    cx={horizonX}
                    cy={yScale(activePoint.yieldUp)}
                    r={3.5}
                    fill="var(--bg-surface)"
                    stroke="var(--accent-primary)"
                    strokeWidth={1.8}
                  />
                  <circle
                    cx={horizonX}
                    cy={yScale(activePoint.yieldDown)}
                    r={3.5}
                    fill="var(--bg-surface)"
                    stroke="var(--series-secondary)"
                    strokeWidth={1.8}
                  />
                </g>
              )}

              {/* Active shocked horizon marker */}
              <circle
                cx={horizonX}
                cy={activeY}
                r={5.5}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(2)}%`}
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
                numTicks={isCompact ? 4 : Math.min(10, xMax)}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Math.round(Number(v))}Y`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Investment horizon (H, years)"
                labelOffset={30}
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

      {/* Compact capital-gain vs reinvestment-gain decomposition bar strip for selected H */}
      <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <span>
            Dollar offset at H = {computed.horizonYears}Y ({computed.yieldShockBps >= 0 ? '+' : ''}
            {computed.yieldShockBps.toFixed(0)} bps shock vs base y₀)
          </span>
          <span className="font-mono-num text-[var(--text-muted)]">
            Sale ${computed.activeShock.salePrice.toFixed(2)} · Reinv coupons $
            {computed.activeShock.fvCoupons.toFixed(2)}
          </span>
        </div>
        <div className="space-y-1.5">
          {decompRows.map((row) => {
            const pct = Math.min(50, (Math.abs(row.value) / decompMax) * 48);
            const isPositive = row.value >= 0;
            return (
              <div
                key={row.label}
                className="grid grid-cols-[150px_1fr_72px] items-center gap-2.5 text-[11px]"
              >
                <span className="truncate text-[var(--text-secondary)]">{row.label}</span>
                <div className="relative h-2.5 w-full rounded-[2px] bg-[var(--border-hairline)]/60">
                  <div className="absolute left-1/2 top-0 h-full w-px bg-[var(--border-strong)]" />
                  <div
                    className="absolute top-0 h-full rounded-[2px]"
                    style={{
                      left: isPositive ? '50%' : `${50 - pct}%`,
                      width: `${pct}%`,
                      backgroundColor: row.color,
                      opacity: row.label === 'Net dollar offset' ? 0.95 : 0.72,
                    }}
                  />
                </div>
                <span className="text-right font-mono-num text-[var(--text-primary)]">
                  {formatSignedCurrency(row.value)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quiet inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          +{fanBps.toFixed(0)} bps shock
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--series-secondary)]" />
          -{fanBps.toFixed(0)} bps shock
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--text-muted)]" />
          Baseline y₀ ({(computed.initialYtm * 100).toFixed(2)}%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--accent-primary)]" />
          MacDur ({computed.macDurCashflow.toFixed(2)}Y)
        </span>
      </div>
    </div>
  );
}
