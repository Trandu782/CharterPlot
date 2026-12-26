'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft, AxisRight } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { LinePath } from '@visx/shape';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  TvmAmortizationPeParams,
  TvmAmortizationPeResult,
} from '@/math/quant/tvm-amortization-pe';

function formatCompactCurrency(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `$${(val / 1_000).toFixed(0)}k`;
  return `$${val.toFixed(0)}`;
}

export function TvmAmortizationPeChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<TvmAmortizationPeParams, TvmAmortizationPeResult>) {
  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.pe.heatmapGrid}
        xLabel="Required return (r) · Click any valid cell to jump"
        yLabel="Sustainable growth (g)"
        formatX={(x) => `${(x * 100).toFixed(2)}%`}
        formatY={(y) => `${(y * 100).toFixed(2)}%`}
        formatValue={(v) => `${v.toFixed(2)}x`}
        formatLegendValue={(v) => `${v.toFixed(0)}x`}
        xShortLabel="r"
        yShortLabel="g"
        valuePrefix="Fwd P/E "
        currentX={params.requiredReturn}
        currentY={computed.pe.effectiveGrowthRate}
        undefinedLabel="Undefined (r − g < 25 bps)"
        footnote={`Hatched region: r − g < 25 bps · Payout ${(params.payoutRatio * 100).toFixed(0)}% · Market ${params.marketForwardPe.toFixed(1)}x`}
        ariaLabel="Sensitivity heatmap of justified forward P/E across required return and sustainable growth"
        height={height}
        onSelectPoint={(r, g) =>
          onChangeParams({
            requiredReturn: Math.round(r * 400) / 400,
            growthRate: Math.round(g * 400) / 400,
          })
        }
      />
    );
  }

  // Mode 1: Justified P/E Hyperbola
  if (computed.activeChartMode === 1) {
    const curve = computed.pe.hyperbolaCurve;
    const maxY = Math.max(
      40,
      Math.min(100, Math.max(computed.pe.marketForwardPe * 1.6, computed.pe.justifiedForwardPe * 1.3)),
    );
    const activeSpread = Math.max(0.01, Math.min(0.14, computed.pe.spread));
    const activePe = Math.min(maxY, computed.pe.justifiedForwardPe);

    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Justified forward P/E {computed.pe.justifiedForwardPe.toFixed(2)}x vs market {computed.pe.marketForwardPe.toFixed(1)}x
          </span>
          <span
            className="font-mono-num text-[11px]"
            style={{
              color: computed.pe.isOvervalued
                ? 'var(--semantic-negative)'
                : 'var(--semantic-positive)',
            }}
          >
            {computed.pe.isOvervalued ? 'Above justified multiple' : 'Below justified multiple'} · r − g = {computed.pe.spreadBps.toFixed(0)} bps
          </span>
        </div>

        <PlotFrame
          title="Justified forward and trailing P/E hyperbola versus spread r minus g"
          height={Math.max(270, height - 52)}
          margin={{ top: 24, right: 24, bottom: 56, left: 56 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [0.01, 0.14],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [0, maxY],
              range: [innerHeight, 0],
              nice: true,
            });

            const marketY = yScale(Math.min(maxY, computed.pe.marketForwardPe));
            const markerX = xScale(activeSpread);
            const markerY = yScale(activePe);

            const calloutRequests: CalloutRequest[] = isCompact
              ? []
              : [
                  {
                    id: 'active-pe',
                    target: { x: markerX, y: markerY },
                    lines: [
                      {
                        text: `Fwd ${computed.pe.justifiedForwardPe.toFixed(2)}x`,
                        fill: 'var(--accent-primary)',
                      },
                      {
                        text: `r−g ${(computed.pe.spread * 100).toFixed(2)}%`,
                        fill: 'var(--text-muted)',
                      },
                    ],
                    preferredPlacements: ['above', 'right', 'left'],
                    priority: 10,
                  },
                ];

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidBoxes: [],
              innerWidth,
              innerHeight,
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

                {/* Market P/E horizontal reference */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={marketY}
                  y2={marketY}
                  stroke="var(--text-primary)"
                  strokeWidth={1.5}
                  strokeDasharray="5,4"
                  opacity={0.75}
                />
                {!isCompact && (
                  <text
                    x={innerWidth - 6}
                    y={Math.max(12, marketY - 6)}
                    textAnchor="end"
                    fill="var(--text-primary)"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                  >
                    Market {computed.pe.marketForwardPe.toFixed(1)}x
                  </text>
                )}

                {/* Trailing P/E hyperbola */}
                <LinePath
                  data={curve.filter((d) => d.justifiedTrailingPe <= maxY * 1.1)}
                  x={(d) => xScale(d.spread)}
                  y={(d) => yScale(Math.min(maxY, d.justifiedTrailingPe))}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="4,3"
                  curve={curveMonotoneX}
                />

                {/* Forward P/E hyperbola */}
                <LinePath
                  data={curve.filter((d) => d.justifiedForwardPe <= maxY * 1.1)}
                  x={(d) => xScale(d.spread)}
                  y={(d) => yScale(Math.min(maxY, d.justifiedForwardPe))}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                  curve={curveMonotoneX}
                />

                {/* Active coordinate marker */}
                <line
                  x1={markerX}
                  x2={markerX}
                  y1={markerY}
                  y2={innerHeight}
                  stroke="var(--accent-primary)"
                  strokeDasharray="2,3"
                  opacity={0.45}
                />
                <circle
                  cx={markerX}
                  cy={markerY}
                  r={5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />

                <ChartCalloutLayer callouts={callouts} />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}x`}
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
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Discount-growth spread (r − g)"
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

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
            Justified forward P/E
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Justified trailing P/E
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--text-primary)]" />
            Market forward P/E
          </span>
        </div>
      </div>
    );
  }

  // Mode 2: Zero-Coupon Accretion & Perpetuity Benchmark
  if (computed.activeChartMode === 2) {
    const zp = computed.zeroAndPerpetuity;
    const curve = zp.accretionCurve;
    const maxYears = curve[curve.length - 1]?.years ?? 30;
    const minPv = Math.max(
      0,
      Math.min(
        ...curve.map((d) =>
          Math.min(d.pvNegativeYield, d.pvPositiveYield, d.pvActiveLoanRate),
        ),
      ) - 6,
    );
    const maxPv = Math.max(...curve.map((d) => d.pvNegativeYield)) + 4;

    return (
      <div>
        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
            <div className="text-[var(--text-muted)]">10-yr negative-yield zero (-0.05%)</div>
            <div className="font-mono-num text-[14px] font-medium text-[var(--text-primary)]">
              PV₀ ${zp.exampleNegativePv.toFixed(2)} · Implied r {(zp.exampleNegativeImpliedRate * 100).toFixed(2)}%
            </div>
          </div>
          <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
            <div className="text-[var(--text-muted)]">Perpetual bond benchmark (PMT $8.25, r 0.85%)</div>
            <div className="font-mono-num text-[14px] font-medium text-[var(--text-primary)]">
              PV₀ ${zp.perpetuityPv.toFixed(2)} (PMT / r)
            </div>
          </div>
        </div>

        <PlotFrame
          title="Zero-coupon bond pull-to-par price curves across positive, zero, and negative yields"
          height={Math.max(260, height - 74)}
          margin={{ top: 20, right: 24, bottom: 56, left: 56 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            // Plot remaining years to maturity left -> right (T down to 0)
            const xScale = scaleLinear<number>({
              domain: [maxYears, 0],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [minPv, maxPv],
              range: [innerHeight, 0],
              nice: true,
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

                {/* Par = 100 line */}
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.years)}
                  y={(d) => yScale(d.pvZeroYield)}
                  stroke="var(--text-muted)"
                  strokeWidth={1.25}
                  strokeDasharray="4,4"
                />

                {/* Negative yield (-0.05%) */}
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.years)}
                  y={(d) => yScale(d.pvNegativeYield)}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2.2}
                  curve={curveMonotoneX}
                />

                {/* Positive 3% yield */}
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.years)}
                  y={(d) => yScale(d.pvPositiveYield)}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.0}
                  curve={curveMonotoneX}
                />

                {/* Active loan annual rate */}
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.years)}
                  y={(d) => yScale(d.pvActiveLoanRate)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                  curve={curveMonotoneX}
                />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `$${Number(v).toFixed(0)}`}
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
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}y`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Years remaining to maturity (pull to par $100)"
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

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 bg-[var(--semantic-positive)]" />
            Negative yield (-0.05%)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--text-muted)]" />
            Zero yield (Par $100)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 bg-[var(--series-secondary)]" />
            Positive yield (3.00%)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
            Active loan rate ({(params.loanAnnualRate * 100).toFixed(2)}%)
          </span>
        </div>
      </div>
    );
  }

  // Mode 0 (Default): Loan Amortization stacked annual bars + balance decay curve
  const rows = computed.loan.annualSeries;
  const maxAnnualPayment = Math.max(100, ...rows.map((r) => r.totalPayment));
  const maxBalance = Math.max(100, computed.loan.principal);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Level payment ${computed.loan.payment.toFixed(2)}/mo · Total interest {formatCompactCurrency(computed.loan.totalInterest)}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Month 1 Int ${computed.loan.schedule[0]?.interest.toFixed(2) ?? '0.00'} · Month {computed.loan.totalPeriods} Int ${computed.loan.schedule[computed.loan.schedule.length - 1]?.interest.toFixed(2) ?? '0.00'}
        </span>
      </div>

      <PlotFrame
        title="Annual mortgage payment split between interest and principal with remaining balance curve"
        height={Math.max(270, height - 52)}
        margin={{ top: 20, right: 56, bottom: 56, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<number>({
            domain: rows.map((r) => r.year),
            range: [0, innerWidth],
            padding: 0.22,
          });
          const yPayScale = scaleLinear<number>({
            domain: [0, maxAnnualPayment * 1.18],
            range: [innerHeight, 0],
            nice: true,
          });
          const yBalScale = scaleLinear<number>({
            domain: [0, maxBalance * 1.05],
            range: [innerHeight, 0],
            nice: true,
          });

          const tickStep = rows.length > 20 ? 5 : rows.length > 10 ? 2 : 1;
          const xTickValues = rows
            .map((r) => r.year)
            .filter((y) => y === 1 || y % tickStep === 0 || y === rows.length);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yPayScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Stacked Annual Bars: Principal (bottom) + Interest (top) */}
              {rows.map((row) => {
                const bx = xScale(row.year) ?? 0;
                const bw = xScale.bandwidth();
                const prinTop = yPayScale(row.principalPaid);
                const prinH = Math.max(0, innerHeight - prinTop);
                const totalTop = yPayScale(row.principalPaid + row.interest);
                const intH = Math.max(0, prinTop - totalTop);

                return (
                  <g key={row.year}>
                    <rect
                      x={bx}
                      y={prinTop}
                      width={bw}
                      height={prinH}
                      fill="var(--accent-primary)"
                      fillOpacity={0.86}
                    />
                    <rect
                      x={bx}
                      y={totalTop}
                      width={bw}
                      height={intH}
                      fill="var(--series-secondary)"
                      fillOpacity={0.86}
                    />
                  </g>
                );
              })}

              {/* Ending Balance Overlay */}
              <LinePath
                data={rows}
                x={(r) => (xScale(r.year) ?? 0) + xScale.bandwidth() / 2}
                y={(r) => yBalScale(r.endingBalance)}
                stroke="var(--text-primary)"
                strokeWidth={2.0}
                curve={curveMonotoneX}
              />

              <AxisLeft
                scale={yPayScale}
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
              />

              <AxisRight
                left={innerWidth}
                scale={yBalScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCompactCurrency(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'start',
                  dy: '0.33em',
                })}
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                tickValues={xTickValues}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `Y${Number(v)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Loan year (annualized payments left axis · ending balance right axis)"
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Annual principal paid
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Annual interest paid
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--text-primary)]" />
          Remaining loan balance (right axis)
        </span>
      </div>
    </div>
  );
}
