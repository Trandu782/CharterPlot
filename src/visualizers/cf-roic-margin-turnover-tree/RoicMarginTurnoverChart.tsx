'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { Line, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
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
  ROIC_LIMITS,
  type RoicCurvePoint,
  type RoicMarginTurnoverOutput,
  type RoicMarginTurnoverParams,
} from '@/math/corporate-finance/roic-margin-turnover';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function fmtAmount(val: number): string {
  if (!Number.isFinite(val)) return '—';
  return val.toLocaleString('en-US', {
    maximumFractionDigits: val % 1 === 0 ? 0 : 1,
  });
}

function fmtSignedBps(bps: number): string {
  if (!Number.isFinite(bps)) return '—';
  const sign = bps > 0 ? '+' : '';
  return `${sign}${bps.toFixed(0)} bps`;
}

function buildCreationPath(
  curve: RoicCurvePoint[],
  xScale: (x: number) => number,
  yScale: (y: number) => number,
  xMax: number,
  yMax: number,
): string {
  if (curve.length < 2) return '';
  const first = curve[0]!;
  const last = curve[curve.length - 1]!;
  const segs: string[] = [
    `M ${xScale(first.turnover)} ${yScale(yMax)}`,
    ...curve.map((pt) => `L ${xScale(pt.turnover)} ${yScale(pt.margin)}`),
    `L ${xScale(xMax)} ${yScale(last.margin)}`,
    `L ${xScale(xMax)} ${yScale(yMax)}`,
    'Z',
  ];
  return segs.join(' ');
}

function buildDestructionPath(
  curve: RoicCurvePoint[],
  xScale: (x: number) => number,
  yScale: (y: number) => number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
): string {
  if (curve.length < 2) {
    return [
      `M ${xScale(xMin)} ${yScale(yMin)}`,
      `L ${xScale(xMin)} ${yScale(yMax)}`,
      `L ${xScale(xMax)} ${yScale(yMax)}`,
      `L ${xScale(xMax)} ${yScale(yMin)}`,
      'Z',
    ].join(' ');
  }
  const first = curve[0]!;
  const last = curve[curve.length - 1]!;
  return [
    `M ${xScale(xMin)} ${yScale(yMin)}`,
    `L ${xScale(xMin)} ${yScale(yMax)}`,
    `L ${xScale(first.turnover)} ${yScale(yMax)}`,
    ...curve.map((pt) => `L ${xScale(pt.turnover)} ${yScale(pt.margin)}`),
    `L ${xScale(xMax)} ${yScale(last.margin)}`,
    `L ${xScale(xMax)} ${yScale(yMin)}`,
    'Z',
  ].join(' ');
}

export function RoicMarginTurnoverChart({
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<RoicMarginTurnoverParams, RoicMarginTurnoverOutput>) {
  const activeColor = computed.createsValue
    ? 'var(--semantic-positive)'
    : 'var(--semantic-negative)';

  const secondaryIsoCurves = useMemo(
    () =>
      computed.isoCurves.filter(
        (curve) =>
          curve.points.length >= 2 &&
          Math.abs(curve.roic - computed.hurdleRate) > 0.0025,
      ),
    [computed.isoCurves, computed.hurdleRate],
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.valueSpreadGrid}
        xLabel="Capital turnover (Sales / Avg IC)"
        yLabel="After-tax operating margin (NOPAT / Sales)"
        formatX={(x) => `${x.toFixed(1)}x`}
        formatY={(y) => `${Math.round(y * 100)}%`}
        formatValue={(v) => {
          const sign = v > 0 ? '+' : '';
          return `${sign}${(v * 100).toFixed(2)}%`;
        }}
        formatLegendValue={(v) => {
          const sign = v > 0 ? '+' : '';
          return `${sign}${(v * 100).toFixed(0)}%`;
        }}
        xShortLabel="Turn"
        yShortLabel="Margin"
        valuePrefix="ROIC − r: "
        currentX={computed.capitalTurnover}
        currentY={computed.afterTaxMargin}
        onSelectPoint={(turnover, margin) => {
          const nextSales = clamp(
            Math.round((turnover * computed.averageIC) / 500) * 500,
            ROIC_LIMITS.minSales,
            ROIC_LIMITS.maxSales,
          );
          const nextNopat = margin * nextSales;
          const nextOp = clamp(
            Math.round(nextNopat / Math.max(0.01, 1 - computed.taxRate)),
            ROIC_LIMITS.minOperatingProfit,
            ROIC_LIMITS.maxOperatingProfit,
          );
          onChangeParams({ sales: nextSales, operatingProfit: nextOp });
        }}
        footnote={`Current spread ${fmtSignedBps(computed.valueSpreadBps)} (ROIC ${(computed.roic * 100).toFixed(2)}% vs r ${(computed.hurdleRate * 100).toFixed(1)}%) · Click cell to update`}
        ariaLabel="Value spread heatmap of ROIC minus hurdle rate across capital turnover and after-tax operating margin"
        height={height}
      />
    );
  }

  return (
    <div>
      <PlotFrame
        title="Iso-ROIC hyperbola plot comparing capital turnover against after-tax operating margin"
        height={height <= 260 ? Math.max(185, height - 16) : Math.max(300, height - 42)}
        margin={{ top: 22, right: 26, bottom: 52, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [computed.xMin, computed.xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [computed.yMin, computed.yMax],
            range: [innerHeight, 0],
          });

          const creationPath = buildCreationPath(
            computed.hurdleCurve,
            xScale,
            yScale,
            computed.xMax,
            computed.yMax,
          );
          const destructionPath = buildDestructionPath(
            computed.hurdleCurve,
            xScale,
            yScale,
            computed.xMin,
            computed.xMax,
            computed.yMin,
            computed.yMax,
          );

          const firmX = xScale(clamp(computed.capitalTurnover, computed.xMin, computed.xMax));
          const firmY = yScale(clamp(computed.afterTaxMargin, computed.yMin, computed.yMax));

          const visibleArchetypes = computed.archetypes.filter(
            (a) =>
              a.turnover >= computed.xMin &&
              a.turnover <= computed.xMax &&
              a.margin >= computed.yMin &&
              a.margin <= computed.yMax,
          );

          const avoidPoints: CalloutPoint[] = [
            { x: firmX, y: firmY },
            ...visibleArchetypes.map((a) => ({
              x: xScale(a.turnover),
              y: yScale(a.margin),
            })),
          ];

          const curveSamples: CalloutPoint[] = computed.hurdleCurve
            .filter((_, idx) => idx % 4 === 0)
            .map((pt) => ({
              x: xScale(pt.turnover),
              y: yScale(pt.margin),
            }));

          const calloutRequests: CalloutRequest[] = [];
          if (!isCompact) {
            calloutRequests.push({
              id: 'active-firm',
              target: { x: firmX, y: firmY },
              lines: [
                {
                  text: `ROIC ${(computed.roic * 100).toFixed(2)}% (${fmtSignedBps(computed.valueSpreadBps)})`,
                  fill: activeColor,
                },
                {
                  text: `${(computed.afterTaxMargin * 100).toFixed(1)}% × ${computed.capitalTurnover.toFixed(2)}x`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-right', 'right', 'above', 'bottom-right'],
              priority: 4,
              stroke: activeColor,
            });
          }

          const callouts =
            calloutRequests.length > 0
              ? resolveCalloutLayout({
                  requests: calloutRequests,
                  avoidPoints,
                  curveSamples,
                  innerWidth,
                  innerHeight,
                })
              : [];

          const archetypeLabelOffsets: Record<string, { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = {
            'discount-retailer': { dx: 0, dy: -9, anchor: 'middle' },
            'industrial-mfg': { dx: 7, dy: 4, anchor: 'start' },
            'luxury-software': { dx: 7, dy: 3, anchor: 'start' },
            'regulated-utility': { dx: 7, dy: 4, anchor: 'start' },
          };

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Shaded regime regions: Value Creation (above) vs Value Destruction (below) */}
              <path
                d={destructionPath}
                fill="var(--semantic-negative-soft)"
                fillOpacity={0.55}
              />
              {creationPath && (
                <path
                  d={creationPath}
                  fill="var(--semantic-positive-soft)"
                  fillOpacity={0.62}
                />
              )}

              <GridRows
                scale={yScale}
                width={innerWidth}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-hairline)"
                strokeDasharray="2 3"
              />
              <GridColumns
                scale={xScale}
                height={innerHeight}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-hairline)"
                strokeDasharray="2 3"
              />

              {/* Subtle regime labels inside plot corners */}
              {!isCompact && (
                <>
                  <text
                    x={innerWidth - 10}
                    y={18}
                    textAnchor="end"
                    fontSize={11}
                    fontFamily="var(--font-sans)"
                    fill="var(--semantic-positive)"
                    fillOpacity={0.88}
                  >
                    {`Value creation (ROIC > ${(computed.hurdleRate * 100).toFixed(1)}%)`}
                  </text>
                  <text
                    x={10}
                    y={innerHeight - 10}
                    textAnchor="start"
                    fontSize={11}
                    fontFamily="var(--font-sans)"
                    fill="var(--semantic-negative)"
                    fillOpacity={0.88}
                  >
                    {`Value destruction (ROIC < ${(computed.hurdleRate * 100).toFixed(1)}%)`}
                  </text>
                </>
              )}

              {/* Dashed iso-ROIC reference hyperbolas */}
              {secondaryIsoCurves.map((curve) => {
                // Place labels cleanly in a vertical band around turnover ~2.1x-2.5x,
                // well clear of the archetypes and right-edge crowding.
                const targetX = Math.min(
                  computed.xMax * 0.78,
                  Math.max(computed.xMax * 0.44, 2.15 + (0.2 - curve.roic) * 2.2),
                );
                let labelPt = curve.points[curve.points.length - 1];
                let bestDist = Number.POSITIVE_INFINITY;
                for (const pt of curve.points) {
                  const d = Math.abs(pt.turnover - targetX);
                  if (d < bestDist) {
                    bestDist = d;
                    labelPt = pt;
                  }
                }
                const lx = labelPt ? xScale(labelPt.turnover) : 0;
                const ly = labelPt ? yScale(labelPt.margin) : 0;
                return (
                  <g key={curve.label}>
                    <LinePath
                      data={curve.points}
                      x={(d) => xScale(d.turnover)}
                      y={(d) => yScale(d.margin)}
                      stroke="var(--text-muted)"
                      strokeOpacity={0.48}
                      strokeWidth={1.15}
                      strokeDasharray="4 4"
                      fill="none"
                    />
                    {!isCompact && labelPt && (
                      <g pointerEvents="none">
                        <rect
                          x={lx - 15}
                          y={ly - 7}
                          width={30}
                          height={14}
                          rx={3}
                          fill="var(--bg-surface)"
                          fillOpacity={0.9}
                        />
                        <text
                          x={lx}
                          y={ly + 3.5}
                          textAnchor="middle"
                          fontSize={10}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-muted)"
                        >
                          {curve.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Bold active hurdle frontier (ROIC = r) */}
              {computed.hurdleCurve.length >= 2 && (
                <LinePath
                  data={computed.hurdleCurve}
                  x={(d) => xScale(d.turnover)}
                  y={(d) => yScale(d.margin)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  fill="none"
                />
              )}

              {/* Archetypal business-model markers */}
              {visibleArchetypes.map((arch) => {
                const cx = xScale(arch.turnover);
                const cy = yScale(arch.margin);
                const offset = archetypeLabelOffsets[arch.id] ?? {
                  dx: 7,
                  dy: 4,
                  anchor: 'start' as const,
                };
                return (
                  <g key={arch.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill="var(--bg-surface)"
                      stroke="var(--text-secondary)"
                      strokeWidth={1.5}
                    />
                    {!isCompact && (
                      <text
                        x={cx + offset.dx}
                        y={cy + offset.dy}
                        textAnchor={offset.anchor}
                        fontSize={10}
                        fontFamily="var(--font-sans)"
                        fill="var(--text-secondary)"
                      >
                        {`${arch.label} (${(arch.roic * 100).toFixed(1)}%)`}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Dashed drop lines from active firm marker to both axes */}
              <Line
                from={{ x: firmX, y: firmY }}
                to={{ x: firmX, y: innerHeight }}
                stroke={activeColor}
                strokeOpacity={0.55}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <Line
                from={{ x: 0, y: firmY }}
                to={{ x: firmX, y: firmY }}
                stroke={activeColor}
                strokeOpacity={0.55}
                strokeWidth={1}
                strokeDasharray="3 3"
              />

              {/* Active firm marker */}
              <circle
                cx={firmX}
                cy={firmY}
                r={6}
                fill={activeColor}
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {!isCompact && callouts.length > 0 && (
                <ChartCalloutLayer callouts={callouts} />
              )}

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-hairline)"
                tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                  dy: '0.25em',
                })}
                label={isCompact ? 'Capital turnover' : 'Capital turnover (Sales / Average IC)'}
                labelOffset={32}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-hairline)"
                tickFormat={(v) => `${Math.round(Number(v) * 100)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label={isCompact ? 'After-tax margin' : 'After-tax operating margin (NOPAT / Sales)'}
                labelOffset={44}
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

      {/* Compact Balance-Sheet Invested Capital vs Excluded Short-Term Liabilities strip */}
      <div className="mt-2.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-[var(--text-primary)]">
            Invested capital denominator (liabilities and equity view)
          </span>
          <span className="font-mono-num text-[var(--text-secondary)]">
            Avg IC = ({fmtAmount(computed.beginningIC)} + {fmtAmount(computed.endingIC)}) / 2 ={' '}
            {fmtAmount(computed.averageIC)}
          </span>
        </div>
        <div className="mt-1.5 flex overflow-hidden rounded-[4px] border border-[var(--border-hairline)] text-[11px]">
          <div
            className="flex flex-1 items-center justify-between gap-2 border-r border-dashed border-[var(--border-strong)] bg-[var(--bg-raised)] px-2.5 py-1 text-[var(--text-muted)]"
            style={{ flexGrow: 1 }}
          >
            <span>Excluded</span>
            <span className="font-mono-num">Short-term liabilities</span>
          </div>
          <div
            className="flex items-center justify-between gap-2 bg-[var(--accent-soft)] px-2.5 py-1 text-[var(--accent-primary)]"
            style={{ flexGrow: 2 }}
          >
            <span className="font-medium">Invested capital</span>
            <span className="font-mono-num">LT liabilities + Equity</span>
          </div>
        </div>
      </div>

      {/* Quiet inline legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-[2.5px] w-4"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          />
          {`Hurdle frontier (ROIC = ${(computed.hurdleRate * 100).toFixed(1)}%)`}
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-0 w-4 border-t border-dashed"
            style={{ borderColor: 'var(--text-muted)' }}
          />
          Iso-ROIC contours (5%, 10%, 15%, 20%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--bg-surface)]"
            style={{ backgroundColor: activeColor }}
          />
          Active firm
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full border border-[var(--text-secondary)] bg-[var(--bg-surface)]" />
          Business-model archetypes
        </span>
      </div>
    </div>
  );
}
