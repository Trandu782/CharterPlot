'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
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
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useOptionBoundsGrid } from '@/engine/use-surface-grid';
import {
  computeOptionBoundsGrid,
  type OptionBoundsOutput,
  type OptionBoundsParams,
} from '@/math/derivatives/option-bounds-time-value';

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

function formatAxisCurrency(value: number): string {
  if (Math.abs(value) >= 1000) {
    return `$${value.toFixed(0)}`;
  }
  return `$${value.toFixed(0)}`;
}

export function OptionBoundsTimeValueChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<OptionBoundsParams, OptionBoundsOutput>) {
  const fallbackSurfaceGrid = useMemo(
    () =>
      computeOptionBoundsGrid(
        {
          optionType: params.optionType,
          spotPrice: params.spotPrice,
          exercisePrice: params.exercisePrice,
          timeToExpiry: params.timeToExpiry,
          riskFreeRate: params.riskFreeRate,
          observedPrice: params.observedPrice,
          volatility: params.volatility,
          netIncomeYield: params.netIncomeYield,
        },
        26,
      ),
    [
      params.optionType,
      params.spotPrice,
      params.exercisePrice,
      params.timeToExpiry,
      params.riskFreeRate,
      params.observedPrice,
      params.volatility,
      params.netIncomeYield,
    ],
  );
  const surfaceGrid = useOptionBoundsGrid(
    params,
    fallbackSurfaceGrid,
    viewMode === 'heatmap-2d' || viewMode === 'surface-3d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={surfaceGrid}
        xLabel="Underlying spot price (Sₜ) · Click any cell to update (Sₜ, T − t)"
        yLabel="Time to expiration (T − t, years)"
        formatX={(x) => `$${x.toFixed(0)}`}
        formatY={(y) => `${y.toFixed(2)}y`}
        formatValue={(v) => `$${v.toFixed(2)}`}
        formatLegendValue={(v) => `$${v.toFixed(0)}`}
        xShortLabel="Sₜ"
        yShortLabel="T−t"
        valuePrefix="TV "
        currentX={computed.spotPrice}
        currentY={computed.timeToExpiry}
        footnote="Illustrative BSM time value ridge peaks near PV(X) and decays to $0 at expiration"
        ariaLabel="European option time value sensitivity heatmap across underlying spot price and time to expiration"
        height={height}
        onSelectPoint={(nextSpot, nextTau) => {
          onChangeParams({
            spotPrice: Math.min(2000, Math.max(10, Math.round(nextSpot / 5) * 5)),
            timeToExpiry: Math.min(3, Math.max(0, Math.round(nextTau * 20) / 20)),
          });
        }}
      />
    );
  }

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={surfaceGrid}
        caption="Drag to orbit · Scroll to zoom · Height shows illustrative time value over (Spot Sₜ × Time to Expiration T − t)"
        height={height}
      />
    );
  }

  const curve = computed.spotCurve;
  const maxCurveY = Math.max(
    ...curve.map((pt) => Math.max(pt.upperBound, pt.modelValue)),
    computed.observedPrice,
    computed.upperBound,
    10,
  );
  // Keep vertical scale focused so the option curve and decomposition stay legible
  const yMax = Math.max(maxCurveY * 1.08, 12);
  const showIntrinsicRef =
    computed.isPut &&
    computed.timeToExpiry > 1e-6 &&
    computed.riskFreeRate > 1e-4;

  const plotHeight = Math.max(290, height - 96);

  const moneynessDetail =
    computed.moneyness === 'ATM'
      ? 'At-the-money (Sₜ = X)'
      : `${computed.moneyness} by $${Math.abs(computed.moneynessAmount).toFixed(2)}`;

  const statusText =
    computed.boundViolation === 'below-lower'
      ? `Arbitrage alert: observed price is $${computed.boundViolationAmount.toFixed(2)} below lower bound`
      : computed.boundViolation === 'above-upper'
        ? `Arbitrage alert: observed price is $${computed.boundViolationAmount.toFixed(2)} above upper bound`
        : computed.isDeepItmPutBelowIntrinsic
          ? `Deep-ITM European put: model ($${computed.modelValue.toFixed(2)}) < X − Sₜ ($${computed.intrinsicValue.toFixed(2)}), > PV(X) − Sₜ`
          : `No-arbitrage corridor [$${computed.lowerBound.toFixed(2)}, $${computed.upperBound.toFixed(2)}]`;

  return (
    <div className="space-y-2.5">
      {/* Quiet regime context header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.optionLabel} · {moneynessDetail}
        </span>
        <span
          className={`font-mono-num text-[11px] ${
            computed.boundViolation !== 'none'
              ? 'text-[var(--semantic-negative)] font-medium'
              : 'text-[var(--text-muted)]'
          }`}
        >
          {statusText}
        </span>
      </div>

      <PlotFrame
        title="European option no-arbitrage corridor, smooth pre-expiry valuation curve, and active exercise versus time value decomposition"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 22, right: 26, bottom: 50, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [computed.spotDomainMin, computed.spotDomainMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xStrike = xScale(computed.exercisePrice);
          const xPvStrike = xScale(computed.pvExercisePrice);
          const xSpot = xScale(computed.spotPrice);
          const yZero = yScale(0);
          const yEv = yScale(computed.exerciseValue);
          const yObs = yScale(computed.observedPrice);
          const yModel = yScale(computed.modelValue);

          // ITM / OTM zone spans
          const itmXStart = computed.isPut ? 0 : Math.min(innerWidth, Math.max(0, xStrike));
          const itmWidth = computed.isPut
            ? Math.max(0, Math.min(innerWidth, xStrike))
            : Math.max(0, innerWidth - Math.min(innerWidth, Math.max(0, xStrike)));
          const otmXStart = computed.isPut ? Math.min(innerWidth, Math.max(0, xStrike)) : 0;
          const otmWidth = computed.isPut
            ? Math.max(0, innerWidth - Math.min(innerWidth, Math.max(0, xStrike)))
            : Math.max(0, Math.min(innerWidth, xStrike));

          const curveSamples: CalloutPoint[] = curve
            .filter((_, idx) => idx % 3 === 0)
            .map((pt) => ({ x: xScale(pt.spot), y: yScale(pt.modelValue) }));

          const avoidPoints: CalloutPoint[] = [
            { x: xSpot, y: yObs },
            { x: xSpot, y: yEv },
            { x: xSpot, y: yModel },
          ];

          const obsStroke =
            computed.boundViolation !== 'none'
              ? 'var(--semantic-negative)'
              : 'var(--accent-primary)';

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'active-decomposition',
              target: { x: xSpot, y: yObs },
              lines: [
                {
                  text: `Observed: $${computed.observedPrice.toFixed(2)}`,
                  fill: obsStroke,
                },
                {
                  text: `EV $${computed.exerciseValue.toFixed(2)} · TV $${computed.observedTimeValue.toFixed(2)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-right', 'top-left', 'above', 'right', 'left'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              gapX: 12,
              gapY: 12,
              stroke: obsStroke,
            },
            {
              id: 'model-curve-note',
              target: { x: xSpot, y: yModel },
              lines: [
                {
                  text: `BSM curve: $${computed.modelValue.toFixed(2)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: computed.isDeepItmPutBelowIntrinsic
                    ? `Below X − Sₜ ($${computed.intrinsicValue.toFixed(0)})`
                    : `PV(X) = $${computed.pvExercisePrice.toFixed(2)}`,
                  fill: 'var(--text-muted)',
                },
              ],
              preferredPlacements: ['bottom-right', 'bottom-left', 'below', 'left'],
              priority: 7,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 12,
              gapY: 12,
              stroke: 'var(--border-strong)',
            },
          ];

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
            boxMargin: 8,
            edgePad: 6,
          });

          const tvSegmentColor =
            computed.boundViolation !== 'none' || computed.observedTimeValue < 0
              ? 'var(--semantic-negative)'
              : 'var(--accent-primary)';

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Subtle ITM / OTM zone background tints */}
              {itmWidth > 0 && (
                <rect
                  x={itmXStart}
                  y={0}
                  width={itmWidth}
                  height={innerHeight}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.035}
                />
              )}
              {otmWidth > 0 && (
                <rect
                  x={otmXStart}
                  y={0}
                  width={otmWidth}
                  height={innerHeight}
                  fill="var(--text-muted)"
                  fillOpacity={0.025}
                />
              )}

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

              {/* Zone corner labels */}
              {!isCompact && itmWidth > 54 && (
                <text
                  x={itmXStart + 8}
                  y={14}
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-positive)"
                  fillOpacity={0.85}
                >
                  ITM zone
                </text>
              )}
              {!isCompact && otmWidth > 54 && (
                <text
                  x={otmXStart + otmWidth - 8}
                  y={14}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  OTM zone
                </text>
              )}

              {/* Shaded No-Arbitrage Corridor between Lower Bound and Upper Bound */}
              <Area
                data={curve}
                x={(d) => xScale(d.spot)}
                y0={(d) => yScale(d.lowerBound)}
                y1={(d) => yScale(d.upperBound)}
                fill="var(--accent-primary)"
                fillOpacity={0.075}
              />

              {/* Vertical reference at Strike X (ATM boundary) */}
              {xStrike >= 0 && xStrike <= innerWidth && (
                <g>
                  <line
                    x1={xStrike}
                    x2={xStrike}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--border-strong)"
                    strokeWidth={1.1}
                    strokeDasharray="4,4"
                  />
                  {!isCompact && (
                    <text
                      x={xStrike + (computed.isPut ? -5 : 5)}
                      y={innerHeight - 6}
                      textAnchor={computed.isPut ? 'end' : 'start'}
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-muted)"
                    >
                      X = ${computed.exercisePrice.toFixed(0)} (ATM)
                    </text>
                  )}
                </g>
              )}

              {/* Subtle vertical tick at PV(X) when visually distinct from X */}
              {Math.abs(xPvStrike - xStrike) > 10 &&
                xPvStrike >= 0 &&
                xPvStrike <= innerWidth && (
                  <line
                    x1={xPvStrike}
                    x2={xPvStrike}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--series-secondary)"
                    strokeWidth={1}
                    strokeOpacity={0.35}
                    strokeDasharray="2,3"
                  />
                )}

              {/* Upper No-Arbitrage Bound (S_t for call, X for put) */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.spot)}
                y={(d) => yScale(d.upperBound)}
                stroke="var(--text-muted)"
                strokeWidth={1.6}
                strokeDasharray="6,4"
              />

              {/* Undiscounted Intrinsic Value X - S_t reference for Deep-ITM Put comparison */}
              {showIntrinsicRef && (
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.spot)}
                  y={(d) => yScale(d.intrinsicValue)}
                  stroke="var(--text-muted)"
                  strokeWidth={1.2}
                  strokeOpacity={0.65}
                  strokeDasharray="2,3"
                />
              )}

              {/* Lower No-Arbitrage Bound (Exercise Value) */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.spot)}
                y={(d) => yScale(d.lowerBound)}
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />

              {/* Smooth Illustrative BSM Pre-Expiry Valuation Curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.spot)}
                y={(d) => yScale(d.modelValue)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Active Spot Vertical Decomposition: Exercise Value + Time Value */}
              <g>
                {/* Guide line to x-axis */}
                <line
                  x1={xSpot}
                  x2={xSpot}
                  y1={Math.min(yObs, yModel, yEv)}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="2,3"
                />

                {/* Solid Exercise Value segment [0 -> EV] */}
                {computed.exerciseValue > 1e-6 && (
                  <line
                    x1={xSpot}
                    x2={xSpot}
                    y1={yZero}
                    y2={yEv}
                    stroke="var(--series-secondary)"
                    strokeWidth={5}
                    strokeLinecap="butt"
                  />
                )}

                {/* Accent Time Value segment [EV -> Observed] */}
                {Math.abs(computed.observedPrice - computed.exerciseValue) > 1e-6 && (
                  <line
                    x1={xSpot}
                    x2={xSpot}
                    y1={yEv}
                    y2={yObs}
                    stroke={tvSegmentColor}
                    strokeWidth={5}
                    strokeLinecap="butt"
                  />
                )}

                {/* Exercise value tick */}
                <circle
                  cx={xSpot}
                  cy={yEv}
                  r={3.5}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.25}
                />

                {/* Model curve reference point at S_t */}
                <circle
                  cx={xSpot}
                  cy={yModel}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth={1.8}
                />

                {/* Active observed option price marker */}
                <circle
                  cx={xSpot}
                  cy={yObs}
                  r={5.5}
                  fill={obsStroke}
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />
              </g>

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatAxisCurrency(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Option value ($)"
                labelOffset={46}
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
                tickFormat={(v) => formatAxisCurrency(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Underlying spot price (Sₜ)"
                labelOffset={26}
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

      {/* Quiet inline legend matching exact stroke/fill styles */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Pre-expiry curve (BSM)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-4 bg-[var(--series-secondary)]" />
          Lower bound / Exercise value
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--text-muted)]" />
          Upper bound ({computed.isPut ? 'X' : 'Sₜ'})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10" />
          No-arbitrage corridor
        </span>
        {showIntrinsicRef && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t border-dotted border-[var(--text-muted)]" />
            Undiscounted X − Sₜ
          </span>
        )}
      </div>
    </div>
  );
}
