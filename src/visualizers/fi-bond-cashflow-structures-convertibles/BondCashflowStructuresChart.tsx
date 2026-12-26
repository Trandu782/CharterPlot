'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AreaClosed, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft, AxisRight } from '@visx/axis';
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
  BondCashflowOutput,
  BondCashflowParams,
} from '@/math/fixed-income/bond-cashflow-structures';

interface AggregatedBar {
  label: string;
  interest: number;
  scheduledPrincipal: number;
  balloonPrincipal: number;
  total: number;
  endingPrincipal: number;
}

function buildAmortizationBars(computed: BondCashflowOutput): {
  bars: AggregatedBar[];
  isAnnualized: boolean;
} {
  const { active, frequency } = computed.amortization;
  const schedule = active.schedule;
  if (schedule.length <= 36) {
    return {
      isAnnualized: false,
      bars: schedule.map((row) => ({
        label: String(row.period),
        interest: row.interestPayment,
        scheduledPrincipal: row.scheduledPrincipalPayment,
        balloonPrincipal: row.balloonPayment,
        total: row.totalPayment,
        endingPrincipal: row.endingPrincipal,
      })),
    };
  }

  // Group dense monthly/quarterly schedules into yearly bars for legibility
  const grouped: AggregatedBar[] = [];
  for (let i = 0; i < schedule.length; i += frequency) {
    const slice = schedule.slice(i, i + frequency);
    const interest = slice.reduce((acc, r) => acc + r.interestPayment, 0);
    const scheduledPrincipal = slice.reduce(
      (acc, r) => acc + r.scheduledPrincipalPayment,
      0,
    );
    const balloonPrincipal = slice.reduce((acc, r) => acc + r.balloonPayment, 0);
    const last = slice[slice.length - 1];
    if (!last) continue;
    grouped.push({
      label: `Y${Math.ceil(last.period / frequency)}`,
      interest,
      scheduledPrincipal,
      balloonPrincipal,
      total: interest + scheduledPrincipal + balloonPrincipal,
      endingPrincipal: last.endingPrincipal,
    });
  }
  return { isAnnualized: true, bars: grouped };
}

function formatCompactMoney(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(0)}k`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

function AmortizationView({
  computed,
  height,
}: {
  computed: BondCashflowOutput;
  height: number;
}) {
  const { bars, isAnnualized } = buildAmortizationBars(computed);
  const maxBar = Math.max(1, ...bars.map((b) => b.total));
  const maxBalance = Math.max(1, computed.principal);
  const lastBar = bars[bars.length - 1];
  const firstBar = bars[0];
  const showEvery = Math.max(1, Math.ceil(bars.length / 10));

  return (
    <div>
      <PlotFrame
        title="Periodic interest and principal cash flows with remaining balance"
        height={height}
        margin={{ top: 24, right: 64, bottom: 62, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.22,
          });
          const yLeftScale = scaleLinear<number>({
            domain: [0, maxBar * 1.16],
            range: [innerHeight, 0],
            nice: true,
          });
          const yRightScale = scaleLinear<number>({
            domain: [0, maxBalance * 1.1],
            range: [innerHeight, 0],
            nice: true,
          });

          const bandwidth = xScale.bandwidth();
          const barBoxes: CalloutBox[] = bars.map((b) => {
            const x = xScale(b.label) ?? 0;
            const y = yLeftScale(b.total);
            return { x, y, width: bandwidth, height: Math.max(0, innerHeight - y) };
          });

          const balancePoints = bars.map((b) => ({
            x: (xScale(b.label) ?? 0) + bandwidth / 2,
            y: yRightScale(b.endingPrincipal),
            endingPrincipal: b.endingPrincipal,
          }));

          const requests: CalloutRequest[] = [];
          if (firstBar && bars.length >= 2) {
            const fx = (xScale(firstBar.label) ?? 0) + bandwidth / 2;
            requests.push({
              id: 'first-pmt',
              target: { x: fx, y: yLeftScale(firstBar.total) },
              lines: [
                {
                  text: isAnnualized
                    ? `Yr 1 $${firstBar.total.toFixed(0)}`
                    : `P1 $${firstBar.total.toFixed(2)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Int $${firstBar.interest.toFixed(isAnnualized ? 0 : 2)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['top-right', 'above', 'right'],
              priority: 2,
            });
          }
          if (lastBar) {
            const lx = (xScale(lastBar.label) ?? 0) + bandwidth / 2;
            requests.push({
              id: 'final-pmt',
              target: { x: lx, y: yLeftScale(lastBar.total) },
              lines: [
                {
                  text: `Final $${lastBar.total.toFixed(isAnnualized ? 0 : 2)}`,
                  fill: 'var(--text-primary)',
                },
                ...(lastBar.balloonPrincipal > 0.01
                  ? [
                      {
                        text: `Balloon $${lastBar.balloonPrincipal.toFixed(isAnnualized ? 0 : 2)}`,
                        fill: 'var(--accent-primary)',
                      },
                    ]
                  : [
                      {
                        text: 'Fully retired',
                        fill: 'var(--semantic-positive)',
                      },
                    ]),
              ],
              preferredPlacements: ['top-left', 'left', 'above'],
              priority: 3,
            });
          }

          const callouts = resolveCalloutLayout({
            requests,
            avoidBoxes: barBoxes,
            curveSamples: balancePoints,
            innerWidth,
            innerHeight,
          });

          const tickValues = bars
            .filter((_, idx) => idx % showEvery === 0 || idx === bars.length - 1)
            .map((b) => b.label);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yLeftScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {bars.map((b) => {
                const x = xScale(b.label) ?? 0;
                const yIntTop = yLeftScale(b.interest);
                const hInt = Math.max(0, innerHeight - yIntTop);

                const ySchedTop = yLeftScale(b.interest + b.scheduledPrincipal);
                const hSched = Math.max(0, yIntTop - ySchedTop);

                const yBalTop = yLeftScale(b.total);
                const hBal = Math.max(0, ySchedTop - yBalTop);

                return (
                  <g key={b.label}>
                    {hInt > 0 && (
                      <Bar
                        x={x}
                        y={yIntTop}
                        width={bandwidth}
                        height={hInt}
                        fill="var(--series-secondary)"
                        fillOpacity={0.84}
                      />
                    )}
                    {hSched > 0 && (
                      <Bar
                        x={x}
                        y={ySchedTop}
                        width={bandwidth}
                        height={hSched}
                        fill="var(--accent-primary)"
                        fillOpacity={0.78}
                      />
                    )}
                    {hBal > 0 && (
                      <Bar
                        x={x}
                        y={yBalTop}
                        width={bandwidth}
                        height={hBal}
                        fill="var(--accent-primary)"
                        stroke="var(--border-strong)"
                        strokeWidth={1}
                      />
                    )}
                  </g>
                );
              })}

              {/* Remaining principal balance curve (right axis) */}
              <LinePath
                data={balancePoints}
                x={(d) => d.x}
                y={(d) => d.y}
                curve={curveMonotoneX}
                stroke="var(--semantic-positive)"
                strokeWidth={2.2}
              />
              {balancePoints.length <= 24 &&
                balancePoints.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={2.8}
                    fill="var(--bg-surface)"
                    stroke="var(--semantic-positive)"
                    strokeWidth={1.6}
                  />
                ))}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yLeftScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCompactMoney(Number(v))}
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
                scale={yRightScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCompactMoney(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--semantic-positive)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'start',
                  dx: '0.35em',
                  dy: '0.33em',
                })}
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                tickValues={isCompact ? tickValues.filter((_, i) => i % 2 === 0) : tickValues}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label={isAnnualized ? 'Year (annualized sums)' : 'Payment period'}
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]/85" />
          Interest payment
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]/80" />
          Scheduled principal
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)] border border-[var(--border-strong)]" />
          Balloon repayment
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--semantic-positive)]" />
          Ending principal (right axis)
        </span>
      </div>
    </div>
  );
}

function TipsView({
  computed,
  height,
}: {
  computed: BondCashflowOutput;
  height: number;
}) {
  const { tips } = computed;
  const rows = [
    {
      timeYears: 0,
      adjustedPrincipal: tips.principal,
      nominalPrincipal: tips.principal,
      principalPaid: tips.principal,
    },
    ...tips.schedule.map((r) => ({
      timeYears: r.timeYears,
      adjustedPrincipal: r.adjustedPrincipal,
      nominalPrincipal: r.nominalPrincipal,
      principalPaid: r.principalPaid,
    })),
  ];

  const allVals = [
    tips.principal,
    ...rows.map((r) => r.adjustedPrincipal),
    tips.maturityPrincipalPaid,
  ];
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const span = Math.max(tips.principal * 0.08, maxVal - minVal);
  const yMin = Math.max(0, minVal - span * 0.2);
  const yMax = maxVal + span * 0.22;
  const xMax = Math.max(1, tips.maturityYears);

  return (
    <div>
      <PlotFrame
        title="TIPS inflation-adjusted principal versus nominal par and maturity deflation floor"
        height={height}
        margin={{ top: 24, right: 28, bottom: 62, left: 68 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const lastRow = rows[rows.length - 1] ?? {
            timeYears: tips.maturityYears,
            adjustedPrincipal: tips.maturityAdjustedPrincipal,
            nominalPrincipal: tips.principal,
            principalPaid: tips.maturityPrincipalPaid,
          };
          const matX = xScale(lastRow.timeYears);
          const matAdjY = yScale(tips.maturityAdjustedPrincipal);
          const matPaidY = yScale(tips.maturityPrincipalPaid);
          const parY = yScale(tips.principal);

          const curveSamples: CalloutPoint[] = rows.map((r) => ({
            x: xScale(r.timeYears),
            y: yScale(r.adjustedPrincipal),
          }));

          const requests: CalloutRequest[] = [
            {
              id: 'tips-maturity',
              target: { x: matX, y: matPaidY },
              lines: [
                {
                  text: `Paid ${formatCompactMoney(tips.maturityPrincipalPaid)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: tips.deflationFloorActive
                    ? `Floor +${formatCompactMoney(tips.deflationProtectionAmount)}`
                    : `${tips.maturityAdjustedPrincipal >= tips.principal ? '+' : ''}${((tips.maturityAdjustedPrincipal / tips.principal - 1) * 100).toFixed(1)}% cum. CPI`,
                  fill: tips.deflationFloorActive
                    ? 'var(--semantic-positive)'
                    : 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'left', 'bottom-left'],
              priority: 3,
            },
            {
              id: 'tips-coupon',
              target: { x: xScale(Math.max(xMax * 0.45, 0.5)), y: parY },
              lines: [
                {
                  text: `P1 coupon $${tips.firstPeriodInterest.toFixed(2)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Nominal $${tips.nominalPeriodicInterest.toFixed(2)}`,
                  fill: 'var(--text-muted)',
                },
              ],
              preferredPlacements: tips.deflationFloorActive
                ? ['above', 'top-right']
                : ['below', 'bottom-right'],
              priority: 1,
              showLeader: false,
            },
          ];

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints: [
              { x: matX, y: matAdjY },
              { x: matX, y: matPaidY },
            ],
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

              {/* Shaded difference between adjusted principal and par */}
              <AreaClosed
                data={rows}
                x={(d) => xScale(d.timeYears)}
                y0={() => yScale(tips.principal)}
                y1={(d) => yScale(d.adjustedPrincipal)}
                yScale={yScale}
                curve={curveMonotoneX}
                fill={
                  tips.deflationFloorActive
                    ? 'var(--semantic-negative)'
                    : 'var(--semantic-positive)'
                }
                fillOpacity={0.14}
              />

              {/* Nominal par & deflation floor line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={parY}
                y2={parY}
                stroke="var(--border-strong)"
                strokeWidth={1.6}
                strokeDasharray="5,4"
              />

              {/* Adjusted principal path */}
              <LinePath
                data={rows}
                x={(d) => xScale(d.timeYears)}
                y={(d) => yScale(d.adjustedPrincipal)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Deflation floor jump segment at maturity */}
              {tips.deflationFloorActive && (
                <g>
                  <line
                    x1={matX}
                    x2={matX}
                    y1={matAdjY}
                    y2={matPaidY}
                    stroke="var(--semantic-positive)"
                    strokeWidth={3.2}
                  />
                  <circle
                    cx={matX}
                    cy={matAdjY}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--semantic-negative)"
                    strokeWidth={2}
                  />
                </g>
              )}

              {/* Maturity principal paid marker */}
              <circle
                cx={matX}
                cy={matPaidY}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCompactMoney(Number(v))}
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
                label="Time to maturity (years)"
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Inflation-adjusted principal
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--border-strong)]" />
          Nominal par / maturity deflation floor
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className={`inline-block h-2.5 w-3 rounded-[2px] border ${
              tips.deflationFloorActive
                ? 'bg-[var(--semantic-negative)]/20 border-[var(--semantic-negative)]/40'
                : 'bg-[var(--semantic-positive)]/20 border-[var(--semantic-positive)]/40'
            }`}
          />
          {tips.deflationFloorActive ? 'Deflation gap (protected at maturity)' : 'Cumulative CPI uplift'}
        </span>
      </div>
    </div>
  );
}

function ConvertibleView({
  params,
  computed,
  height,
}: {
  params: BondCashflowParams;
  computed: BondCashflowOutput;
  height: number;
}) {
  const { convertible: conv } = computed;
  const pts = conv.curvePoints;
  const xMax = pts[pts.length - 1]?.sharePrice ?? 100;
  const maxY = Math.max(
    conv.straightFloor * 1.2,
    conv.parValue * 1.25,
    ...pts.map((p) => p.convertibleValue),
  );
  const yMin = 0;
  const yMax = maxY * 1.06;
  const scaleMismatch =
    conv.straightFloor > params.principal * 1.25 && params.principal < 800;

  return (
    <div>
      <PlotFrame
        title="Convertible bond value envelope versus conversion value ray and straight bond floor"
        height={height}
        margin={{ top: 24, right: 24, bottom: 62, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const parityX = xScale(conv.paritySharePrice);
          const activeX = xScale(conv.sharePrice);
          const activeConvY = yScale(conv.estimatedConvertibleValue);
          const activeCvY = yScale(conv.conversionValue);
          const floorY = yScale(conv.straightFloor);

          const curveSamples: CalloutPoint[] = pts
            .filter((_, idx) => idx % 4 === 0)
            .map((p) => ({
              x: xScale(p.sharePrice),
              y: yScale(p.convertibleValue),
            }));

          const requests: CalloutRequest[] = [
            {
              id: 'conv-active',
              target: { x: activeX, y: activeConvY },
              lines: [
                {
                  text: `S $${conv.sharePrice.toFixed(0)} → Est $${conv.estimatedConvertibleValue.toFixed(0)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `CV $${conv.conversionValue.toFixed(0)} · +$${conv.optionTimeValue.toFixed(0)} opt`,
                  fill: 'var(--semantic-positive)',
                },
              ],
              preferredPlacements: ['top-left', 'top-right', 'above'],
              priority: 3,
            },
            {
              id: 'conv-parity',
              target: { x: parityX, y: yScale(conv.parValue) },
              lines: [
                {
                  text: `Parity $${conv.paritySharePrice.toFixed(0)}`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: `Par $${conv.parValue.toFixed(0)}`,
                  fill: 'var(--text-muted)',
                },
              ],
              preferredPlacements: ['bottom-right', 'right', 'top-right'],
              priority: 2,
            },
          ];

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints: [
              { x: activeX, y: activeConvY },
              { x: activeX, y: activeCvY },
              { x: parityX, y: yScale(conv.parValue) },
            ],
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

              {/* Option time value wedge between convex envelope and max(floor, CV) */}
              <AreaClosed
                data={pts}
                x={(d) => xScale(d.sharePrice)}
                y0={(d) => yScale(d.intrinsicMax)}
                y1={(d) => yScale(d.convertibleValue)}
                yScale={yScale}
                curve={curveMonotoneX}
                fill="var(--semantic-positive)"
                fillOpacity={0.14}
              />

              {/* Parity vertical marker (S = P_conv) */}
              {conv.paritySharePrice <= xMax && (
                <line
                  x1={parityX}
                  x2={parityX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--series-secondary)"
                  strokeOpacity={0.55}
                  strokeDasharray="3,3"
                />
              )}

              {/* Straight bond floor */}
              <line
                x1={0}
                x2={innerWidth}
                y1={floorY}
                y2={floorY}
                stroke="var(--border-strong)"
                strokeWidth={1.7}
                strokeDasharray="5,4"
              />

              {/* Conversion value diagonal ray */}
              <LinePath
                data={pts}
                x={(d) => xScale(d.sharePrice)}
                y={(d) => yScale(d.conversionValue)}
                stroke="var(--series-secondary)"
                strokeWidth={1.9}
              />

              {/* Smooth convex convertible value envelope */}
              <LinePath
                data={pts}
                x={(d) => xScale(d.sharePrice)}
                y={(d) => yScale(d.convertibleValue)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Active share price vertical marker */}
              <line
                x1={activeX}
                x2={activeX}
                y1={activeConvY}
                y2={innerHeight}
                stroke="var(--accent-primary)"
                strokeOpacity={0.3}
                strokeDasharray="2,3"
              />

              <circle
                cx={activeX}
                cy={activeCvY}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />
              <circle
                cx={activeX}
                cy={activeConvY}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />

              {/* Parity intersection marker */}
              {conv.paritySharePrice <= xMax && (
                <circle
                  cx={parityX}
                  cy={yScale(conv.parValue)}
                  r={3.8}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={1.8}
                />
              )}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCompactMoney(Number(v))}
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
                tickFormat={(v) => `$${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Underlying share price (S)"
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Convertible value envelope
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
          Conversion value ray (CR × S)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--border-strong)]" />
          Straight bond floor
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]/20 border border-[var(--semantic-positive)]/40" />
          Embedded option time value
        </span>
      </div>
      {scaleMismatch && (
        <p className="mt-2 px-1 text-[12px] text-[var(--text-muted)]">
          Note: Principal is currently ${params.principal.toFixed(0)} while the straight bond floor is ${conv.straightFloor.toFixed(0)}. Raise Principal to $1,000 or apply the convertible preset to align par scales.
        </p>
      )}
    </div>
  );
}

export function BondCashflowStructuresChart({
  params,
  computed,
  height = 400,
}: VisualizerChartProps<BondCashflowParams, BondCashflowOutput>) {
  if (computed.mode === 1) {
    return <TipsView computed={computed} height={height} />;
  }
  if (computed.mode === 2) {
    return <ConvertibleView params={params} computed={computed} height={height} />;
  }
  return <AmortizationView computed={computed} height={height} />;
}
