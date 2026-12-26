'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Bar, Line, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutBox,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  FiscalMultiplierOutput,
  FiscalMultiplierParams,
} from '@/math/economics/fiscal-multiplier';

function fmtBillions(val: number, maxAbs: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (maxAbs < 12) return `${sign}$${abs.toFixed(1)}B`;
  return `${sign}$${abs.toFixed(0)}B`;
}

function fmtSignedShort(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  return abs < 20 ? `${sign}$${abs.toFixed(2)}B` : `${sign}$${abs.toFixed(1)}B`;
}

export function FiscalMultiplierChart({
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<FiscalMultiplierParams, FiscalMultiplierOutput>) {
  const isBalanced = computed.policyMode === 1;
  const isContraction = computed.spendingImpulse < 0;

  const yDomain = useMemo<[number, number]>(() => {
    const vals: number[] = [0, computed.asymptoteDeltaY];
    for (const pt of computed.series) {
      vals.push(pt.roundDeltaY, pt.cumulativeDeltaY, pt.benchmarkCumulativeDeltaY);
    }
    if (computed.policyMode === 0) {
      // Include enough room for the benchmark curve; clamp only if ΔG === 0.
      vals.push(computed.benchmarkAsymptoteDeltaY * 0.92);
    } else {
      vals.push(computed.benchmarkAsymptoteDeltaY);
    }
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    if (Math.abs(rawMax - rawMin) < 1e-6) {
      return [-1, 1];
    }
    const span = rawMax - rawMin;
    const padLow = rawMin < 0 ? span * 0.12 : 0;
    const padHigh = rawMax > 0 ? span * 0.12 : 0;
    return [rawMin - padLow, rawMax + padHigh];
  }, [computed]);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.multiplierGrid}
        xLabel="Marginal propensity to consume (c)"
        yLabel="Net tax rate (t)"
        formatX={(x) => x.toFixed(2)}
        formatY={(y) => `${Math.round(y * 100)}%`}
        formatValue={(v) => `${v.toFixed(2)}x`}
        formatLegendValue={(v) => `${v.toFixed(1)}x`}
        xShortLabel="c"
        yShortLabel="t"
        valuePrefix="k_G = "
        currentX={computed.mpc}
        currentY={computed.taxRate}
        onSelectPoint={(x, y) => {
          onChangeParams({
            mpc: Math.round(x * 100) / 100,
            taxRate: Math.round(y * 100) / 100,
          });
        }}
        footnote={`Current k_G = ${computed.fiscalMultiplier.toFixed(2)}x at c = ${computed.mpc.toFixed(2)}, t = ${Math.round(computed.taxRate * 100)}% · Click cell to update`}
        ariaLabel="Fiscal multiplier sensitivity heatmap across marginal propensity to consume c and net tax rate t"
        height={height}
      />
    );
  }

  const maxAbsY = Math.max(Math.abs(yDomain[0]), Math.abs(yDomain[1]), 1);
  const mainHeight = isBalanced ? Math.max(280, height - 66) : height;
  const benchmarkLabel = isBalanced
    ? `Debt-financed (${computed.fiscalMultiplier.toFixed(2)}x)`
    : `No-tax benchmark (${computed.simpleMultiplier.toFixed(1)}x)`;

  const activeBarColor = isContraction
    ? 'var(--semantic-negative)'
    : 'var(--accent-primary)';
  const activeCurveColor = isContraction
    ? 'var(--semantic-negative)'
    : 'var(--accent-primary)';

  return (
    <div>
      {isBalanced && (
        <div className="mb-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              Balanced-budget impulse (ΔG = ΔT = {fmtSignedShort(computed.spendingImpulse)})
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
              ΔC₀ {fmtSignedShort(-computed.balancedBudget.consumptionDrop)} · Net ΔAD₀{' '}
              {fmtSignedShort(computed.balancedBudget.initialNetImpulse)} · k_BB = 1.00x
            </span>
          </div>
        </div>
      )}

      <PlotFrame
        title="Round-by-round geometric spending bars and cumulative GDP expansion curve"
        height={mainHeight}
        margin={{ top: 22, right: 24, bottom: 52, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const roundLabels = computed.series.map((d) => String(d.round));
          const xScale = scaleBand<string>({
            domain: roundLabels,
            range: [0, innerWidth],
            paddingInner: 0.32,
            paddingOuter: 0.16,
          });
          const yScale = scaleLinear<number>({
            domain: yDomain,
            range: [innerHeight, 0],
            nice: true,
          });

          const bandW = xScale.bandwidth();
          const xCenter = (round: number) =>
            (xScale(String(round)) ?? 0) + bandW / 2;
          const zeroY = yScale(0);
          const asymptoteY = yScale(computed.asymptoteDeltaY);
          const benchmarkAsymptoteY = yScale(computed.benchmarkAsymptoteDeltaY);
          const showBenchmarkAsymptote =
            benchmarkAsymptoteY >= -2 && benchmarkAsymptoteY <= innerHeight + 2;

          const lastPoint = computed.series[computed.series.length - 1];
          const lastX = lastPoint ? xCenter(lastPoint.round) : innerWidth;
          const lastActiveY = lastPoint ? yScale(lastPoint.cumulativeDeltaY) : zeroY;
          const lastBenchY = lastPoint
            ? yScale(lastPoint.benchmarkCumulativeDeltaY)
            : zeroY;

          const avoidBoxes: CalloutBox[] = computed.series.map((pt) => {
            const x = xScale(String(pt.round)) ?? 0;
            const yTop = Math.min(yScale(pt.roundDeltaY), zeroY);
            const barH = Math.abs(yScale(pt.roundDeltaY) - zeroY);
            return { x, y: yTop, width: bandW, height: Math.max(1, barH) };
          });

          const curveSamples: CalloutPoint[] = [
            ...computed.series.map((pt) => ({
              x: xCenter(pt.round),
              y: yScale(pt.cumulativeDeltaY),
            })),
            ...computed.series.map((pt) => ({
              x: xCenter(pt.round),
              y: yScale(pt.benchmarkCumulativeDeltaY),
            })),
          ];

          const avoidPoints: CalloutPoint[] = lastPoint
            ? [
                { x: lastX, y: lastActiveY },
                { x: lastX, y: lastBenchY },
              ]
            : [];

          const calloutRequests: CalloutRequest[] = [];
          if (!isCompact && lastPoint && Math.abs(computed.spendingImpulse) > 1e-6) {
            calloutRequests.push({
              id: 'active-asymptote',
              target: { x: innerWidth * 0.28, y: asymptoteY },
              lines: [
                {
                  text: isBalanced
                    ? `k_BB·ΔG = ${fmtSignedShort(computed.asymptoteDeltaY)}`
                    : `k_G·ΔG = ${fmtSignedShort(computed.asymptoteDeltaY)}`,
                  fill: activeCurveColor,
                },
                {
                  text: `${(computed.convergenceFraction * 100).toFixed(0)}% reached by n=${lastPoint.round}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: isContraction
                ? ['below', 'bottom-right', 'bottom-left']
                : ['above', 'top-left', 'below'],
              priority: 3,
            });

            if (Math.abs(computed.asymptoteDeltaY - computed.benchmarkAsymptoteDeltaY) > 0.05) {
              calloutRequests.push({
                id: 'benchmark-curve',
                target: { x: xCenter(Math.floor(computed.series.length * 0.72)), y: yScale(computed.series[Math.floor(computed.series.length * 0.72)]!.benchmarkCumulativeDeltaY) },
                lines: [
                  {
                    text: isBalanced
                      ? `Debt-financed ${computed.fiscalMultiplier.toFixed(2)}x`
                      : `No-tax ${computed.simpleMultiplier.toFixed(1)}x`,
                    fill: 'var(--series-secondary)',
                  },
                ],
                preferredPlacements: isContraction
                  ? ['below', 'left', 'bottom-left']
                  : ['above', 'left', 'top-left'],
                priority: 2,
              });
            }
          }

          const callouts =
            calloutRequests.length > 0
              ? resolveCalloutLayout({
                  requests: calloutRequests,
                  avoidPoints,
                  avoidBoxes,
                  curveSamples,
                  innerWidth,
                  innerHeight,
                })
              : [];

          const tickStep = isCompact
            ? Math.max(2, Math.ceil(computed.rounds / 5))
            : computed.rounds > 14
              ? 2
              : 1;
          const xTickValues = roundLabels.filter((_, idx) => idx % tickStep === 0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-hairline)"
                strokeDasharray="2 3"
              />

              {/* Zero baseline */}
              <Line
                from={{ x: 0, y: zeroY }}
                to={{ x: innerWidth, y: zeroY }}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />

              {/* Benchmark dashed asymptote (clipped to plot bounds) */}
              {showBenchmarkAsymptote && (
                <Line
                  from={{ x: 0, y: benchmarkAsymptoteY }}
                  to={{ x: innerWidth, y: benchmarkAsymptoteY }}
                  stroke="var(--series-secondary)"
                  strokeOpacity={0.45}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
              )}

              {/* Active limiting asymptote */}
              <Line
                from={{ x: 0, y: asymptoteY }}
                to={{ x: innerWidth, y: asymptoteY }}
                stroke={activeCurveColor}
                strokeOpacity={0.75}
                strokeWidth={1.25}
                strokeDasharray="6 4"
              />

              {/* Round-by-round geometric spending bars ΔY_n */}
              {computed.series.map((pt) => {
                const x = xScale(String(pt.round)) ?? 0;
                const yVal = yScale(pt.roundDeltaY);
                const yTop = Math.min(yVal, zeroY);
                const barH = Math.max(0.5, Math.abs(yVal - zeroY));
                return (
                  <Bar
                    key={pt.round}
                    x={x}
                    y={yTop}
                    width={bandW}
                    height={barH}
                    rx={2}
                    fill={activeBarColor}
                    fillOpacity={pt.round === 0 ? 0.55 : 0.28}
                    stroke={activeBarColor}
                    strokeOpacity={0.6}
                    strokeWidth={0.75}
                  />
                );
              })}

              {/* Ghost dashed benchmark cumulative curve */}
              <LinePath
                data={computed.series}
                x={(d) => xCenter(d.round)}
                y={(d) => yScale(d.benchmarkCumulativeDeltaY)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2}
                strokeDasharray="5 4"
                fill="none"
              />

              {/* Active cumulative GDP expansion curve */}
              <LinePath
                data={computed.series}
                x={(d) => xCenter(d.round)}
                y={(d) => yScale(d.cumulativeDeltaY)}
                curve={curveMonotoneX}
                stroke={activeCurveColor}
                strokeWidth={2.5}
                fill="none"
              />

              {/* Round data markers on active cumulative curve */}
              {computed.series.map((pt) => (
                <circle
                  key={`dot-${pt.round}`}
                  cx={xCenter(pt.round)}
                  cy={yScale(pt.cumulativeDeltaY)}
                  r={pt.round === 0 || pt.round === computed.rounds - 1 ? 4 : 2.5}
                  fill="var(--bg-surface)"
                  stroke={activeCurveColor}
                  strokeWidth={2}
                />
              ))}

              {/* Final benchmark endpoint marker */}
              {lastPoint && (
                <circle
                  cx={lastX}
                  cy={lastBenchY}
                  r={3.5}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={1.75}
                />
              )}

              {!isCompact && callouts.length > 0 && (
                <ChartCalloutLayer callouts={callouts} />
              )}

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                tickValues={xTickValues}
                stroke="var(--border-strong)"
                tickStroke="var(--border-hairline)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                  dy: '0.25em',
                })}
                label={isCompact ? 'Round (n)' : 'Spending round (n = 0 is initial impulse)'}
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
                tickFormat={(v) => fmtBillions(Number(v), maxAbsY)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Output change ΔY ($B)"
                labelOffset={48}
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
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px] border"
            style={{
              backgroundColor: activeBarColor,
              borderColor: activeBarColor,
              opacity: 0.4,
            }}
          />
          Round impulse (ΔYₙ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-[2.5px] w-4"
            style={{ backgroundColor: activeCurveColor }}
          />
          {isBalanced ? 'Balanced-budget cumulative ΔY' : 'Tax-adjusted cumulative ΔY'}
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-0 w-4 border-t-2 border-dashed"
            style={{ borderColor: activeCurveColor }}
          />
          {isBalanced
            ? `Limit k_BB·ΔG (${fmtSignedShort(computed.asymptoteDeltaY)})`
            : `Limit k_G·ΔG (${fmtSignedShort(computed.asymptoteDeltaY)})`}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          {benchmarkLabel}
        </span>
      </div>
    </div>
  );
}
