'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Bar, Line } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutBox,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  LiquidityWorkingCapitalOutput,
  LiquidityWorkingCapitalParams,
} from '@/math/corporate-finance/liquidity-working-capital';

interface RatioBarSpec {
  id: string;
  label: string;
  total: number;
  segments: Array<{ key: string; value: number; fill: string }>;
}

interface WaterfallBar {
  id: string;
  label: string;
  sublabel: string;
  y0: number;
  y1: number;
  fill: string;
  stroke: string;
  fillOpacity: number;
  valueText: string;
  connectorEndY?: number;
}

function LiquidityRatioBridgeView({
  computed,
  height,
}: {
  computed: LiquidityWorkingCapitalOutput;
  height: number;
}) {
  const ratioBars = useMemo<RatioBarSpec[]>(
    () => [
      {
        id: 'cash',
        label: 'Cash ratio',
        total: computed.cashRatio,
        segments: [
          {
            key: 'cash',
            value: computed.cashRatioComponent,
            fill: 'var(--accent-primary)',
          },
        ],
      },
      {
        id: 'quick',
        label: 'Quick ratio',
        total: computed.quickRatio,
        segments: [
          {
            key: 'cash',
            value: computed.cashRatioComponent,
            fill: 'var(--accent-primary)',
          },
          {
            key: 'ar',
            value: computed.receivablesRatioComponent,
            fill: 'var(--semantic-positive)',
          },
        ],
      },
      {
        id: 'current',
        label: 'Current ratio',
        total: computed.currentRatio,
        segments: [
          {
            key: 'cash',
            value: computed.cashRatioComponent,
            fill: 'var(--accent-primary)',
          },
          {
            key: 'ar',
            value: computed.receivablesRatioComponent,
            fill: 'var(--semantic-positive)',
          },
          {
            key: 'inv',
            value: computed.illiquidRatioComponent,
            fill: 'var(--series-secondary)',
          },
        ],
      },
    ],
    [computed],
  );

  const ratioMax = useMemo(
    () => Math.max(1.25, computed.currentRatio * 1.18),
    [computed.currentRatio],
  );

  const stripMaxAbs = useMemo(
    () =>
      Math.max(
        25,
        Math.abs(computed.totalWorkingCapital),
        Math.abs(computed.netWorkingCapital),
        Math.abs(computed.netFinancingBalance),
        Math.abs(computed.netWorkingCapital) + Math.abs(computed.netFinancingBalance),
      ) * 1.16,
    [
      computed.totalWorkingCapital,
      computed.netWorkingCapital,
      computed.netFinancingBalance,
    ],
  );

  const totalHeight = height <= 260 ? height : Math.max(410, height + 30);

  return (
    <div>
      {computed.hasZeroLiabilities && (
        <div className="mb-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px] text-[var(--text-secondary)]">
          Current liabilities equal zero, so liquidity ratios are guarded at 0.00x.
        </div>
      )}

      <PlotFrame
        title="Nested liquidity ratio ladder and working capital operating versus financing strip comparison"
        height={totalHeight}
        margin={{ top: 24, right: 26, bottom: 26, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const dividerGap = isCompact ? 34 : 58;
          const ladderHeight = Math.max(78, Math.floor((innerHeight - dividerGap) * 0.62));
          const stripTop = ladderHeight + dividerGap;
          const stripHeight = Math.max(54, innerHeight - stripTop);

          const xScale = scaleBand<string>({
            domain: ratioBars.map((b) => b.label),
            range: [0, innerWidth],
            paddingInner: 0.34,
            paddingOuter: 0.2,
          });
          const yScale = scaleLinear<number>({
            domain: [0, ratioMax],
            range: [ladderHeight, 0],
            nice: true,
          });

          const bandW = xScale.bandwidth();
          const thresholdY = yScale(1);

          const barBoxes: CalloutBox[] = ratioBars.map((bar) => {
            const x = xScale(bar.label) ?? 0;
            const yTop = yScale(bar.total);
            return { x, y: yTop, width: bandW, height: Math.max(1, ladderHeight - yTop) };
          });

          const calloutRequests: CalloutRequest[] = [];
          if (!isCompact && !computed.hasZeroLiabilities && computed.illiquidRatioComponent > 0.02) {
            const currentX = (xScale('Current ratio') ?? 0) + bandW / 2;
            const quickTopY = yScale(computed.quickRatio);
            const currentTopY = yScale(computed.currentRatio);
            calloutRequests.push({
              id: 'inv-gap',
              target: { x: currentX, y: (quickTopY + currentTopY) / 2 },
              lines: [
                {
                  text: `Inv. + Prepaids: +${computed.illiquidRatioComponent.toFixed(2)}x`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: computed.isQuickSolvent
                    ? 'Quick ratio clears 1.00x'
                    : 'Quick ratio below 1.00x',
                  fill: computed.isQuickSolvent
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)',
                },
              ],
              preferredPlacements: ['left', 'top-left', 'above'],
              priority: 2,
            });
          }

          const callouts =
            calloutRequests.length > 0
              ? resolveCalloutLayout({
                  requests: calloutRequests,
                  avoidBoxes: barBoxes,
                  innerWidth,
                  innerHeight: ladderHeight,
                })
              : [];

          // Bottom operating/financing strip scale
          const stripLeftOffset = isCompact ? 16 : 64;
          const stripWidth = Math.max(100, innerWidth - stripLeftOffset);
          const stripXScale = scaleLinear<number>({
            domain: [-stripMaxAbs, stripMaxAbs],
            range: [stripLeftOffset, stripLeftOffset + stripWidth],
          });
          const stripZeroX = stripXScale(0);
          const rowH = Math.min(24, Math.max(16, (stripHeight - 30) / 2.6));
          const row1Y = stripTop + 18;
          const row2Y = row1Y + rowH + 18;

          const drawDivergingSegment = (
            key: string,
            start: number,
            end: number,
            y: number,
            fill: string,
            opacity = 0.88,
          ) => {
            const x0 = stripXScale(Math.min(start, end));
            const x1 = stripXScale(Math.max(start, end));
            const width = Math.max(0, x1 - x0);
            if (width < 0.5) return null;
            return (
              <rect
                key={key}
                x={x0}
                y={y}
                width={width}
                height={rowH}
                rx={3}
                fill={fill}
                fillOpacity={opacity}
              />
            );
          };

          const nwcBarColor =
            computed.netWorkingCapital < 0
              ? 'var(--semantic-negative)'
              : 'var(--series-secondary)';
          const finBarColor =
            computed.netFinancingBalance < 0
              ? 'var(--semantic-negative)'
              : 'var(--accent-primary)';

          // Build stacked Total WC bar starting from 0: Operating NWC then Financing balance
          const opStart = 0;
          const opEnd = computed.netWorkingCapital;
          const finStart =
            Math.sign(computed.netWorkingCapital) === Math.sign(computed.netFinancingBalance) ||
            computed.netWorkingCapital === 0
              ? opEnd
              : 0;
          const finEnd = finStart + computed.netFinancingBalance;

          return (
            <Group left={margin.left} top={margin.top}>
              {/* TOP BAND: Nested Liquidity Ratio Ladder */}
              <GridRows
                scale={yScale}
                width={innerWidth}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-hairline)"
                strokeDasharray="2 3"
              />

              {/* 1.0x solvency reference line */}
              <Line
                from={{ x: 0, y: thresholdY }}
                to={{ x: innerWidth, y: thresholdY }}
                stroke="var(--border-strong)"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={innerWidth - 4}
                y={thresholdY - 6}
                textAnchor="end"
                fontSize={10.5}
                fontFamily="var(--font-mono)"
                fill="var(--text-secondary)"
              >
                1.00x threshold
              </text>

              {ratioBars.map((bar) => {
                const x = xScale(bar.label) ?? 0;
                let cumulative = 0;
                return (
                  <g key={bar.id}>
                    {bar.segments.map((seg) => {
                      const yBottom = yScale(cumulative);
                      cumulative += seg.value;
                      const yTop = yScale(cumulative);
                      const segH = Math.max(0, yBottom - yTop);
                      if (segH < 0.5) return null;
                      return (
                        <Bar
                          key={`${bar.id}-${seg.key}`}
                          x={x}
                          y={yTop}
                          width={bandW}
                          height={segH}
                          fill={seg.fill}
                          fillOpacity={0.86}
                          stroke="var(--bg-surface)"
                          strokeWidth={1}
                        />
                      );
                    })}
                    <text
                      x={x + bandW / 2}
                      y={Math.max(10, yScale(bar.total) - 7)}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-primary)"
                      fontWeight={500}
                    >
                      {computed.hasZeroLiabilities ? '—' : `${bar.total.toFixed(2)}x`}
                    </text>
                  </g>
                );
              })}

              {!isCompact && callouts.length > 0 && (
                <ChartCalloutLayer callouts={callouts} />
              )}

              <AxisBottom
                top={ladderHeight}
                scale={xScale}
                stroke="var(--border-strong)"
                tickStroke="var(--border-hairline)"
                tickLabelProps={() => ({
                  fill: 'var(--text-primary)',
                  fontSize: 11.5,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                  dy: '0.35em',
                })}
              />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-hairline)"
                tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Coverage ratio"
                labelOffset={46}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11.5,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              {/* Hairline divider between panels */}
              <Line
                from={{ x: 0, y: stripTop - 16 }}
                to={{ x: innerWidth, y: stripTop - 16 }}
                stroke="var(--border-hairline)"
                strokeWidth={1}
              />

              {/* BOTTOM BAND: Total WC vs Net WC Operating/Financing Strip */}
              <text
                x={0}
                y={stripTop + 2}
                fontSize={12}
                fontFamily="var(--font-sans)"
                fontWeight={500}
                fill="var(--text-primary)"
              >
                Total WC vs. Net WC (operating vs. financing split)
              </text>
              <text
                x={innerWidth}
                y={stripTop + 2}
                textAnchor="end"
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--text-secondary)"
              >
                {`NWC/Sales ${(computed.nwcToSales * 100).toFixed(2)}%`}
              </text>

              {/* Zero vertical axis line */}
              <Line
                from={{ x: stripZeroX, y: row1Y - 6 }}
                to={{ x: stripZeroX, y: row2Y + rowH + 6 }}
                stroke="var(--border-strong)"
                strokeWidth={1.25}
              />

              {/* Strip 1: Total WC decomposition */}
              {!isCompact && (
                <text
                  x={0}
                  y={row1Y + rowH / 2 + 4}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  Total WC
                </text>
              )}
              {drawDivergingSegment('twc-op', opStart, opEnd, row1Y, nwcBarColor, 0.85)}
              {drawDivergingSegment('twc-fin', finStart, finEnd, row1Y, finBarColor, 0.72)}
              {/* Total WC diamond marker */}
              <line
                x1={stripXScale(computed.totalWorkingCapital)}
                x2={stripXScale(computed.totalWorkingCapital)}
                y1={row1Y - 3}
                y2={row1Y + rowH + 3}
                stroke="var(--text-primary)"
                strokeWidth={2}
              />
              <text
                x={
                  computed.totalWorkingCapital >= 0
                    ? Math.min(innerWidth, stripXScale(computed.totalWorkingCapital) + 7)
                    : Math.max(stripLeftOffset, stripXScale(computed.totalWorkingCapital) - 7)
                }
                y={row1Y + rowH / 2 + 4}
                textAnchor={computed.totalWorkingCapital >= 0 ? 'start' : 'end'}
                fontSize={10.5}
                fontFamily="var(--font-mono)"
                fill="var(--text-primary)"
              >
                {`${computed.totalWorkingCapital.toFixed(1)}`}
              </text>

              {/* Strip 2: Net WC (Operating only) */}
              {!isCompact && (
                <text
                  x={0}
                  y={row2Y + rowH / 2 + 4}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  Net WC
                </text>
              )}
              {drawDivergingSegment(
                'nwc-only',
                0,
                computed.netWorkingCapital,
                row2Y,
                nwcBarColor,
                0.88,
              )}
              <text
                x={
                  computed.netWorkingCapital >= 0
                    ? Math.min(innerWidth, stripXScale(computed.netWorkingCapital) + 7)
                    : Math.max(stripLeftOffset, stripXScale(computed.netWorkingCapital) - 7)
                }
                y={row2Y + rowH / 2 + 4}
                textAnchor={computed.netWorkingCapital >= 0 ? 'start' : 'end'}
                fontSize={10.5}
                fontFamily="var(--font-mono)"
                fill="var(--text-primary)"
              >
                {`${computed.netWorkingCapital.toFixed(1)}`}
              </text>

              {/* Mini scale axis for strips */}
              <AxisBottom
                top={row2Y + rowH + 6}
                scale={stripXScale}
                numTicks={isCompact ? 3 : 5}
                stroke="var(--border-hairline)"
                tickStroke="var(--border-hairline)"
                tickFormat={(v) => `${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 10.5,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                  dy: '0.2em',
                })}
              />
            </Group>
          );
        }}
      </PlotFrame>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ backgroundColor: 'var(--accent-primary)', opacity: 0.86 }}
          />
          Cash + marketable sec. (or net financing)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ backgroundColor: 'var(--semantic-positive)', opacity: 0.86 }}
          />
          Receivables
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ backgroundColor: 'var(--series-secondary)', opacity: 0.86 }}
          />
          Inventory + prepaids / operating NWC
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ backgroundColor: 'var(--semantic-negative)', opacity: 0.86 }}
          />
          Negative NWC / net ST debt
        </span>
      </div>
    </div>
  );
}

function CrisisLiquidationWaterfallView({
  computed,
  height,
}: {
  computed: LiquidityWorkingCapitalOutput;
  height: number;
}) {
  const { items, totalFairValue, totalLiquidationCost, totalNetProceeds } =
    computed.liquidation;

  const bars = useMemo<WaterfallBar[]>(() => {
    const list: WaterfallBar[] = [
      {
        id: 'total-fv',
        label: 'Fair value',
        sublabel: 'Book / FV',
        y0: 0,
        y1: totalFairValue,
        fill: 'var(--accent-primary)',
        stroke: 'var(--accent-primary)',
        fillOpacity: 0.78,
        valueText: totalFairValue.toFixed(1),
        connectorEndY: totalFairValue,
      },
    ];

    for (const item of items) {
      list.push({
        id: item.id,
        label: item.shortLabel,
        sublabel: `${(item.haircut * 100).toFixed(0)}% cut`,
        y0: item.stepEnd,
        y1: item.stepStart,
        fill: 'var(--semantic-negative)',
        stroke: 'var(--semantic-negative)',
        fillOpacity: item.liquidationCost > 0 ? 0.82 : 0.3,
        valueText: item.liquidationCost > 0 ? `-${item.liquidationCost.toFixed(1)}` : '0.0',
        connectorEndY: item.stepEnd,
      });
    }

    list.push({
      id: 'net-proceeds',
      label: 'Net proceeds',
      sublabel: `${((1 - computed.liquidation.overallHaircutPct) * 100).toFixed(1)}% kept`,
      y0: 0,
      y1: totalNetProceeds,
      fill: 'var(--semantic-positive)',
      stroke: 'var(--semantic-positive)',
      fillOpacity: 0.84,
      valueText: totalNetProceeds.toFixed(1),
    });

    return list;
  }, [items, totalFairValue, totalNetProceeds, computed.liquidation.overallHaircutPct]);

  const yMax = Math.max(20, totalFairValue * 1.18);

  return (
    <div>
      <PlotFrame
        title="Crisis asset liquidation waterfall from fair value to net proceeds"
        height={height}
        margin={{ top: 26, right: 24, bottom: 62, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.label),
            range: [0, innerWidth],
            paddingInner: 0.28,
            paddingOuter: 0.14,
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const bandW = xScale.bandwidth();

          const calloutRequests: CalloutRequest[] = [];
          if (!isCompact && totalFairValue > 0) {
            const netX = (xScale('Net proceeds') ?? 0) + bandW / 2;
            calloutRequests.push({
              id: 'liquidation-summary',
              target: { x: netX, y: yScale(totalNetProceeds) },
              lines: [
                {
                  text: `Total cost: -${totalLiquidationCost.toFixed(1)}`,
                  fill: 'var(--semantic-negative)',
                },
                {
                  text: `Avg. haircut: ${(computed.liquidation.overallHaircutPct * 100).toFixed(1)}%`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['above', 'top-left', 'left'],
              priority: 2,
            });
          }

          const avoidBoxes: CalloutBox[] = bars.map((bar) => {
            const x = xScale(bar.label) ?? 0;
            const topY = yScale(bar.y1);
            const botY = yScale(bar.y0);
            return { x, y: topY, width: bandW, height: Math.max(2, botY - topY) };
          });

          const callouts =
            calloutRequests.length > 0
              ? resolveCalloutLayout({
                  requests: calloutRequests,
                  avoidBoxes,
                  innerWidth,
                  innerHeight,
                })
              : [];

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-hairline)"
                strokeDasharray="2 3"
              />

              {/* Connector dashed lines between waterfall steps */}
              {bars.map((bar, idx) => {
                if (bar.connectorEndY === undefined || idx === bars.length - 1) {
                  return null;
                }
                const nextBar = bars[idx + 1]!;
                const x1 = (xScale(bar.label) ?? 0) + bandW;
                const x2 = xScale(nextBar.label) ?? 0;
                const y = yScale(bar.connectorEndY);
                return (
                  <Line
                    key={`conn-${bar.id}`}
                    from={{ x: x1, y }}
                    to={{ x: x2, y }}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                );
              })}

              {bars.map((bar) => {
                const x = xScale(bar.label) ?? 0;
                const topY = yScale(bar.y1);
                const botY = yScale(bar.y0);
                const barH = Math.max(2, botY - topY);
                return (
                  <g key={bar.id}>
                    <Bar
                      x={x}
                      y={topY}
                      width={bandW}
                      height={barH}
                      rx={3}
                      fill={bar.fill}
                      fillOpacity={bar.fillOpacity}
                      stroke={bar.stroke}
                      strokeWidth={1}
                    />
                    <text
                      x={x + bandW / 2}
                      y={Math.max(10, topY - 7)}
                      textAnchor="middle"
                      fontSize={11}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-primary)"
                    >
                      {bar.valueText}
                    </text>
                    <text
                      x={x + bandW / 2}
                      y={innerHeight + 36}
                      textAnchor="middle"
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-muted)"
                    >
                      {bar.sublabel}
                    </text>
                  </g>
                );
              })}

              {!isCompact && callouts.length > 0 && (
                <ChartCalloutLayer callouts={callouts} />
              )}

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                stroke="var(--border-strong)"
                tickStroke="var(--border-hairline)"
                tickLabelProps={() => ({
                  fill: 'var(--text-primary)',
                  fontSize: isCompact ? 10 : 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                  dy: '0.35em',
                })}
              />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-hairline)"
                tickFormat={(v) => `${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Asset value (CAD millions)"
                labelOffset={44}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11.5,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />
            </Group>
          );
        }}
      </PlotFrame>

      {/* Per-asset breakdown strip */}
      <div className="mt-2.5 grid grid-cols-2 gap-2 px-1 sm:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-[11.5px]"
          >
            <div className="truncate font-medium text-[var(--text-primary)]">
              {item.label}
            </div>
            <div className="mt-0.5 flex items-center justify-between font-mono-num text-[11px] text-[var(--text-secondary)]">
              <span>Net {item.netProceeds.toFixed(1)}</span>
              <span style={{ color: item.liquidationCost > 0 ? 'var(--semantic-negative)' : 'var(--semantic-positive)' }}>
                {item.liquidationCost > 0 ? `-${item.liquidationCost.toFixed(1)}` : '0.0'}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ backgroundColor: 'var(--accent-primary)', opacity: 0.78 }}
          />
          Total fair value
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ backgroundColor: 'var(--semantic-negative)', opacity: 0.82 }}
          />
          Liquidation haircut cost (sorted most to least liquid)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ backgroundColor: 'var(--semantic-positive)', opacity: 0.84 }}
          />
          Net proceeds recovered
        </span>
      </div>
    </div>
  );
}

export function LiquidityWorkingCapitalChart({
  computed,
  height = 400,
}: VisualizerChartProps<LiquidityWorkingCapitalParams, LiquidityWorkingCapitalOutput>) {
  if (computed.viewModeTab === 1) {
    return <CrisisLiquidationWaterfallView computed={computed} height={height} />;
  }

  return <LiquidityRatioBridgeView computed={computed} height={height} />;
}
