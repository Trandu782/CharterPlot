'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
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
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  PeriodicityYtwParams,
  PeriodicityYtwResult,
} from '@/math/fixed-income/periodicity-ytw';

function formatPercentAdaptive(value: number, span: number): string {
  const pct = value * 100;
  if (span < 0.001) return `${pct.toFixed(4)}%`;
  if (span < 0.008) return `${pct.toFixed(3)}%`;
  return `${pct.toFixed(2)}%`;
}

function YtwLadderChart({
  computed,
  height,
}: {
  computed: PeriodicityYtwResult;
  height: number;
}) {
  const rows = computed.redemptionYields;
  const yields = rows.map((r) => r.yieldValue);
  const minVal = Math.min(0, ...yields);
  const maxVal = Math.max(0, ...yields);
  const rawSpan = Math.max(0.005, maxVal - minVal);
  const yMin = minVal < 0 ? minVal - rawSpan * 0.18 : Math.max(0, Math.min(...yields) - rawSpan * 0.25);
  const yMax = maxVal + rawSpan * 0.24;
  const ySpan = Math.max(0.002, yMax - yMin);

  return (
    <div>
      <PlotFrame
        title="Callable bond yield-to-call and yield-to-maturity ladder highlighting yield-to-worst"
        height={height}
        margin={{ top: 24, right: 24, bottom: 68, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: rows.map((r) => String(r.year)),
            range: [0, innerWidth],
            padding: rows.length > 6 ? 0.28 : 0.36,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const yDomain = yScale.domain();
          const yDomainMin = yDomain[0] ?? yMin;
          const yDomainMax = yDomain[1] ?? yMax;
          const baselineVal = Math.min(yDomainMax, Math.max(yDomainMin, 0));
          const zeroY = yScale(baselineVal);
          const ytwY = yScale(computed.ytw);

          const barBoxes: CalloutBox[] = [];
          const stepPoints: Array<{ x: number; y: number }> = [];
          let bindingTarget: CalloutPoint = { x: innerWidth / 2, y: ytwY };
          let maturityTarget: CalloutPoint | null = null;

          const renderedBars = rows.map((row) => {
            const x = xScale(String(row.year)) ?? 0;
            const bw = xScale.bandwidth();
            const valY = yScale(row.yieldValue);
            const barTop = Math.min(valY, zeroY);
            const barHeight = Math.max(2, Math.abs(zeroY - valY));
            const cx = x + bw / 2;

            barBoxes.push({ x, y: barTop, width: bw, height: barHeight });
            stepPoints.push({ x: cx, y: valY });

            if (row.isBinding) {
              bindingTarget = { x: cx, y: valY };
            }
            if (row.isMaturity && !row.isBinding) {
              maturityTarget = { x: cx, y: valY };
            }

            return { row, x, bw, valY, barTop, barHeight, cx };
          });

          const requests: CalloutRequest[] = [
            {
              id: 'ytw-binding',
              target: bindingTarget,
              priority: 2,
              preferredPlacements: ['top-right', 'above', 'top-left'],
              stroke: 'var(--accent-primary)',
              lines: [
                {
                  text: `YTW ${(computed.ytw * 100).toFixed(3)}% (${computed.isCallBinding ? `Yr ${computed.bindingYear} call` : `Yr ${computed.bindingYear} mat.`})`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: computed.isCallBinding
                    ? `${computed.callDragBps.toFixed(1)} bps vs YTM · @ $${computed.bindingRedemptionPrice.toFixed(2)}`
                    : `Maturity binds at par ($100.00)`,
                  fill: 'var(--text-secondary)',
                },
              ],
            },
          ];

          if (maturityTarget && !isCompact) {
            requests.push({
              id: 'ytm-reference',
              target: maturityTarget,
              priority: 1,
              preferredPlacements: ['top-left', 'above', 'top-right'],
              lines: [
                {
                  text: `YTM ${(computed.ytm * 100).toFixed(3)}%`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Yr ${computed.maturityYears} @ $100.00`,
                  fill: 'var(--text-muted)',
                },
              ],
            });
          }

          const callouts = resolveCalloutLayout({
            requests,
            avoidBoxes: barBoxes,
            avoidPoints: stepPoints,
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
                numTicks={isCompact ? 4 : 6}
              />

              {/* Zero yield reference line when negative yields are visible */}
              {yDomainMin < 0 && yDomainMax > 0 && (
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yScale(0)}
                  y2={yScale(0)}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />
              )}

              {/* Binding YTW horizontal floor */}
              <line
                x1={0}
                x2={innerWidth}
                y1={ytwY}
                y2={ytwY}
                stroke="var(--accent-primary)"
                strokeWidth={1.3}
                strokeDasharray="4,4"
                strokeOpacity={0.7}
              />

              {/* Redemption yield bars */}
              {renderedBars.map(({ row, x, bw, valY, barTop, barHeight, cx }) => {
                const fill = row.isBinding
                  ? 'var(--accent-primary)'
                  : 'var(--series-secondary)';
                const fillOpacity = row.isBinding ? 0.92 : 0.56;
                const valueLabelY = row.yieldValue >= 0 ? barTop - 7 : barTop + barHeight + 13;

                return (
                  <g key={row.year}>
                    <rect
                      x={x}
                      y={barTop}
                      width={bw}
                      height={barHeight}
                      rx={3}
                      ry={3}
                      fill={fill}
                      fillOpacity={fillOpacity}
                      stroke={row.isBinding ? 'var(--accent-primary)' : 'var(--series-secondary)'}
                      strokeWidth={row.isBinding ? 1.5 : 1}
                    />
                    {/* Yield value above bar */}
                    {(!isCompact || rows.length <= 6 || row.isBinding || row.isMaturity) && (
                      <text
                        x={cx}
                        y={valueLabelY}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        fontWeight={row.isBinding ? 600 : 400}
                        fill={row.isBinding ? 'var(--accent-primary)' : 'var(--text-secondary)'}
                      >
                        {(row.yieldValue * 100).toFixed(2)}%
                      </text>
                    )}
                    {/* Call price tag inside or below bar when wide enough */}
                    {!isCompact && bw >= 38 && barHeight >= 26 && (
                      <text
                        x={cx}
                        y={barTop + barHeight - 8}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontFamily="var(--font-mono)"
                        fill={row.isBinding ? 'var(--bg-surface)' : 'var(--text-primary)'}
                        fillOpacity={row.isBinding ? 0.92 : 0.78}
                      >
                        ${row.redemptionPrice.toFixed(2)}
                      </text>
                    )}
                    <circle
                      cx={cx}
                      cy={valY}
                      r={row.isBinding ? 4 : 2.5}
                      fill={row.isBinding ? 'var(--bg-surface)' : 'var(--series-secondary)'}
                      stroke={row.isBinding ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                      strokeWidth={1.5}
                    />
                  </g>
                );
              })}

              {/* Subtle connecting trajectory across redemption years */}
              {stepPoints.length >= 2 && (
                <LinePath
                  data={stepPoints}
                  x={(d) => d.x}
                  y={(d) => d.y}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.45}
                  strokeWidth={1.2}
                  strokeDasharray="2,3"
                />
              )}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatPercentAdaptive(Number(v), ySpan)}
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
                tickFormat={(val) => {
                  const yr = Number(val);
                  const found = rows.find((r) => r.year === yr);
                  if (!found) return `Yr ${yr}`;
                  return found.isMaturity ? `Yr ${yr} (Mat)` : `Yr ${yr}`;
                }}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Redemption year and call schedule"
                labelOffset={32}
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

      {/* Quiet inline legend + regime switchover strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-1 text-[12px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]" />
            Binding Yield-to-Worst ({computed.bindingLabel})
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--series-secondary)]/60 border border-[var(--series-secondary)]" />
            Non-binding redemption yields
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t border-dashed border-[var(--accent-primary)]" />
            YTW floor ({(computed.ytw * 100).toFixed(3)}%)
          </span>
        </div>

        <div className="inline-flex flex-wrap items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1 font-mono-num text-[11px] text-[var(--text-secondary)]">
          <span>CY {(computed.currentYield * 100).toFixed(2)}%</span>
          <span className="text-[var(--border-strong)]">|</span>
          <span>
            {computed.switchoverPrice !== null
              ? `Call/Mat switch ~$${computed.switchoverPrice.toFixed(2)}`
              : computed.isCallBinding
                ? 'Call binds across range'
                : 'Maturity binds across range'}
          </span>
        </div>
      </div>
    </div>
  );
}

function PeriodicityCurveChart({
  computed,
  height,
}: {
  computed: PeriodicityYtwResult;
  height: number;
}) {
  const curve = computed.periodicityCurve;
  const allRates = [
    ...curve.map((p) => p.apr),
    computed.continuousRate,
    computed.statedApr,
    computed.convertedApr,
  ];
  const rawMinY = Math.min(...allRates);
  const rawMaxY = Math.max(...allRates);
  const rawSpan = Math.max(0.00004, rawMaxY - rawMinY);
  const yPad = rawSpan * 0.28;
  const yMin = rawMinY - yPad;
  const yMax = rawMaxY + yPad;
  const ySpan = yMax - yMin;

  const geyDiffBps = (computed.geyTarget - computed.convertedApr) * 10000;
  const geySign = geyDiffBps >= 0 ? '+' : '';

  return (
    <div>
      <PlotFrame
        title="Equivalent stated annual rate APR_n versus compounding periodicity converging to continuous limit"
        height={height}
        margin={{ top: 24, right: 28, bottom: 68, left: 72 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [1, 12],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
          });

          const srcX = xScale(computed.sourcePeriodicity);
          const srcY = yScale(computed.statedApr);
          const tgtX = xScale(computed.targetPeriodicity);
          const tgtY = yScale(computed.convertedApr);
          const contY = yScale(computed.continuousRate);

          const curveSamples: CalloutPoint[] = curve
            .filter((_, idx) => idx % 3 === 0)
            .map((p) => ({ x: xScale(p.n), y: yScale(p.apr) }));

          const samePeriodicity =
            computed.sourcePeriodicity === computed.targetPeriodicity;

          const requests: CalloutRequest[] = samePeriodicity
            ? [
                {
                  id: 'same-periodicity',
                  target: { x: tgtX, y: tgtY },
                  priority: 2,
                  preferredPlacements: ['top-right', 'above', 'top-left'],
                  stroke: 'var(--accent-primary)',
                  lines: [
                    {
                      text: `APR${computed.targetPeriodicity} = ${(computed.convertedApr * 100).toFixed(4)}%`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text: `Source m = Target n (${computed.targetPeriodicity}/yr)`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                },
              ]
            : [
                {
                  id: 'target-apr',
                  target: { x: tgtX, y: tgtY },
                  priority: 2,
                  preferredPlacements: ['top-right', 'above', 'top-left', 'bottom-right'],
                  stroke: 'var(--accent-primary)',
                  lines: [
                    {
                      text: `Target APR${computed.targetPeriodicity} ${(computed.convertedApr * 100).toFixed(4)}%`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text: `${computed.periodicityDiffBps >= 0 ? '+' : ''}${computed.periodicityDiffBps.toFixed(2)} bps vs m=${computed.sourcePeriodicity}`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                },
                {
                  id: 'source-apr',
                  target: { x: srcX, y: srcY },
                  priority: 1,
                  preferredPlacements: ['bottom-left', 'top-right', 'below', 'above'],
                  stroke: 'var(--series-secondary)',
                  lines: [
                    {
                      text: `Source APR${computed.sourcePeriodicity} ${(computed.statedApr * 100).toFixed(4)}%`,
                      fill: 'var(--text-primary)',
                    },
                  ],
                },
              ];

          const avoidPoints: CalloutPoint[] = [
            { x: srcX, y: srcY },
            { x: tgtX, y: tgtY },
            ...computed.periodicityTable.map((row) => ({
              x: xScale(row.n),
              y: yScale(row.apr),
            })),
          ];

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples,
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
              <GridColumns
                scale={xScale}
                height={innerHeight}
                tickValues={[1, 2, 4, 12]}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
              />

              {/* Continuous compounding limit asymptote ln(1 + EAR) */}
              <line
                x1={0}
                x2={innerWidth}
                y1={contY}
                y2={contY}
                stroke="var(--semantic-positive)"
                strokeWidth={1.5}
                strokeDasharray="5,4"
              />
              {!isCompact && (
                <text
                  x={innerWidth - 4}
                  y={Math.max(12, contY - 6)}
                  textAnchor="end"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-positive)"
                >
                  Continuous limit ln(1 + EAR) = {(computed.continuousRate * 100).toFixed(4)}%
                </text>
              )}

              {/* Smooth APR_n equivalence curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.n)}
                y={(d) => yScale(d.apr)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Standard benchmark dots (1, 2, 4, 12) */}
              {computed.periodicityTable.map((row) => {
                const isSelected =
                  row.n === computed.sourcePeriodicity ||
                  row.n === computed.targetPeriodicity;
                if (isSelected) return null;
                return (
                  <circle
                    key={row.n}
                    cx={xScale(row.n)}
                    cy={yScale(row.apr)}
                    r={3.5}
                    fill="var(--bg-surface)"
                    stroke="var(--text-muted)"
                    strokeWidth={1.5}
                  />
                );
              })}

              {/* Source m marker */}
              <circle
                cx={srcX}
                cy={srcY}
                r={5.5}
                fill="var(--bg-surface)"
                stroke="var(--series-secondary)"
                strokeWidth={2.4}
              />

              {/* Target n marker */}
              <circle
                cx={tgtX}
                cy={tgtY}
                r={5.5}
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
                tickFormat={(v) => formatPercentAdaptive(Number(v), ySpan)}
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
                tickValues={[1, 2, 4, 6, 8, 10, 12]}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v)}/yr`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Compounding periodicity (n periods per year)"
                labelOffset={32}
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

      {/* Quiet inline legend + 30/360 vs ACT/ACT GEY comparison pill */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-1 text-[12px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
            Equivalent APRₙ curve
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-[var(--series-secondary)] bg-[var(--bg-surface)]" />
            Source m = {computed.sourcePeriodicity}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
            Target n = {computed.targetPeriodicity}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
            Continuous limit ln(1 + EAR)
          </span>
        </div>

        <div className="inline-flex flex-wrap items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1 font-mono-num text-[11px] text-[var(--text-secondary)]">
          <span>30/360: {(computed.convertedApr * 100).toFixed(4)}%</span>
          <span className="text-[var(--border-strong)]">|</span>
          <span className="text-[var(--text-primary)]">
            ACT/ACT GEY: {(computed.geyTarget * 100).toFixed(4)}% ({geySign}
            {geyDiffBps.toFixed(1)} bps)
          </span>
        </div>
      </div>
    </div>
  );
}

export function PeriodicityYtwChart({
  computed,
  height = 400,
}: VisualizerChartProps<PeriodicityYtwParams, PeriodicityYtwResult>) {
  if (computed.mode === 1) {
    return <PeriodicityCurveChart computed={computed} height={height} />;
  }
  return <YtwLadderChart computed={computed} height={height} />;
}
