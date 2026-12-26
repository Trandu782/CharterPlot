'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { Area, Line, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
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
import type {
  RealFxAsymmetryOutput,
  RealFxAsymmetryParams,
} from '@/math/economics/real-fx-asymmetry';

function fmtPctTick(val: number): string {
  const pct = Math.round(val * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

function fmtSignedPct(val: number, decimals = 2): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${Math.abs(val * 100).toFixed(decimals)}%`;
}

function fmtSignedGdp(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${Math.abs(val).toFixed(1)}%`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function RealFxAsymmetryChart({
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<RealFxAsymmetryParams, RealFxAsymmetryOutput>) {
  const yDomain = useMemo<[number, number]>(() => [-1.05, 1.12], []);
  const xDomain = useMemo<[number, number]>(() => [-0.5, 1.0], []);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.realFxHeatmap}
        xLabel="Nominal spot change (%ΔS d/f)"
        yLabel="Inflation differential (%ΔP_f − %ΔP_d)"
        formatX={(x) => fmtPctTick(x)}
        formatY={(y) => fmtPctTick(y)}
        formatValue={(v) => fmtSignedPct(v, 2)}
        formatLegendValue={(v) => fmtPctTick(v)}
        xShortLabel="%ΔS"
        yShortLabel="ΔP"
        valuePrefix="%ΔR = "
        currentX={computed.nominalChange}
        currentY={computed.inflationDifferential}
        onSelectPoint={(x, y) => {
          const nextNominal = Math.round(clamp(x, -0.5, 1.0) * 200) / 200;
          const nextForeign =
            Math.round(
              clamp(computed.domesticInflation + y, -0.05, 0.4) * 400,
            ) / 400;
          onChangeParams({
            nominalChange: nextNominal,
            foreignInflation: nextForeign,
          });
        }}
        footnote={`Anchored at %ΔP_d = ${(computed.domesticInflation * 100).toFixed(2)}% · Current %ΔR = ${fmtSignedPct(computed.exactRealChange, 2)} · Click cell to update`}
        ariaLabel="Exact real exchange rate sensitivity heatmap across nominal spot change and inflation differential"
        height={height}
      />
    );
  }

  const plotHeight = Math.max(250, Math.min(340, height - 108));

  // Diverging decomposition bar scaling for Real FX panel
  const decompItems = [
    {
      id: 'nom',
      label: '%ΔS (d/f)',
      value: computed.nominalChange,
      color: 'var(--accent-primary)',
    },
    {
      id: 'pf',
      label: '+%ΔP_f',
      value: computed.foreignInflation,
      color: 'var(--semantic-positive)',
    },
    {
      id: 'pd',
      label: '−%ΔP_d',
      value: -computed.domesticInflation,
      color: 'var(--series-secondary)',
    },
    {
      id: 'err',
      label: 'Cross err',
      value: computed.approximationError,
      color: 'var(--text-muted)',
    },
  ];
  const decompMax = Math.max(
    0.15,
    Math.abs(computed.exactRealChange),
    Math.abs(computed.approxRealChange),
    ...decompItems.map((d) => Math.abs(d.value)),
  );
  const toDecompPct = (v: number) => 50 + (v / decompMax) * 44;

  // Diverging bar scaling for Twin Deficits panel
  const twinMax = Math.max(
    6,
    Math.abs(computed.privateBalance),
    Math.abs(computed.fiscalBalance),
    Math.abs(computed.tradeBalance),
  );
  const toTwinPct = (v: number) => 50 + (v / twinMax) * 44;

  return (
    <div className="space-y-3">
      {/* Main convex reciprocal quote inversion curve */}
      <div>
        <PlotFrame
          title="Reciprocal currency quote inversion asymmetry curve comparing 1/(1+x) − 1 against −x"
          height={plotHeight}
          margin={{ top: 20, right: 22, bottom: 48, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: xDomain,
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: yDomain,
              range: [innerHeight, 0],
            });

            const zeroX = xScale(0);
            const zeroY = yScale(0);
            const activeX = xScale(clamp(computed.nominalChange, xDomain[0], xDomain[1]));
            const activeRecipY = yScale(
              clamp(computed.reciprocalChange, yDomain[0], yDomain[1]),
            );
            const activeNaiveY = yScale(
              clamp(computed.naiveSymmetric, yDomain[0], yDomain[1]),
            );

            const curveSamples: CalloutPoint[] = [
              ...computed.asymmetryCurve.map((pt) => ({
                x: xScale(pt.nominalChange),
                y: yScale(pt.reciprocalChange),
              })),
              ...computed.asymmetryCurve.map((pt) => ({
                x: xScale(pt.nominalChange),
                y: yScale(pt.naiveSymmetric),
              })),
            ];

            const avoidPoints: CalloutPoint[] = [
              { x: activeX, y: activeRecipY },
              { x: activeX, y: activeNaiveY },
              { x: zeroX, y: zeroY },
            ];

            const calloutRequests: CalloutRequest[] = [];
            if (!isCompact) {
              calloutRequests.push({
                id: 'active-asymmetry',
                target: { x: activeX, y: activeRecipY },
                lines: [
                  {
                    text: `%ΔS=${fmtSignedPct(computed.nominalChange, 1)} → ${fmtSignedPct(computed.reciprocalChange, 2)}`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text: `Naive −x: ${fmtSignedPct(computed.naiveSymmetric, 1)}`,
                    fill: 'var(--series-secondary)',
                  },
                  {
                    text: `Gap: +${(computed.asymmetryGap * 100).toFixed(2)}%`,
                    fill: 'var(--semantic-positive)',
                  },
                ],
                preferredPlacements:
                  computed.nominalChange < 0.25
                    ? ['top-right', 'right', 'bottom-right']
                    : ['top-left', 'above', 'left'],
                priority: 3,
              });
            }

            const callouts =
              calloutRequests.length > 0
                ? resolveCalloutLayout({
                    requests: calloutRequests,
                    avoidPoints,
                    curveSamples,
                    innerWidth,
                    innerHeight,
                  })
                : [];

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {/* Zero crosshairs */}
                <Line
                  from={{ x: 0, y: zeroY }}
                  to={{ x: innerWidth, y: zeroY }}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />
                <Line
                  from={{ x: zeroX, y: 0 }}
                  to={{ x: zeroX, y: innerHeight }}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />

                {/* Convexity asymmetry gap shading between 1/(1+x)−1 and −x */}
                <Area
                  data={computed.asymmetryCurve}
                  x={(d) => xScale(d.nominalChange)}
                  y0={(d) => yScale(d.naiveSymmetric)}
                  y1={(d) => yScale(d.reciprocalChange)}
                  curve={curveMonotoneX}
                  fill="var(--accent-primary)"
                  fillOpacity={0.12}
                />

                {/* Naive symmetric line y = -x */}
                <LinePath
                  data={computed.asymmetryCurve}
                  x={(d) => xScale(d.nominalChange)}
                  y={(d) => yScale(d.naiveSymmetric)}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  fill="none"
                />

                {/* Exact convex hyperbola y = 1/(1+x) - 1 */}
                <LinePath
                  data={computed.asymmetryCurve}
                  x={(d) => xScale(d.nominalChange)}
                  y={(d) => yScale(d.reciprocalChange)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  fill="none"
                />

                {/* Vertical gap segment at active nominalChange */}
                <Line
                  from={{ x: activeX, y: activeNaiveY }}
                  to={{ x: activeX, y: activeRecipY }}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                />

                {/* Active marker on naive line */}
                <circle
                  cx={activeX}
                  cy={activeNaiveY}
                  r={3.5}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />

                {/* Active marker on exact curve */}
                <circle
                  cx={activeX}
                  cy={activeRecipY}
                  r={5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />

                {!isCompact && callouts.length > 0 && (
                  <ChartCalloutLayer callouts={callouts} />
                )}

                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 6}
                  tickFormat={(v) => fmtPctTick(Number(v))}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                  label="Base-currency nominal move (%ΔS d/f)"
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
                  numTicks={isCompact ? 4 : 5}
                  tickFormat={(v) => fmtPctTick(Number(v))}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Reciprocal move (%ΔS f/d)"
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

        {/* Quiet inline legend */}
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
            Exact reciprocal 1/(1+x) − 1
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Naive symmetric −x
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--accent-primary)] bg-[var(--accent-primary)]"
              style={{ opacity: 0.25 }}
            />
            Convex asymmetry gap (+{(computed.asymmetryGap * 100).toFixed(2)}%)
          </span>
        </div>
      </div>

      {/* Compact editorial decomposition panels */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* (a) Real FX exact vs linear approximation */}
        <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-[12px] font-medium text-[var(--text-primary)]">
              Real FX decomposition
            </h3>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              {computed.spotInitial.toFixed(4)} → {computed.spotFinal.toFixed(4)}
            </span>
          </div>

          <div className="space-y-1.5">
            {decompItems.map((item) => {
              const left = Math.min(50, toDecompPct(item.value));
              const width = Math.max(0.8, Math.abs(toDecompPct(item.value) - 50));
              return (
                <div key={item.id} className="grid grid-cols-[62px_1fr_52px] items-center gap-2 text-[11px]">
                  <span className="text-[var(--text-secondary)]">{item.label}</span>
                  <div className="relative h-2.5 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="absolute inset-y-0 left-1/2 w-px bg-[var(--border-strong)]" />
                    <div
                      className="absolute inset-y-[1px] rounded-[1px]"
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        backgroundColor: item.color,
                        opacity: 0.85,
                      }}
                    />
                  </div>
                  <span className="text-right font-mono-num text-[var(--text-primary)]">
                    {fmtSignedPct(item.value, 2)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 text-[11px]">
            <span className="text-[var(--text-secondary)]">
              Exact <strong className="font-mono-num text-[var(--text-primary)]">{fmtSignedPct(computed.exactRealChange, 2)}</strong>
            </span>
            <span className="font-mono-num text-[var(--text-muted)]">
              Linear {fmtSignedPct(computed.approxRealChange, 2)}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            {computed.purchasingPowerDirection === 'loss'
              ? 'Rising R_d/f: domestic purchasing power declines.'
              : computed.purchasingPowerDirection === 'gain'
                ? 'Falling R_d/f: domestic purchasing power improves.'
                : 'Unchanged real exchange rate.'}
          </div>
        </section>

        {/* (b) Diagonal Bid/Offer flip strip */}
        <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-[12px] font-medium text-[var(--text-primary)]">
              Diagonal bid–offer flip
            </h3>
            <span className="font-mono-num text-[11px] text-[var(--semantic-positive)]">
              Bid &lt; Offer
            </span>
          </div>

          <div className="grid grid-cols-[1fr_28px_1fr] items-center gap-1 text-[11px]">
            {/* Direct d/f quote */}
            <div className="space-y-1.5">
              <div className="text-[10px] text-[var(--text-muted)]">Direct (d/f)</div>
              <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono-num text-[var(--text-primary)]">
                Bid {computed.dealerBid.toFixed(4)}
              </div>
              <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono-num text-[var(--text-primary)]">
                Off {computed.offerDf.toFixed(4)}
              </div>
            </div>

            {/* Diagonal crossing lines */}
            <svg viewBox="0 0 28 52" className="mt-4 h-[52px] w-[28px]" aria-hidden="true">
              <line
                x1="2"
                y1="10"
                x2="26"
                y2="42"
                stroke="var(--accent-primary)"
                strokeWidth="1.5"
              />
              <line
                x1="2"
                y1="42"
                x2="26"
                y2="10"
                stroke="var(--series-secondary)"
                strokeWidth="1.5"
              />
              <circle cx="26" cy="42" r="2" fill="var(--accent-primary)" />
              <circle cx="26" cy="10" r="2" fill="var(--series-secondary)" />
            </svg>

            {/* Inverted f/d quote */}
            <div className="space-y-1.5">
              <div className="text-[10px] text-[var(--text-muted)]">Inverted (f/d)</div>
              <div className="rounded-[4px] border border-[var(--series-secondary)] bg-[var(--bg-surface)] px-2 py-1 font-mono-num text-[var(--text-primary)]">
                Bid {computed.bidFd.toFixed(5)}
              </div>
              <div className="rounded-[4px] border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-2 py-1 font-mono-num text-[var(--text-primary)]">
                Off {computed.offerFd.toFixed(5)}
              </div>
            </div>
          </div>

          <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2 font-mono-num text-[11px] text-[var(--text-muted)]">
            Spread d/f {computed.bidOfferSpread.toFixed(4)} · f/d {computed.spreadFd.toFixed(6)}
          </div>
        </section>

        {/* (c) Twin Deficits balance bar */}
        <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-[12px] font-medium text-[var(--text-primary)]">
              Twin deficits (% GDP)
            </h3>
            <span
              className="font-mono-num text-[11px]"
              style={{
                color:
                  computed.tradeBalance > 0
                    ? 'var(--semantic-positive)'
                    : computed.tradeBalance < 0
                      ? 'var(--semantic-negative)'
                      : 'var(--text-muted)',
              }}
            >
              X−M {fmtSignedGdp(computed.tradeBalance)}
            </span>
          </div>

          <div className="space-y-2">
            {[
              {
                label: 'S − I',
                value: computed.privateBalance,
                color: 'var(--semantic-positive)',
              },
              {
                label: 'T − G',
                value: computed.fiscalBalance,
                color: 'var(--series-secondary)',
              },
              {
                label: 'X − M',
                value: computed.tradeBalance,
                color:
                  computed.tradeBalance >= 0
                    ? 'var(--accent-primary)'
                    : 'var(--semantic-negative)',
              },
            ].map((row) => {
              const left = Math.min(50, toTwinPct(row.value));
              const width = Math.max(0.8, Math.abs(toTwinPct(row.value) - 50));
              return (
                <div key={row.label} className="grid grid-cols-[44px_1fr_46px] items-center gap-2 text-[11px]">
                  <span className="text-[var(--text-secondary)]">{row.label}</span>
                  <div className="relative h-3 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <div className="absolute inset-y-0 left-1/2 w-px bg-[var(--border-strong)]" />
                    <div
                      className="absolute inset-y-[1px] rounded-[1px]"
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        backgroundColor: row.color,
                        opacity: 0.85,
                      }}
                    />
                  </div>
                  <span className="text-right font-mono-num text-[var(--text-primary)]">
                    {fmtSignedGdp(row.value)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-muted)]">
            Identity: X − M = (S − I) + (T − G)
          </div>
        </section>
      </div>
    </div>
  );
}
