'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  ReturnMomentsParams,
  ReturnMomentsResult,
} from '@/math/quant/return-moments';

function fmtPct(v: number, digits = 1): string {
  return Number.isFinite(v) ? `${(v * 100).toFixed(digits)}%` : '—';
}

export function ReturnMomentsChart({
  computed,
  height = 410,
}: VisualizerChartProps<ReturnMomentsParams, ReturnMomentsResult>) {
  const {
    stats,
    returns,
    shockIndex,
    bins,
    densityCurve,
    xMin,
    xMax,
    maxDensity,
    targetReturn,
  } = computed;

  const downsideCurve = densityCurve.filter((p) => p.x <= targetReturn);
  if (
    downsideCurve.length > 0 &&
    downsideCurve[downsideCurve.length - 1]!.x < targetReturn
  ) {
    const rightIdx = densityCurve.findIndex((p) => p.x > targetReturn);
    if (rightIdx > 0) {
      const p0 = densityCurve[rightIdx - 1]!;
      const p1 = densityCurve[rightIdx]!;
      const t = (targetReturn - p0.x) / Math.max(1e-9, p1.x - p0.x);
      downsideCurve.push({
        x: targetReturn,
        normalDensity: p0.normalDensity + t * (p1.normalDensity - p0.normalDensity),
        shapedDensity: p0.shapedDensity + t * (p1.shapedDensity - p0.shapedDensity),
      });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <PlotFrame
        title="Return histogram, Tukey boxplot with outlier fences, and skewed leptokurtic density overlay"
        height={height}
        margin={{ top: 22, right: 24, bottom: 56, left: 54 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const stripHeight = isCompact ? 54 : 66;
          const stripGap = isCompact ? 12 : 16;
          const plotTop = stripHeight + stripGap;
          const plotHeight = Math.max(120, innerHeight - plotTop);

          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });

          const yScale = scaleLinear<number>({
            domain: [0, maxDensity],
            range: [plotHeight, 0],
            nice: false,
          });

          const boxCenterY = Math.round(stripHeight * 0.42);
          const boxHalfH = isCompact ? 9 : 11;

          // Whiskers clamp to observations inside the Tukey fences
          const inliers = returns.filter(
            (r) => r >= stats.lowerFence && r <= stats.upperFence,
          );
          const whiskerLow = inliers.length > 0 ? Math.min(...inliers) : stats.min;
          const whiskerHigh = inliers.length > 0 ? Math.max(...inliers) : stats.max;

          const meanX = xScale(stats.mean);
          const medianX = xScale(stats.median);
          const targetX = xScale(targetReturn);
          const lowFenceX = Math.max(0, xScale(stats.lowerFence));
          const highFenceX = Math.min(innerWidth, xScale(stats.upperFence));

          // Callouts for Mean, Median, and Target B on the main density plot
          const requests: CalloutRequest[] = [
            {
              id: 'target-b',
              target: { x: targetX, y: plotHeight * 0.22 },
              lines: [
                { text: `B = ${fmtPct(targetReturn, 1)}`, fill: 'var(--semantic-negative)' },
                { text: `s_T = ${fmtPct(stats.targetDownsideDeviation, 2)}`, fill: 'var(--text-secondary)' },
              ],
              preferredPlacements: ['top-left', 'left', 'bottom-left'],
              stroke: 'var(--semantic-negative)',
              priority: 3,
            },
            {
              id: 'mean-marker',
              target: { x: meanX, y: plotHeight * 0.14 },
              lines: [
                { text: `Mean ${fmtPct(stats.mean, 2)}`, fill: 'var(--series-secondary)' },
              ],
              preferredPlacements: ['top-right', 'right', 'above'],
              stroke: 'var(--series-secondary)',
              priority: 2,
            },
            {
              id: 'median-marker',
              target: { x: medianX, y: plotHeight * 0.34 },
              lines: [
                { text: `Median ${fmtPct(stats.median, 2)}`, fill: 'var(--semantic-positive)' },
              ],
              preferredPlacements: ['right', 'top-right', 'bottom-right'],
              stroke: 'var(--semantic-positive)',
              priority: 1,
            },
          ];

          const curveSamples = densityCurve
            .filter((_, i) => i % 4 === 0)
            .map((p) => ({ x: xScale(p.x), y: yScale(p.shapedDensity) }));

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests,
                curveSamples,
                innerWidth,
                innerHeight: plotHeight,
                edgePad: 6,
                boxMargin: 6,
              });

          return (
            <Group left={margin.left} top={margin.top}>
              {/* --- TOP STRIP: Tukey Box-and-Whisker + Observation Dots --- */}
              <Group>
                <rect
                  x={0}
                  y={0}
                  width={innerWidth}
                  height={stripHeight}
                  rx={6}
                  fill="var(--bg-raised)"
                  fillOpacity={0.45}
                  stroke="var(--border-hairline)"
                  strokeWidth={1}
                />

                {/* Tukey fence lines */}
                {stats.lowerFence >= xMin && (
                  <line
                    x1={lowFenceX}
                    x2={lowFenceX}
                    y1={4}
                    y2={stripHeight - 4}
                    stroke="var(--semantic-negative)"
                    strokeWidth={1}
                    strokeDasharray="3,3"
                    strokeOpacity={0.75}
                  />
                )}
                {stats.upperFence <= xMax && (
                  <line
                    x1={highFenceX}
                    x2={highFenceX}
                    y1={4}
                    y2={stripHeight - 4}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="3,3"
                  />
                )}

                {/* Whisker line */}
                <line
                  x1={xScale(whiskerLow)}
                  x2={xScale(whiskerHigh)}
                  y1={boxCenterY}
                  y2={boxCenterY}
                  stroke="var(--text-secondary)"
                  strokeWidth={1.5}
                />
                <line
                  x1={xScale(whiskerLow)}
                  x2={xScale(whiskerLow)}
                  y1={boxCenterY - boxHalfH * 0.55}
                  y2={boxCenterY + boxHalfH * 0.55}
                  stroke="var(--text-secondary)"
                  strokeWidth={1.5}
                />
                <line
                  x1={xScale(whiskerHigh)}
                  x2={xScale(whiskerHigh)}
                  y1={boxCenterY - boxHalfH * 0.55}
                  y2={boxCenterY + boxHalfH * 0.55}
                  stroke="var(--text-secondary)"
                  strokeWidth={1.5}
                />

                {/* IQR Box */}
                <rect
                  x={xScale(stats.q1)}
                  y={boxCenterY - boxHalfH}
                  width={Math.max(2, xScale(stats.q3) - xScale(stats.q1))}
                  height={boxHalfH * 2}
                  rx={3}
                  fill="var(--accent-soft)"
                  stroke="var(--accent-primary)"
                  strokeWidth={1.5}
                />

                {/* Median line inside box */}
                <line
                  x1={medianX}
                  x2={medianX}
                  y1={boxCenterY - boxHalfH}
                  y2={boxCenterY + boxHalfH}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2.5}
                />

                {/* Mean diamond inside strip */}
                <polygon
                  points={`${meanX},${boxCenterY - 5} ${meanX + 5},${boxCenterY} ${meanX},${boxCenterY + 5} ${meanX - 5},${boxCenterY}`}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1}
                />

                {/* Individual return observation dots below boxplot */}
                {returns.map((r, idx) => {
                  const isShock = idx === shockIndex;
                  const isOutlier = r < stats.lowerFence || r > stats.upperFence;
                  const dotY = stripHeight - 10 - (idx % 2) * 5;
                  return (
                    <circle
                      key={idx}
                      cx={xScale(r)}
                      cy={dotY}
                      r={isShock ? 4.5 : 3}
                      fill={
                        isOutlier || isShock
                          ? 'var(--semantic-negative)'
                          : r <= targetReturn
                            ? 'var(--series-secondary)'
                            : 'var(--accent-primary)'
                      }
                      fillOpacity={isShock ? 1 : 0.72}
                      stroke={isShock ? 'var(--bg-surface)' : 'none'}
                      strokeWidth={isShock ? 1.5 : 0}
                    />
                  );
                })}

                {!isCompact && (
                  <text
                    x={10}
                    y={14}
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Tukey boxplot &amp; fences (Q1 − 1.5·IQR, Q3 + 1.5·IQR)
                  </text>
                )}
              </Group>

              {/* --- MAIN PLOT: Histogram + Downside Area + Density Overlay --- */}
              <Group top={plotTop}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  numTicks={isCompact ? 3 : 4}
                  stroke="var(--border-hairline)"
                />

                {/* Histogram bars */}
                {bins.map((bin, idx) => {
                  const barX = xScale(bin.x0);
                  const barW = Math.max(1, xScale(bin.x1) - xScale(bin.x0) - 2);
                  const barY = yScale(bin.density);
                  const barH = Math.max(0, plotHeight - barY);
                  return (
                    <Bar
                      key={idx}
                      x={barX + 1}
                      y={barY}
                      width={barW}
                      height={barH}
                      rx={2}
                      fill={
                        bin.belowTarget
                          ? 'var(--semantic-negative-soft)'
                          : 'var(--accent-soft)'
                      }
                      stroke={
                        bin.belowTarget
                          ? 'var(--semantic-negative)'
                          : 'var(--accent-primary)'
                      }
                      strokeOpacity={0.35}
                      strokeWidth={1}
                    />
                  );
                })}

                {/* Shaded downside tail below target B under the shaped density */}
                {downsideCurve.length > 1 && (
                  <AreaClosed
                    data={downsideCurve}
                    x={(d) => xScale(d.x)}
                    y={(d) => yScale(d.shapedDensity)}
                    yScale={yScale}
                    curve={curveMonotoneX}
                    fill="var(--semantic-negative)"
                    fillOpacity={0.14}
                  />
                )}

                {/* Normal baseline curve */}
                <LinePath
                  data={densityCurve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.normalDensity)}
                  curve={curveMonotoneX}
                  stroke="var(--text-muted)"
                  strokeWidth={1.6}
                  strokeDasharray="5,4"
                />

                {/* Skewed / Leptokurtic overlay curve */}
                <LinePath
                  data={densityCurve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.shapedDensity)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />

                {/* Vertical reference lines: Target B, Mean, Median */}
                <line
                  x1={targetX}
                  x2={targetX}
                  y1={0}
                  y2={plotHeight}
                  stroke="var(--semantic-negative)"
                  strokeWidth={1.6}
                  strokeDasharray="4,3"
                />
                <line
                  x1={meanX}
                  x2={meanX}
                  y1={0}
                  y2={plotHeight}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.6}
                />
                <line
                  x1={medianX}
                  x2={medianX}
                  y1={0}
                  y2={plotHeight}
                  stroke="var(--semantic-positive)"
                  strokeWidth={1.6}
                  strokeDasharray="2,2"
                />

                <ChartCalloutLayer callouts={callouts} />

                <AxisBottom
                  top={plotHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 7}
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Period return (%)"
                  labelOffset={28}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 3 : 4}
                  tickFormat={(v) => Number(v).toFixed(1)}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Density"
                  labelOffset={38}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend matching plot strokes/fills */}
      <div
        className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-xs"
        style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-4"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          />
          Skewed / fat-tail overlay
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0 w-4 border-t border-dashed"
            style={{ borderColor: 'var(--text-muted)' }}
          />
          Normal baseline
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-0.5"
            style={{ backgroundColor: 'var(--series-secondary)' }}
          />
          Mean
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-0.5 border-l border-dotted"
            style={{ borderColor: 'var(--semantic-positive)' }}
          />
          Median
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm border"
            style={{
              backgroundColor: 'var(--semantic-negative-soft)',
              borderColor: 'var(--semantic-negative)',
            }}
          />
          Downside shortfall (X ≤ B)
        </span>
      </div>
    </div>
  );
}
