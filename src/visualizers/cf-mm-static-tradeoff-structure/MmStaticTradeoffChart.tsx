'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  closestPointOnBox,
  resolveCalloutLayout,
  type CalloutBox,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useMmValueSurfaceGrid } from '@/engine/use-surface-grid';
import type {
  MmStaticTradeoffOutput,
  MmTradeoffParams,
} from '@/math/corporate-finance/mm-static-tradeoff';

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

function formatCompactDollars(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1000) {
    return `$${(v / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  }
  return `$${v.toFixed(0)}`;
}

export function MmStaticTradeoffChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 460,
}: VisualizerChartProps<MmTradeoffParams, MmStaticTradeoffOutput>) {
  const surfaceGrid = useMmValueSurfaceGrid(
    params,
    computed.valueSurfaceGrid,
    viewMode === 'heatmap-2d' || viewMode === 'surface-3d',
    28,
  );

  const heatmapCurrentX = useMemo(() => {
    if (computed.viewRegime === 3) {
      return computed.debtIssued * 1000;
    }
    return computed.debtIssued;
  }, [computed.debtIssued, computed.viewRegime]);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={surfaceGrid}
        xLabel="Debt issued (D) · Click any solvent cell to update (D, t)"
        yLabel="Corporate tax rate (t)"
        formatX={(x) => formatCompactDollars(x)}
        formatY={(y) => `${(y * 100).toFixed(0)}%`}
        formatValue={(v) => `$${Math.round(v).toLocaleString('en-US')}`}
        formatLegendValue={(v) => formatCompactDollars(v)}
        xShortLabel="D"
        yShortLabel="t"
        valuePrefix="Vₗ "
        currentX={heatmapCurrentX}
        currentY={computed.effectiveTax}
        undefinedLabel="Insolvent (E ≤ 0)"
        footnote="Hatched cells mark insolvency (E = Vₗ − D ≤ 0) · Peak ridge tracks optimal debt D*(t)"
        ariaLabel="Sensitivity heatmap of levered firm value across debt issued and corporate tax rate"
        height={height}
        onSelectPoint={(debt, tax) =>
          onChangeParams({
            debtIssued: Math.max(0, Math.round(debt / 500) * 500),
            taxRate: Math.round(tax * 100) / 100,
          })
        }
      />
    );
  }

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={surfaceGrid}
        caption="Drag to orbit · Scroll to zoom · Height shows levered firm value Vₗ(D, t) across solvent leverage"
        height={height}
      />
    );
  }

  // Mode 3: Boulder, Inc. discrete Static Trade-Off schedule
  if (computed.viewRegime === 3) {
    const schedule = computed.boulderSchedule;
    const rows = schedule.rows;
    const maxVal = Math.max(
      schedule.unleveredValue + 4,
      ...rows.map((row) => Math.max(row.vlMmTax, row.vlActual)),
    );
    const minVal = Math.max(
      0,
      Math.floor((Math.min(schedule.unleveredValue, ...rows.map((r) => r.vlActual)) - 6) / 5) * 5,
    );

    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Boulder discrete trade-off schedule (Vᵤ = ${schedule.unleveredValue.toFixed(1)}M · t ={' '}
            {(schedule.taxRate * 100).toFixed(0)}% · Unlevered WACC{' '}
            {(schedule.unleveredWacc * 100).toFixed(2)}%)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--semantic-positive)]">
            Optimal tier: D* = ${schedule.optimalDebt}M · Vₗ* = ${schedule.optimalFirmValue.toFixed(1)}M
          </span>
        </div>

        <PlotFrame
          title="Boulder discrete firm value schedule across debt levels highlighting optimal debt D*"
          height={height <= 260 ? Math.max(185, height - 24) : Math.max(300, height - 62)}
          margin={{ top: 26, right: 24, bottom: 58, left: 58 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const labels = rows.map((r) => `$${r.debt}M`);
            const xScale = scaleBand<string>({
              domain: labels,
              range: [0, innerWidth],
              padding: 0.3,
            });
            const yScale = scaleLinear<number>({
              domain: [minVal, maxVal * 1.07],
              range: [innerHeight, 0],
              nice: true,
            });

            const vuY = yScale(schedule.unleveredValue);
            const barBoxes: CalloutBox[] = [];
            const calloutRequests: CalloutRequest[] = [];

            for (const row of rows) {
              const label = `$${row.debt}M`;
              const bx = xScale(label) ?? 0;
              const bw = xScale.bandwidth();
              const by = yScale(row.vlActual);
              const bh = Math.max(0, innerHeight - by);
              barBoxes.push({ x: bx, y: by, width: bw, height: bh });

              if (!isCompact || row.isOptimal || row.debt === schedule.selectedRow.debt) {
                calloutRequests.push({
                  id: `boulder-${row.debt}`,
                  target: { x: bx + bw / 2, y: by },
                  lines: row.isOptimal
                    ? [
                        { text: `$${row.vlActual.toFixed(1)}M (D*)`, fill: 'var(--semantic-positive)' },
                      ]
                    : [
                        {
                          text: `$${row.vlActual.toFixed(1)}M`,
                          fill:
                            row.debt === schedule.selectedRow.debt
                              ? 'var(--accent-primary)'
                              : 'var(--text-secondary)',
                        },
                      ],
                  preferredPlacements: ['above', 'below'],
                  priority: row.isOptimal ? 10 : row.debt === schedule.selectedRow.debt ? 6 : 2,
                  fontSize: 11,
                  lineHeight: 13,
                  padX: 5,
                  padY: 3,
                  gapX: 0,
                  gapY: 6,
                });
              }
            }

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidBoxes: barBoxes,
              innerWidth,
              innerHeight,
              boxMargin: 4,
              edgePad: 6,
            }).map((c) => {
              const edge = closestPointOnBox(c.box, c.target);
              const displaced =
                Math.abs(edge.x - c.target.x) > 4 || Math.abs(edge.y - c.target.y) > 12;
              return { ...c, showLeader: displaced };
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

                {/* Unlevered V_U reference line */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={vuY}
                  y2={vuY}
                  stroke="var(--text-muted)"
                  strokeWidth={1.25}
                  strokeDasharray="5,4"
                />
                <text
                  x={innerWidth - 4}
                  y={vuY - 5}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  Vᵤ = ${schedule.unleveredValue.toFixed(0)}M
                </text>

                {rows.map((row, idx) => {
                  const rect = barBoxes[idx];
                  if (!rect) return null;
                  const mmTaxY = yScale(row.vlMmTax);
                  const isSelected = row.debt === schedule.selectedRow.debt;
                  const fill = row.isOptimal
                    ? 'var(--semantic-positive)'
                    : isSelected
                      ? 'var(--accent-primary)'
                      : 'var(--accent-primary)';
                  const fillOpacity = row.isOptimal ? 0.92 : isSelected ? 0.85 : 0.45;

                  return (
                    <g
                      key={row.debt}
                      className="cursor-pointer"
                      onClick={() => onChangeParams({ debtIssued: row.debt * 1000 })}
                    >
                      {/* Ghost bar up to MM-with-Tax (V_U + tD) showing distress drag */}
                      {mmTaxY < rect.y && (
                        <rect
                          x={rect.x + rect.width * 0.14}
                          y={mmTaxY}
                          width={rect.width * 0.72}
                          height={Math.max(0, rect.y - mmTaxY)}
                          rx={3}
                          fill="var(--semantic-negative)"
                          fillOpacity={0.16}
                          stroke="var(--semantic-negative)"
                          strokeWidth={1}
                          strokeDasharray="3,2"
                        />
                      )}

                      {/* Actual firm value V_L bar */}
                      <rect
                        x={rect.x}
                        y={rect.y}
                        width={rect.width}
                        height={rect.height}
                        rx={4}
                        fill={fill}
                        fillOpacity={fillOpacity}
                        stroke={isSelected ? 'var(--text-primary)' : 'none'}
                        strokeWidth={isSelected ? 1.5 : 0}
                      />
                    </g>
                  );
                })}

                <ChartCalloutLayer callouts={callouts} />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `$${Number(v).toFixed(0)}M`}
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
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Discrete debt issued D ($ millions) · Click a bar to inspect"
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

        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
            Optimal tier (D* = $20M, Vₗ* = $49.5M)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)] opacity-80" />
            Actual firm value Vₗ = Vᵤ + tD − PV(Distress)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-dashed border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)]" />
            PV(Distress) drag from MM with-tax line
          </span>
        </div>
      </div>
    );
  }

  // Modes 0, 1, 2: Synchronized 2-panel 2D chart
  const topHeight =
    height <= 260 ? Math.max(150, Math.round(height * 0.72)) : Math.max(210, Math.round(height * 0.48));
  const bottomHeight =
    height <= 260 ? Math.max(150, Math.round(height * 0.72)) : Math.max(220, Math.round(height * 0.52));

  const costCurve = computed.costOfCapitalCurve;
  const valueCurve = computed.firmValueCurve;

  const maxDe = costCurve[costCurve.length - 1]?.deRatio ?? 3;
  const maxRate = Math.max(
    computed.re * 1.15,
    computed.unleveredCost * 1.6,
    ...costCurve.map((pt) => Math.max(pt.reNoTax, pt.reWithTax)),
  );

  const maxDebtPlot = valueCurve[valueCurve.length - 1]?.debt ?? Math.max(1000, computed.vuNoTax);
  const allValues = valueCurve.flatMap((pt) => [pt.vu, pt.vlMmTax, pt.vlActual]);
  const minFirmVal = Math.max(0, Math.min(...allValues) * 0.88);
  const maxFirmVal = Math.max(computed.vuWithTax * 1.15, ...allValues) * 1.06;

  const isNoTaxMode = computed.viewRegime === 1;
  const showTaxComparison = params.taxRate > 0.0001;

  return (
    <div className="space-y-3">
      {/* Top Panel: Cost of Capital (r_e, WACC, r_0, r_d) vs D/E */}
      <div>
        <div className="mb-1 flex items-center justify-between px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Cost of capital vs. debt-to-equity (MM Proposition II)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Active D/E = {computed.deRatio.toFixed(2)}x · rₑ = {(computed.re * 100).toFixed(2)}% · WACC ={' '}
            {(computed.wacc * 100).toFixed(2)}%
          </span>
        </div>

        <PlotFrame
          title="Cost of equity r_e and WACC versus debt-to-equity ratio comparing no-tax and with-tax regimes"
          height={topHeight}
          minHeight={height <= 260 ? 145 : 190}
          margin={{ top: 18, right: 22, bottom: 48, left: 56 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [0, maxDe],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [0, maxRate * 1.06],
              range: [innerHeight, 0],
              nice: true,
            });

            const activeDeX = xScale(Math.min(maxDe, computed.deRatio));
            const activeReY = yScale(computed.re);
            const activeWaccY = yScale(computed.wacc);
            const r0Y = yScale(computed.unleveredCost);
            const rdY = yScale(computed.debtCost);

            const curveSamples: CalloutPoint[] = [];
            for (let i = 0; i < costCurve.length; i += 3) {
              const pt = costCurve[i]!;
              curveSamples.push(
                { x: xScale(pt.deRatio), y: yScale(pt.reWithTax) },
                { x: xScale(pt.deRatio), y: yScale(pt.reNoTax) },
                { x: xScale(pt.deRatio), y: yScale(pt.waccWithTax) },
              );
            }

            const calloutRequests: CalloutRequest[] = [
              {
                id: 'active-re',
                target: { x: activeDeX, y: activeReY },
                lines: [
                  {
                    text: `rₑ ${(computed.re * 100).toFixed(2)}%`,
                    fill: 'var(--accent-primary)',
                  },
                ],
                preferredPlacements: ['top-left', 'top-right', 'left', 'right'],
                priority: 10,
                fontSize: 11,
                lineHeight: 14,
                padX: 7,
                padY: 4,
                gapX: 10,
                gapY: 10,
                stroke: 'var(--accent-primary)',
              },
              {
                id: 'active-wacc',
                target: { x: activeDeX, y: activeWaccY },
                lines: [
                  {
                    text: `WACC ${(computed.wacc * 100).toFixed(2)}%`,
                    fill: 'var(--series-secondary)',
                  },
                ],
                preferredPlacements: ['bottom-right', 'bottom-left', 'right', 'left'],
                priority: 9,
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
              avoidPoints: [
                { x: activeDeX, y: activeReY },
                { x: activeDeX, y: activeWaccY },
              ],
              curveSamples,
              innerWidth,
              innerHeight,
              boxMargin: 6,
              edgePad: 6,
            });

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 3 : 4}
                />
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Pre-tax cost of debt r_d reference */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={rdY}
                  y2={rdY}
                  stroke="var(--text-muted)"
                  strokeWidth={1.1}
                  strokeDasharray="2,3"
                />
                <text
                  x={innerWidth - 4}
                  y={rdY - 4}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  r_d {(computed.debtCost * 100).toFixed(1)}%
                </text>

                {/* Unlevered cost r_0 (= WACC without taxes) */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={r0Y}
                  y2={r0Y}
                  stroke="var(--semantic-positive)"
                  strokeWidth={isNoTaxMode ? 2 : 1.3}
                  strokeDasharray={isNoTaxMode ? undefined : '5,4'}
                />

                {/* r_e (No Taxes) line */}
                <LinePath
                  data={costCurve}
                  x={(d) => xScale(d.deRatio)}
                  y={(d) => yScale(d.reNoTax)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={isNoTaxMode ? 2.25 : 1.4}
                  strokeOpacity={isNoTaxMode ? 1 : 0.45}
                  strokeDasharray={isNoTaxMode ? undefined : '4,4'}
                />

                {/* r_e (With Taxes) & WACC (With Taxes) */}
                {showTaxComparison && (
                  <>
                    <LinePath
                      data={costCurve}
                      x={(d) => xScale(d.deRatio)}
                      y={(d) => yScale(d.reWithTax)}
                      curve={curveMonotoneX}
                      stroke="var(--accent-primary)"
                      strokeWidth={isNoTaxMode ? 1.3 : 2.25}
                      strokeOpacity={isNoTaxMode ? 0.5 : 1}
                      strokeDasharray={isNoTaxMode ? '4,3' : undefined}
                    />
                    <LinePath
                      data={costCurve}
                      x={(d) => xScale(d.deRatio)}
                      y={(d) => yScale(d.waccWithTax)}
                      curve={curveMonotoneX}
                      stroke="var(--series-secondary)"
                      strokeWidth={isNoTaxMode ? 1.4 : 2.25}
                      strokeOpacity={isNoTaxMode ? 0.55 : 1}
                      strokeDasharray={isNoTaxMode ? '4,3' : undefined}
                    />
                  </>
                )}

                {/* Vertical active D/E probe */}
                <line
                  x1={activeDeX}
                  x2={activeDeX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="3,3"
                />

                {/* Active markers */}
                <circle
                  cx={activeDeX}
                  cy={activeReY}
                  r={4.5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.75}
                />
                <circle
                  cx={activeDeX}
                  cy={activeWaccY}
                  r={4.5}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.75}
                />

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 3 : 4}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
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
                  tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Debt-to-equity ratio (D / E)"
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
      </div>

      {/* Bottom Panel: Firm Value (V_U, V_U + tD, actual V_L) vs Debt D */}
      <div>
        <div className="mb-1 flex items-center justify-between px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Firm value and static trade-off arch vs. debt issued (MM Proposition I)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {computed.hasInteriorOptimum
              ? `Optimal D* = $${Math.round(computed.optimalDebt).toLocaleString('en-US')} · Vₗ* = $${Math.round(computed.optimalFirmValue).toLocaleString('en-US')}`
              : `Tax shield +$${Math.round(computed.taxShield).toLocaleString('en-US')} · Distress −$${Math.round(computed.pvDistress).toLocaleString('en-US')}`}
          </span>
        </div>

        <PlotFrame
          title="Firm value V_L, MM with-tax line V_U + tD, and unlevered value V_U versus debt issued"
          height={bottomHeight}
          minHeight={height <= 260 ? 145 : 200}
          margin={{ top: 18, right: 22, bottom: 52, left: 56 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [0, maxDebtPlot],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [minFirmVal, maxFirmVal],
              range: [innerHeight, 0],
              nice: true,
            });

            const vuY = yScale(computed.vuWithTax);
            const activeDX = xScale(Math.min(maxDebtPlot, computed.debtIssued));
            const activeVlY = yScale(computed.vlActual);
            const optDX = xScale(Math.min(maxDebtPlot, computed.optimalDebt));
            const optVlY = yScale(computed.optimalFirmValue);

            const curveSamples: CalloutPoint[] = [];
            for (let i = 0; i < valueCurve.length; i += 4) {
              const pt = valueCurve[i]!;
              curveSamples.push(
                { x: xScale(pt.debt), y: yScale(pt.vlActual) },
                { x: xScale(pt.debt), y: yScale(pt.vlMmTax) },
              );
            }

            const avoidPoints: CalloutPoint[] = [{ x: activeDX, y: activeVlY }];
            const calloutRequests: CalloutRequest[] = [
              {
                id: 'active-vl',
                target: { x: activeDX, y: activeVlY },
                lines: [
                  {
                    text: `Vₗ $${Math.round(computed.vlActual).toLocaleString('en-US')}`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text: `D $${Math.round(computed.debtIssued).toLocaleString('en-US')}`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['bottom-left', 'bottom-right', 'top-left', 'top-right'],
                priority: 9,
                fontSize: 11,
                lineHeight: 14,
                padX: 7,
                padY: 4,
                gapX: 10,
                gapY: 10,
                stroke: 'var(--accent-primary)',
              },
            ];

            if (computed.hasInteriorOptimum) {
              avoidPoints.push({ x: optDX, y: optVlY });
              calloutRequests.push({
                id: 'optimal-d-star',
                target: { x: optDX, y: optVlY },
                lines: [
                  {
                    text: `D* $${Math.round(computed.optimalDebt).toLocaleString('en-US')}`,
                    fill: 'var(--semantic-positive)',
                  },
                  {
                    text: `Vₗ* $${Math.round(computed.optimalFirmValue).toLocaleString('en-US')}`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['top-right', 'top-left', 'above'],
                priority: 10,
                fontSize: 11,
                lineHeight: 14,
                padX: 7,
                padY: 4,
                gapX: 10,
                gapY: 10,
                stroke: 'var(--semantic-positive)',
              });
            }

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidPoints,
              curveSamples,
              innerWidth,
              innerHeight,
              boxMargin: 6,
              edgePad: 6,
            });

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 3 : 4}
                />
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Tax-shield wedge between V_U and V_U + tD */}
                {computed.effectiveTax > 0 && (
                  <AreaClosed
                    data={valueCurve}
                    x={(d) => xScale(d.debt)}
                    y0={(d) => yScale(d.vu)}
                    y1={(d) => yScale(d.vlMmTax)}
                    yScale={yScale}
                    curve={curveMonotoneX}
                    fill="var(--semantic-positive)"
                    fillOpacity={0.1}
                  />
                )}

                {/* Distress drag wedge between V_L and V_U + tD */}
                {computed.viewRegime === 0 && computed.distressScale > 0 && (
                  <AreaClosed
                    data={valueCurve}
                    x={(d) => xScale(d.debt)}
                    y0={(d) => yScale(d.vlActual)}
                    y1={(d) => yScale(d.vlMmTax)}
                    yScale={yScale}
                    curve={curveMonotoneX}
                    fill="var(--semantic-negative)"
                    fillOpacity={0.11}
                  />
                )}

                {/* Horizontal unlevered firm value V_U */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={vuY}
                  y2={vuY}
                  stroke="var(--text-muted)"
                  strokeWidth={1.3}
                  strokeDasharray="5,4"
                />
                <text
                  x={6}
                  y={vuY - 5}
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  Vᵤ = {formatCompactDollars(computed.vuWithTax)}
                </text>

                {/* MM With Taxes straight line V_U + tD */}
                {computed.effectiveTax > 0 && (
                  <LinePath
                    data={valueCurve}
                    x={(d) => xScale(d.debt)}
                    y={(d) => yScale(d.vlMmTax)}
                    curve={curveMonotoneX}
                    stroke="var(--series-secondary)"
                    strokeWidth={computed.viewRegime === 2 ? 2.25 : 1.5}
                    strokeDasharray={computed.viewRegime === 2 ? undefined : '5,4'}
                  />
                )}

                {/* Actual firm value curve V_L */}
                <LinePath
                  data={valueCurve}
                  x={(d) => xScale(d.debt)}
                  y={(d) => yScale(d.vlActual)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                />

                {/* Optimal debt D* vertical pin */}
                {computed.hasInteriorOptimum && (
                  <>
                    <line
                      x1={optDX}
                      x2={optDX}
                      y1={optVlY}
                      y2={innerHeight}
                      stroke="var(--semantic-positive)"
                      strokeWidth={1.35}
                      strokeDasharray="4,3"
                    />
                    <circle
                      cx={optDX}
                      cy={optVlY}
                      r={5}
                      fill="var(--semantic-positive)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.75}
                    />
                  </>
                )}

                {/* Active debt D probe */}
                <line
                  x1={activeDX}
                  x2={activeDX}
                  y1={activeVlY}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="3,3"
                />
                <circle
                  cx={activeDX}
                  cy={activeVlY}
                  r={4.75}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.75}
                />

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 3 : 4}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => formatCompactDollars(Number(v))}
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
                  tickFormat={(v) => formatCompactDollars(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Debt issued (D)"
                  labelOffset={24}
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
      </div>

      {/* Quiet inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          Actual Vₗ & active rₑ
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--series-secondary)]" />
          MM with-tax Vᵤ + tD & WACC (with tax)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Unlevered r₀ (no-tax WACC) & optimal D*
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive-soft)] border border-[var(--semantic-positive)]" />
          PV(Tax shield)
        </span>
        {computed.viewRegime === 0 && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative-soft)] border border-[var(--semantic-negative)]" />
            PV(Distress costs)
          </span>
        )}
      </div>
    </div>
  );
}
