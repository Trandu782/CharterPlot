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
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useFraConvexityGrid } from '@/engine/use-surface-grid';
import {
  computeFraConvexityGrid,
  type FraStirConvexityOutput,
  type FraStirConvexityParams,
} from '@/math/derivatives/fra-stir-convexity';

function formatCompactCurrency(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

function formatExactCurrency(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDeltaBps(deltaMrr: number): string {
  const bps = Math.round(deltaMrr * 10_000);
  return `${bps > 0 ? '+' : ''}${bps} bps`;
}

function formatTenor(years: number): string {
  const months = Math.round(years * 12);
  if (months < 12) return `${months}m`;
  if (months % 12 === 0) return `${months / 12}y`;
  return `${years.toFixed(2)}y`;
}

export function FraStirConvexityChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<FraStirConvexityParams, FraStirConvexityOutput>) {
  const fallbackConvexityGrid = useMemo(
    () =>
      computeFraConvexityGrid(
        {
          mode: params.mode,
          position: params.position,
          notional: params.notional,
          contractRate: params.contractRate,
          realizedMrr: params.realizedMrr,
          period: params.period,
          spotShort: params.spotShort,
          spotLong: params.spotLong,
        },
        26,
      ),
    [
      params.mode,
      params.position,
      params.notional,
      params.contractRate,
      params.realizedMrr,
      params.period,
      params.spotShort,
      params.spotLong,
    ],
  );
  const convexityGrid = useFraConvexityGrid(
    params,
    fallbackConvexityGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={convexityGrid}
        xLabel="Realized rate shock (ΔMRR = MRR − IFR) · Click any cell to inspect"
        yLabel="Underlying accrual tenor (P = B − A)"
        formatX={formatDeltaBps}
        formatY={formatTenor}
        formatValue={formatExactCurrency}
        formatLegendValue={formatCompactCurrency}
        xShortLabel="ΔMRR"
        yShortLabel="Tenor"
        valuePrefix="Bias "
        currentX={computed.deltaMrr}
        currentY={computed.period}
        undefinedLabel="1 + MRR·P ≤ 0.01"
        footnote="Convexity bias |Futures P&L − FRA PV| widens nonlinearly with both |ΔMRR| and accrual tenor"
        ariaLabel="FRA vs STIR futures convexity bias heatmap across rate shock and underlying tenor"
        height={height}
        onSelectPoint={(deltaRaw, tenorRaw) => {
          const nextMrr = Math.min(
            0.15,
            Math.max(-0.01, computed.effectiveContractRate + deltaRaw),
          );
          const nextTenor = Math.min(2.0, Math.max(1 / 12, tenorRaw));
          onChangeParams({
            realizedMrr: Number(nextMrr.toFixed(4)),
            period: Number(nextTenor.toFixed(4)),
          });
        }}
      />
    );
  }

  const plotHeight = Math.max(290, height - 104);
  const positionLabel =
    computed.position === 'short-fra-long-fut'
      ? 'Short Receive-Fixed FRA vs. Long STIR Futures'
      : 'Long Pay-Fixed FRA vs. Short STIR Futures';

  return (
    <div className="space-y-2.5">
      {/* Quiet regime context header + negative-rate f > 100 badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-[var(--text-primary)]">
            {computed.mode === 'ifr-bootstrap'
              ? 'Spot & IFR Bootstrap Term Structure'
              : positionLabel}
          </span>
          {computed.isNegativeRateRegime && (
            <span className="inline-flex items-center rounded-[4px] border border-[var(--series-secondary)] bg-[var(--bg-raised)] px-2 py-0.5 font-mono-num text-[11px] text-[var(--series-secondary)]">
              Negative MRR · f = {computed.settlementFuturesPrice.toFixed(2)} (&gt; 100)
            </span>
          )}
          {computed.denominatorGuarded && (
            <span className="inline-flex items-center rounded-[4px] border border-[var(--semantic-negative)] bg-[var(--bg-raised)] px-2 py-0.5 font-mono-num text-[11px] text-[var(--semantic-negative)]">
              Singularity guard active (1 + MRR·P clamped to 0.01)
            </span>
          )}
        </div>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Tenor {formatTenor(computed.period)} · BPV ${computed.bpv.toFixed(2)}
        </span>
      </div>

      {computed.mode === 'ifr-bootstrap' ? (
        <IfrBootstrapPlot computed={computed} plotHeight={plotHeight} />
      ) : (
        <FraVsFuturesPlot computed={computed} plotHeight={plotHeight} />
      )}
    </div>
  );
}

function FraVsFuturesPlot({
  computed,
  plotHeight,
}: {
  computed: FraStirConvexityOutput;
  plotHeight: number;
}) {
  const { curve } = computed;
  const xMin = curve[0]?.mrr ?? computed.effectiveContractRate - 0.015;
  const xMax = curve[curve.length - 1]?.mrr ?? computed.effectiveContractRate + 0.015;

  const allY = [
    ...curve.flatMap((pt) => [pt.futuresPnl, pt.fraPvSettlement]),
    computed.futuresPnl,
    computed.fraPvSettlement,
    0,
  ];
  const rawMinY = Math.min(...allY);
  const rawMaxY = Math.max(...allY);
  const spanY = Math.max(100, rawMaxY - rawMinY);
  const padY = spanY * 0.14;
  const yMin = rawMinY - padY;
  const yMax = rawMaxY + padY;

  const asymmetryDelta =
    computed.position === 'short-fra-long-fut'
      ? computed.symmetricDownShockFraPv + computed.symmetricUpShockFraPv
      : -(computed.symmetricDownShockFraPv + computed.symmetricUpShockFraPv);

  return (
    <>
      <PlotFrame
        title="Linear STIR futures P&L versus curved convex FRA PV cash settlement across realized MRR"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 22, right: 26, bottom: 50, left: 66 }}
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

          const xIfr = xScale(computed.effectiveContractRate);
          const xMrr = xScale(computed.realizedMrr);
          const yZero = yScale(0);
          const yFut = yScale(computed.futuresPnl);
          const yFra = yScale(computed.fraPvSettlement);
          const yGapMid = 0.5 * (yFut + yFra);

          const curveSamples: CalloutPoint[] = [];
          for (let i = 0; i < curve.length; i += 4) {
            const pt = curve[i]!;
            const cx = xScale(pt.mrr);
            curveSamples.push(
              { x: cx, y: yScale(pt.futuresPnl) },
              { x: cx, y: yScale(pt.fraPvSettlement) },
            );
          }

          const avoidPoints: CalloutPoint[] = [
            { x: xIfr, y: yZero },
            { x: xMrr, y: yFut },
            { x: xMrr, y: yFra },
          ];

          const gapSign = computed.convexityGap > 0 ? '+' : '';
          const calloutRequests: CalloutRequest[] = [
            {
              id: 'active-settlement',
              target: { x: xMrr, y: yGapMid },
              lines: [
                {
                  text: `FRA PV: ${formatExactCurrency(computed.fraPvSettlement)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `Futures: ${formatExactCurrency(computed.futuresPnl)}`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: `Gap (Fut−FRA): ${gapSign}${formatExactCurrency(computed.convexityGap)}`,
                  fill: 'var(--semantic-positive)',
                },
              ],
              preferredPlacements: ['top-right', 'top-left', 'bottom-right', 'bottom-left'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              gapX: 14,
              gapY: 12,
              stroke: 'var(--accent-primary)',
            },
            {
              id: 'contract-ifr-anchor',
              target: { x: xIfr, y: yZero },
              lines: [
                {
                  text: `IFR ${(computed.effectiveContractRate * 100).toFixed(2)}% (f₀ ${computed.initialFuturesPrice.toFixed(2)})`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `±${computed.symmetricShockBps.toFixed(0)} bps FRA asym: ${asymmetryDelta >= 0 ? '+' : ''}${formatExactCurrency(asymmetryDelta)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-left', 'top-right', 'bottom-right', 'top-left'],
              priority: 6,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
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

              {/* Zero P&L horizontal baseline */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yZero}
                y2={yZero}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />

              {/* Contract IFR vertical reference line */}
              <line
                x1={xIfr}
                x2={xIfr}
                y1={0}
                y2={innerHeight}
                stroke="var(--text-muted)"
                strokeWidth={1}
                strokeDasharray="4,4"
              />

              {/* Zero-rate vertical marker if negative rates are in range */}
              {xMin < 0 && xMax > 0 && (
                <g>
                  <line
                    x1={xScale(0)}
                    x2={xScale(0)}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--series-secondary)"
                    strokeWidth={1}
                    strokeOpacity={0.5}
                    strokeDasharray="2,3"
                  />
                  <text
                    x={xScale(0) + 4}
                    y={12}
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--series-secondary)"
                  >
                    0% (f = 100)
                  </text>
                </g>
              )}

              {/* Linear STIR Futures P&L */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.mrr)}
                y={(d) => yScale(d.futuresPnl)}
                stroke="var(--series-secondary)"
                strokeWidth={2}
                strokeDasharray="6,4"
              />

              {/* Curved Convex FRA PV Cash Settlement */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.mrr)}
                y={(d) => yScale(d.fraPvSettlement)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Magnified vertical convexity gap connector at realized MRR */}
              <line
                x1={xMrr}
                x2={xMrr}
                y1={yFut}
                y2={yFra}
                stroke="var(--semantic-positive)"
                strokeWidth={3}
              />

              {/* Active settlement markers */}
              <circle
                cx={xIfr}
                cy={yZero}
                r={3.5}
                fill="var(--bg-surface)"
                stroke="var(--text-primary)"
                strokeWidth={1.6}
              />
              <circle
                cx={xMrr}
                cy={yFut}
                r={4.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />
              <circle
                cx={xMrr}
                cy={yFra}
                r={4.8}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.8}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCompactCurrency(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Settlement P&L ($)"
                labelOffset={50}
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
                tickFormat={(v) => `${(Number(v) * 100).toFixed(2)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Realized settlement rate (MRR)"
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

      {/* Quiet inline legend matching exact stroke styles */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          FRA PV cash settlement (convex)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          STIR futures P&amp;L (linear BPV)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[3px] w-4 bg-[var(--semantic-positive)]" />
          Convexity gap ({formatExactCurrency(computed.absConvexityBias)})
        </span>
      </div>

      {/* Quiet STIR quote & discounting summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="text-[var(--text-secondary)]">
          STIR futures price quote (100 − 100 × MRR)
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num text-[12px]">
          <span className="text-[var(--text-primary)]">
            f₀ = {computed.initialFuturesPrice.toFixed(2)}
          </span>
          <span className="text-[var(--text-muted)]">→</span>
          <span className="text-[var(--series-secondary)] font-medium">
            f_T = {computed.settlementFuturesPrice.toFixed(2)}
          </span>
          <span className="text-[var(--text-muted)]">
            · Discount factor 1 / {computed.discountDenominator.toFixed(5)}
          </span>
        </div>
      </div>
    </>
  );
}

function IfrBootstrapPlot({
  computed,
  plotHeight,
}: {
  computed: FraStirConvexityOutput;
  plotHeight: number;
}) {
  const { bootstrap } = computed;
  const rates = [
    bootstrap.spotShort,
    bootstrap.spotLong,
    bootstrap.aprConverted,
    bootstrap.bootstrappedIfr,
    computed.realizedMrr,
  ];
  const rawMin = Math.min(...rates);
  const rawMax = Math.max(...rates);
  const span = Math.max(0.005, rawMax - rawMin);
  const pad = span * 0.22;
  const yMin = rawMin < 0 ? rawMin - pad : Math.max(0, rawMin - pad);
  const yMax = rawMax + pad;

  const spotSeries = [
    { t: bootstrap.tenorA, rate: bootstrap.spotShort },
    { t: bootstrap.tenorB, rate: bootstrap.spotLong },
  ];

  return (
    <>
      <PlotFrame
        title="Spot rate term structure, periodicity conversion, and bootstrapped implied forward rate bracket"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 22, right: 26, bottom: 50, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, bootstrap.tenorB * 1.12],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xA = xScale(bootstrap.tenorA);
          const xB = xScale(bootstrap.tenorB);
          const xMid = 0.5 * (xA + xB);
          const ySpotA = yScale(bootstrap.spotShort);
          const ySpotB = yScale(bootstrap.spotLong);
          const yApr = yScale(bootstrap.aprConverted);
          const yIfr = yScale(bootstrap.bootstrappedIfr);
          const yRealized = yScale(computed.realizedMrr);

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'bootstrapped-ifr',
              target: { x: xMid, y: yIfr },
              lines: [
                {
                  text: `IFR = ${(bootstrap.bootstrappedIfr * 100).toFixed(4)}%`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: `Realized MRR: ${(computed.realizedMrr * 100).toFixed(2)}%`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['above', 'top-left', 'below', 'bottom-left'],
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
              id: 'periodicity-bridge',
              target: { x: xB, y: yApr },
              lines: [
                {
                  text: `z_B = ${(bootstrap.spotLong * 100).toFixed(2)}%`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `APR_${bootstrap.periodicityA.toFixed(0)} = ${(bootstrap.aprConverted * 100).toFixed(4)}%`,
                  fill: 'var(--semantic-positive)',
                },
              ],
              preferredPlacements: ['bottom-left', 'left', 'top-left'],
              priority: 8,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              gapX: 12,
              gapY: 10,
              stroke: 'var(--semantic-positive)',
            },
          ];

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints: [
              { x: xA, y: ySpotA },
              { x: xB, y: ySpotB },
              { x: xMid, y: yIfr },
              { x: xMid, y: yRealized },
            ],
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
                numTicks={isCompact ? 4 : 5}
              />

              {/* Forward accrual window [A, B] shading */}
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

              {/* Spot curve segment from z_A to z_B */}
              <LinePath
                data={spotSeries}
                x={(d) => xScale(d.t)}
                y={(d) => yScale(d.rate)}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Short spot horizontal span [0, A] */}
              <line
                x1={xScale(0)}
                x2={xA}
                y1={ySpotA}
                y2={ySpotA}
                stroke="var(--accent-primary)"
                strokeWidth={1.6}
                strokeDasharray="4,3"
              />

              {/* Bootstrapped IFR bracket over [A, B] */}
              <line
                x1={xA}
                x2={xB}
                y1={yIfr}
                y2={yIfr}
                stroke="var(--series-secondary)"
                strokeWidth={2.6}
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

              {/* Realized MRR dashed reference across [A, B] */}
              <line
                x1={xA}
                x2={xB}
                y1={yRealized}
                y2={yRealized}
                stroke="var(--text-primary)"
                strokeWidth={1.6}
                strokeDasharray="4,3"
              />

              {/* Data markers */}
              <circle
                cx={xA}
                cy={ySpotA}
                r={4.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />
              <circle
                cx={xB}
                cy={ySpotB}
                r={4.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />
              <circle
                cx={xB}
                cy={yApr}
                r={3.8}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={1.4}
              />
              <circle
                cx={xMid}
                cy={yIfr}
                r={4.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />
              <circle
                cx={xMid}
                cy={yRealized}
                r={3.8}
                fill="var(--text-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.4}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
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
                label="Annualized rate (%)"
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
                tickValues={[0, bootstrap.tenorA, bootstrap.tenorB]}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) =>
                  Number(v) === 0 ? 't = 0' : formatTenor(Number(v))
                }
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Horizon (A = settlement, B = maturity)"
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
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Spot rates (z_A → z_B)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--series-secondary)]" />
          Bootstrapped IFR ({(bootstrap.bootstrappedIfr * 100).toFixed(4)}%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--semantic-positive)]" />
          Periodicity APR ({(bootstrap.aprConverted * 100).toFixed(4)}%)
        </span>
      </div>

      {/* Periodicity conversion & discount factor bridge bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="text-[var(--text-secondary)]">
          Discount factors &amp; periodicity bridge
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num text-[12px]">
          <span className="text-[var(--text-primary)]">
            DF_A = {bootstrap.dfA.toFixed(6)}
          </span>
          <span className="text-[var(--text-primary)]">
            DF_B = {bootstrap.dfB.toFixed(6)}
          </span>
          <span className="text-[var(--semantic-positive)] font-medium">
            FRA PV = {formatExactCurrency(computed.fraPvSettlement)}
          </span>
        </div>
      </div>
    </>
  );
}
