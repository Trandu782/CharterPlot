'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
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
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useForwardMtmGrid } from '@/engine/use-surface-grid';
import {
  computeForwardMtmGrid,
  type ForwardMtmLifecycleOutput,
  type ForwardMtmLifecycleParams,
} from '@/math/derivatives/forward-mtm-lifecycle';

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

function formatSpot(val: number, isFx: boolean): string {
  return isFx ? val.toFixed(4) : val.toFixed(2);
}

function formatSignedSpot(val: number, isFx: boolean): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${formatSpot(val, isFx)}`;
}

export function ForwardMtmLifecycleChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<ForwardMtmLifecycleParams, ForwardMtmLifecycleOutput>) {
  const fallbackSensitivityGrid = useMemo(
    () =>
      computeForwardMtmGrid(
        {
          mode: params.mode,
          forwardPrice: params.forwardPrice,
          spotPrice: params.spotPrice,
          riskFreeRate: params.riskFreeRate,
          foreignRate: params.foreignRate,
          tenor: params.tenor,
          elapsedTime: params.elapsedTime,
          pvIncome: params.pvIncome,
          pvCost: params.pvCost,
          notional: params.notional,
        },
        26,
      ),
    [
      params.mode,
      params.forwardPrice,
      params.spotPrice,
      params.riskFreeRate,
      params.foreignRate,
      params.tenor,
      params.elapsedTime,
      params.pvIncome,
      params.pvCost,
      params.notional,
    ],
  );
  const sensitivityGrid = useForwardMtmGrid(
    params,
    fallbackSensitivityGrid,
    viewMode === 'heatmap-2d' || viewMode === 'surface-3d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={sensitivityGrid}
        xLabel="Elapsed time t (years) · Click any cell to move (t, Sₜ)"
        yLabel="Current spot price (Sₜ)"
        formatX={(x) => `${x.toFixed(2)}y`}
        formatY={(y) => (computed.isFx ? y.toFixed(3) : y.toFixed(0))}
        formatValue={(v) => formatSignedSpot(v, computed.isFx)}
        formatLegendValue={(v) => formatSignedSpot(v, computed.isFx)}
        xShortLabel="t"
        yShortLabel="Sₜ"
        valuePrefix="MTM "
        currentX={computed.elapsedTime}
        currentY={computed.spotPrice}
        footnote={`Color encodes per-unit ${computed.modeLabel.toLowerCase()} MTM value Vₜ(T) · Click to reposition probe`}
        ariaLabel="Forward contract mark-to-market sensitivity heatmap across elapsed time and spot price"
        height={height}
        onSelectPoint={(tRaw, spotRaw) => {
          const nextT = Math.min(computed.tenor, Math.max(0, Number(tRaw.toFixed(2))));
          const nextSpot = computed.isFx
            ? Math.max(0.01, Number(spotRaw.toFixed(4)))
            : Math.max(0.5, Number(spotRaw.toFixed(2)));
          onChangeParams({
            elapsedTime: nextT,
            spotPrice: nextSpot,
          });
        }}
      />
    );
  }

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={sensitivityGrid}
        caption={`Drag to orbit · Scroll to zoom · Surface height shows per-unit Vₜ(T) across elapsed time t and spot Sₜ`}
        height={height}
      />
    );
  }

  const curve = computed.lifecycleCurve;
  const hasCarryShift =
    !computed.isFx && (Math.abs(computed.pvIncome) > 1e-6 || Math.abs(computed.pvCost) > 1e-6);

  const allValues = [
    computed.forwardPrice,
    computed.spotPrice,
    computed.pvForwardPrice,
    computed.breakevenSpot,
    ...curve.flatMap((pt) => [pt.pvForwardPrice, pt.breakevenSpot]),
  ];
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const minSpan = computed.isFx ? 0.015 : Math.max(8, computed.forwardPrice * 0.05);
  const span = Math.max(minSpan, rawMax - rawMin);
  const pad = span * 0.16;
  const yMin = Math.max(0, rawMin - pad);
  const yMax = rawMax + pad;

  const isGain = computed.moneynessStatus === 'gain';
  const isLoss = computed.moneynessStatus === 'loss';
  const mtmColor = isGain
    ? 'var(--semantic-positive)'
    : isLoss
      ? 'var(--semantic-negative)'
      : 'var(--text-muted)';

  const plotHeight = Math.max(290, height - 96);

  return (
    <div className="space-y-2.5">
      {/* Quiet context strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.modeLabel} · F₀ = {formatSpot(computed.forwardPrice, computed.isFx)}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          t = {computed.elapsedTime.toFixed(2)}y / T = {computed.tenor.toFixed(2)}y · Remaining{' '}
          {computed.remainingTime.toFixed(2)}y
        </span>
      </div>

      <PlotFrame
        title="Present value of forward delivery price and breakeven spot curve across contract lifetime with vertical mark-to-market gap"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 24, right: 28, bottom: 50, left: computed.isFx ? 68 : 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, computed.tenor],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xNow = xScale(computed.elapsedTime);
          const ySpot = yScale(computed.spotPrice);
          const yBreakeven = yScale(computed.breakevenSpot);
          const yFwd = yScale(computed.forwardPrice);
          const yMidMtm = 0.5 * (ySpot + yBreakeven);
          const arrowDir = ySpot < yBreakeven ? -1 : 1;
          const arrowHeight = Math.abs(ySpot - yBreakeven);

          const curveSamples: CalloutPoint[] = curve.map((pt) => ({
            x: xScale(pt.t),
            y: yScale(pt.pvForwardPrice),
          }));
          if (hasCarryShift) {
            for (const pt of curve) {
              curveSamples.push({
                x: xScale(pt.t),
                y: yScale(pt.breakevenSpot),
              });
            }
          }

          const avoidPoints: CalloutPoint[] = [
            { x: xNow, y: ySpot },
            { x: xNow, y: yBreakeven },
            { x: innerWidth, y: yFwd },
          ];

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'mtm-gap',
              target: { x: xNow, y: yMidMtm },
              lines: [
                {
                  text: `MTM: ${formatSignedSpot(computed.mtmValue, computed.isFx)}`,
                  fill: mtmColor,
                },
                {
                  text: `Sₜ* = ${formatSpot(computed.breakevenSpot, computed.isFx)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: [
                xNow > innerWidth * 0.62 ? 'left' : 'right',
                'top-left',
                'top-right',
                'above',
              ],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              gapX: 14,
              gapY: 12,
              stroke: mtmColor,
            },
            {
              id: 'delivery-price',
              target: { x: innerWidth, y: yFwd },
              lines: [
                {
                  text: `F₀(T) = ${formatSpot(computed.forwardPrice, computed.isFx)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'bottom-left', 'left'],
              priority: 6,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 10,
              gapY: 10,
              stroke: 'var(--series-secondary)',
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

              {/* Fixed contract forward price F_0(T) */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yFwd}
                y2={yFwd}
                stroke="var(--text-muted)"
                strokeWidth={1.25}
                strokeDasharray="4,4"
              />

              {/* Vertical guide at elapsed time t */}
              <line
                x1={xNow}
                x2={xNow}
                y1={0}
                y2={innerHeight}
                stroke="var(--accent-primary)"
                strokeWidth={1}
                strokeOpacity={0.3}
                strokeDasharray="3,3"
              />

              {/* Horizontal reference at current spot S_t */}
              <line
                x1={0}
                x2={xNow}
                y1={ySpot}
                y2={ySpot}
                stroke="var(--accent-primary)"
                strokeWidth={1}
                strokeOpacity={0.35}
                strokeDasharray="2,3"
              />

              {/* Rising PV of forward price curve: PV_t(F_0) */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.t)}
                y={(d) => yScale(d.pvForwardPrice)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2.5}
              />

              {/* Breakeven spot curve S_t* (distinct only when PV_t(I) or PV_t(C) != 0) */}
              {hasCarryShift && (
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.t)}
                  y={(d) => yScale(d.breakevenSpot)}
                  curve={curveMonotoneX}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                  strokeDasharray="6,4"
                />
              )}

              {/* Interactive vertical MTM arrow from breakeven S_t* to current spot S_t */}
              {arrowHeight > 2 && (
                <g>
                  <line
                    x1={xNow}
                    x2={xNow}
                    y1={yBreakeven}
                    y2={ySpot}
                    stroke={mtmColor}
                    strokeWidth={3}
                  />
                  {/* Arrowhead at S_t */}
                  {arrowHeight > 10 && (
                    <path
                      d={`M ${xNow - 5} ${ySpot - arrowDir * 8} L ${xNow} ${ySpot} L ${xNow + 5} ${ySpot - arrowDir * 8}`}
                      fill="none"
                      stroke={mtmColor}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              )}

              {/* Maturity delivery anchor (T, F_0) */}
              <circle
                cx={innerWidth}
                cy={yFwd}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />

              {/* Breakeven anchor (t, S_t*) */}
              <circle
                cx={xNow}
                cy={yBreakeven}
                r={4.5}
                fill="var(--bg-surface)"
                stroke={hasCarryShift ? 'var(--semantic-positive)' : 'var(--series-secondary)'}
                strokeWidth={2}
              />

              {/* Current spot marker (t, S_t) */}
              <circle
                cx={xNow}
                cy={ySpot}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) =>
                  computed.isFx ? Number(v).toFixed(3) : Number(v).toFixed(0)
                }
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Price level"
                labelOffset={computed.isFx ? 50 : 44}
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
                tickFormat={(v) => `${Number(v).toFixed(2)}y`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Elapsed time since inception (t, years)"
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
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--series-secondary)]" />
          PVₜ(F₀) discounted curve
        </span>
        {hasCarryShift && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--semantic-positive)]" />
            Breakeven Sₜ* (carry-adjusted)
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
          Current spot Sₜ ({formatSpot(computed.spotPrice, computed.isFx)})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-3 w-[3px]" style={{ backgroundColor: mtmColor }} />
          MTM gap ({formatSignedSpot(computed.mtmValue, computed.isFx)})
        </span>
      </div>

      {/* Quiet valuation summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="text-[var(--text-secondary)]">
          {computed.isFx
            ? `Carry differential (r_d − r_f): ${((computed.riskFreeRate - computed.foreignRate) * 100).toFixed(2)}%`
            : `Discount rate r = ${(computed.riskFreeRate * 100).toFixed(2)}% · PVₜ(F₀) = ${formatSpot(computed.pvForwardPrice, false)}`}
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num text-[12px]">
          <span className="text-[var(--text-primary)]">
            Sₜ* = {formatSpot(computed.breakevenSpot, computed.isFx)}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span
            className="font-medium"
            style={{ color: mtmColor }}
          >
            Total MTM:{' '}
            {computed.mtmTotalValue >= 0 ? '+' : ''}
            {computed.mtmTotalValue.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
