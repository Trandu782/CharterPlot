'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  FuturesMarginMtmParams,
  FuturesMarginMtmResult,
} from '@/math/derivatives/futures-margin-mtm';

function formatCompactCurrency(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

function formatCompactPercent(value: number): string {
  const pct = value * 100;
  const sign = pct > 0 ? '+' : '';
  if (Math.abs(pct) >= 100) return `${sign}${pct.toFixed(0)}%`;
  return `${sign}${pct.toFixed(1)}%`;
}

export function FuturesMarginMtmChart({
  computed,
  height = 400,
}: VisualizerChartProps<FuturesMarginMtmParams, FuturesMarginMtmResult>) {
  const viewMode = computed.sanitizedViewMode;

  if (viewMode === 1) {
    return <ForwardVsFuturesView computed={computed} height={height} />;
  }
  if (viewMode === 2) {
    return <ImplicitLeverageView computed={computed} height={height} />;
  }
  return <MarginPathView computed={computed} height={height} />;
}

function MarginPathView({
  computed,
  height,
}: {
  computed: FuturesMarginMtmResult;
  height: number;
}) {
  const { days, effectiveInitialMargin: IM, effectiveMaintenanceMargin: MM } = computed;

  const balances = days.flatMap((d) => [d.preCallBalance, d.postCallBalance]);
  const minBal = Math.min(...balances, MM);
  const maxBal = Math.max(...balances, IM);
  const span = Math.max(400, maxBal - minBal);
  const yMin = Math.max(0, Math.min(minBal - span * 0.25, MM - span * 0.15));
  const yMax = maxBal + span * 0.18;

  const maxCall = Math.max(0, ...days.map((d) => d.marginCall));
  const biggestBreach = days.reduce<(typeof days)[number] | null>((best, d) => {
    if (!d.breachedMaintenance) return best;
    if (!best || d.marginCall > best.marginCall) return d;
    return best;
  }, null);

  return (
    <div>
      <PlotFrame
        title="Futures daily mark-to-market margin balance and variation margin calls"
        height={height}
        margin={{ top: 24, right: 28, bottom: 56, left: 66 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: days.map((d) => d.label),
            range: [0, innerWidth],
            padding: 0.25,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });
          const callScale = scaleLinear<number>({
            domain: [0, Math.max(IM * 0.85, maxCall * 1.4, 500)],
            range: [0, innerHeight * 0.34],
          });

          const xCenter = (label: string) =>
            (xScale(label) ?? 0) + xScale.bandwidth() / 2;

          const imY = yScale(IM);
          const mmY = yScale(MM);

          const breachTarget = biggestBreach
            ? {
                x: xCenter(biggestBreach.label),
                y: yScale(biggestBreach.preCallBalance),
              }
            : null;
          const breachLines = biggestBreach
            ? [
                {
                  text: `Pre-call $${biggestBreach.preCallBalance.toFixed(0)}`,
                  fill: 'var(--semantic-negative)',
                },
                {
                  text: `Call $${biggestBreach.marginCall.toFixed(0)}`,
                  fill: 'var(--text-primary)',
                },
              ]
            : [];

          const breachCallouts =
            biggestBreach && breachTarget && !isCompact
              ? resolveCalloutLayout({
                  requests: [
                    {
                      id: 'largest-breach',
                      target: breachTarget,
                      lines: breachLines,
                    },
                  ],
                  avoidPoints: days.map((d) => ({
                    x: xCenter(d.label),
                    y: yScale(d.postCallBalance),
                  })),
                  innerWidth,
                  innerHeight,
                })
              : [];

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Maintenance-to-Initial margin buffer band */}
              {MM < IM && (
                <rect
                  x={0}
                  y={imY}
                  width={innerWidth}
                  height={Math.max(0, mmY - imY)}
                  fill="var(--accent-primary)"
                  fillOpacity={0.07}
                />
              )}

              {/* IM and MM threshold lines */}
              <line
                x1={0}
                x2={innerWidth}
                y1={imY}
                y2={imY}
                stroke="var(--accent-primary)"
                strokeWidth={1.3}
                strokeDasharray="5,4"
              />
              <line
                x1={0}
                x2={innerWidth}
                y1={mmY}
                y2={mmY}
                stroke="var(--semantic-negative)"
                strokeWidth={1.3}
                strokeDasharray="4,4"
              />

              {/* Threshold labels pinned right */}
              <text
                x={innerWidth - 4}
                y={imY - 5}
                textAnchor="end"
                fill="var(--accent-primary)"
                fontSize={10}
                fontFamily="var(--font-mono)"
              >
                IM ${IM.toFixed(0)}
              </text>
              <text
                x={innerWidth - 4}
                y={mmY + 12}
                textAnchor="end"
                fill="var(--semantic-negative)"
                fontSize={10}
                fontFamily="var(--font-mono)"
              >
                MM ${MM.toFixed(0)}
              </text>

              {/* Variation margin call bars anchored along bottom */}
              {days.map((d) => {
                if (d.marginCall <= 0) return null;
                const barW = Math.min(28, xScale.bandwidth() * 0.65);
                const barH = callScale(d.marginCall);
                const bx = xCenter(d.label) - barW / 2;
                const by = innerHeight - barH;
                return (
                  <g key={`call-${d.label}`}>
                    <Bar
                      x={bx}
                      y={by}
                      width={barW}
                      height={barH}
                      fill="var(--series-secondary)"
                      fillOpacity={0.55}
                      stroke="var(--series-secondary)"
                      strokeWidth={1}
                    />
                    {!isCompact && (
                      <text
                        x={xCenter(d.label)}
                        y={by - 4}
                        textAnchor="middle"
                        fill="var(--text-secondary)"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                      >
                        +${d.marginCall.toFixed(0)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Vertical drop segments from pre-call breach to post-call reset */}
              {days.map((d) => {
                if (!d.breachedMaintenance) return null;
                const cx = xCenter(d.label);
                return (
                  <line
                    key={`snap-${d.label}`}
                    x1={cx}
                    x2={cx}
                    y1={yScale(d.preCallBalance)}
                    y2={yScale(d.postCallBalance)}
                    stroke="var(--semantic-negative)"
                    strokeWidth={1.6}
                    strokeDasharray="3,2"
                  />
                );
              })}

              {/* Post-call margin balance trajectory */}
              <LinePath
                data={days}
                x={(d) => xCenter(d.label)}
                y={(d) => yScale(d.postCallBalance)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Breach markers (pre-call) and post-call markers */}
              {days.map((d) => {
                const cx = xCenter(d.label);
                return (
                  <g key={`pt-${d.label}`}>
                    {d.breachedMaintenance && (
                      <circle
                        cx={cx}
                        cy={yScale(d.preCallBalance)}
                        r={5}
                        fill="var(--semantic-negative)"
                        stroke="var(--bg-surface)"
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={yScale(d.postCallBalance)}
                      r={4.5}
                      fill="var(--bg-surface)"
                      stroke="var(--accent-primary)"
                      strokeWidth={2.2}
                    />
                  </g>
                );
              })}

              {/* Callout for largest breach */}
              {!isCompact && breachCallouts.length > 0 && (
                <ChartCalloutLayer callouts={breachCallouts} />
              )}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                label="Trading day (settlement date)"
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
          Post-call margin balance
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--semantic-negative)]" />
          Maintenance breach (pre-call)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--series-secondary)] bg-[var(--series-secondary)]/55" />
          Variation margin call
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t border-dashed border-[var(--accent-primary)]" />
          IM / MM threshold corridor
        </span>
      </div>
    </div>
  );
}

function ForwardVsFuturesView({
  computed,
  height,
}: {
  computed: FuturesMarginMtmResult;
  height: number;
}) {
  const { days } = computed;
  const values = days.flatMap((d) => [d.forwardUnrealizedMtm, d.dailyMtm, 0]);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const pad = Math.max(150, (maxVal - minVal) * 0.18);
  const yMin = minVal - pad;
  const yMax = maxVal + pad;

  return (
    <div>
      <PlotFrame
        title="Forward unrealized MTM accumulation versus futures daily reset to zero"
        height={height}
        margin={{ top: 24, right: 28, bottom: 56, left: 66 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: days.map((d) => d.label),
            range: [0, innerWidth],
            padding: 0.25,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });
          const xCenter = (label: string) =>
            (xScale(label) ?? 0) + xScale.bandwidth() / 2;
          const zeroY = yScale(0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Zero baseline */}
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1.3}
              />

              {/* Daily futures realized cash MTM bars */}
              {days.map((d) => {
                if (d.dayIndex === 0) return null;
                const barW = Math.min(26, xScale.bandwidth() * 0.55);
                const topY = Math.min(zeroY, yScale(d.dailyMtm));
                const barH = Math.abs(yScale(d.dailyMtm) - zeroY);
                const positive = d.dailyMtm >= 0;
                return (
                  <Bar
                    key={`realized-${d.label}`}
                    x={xCenter(d.label) - barW / 2}
                    y={topY}
                    width={barW}
                    height={barH}
                    fill={
                      positive
                        ? 'var(--semantic-positive)'
                        : 'var(--semantic-negative)'
                    }
                    fillOpacity={0.35}
                    stroke={
                      positive
                        ? 'var(--semantic-positive)'
                        : 'var(--semantic-negative)'
                    }
                    strokeWidth={1}
                  />
                );
              })}

              {/* Forward accumulating unrealized MTM line */}
              <LinePath
                data={days}
                x={(d) => xCenter(d.label)}
                y={(d) => yScale(d.forwardUnrealizedMtm)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {days.map((d) => (
                <circle
                  key={`fwd-${d.label}`}
                  cx={xCenter(d.label)}
                  cy={yScale(d.forwardUnrealizedMtm)}
                  r={4.2}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth={2}
                />
              ))}

              {/* Futures contract value pinned at 0 after daily settlement */}
              {days.map((d) => (
                <circle
                  key={`reset-${d.label}`}
                  cx={xCenter(d.label)}
                  cy={zeroY}
                  r={4}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.3}
                />
              ))}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                label="Trading day (settlement date)"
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
          Forward unrealized MTM (accumulates)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--series-secondary)]" />
          Futures contract MTM (resets to $0)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive)]/35" />
          Daily futures cash settlement (+/-)
        </span>
      </div>
    </div>
  );
}

function ImplicitLeverageView({
  computed,
  height,
}: {
  computed: FuturesMarginMtmResult;
  height: number;
}) {
  const { leverage } = computed;
  const bars = [
    {
      id: 'spot-cash',
      label: 'Spot (cash outlay)',
      sublabel: `$${(leverage.spotOutlay / 1000).toFixed(1)}k outlay`,
      value: leverage.spotReturn,
      kind: 'spot' as const,
    },
    {
      id: 'futures-im',
      label: 'Futures (margin)',
      sublabel: `$${(computed.effectiveInitialMargin / 1000).toFixed(2)}k IM`,
      value: leverage.futuresReturnOnMargin,
      kind: 'futures' as const,
    },
    {
      id: 'spot-financed',
      label: 'Spot (borrowed)',
      sublabel: `$${leverage.spotFinancingCost.toFixed(0)} interest`,
      value: leverage.leveragedSpotReturn,
      kind: 'spot' as const,
    },
    {
      id: 'futures-financed',
      label: 'Futures (borrowed)',
      sublabel: `$${leverage.futuresMarginFinancingCost.toFixed(2)} interest`,
      value: leverage.leveragedFuturesReturn,
      kind: 'futures' as const,
    },
  ];

  const vals = bars.map((b) => b.value);
  const rawMin = Math.min(...vals, 0);
  const rawMax = Math.max(...vals, 0);
  const span = Math.max(0.2, rawMax - rawMin);
  const yMin = rawMin - (rawMin < 0 ? span * 0.16 : 0);
  const yMax = rawMax + (rawMax > 0 ? span * 0.16 : span * 0.08);

  return (
    <div>
      <PlotFrame
        title="Spot versus futures implicit leverage return comparison"
        height={height}
        margin={{ top: 28, right: 28, bottom: 68, left: 68 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.34,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });
          const zeroY = yScale(0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1.3}
              />

              {bars.map((b) => {
                const bx = xScale(b.label) ?? 0;
                const bw = xScale.bandwidth();
                const valY = yScale(b.value);
                const topY = Math.min(zeroY, valY);
                const barH = Math.max(2, Math.abs(valY - zeroY));
                const fill =
                  b.kind === 'spot'
                    ? 'var(--accent-primary)'
                    : b.value >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)';
                const labelY = b.value >= 0 ? topY - 7 : topY + barH + 13;

                return (
                  <g key={b.id}>
                    <Bar
                      x={bx}
                      y={topY}
                      width={bw}
                      height={barH}
                      fill={fill}
                      fillOpacity={0.82}
                    />
                    <text
                      x={bx + bw / 2}
                      y={labelY}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize={11}
                      fontFamily="var(--font-mono)"
                    >
                      {formatCompactPercent(b.value)}
                    </text>
                    {!isCompact && (
                      <text
                        x={bx + bw / 2}
                        y={innerHeight + 36}
                        textAnchor="middle"
                        fill="var(--text-muted)"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                      >
                        {b.sublabel}
                      </text>
                    )}
                  </g>
                );
              })}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCompactPercent(Number(v))}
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
                  fill: 'var(--text-secondary)',
                  fontSize: isCompact ? 10 : 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                })}
              />
            </Group>
          );
        }}
      </PlotFrame>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]/85" />
          Spot position return
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]/85" />
          Futures negative return on margin / interest
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]/85" />
          Futures positive return on margin / interest
        </span>
        <span className="text-[var(--text-muted)]">
          Effective IM leverage: {leverage.futuresLeverageRatioOnMargin.toFixed(1)}x notional / IM
        </span>
      </div>
    </div>
  );
}
