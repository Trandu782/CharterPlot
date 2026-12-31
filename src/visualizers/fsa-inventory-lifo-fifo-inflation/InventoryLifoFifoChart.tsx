'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Area, Bar, LinePath } from '@visx/shape';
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
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  computeInventoryLifoFifoGrid,
  type InventoryLifoFifoOutput,
  type InventoryLifoFifoParams,
} from '@/math/fsa/inventory-lifo-fifo-inflation';

function fmtCompactDollar(v: number): string {
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function InventoryLifoFifoChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<InventoryLifoFifoParams, InventoryLifoFifoOutput>) {
  const heatmapGrid = useMemo(
    () => computeInventoryLifoFifoGrid(params, 26),
    [params],
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Annual price & cost inflation (π) · Click any cell to set (π, g)"
        yLabel="Annual unit growth rate (g)"
        formatX={(x) => `${(x * 100).toFixed(0)}%`}
        formatY={(y) => `${(y * 100).toFixed(0)}%`}
        formatValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}x`}
        formatLegendValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}x`}
        xShortLabel="π"
        yShortLabel="g"
        valuePrefix="TO gap "
        currentX={computed.sanitizedParams.inflationRate}
        currentY={computed.sanitizedParams.unitGrowthRate}
        undefinedLabel="Base layer fully liquidated"
        footnote="Year-5 Inventory Turnover gap (LIFO − FIFO); crosses 0.00x along π = 0%"
        ariaLabel="Year-5 inventory turnover gap heatmap across inflation rate and unit growth rate"
        height={height}
        onSelectPoint={(nextPi, nextG) => {
          onChangeParams({
            mode: 0,
            inflationRate: Math.round(nextPi * 100) / 100,
            unitGrowthRate: Math.round(nextG * 100) / 100,
          });
        }}
      />
    );
  }

  const plotHeight = Math.max(300, height - 68);

  if (computed.mode === 1) {
    return (
      <ReserveConversionView computed={computed} plotHeight={plotHeight} />
    );
  }

  if (computed.mode === 2) {
    return (
      <NrvLcmCorridorView computed={computed} plotHeight={plotHeight} />
    );
  }

  if (computed.mode === 3) {
    return <FifoVsWacView computed={computed} plotHeight={plotHeight} />;
  }

  return (
    <MultiYearDivergenceView computed={computed} plotHeight={plotHeight} />
  );
}

function MultiYearDivergenceView({
  computed,
  plotHeight,
}: {
  computed: InventoryLifoFifoOutput;
  plotHeight: number;
}) {
  const { years, year5, priceRegime, sanitizedParams } = computed;
  const reserveFill =
    priceRegime === 'deflation'
      ? 'var(--semantic-negative)'
      : 'var(--semantic-positive)';

  const regimeBadge =
    priceRegime === 'inflation'
      ? `Inflation (+${(sanitizedParams.inflationRate * 100).toFixed(1)}%): FIFO Inv > LIFO Inv`
      : priceRegime === 'deflation'
        ? `Deflation (${(sanitizedParams.inflationRate * 100).toFixed(1)}%): LIFO Inv > FIFO Inv`
        : 'Zero inflation: LIFO and FIFO coincide';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          5-year ending inventory and inventory turnover divergence
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {regimeBadge}
          {sanitizedParams.liqUnits > 0
            ? ` · Liq. shock ${sanitizedParams.liqUnits.toFixed(0)} units`
            : ''}
        </span>
      </div>

      <PlotFrame
        title="Multi-year LIFO versus FIFO ending inventory curves with LIFO reserve band and annual inventory turnover bars"
        height={plotHeight}
        minHeight={290}
        margin={{ top: 20, right: 24, bottom: 44, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const splitGap = 38;
          const topH = Math.round((innerHeight - splitGap) * 0.56);
          const bottomTop = topH + splitGap;
          const bottomH = Math.max(70, innerHeight - bottomTop);

          const xScale = scaleLinear<number>({
            domain: [1, 5],
            range: [0, innerWidth],
          });

          const invValues = years.flatMap((r) => [r.lifoEndInv, r.fifoEndInv]);
          const invMinRaw = Math.min(...invValues);
          const invMaxRaw = Math.max(...invValues, 10);
          const invPad = Math.max((invMaxRaw - invMinRaw) * 0.25, invMaxRaw * 0.08, 100);
          const yInv = scaleLinear<number>({
            domain: [Math.max(0, invMinRaw - invPad), invMaxRaw + invPad],
            range: [topH, 0],
            nice: true,
          });

          const bandScale = scaleBand<number>({
            domain: years.map((r) => r.year),
            range: [0, innerWidth],
            padding: 0.34,
          });

          const toMax = Math.max(
            ...years.flatMap((r) => [r.lifoTurnover, r.fifoTurnover]),
            1,
          );
          const yTo = scaleLinear<number>({
            domain: [0, toMax * 1.18],
            range: [bottomH, 0],
            nice: true,
          });

          const y5X = xScale(5);
          const y5Fifo = yInv(year5.fifoEndInv);
          const y5Lifo = yInv(year5.lifoEndInv);

          const curveSamples: CalloutPoint[] = years.flatMap((r) => [
            { x: xScale(r.year), y: yInv(r.fifoEndInv) },
            { x: xScale(r.year), y: yInv(r.lifoEndInv) },
          ]);

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'fifo-y5',
              target: { x: y5X, y: y5Fifo },
              lines: [
                {
                  text: `FIFO Y5: ${fmtCompactDollar(year5.fifoEndInv)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `Res: ${fmtCompactDollar(year5.lifoReserve)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'left', 'bottom-left'],
              priority: 10,
              stroke: 'var(--accent-primary)',
            },
            {
              id: 'lifo-y5',
              target: { x: y5X, y: y5Lifo },
              lines: [
                {
                  text: `LIFO Y5: ${fmtCompactDollar(year5.lifoEndInv)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['bottom-left', 'left', 'top-left'],
              priority: 8,
              stroke: 'var(--series-secondary)',
            },
          ];

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints: [
              { x: y5X, y: y5Fifo },
              { x: y5X, y: y5Lifo },
            ],
            curveSamples,
            innerWidth,
            innerHeight: topH,
            boxMargin: 8,
            edgePad: 6,
          });

          const halfBar = Math.max(4, bandScale.bandwidth() / 2 - 2);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Top band: Ending Inventory curves + LIFO Reserve shading */}
              <GridRows
                scale={yInv}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 3 : 4}
              />

              <Area
                data={years}
                x={(d) => xScale(d.year)}
                y0={(d) => yInv(Math.min(d.lifoEndInv, d.fifoEndInv))}
                y1={(d) => yInv(Math.max(d.lifoEndInv, d.fifoEndInv))}
                curve={curveMonotoneX}
                fill={reserveFill}
                fillOpacity={0.14}
              />

              <LinePath
                data={years}
                x={(d) => xScale(d.year)}
                y={(d) => yInv(d.fifoEndInv)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />
              <LinePath
                data={years}
                x={(d) => xScale(d.year)}
                y={(d) => yInv(d.lifoEndInv)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2.2}
                strokeDasharray="6,4"
              />

              {years.map((d) => (
                <g key={d.year}>
                  <circle
                    cx={xScale(d.year)}
                    cy={yInv(d.fifoEndInv)}
                    r={3.5}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={xScale(d.year)}
                    cy={yInv(d.lifoEndInv)}
                    r={3.5}
                    fill="var(--series-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                </g>
              ))}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yInv}
                numTicks={isCompact ? 3 : 4}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => fmtCompactDollar(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Ending Inv."
                labelOffset={46}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              <AxisBottom
                top={topH}
                scale={xScale}
                tickValues={[1, 2, 3, 4, 5]}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `Y${Number(v)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
              />

              {/* Bottom band: Inventory Turnover grouped bars */}
              <Group top={bottomTop}>
                <GridRows
                  scale={yTo}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={3}
                />

                {years.map((d) => {
                  const x0 = bandScale(d.year) ?? 0;
                  const hLifo = bottomH - yTo(d.lifoTurnover);
                  const hFifo = bottomH - yTo(d.fifoTurnover);
                  return (
                    <g key={d.year}>
                      <Bar
                        x={x0}
                        y={yTo(d.lifoTurnover)}
                        width={halfBar}
                        height={Math.max(0, hLifo)}
                        fill="var(--series-secondary)"
                        fillOpacity={0.88}
                        rx={2}
                      />
                      <Bar
                        x={x0 + halfBar + 4}
                        y={yTo(d.fifoTurnover)}
                        width={halfBar}
                        height={Math.max(0, hFifo)}
                        fill="var(--accent-primary)"
                        fillOpacity={0.88}
                        rx={2}
                      />
                      {!isCompact && (
                        <>
                          <text
                            x={x0 + halfBar / 2}
                            y={Math.max(10, yTo(d.lifoTurnover) - 4)}
                            textAnchor="middle"
                            fontSize={9.5}
                            fontFamily="var(--font-mono)"
                            fill="var(--series-secondary)"
                          >
                            {d.lifoTurnover.toFixed(1)}
                          </text>
                          <text
                            x={x0 + halfBar + 4 + halfBar / 2}
                            y={Math.max(10, yTo(d.fifoTurnover) - 4)}
                            textAnchor="middle"
                            fontSize={9.5}
                            fontFamily="var(--font-mono)"
                            fill="var(--accent-primary)"
                          >
                            {d.fifoTurnover.toFixed(1)}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}

                <AxisLeft
                  scale={yTo}
                  numTicks={3}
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
                  label="Turnover"
                  labelOffset={46}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisBottom
                  top={bottomH}
                  scale={bandScale}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `Year ${Number(v)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          FIFO ending inventory / turnover
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          LIFO ending inventory / turnover
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3.5 rounded-[2px]"
            style={{
              backgroundColor: reserveFill,
              opacity: 0.25,
              border: `1px solid ${reserveFill}`,
            }}
          />
          LIFO reserve ({priceRegime === 'deflation' ? 'negative' : 'positive'})
        </span>
      </div>
    </div>
  );
}

function ReserveConversionView({
  computed,
  plotHeight,
}: {
  computed: InventoryLifoFifoOutput;
  plotHeight: number;
}) {
  const c = computed.conversion;
  const items = [
    { key: 'Reported LIFO COGS', value: c.reportedCogs, color: 'var(--series-secondary)' },
    { key: 'Adjusted FIFO COGS', value: c.adjustedCogs, color: 'var(--accent-primary)' },
    { key: 'Avg LIFO Inventory', value: c.avgLifoInv, color: 'var(--series-secondary)' },
    { key: 'Avg FIFO Inventory', value: c.avgFifoInv, color: 'var(--accent-primary)' },
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          LIFO-to-FIFO analyst conversion bridge
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Turnover: {c.reportedTurnover.toFixed(2)}x → {c.adjustedTurnover.toFixed(2)}x · DOH{' '}
          {c.reportedDoh.toFixed(1)}d → {c.adjustedDoh.toFixed(1)}d
        </span>
      </div>

      <PlotFrame
        title="LIFO to FIFO conversion comparing reported versus adjusted COGS and average inventory"
        height={plotHeight}
        minHeight={270}
        margin={{ top: 28, right: 24, bottom: 56, left: 66 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: items.map((i) => i.key),
            range: [0, innerWidth],
            padding: 0.34,
          });
          const maxVal = Math.max(...items.map((i) => i.value), 10);
          const yScale = scaleLinear<number>({
            domain: [0, maxVal * 1.18],
            range: [innerHeight, 0],
            nice: true,
          });

          const avoidBoxes: CalloutBox[] = items.map((d) => ({
            x: xScale(d.key) ?? 0,
            y: yScale(d.value),
            width: xScale.bandwidth(),
            height: innerHeight - yScale(d.value),
          }));

          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'adj-to',
                target: {
                  x: (xScale('Adjusted FIFO COGS') ?? 0) + xScale.bandwidth() / 2,
                  y: yScale(c.adjustedCogs),
                },
                lines: [
                  { text: `ΔRes: ${c.deltaReserve >= 0 ? '+' : ''}${c.deltaReserve.toFixed(0)}`, fill: 'var(--accent-primary)' },
                  { text: `Adj TO: ${c.adjustedTurnover.toFixed(2)}x`, fill: 'var(--text-secondary)' },
                ],
                preferredPlacements: ['top-right', 'above', 'right'],
                priority: 10,
                stroke: 'var(--accent-primary)',
              },
            ],
            avoidBoxes,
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
                numTicks={5}
              />

              {items.map((d) => {
                const x = xScale(d.key) ?? 0;
                const y = yScale(d.value);
                const barH = Math.max(0, innerHeight - y);
                return (
                  <g key={d.key}>
                    <Bar
                      x={x}
                      y={y}
                      width={xScale.bandwidth()}
                      height={barH}
                      fill={d.color}
                      fillOpacity={0.9}
                      rx={3}
                    />
                    <text
                      x={x + xScale.bandwidth() / 2}
                      y={Math.max(12, y - 6)}
                      textAnchor="middle"
                      fontSize={11}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-primary)"
                    >
                      {d.value.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Amount"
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
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(k) => (isCompact ? k.replace('Inventory', 'Inv.') : k)}
                tickLabelProps={() => ({
                  fill: 'var(--text-secondary)',
                  fontSize: isCompact ? 9.5 : 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                })}
              />
            </Group>
          );
        }}
      </PlotFrame>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--series-secondary)]" />
          Reported LIFO basis
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]" />
          Adjusted FIFO basis (excl. write-down)
        </span>
      </div>
    </div>
  );
}

function NrvLcmCorridorView({
  computed,
  plotHeight,
}: {
  computed: InventoryLifoFifoOutput;
  plotHeight: number;
}) {
  const k = computed.corridor;
  const barGroups = [
    { label: '2017 Carry', ifrs: k.ifrsCarrying2017, gaap: k.gaapCarrying2017 },
    { label: '2018 Carry', ifrs: k.ifrsCarrying2018, gaap: k.gaapCarrying2018 },
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          US GAAP LCM corridor caliper and 2-year IFRS vs. US GAAP carrying values
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Market = {k.market.toFixed(2)} ({k.marketBindingSide} binds) · Rebound gap{' '}
          {k.carryingGap2018.toFixed(2)}
        </span>
      </div>

      <PlotFrame
        title="Horizontal US GAAP lower of cost or market caliper and IFRS versus US GAAP carrying values across 2017 and 2018"
        height={plotHeight}
        minHeight={290}
        margin={{ top: 24, right: 26, bottom: 44, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const caliperH = Math.round(innerHeight * 0.36);
          const barTop = caliperH + 40;
          const barH = Math.max(80, innerHeight - barTop);

          const calVals = [k.floor, k.ceiling, k.replCost, k.cost, k.nrv2018];
          const calMin = Math.max(0, Math.min(...calVals) - 0.35);
          const calMax = Math.max(...calVals) + 0.35;
          const xCal = scaleLinear<number>({
            domain: [calMin, calMax],
            range: [0, innerWidth],
            nice: true,
          });

          const yCaliper = caliperH * 0.56;
          const xFloor = xCal(k.floor);
          const xCeil = xCal(k.ceiling);
          const xRc = xCal(k.replCost);
          const xCost = xCal(k.cost);
          const xMarket = xCal(k.market);

          const xBand = scaleBand<string>({
            domain: barGroups.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.36,
          });
          const yCarry = scaleLinear<number>({
            domain: [
              Math.max(0, Math.min(k.floor, k.gaapCarrying2018, k.ifrsCarrying2017) - 0.5),
              Math.max(k.cost, k.nrv2018) + 0.35,
            ],
            range: [barH, 0],
            nice: true,
          });

          const halfW = Math.max(12, xBand.bandwidth() / 2 - 4);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Top: Horizontal LCM Corridor Caliper */}
              <text
                x={0}
                y={10}
                fontSize={11}
                fontFamily="var(--font-sans)"
                fontWeight={600}
                fill="var(--text-secondary)"
              >
                US GAAP Market corridor [Floor = NRV − NP, Ceiling = NRV]
              </text>

              {/* Base rail */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yCaliper}
                y2={yCaliper}
                stroke="var(--border-strong)"
                strokeWidth={1.5}
              />

              {/* Highlighted Floor -> Ceiling corridor */}
              <rect
                x={Math.min(xFloor, xCeil)}
                y={yCaliper - 11}
                width={Math.max(2, Math.abs(xCeil - xFloor))}
                height={22}
                rx={4}
                fill="var(--accent-primary)"
                fillOpacity={0.14}
                stroke="var(--accent-primary)"
                strokeWidth={1.4}
              />

              {/* Floor & Ceiling ticks */}
              <line x1={xFloor} x2={xFloor} y1={yCaliper - 18} y2={yCaliper + 18} stroke="var(--accent-primary)" strokeWidth={2} />
              <line x1={xCeil} x2={xCeil} y1={yCaliper - 18} y2={yCaliper + 18} stroke="var(--accent-primary)" strokeWidth={2} />
              <text x={xFloor} y={yCaliper + 31} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--text-secondary)">
                Floor {k.floor.toFixed(2)}
              </text>
              <text x={xCeil} y={yCaliper - 24} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--accent-primary)">
                NRV {k.ceiling.toFixed(2)}
              </text>

              {/* Historical Cost marker */}
              <line x1={xCost} x2={xCost} y1={yCaliper - 16} y2={yCaliper + 16} stroke="var(--text-primary)" strokeWidth={2} strokeDasharray="3,2" />
              <text x={xCost} y={yCaliper + 31} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--text-primary)">
                Cost {k.cost.toFixed(2)}
              </text>

              {/* Replacement cost & binding Market marker */}
              <circle cx={xRc} cy={yCaliper} r={5} fill="var(--series-secondary)" stroke="var(--bg-surface)" strokeWidth={1.5} />
              <text x={xRc} y={yCaliper + 45} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--series-secondary)">
                RC {k.replCost.toFixed(2)}
              </text>
              {Math.abs(xMarket - xRc) > 4 && (
                <circle cx={xMarket} cy={yCaliper} r={6} fill="none" stroke="var(--accent-primary)" strokeWidth={2} />
              )}

              {/* Bottom: 2017 vs 2018 Carrying Amount Bars */}
              <Group top={barTop}>
                <GridRows
                  scale={yCarry}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={4}
                />

                {/* Cost ceiling reference */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yCarry(k.cost)}
                  y2={yCarry(k.cost)}
                  stroke="var(--text-muted)"
                  strokeWidth={1.2}
                  strokeDasharray="4,4"
                />
                {!isCompact && (
                  <text
                    x={innerWidth - 4}
                    y={yCarry(k.cost) - 5}
                    textAnchor="end"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Original cost {k.cost.toFixed(2)}
                  </text>
                )}

                {barGroups.map((grp) => {
                  const x0 = xBand(grp.label) ?? 0;
                  return (
                    <g key={grp.label}>
                      <Bar
                        x={x0}
                        y={yCarry(grp.ifrs)}
                        width={halfW}
                        height={Math.max(0, barH - yCarry(grp.ifrs))}
                        fill="var(--accent-primary)"
                        fillOpacity={0.9}
                        rx={3}
                      />
                      <Bar
                        x={x0 + halfW + 8}
                        y={yCarry(grp.gaap)}
                        width={halfW}
                        height={Math.max(0, barH - yCarry(grp.gaap))}
                        fill="var(--series-secondary)"
                        fillOpacity={0.9}
                        rx={3}
                      />
                      <text
                        x={x0 + halfW / 2}
                        y={yCarry(grp.ifrs) - 5}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        fill="var(--accent-primary)"
                      >
                        {grp.ifrs.toFixed(2)}
                      </text>
                      <text
                        x={x0 + halfW + 8 + halfW / 2}
                        y={yCarry(grp.gaap) - 5}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        fill="var(--series-secondary)"
                      >
                        {grp.gaap.toFixed(2)}
                      </text>
                    </g>
                  );
                })}

                <AxisLeft
                  scale={yCarry}
                  numTicks={4}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => Number(v).toFixed(1)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Carrying"
                  labelOffset={44}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisBottom
                  top={barH}
                  scale={xBand}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  })}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]" />
          IFRS min(Cost, NRV) — reversal capped at original cost
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--series-secondary)]" />
          US GAAP LCM min(Cost, Market) — no reversal
        </span>
      </div>
    </div>
  );
}

function FifoVsWacView({
  computed,
  plotHeight,
}: {
  computed: InventoryLifoFifoOutput;
  plotHeight: number;
}) {
  const w = computed.fifoWac;
  const rows = [
    { label: 'FIFO', data: w.fifo, color: 'var(--accent-primary)' },
    { label: 'Weighted-Avg', data: w.wac, color: 'var(--semantic-positive)' },
    { label: 'LIFO (ref.)', data: w.lifoRef, color: 'var(--series-secondary)' },
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Cost flow allocation across FIFO, weighted-average cost, and LIFO (COGAS ${w.cogas.toFixed(0)})
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {w.unitsSold} sold @ ${w.salePrice.toFixed(0)} · WAC ${w.wacPerUnit.toFixed(2)}/unit
        </span>
      </div>

      <PlotFrame
        title="Comparison of COGS, ending inventory, and gross profit across FIFO, weighted-average cost, and LIFO"
        height={plotHeight}
        minHeight={270}
        margin={{ top: 28, right: 24, bottom: 52, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: rows.map((r) => r.label),
            range: [0, innerWidth],
            padding: 0.3,
          });
          const maxY = Math.max(
            w.cogas,
            ...rows.map((r) => r.data.grossProfit),
            100,
          );
          const yScale = scaleLinear<number>({
            domain: [0, maxY * 1.15],
            range: [innerHeight, 0],
            nice: true,
          });

          const barW = Math.max(12, xScale.bandwidth() / 3 - 3);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={5}
              />

              {rows.map((row) => {
                const x0 = xScale(row.label) ?? 0;
                const bars = [
                  { name: 'COGS', val: row.data.cogs, fill: 'var(--series-secondary)' },
                  { name: 'End Inv', val: row.data.endingInv, fill: 'var(--accent-primary)' },
                  { name: 'GP', val: row.data.grossProfit, fill: 'var(--semantic-positive)' },
                ];
                return (
                  <g key={row.label}>
                    {bars.map((b, i) => {
                      const bx = x0 + i * (barW + 4);
                      const by = yScale(b.val);
                      return (
                        <g key={b.name}>
                          <Bar
                            x={bx}
                            y={by}
                            width={barW}
                            height={Math.max(0, innerHeight - by)}
                            fill={b.fill}
                            fillOpacity={0.88}
                            rx={2}
                          />
                          {!isCompact && (
                            <text
                              x={bx + barW / 2}
                              y={Math.max(11, by - 5)}
                              textAnchor="middle"
                              fontSize={9.5}
                              fontFamily="var(--font-mono)"
                              fill="var(--text-primary)"
                            >
                              ${b.val.toFixed(0)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    <text
                      x={x0 + (barW * 3 + 8) / 2}
                      y={innerHeight + 36}
                      textAnchor="middle"
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-muted)"
                    >
                      GPM {(row.data.gpm * 100).toFixed(1)}%
                    </text>
                  </g>
                );
              })}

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
                label="Dollars ($)"
                labelOffset={48}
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
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                })}
              />
            </Group>
          );
        }}
      </PlotFrame>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--series-secondary)]" />
          COGS
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]" />
          Ending inventory
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-positive)]" />
          Gross profit
        </span>
      </div>
    </div>
  );
}
