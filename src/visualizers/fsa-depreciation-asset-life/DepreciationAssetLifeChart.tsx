'use client';

import React from 'react';
import { scaleLinear, scaleBand } from '@visx/scale';
import { LinePath, Bar } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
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
  DepreciationAssetLifeParams,
  DepreciationAssetLifeResult,
} from '@/math/fsa/depreciation-asset-life';

function formatK(val: number): string {
  const sign = val < 0 ? '-' : '';
  return `${sign}$${Math.abs(val).toFixed(0)}k`;
}

function formatGL(val: number): string {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(val).toFixed(1)}k`;
}

function DeprAndOpmView({
  computed,
  height,
}: {
  computed: DepreciationAssetLifeResult;
  height: number;
}) {
  const years = computed.schedule.years;
  const maxDepr = Math.max(
    computed.schedule.slAnnual,
    computed.altSlAnnual,
    ...years.map((y) => Math.max(y.ddbDepreciation, y.uopDepreciation)),
    50,
  );
  const allOpm = years.flatMap((y) => [y.slOpm, y.ddbOpm, y.uopOpm, computed.altSlOpm]);
  const rawMinOpm = Math.min(...allOpm, 0);
  const rawMaxOpm = Math.max(...allOpm, 0.2);
  const opmPad = Math.max(0.05, (rawMaxOpm - rawMinOpm) * 0.14);
  const opmMin = rawMinOpm - (rawMinOpm < 0 ? opmPad : 0.04);
  const opmMax = rawMaxOpm + opmPad;

  const showAltLife = computed.altUsefulLife !== computed.usefulLife;
  const crossoverYear = computed.schedule.crossoverYear;

  return (
    <div>
      <PlotFrame
        title="Annual depreciation expense and operating profit margin by method"
        height={height <= 260 ? height : Math.max(height, 420)}
        margin={{ top: 24, right: 24, bottom: 56, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const bandGap = isCompact ? 26 : 40;
          const topHeight = Math.round((innerHeight - bandGap) * 0.56);
          const bottomTop = topHeight + bandGap;
          const bottomHeight = Math.max(54, innerHeight - bottomTop);

          const xScale = scaleLinear<number>({
            domain: [1, Math.max(2, computed.usefulLife)],
            range: [0, innerWidth],
          });
          const yDeprScale = scaleLinear<number>({
            domain: [0, maxDepr * 1.15],
            range: [topHeight, 0],
            nice: true,
          });
          const yOpmScale = scaleLinear<number>({
            domain: [opmMin, opmMax],
            range: [bottomHeight, 0],
            nice: true,
          });

          const tickCount = isCompact
            ? Math.min(4, computed.usefulLife)
            : Math.min(computed.usefulLife, 10);

          const crossoverPt =
            crossoverYear !== null ? years[crossoverYear - 1] : null;
          const crossX = crossoverPt ? xScale(crossoverPt.year) : 0;

          const clampedPt = years.find((y) => y.ddbSalvageClamped);

          const calloutRequests: CalloutRequest[] = [];
          const avoidPoints: CalloutPoint[] = [];

          if (crossoverPt) {
            avoidPoints.push({
              x: crossX,
              y: yDeprScale(crossoverPt.ddbDepreciation),
            });
            calloutRequests.push({
              id: 'crossover',
              target: { x: crossX, y: yDeprScale(crossoverPt.ddbDepreciation) },
              lines: [
                {
                  text: `Cross Y${crossoverPt.year}: DDB < SL`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: `DDB ${formatK(crossoverPt.ddbDepreciation)} vs ${formatK(crossoverPt.slDepreciation)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-right', 'above', 'top-left'],
              priority: 2,
              stroke: 'var(--series-secondary)',
            });
          }

          if (clampedPt) {
            avoidPoints.push({
              x: xScale(clampedPt.year),
              y: yDeprScale(clampedPt.ddbDepreciation),
            });
            calloutRequests.push({
              id: 'salvage-clamp',
              target: {
                x: xScale(clampedPt.year),
                y: yDeprScale(clampedPt.ddbDepreciation),
              },
              lines: [
                {
                  text: `Y${clampedPt.year} salvage floor`,
                  fill: 'var(--semantic-positive)',
                },
                {
                  text: `${formatK(clampedPt.ddbRawExpense)} -> ${formatK(clampedPt.ddbDepreciation)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'left', 'above'],
              priority: 1,
              stroke: 'var(--semantic-positive)',
            });
          }

          const curveSamples: CalloutPoint[] = years.flatMap((y) => [
            { x: xScale(y.year), y: yDeprScale(y.slDepreciation) },
            { x: xScale(y.year), y: yDeprScale(y.ddbDepreciation) },
            { x: xScale(y.year), y: yDeprScale(y.uopDepreciation) },
          ]);

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight: topHeight,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Top band: Annual Depreciation Expense */}
              <text
                x={0}
                y={-8}
                fontSize={11}
                fontFamily="var(--font-sans)"
                fill="var(--text-secondary)"
              >
                Annual depreciation expense ($k)
              </text>
              <GridRows
                scale={yDeprScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 3 : 4}
              />
              <GridColumns
                scale={xScale}
                height={topHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={tickCount}
              />

              {/* Crossover vertical guide across both panels */}
              {crossoverPt && (
                <line
                  x1={crossX}
                  x2={crossX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--series-secondary)"
                  strokeOpacity={0.45}
                  strokeDasharray="4,3"
                  strokeWidth={1.2}
                />
              )}

              {/* Optional alternative-life SL comparison */}
              {showAltLife && (
                <LinePath
                  data={years}
                  x={(d) => xScale(d.year)}
                  y={() => yDeprScale(computed.altSlAnnual)}
                  stroke="var(--text-muted)"
                  strokeWidth={1.6}
                  strokeDasharray="6,4"
                />
              )}

              {/* UoP curve */}
              <LinePath
                data={years}
                x={(d) => xScale(d.year)}
                y={(d) => yDeprScale(d.uopDepreciation)}
                curve={curveMonotoneX}
                stroke="var(--semantic-positive)"
                strokeWidth={2}
                strokeDasharray="4,3"
              />

              {/* DDB curve */}
              <LinePath
                data={years}
                x={(d) => xScale(d.year)}
                y={(d) => yDeprScale(d.ddbDepreciation)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2.4}
              />

              {/* SL line */}
              <LinePath
                data={years}
                x={(d) => xScale(d.year)}
                y={(d) => yDeprScale(d.slDepreciation)}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Data markers on DDB */}
              {years.map((y) => (
                <circle
                  key={`ddb-dot-${y.year}`}
                  cx={xScale(y.year)}
                  cy={yDeprScale(y.ddbDepreciation)}
                  r={y.ddbSalvageClamped ? 5 : 3}
                  fill={
                    y.ddbSalvageClamped
                      ? 'var(--semantic-positive)'
                      : 'var(--bg-surface)'
                  }
                  stroke={
                    y.ddbSalvageClamped
                      ? 'var(--bg-surface)'
                      : 'var(--series-secondary)'
                  }
                  strokeWidth={1.8}
                />
              ))}

              <AxisLeft
                scale={yDeprScale}
                numTicks={isCompact ? 3 : 4}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(0)}k`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              {/* Bottom band: Operating Profit Margin (%) */}
              <Group top={bottomTop}>
                <text
                  x={0}
                  y={-10}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  Operating profit margin (%)
                </text>
                <GridRows
                  scale={yOpmScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={3}
                />
                {opmMin < 0 && opmMax > 0 && (
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yOpmScale(0)}
                    y2={yOpmScale(0)}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                  />
                )}

                {showAltLife && (
                  <LinePath
                    data={years}
                    x={(d) => xScale(d.year)}
                    y={() => yOpmScale(computed.altSlOpm)}
                    stroke="var(--text-muted)"
                    strokeWidth={1.5}
                    strokeDasharray="6,4"
                  />
                )}

                <LinePath
                  data={years}
                  x={(d) => xScale(d.year)}
                  y={(d) => yOpmScale(d.uopOpm)}
                  curve={curveMonotoneX}
                  stroke="var(--semantic-positive)"
                  strokeWidth={1.8}
                  strokeDasharray="4,3"
                />
                <LinePath
                  data={years}
                  x={(d) => xScale(d.year)}
                  y={(d) => yOpmScale(d.ddbOpm)}
                  curve={curveMonotoneX}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.2}
                />
                <LinePath
                  data={years}
                  x={(d) => xScale(d.year)}
                  y={(d) => yOpmScale(d.slOpm)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                />

                <AxisLeft
                  scale={yOpmScale}
                  numTicks={3}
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
                  top={bottomHeight}
                  scale={xScale}
                  numTicks={tickCount}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `Y${Math.round(Number(v))}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Asset year"
                  labelOffset={28}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Straight-line (SL)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--series-secondary)]" />
          Double-declining balance (DDB)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Units-of-production (UoP)
        </span>
        {showAltLife && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--text-muted)]" />
            Alt SL life ({computed.altUsefulLife} yrs)
          </span>
        )}
      </div>
    </div>
  );
}

function NbvAndDerecognitionView({
  computed,
  height,
}: {
  computed: DepreciationAssetLifeResult;
  height: number;
}) {
  const nbv = computed.nbvSeries;
  const maxY = Math.max(computed.historicalCost, computed.saleProceeds) * 1.08;
  const saleYear = computed.saleYear;
  const saleProceeds = computed.saleProceeds;
  const derec = computed.derecognition;

  return (
    <div>
      <PlotFrame
        title="Net book value decay versus salvage floor and disposal proceeds"
        height={height <= 260 ? height : Math.max(height, 400)}
        margin={{ top: 24, right: 24, bottom: 56, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, computed.usefulLife],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxY],
            range: [innerHeight, 0],
            nice: true,
          });

          const saleX = xScale(saleYear);
          const proceedsY = yScale(saleProceeds);
          const slBvY = yScale(derec.sl.carryingAmount);
          const ddbBvY = yScale(derec.ddb.carryingAmount);
          const uopBvY = yScale(derec.uop.carryingAmount);
          const salvageY = yScale(computed.salvageValue);

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'sale-summary',
              target: { x: saleX, y: proceedsY },
              lines: [
                {
                  text: `Y${saleYear} sale: ${formatK(saleProceeds)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `SL ${formatGL(derec.sl.gainOrLoss)}`,
                  fill:
                    derec.sl.gainOrLoss >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)',
                },
                {
                  text: `DDB ${formatGL(derec.ddb.gainOrLoss)}`,
                  fill:
                    derec.ddb.gainOrLoss >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)',
                },
                {
                  text: `UoP ${formatGL(derec.uop.gainOrLoss)}`,
                  fill:
                    derec.uop.gainOrLoss >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)',
                },
              ],
              preferredPlacements: ['top-right', 'right', 'top-left'],
              priority: 2,
              stroke: 'var(--border-strong)',
            },
          ];

          if (computed.schedule.ddbResidualAboveSalvage > 0.5) {
            const endX = xScale(computed.usefulLife);
            const endDdbY = yScale(computed.schedule.ddbEndingNbv);
            calloutRequests.push({
              id: 'residual',
              target: { x: endX, y: endDdbY },
              lines: [
                {
                  text: `DDB residual: ${formatK(computed.schedule.ddbResidualAboveSalvage)}`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: 'True-up or loss at retirement',
                  fill: 'var(--text-muted)',
                },
              ],
              preferredPlacements: ['left', 'top-left', 'above'],
              priority: 1,
              stroke: 'var(--series-secondary)',
            });
          }

          const avoidPoints: CalloutPoint[] = [
            { x: saleX, y: proceedsY },
            { x: saleX, y: slBvY },
            { x: saleX, y: ddbBvY },
            { x: saleX, y: uopBvY },
          ];
          const curveSamples: CalloutPoint[] = nbv.flatMap((d) => [
            { x: xScale(d.year), y: yScale(d.slNbv) },
            { x: xScale(d.year), y: yScale(d.ddbNbv) },
            { x: xScale(d.year), y: yScale(d.uopNbv) },
          ]);

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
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
                numTicks={isCompact ? 4 : 6}
              />
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : Math.min(computed.usefulLife + 1, 11)}
              />

              {/* Salvage floor line */}
              {computed.salvageValue > 0 && (
                <g>
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={salvageY}
                    y2={salvageY}
                    stroke="var(--text-muted)"
                    strokeDasharray="5,4"
                    strokeWidth={1.3}
                  />
                  <text
                    x={6}
                    y={salvageY - 6}
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Salvage floor {formatK(computed.salvageValue)}
                  </text>
                </g>
              )}

              {/* Sale year vertical guide */}
              <line
                x1={saleX}
                x2={saleX}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeDasharray="3,3"
                strokeWidth={1.2}
              />

              {/* NBV curves */}
              <LinePath
                data={nbv}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.uopNbv)}
                curve={curveMonotoneX}
                stroke="var(--semantic-positive)"
                strokeWidth={2}
                strokeDasharray="4,3"
              />
              <LinePath
                data={nbv}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.ddbNbv)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2.4}
              />
              <LinePath
                data={nbv}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.slNbv)}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Carrying value dots at disposal year */}
              <circle
                cx={saleX}
                cy={slBvY}
                r={4.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />
              <circle
                cx={saleX}
                cy={ddbBvY}
                r={4.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />
              <circle
                cx={saleX}
                cy={uopBvY}
                r={4.5}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />

              {/* Vertical gain/loss stem from SL carrying value to proceeds */}
              <line
                x1={saleX}
                x2={saleX}
                y1={slBvY}
                y2={proceedsY}
                stroke={
                  derec.sl.gainOrLoss >= 0
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)'
                }
                strokeWidth={2.5}
                strokeOpacity={0.7}
              />

              {/* Sale proceeds diamond marker */}
              <polygon
                points={`${saleX},${proceedsY - 7} ${saleX + 7},${proceedsY} ${saleX},${proceedsY + 7} ${saleX - 7},${proceedsY}`}
                fill="var(--bg-surface)"
                stroke={
                  derec.sl.gainOrLoss >= 0
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)'
                }
                strokeWidth={2.2}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(0)}k`}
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
                numTicks={isCompact ? 4 : Math.min(computed.usefulLife + 1, 11)}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `Y${Math.round(Number(v))}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Asset age (years)"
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
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          SL net book value
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--series-secondary)]" />
          DDB net book value
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          UoP net book value
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rotate-45 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)]" />
          Sale proceeds ({formatK(saleProceeds)})
        </span>
      </div>
    </div>
  );
}

function PeerAssetAgeView({
  computed,
  height,
}: {
  computed: DepreciationAssetLifeResult;
  height: number;
}) {
  const peers = computed.peers;
  const maxLife = Math.max(...peers.map((p) => p.totalUsefulLife), 30);

  return (
    <div>
      <PlotFrame
        title="Peer PP&E total useful life decomposition: estimated age plus remaining life"
        height={height <= 260 ? height : Math.max(height, 360)}
        margin={{ top: 28, right: 165, bottom: 56, left: 86 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, maxLife * 1.12],
            range: [0, innerWidth],
            nice: true,
          });
          const yScale = scaleBand<string>({
            domain: peers.map((p) => p.name),
            range: [0, innerHeight],
            padding: 0.34,
          });

          const barHeight = Math.min(44, yScale.bandwidth());
          const avoidBoxes: CalloutBox[] = peers.map((p) => ({
            x: 0,
            y: (yScale(p.name) ?? 0) + (yScale.bandwidth() - barHeight) / 2,
            width: xScale(p.totalUsefulLife),
            height: barHeight,
          }));

          const vz = computed.verizonPeer;
          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'vz-note',
                target: {
                  x: xScale(vz.estimatedAge),
                  y: (yScale(vz.name) ?? 0) + yScale.bandwidth() / 2,
                },
                lines: [
                  {
                    text: 'Age + Rem = Total life',
                    fill: 'var(--text-primary)',
                  },
                  {
                    text: `${vz.estimatedAge.toFixed(1)} + ${vz.remainingUsefulLife.toFixed(1)} = ${vz.totalUsefulLife.toFixed(1)} yrs`,
                    fill: 'var(--accent-primary)',
                  },
                ],
                preferredPlacements: ['top-right', 'above', 'right'],
                stroke: 'var(--border-strong)',
              },
            ],
            avoidBoxes,
            innerWidth,
            innerHeight,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {peers.map((p) => {
                const bandY = yScale(p.name) ?? 0;
                const yPos = bandY + (yScale.bandwidth() - barHeight) / 2;
                const ageWidth = Math.max(0, xScale(p.estimatedAge));
                const remWidth = Math.max(0, xScale(p.remainingUsefulLife));
                const totalX = xScale(p.totalUsefulLife);
                const passedPct = Math.round(p.pctUsefulLifePassed * 100);
                const capexPct =
                  p.reinvestmentRatio !== null
                    ? `${Math.round(p.reinvestmentRatio * 100)}%`
                    : '—';
                const fatText =
                  p.fixedAssetTurnover !== null
                    ? `${p.fixedAssetTurnover.toFixed(1)}x`
                    : '—';

                return (
                  <Group key={p.id}>
                    <Bar
                      x={0}
                      y={yPos}
                      width={ageWidth}
                      height={barHeight}
                      fill="var(--accent-primary)"
                      rx={3}
                    />
                    <Bar
                      x={ageWidth}
                      y={yPos}
                      width={remWidth}
                      height={barHeight}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.78}
                      rx={3}
                    />

                    {/* Segment values inside wider bars */}
                    {ageWidth > 44 && (
                      <text
                        x={ageWidth / 2}
                        y={yPos + barHeight / 2 + 4}
                        textAnchor="middle"
                        fontSize={11}
                        fontFamily="var(--font-mono)"
                        fill="var(--accent-on-primary)"
                      >
                        {p.estimatedAge.toFixed(1)}y
                      </text>
                    )}
                    {remWidth > 44 && (
                      <text
                        x={ageWidth + remWidth / 2}
                        y={yPos + barHeight / 2 + 4}
                        textAnchor="middle"
                        fontSize={11}
                        fontFamily="var(--font-mono)"
                        fill="var(--bg-surface)"
                      >
                        {p.remainingUsefulLife.toFixed(1)}y
                      </text>
                    )}

                    {/* Right-side summary metrics */}
                    {!isCompact && (
                      <g>
                        <text
                          x={totalX + 10}
                          y={yPos + barHeight / 2 - 3}
                          fontSize={11}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-primary)"
                        >
                          {p.totalUsefulLife.toFixed(1)} yrs ({passedPct}% used)
                        </text>
                        <text
                          x={totalX + 10}
                          y={yPos + barHeight / 2 + 12}
                          fontSize={10}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-muted)"
                        >
                          CapEx/D {capexPct} · FAT {fatText}
                        </text>
                      </g>
                    )}
                  </Group>
                );
              })}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                hideTicks
                stroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-primary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'end',
                  dx: -8,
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
                label="Estimated years (SL, zero salvage assumption)"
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
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]" />
          Estimated age (Accum. Depr. / Depr. Exp.)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-positive)]/80" />
          Remaining useful life (Net PP&amp;E / Depr. Exp.)
        </span>
        <span className="text-[var(--text-muted)]">
          Source baselines: 2017 annual reports (LM 7 Ex. 6) and AMRC (LM 2 KC Q6 / LM 7 PP 7)
        </span>
      </div>
    </div>
  );
}

export function DepreciationAssetLifeChart({
  computed,
  height = 400,
}: VisualizerChartProps<DepreciationAssetLifeParams, DepreciationAssetLifeResult>) {
  if (computed.viewMode === 1) {
    return <NbvAndDerecognitionView computed={computed} height={height} />;
  }
  if (computed.viewMode === 2) {
    return <PeerAssetAgeView computed={computed} height={height} />;
  }
  return <DeprAndOpmView computed={computed} height={height} />;
}
