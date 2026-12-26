'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { Area, LinePath } from '@visx/shape';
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
import { useRegressionSseGrid } from '@/engine/use-surface-grid';
import type {
  SimpleLinearRegressionOutput,
  SimpleLinearRegressionParams,
} from '@/math/quant/simple-linear-regression';

function fmtAxis(value: number, span: number): string {
  if (!Number.isFinite(value)) return '—';
  if (span < 0.08) return value.toFixed(3);
  if (span < 0.6) return value.toFixed(2);
  if (span < 6) return value.toFixed(1);
  return value.toFixed(0);
}

function fmtShort(value: number, span: number): string {
  if (!Number.isFinite(value)) return '—';
  if (span < 0.25) return value.toFixed(3);
  if (span < 4) return value.toFixed(2);
  return value.toFixed(1);
}

export function SimpleLinearRegressionChart({
  params,
  computed,
  viewMode,
  height = 400,
}: VisualizerChartProps<SimpleLinearRegressionParams, SimpleLinearRegressionOutput>) {
  const { ols } = computed;
  const sseHeatmapGrid = useRegressionSseGrid(
    params,
    computed.sseHeatmapGrid,
    viewMode === 'heatmap-2d',
    35,
  );

  const b0Span = useMemo(() => {
    const first = sseHeatmapGrid.xValues[0] ?? 0;
    const last = sseHeatmapGrid.xValues[sseHeatmapGrid.xValues.length - 1] ?? 1;
    return Math.abs(last - first);
  }, [sseHeatmapGrid.xValues]);

  const b1Span = useMemo(() => {
    const first = sseHeatmapGrid.yValues[0] ?? 0;
    const last = sseHeatmapGrid.yValues[sseHeatmapGrid.yValues.length - 1] ?? 1;
    return Math.abs(last - first);
  }, [sseHeatmapGrid.yValues]);

  if (viewMode === 'heatmap-2d') {
    const minSse = sseHeatmapGrid.minVal;
    const sseSpan = sseHeatmapGrid.clampedMaxVal - minSse;
    return (
      <Heatmap2D
        grid={sseHeatmapGrid}
        xLabel="Intercept (b₀)"
        yLabel="Slope (b₁)"
        formatX={(x) => fmtAxis(x, b0Span)}
        formatY={(y) => fmtAxis(y, b1Span)}
        formatValue={(v) => (sseSpan < 0.5 ? v.toFixed(5) : v.toFixed(2))}
        formatLegendValue={(v) => (sseSpan < 0.5 ? v.toFixed(4) : v.toFixed(1))}
        xShortLabel="b₀"
        yShortLabel="b₁"
        valuePrefix="SSE "
        currentX={ols.b0}
        currentY={ols.b1}
        footnote={`Minimum SSE = ${sseSpan < 0.5 ? minSse.toFixed(5) : minSse.toFixed(2)} at OLS optimum (b̂₀ ${fmtShort(ols.b0, b0Span)}, b̂₁ ${fmtShort(ols.b1, b1Span)})`}
        ariaLabel="Sum of squared errors heatmap across intercept b0 and slope b1"
        height={height}
      />
    );
  }

  const ssrPct = ols.sst > 1e-12 ? (ols.ssr / ols.sst) * 100 : 0;
  const ssePct = Math.max(0, 100 - ssrPct);
  const xSpan = Math.max(1e-4, ols.xDomain[1] - ols.xDomain[0]);
  const ySpan = Math.max(1e-4, ols.yDomain[1] - ols.yDomain[0]);
  const mainHeight = Math.max(255, height - 118);
  const hasOutlierShift = Math.abs(params.outlierShift) > 1e-6;
  const residualAbsMax = Math.max(
    1e-4,
    ...ols.points.map((p) => Math.abs(p.residual)),
  );
  const isLogY = ols.functionalForm === 1 || ols.functionalForm === 3;
  const forecastInView =
    ols.forecastXT >= ols.xDomain[0] && ols.forecastXT <= ols.xDomain[1];

  return (
    <div>
      {/* Compact ANOVA SST = SSR + SSE variance decomposition bar */}
      <div className="mb-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            ANOVA split · {computed.datasetName}
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            SSR {fmtShort(ols.ssr, ols.sst)} ({ssrPct.toFixed(1)}%) · SSE{' '}
            {fmtShort(ols.sse, ols.sst)} ({ssePct.toFixed(1)}%) · df {ols.df}
          </span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-[4px] bg-[var(--bg-raised)]">
          <div
            className="h-full bg-[var(--accent-primary)] transition-[width] duration-200"
            style={{ width: `${Math.max(0, Math.min(100, ssrPct))}%` }}
          />
          <div
            className="h-full bg-[var(--series-secondary)] transition-[width] duration-200"
            style={{ width: `${Math.max(0, Math.min(100, ssePct))}%` }}
          />
        </div>
      </div>

      {/* Domain guard notice when log transforms drop non-positive rows */}
      {ols.droppedCount > 0 && (
        <div className="mb-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px] text-[var(--text-secondary)]">
          Excluded <span className="font-mono-num">{ols.droppedCount}</span> non-positive{' '}
          {ols.droppedCount === 1 ? 'observation' : 'observations'} required by the selected log transform ({ols.n} retained).
        </div>
      )}

      {/* Primary OLS scatter, residual stems, centroid, hyperbolic PI band & forecast pin */}
      <PlotFrame
        title="Simple linear regression scatter with OLS line, residuals, and prediction interval band"
        height={mainHeight}
        margin={{ top: 20, right: 20, bottom: 52, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: ols.xDomain,
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: ols.yDomain,
            range: [innerHeight, 0],
            nice: true,
          });

          const centroidX = xScale(ols.xBar);
          const centroidY = yScale(ols.yBar);
          const forecastX = xScale(ols.forecastXT);
          const forecastY = yScale(ols.yHatF);
          const piLoY = yScale(ols.piLower);
          const piHiY = yScale(ols.piUpper);

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'centroid',
              target: { x: centroidX, y: centroidY },
              lines: [
                {
                  text: `Centroid (${fmtShort(ols.xBar, xSpan)}, ${fmtShort(ols.yBar, ySpan)})`,
                  fill: 'var(--semantic-positive)',
                },
              ],
              preferredPlacements: ['top-left', 'bottom-right', 'above'],
              priority: 5,
              stroke: 'var(--semantic-positive)',
            },
          ];

          if (forecastInView) {
            const forecastLines = [
              {
                text: `Ŷ_f ${fmtShort(ols.yHatF, ySpan)}${
                  isLogY && ols.backTransformedYHatF !== null
                    ? ` (exp ${ols.backTransformedYHatF.toFixed(2)})`
                    : ''
                }`,
                fill: 'var(--text-primary)',
              },
              {
                text: `PI [${fmtShort(ols.piLower, ySpan)}, ${fmtShort(ols.piUpper, ySpan)}]`,
                fill: 'var(--series-secondary)',
              },
            ];
            calloutRequests.push({
              id: 'forecast',
              target: { x: forecastX, y: forecastY },
              lines: forecastLines,
              preferredPlacements: ['top-right', 'bottom-left', 'left', 'right'],
              priority: 10,
              stroke: 'var(--series-secondary)',
            });
          }

          const avoidPoints: CalloutPoint[] = [
            { x: centroidX, y: centroidY },
            ...(forecastInView ? [{ x: forecastX, y: forecastY }] : []),
          ];
          const curveSamples: CalloutPoint[] = ols.bandPoints
            .filter((_, idx) => idx % 5 === 0)
            .map((b) => ({ x: xScale(b.x), y: yScale(b.yHat) }));

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
            edgePad: 6,
          });

          const lineStart = { x: ols.xDomain[0], y: ols.b0 + ols.b1 * ols.xDomain[0] };
          const lineEnd = { x: ols.xDomain[1], y: ols.b0 + ols.b1 * ols.xDomain[1] };

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Hyperbolic prediction interval band */}
              {ols.valid && (
                <>
                  <Area
                    data={ols.bandPoints}
                    x={(d) => xScale(d.x)}
                    y0={(d) => yScale(d.lower)}
                    y1={(d) => yScale(d.upper)}
                    curve={curveMonotoneX}
                    fill="var(--accent-primary)"
                    fillOpacity={0.09}
                  />
                  <LinePath
                    data={ols.bandPoints}
                    x={(d) => xScale(d.x)}
                    y={(d) => yScale(d.upper)}
                    curve={curveMonotoneX}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.15}
                    strokeDasharray="4,3"
                    strokeOpacity={0.6}
                  />
                  <LinePath
                    data={ols.bandPoints}
                    x={(d) => xScale(d.x)}
                    y={(d) => yScale(d.lower)}
                    curve={curveMonotoneX}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.15}
                    strokeDasharray="4,3"
                    strokeOpacity={0.6}
                  />
                </>
              )}

              {/* Vertical residual stems e_i = y_i - yHat_i */}
              {ols.points.map((pt) => {
                const highlight = pt.isHighLeverage && hasOutlierShift;
                return (
                  <line
                    key={`stem-${pt.index}`}
                    x1={xScale(pt.x)}
                    y1={yScale(pt.y)}
                    x2={xScale(pt.x)}
                    y2={yScale(pt.yHat)}
                    stroke={highlight ? 'var(--semantic-negative)' : 'var(--series-secondary)'}
                    strokeWidth={highlight ? 2 : 1}
                    strokeOpacity={highlight ? 0.85 : 0.42}
                  />
                );
              })}

              {/* Fitted OLS line */}
              {ols.valid && (
                <line
                  x1={xScale(lineStart.x)}
                  y1={yScale(lineStart.y)}
                  x2={xScale(lineEnd.x)}
                  y2={yScale(lineEnd.y)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                />
              )}

              {/* Scatter observations */}
              {ols.points.map((pt) => {
                const highlight = pt.isHighLeverage && hasOutlierShift;
                return (
                  <circle
                    key={`pt-${pt.index}`}
                    cx={xScale(pt.x)}
                    cy={yScale(pt.y)}
                    r={highlight ? 5 : ols.n > 60 ? 2.8 : 3.8}
                    fill={highlight ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                    fillOpacity={highlight ? 0.95 : ols.n > 60 ? 0.72 : 0.88}
                    stroke="var(--bg-surface)"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Forecast pin and vertical PI whisker */}
              {ols.valid && forecastInView && (
                <g>
                  <line
                    x1={forecastX}
                    y1={piLoY}
                    x2={forecastX}
                    y2={piHiY}
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                  <line
                    x1={forecastX - 4}
                    y1={piLoY}
                    x2={forecastX + 4}
                    y2={piLoY}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.6}
                  />
                  <line
                    x1={forecastX - 4}
                    y1={piHiY}
                    x2={forecastX + 4}
                    y2={piHiY}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.6}
                  />
                  <circle
                    cx={forecastX}
                    cy={forecastY}
                    r={5}
                    fill="var(--series-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                </g>
              )}

              {/* Sample centroid (xBar, yBar) */}
              {ols.valid && (
                <rect
                  x={centroidX - 4.5}
                  y={centroidY - 4.5}
                  width={9}
                  height={9}
                  transform={`rotate(45 ${centroidX} ${centroidY})`}
                  fill="var(--semantic-positive)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />
              )}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => fmtAxis(Number(v), ySpan)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label={computed.transformedYLabel}
                labelOffset={44}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => fmtAxis(Number(v), xSpan)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label={computed.transformedXLabel}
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

      {/* Compact residual diagnostics strip (e_i vs transformed X) */}
      <div className="mt-2">
        <PlotFrame
          title="Residual plot showing vertical errors e_i around zero"
          height={98}
          minHeight={88}
          margin={{ top: 10, right: 20, bottom: 26, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: ols.xDomain,
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [-residualAbsMax * 1.25, residualAbsMax * 1.25],
              range: [innerHeight, 0],
            });
            const zeroY = yScale(0);

            return (
              <Group left={margin.left} top={margin.top}>
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={zeroY}
                  y2={zeroY}
                  stroke="var(--border-strong)"
                  strokeDasharray="3,3"
                />
                {ols.points.map((pt) => {
                  const highlight = pt.isHighLeverage && hasOutlierShift;
                  return (
                    <g key={`res-${pt.index}`}>
                      <line
                        x1={xScale(pt.x)}
                        y1={zeroY}
                        x2={xScale(pt.x)}
                        y2={yScale(pt.residual)}
                        stroke={highlight ? 'var(--semantic-negative)' : 'var(--text-muted)'}
                        strokeWidth={highlight ? 1.8 : 1}
                        strokeOpacity={highlight ? 0.85 : 0.45}
                      />
                      <circle
                        cx={xScale(pt.x)}
                        cy={yScale(pt.residual)}
                        r={highlight ? 3.8 : 2.3}
                        fill={highlight ? 'var(--semantic-negative)' : 'var(--accent-primary)'}
                        fillOpacity={0.85}
                      />
                    </g>
                  );
                })}
                <AxisLeft
                  scale={yScale}
                  numTicks={3}
                  stroke="var(--border-hairline)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => fmtAxis(Number(v), residualAbsMax * 2)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label={isCompact ? 'eᵢ' : 'Residuals'}
                  labelOffset={44}
                  labelProps={{
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            );
          }}
        </PlotFrame>
      </div>

      {/* Quiet inline legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          OLS line (SSR)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-4 rounded-[2px] border border-dashed border-[var(--series-secondary)] bg-[var(--accent-primary)]/15" />
          {Math.round((1 - ols.alpha) * 100)}% prediction interval
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-3 w-[1.5px] bg-[var(--series-secondary)]" />
          Residual stems (SSE)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[var(--semantic-positive)]" />
          Centroid (X̄, Ȳ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--series-secondary)]" />
          Forecast (X_f)
        </span>
        {hasOutlierShift && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--semantic-negative)]" />
            Shifted leverage point
          </span>
        )}
      </div>
    </div>
  );
}
