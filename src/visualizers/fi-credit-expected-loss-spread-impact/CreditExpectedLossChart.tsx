'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AreaClosed, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  BENCHMARK_SHORT_BOND,
  computeCreditRiskGrid,
  type CreditExpectedLossAnalytics,
  type CreditExpectedLossParams,
} from '@/math/fixed-income/credit-expected-loss';

export function CreditExpectedLossChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<CreditExpectedLossParams, CreditExpectedLossAnalytics>) {
  const isSpreadShockMode = computed.mode === 1;

  const grid = useMemo(
    () =>
      viewMode === 'heatmap-2d'
        ? computeCreditRiskGrid(params, 41, 41)
        : null,
    [params, viewMode],
  );

  if (viewMode === 'heatmap-2d' && grid) {
    if (!isSpreadShockMode) {
      return (
        <Heatmap2D
          grid={grid}
          xLabel="Probability of default (POD)"
          yLabel="Recovery rate (RR)"
          xShortLabel="POD"
          yShortLabel="RR"
          formatX={(x) => `${(x * 100).toFixed(1)}%`}
          formatY={(y) => `${(y * 100).toFixed(0)}%`}
          formatValue={(v) => `${v.toFixed(1)} bps`}
          formatLegendValue={(v) => `${v.toFixed(0)} bps`}
          currentX={computed.expectedLoss.pod}
          currentY={computed.effectiveRecoveryRate}
          footnote="Click any cell to update POD and RR (switches tier to Custom)"
          ariaLabel="Expected loss sensitivity heatmap across POD and recovery rate"
          height={height}
          onSelectPoint={(pod, rr) => {
            onChangeParams?.({
              pod: Number(pod.toFixed(3)),
              recoveryRate: Number(rr.toFixed(2)),
              seniorityPreset: 0,
            });
          }}
        />
      );
    }

    return (
      <Heatmap2D
        grid={grid}
        xLabel="Annualized modified duration (years)"
        yLabel="Spread change (bps)"
        xShortLabel="Dur"
        yShortLabel="ΔS"
        formatX={(x) => `${x.toFixed(1)}y`}
        formatY={(y) => `${y > 0 ? '+' : ''}${y.toFixed(0)} bps`}
        formatValue={(v) => `${(v * 100).toFixed(2)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(0)}%`}
        currentX={computed.spreadShock.annModDur}
        currentY={computed.spreadShock.deltaSpreadBps}
        footnote="Click any cell to update duration and spread shock"
        ariaLabel="Percentage full price change heatmap across modified duration and spread shock"
        height={height}
        onSelectPoint={(dur, dsBps) => {
          onChangeParams?.({
            annModDur: Number(dur.toFixed(2)),
            deltaSpreadBps: Math.round(dsBps),
          });
        }}
      />
    );
  }

  if (!isSpreadShockMode) {
    return (
      <ExpectedLossPrimaryChart
        computed={computed}
        height={height}
      />
    );
  }

  return (
    <SpreadShockPrimaryChart
      computed={computed}
      height={height}
    />
  );
}

function ExpectedLossPrimaryChart({
  computed,
  height,
}: {
  computed: CreditExpectedLossAnalytics;
  height: number;
}) {
  const el = computed.expectedLoss;
  const ladder = computed.seniorityLadder;

  const spreadMax = Math.max(
    100,
    el.fairCreditSpreadBps,
    el.observedSpreadBps,
  ) * 1.24;

  const ladderMax = Math.max(
    40,
    ...ladder.map((t) => t.expectedLossBps),
  ) * 1.28;

  const spreadBars = [
    {
      key: 'fair',
      label: 'Fair EL spread',
      value: el.fairCreditSpreadBps,
      fill: 'var(--accent-primary)',
    },
    {
      key: 'obs',
      label: 'Observed spread',
      value: el.observedSpreadBps,
      fill: el.isFairlyCompensated
        ? 'var(--semantic-positive)'
        : 'var(--semantic-negative)',
    },
  ];

  return (
    <div>
      <PlotFrame
        title="Observed credit spread versus fair expected loss and LM 16 seniority recovery ladder"
        height={height}
        margin={{ top: 34, right: 24, bottom: 56, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const panelGap = isCompact ? 34 : 58;
          const leftW = isCompact
            ? innerWidth
            : Math.max(180, Math.floor((innerWidth - panelGap) * 0.44));
          const rightX = isCompact ? 0 : leftW + panelGap;
          const rightW = isCompact ? innerWidth : Math.max(200, innerWidth - rightX);

          const topH = isCompact ? Math.floor((innerHeight - 52) * 0.46) : innerHeight;
          const bottomY = isCompact ? topH + 52 : 0;
          const bottomH = isCompact ? Math.max(100, innerHeight - bottomY) : innerHeight;

          const xSpread = scaleBand<string>({
            domain: spreadBars.map((b) => b.key),
            range: [0, leftW],
            padding: 0.36,
          });
          const ySpread = scaleLinear<number>({
            domain: [0, spreadMax],
            range: [topH, 0],
            nice: true,
          });

          const xLadder = scaleBand<string>({
            domain: ladder.map((t) => t.key),
            range: [0, rightW],
            padding: 0.32,
          });
          const yLadder = scaleLinear<number>({
            domain: [0, ladderMax],
            range: [bottomH, 0],
            nice: true,
          });

          const surplusColor = el.isFairlyCompensated
            ? 'var(--semantic-positive)'
            : 'var(--semantic-negative)';
          const surplusSign = el.excessSpreadBps >= 0 ? '+' : '';
          const surplusLabel = `${surplusSign}${el.excessSpreadBps.toFixed(1)} bps ${el.isFairlyCompensated ? 'surplus' : 'deficit'}`;

          const fairBarX = xSpread('fair') ?? 0;
          const obsBarX = xSpread('obs') ?? 0;
          const barW = xSpread.bandwidth();

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Left / Top Panel: Observed spread vs. Fair Expected Loss */}
              <g>
                <text
                  x={0}
                  y={-14}
                  fontSize={12}
                  fontFamily="var(--font-sans)"
                  fontWeight={500}
                  fill="var(--text-primary)"
                >
                  Spread vs. fair expected loss
                </text>

                <GridRows
                  scale={ySpread}
                  width={leftW}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 3 : 5}
                />

                {/* Reference line at fair EL level across panel */}
                <line
                  x1={0}
                  x2={leftW}
                  y1={ySpread(el.fairCreditSpreadBps)}
                  y2={ySpread(el.fairCreditSpreadBps)}
                  stroke="var(--accent-primary)"
                  strokeOpacity={0.45}
                  strokeDasharray="4,3"
                  strokeWidth={1.2}
                />

                {/* Spread compensation gap highlight bar on observed column */}
                <rect
                  x={obsBarX - 4}
                  y={Math.min(
                    ySpread(el.fairCreditSpreadBps),
                    ySpread(el.observedSpreadBps),
                  )}
                  width={barW + 8}
                  height={Math.max(
                    1,
                    Math.abs(
                      ySpread(el.fairCreditSpreadBps) -
                        ySpread(el.observedSpreadBps),
                    ),
                  )}
                  fill={surplusColor}
                  fillOpacity={0.14}
                  rx={2}
                />

                {spreadBars.map((bar) => {
                  const x = xSpread(bar.key) ?? 0;
                  const y = ySpread(bar.value);
                  const h = Math.max(0, topH - y);
                  return (
                    <g key={bar.key}>
                      <Bar
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx={3}
                        fill={bar.fill}
                      />
                      <text
                        x={x + barW / 2}
                        y={Math.max(10, y - 6)}
                        textAnchor="middle"
                        fontSize={11}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-primary)"
                      >
                        {bar.value.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {!isCompact && (
                  <text
                    x={(fairBarX + obsBarX + barW) / 2}
                    y={topH + 38}
                    textAnchor="middle"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill={surplusColor}
                  >
                    {surplusLabel}
                  </text>
                )}

                <AxisLeft
                  scale={ySpread}
                  numTicks={isCompact ? 3 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />
                <AxisBottom
                  top={topH}
                  scale={xSpread}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(k) =>
                    k === 'fair' ? 'Fair EL' : 'Observed'
                  }
                  tickLabelProps={() => ({
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  })}
                />
              </g>

              {/* Right / Bottom Panel: LM 16 Seniority Recovery Ladder */}
              <g transform={`translate(${rightX}, ${bottomY})`}>
                <text
                  x={0}
                  y={-14}
                  fontSize={12}
                  fontFamily="var(--font-sans)"
                  fontWeight={500}
                  fill="var(--text-primary)"
                >
                  {`LM 16 seniority ladder (POD ${(el.pod * 100).toFixed(1)}%)`}
                </text>

                <GridRows
                  scale={yLadder}
                  width={rightW}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 3 : 5}
                />

                {ladder.map((tier) => {
                  const x = xLadder(tier.key) ?? 0;
                  const bw = xLadder.bandwidth();
                  const y = yLadder(tier.expectedLossBps);
                  const h = Math.max(0, bottomH - y);
                  const fill = tier.isActive
                    ? 'var(--accent-primary)'
                    : tier.preset === 1
                      ? 'var(--semantic-positive)'
                      : tier.preset === 2
                        ? 'var(--series-secondary)'
                        : 'var(--semantic-negative)';

                  return (
                    <g key={tier.key}>
                      <Bar
                        x={x}
                        y={y}
                        width={bw}
                        height={h}
                        rx={3}
                        fill={fill}
                        fillOpacity={tier.isActive ? 1 : 0.72}
                        stroke={tier.isActive ? 'var(--text-primary)' : 'none'}
                        strokeWidth={tier.isActive ? 1.5 : 0}
                      />
                      <text
                        x={x + bw / 2}
                        y={Math.max(10, y - 6)}
                        textAnchor="middle"
                        fontSize={11}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-primary)"
                      >
                        {tier.expectedLossBps.toFixed(1)}
                      </text>
                      {!isCompact && (
                        <text
                          x={x + bw / 2}
                          y={bottomH + 38}
                          textAnchor="middle"
                          fontSize={11}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-muted)"
                        >
                          {`RR ${(tier.recoveryRate * 100).toFixed(0)}%`}
                        </text>
                      )}
                    </g>
                  );
                })}

                <AxisLeft
                  scale={yLadder}
                  numTicks={isCompact ? 3 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />
                <AxisBottom
                  top={bottomH}
                  scale={xLadder}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(k) =>
                    k === 'senior-secured'
                      ? 'Secured'
                      : k === 'senior-unsecured'
                        ? 'Senior'
                        : 'Subord.'
                  }
                  tickLabelProps={() => ({
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  })}
                />
              </g>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Fair EL spread (POD × LGD)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{
              background: el.isFairlyCompensated
                ? 'var(--semantic-positive)'
                : 'var(--semantic-negative)',
            }}
          />
          Observed credit spread ({el.isFairlyCompensated ? 'surplus' : 'deficit'})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)] opacity-75" />
          Senior secured (58% RR)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)] opacity-75" />
          Senior unsecured (46% RR)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)] opacity-75" />
          Subordinated (23% RR)
        </span>
      </div>
    </div>
  );
}

function SpreadShockPrimaryChart({
  computed,
  height,
}: {
  computed: CreditExpectedLossAnalytics;
  height: number;
}) {
  const s = computed.spreadShock;
  const points = s.curvePoints;
  const xMin = points[0]?.deltaSpreadBps ?? -250;
  const xMax = points[points.length - 1]?.deltaSpreadBps ?? 300;

  const allY = points.flatMap((p) => [
    p.durationOnlyPct,
    p.totalPct,
    p.benchmarkTotalPct,
  ]);
  const rawMinY = Math.min(...allY, s.totalPctChange, s.durationOnlyPctChange);
  const rawMaxY = Math.max(...allY, s.totalPctChange, s.durationOnlyPctChange);
  const yPad = Math.max(0.02, (rawMaxY - rawMinY) * 0.12);
  const yMin = rawMinY - yPad;
  const yMax = rawMaxY + yPad;

  const gapMin = Math.min(0, s.deltaSpreadBps);
  const gapMax = Math.max(0, s.deltaSpreadBps);
  const gapPoints = points.filter(
    (p) => p.deltaSpreadBps >= gapMin - 1e-6 && p.deltaSpreadBps <= gapMax + 1e-6,
  );
  const hasShock = Math.abs(s.deltaSpreadBps) > 0;

  return (
    <div>
      <PlotFrame
        title="Full price percentage change across credit spread shocks comparing active bond and short-duration benchmark"
        height={height}
        margin={{ top: 24, right: 24, bottom: 64, left: 62 }}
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

          const shockClamped = Math.min(xMax, Math.max(xMin, s.deltaSpreadBps));
          const shockX = xScale(shockClamped);
          const totalY = yScale(s.totalPctChange);
          const durOnlyY = yScale(s.durationOnlyPctChange);
          const benchY = yScale(s.benchmarkTotalPctChange);
          const zeroX = xScale(0);
          const zeroY = yScale(0);

          const curveSamples: CalloutPoint[] = points
            .filter((_, idx) => idx % 4 === 0)
            .flatMap((p) => [
              { x: xScale(p.deltaSpreadBps), y: yScale(p.totalPct) },
              { x: xScale(p.deltaSpreadBps), y: yScale(p.benchmarkTotalPct) },
            ]);

          const avoidPoints: CalloutPoint[] = hasShock
            ? [
                { x: zeroX, y: zeroY },
                { x: shockX, y: totalY },
                { x: shockX, y: durOnlyY },
                { x: shockX, y: benchY },
              ]
            : [{ x: zeroX, y: zeroY }];

          const requests: CalloutRequest[] = [];
          if (hasShock) {
            requests.push({
              id: 'active-shock',
              target: { x: shockX, y: totalY },
              priority: 2,
              preferredPlacements:
                s.deltaSpreadBps >= 0
                  ? ['bottom-left', 'top-left', 'below']
                  : ['top-right', 'bottom-right', 'above'],
              lines: [
                {
                  text: `Active D+C ${(s.totalPctChange * 100).toFixed(2)}%`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Dur only ${(s.durationOnlyPctChange * 100).toFixed(2)}%`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: `Cushion +${(s.convexityAdjustmentPct * 10000).toFixed(1)} bps`,
                  fill: 'var(--semantic-positive)',
                },
              ],
            });
            requests.push({
              id: 'bench-shock',
              target: { x: shockX, y: benchY },
              priority: 1,
              preferredPlacements:
                s.deltaSpreadBps >= 0
                  ? ['top-left', 'above', 'left']
                  : ['bottom-right', 'below', 'right'],
              lines: [
                {
                  text: `Bench 3.82y ${(s.benchmarkTotalPctChange * 100).toFixed(2)}%`,
                  fill: 'var(--text-secondary)',
                },
              ],
            });
          }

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
                numTicks={isCompact ? 4 : 6}
              />
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Zero reference axes */}
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--text-muted)"
                strokeOpacity={0.45}
                strokeWidth={1}
              />
              <line
                x1={zeroX}
                x2={zeroX}
                y1={0}
                y2={innerHeight}
                stroke="var(--text-muted)"
                strokeOpacity={0.45}
                strokeWidth={1}
              />

              {/* Convexity cushion shaded region for active bond */}
              {gapPoints.length >= 2 && (
                <AreaClosed
                  data={gapPoints}
                  x={(d) => xScale(d.deltaSpreadBps)}
                  y0={(d) => yScale(d.durationOnlyPct)}
                  y1={(d) => yScale(d.totalPct)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.16}
                />
              )}

              {/* Short-duration benchmark bond (BRWA 2030) */}
              <LinePath
                data={points}
                x={(d) => xScale(d.deltaSpreadBps)}
                y={(d) => yScale(d.benchmarkTotalPct)}
                curve={curveMonotoneX}
                stroke="var(--text-muted)"
                strokeWidth={1.8}
                strokeDasharray="6,4"
              />

              {/* Active bond duration-only tangent line */}
              <LinePath
                data={points}
                x={(d) => xScale(d.deltaSpreadBps)}
                y={(d) => yScale(d.durationOnlyPct)}
                stroke="var(--series-secondary)"
                strokeWidth={1.8}
              />

              {/* Active bond duration + convexity curve */}
              <LinePath
                data={points}
                x={(d) => xScale(d.deltaSpreadBps)}
                y={(d) => yScale(d.totalPct)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Active shock marker and vertical guide */}
              {hasShock && (
                <g>
                  <line
                    x1={shockX}
                    x2={shockX}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--border-strong)"
                    strokeDasharray="3,3"
                  />
                  <line
                    x1={shockX}
                    x2={shockX}
                    y1={totalY}
                    y2={durOnlyY}
                    stroke="var(--semantic-positive)"
                    strokeWidth={3}
                  />
                  <circle
                    cx={shockX}
                    cy={benchY}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--text-muted)"
                    strokeWidth={2}
                  />
                  <circle
                    cx={shockX}
                    cy={durOnlyY}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                  <circle
                    cx={shockX}
                    cy={totalY}
                    r={5}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                </g>
              )}

              {/* Origin marker */}
              <circle
                cx={zeroX}
                cy={zeroY}
                r={4.5}
                fill="var(--bg-surface)"
                stroke="var(--accent-primary)"
                strokeWidth={2}
              />

              {!isCompact && callouts.length > 0 && (
                <ChartCalloutLayer callouts={callouts} />
              )}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                tickFormat={(v) => {
                  const n = Number(v);
                  return `${n > 0 ? '+' : ''}${n.toFixed(0)}`;
                }}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Credit spread change (ΔSpread, bps)"
                labelOffset={30}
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
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Active bond (duration + convexity)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
          Active bond (duration only)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--text-muted)]" />
          {`${BENCHMARK_SHORT_BOND.label} (3.82y)`}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]/20 border border-[var(--semantic-positive)]/40" />
          Convexity cushion
        </span>
      </div>
    </div>
  );
}
