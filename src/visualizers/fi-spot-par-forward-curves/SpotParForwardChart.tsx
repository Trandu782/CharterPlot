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
import { useForwardSurfaceGrid } from '@/engine/use-surface-grid';
import {
  computeForwardSurfaceGrid,
  type SpotParForwardOutput,
  type SpotParForwardParams,
} from '@/math/fixed-income/spot-par-forward-curves';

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

function formatAxisYear(value: number): string {
  const nearest = Math.round(value);
  if (Math.abs(value - nearest) < 0.06) {
    return `${nearest}y`;
  }
  return `${value.toFixed(1)}y`;
}

export function SpotParForwardChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<SpotParForwardParams, SpotParForwardOutput>) {
  const fallbackForwardGrid = useMemo(
    () =>
      computeForwardSurfaceGrid(
        {
          curveRegime: params.curveRegime,
          shortRateZ1: params.shortRateZ1,
          curveSlope: params.curveSlope,
          curveCurvature: params.curveCurvature,
          forwardStart: params.forwardStart,
          forwardTenor: params.forwardTenor,
          testBondCoupon: params.testBondCoupon,
          testBondMaturity: params.testBondMaturity,
        },
        26,
      ),
    [
      params.curveRegime,
      params.shortRateZ1,
      params.curveSlope,
      params.curveCurvature,
      params.forwardStart,
      params.forwardTenor,
      params.testBondCoupon,
      params.testBondMaturity,
    ],
  );
  const forwardGrid = useForwardSurfaceGrid(
    params,
    fallbackForwardGrid,
    viewMode === 'heatmap-2d' || viewMode === 'surface-3d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={forwardGrid}
        xLabel="Forward start year (A) · Click any valid cell to update (A, τ)"
        yLabel="Forward tenor (τ = B − A, years)"
        formatX={formatAxisYear}
        formatY={formatAxisYear}
        formatValue={(v) => `${(v * 100).toFixed(2)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(1)}%`}
        xShortLabel="A"
        yShortLabel="τ"
        valuePrefix="IFR "
        currentX={computed.selectedForwardStart}
        currentY={computed.selectedForwardTenor}
        undefinedLabel="A + τ > 10 yrs"
        footnote="Hatched upper triangle lies outside the 10-year curve (A + τ > 10) · Click any cell to inspect IFR"
        ariaLabel="Implied forward rate sensitivity heatmap across forward start year A and forward tenor tau"
        height={height}
        onSelectPoint={(aRaw, tauRaw) => {
          const nextA = Math.min(9, Math.max(1, Math.round(aRaw)));
          const maxTau = Math.max(1, 10 - nextA);
          const nextTau = Math.min(maxTau, Math.max(1, Math.round(tauRaw)));
          onChangeParams({
            forwardStart: nextA,
            forwardTenor: nextTau,
          });
        }}
      />
    );
  }

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={forwardGrid}
        caption="Drag to orbit · Scroll to zoom · Height shows implied forward rate IFR(A, τ) across A + τ ≤ 10 years"
        height={height}
      />
    );
  }

  const tenors = computed.tenors;
  const allRates = [
    ...tenors.flatMap((pt) => [pt.spotRate, pt.parRate, pt.oneYearForward]),
    computed.selectedForwardRate,
  ];
  const rawMin = Math.min(...allRates);
  const rawMax = Math.max(...allRates);
  const rawSpan = Math.max(0.006, rawMax - rawMin);
  const pad = Math.max(0.0025, rawSpan * 0.16);
  const yMin = computed.hasNegativeRates ? Math.min(-0.002, rawMin - pad) : Math.max(0, rawMin - pad);
  const yMax = computed.hasNegativeRates ? Math.max(0.002, rawMax + pad) : rawMax + pad;
  const showZeroLine = yMin < -1e-6 && yMax > 1e-6;

  const plotHeight = Math.max(290, height - 96);

  return (
    <div className="space-y-2.5">
      {/* Quiet regime context header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.regimeLabel} · {computed.orderingSummary}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {computed.curveRegime !== 0
            ? 'Fixed benchmark curve · Select Custom to reshape Z₁ / Slope / Curv'
            : `Z₁ ${(tenors[0]!.spotRate * 100).toFixed(2)}% → Z₁₀ ${(tenors[9]!.spotRate * 100).toFixed(2)}%`}
        </span>
      </div>

      <PlotFrame
        title="Spot, par, and 1-year implied forward rate curves from year 1 to year 10 with selected forward interval bracket"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 22, right: 26, bottom: 50, left: 58 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [1, 10],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xA = xScale(computed.selectedForwardStart);
          const xB = xScale(computed.selectedForwardEnd);
          const xMid = 0.5 * (xA + xB);
          const ySpotA = yScale(computed.selectedSpotA);
          const ySpotB = yScale(computed.selectedSpotB);
          const yIfr = yScale(computed.selectedForwardRate);
          const yZero = yScale(0);

          const x10 = xScale(10);
          const ySpot10 = yScale(tenors[9]!.spotRate);

          const curveSamples: CalloutPoint[] = [];
          for (const pt of tenors) {
            const x = xScale(pt.year);
            curveSamples.push(
              { x, y: yScale(pt.spotRate) },
              { x, y: yScale(pt.parRate) },
              { x, y: yScale(pt.oneYearForward) },
            );
          }

          const avoidPoints: CalloutPoint[] = [
            { x: xA, y: ySpotA },
            { x: xB, y: ySpotB },
            { x: xMid, y: yIfr },
            { x: x10, y: ySpot10 },
          ];

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'selected-ifr',
              target: { x: xMid, y: yIfr },
              lines: [
                {
                  text: `IFR ${computed.selectedForwardLabel}: ${(computed.selectedForwardRate * 100).toFixed(2)}%`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: `Yr ${computed.selectedForwardStart}→${computed.selectedForwardEnd} breakeven`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['above', 'top-right', 'top-left', 'below'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              gapX: 10,
              gapY: 12,
              stroke: 'var(--series-secondary)',
            },
            {
              id: 'year-10-summary',
              target: { x: x10, y: ySpot10 },
              lines: [
                {
                  text: `Z₁₀ ${(tenors[9]!.spotRate * 100).toFixed(2)}%`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `Par₁₀ ${(tenors[9]!.parRate * 100).toFixed(2)}%`,
                  fill: 'var(--semantic-positive)',
                },
              ],
              preferredPlacements: ['bottom-left', 'top-left', 'left'],
              priority: 7,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 12,
              gapY: 10,
              stroke: 'var(--accent-primary)',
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
                tickValues={isCompact ? [1, 4, 7, 10] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}
              />

              {/* Highlighted IFR_{A, B-A} forward interval shading */}
              <rect
                x={xA}
                y={0}
                width={Math.max(2, xB - xA)}
                height={innerHeight}
                fill="var(--series-secondary)"
                fillOpacity={0.08}
              />
              <line
                x1={xA}
                x2={xA}
                y1={0}
                y2={innerHeight}
                stroke="var(--series-secondary)"
                strokeWidth={1}
                strokeOpacity={0.45}
                strokeDasharray="3,3"
              />
              <line
                x1={xB}
                x2={xB}
                y1={0}
                y2={innerHeight}
                stroke="var(--series-secondary)"
                strokeWidth={1}
                strokeOpacity={0.45}
                strokeDasharray="3,3"
              />

              {/* Zero-rate dashed baseline when negative rates appear */}
              {showZeroLine && (
                <g>
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yZero}
                    y2={yZero}
                    stroke="var(--text-muted)"
                    strokeWidth={1.35}
                    strokeDasharray="5,4"
                  />
                  <text
                    x={innerWidth - 4}
                    y={yZero - 5}
                    textAnchor="end"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    0.00% zero bound
                  </text>
                </g>
              )}

              {/* 1-Year Implied Forward Curve: IFR_{t-1, 1} */}
              <LinePath
                data={tenors}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.oneYearForward)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2}
                strokeDasharray="6,4"
              />

              {/* Par Rate Curve: Par_t */}
              <LinePath
                data={tenors}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.parRate)}
                curve={curveMonotoneX}
                stroke="var(--semantic-positive)"
                strokeWidth={2}
              />

              {/* Spot Rate Curve: Z_t */}
              <LinePath
                data={tenors}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.spotRate)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Tenor nodes */}
              {tenors.map((pt) => {
                const cx = xScale(pt.year);
                return (
                  <g key={pt.year}>
                    <circle
                      cx={cx}
                      cy={yScale(pt.oneYearForward)}
                      r={2.8}
                      fill="var(--bg-surface)"
                      stroke="var(--series-secondary)"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={cx}
                      cy={yScale(pt.parRate)}
                      r={2.8}
                      fill="var(--bg-surface)"
                      stroke="var(--semantic-positive)"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={cx}
                      cy={yScale(pt.spotRate)}
                      r={3.2}
                      fill="var(--accent-primary)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.25}
                    />
                  </g>
                );
              })}

              {/* Selected IFR_{A, B-A} horizontal bracket across [A, B] */}
              <g>
                <line
                  x1={xA}
                  x2={xB}
                  y1={yIfr}
                  y2={yIfr}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.4}
                />
                <line
                  x1={xA}
                  x2={xA}
                  y1={yIfr - 5}
                  y2={yIfr + 5}
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />
                <line
                  x1={xB}
                  x2={xB}
                  y1={yIfr - 5}
                  y2={yIfr + 5}
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />
                <circle
                  cx={xMid}
                  cy={yIfr}
                  r={4}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />
                {/* Emphasized spot anchors at A and B */}
                <circle
                  cx={xA}
                  cy={ySpotA}
                  r={4.8}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.8}
                />
                <circle
                  cx={xB}
                  cy={ySpotB}
                  r={4.8}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.8}
                />
              </g>

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Annualized rate (%)"
                labelOffset={42}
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
                tickValues={isCompact ? [1, 4, 7, 10] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v)}y`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Maturity tenor (years)"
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

      {/* Quiet inline legend matching exact stroke styles */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Spot curve (Zₜ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-4 bg-[var(--semantic-positive)]" />
          Par curve (Parₜ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          1Y forward (IFRₜ₋₁,₁)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--series-secondary)] bg-[var(--series-secondary)]/15" />
          Selected {computed.selectedForwardLabel} bracket ({(computed.selectedForwardRate * 100).toFixed(2)}%)
        </span>
      </div>

      {/* Quiet no-arbitrage pricing equality bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="text-[var(--text-secondary)]">
          No-arbitrage check ({computed.testBondMaturity}Y{' '}
          {(computed.testBondCoupon * 100).toFixed(2)}% annual bond)
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num text-[12px]">
          <span className="text-[var(--text-primary)]">
            PV<sub className="text-[10px]">spot</sub> = ${computed.bondPriceBySpots.toFixed(4)}
          </span>
          <span className="text-[var(--semantic-positive)] font-medium">=</span>
          <span className="text-[var(--text-primary)]">
            PV<sub className="text-[10px]">fwd</sub> = ${computed.bondPriceByForwards.toFixed(4)}
          </span>
          <span className="text-[var(--text-muted)]">
            · YTM {(computed.bondYtm * 100).toFixed(3)}%
          </span>
        </div>
      </div>
    </div>
  );
}
