'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, Bar, Line, LinePath } from '@visx/shape';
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
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  EAR_CURVE_MAX_DAYS,
  EAR_CURVE_MIN_DAYS,
  MAX_DISCOUNT_RATE,
  MAX_PAYMENT_PERIOD,
  MIN_DISCOUNT_RATE,
  MIN_PAYMENT_PERIOD,
  US_DISCOUNT_RETAILERS_2021,
  type CashConversionOutput,
  type CashConversionParams,
} from '@/math/corporate-finance/cash-conversion-trade-credit';

function fmtPercent(val: number, precision = 1): string {
  if (!Number.isFinite(val)) return '—';
  return `${(val * 100).toFixed(precision)}%`;
}

export function CashConversionTradeCreditChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 420,
}: VisualizerChartProps<CashConversionParams, CashConversionOutput>) {
  const ganttMaxDay = useMemo(() => {
    const raw = Math.max(computed.operatingCycle, computed.dpo, 60);
    return Math.ceil(raw / 20) * 20;
  }, [computed.operatingCycle, computed.dpo]);

  const earYMax = useMemo(() => {
    const candidate = Math.max(
      computed.bankRate * 2.4,
      Math.min(computed.ear * 1.25, 1.8),
      0.6,
    );
    return Math.min(2.0, Math.ceil(candidate * 10) / 10);
  }, [computed.bankRate, computed.ear]);

  if (viewMode === 'heatmap-2d') {
    const outOfRangeNote =
      computed.netCreditDays < EAR_CURVE_MIN_DAYS ||
      computed.netCreditDays > EAR_CURVE_MAX_DAYS
        ? ` · Active ${computed.netCreditDays}d lies outside [${EAR_CURVE_MIN_DAYS}..${EAR_CURVE_MAX_DAYS}]d grid`
        : '';
    return (
      <Heatmap2D
        grid={computed.earGrid}
        xLabel="Prompt-payment discount (d)"
        yLabel="Net credit window (t_p − t_d, days)"
        formatX={(x) => `${(x * 100).toFixed(2)}%`}
        formatY={(y) => `${Math.round(y)}d`}
        formatValue={(v) => `${(v * 100).toFixed(1)}%`}
        formatLegendValue={(v) => `${Math.round(v * 100)}%`}
        xShortLabel="d"
        yShortLabel="Δt"
        valuePrefix="EAR = "
        currentX={computed.discountRate}
        currentY={computed.netCreditDays}
        onSelectPoint={(x, y) => {
          const nextDiscount = Math.min(
            MAX_DISCOUNT_RATE,
            Math.max(MIN_DISCOUNT_RATE, Math.round(x * 400) / 400),
          );
          const nextPayment = Math.min(
            MAX_PAYMENT_PERIOD,
            Math.max(
              MIN_PAYMENT_PERIOD,
              Math.max(Math.round(params.discountPeriod) + 1, Math.round(params.discountPeriod + y)),
            ),
          );
          onChangeParams({
            discountRate: nextDiscount,
            paymentPeriod: nextPayment,
          });
        }}
        footnote={`Bank hurdle ${fmtPercent(computed.bankRate, 1)} · Active EAR ${fmtPercent(computed.ear, 2)} (${computed.shouldTakeDiscount ? 'Take discount' : 'Forgo discount'})${outOfRangeNote} · Click cell to jump`}
        ariaLabel="Supplier financing EAR sensitivity heatmap across discount rate and net credit window"
        height={height}
      />
    );
  }

  const ganttHeight = Math.max(176, Math.round(height * 0.42));
  const earHeight = Math.max(260, Math.round(height * 0.68));
  const isNegativeCcc = computed.ccc < 0;
  const isPositiveCcc = computed.ccc > 0;
  const cccColor = isNegativeCcc
    ? 'var(--semantic-positive)'
    : isPositiveCcc
      ? 'var(--semantic-negative)'
      : 'var(--text-muted)';

  const earMarkerColor = computed.shouldTakeDiscount
    ? 'var(--semantic-positive)'
    : 'var(--series-secondary)';

  const clippedEarAboveAxis = computed.ear > earYMax;
  const plottedActiveEar = Math.min(computed.ear, earYMax);
  const clampedNetX = Math.min(
    EAR_CURVE_MAX_DAYS,
    Math.max(EAR_CURVE_MIN_DAYS, computed.netCreditDays),
  );
  const netOutsideCurve =
    computed.netCreditDays < EAR_CURVE_MIN_DAYS ||
    computed.netCreditDays > EAR_CURVE_MAX_DAYS;

  return (
    <div className="space-y-4">
      {/* Top Panel: Horizontal CCC Gantt Timeline */}
      <div>
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 px-1">
          <span className="text-[12px] font-medium text-[var(--text-primary)]">
            Cash conversion cycle timeline
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
            OC {computed.operatingCycle}d − DPO {computed.dpo}d = CCC{' '}
            <span style={{ color: cccColor, fontWeight: 600 }}>
              {computed.ccc > 0 ? `+${computed.ccc}` : computed.ccc}d
            </span>
          </span>
        </div>

        <PlotFrame
          title="Cash conversion cycle horizontal Gantt timeline comparing operating cycle against days payable outstanding"
          height={ganttHeight}
          minHeight={156}
          margin={{ top: 20, right: 24, bottom: 38, left: 74 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [0, ganttMaxDay],
              range: [0, innerWidth],
              nice: true,
            });

            const rowCount = 3;
            const rowStep = innerHeight / rowCount;
            const barH = Math.min(22, Math.max(14, rowStep * 0.56));
            const rowY = (idx: number) => idx * rowStep + (rowStep - barH) / 2;

            const dohX = xScale(0);
            const dohW = Math.max(0, xScale(computed.doh) - dohX);
            const dsoX = xScale(computed.doh);
            const dsoW = Math.max(0, xScale(computed.operatingCycle) - dsoX);
            const dpoX = xScale(0);
            const dpoW = Math.max(0, xScale(computed.dpo) - dpoX);

            const cccStart = Math.min(computed.operatingCycle, computed.dpo);
            const cccEnd = Math.max(computed.operatingCycle, computed.dpo);
            const cccX = xScale(cccStart);
            const cccW = Math.max(0, xScale(cccEnd) - cccX);

            const cashOutX = xScale(computed.cashOutDay);
            const cashInX = xScale(computed.cashInDay);

            const labelStyle = {
              fill: 'var(--text-secondary)',
              fontSize: 11,
              fontFamily: 'var(--font-sans)',
              textAnchor: 'end' as const,
            };

            return (
              <Group left={margin.left} top={margin.top}>
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {/* Row labels */}
                <text x={-10} y={rowY(0) + barH / 2 + 4} {...labelStyle}>
                  Operating
                </text>
                <text x={-10} y={rowY(1) + barH / 2 + 4} {...labelStyle}>
                  Payables
                </text>
                <text x={-10} y={rowY(2) + barH / 2 + 4} {...labelStyle}>
                  {isNegativeCcc ? 'Float' : 'Gap'}
                </text>

                {/* Row 1: DOH + DSO */}
                {dohW > 0 && (
                  <Bar
                    x={dohX}
                    y={rowY(0)}
                    width={dohW}
                    height={barH}
                    rx={2}
                    fill="var(--accent-primary)"
                    fillOpacity={0.86}
                  />
                )}
                {dsoW > 0 && (
                  <Bar
                    x={dsoX}
                    y={rowY(0)}
                    width={dsoW}
                    height={barH}
                    rx={2}
                    fill="var(--series-secondary)"
                    fillOpacity={0.86}
                  />
                )}
                {dohW >= 42 && (
                  <text
                    x={dohX + dohW / 2}
                    y={rowY(0) + barH / 2 + 4}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fill="var(--accent-on-primary)"
                  >
                    {`DOH ${computed.doh}d`}
                  </text>
                )}
                {dsoW >= 38 && (
                  <text
                    x={dsoX + dsoW / 2}
                    y={rowY(0) + barH / 2 + 4}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fill="var(--accent-on-primary)"
                  >
                    {`DSO ${computed.dso}d`}
                  </text>
                )}

                {/* Row 2: DPO */}
                {dpoW > 0 && (
                  <Bar
                    x={dpoX}
                    y={rowY(1)}
                    width={dpoW}
                    height={barH}
                    rx={2}
                    fill="var(--text-muted)"
                    fillOpacity={0.42}
                    stroke="var(--text-secondary)"
                    strokeWidth={0.75}
                  />
                )}
                {dpoW >= 48 && (
                  <text
                    x={dpoX + dpoW / 2}
                    y={rowY(1) + barH / 2 + 4}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-primary)"
                  >
                    {`DPO ${computed.dpo}d`}
                  </text>
                )}

                {/* Vertical reference lines for Cash Out and Cash In */}
                <Line
                  from={{ x: cashOutX, y: 0 }}
                  to={{ x: cashOutX, y: innerHeight }}
                  stroke="var(--text-secondary)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <Line
                  from={{ x: cashInX, y: 0 }}
                  to={{ x: cashInX, y: innerHeight }}
                  stroke="var(--series-secondary)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />

                {/* Row 3: CCC funding gap or supplier float */}
                {cccW > 0 && (
                  <Bar
                    x={cccX}
                    y={rowY(2)}
                    width={Math.max(2, cccW)}
                    height={barH}
                    rx={2}
                    fill={cccColor}
                    fillOpacity={0.28}
                    stroke={cccColor}
                    strokeWidth={1.25}
                  />
                )}
                {cccW === 0 && (
                  <circle
                    cx={cashInX}
                    cy={rowY(2) + barH / 2}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--text-primary)"
                    strokeWidth={2}
                  />
                )}
                {!isCompact && (
                  <text
                    x={
                      cccW >= 88
                        ? cccX + cccW / 2
                        : Math.min(innerWidth - 6, cccX + cccW + 8)
                    }
                    y={rowY(2) + barH / 2 + 4}
                    textAnchor={cccW >= 88 ? 'middle' : 'start'}
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fill={cccColor}
                  >
                    {isNegativeCcc
                      ? `Supplier float ${computed.ccc}d`
                      : isPositiveCcc
                        ? `Funding gap +${computed.ccc}d`
                        : '0d balanced'}
                  </text>
                )}

                {/* Top markers */}
                {!isCompact && (
                  <>
                    <text
                      x={cashOutX}
                      y={-6}
                      textAnchor="middle"
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-secondary)"
                    >
                      {`Out ${computed.cashOutDay}d`}
                    </text>
                    <text
                      x={cashInX}
                      y={-6}
                      textAnchor={
                        Math.abs(cashInX - cashOutX) < 52
                          ? cashInX >= cashOutX
                            ? 'start'
                            : 'end'
                          : 'middle'
                      }
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--series-secondary)"
                    >
                      {`In ${computed.cashInDay}d`}
                    </text>
                  </>
                )}

                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 7}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => `${Math.round(Number(v))}d`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                  label="Days from inventory receipt"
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

      {/* Bottom Panel: Convex EAR Curve vs. Net Credit Window */}
      <div>
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 px-1">
          <span className="text-[12px] font-medium text-[var(--text-primary)]">
            Supplier financing EAR vs. net credit window
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
            {`${(computed.discountRate * 100).toFixed(2)}%/${computed.discountPeriod} net ${computed.paymentPeriod} · ${computed.daysInYear}d basis`}
          </span>
        </div>

        <PlotFrame
          title="Effective annual rate of forgoing a trade-credit discount across net credit days compared against the bank borrowing rate"
          height={earHeight}
          minHeight={240}
          margin={{ top: 20, right: 24, bottom: 52, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [EAR_CURVE_MIN_DAYS, EAR_CURVE_MAX_DAYS],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [0, earYMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const bankY = yScale(Math.min(computed.bankRate, earYMax));
            const activeX = xScale(clampedNetX);
            const activeY = yScale(plottedActiveEar);

            const visibleCurve = computed.earCurve.filter(
              (pt) => pt.ear <= earYMax * 1.15,
            );
            const clippedCurve = computed.earCurve.map((pt) => ({
              netCreditDays: pt.netCreditDays,
              ear: Math.min(pt.ear, earYMax),
            }));

            const showBreakeven =
              computed.breakevenNetDays !== null &&
              computed.breakevenNetDays >= EAR_CURVE_MIN_DAYS &&
              computed.breakevenNetDays <= EAR_CURVE_MAX_DAYS &&
              computed.bankRate <= earYMax;

            const breakX = showBreakeven ? xScale(computed.breakevenNetDays!) : -1;

            const curveSamples: CalloutPoint[] = clippedCurve
              .filter((_, i) => i % 2 === 0)
              .map((pt) => ({
                x: xScale(pt.netCreditDays),
                y: yScale(pt.ear),
              }));

            const avoidPoints: CalloutPoint[] = [
              { x: activeX, y: activeY },
              ...(showBreakeven ? [{ x: breakX, y: bankY }] : []),
            ];
            const avoidBoxes: CalloutBox[] = [];

            const requests: CalloutRequest[] = [];
            if (!isCompact) {
              requests.push({
                id: 'active-ear',
                target: { x: activeX, y: activeY },
                lines: [
                  {
                    text: `${computed.netCreditDays}d · EAR ${fmtPercent(computed.ear, 2)}${clippedEarAboveAxis ? ' ↑' : ''}`,
                    fill: earMarkerColor,
                  },
                  {
                    text: computed.shouldTakeDiscount
                      ? 'Take discount'
                      : 'Forgo discount',
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['top-right', 'right', 'above', 'bottom-right'],
                priority: 3,
              });

              if (showBreakeven) {
                requests.push({
                  id: 'breakeven',
                  target: { x: breakX, y: bankY },
                  lines: [
                    {
                      text: `Break-even ${computed.breakevenNetDays!.toFixed(1)}d`,
                      fill: 'var(--series-secondary)',
                    },
                  ],
                  preferredPlacements: ['below', 'bottom-right', 'top-left'],
                  priority: 2,
                });
              }
            }

            const callouts =
              requests.length > 0
                ? resolveCalloutLayout({
                    requests,
                    avoidPoints,
                    avoidBoxes,
                    curveSamples,
                    innerWidth,
                    innerHeight,
                  })
                : [];

            return (
              <Group left={margin.left} top={margin.top}>
                {/* Shaded decision partitions */}
                <rect
                  x={0}
                  y={0}
                  width={innerWidth}
                  height={Math.max(0, bankY)}
                  fill="var(--semantic-positive-soft)"
                  fillOpacity={0.55}
                />
                <rect
                  x={0}
                  y={Math.max(0, bankY)}
                  width={innerWidth}
                  height={Math.max(0, innerHeight - Math.max(0, bankY))}
                  fill="var(--bg-raised)"
                  fillOpacity={0.45}
                />

                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {/* Subtle area under EAR curve above bank hurdle */}
                <AreaClosed
                  data={clippedCurve}
                  x={(d) => xScale(d.netCreditDays)}
                  y0={bankY}
                  y1={(d) => yScale(Math.max(d.ear, Math.min(computed.bankRate, earYMax)))}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--accent-soft)"
                  fillOpacity={0.6}
                />

                {/* Horizontal bank borrowing hurdle */}
                <Line
                  from={{ x: 0, y: bankY }}
                  to={{ x: innerWidth, y: bankY }}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />

                {/* Quiet partition labels */}
                {!isCompact && (
                  <>
                    <text
                      x={innerWidth - 8}
                      y={Math.max(14, bankY - 8)}
                      textAnchor="end"
                      fontSize={10.5}
                      fontFamily="var(--font-sans)"
                      fill="var(--semantic-positive)"
                    >
                      Take discount (EAR &gt; r_bank)
                    </text>
                    <text
                      x={innerWidth - 8}
                      y={Math.min(innerHeight - 8, bankY + 14)}
                      textAnchor="end"
                      fontSize={10.5}
                      fontFamily="var(--font-sans)"
                      fill="var(--text-muted)"
                    >
                      {`Forgo discount (r_bank = ${fmtPercent(computed.bankRate, 1)})`}
                    </text>
                  </>
                )}

                {/* Vertical guide at active net credit window */}
                {!netOutsideCurve && (
                  <Line
                    from={{ x: activeX, y: activeY }}
                    to={{ x: activeX, y: innerHeight }}
                    stroke={earMarkerColor}
                    strokeOpacity={0.55}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                )}

                {/* EAR curve */}
                <LinePath
                  data={visibleCurve.length > 1 ? visibleCurve : clippedCurve}
                  x={(d) => xScale(d.netCreditDays)}
                  y={(d) => yScale(Math.min(d.ear, earYMax))}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  fill="none"
                />

                {/* Breakeven intersection dot */}
                {showBreakeven && (
                  <circle
                    cx={breakX}
                    cy={bankY}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                )}

                {/* Active operating point marker */}
                <circle
                  cx={activeX}
                  cy={activeY}
                  r={5.5}
                  fill="var(--bg-surface)"
                  stroke={earMarkerColor}
                  strokeWidth={2.5}
                />

                {!isCompact && callouts.length > 0 && (
                  <ChartCalloutLayer callouts={callouts} />
                )}

                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 8}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => `${Math.round(Number(v))}d`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                  label="Net credit window (t_p − t_d, days)"
                  labelOffset={32}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => `${Math.round(Number(v) * 100)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Annualized rate (EAR)"
                  labelOffset={46}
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
      </div>

      {/* Quiet inline legend + US discount retailer benchmarks */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-1 text-[12px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            DOH
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            DSO
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--text-secondary)] bg-[var(--text-muted)] opacity-50" />
            DPO
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
            Supplier EAR
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Bank hurdle
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-[11px] text-[var(--text-muted)]">
          <span>2021 retailers:</span>
          {US_DISCOUNT_RETAILERS_2021.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() =>
                onChangeParams({
                  doh: r.doh,
                  dso: r.dso,
                  dpo: r.dpo,
                })
              }
              className="cursor-pointer rounded-[3px] px-1 py-0.5 transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title={`Apply ${r.name} 2021 working capital cycle (DOH ${r.doh}, DSO ${r.dso}, DPO ${r.dpo})`}
            >
              {r.name} {r.ccc > 0 ? `+${r.ccc}` : r.ccc}d
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
