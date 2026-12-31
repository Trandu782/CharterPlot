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
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  computeDeferredTaxGrid,
  type DeferredTaxOutput,
  type DeferredTaxParams,
} from '@/math/fsa/deferred-tax-rate-bridge';

function fmtCurrencyCompact(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1000) {
    return `${sign}$${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

function fmtSignedCurrency(val: number): string {
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(val)).toLocaleString('en-US')}`;
}

export function DeferredTaxRateBridgeChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<DeferredTaxParams, DeferredTaxOutput>) {
  const surfaceGrid = useMemo(
    () => computeDeferredTaxGrid(params, 22),
    [params],
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={surfaceGrid}
        xLabel="Enacted Year-3 tax rate (τ_new) · Click any cell to apply"
        yLabel="Tax depreciation life (Lₜ, years)"
        formatX={(x) => `${(x * 100).toFixed(0)}%`}
        formatY={(y) => `${y.toFixed(0)}y`}
        formatValue={(v) =>
          v >= 0
            ? `DTL $${Math.round(v).toLocaleString('en-US')}`
            : `Net DTA $${Math.round(Math.abs(v)).toLocaleString('en-US')}`
        }
        formatLegendValue={(v) => fmtCurrencyCompact(v)}
        xShortLabel="τ_new"
        yShortLabel="Lₜ"
        currentX={computed.taxRateNew}
        currentY={computed.taxLife}
        footnote={`Year-3 Net Deferred Tax balance (+ DTL / − Net DTA) · Lₐ = ${computed.acctLife} yrs · VA = ${(computed.vaFraction * 100).toFixed(0)}%`}
        ariaLabel="Year-3 net deferred tax sensitivity heatmap across enacted tax rate and tax depreciation life"
        height={height}
        onSelectPoint={(nextRate, nextTaxLife) => {
          onChangeParams({
            taxRateNew: Math.min(0.5, Math.max(0.05, Math.round(nextRate * 100) / 100)),
            taxLife: Math.min(15, Math.max(2, Math.round(nextTaxLife))),
          });
        }}
      />
    );
  }

  const plotHeight = Math.max(300, height - 80);

  if (computed.mode === 1) {
    return (
      <MultiJurisdictionView
        computed={computed}
        plotHeight={plotHeight}
      />
    );
  }

  if (computed.mode === 2) {
    return (
      <RateShockView
        computed={computed}
        plotHeight={plotHeight}
      />
    );
  }

  if (computed.mode === 3) {
    return (
      <WaterfallView
        computed={computed}
        plotHeight={plotHeight}
      />
    );
  }

  return (
    <HumpLifecycleView
      computed={computed}
      plotHeight={plotHeight}
    />
  );
}

function HumpLifecycleView({
  computed,
  plotHeight,
}: {
  computed: DeferredTaxOutput;
  plotHeight: number;
}) {
  const data = computed.schedule;
  const maxBalance = Math.max(
    computed.peakDtl,
    computed.peakGrossDta,
    computed.peakNetDta,
    100,
  );
  const balanceLabel = computed.regime === 'dta' ? 'Net DTA ($)' : 'DTL ($)';
  const balanceColor =
    computed.regime === 'dta' ? 'var(--semantic-positive)' : 'var(--accent-primary)';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.modeLabel} · {computed.regimeLabel}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Peak at Yr {computed.peakYear} · Reverses to $0 at Yr {computed.horizonYears}
        </span>
      </div>

      <PlotFrame
        title="Book carrying amount versus tax base and the resulting deferred tax liability or asset hump lifecycle"
        height={plotHeight}
        minHeight={290}
        margin={{ top: 18, right: 24, bottom: 48, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const panelGap = 36;
          const topHeight = Math.max(96, Math.round((innerHeight - panelGap) * 0.56));
          const botTop = topHeight + panelGap;
          const botHeight = Math.max(82, innerHeight - botTop);

          const xScale = scaleLinear<number>({
            domain: [0, computed.horizonYears],
            range: [0, innerWidth],
          });

          const yTopScale = scaleLinear<number>({
            domain: [0, computed.assetCost * 1.06],
            range: [topHeight, 0],
            nice: true,
          });

          const yBotScale = scaleLinear<number>({
            domain: [0, maxBalance * 1.2],
            range: [botHeight, 0],
            nice: true,
          });

          const y3 = computed.year3;
          const y3Val = computed.regime === 'dta' ? y3.netDta : y3.dtl;
          const peakRow = data[Math.min(computed.peakYear, data.length - 1)]!;
          const peakVal = computed.regime === 'dta' ? peakRow.netDta : peakRow.dtl;

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'peak-hump',
              target: { x: xScale(peakRow.year), y: botTop + yBotScale(peakVal) },
              lines: [
                {
                  text: `Peak Yr ${peakRow.year}: $${Math.round(peakVal).toLocaleString('en-US')}`,
                  fill: balanceColor,
                },
                {
                  text: `Temp diff: $${Math.round(Math.abs(peakRow.tempDiff)).toLocaleString('en-US')}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-right', 'top-left', 'above', 'left'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              stroke: balanceColor,
            },
            {
              id: 'y3-anchor',
              target: { x: xScale(y3.year), y: botTop + yBotScale(y3Val) },
              lines: [
                {
                  text: `Y3: $${Math.round(y3Val).toLocaleString('en-US')}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Tax exp $${Math.round(y3.incomeTaxExpense).toLocaleString('en-US')}`,
                  fill: 'var(--text-muted)',
                },
              ],
              preferredPlacements: ['left', 'bottom-left', 'top-left', 'above'],
              priority: 7,
              fontSize: 11,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              stroke: 'var(--border-strong)',
            },
          ];

          const curveSamples: CalloutPoint[] = data.map((d) => ({
            x: xScale(d.year),
            y: botTop + yBotScale(computed.regime === 'dta' ? d.netDta : d.dtl),
          }));

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints: [
              { x: xScale(peakRow.year), y: botTop + yBotScale(peakVal) },
              { x: xScale(y3.year), y: botTop + yBotScale(y3Val) },
            ],
            curveSamples,
            innerWidth,
            innerHeight,
            boxMargin: 8,
            edgePad: 6,
          });

          const tickCountX = Math.min(computed.horizonYears, isCompact ? 5 : 10);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Top sub-plot: Book carrying amount vs tax base */}
              <GridRows
                scale={yTopScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={3}
              />

              {/* Shaded temporary-difference lens */}
              <Area
                data={data}
                x={(d) => xScale(d.year)}
                y0={(d) => yTopScale(Math.min(d.acctCarrying, d.taxBase))}
                y1={(d) => yTopScale(Math.max(d.acctCarrying, d.taxBase))}
                fill={balanceColor}
                fillOpacity={0.12}
              />

              <LinePath
                data={data}
                x={(d) => xScale(d.year)}
                y={(d) => yTopScale(d.acctCarrying)}
                stroke="var(--accent-primary)"
                strokeWidth={2.2}
              />

              <LinePath
                data={data}
                x={(d) => xScale(d.year)}
                y={(d) => yTopScale(d.taxBase)}
                stroke="var(--series-secondary)"
                strokeWidth={2}
                strokeDasharray="5,4"
              />

              <AxisLeft
                scale={yTopScale}
                numTicks={3}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => fmtCurrencyCompact(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Asset base ($)"
                labelOffset={46}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              <text
                x={6}
                y={12}
                fontSize={10}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                Book carrying amount vs. tax base
              </text>

              {/* Vertical guide at Year 3 and peak year */}
              {computed.peakYear > 0 && (
                <line
                  x1={xScale(computed.peakYear)}
                  x2={xScale(computed.peakYear)}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="3,3"
                />
              )}

              {/* Bottom sub-plot: Deferred Tax Balance Hump */}
              <Group top={botTop}>
                <GridRows
                  scale={yBotScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={3}
                />

                <Area
                  data={data}
                  x={(d) => xScale(d.year)}
                  y0={yBotScale(0)}
                  y1={(d) => yBotScale(computed.regime === 'dta' ? d.netDta : d.dtl)}
                  fill={balanceColor}
                  fillOpacity={0.18}
                  curve={curveMonotoneX}
                />

                <LinePath
                  data={data}
                  x={(d) => xScale(d.year)}
                  y={(d) => yBotScale(computed.regime === 'dta' ? d.netDta : d.dtl)}
                  stroke={balanceColor}
                  strokeWidth={2.4}
                  curve={curveMonotoneX}
                />

                {computed.regime === 'dta' && computed.vaFraction > 0 && (
                  <LinePath
                    data={data}
                    x={(d) => xScale(d.year)}
                    y={(d) => yBotScale(d.grossDta)}
                    stroke="var(--text-muted)"
                    strokeWidth={1.4}
                    strokeDasharray="4,3"
                  />
                )}

                <circle
                  cx={xScale(peakRow.year)}
                  cy={yBotScale(peakVal)}
                  r={4.5}
                  fill={balanceColor}
                  stroke="var(--bg-surface)"
                  strokeWidth={1.8}
                />

                <circle
                  cx={xScale(y3.year)}
                  cy={yBotScale(y3Val)}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth={1.6}
                />

                <AxisLeft
                  scale={yBotScale}
                  numTicks={3}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtCurrencyCompact(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label={balanceLabel}
                  labelOffset={46}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisBottom
                  top={botHeight}
                  scale={xScale}
                  numTicks={tickCountX}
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
                  labelOffset={26}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <text
                  x={6}
                  y={12}
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  {computed.regime === 'dta' ? 'Net DTA balance (after VA)' : 'DTL balance hump'}
                </text>
              </Group>

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}
            </Group>
          );
        }}
      </PlotFrame>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Book carrying amount (Lₐ = {computed.acctLife} yrs)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Tax base (Lₜ = {computed.taxLife} yrs)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3.5 rounded-[2px]"
            style={{ backgroundColor: balanceColor, opacity: 0.25 }}
          />
          {computed.regime === 'dta' ? 'Temporary diff / Net DTA' : 'Temporary diff / DTL'}
        </span>
        {computed.regime === 'dta' && computed.vaFraction > 0 && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--text-muted)]" />
            Gross DTA (before {(computed.vaFraction * 100).toFixed(0)}% VA)
          </span>
        )}
      </div>
    </div>
  );
}

function MultiJurisdictionView({
  computed,
  plotHeight,
}: {
  computed: DeferredTaxOutput;
  plotHeight: number;
}) {
  const data = computed.multiJurisdiction;
  const allRates = data.flatMap((d) => [
    d.etr,
    d.cashTaxRateOngoingB,
    d.cashTaxRateOneTimeA,
    paramsRateLow(computed),
    paramsRateHigh(computed),
  ]);
  const yMin = Math.max(0, Math.min(...allRates) - 0.03);
  const yMax = Math.min(0.6, Math.max(...allRates) + 0.04);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.modeLabel} · Profit-weighted ETR vs. cash tax rate
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Y0 {(computed.multiJurisdictionY0.etr * 100).toFixed(1)}% → Y3 {(computed.multiJurisdictionY3.etr * 100).toFixed(1)}% → Y5 {(computed.multiJurisdictionY5.etr * 100).toFixed(1)}%
        </span>
      </div>

      <PlotFrame
        title="Multi-jurisdiction combined effective tax rate gliding toward the faster-growing low-tax jurisdiction alongside cash tax rates"
        height={plotHeight}
        minHeight={270}
        margin={{ top: 20, right: 26, bottom: 50, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, 5],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const y0 = computed.multiJurisdictionY0;
          const y3 = computed.multiJurisdictionY3;

          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'etr-y3',
                target: { x: xScale(3), y: yScale(y3.etr) },
                lines: [
                  { text: `Y3 ETR: ${(y3.etr * 100).toFixed(1)}%`, fill: 'var(--accent-primary)' },
                  {
                    text: `Cash B: ${(y3.cashTaxRateOngoingB * 100).toFixed(1)}%`,
                    fill: 'var(--semantic-positive)',
                  },
                ],
                preferredPlacements: ['top-right', 'above', 'top-left'],
                priority: 10,
                stroke: 'var(--accent-primary)',
              },
              {
                id: 'cash-y0-a',
                target: { x: xScale(0), y: yScale(y0.cashTaxRateOneTimeA) },
                lines: [
                  {
                    text: `Y0 1× A def: ${(y0.cashTaxRateOneTimeA * 100).toFixed(1)}%`,
                    fill: 'var(--series-secondary)',
                  },
                ],
                preferredPlacements: ['right', 'bottom-right', 'top-right'],
                priority: 8,
                stroke: 'var(--series-secondary)',
              },
            ],
            avoidPoints: [
              { x: xScale(3), y: yScale(y3.etr) },
              { x: xScale(0), y: yScale(y0.cashTaxRateOneTimeA) },
            ],
            innerWidth,
            innerHeight,
            boxMargin: 8,
          });

          const rateBRef = data[0]?.taxExpB && data[0]?.pbtB ? data[0].taxExpB / data[0].pbtB : 0.1;

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Asymptote line toward Country B statutory rate */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yScale(rateBRef)}
                y2={yScale(rateBRef)}
                stroke="var(--text-muted)"
                strokeWidth={1.1}
                strokeDasharray="3,4"
              />
              {!isCompact && (
                <text
                  x={innerWidth - 4}
                  y={yScale(rateBRef) - 5}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  Country B rate {(rateBRef * 100).toFixed(0)}%
                </text>
              )}

              {/* Combined ETR */}
              <LinePath
                data={data}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.etr)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
                curve={curveMonotoneX}
              />

              {/* Ongoing rolling deferral in B (Q3) */}
              <LinePath
                data={data}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.cashTaxRateOngoingB)}
                stroke="var(--semantic-positive)"
                strokeWidth={2}
                strokeDasharray="5,3"
                curve={curveMonotoneX}
              />

              {/* One-time deferral in A (Q2) */}
              <LinePath
                data={data}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.cashTaxRateOneTimeA)}
                stroke="var(--series-secondary)"
                strokeWidth={1.7}
                strokeDasharray="2,3"
              />

              {data.map((d) => (
                <g key={d.year}>
                  <circle
                    cx={xScale(d.year)}
                    cy={yScale(d.etr)}
                    r={4}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={xScale(d.year)}
                    cy={yScale(d.cashTaxRateOngoingB)}
                    r={3.5}
                    fill="var(--semantic-positive)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.2}
                  />
                </g>
              ))}

              <circle
                cx={xScale(0)}
                cy={yScale(y0.cashTaxRateOneTimeA)}
                r={4}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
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
                label="Tax rate (%)"
                labelOffset={44}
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
                numTicks={6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `Y${Math.round(Number(v))}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Projection year"
                labelOffset={26}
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

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Combined ETR
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Cash tax (rolling {(computed.deferralFractionB * 100).toFixed(0)}% B deferral)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dotted border-[var(--series-secondary)]" />
          Cash tax (one-time Y0 50% A deferral)
        </span>
      </div>
    </div>
  );
}

function paramsRateLow(computed: DeferredTaxOutput): number {
  const d0 = computed.multiJurisdictionY0;
  const rA = d0.pbtA > 0 ? d0.taxExpA / d0.pbtA : 0.1;
  const rB = d0.pbtB > 0 ? d0.taxExpB / d0.pbtB : 0.1;
  return Math.min(rA, rB);
}

function paramsRateHigh(computed: DeferredTaxOutput): number {
  const d0 = computed.multiJurisdictionY0;
  const rA = d0.pbtA > 0 ? d0.taxExpA / d0.pbtA : 0.4;
  const rB = d0.pbtB > 0 ? d0.taxExpB / d0.pbtB : 0.4;
  return Math.max(rA, rB);
}

function RateShockView({
  computed,
  plotHeight,
}: {
  computed: DeferredTaxOutput;
  plotHeight: number;
}) {
  const rs = computed.rateShock;
  const bars = [
    {
      id: 'payable',
      label: 'Y3 payable',
      value: rs.yearTaxesPayable,
      fill: 'var(--series-secondary)',
    },
    {
      id: 'no-rate',
      label: 'Exp. (no Δτ)',
      value: rs.yearTaxExpenseNoRateChange,
      fill: 'var(--text-muted)',
    },
    {
      id: 'shock',
      label: 'Reval shock',
      value: rs.revaluationShock,
      fill:
        rs.revaluationShock > 0
          ? 'var(--semantic-negative)'
          : rs.revaluationShock < 0
            ? 'var(--semantic-positive)'
            : 'var(--border-strong)',
    },
    {
      id: 'with-shock',
      label: 'Y3 tax exp.',
      value: rs.yearTaxExpenseWithShock,
      fill: 'var(--accent-primary)',
    },
  ];

  const vals = bars.map((b) => b.value);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(100, ...vals);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Year-3 enacted rate change ({(rs.taxRateInitial * 100).toFixed(0)}% → {(rs.taxRateNew * 100).toFixed(0)}%) & VA shock
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {computed.regime === 'dta'
            ? `Gross DTA $${Math.round(rs.yearGrossDta).toLocaleString('en-US')} · VA $${Math.round(rs.yearValuationAllowance).toLocaleString('en-US')} · Net $${Math.round(rs.yearNetDta).toLocaleString('en-US')}`
            : `DTL mode (VA applies only when Lₐ < Lₜ) · Shock ${fmtSignedCurrency(rs.revaluationShock)}`}
        </span>
      </div>

      <PlotFrame
        title="Year-3 enacted tax rate change revaluation shock comparing taxes payable, baseline tax expense, one-time revaluation shock, and reported income tax expense"
        height={plotHeight}
        minHeight={270}
        margin={{ top: 24, right: 24, bottom: 52, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.id),
            range: [0, innerWidth],
            padding: 0.34,
          });
          const yPad = (maxVal - minVal) * 0.14;
          const yScale = scaleLinear<number>({
            domain: [minVal < 0 ? minVal - yPad : 0, maxVal + yPad],
            range: [innerHeight, 0],
            nice: true,
          });

          const yZero = yScale(0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              <line
                x1={0}
                x2={innerWidth}
                y1={yZero}
                y2={yZero}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />

              {bars.map((b) => {
                const bx = xScale(b.id) ?? 0;
                const bw = xScale.bandwidth();
                const by = b.value >= 0 ? yScale(b.value) : yZero;
                const bh = Math.max(2, Math.abs(yScale(b.value) - yZero));
                return (
                  <g key={b.id}>
                    <Bar
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      rx={3}
                      fill={b.fill}
                    />
                    <text
                      x={bx + bw / 2}
                      y={b.value >= 0 ? by - 7 : by + bh + 13}
                      textAnchor="middle"
                      fontSize={11}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-primary)"
                    >
                      {b.id === 'shock' ? fmtSignedCurrency(b.value) : `$${Math.round(b.value).toLocaleString('en-US')}`}
                    </text>
                  </g>
                );
              })}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => fmtCurrencyCompact(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Year-3 tax amount ($)"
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
                tickFormat={(id) => bars.find((b) => b.id === id)?.label ?? id}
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

      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent-primary)]" />
            Reported Y3 tax expense (ETR {(rs.yearEtrWithShock * 100).toFixed(1)}%)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--series-secondary)]" />
            Taxes payable
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--semantic-negative)]" />
            Expense increase
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--semantic-positive)]" />
            Expense benefit
          </span>
        </div>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          LM 10 ref: €{computed.lm10VaReference.grossDta}M gross − €{computed.lm10VaReference.valuationAllowance}M VA = €{computed.lm10VaReference.netDta}M net DTA
        </span>
      </div>
    </div>
  );
}

function WaterfallView({
  computed,
  plotHeight,
}: {
  computed: DeferredTaxOutput;
  plotHeight: number;
}) {
  const items = computed.activeWaterfall;
  const allBounds = items.flatMap((d) => [d.runningStart, d.runningEnd]);
  const yMin = Math.min(0, ...allBounds) - 0.02;
  const yMax = Math.max(0.24, ...allBounds) + 0.03;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Statutory-to-effective tax rate waterfall (J&amp;J 2021 baseline)
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {(computed.activeStatutoryRate * 100).toFixed(1)}% statutory → {(computed.activeEffectiveRate * 100).toFixed(1)}% effective
        </span>
      </div>

      <PlotFrame
        title="Statutory-to-effective corporate tax rate reconciliation waterfall chart"
        height={plotHeight}
        minHeight={280}
        margin={{ top: 24, right: 20, bottom: 62, left: 58 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: items.map((d) => d.id),
            range: [0, innerWidth],
            padding: 0.24,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });
          const yZero = yScale(0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              <line
                x1={0}
                x2={innerWidth}
                y1={yZero}
                y2={yZero}
                stroke="var(--border-strong)"
                strokeWidth={1.1}
              />

              {/* Step connector hairlines */}
              {items.slice(0, -1).map((d, i) => {
                const next = items[i + 1]!;
                const x1 = (xScale(d.id) ?? 0) + xScale.bandwidth();
                const x2 = xScale(next.id) ?? 0;
                const yConn = yScale(d.runningEnd);
                return (
                  <line
                    key={`conn-${d.id}`}
                    x1={x1}
                    x2={x2}
                    y1={yConn}
                    y2={yConn}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="2,2"
                  />
                );
              })}

              {/* Bars */}
              {items.map((d) => {
                const bx = xScale(d.id) ?? 0;
                const bw = xScale.bandwidth();
                const topVal = Math.max(d.runningStart, d.runningEnd);
                const botVal = Math.min(d.runningStart, d.runningEnd);
                const by = yScale(topVal);
                const bh = Math.max(2, Math.abs(yScale(botVal) - yScale(topVal)));

                let fill = 'var(--accent-primary)';
                if (d.kind === 'delta') {
                  fill =
                    d.value < 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)';
                } else if (d.kind === 'end') {
                  fill = 'var(--series-secondary)';
                }

                const labelText =
                  d.kind === 'delta'
                    ? `${d.value > 0 ? '+' : ''}${(d.value * 100).toFixed(1)}%`
                    : `${(d.value * 100).toFixed(1)}%`;

                const labelAbove = d.kind !== 'delta' || d.value >= 0;

                return (
                  <g key={d.id}>
                    <Bar x={bx} y={by} width={bw} height={bh} rx={2} fill={fill} />
                    {!isCompact && (
                      <text
                        x={bx + bw / 2}
                        y={labelAbove ? by - 6 : by + bh + 12}
                        textAnchor="middle"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-primary)"
                      >
                        {labelText}
                      </text>
                    )}
                  </g>
                );
              })}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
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
                label="Tax rate (%)"
                labelOffset={42}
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
                tickFormat={(id) => {
                  const found = items.find((d) => d.id === id)?.label ?? id;
                  if (isCompact && found.length > 8) return `${found.slice(0, 7)}.`;
                  return found;
                }}
                tickLabelProps={() => ({
                  fill: 'var(--text-secondary)',
                  fontSize: isCompact ? 9 : 10,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'end',
                  angle: -25,
                  dx: '-0.25em',
                  dy: '0.25em',
                })}
              />
            </Group>
          );
        }}
      </PlotFrame>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent-primary)]" />
          Statutory rate
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--semantic-positive)]" />
          Rate reduction
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--semantic-negative)]" />
          Rate increase
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--series-secondary)]" />
          Effective tax rate
        </span>
      </div>
    </div>
  );
}
