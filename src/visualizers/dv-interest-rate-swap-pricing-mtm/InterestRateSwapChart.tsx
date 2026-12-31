'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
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
import { useSwapMtmGrid } from '@/engine/use-surface-grid';
import {
  computeSwapMtmGrid,
  type InterestRateSwapOutput,
  type InterestRateSwapParams,
} from '@/math/derivatives/interest-rate-swap';

function formatCompactMoney(value: number): string {
  const sign = value < 0 ? '-' : value > 0 ? '+' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(0)}k`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

function formatAxisMoney(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(0)}k`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

function formatShiftAxis(shift: number): string {
  const pct = shift * 100;
  const sign = pct > 0.01 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}

export function InterestRateSwapChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 460,
}: VisualizerChartProps<InterestRateSwapParams, InterestRateSwapOutput>) {
  const fallbackMtmGrid = useMemo(
    () =>
      computeSwapMtmGrid(
        {
          curvePreset: params.curvePreset,
          positionSide: params.positionSide,
          notional: params.notional,
          tenorYears: params.tenorYears,
          frequency: params.frequency,
          shortRate: params.shortRate,
          curveSlope: params.curveSlope,
          parallelShift: params.parallelShift,
          elapsedPeriods: params.elapsedPeriods,
          loanSpread: params.loanSpread,
        },
        26,
      ),
    [
      params.curvePreset,
      params.positionSide,
      params.notional,
      params.tenorYears,
      params.frequency,
      params.shortRate,
      params.curveSlope,
      params.parallelShift,
      params.elapsedPeriods,
      params.loanSpread,
    ],
  );
  const mtmGrid = useSwapMtmGrid(
    params,
    fallbackMtmGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={mtmGrid}
        xLabel="Parallel forward curve shift (Δr) · Click any cell to inspect MTM"
        yLabel="Elapsed settlement periods (k)"
        formatX={formatShiftAxis}
        formatY={(k) => `k=${Math.round(k)}`}
        formatValue={formatCompactMoney}
        formatLegendValue={formatAxisMoney}
        xShortLabel="Δr"
        yShortLabel="k"
        valuePrefix="MTM "
        currentX={computed.parallelShift}
        currentY={computed.elapsedPeriods}
        footnote={`${computed.positionLabel} · Original par rate ${(computed.originalParRate * 100).toFixed(2)}%`}
        ariaLabel="Interest rate swap mark-to-market sensitivity heatmap across parallel curve shift and elapsed settlement periods"
        height={height}
        onSelectPoint={(shiftRaw, elapsedRaw) => {
          const nextShift = Math.round(Math.min(0.03, Math.max(-0.03, shiftRaw)) * 1000) / 1000;
          const nextElapsed = Math.min(
            Math.max(0, computed.totalPeriods - 1),
            Math.max(0, Math.round(elapsedRaw)),
          );
          onChangeParams({
            parallelShift: nextShift,
            elapsedPeriods: nextElapsed,
          });
        }}
      />
    );
  }

  const periods = computed.periods;
  const totalN = computed.totalPeriods;
  const showSyntheticFixed = computed.positionSide === 1 && computed.loanSpread > 1e-6;
  const hasShiftOrRolldown =
    computed.elapsedPeriods > 0 || Math.abs(computed.parallelShift) > 1e-6;

  const rateValues: number[] = [computed.originalParRate, computed.newParRate];
  if (showSyntheticFixed) {
    rateValues.push(computed.syntheticFixedRate);
  }
  for (const row of periods) {
    rateValues.push(row.spotRate, row.initialIfr, row.shiftedIfr);
  }
  const rawMinRate = Math.min(...rateValues);
  const rawMaxRate = Math.max(...rateValues);
  const rateSpan = Math.max(0.008, rawMaxRate - rawMinRate);
  const ratePad = Math.max(0.003, rateSpan * 0.16);
  const yRateMin = rawMinRate < 0 ? rawMinRate - ratePad : Math.max(0, rawMinRate - ratePad);
  const yRateMax = rawMaxRate + ratePad;

  const settlements = periods.map((p) => p.periodicSettlement);
  const maxAbsSettlement = Math.max(1000, ...settlements.map((v) => Math.abs(v)));
  const settlePad = maxAbsSettlement * 1.18;

  const topPlotHeight = Math.max(240, Math.round((height - 90) * 0.68));
  const barPlotHeight = 136;

  const tickStep = totalN > 16 ? Math.ceil(totalN / 8) : totalN > 8 ? 2 : 1;
  const xTickValues = periods
    .map((p) => p.periodIndex)
    .filter((idx) => idx === 1 || idx === totalN || idx % tickStep === 0);

  return (
    <div className="space-y-2.5">
      {/* Quiet regime summary header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.presetLabel} · {computed.positionLabel}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          N = {totalN} periods ({computed.tenorYears.toFixed(1)}y) · k = {computed.elapsedPeriods} elapsed · Δr{' '}
          {formatShiftAxis(computed.parallelShift)}
        </span>
      </div>

      {/* Primary Plot: Spot, IFR, Par Swap Rate & FRA-Strip Balance Shading */}
      <PlotFrame
        title="Spot zero curve, implied forward rate curve, par swap rate, and FRA-strip balance regions"
        height={topPlotHeight}
        minHeight={230}
        margin={{ top: 20, right: 24, bottom: 44, left: 58 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [1, Math.max(2, totalN)],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yRateMin, yRateMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const yParOrig = yScale(computed.originalParRate);
          const yParNew = yScale(computed.newParRate);
          const ySynth = yScale(computed.syntheticFixedRate);
          const activeStartIdx = Math.min(totalN, computed.elapsedPeriods + 1);
          const xActiveStart = xScale(activeStartIdx);
          const xEnd = xScale(totalN);

          const remainingRows = periods.filter((row) => !row.isElapsed);
          const halfStepPx =
            totalN > 1 ? Math.max(4, (xScale(2) - xScale(1)) * 0.48) : innerWidth * 0.25;

          const curveSamples: CalloutPoint[] = [];
          for (const row of periods) {
            const x = xScale(row.periodIndex);
            curveSamples.push(
              { x, y: yScale(row.spotRate) },
              { x, y: yScale(row.shiftedIfr) },
            );
          }

          const avoidPoints: CalloutPoint[] = [
            { x: xEnd, y: yParOrig },
            { x: xEnd, y: yParNew },
          ];

          const newParColor =
            computed.mtmValue > 1
              ? 'var(--semantic-positive)'
              : computed.mtmValue < -1
                ? 'var(--semantic-negative)'
                : 'var(--text-secondary)';

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'orig-par-rate',
              target: { x: xScale(Math.max(1, Math.ceil(totalN * 0.35))), y: yParOrig },
              lines: [
                {
                  text: `Original s_N: ${(computed.originalParRate * 100).toFixed(2)}%`,
                  fill: 'var(--text-primary)',
                },
              ],
              preferredPlacements: ['below', 'above', 'bottom-right', 'top-right'],
              priority: 9,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 8,
              gapY: 10,
              stroke: 'var(--border-strong)',
            },
          ];

          if (hasShiftOrRolldown) {
            calloutRequests.push({
              id: 'new-par-rate',
              target: { x: xScale(Math.max(activeStartIdx, Math.ceil((activeStartIdx + totalN) * 0.5))), y: yParNew },
              lines: [
                {
                  text: `New s: ${(computed.newParRate * 100).toFixed(2)}%`,
                  fill: newParColor,
                },
                {
                  text: `MTM ${formatCompactMoney(computed.mtmValue)}`,
                  fill: newParColor,
                },
              ],
              preferredPlacements: ['above', 'top-left', 'below', 'bottom-left'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 8,
              gapY: 10,
              stroke: newParColor,
            });
          }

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
                tickValues={isCompact ? [1, totalN] : xTickValues}
              />

              {/* Elapsed settled periods shading */}
              {computed.elapsedPeriods > 0 && (
                <g>
                  <rect
                    x={0}
                    y={0}
                    width={Math.max(0, xActiveStart - halfStepPx * 0.35)}
                    height={innerHeight}
                    fill="var(--text-muted)"
                    fillOpacity={0.08}
                  />
                  <line
                    x1={xActiveStart - halfStepPx * 0.35}
                    x2={xActiveStart - halfStepPx * 0.35}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--text-muted)"
                    strokeWidth={1.2}
                    strokeDasharray="4,3"
                  />
                </g>
              )}

              {/* FRA-strip balance shading between active IFR_i and original par rate s_N */}
              {remainingRows.map((row) => {
                const cx = xScale(row.periodIndex);
                const yIfr = yScale(row.shiftedIfr);
                const topY = Math.min(yIfr, yParOrig);
                const bandH = Math.abs(yIfr - yParOrig);
                const favorable = row.periodicSettlement >= 0;
                const leftX = Math.max(0, cx - halfStepPx);
                const rightX = Math.min(innerWidth, cx + halfStepPx);
                return (
                  <rect
                    key={`fra-shade-${row.periodIndex}`}
                    x={leftX}
                    y={topY}
                    width={Math.max(2, rightX - leftX)}
                    height={Math.max(0.5, bandH)}
                    fill={favorable ? 'var(--semantic-positive)' : 'var(--semantic-negative)'}
                    fillOpacity={0.14}
                  />
                );
              })}

              {/* Synthetic fixed debt rate reference (s_N + loanSpread) */}
              {showSyntheticFixed && (
                <g>
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={ySynth}
                    y2={ySynth}
                    stroke="var(--text-muted)"
                    strokeWidth={1.25}
                    strokeDasharray="2,3"
                  />
                  {!isCompact && (
                    <text
                      x={innerWidth - 4}
                      y={ySynth - 4}
                      textAnchor="end"
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-muted)"
                    >
                      Synthetic fixed {(computed.syntheticFixedRate * 100).toFixed(2)}%
                    </text>
                  )}
                </g>
              )}

              {/* Original horizontal par swap rate s_N */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yParOrig}
                y2={yParOrig}
                stroke="var(--text-primary)"
                strokeWidth={1.8}
              />

              {/* New remaining par swap rate s_new after shift / roll-down */}
              {hasShiftOrRolldown && (
                <line
                  x1={xActiveStart}
                  x2={xEnd}
                  y1={yParNew}
                  y2={yParNew}
                  stroke={newParColor}
                  strokeWidth={2}
                  strokeDasharray="5,3"
                />
              )}

              {/* Original initial IFR ghost curve when parallelShift != 0 */}
              {Math.abs(computed.parallelShift) > 1e-6 && (
                <LinePath
                  data={periods}
                  x={(d) => xScale(d.periodIndex)}
                  y={(d) => yScale(d.initialIfr)}
                  curve={curveMonotoneX}
                  stroke="var(--series-secondary)"
                  strokeOpacity={0.35}
                  strokeWidth={1.4}
                  strokeDasharray="3,3"
                />
              )}

              {/* Active Implied Forward Rate (IFR) curve */}
              <LinePath
                data={periods}
                x={(d) => xScale(d.periodIndex)}
                y={(d) => yScale(d.shiftedIfr)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2.2}
                strokeDasharray="6,4"
              />

              {/* Spot / Zero rate curve */}
              <LinePath
                data={periods}
                x={(d) => xScale(d.periodIndex)}
                y={(d) => yScale(d.spotRate)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Period nodes */}
              {periods.map((row) => {
                const cx = xScale(row.periodIndex);
                const opacity = row.isElapsed ? 0.35 : 1;
                return (
                  <g key={`node-${row.periodIndex}`} opacity={opacity}>
                    <circle
                      cx={cx}
                      cy={yScale(row.shiftedIfr)}
                      r={2.8}
                      fill="var(--bg-surface)"
                      stroke="var(--series-secondary)"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={cx}
                      cy={yScale(row.spotRate)}
                      r={3}
                      fill="var(--accent-primary)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.2}
                    />
                  </g>
                );
              })}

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
                tickValues={isCompact ? [1, Math.ceil(totalN / 2), totalN] : xTickValues}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `P${Math.round(Number(v))}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Settlement period"
                labelOffset={22}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />
            </Group>
          );
        }}
      </PlotFrame>

      {/* Secondary Compact Panel: Periodic Net Settlement Bars */}
      <PlotFrame
        title="Periodic net swap settlement cash flows by settlement period"
        height={barPlotHeight}
        minHeight={120}
        margin={{ top: 10, right: 24, bottom: 32, left: 58 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xBand = scaleBand<number>({
            domain: periods.map((p) => p.periodIndex),
            range: [0, innerWidth],
            padding: 0.28,
          });
          const yBar = scaleLinear<number>({
            domain: [-settlePad, settlePad],
            range: [innerHeight, 0],
            nice: true,
          });
          const yZero = yBar(0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yBar}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={3}
              />

              <line
                x1={0}
                x2={innerWidth}
                y1={yZero}
                y2={yZero}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />

              {periods.map((row) => {
                const bx = xBand(row.periodIndex) ?? 0;
                const bw = Math.max(3, xBand.bandwidth());
                const by = yBar(row.periodicSettlement);
                const top = Math.min(by, yZero);
                const barH = Math.max(1.5, Math.abs(by - yZero));
                const isPos = row.periodicSettlement >= 0;
                return (
                  <rect
                    key={`bar-${row.periodIndex}`}
                    x={bx}
                    y={top}
                    width={bw}
                    height={barH}
                    rx={1.5}
                    fill={isPos ? 'var(--semantic-positive)' : 'var(--semantic-negative)'}
                    fillOpacity={row.isElapsed ? 0.28 : 0.82}
                  />
                );
              })}

              <AxisLeft
                scale={yBar}
                numTicks={3}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatAxisMoney(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Net CF"
                labelOffset={44}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              <AxisBottom
                top={innerHeight}
                scale={xBand}
                tickValues={isCompact ? [1, totalN] : xTickValues}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `P${v}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
              />
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend matching exact stroke/fill styles */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Spot zero curve (zᵢ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Implied forward (IFRᵢ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-4 bg-[var(--text-primary)]" />
          Original par s_N ({(computed.originalParRate * 100).toFixed(2)}%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-positive)]/25 border border-[var(--semantic-positive)]/60" />
          Favorable FRA strip
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-negative)]/25 border border-[var(--semantic-negative)]/60" />
          Unfavorable FRA strip
        </span>
      </div>

      {/* Quiet MTM decomposition & synthetic fixed summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="text-[var(--text-secondary)]">
          MTM decomposition ({computed.remainingPeriods} of {totalN} periods remaining)
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num text-[12px]">
          <span className="text-[var(--text-primary)]">
            V<sub className="text-[10px]">{computed.elapsedPeriods}</sub> = {formatCompactMoney(computed.mtmValue)}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="text-[var(--text-secondary)]">
            Roll-down {formatCompactMoney(computed.rollDownMtm)}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="text-[var(--text-secondary)]">
            Shift {formatCompactMoney(computed.shiftMtm)}
          </span>
        </div>
      </div>
    </div>
  );
}
