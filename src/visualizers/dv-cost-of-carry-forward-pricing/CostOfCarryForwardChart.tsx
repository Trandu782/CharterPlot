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
import { useCostOfCarryGrid } from '@/engine/use-surface-grid';
import {
  computeCostOfCarryGrid,
  type CostOfCarryOutput,
  type CostOfCarryParams,
} from '@/math/derivatives/cost-of-carry-forward';

function formatPriceValue(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Math.abs(value) < 10) return value.toFixed(4);
  if (Math.abs(value) >= 1000) return value.toFixed(0);
  return value.toFixed(2);
}

function formatBasisValue(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const sign = value > 0 ? '+' : '';
  if (Math.abs(value) < 1) return `${sign}${value.toFixed(4)}`;
  return `${sign}${value.toFixed(2)}`;
}

export function CostOfCarryForwardChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<CostOfCarryParams, CostOfCarryOutput>) {
  const fallbackBasisGrid = useMemo(
    () =>
      computeCostOfCarryGrid(
        {
          mode: params.mode,
          spotPrice: params.spotPrice,
          riskFreeRate: params.riskFreeRate,
          foreignRate: params.foreignRate,
          pvIncome: params.pvIncome,
          pvStorageCost: params.pvStorageCost,
          dividendYield: params.dividendYield,
          carryCostRate: params.carryCostRate,
          maturity: params.maturity,
          marketForwardPrice: params.marketForwardPrice,
        },
        26,
      ),
    [
      params.mode,
      params.spotPrice,
      params.riskFreeRate,
      params.foreignRate,
      params.pvIncome,
      params.pvStorageCost,
      params.dividendYield,
      params.carryCostRate,
      params.maturity,
      params.marketForwardPrice,
    ],
  );
  const basisGrid = useCostOfCarryGrid(
    params,
    fallbackBasisGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={basisGrid}
        xLabel="Net carry rate (r + c − i, or r_f − r_d)"
        yLabel="Time to maturity (T, years)"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${y.toFixed(2)}y`}
        formatValue={formatBasisValue}
        formatLegendValue={formatBasisValue}
        xShortLabel="Carry"
        yShortLabel="T"
        valuePrefix="Basis "
        currentX={computed.netCarryRate}
        currentY={computed.maturity}
        footnote="Basis F₀(T) − S₀ = 0 separates contango (> 0) from backwardation (< 0) · Click any cell to set T"
        ariaLabel="Forward basis sensitivity heatmap across net carry rate and maturity T"
        height={height}
        onSelectPoint={(_carry, selectedT) => {
          onChangeParams({
            maturity: Number(Math.max(0.05, Math.min(5.0, selectedT)).toFixed(2)),
          });
        }}
      />
    );
  }

  const curve = computed.curve;
  const allPrices = [
    computed.spotPrice,
    computed.marketForwardPrice,
    computed.noArbitrageForward,
    ...curve.flatMap((pt) => [
      pt.baselineForward,
      pt.costDominatedForward,
      pt.benefitDominatedForward,
      pt.activeForward,
    ]),
  ];
  const rawMin = Math.min(...allPrices);
  const rawMax = Math.max(...allPrices);
  const span = Math.max(computed.spotPrice * 0.04, rawMax - rawMin);
  const pad = span * 0.14;
  const yMin = Math.max(0, rawMin - pad);
  const yMax = rawMax + pad;

  const plotHeight = Math.max(290, height - 96);

  const modeLabel =
    computed.mode === 'continuous-index'
      ? 'Continuous index carry'
      : computed.mode === 'fx-continuous'
        ? 'Continuous FX parity'
        : 'Discrete cost of carry';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {modeLabel} · {computed.carryRegime}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          S₀ {formatPriceValue(computed.spotPrice)} · F₀(T) {formatPriceValue(computed.noArbitrageForward)} · F_mkt {formatPriceValue(computed.marketForwardPrice)}
        </span>
      </div>

      <PlotFrame
        title="Forward price term-structure fan comparing risk-free baseline, cost-dominated curve, benefit-dominated curve, active no-arbitrage curve, and observed market forward probe"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 22, right: 26, bottom: 50, left: 68 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, computed.horizonMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xT = xScale(computed.maturity);
          const ySpot = yScale(computed.spotPrice);
          const yNoArb = yScale(computed.noArbitrageForward);
          const yMkt = yScale(computed.marketForwardPrice);
          const hasArb = computed.arbitrageDirection !== 'fair-value';

          const curveSamples: CalloutPoint[] = [];
          for (const pt of curve) {
            const x = xScale(pt.t);
            curveSamples.push(
              { x, y: yScale(pt.activeForward) },
              { x, y: yScale(pt.baselineForward) },
              { x, y: yScale(pt.costDominatedForward) },
              { x, y: yScale(pt.benefitDominatedForward) },
            );
          }

          const avoidPoints: CalloutPoint[] = [
            { x: 0, y: ySpot },
            { x: xT, y: yNoArb },
            { x: xT, y: yMkt },
          ];

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'no-arb-point',
              target: { x: xT, y: yNoArb },
              lines: [
                {
                  text: `F₀(${computed.maturity.toFixed(2)}y) = ${formatPriceValue(computed.noArbitrageForward)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `Net carry ${(computed.netCarryRate * 100).toFixed(2)}%`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-right', 'top-left', 'below', 'left'],
              priority: 9,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 10,
              gapY: 12,
              stroke: 'var(--accent-primary)',
            },
          ];

          if (hasArb) {
            calloutRequests.push({
              id: 'arb-gap-probe',
              target: { x: xT, y: yMkt },
              lines: [
                {
                  text: `F_mkt ${formatPriceValue(computed.marketForwardPrice)}`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: `Gap ${computed.mispricing > 0 ? '+' : ''}${formatBasisValue(computed.mispricing)}`,
                  fill: 'var(--semantic-positive)',
                },
              ],
              preferredPlacements:
                computed.mispricing > 0
                  ? ['above', 'top-right', 'top-left']
                  : ['below', 'bottom-right', 'bottom-left'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 10,
              gapY: 12,
              stroke: 'var(--series-secondary)',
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
                numTicks={isCompact ? 4 : 6}
              />

              {/* Spot reference line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={ySpot}
                y2={ySpot}
                stroke="var(--border-strong)"
                strokeWidth={1}
                strokeDasharray="3,4"
              />

              {/* Cost-dominated envelope (contango reference) */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.t)}
                y={(d) => yScale(d.costDominatedForward)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={1.6}
                strokeDasharray="5,4"
                strokeOpacity={0.75}
              />

              {/* Benefit-dominated envelope (backwardation reference) */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.t)}
                y={(d) => yScale(d.benefitDominatedForward)}
                curve={curveMonotoneX}
                stroke="var(--semantic-positive)"
                strokeWidth={1.6}
                strokeDasharray="5,4"
                strokeOpacity={0.75}
              />

              {/* Pure risk-free baseline curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.t)}
                y={(d) => yScale(d.baselineForward)}
                curve={curveMonotoneX}
                stroke="var(--text-muted)"
                strokeWidth={1.6}
                strokeDasharray="2,3"
              />

              {/* Active no-arbitrage forward curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.t)}
                y={(d) => yScale(d.activeForward)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Vertical guide at selected maturity T */}
              <line
                x1={xT}
                x2={xT}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1}
                strokeDasharray="3,3"
                strokeOpacity={0.6}
              />

              {/* Arbitrage gap connector segment between F_0(T) and F_mkt */}
              {hasArb && (
                <line
                  x1={xT}
                  x2={xT}
                  y1={yNoArb}
                  y2={yMkt}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.4}
                />
              )}

              {/* Spot anchor */}
              <circle
                cx={0}
                cy={ySpot}
                r={3.8}
                fill="var(--text-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />

              {/* No-arbitrage forward marker */}
              <circle
                cx={xT}
                cy={yNoArb}
                r={4.8}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.8}
              />

              {/* Observed market forward probe marker */}
              <circle
                cx={xT}
                cy={yMkt}
                r={4.8}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.8}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatPriceValue(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Forward price"
                labelOffset={52}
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
                label="Time to maturity (years)"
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
          Active no-arb F₀(T)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-[1.6px] border-dotted border-[var(--text-muted)]" />
          Risk-free baseline
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-[1.6px] border-dashed border-[var(--series-secondary)]" />
          Cost-dominated curve
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-[1.6px] border-dashed border-[var(--semantic-positive)]" />
          Benefit-dominated curve
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--series-secondary)]" />
          Observed F_mkt probe
        </span>
      </div>

      {/* Arbitrage replication leg bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="text-[var(--text-secondary)]">{computed.arbitrageSummary}</span>
        <span className="font-mono-num text-[12px] text-[var(--text-primary)]">
          Profit at T = {formatPriceValue(computed.arbitrageProfit)} per unit
        </span>
      </div>
    </div>
  );
}
