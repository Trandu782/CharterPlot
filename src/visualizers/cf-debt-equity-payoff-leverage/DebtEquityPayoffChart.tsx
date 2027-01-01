'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Bar, Line, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveLinear } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  DebtEquityPayoffOutput,
  DebtEquityPayoffParams,
} from '@/math/corporate-finance/debt-equity-payoff';

function fmtDollar(value: number, precision = 0): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toFixed(precision)}`;
}

function fmtPct(value: number, precision = 0): string {
  if (!Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(precision)}%`;
}

function fmtSignedPct(value: number, precision = 0): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${(value * 100).toFixed(precision)}%`;
}

export function DebtEquityPayoffChart({
  computed,
  height = 460,
}: VisualizerChartProps<DebtEquityPayoffParams, DebtEquityPayoffOutput>) {
  const roeDomain = useMemo<[number, number]>(() => {
    const vals: number[] = [0, computed.debtRate];
    for (const pt of computed.roeShockCurve) {
      vals.push(pt.allEquityRoe, pt.leveredRoe);
    }
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const span = Math.max(0.4, rawMax - rawMin);
    return [rawMin - span * 0.1, rawMax + span * 0.12];
  }, [computed.debtRate, computed.roeShockCurve]);

  if (computed.mode === 1) {
    const fc = computed.financingChoices;
    const maxRoe = Math.max(fc.baseRoe, ...fc.options.map((o) => o.roe), 0.1);
    const minRoe = Math.min(0, fc.baseRoe, ...fc.options.map((o) => o.roe));
    const span = Math.max(0.1, maxRoe - minRoe);
    const barDomain: [number, number] = [
      minRoe < 0 ? minRoe - span * 0.15 : 0,
      maxRoe + span * 0.18,
    ];
    const barHeight =
      height <= 260 ? Math.max(185, height - 30) : Math.max(300, height - 92);

    const barColorFor = (id: string, feasible: boolean): string => {
      if (!feasible) return 'var(--semantic-negative)';
      if (id === 'cash') return 'var(--semantic-positive)';
      if (id === 'borrow') return 'var(--accent-primary)';
      return 'var(--series-secondary)';
    };

    return (
      <div>
        <div className="mb-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              New investment {fmtDollar(fc.newInvestment)} earning {fmtPct(fc.investmentReturn, 0)} (incremental revenue +{fmtDollar(fc.incrementalRevenue, 1)})
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
              Pre-investment ROE {fmtPct(fc.baseRoe, 1)} · Debt rate {fmtPct(computed.debtRate, 0)} · Cash {fmtDollar(computed.initialCash)}
            </span>
          </div>
          {fc.cashShortfall > 0 && (
            <p className="mt-1.5 text-[11px] text-[var(--semantic-negative)]">
              Cash shortfall of {fmtDollar(fc.cashShortfall, 1)}: initial cash ({fmtDollar(computed.initialCash)}) is below the {fmtDollar(fc.newInvestment)} investment requirement.
            </p>
          )}
        </div>

        <PlotFrame
          title="Post-investment ROE comparison across Issue Shares, Borrow, and Cash on Hand"
          height={barHeight}
          minHeight={185}
          margin={{ top: 28, right: 24, bottom: 52, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const labels = fc.options.map((o) => o.label);
            const xScale = scaleBand<string>({
              domain: labels,
              range: [0, innerWidth],
              paddingInner: 0.36,
              paddingOuter: 0.24,
            });
            const yScale = scaleLinear<number>({
              domain: barDomain,
              range: [innerHeight, 0],
              nice: true,
            });

            const zeroY = yScale(0);
            const baseRoeY = yScale(fc.baseRoe);
            const bandW = xScale.bandwidth();

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                <Line
                  from={{ x: 0, y: zeroY }}
                  to={{ x: innerWidth, y: zeroY }}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />

                {/* Pre-investment baseline ROE */}
                <Line
                  from={{ x: 0, y: baseRoeY }}
                  to={{ x: innerWidth, y: baseRoeY }}
                  stroke="var(--text-muted)"
                  strokeWidth={1.25}
                  strokeDasharray="5 4"
                />
                {!isCompact && (
                  <text
                    x={innerWidth - 4}
                    y={baseRoeY - 6}
                    textAnchor="end"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Base ROE {fmtPct(fc.baseRoe, 1)}
                  </text>
                )}

                {fc.options.map((opt) => {
                  const x = xScale(opt.label) ?? 0;
                  const valY = yScale(opt.roe);
                  const topY = Math.min(valY, zeroY);
                  const rectH = Math.max(1, Math.abs(valY - zeroY));
                  const color = barColorFor(opt.id, opt.feasible);
                  const labelY = opt.roe >= 0 ? topY - 8 : topY + rectH + 14;

                  return (
                    <g key={opt.id}>
                      <Bar
                        x={x}
                        y={topY}
                        width={bandW}
                        height={rectH}
                        rx={3}
                        fill={color}
                        fillOpacity={opt.feasible ? 0.85 : 0.35}
                        stroke={color}
                        strokeWidth={1.25}
                        strokeDasharray={opt.feasible ? undefined : '4 3'}
                      />
                      <text
                        x={x + bandW / 2}
                        y={labelY}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight={600}
                        fontFamily="var(--font-mono)"
                        fill={opt.feasible ? 'var(--text-primary)' : 'var(--semantic-negative)'}
                      >
                        {fmtPct(opt.roe, 1)}
                      </text>
                    </g>
                  );
                })}

                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-primary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                    dy: '0.35em',
                  })}
                  label="Financing alternative"
                  labelOffset={30}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => fmtPct(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Pre-tax ROE"
                  labelOffset={44}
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

        {/* Financing payoff summary strip */}
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {fc.options.map((opt) => {
            const accent = barColorFor(opt.id, opt.feasible);
            return (
              <div
                key={opt.id}
                className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    {opt.label}
                  </span>
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {fmtPct(opt.roe, 1)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono-num text-[var(--text-secondary)]">
                  <span>NI {fmtDollar(opt.netIncome, 1)}</span>
                  <span>D {fmtDollar(opt.debt, 0)}</span>
                  <span>E {fmtDollar(opt.equity, 0)}</span>
                  {opt.id === 'cash' && (
                    <span className={opt.feasible ? undefined : 'text-[var(--semantic-negative)]'}>
                      Cash {fmtDollar(opt.cashRemaining, 0)}
                    </span>
                  )}
                  {opt.id === 'borrow' && <span>Int {fmtDollar(opt.incrementalInterest, 1)}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Mode 0: Synchronized 2-panel 2D chart
  const dualPanelHeight = height <= 260 ? height : Math.max(height, 450);

  return (
    <div>
      <PlotFrame
        title="Asymmetric debt and equity payoffs over firm value and ROE leverage sensitivity over revenue shocks"
        height={dualPanelHeight}
        minHeight={height <= 260 ? 200 : 410}
        margin={{ top: 22, right: 24, bottom: 44, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const panelGap = isCompact ? 34 : 64;
          const topH = Math.max(58, Math.floor((innerHeight - panelGap) * 0.48));
          const bottomTop = topH + panelGap;
          const bottomH = Math.max(58, innerHeight - bottomTop);

          // Top panel scales (Payoff vs Firm Value V)
          const vScale = scaleLinear<number>({
            domain: [0, computed.payoffMaxV],
            range: [0, innerWidth],
          });
          const payScale = scaleLinear<number>({
            domain: [0, computed.payoffMaxV],
            range: [topH, 0],
            nice: true,
          });

          const debtX = vScale(computed.debt);
          const probeX = vScale(computed.firmValueProbe);
          const probeEqY = payScale(computed.equityPayoff);
          const probeDtY = payScale(computed.debtPayoff);

          // Bottom panel scales (ROE vs Revenue shock)
          const sScale = scaleLinear<number>({
            domain: [-0.5, 0.5],
            range: [0, innerWidth],
          });
          const rScale = scaleLinear<number>({
            domain: roeDomain,
            range: [bottomH, 0],
            nice: true,
          });

          const zeroRoeY = rScale(0);
          const curShockX = sScale(computed.revenueShock);
          const curLevY = rScale(computed.leveredRoe);
          const curAllEqY = rScale(computed.allEquityRoe);

          const showBreakeven =
            computed.breakevenShock >= -0.5 && computed.breakevenShock <= 0.5;
          const beX = sScale(computed.breakevenShock);
          const beY = rScale(computed.debtRate);

          const showZeroLev =
            computed.zeroRoeLeveredShock >= -0.5 && computed.zeroRoeLeveredShock <= 0.5;
          const zeroLevX = sScale(computed.zeroRoeLeveredShock);

          const topCallouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests: [
                  {
                    id: 'probe-equity',
                    target: { x: probeX, y: probeEqY },
                    lines: [
                      {
                        text: `Equity ${fmtDollar(computed.equityPayoff, 0)}`,
                        fill: 'var(--accent-primary)',
                      },
                      {
                        text: `Debt ${fmtDollar(computed.debtPayoff, 0)} @ V=${fmtDollar(computed.firmValueProbe, 0)}`,
                        fill: 'var(--series-secondary)',
                      },
                    ],
                    preferredPlacements: computed.isSolvent
                      ? ['top-left', 'above', 'top-right']
                      : ['top-right', 'above', 'right'],
                    priority: 3,
                  },
                ],
                avoidPoints: [
                  { x: probeX, y: probeEqY },
                  { x: probeX, y: probeDtY },
                  { x: debtX, y: payScale(computed.debt) },
                ],
                curveSamples: computed.payoffCurve.flatMap((pt) => [
                  { x: vScale(pt.firmValue), y: payScale(pt.equityPayoff) },
                  { x: vScale(pt.firmValue), y: payScale(pt.debtPayoff) },
                ]),
                innerWidth,
                innerHeight: topH,
              });

          const bottomRequests: CalloutRequest[] = [
            {
              id: 'current-shock',
              target: { x: curShockX, y: curLevY },
              lines: [
                {
                  text: `Lev ${fmtPct(computed.leveredRoe, 0)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `All-Eq ${fmtPct(computed.allEquityRoe, 0)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements:
                computed.revenueShock > 0.15
                  ? ['top-left', 'left', 'bottom-left']
                  : ['top-right', 'right', 'above'],
              priority: 3,
            },
          ];

          const bottomAvoidPoints: CalloutPoint[] = [
            { x: curShockX, y: curLevY },
            { x: curShockX, y: curAllEqY },
          ];

          if (showBreakeven) {
            bottomAvoidPoints.push({ x: beX, y: beY });
            bottomRequests.push({
              id: 'breakeven',
              target: { x: beX, y: beY },
              lines: [
                {
                  text: `ROA=r_d (${fmtPct(computed.debtRate, 0)})`,
                  fill: 'var(--semantic-positive)',
                },
                {
                  text: `at ${fmtSignedPct(computed.breakevenShock, 1)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-left', 'left', 'below', 'bottom-right'],
              priority: 2,
            });
          }

          const bottomCallouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests: bottomRequests,
                avoidPoints: bottomAvoidPoints,
                curveSamples: computed.roeShockCurve.flatMap((pt) => [
                  { x: sScale(pt.revenueShock), y: rScale(pt.leveredRoe) },
                  { x: sScale(pt.revenueShock), y: rScale(pt.allEquityRoe) },
                ]),
                innerWidth,
                innerHeight: bottomH,
              });

          return (
            <Group left={margin.left} top={margin.top}>
              {/* TOP PANEL: Asymmetric Payoffs */}
              <Group>
                {debtX > 1 && (
                  <rect
                    x={0}
                    y={0}
                    width={Math.min(innerWidth, debtX)}
                    height={topH}
                    fill="var(--semantic-negative-soft)"
                    fillOpacity={0.55}
                  />
                )}
                {debtX < innerWidth - 1 && (
                  <rect
                    x={Math.max(0, debtX)}
                    y={0}
                    width={Math.max(0, innerWidth - debtX)}
                    height={topH}
                    fill="var(--semantic-positive-soft)"
                    fillOpacity={0.35}
                  />
                )}

                <GridRows
                  scale={payScale}
                  width={innerWidth}
                  numTicks={4}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {!isCompact && debtX > 88 && (
                  <text
                    x={8}
                    y={14}
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--semantic-negative)"
                  >
                    Insolvent (V &lt; D)
                  </text>
                )}
                {!isCompact && innerWidth - debtX > 92 && (
                  <text
                    x={innerWidth - 8}
                    y={14}
                    textAnchor="end"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--semantic-positive)"
                  >
                    Solvent (V ≥ D)
                  </text>
                )}

                {/* 45-degree diagonal total firm value V */}
                <Line
                  from={{ x: vScale(0), y: payScale(0) }}
                  to={{ x: vScale(computed.payoffMaxV), y: payScale(computed.payoffMaxV) }}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.55}
                  strokeWidth={1.25}
                  strokeDasharray="3 4"
                />

                {/* Solvency threshold V = D */}
                <Line
                  from={{ x: debtX, y: 0 }}
                  to={{ x: debtX, y: topH }}
                  stroke="var(--semantic-negative)"
                  strokeOpacity={0.75}
                  strokeWidth={1.25}
                  strokeDasharray="5 4"
                />

                {/* Probe cursor line */}
                <Line
                  from={{ x: probeX, y: 0 }}
                  to={{ x: probeX, y: topH }}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />

                {/* Debtholder payoff min(V, D) */}
                <LinePath
                  data={computed.payoffCurve}
                  x={(d) => vScale(d.firmValue)}
                  y={(d) => payScale(d.debtPayoff)}
                  curve={curveLinear}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.5}
                  fill="none"
                />

                {/* Shareholder payoff max(V - D, 0) */}
                <LinePath
                  data={computed.payoffCurve}
                  x={(d) => vScale(d.firmValue)}
                  y={(d) => payScale(d.equityPayoff)}
                  curve={curveLinear}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  fill="none"
                />

                {/* Active probe markers */}
                <circle
                  cx={probeX}
                  cy={probeDtY}
                  r={isCompact ? 3.5 : 4}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />
                <circle
                  cx={probeX}
                  cy={probeEqY}
                  r={isCompact ? 3.5 : 4}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth={2}
                />

                {!isCompact && topCallouts.length > 0 && (
                  <ChartCalloutLayer callouts={topCallouts} />
                )}

                <AxisBottom
                  top={topH}
                  scale={vScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => fmtDollar(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: isCompact ? 10 : 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                  label={
                    isCompact
                      ? 'Firm value V'
                      : `Firm value V (solvency threshold D = ${fmtDollar(computed.debt, 0)})`
                  }
                  labelOffset={24}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisLeft
                  scale={payScale}
                  numTicks={4}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => fmtDollar(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: isCompact ? 10 : 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label={isCompact ? undefined : 'Payoff ($)'}
                  labelOffset={46}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>

              {/* BOTTOM PANEL: Pre-tax ROE vs Revenue Shock */}
              <Group top={bottomTop}>
                <GridRows
                  scale={rScale}
                  width={innerWidth}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {/* Zero ROE baseline */}
                <Line
                  from={{ x: 0, y: zeroRoeY }}
                  to={{ x: innerWidth, y: zeroRoeY }}
                  stroke="var(--border-strong)"
                  strokeWidth={1.1}
                />

                {/* Zero-ROE levered insolvency point */}
                {showZeroLev && (
                  <circle
                    cx={zeroLevX}
                    cy={zeroRoeY}
                    r={3.5}
                    fill="var(--semantic-negative)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.25}
                  />
                )}

                {/* Active revenue shock cursor */}
                <Line
                  from={{ x: curShockX, y: 0 }}
                  to={{ x: curShockX, y: bottomH }}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />

                {/* All-Equity ROE line */}
                <LinePath
                  data={computed.roeShockCurve}
                  x={(d) => sScale(d.revenueShock)}
                  y={(d) => rScale(d.allEquityRoe)}
                  curve={curveLinear}
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  fill="none"
                />

                {/* Levered ROE line */}
                <LinePath
                  data={computed.roeShockCurve}
                  x={(d) => sScale(d.revenueShock)}
                  y={(d) => rScale(d.leveredRoe)}
                  curve={curveLinear}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  fill="none"
                />

                {/* Breakeven marker ROA = r_d */}
                {showBreakeven && (
                  <g transform={`translate(${beX}, ${beY}) rotate(45)`}>
                    <rect
                      x={-4.5}
                      y={-4.5}
                      width={9}
                      height={9}
                      fill="var(--semantic-positive)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.5}
                    />
                  </g>
                )}

                {/* Current shock markers */}
                <circle
                  cx={curShockX}
                  cy={curAllEqY}
                  r={isCompact ? 3.5 : 4}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />
                <circle
                  cx={curShockX}
                  cy={curLevY}
                  r={isCompact ? 3.5 : 4}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth={2}
                />

                {!isCompact && bottomCallouts.length > 0 && (
                  <ChartCalloutLayer callouts={bottomCallouts} />
                )}

                <AxisBottom
                  top={bottomH}
                  scale={sScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => fmtSignedPct(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: isCompact ? 10 : 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                  label={
                    isCompact
                      ? 'Revenue shock'
                      : 'Revenue shock ΔRev (fixed OpEx and interest)'
                  }
                  labelOffset={28}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisLeft
                  scale={rScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => fmtPct(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: isCompact ? 10 : 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label={isCompact ? undefined : 'Pre-tax ROE'}
                  labelOffset={46}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Equity payoff / Levered ROE
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Debt payoff / All-equity ROE
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[var(--semantic-positive)]" />
          Breakeven (ROA = r_d)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--semantic-negative)]" />
          Solvency / zero-ROE threshold
        </span>
      </div>
    </div>
  );
}
