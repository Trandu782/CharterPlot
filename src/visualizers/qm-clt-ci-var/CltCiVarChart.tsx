'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type { CltCiVarParams, CltCiVarResult } from '@/math/quant/clt-ci-var';

function formatCurrencyCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function CltCiVarChart({
  computed,
  height = 420,
}: VisualizerChartProps<CltCiVarParams, CltCiVarResult>) {
  const isVarMode = computed.chartFocus === 1;

  if (isVarMode) {
    const curve = computed.varCurve;
    const xMin = curve[0]?.x ?? -0.15;
    const xMax = curve[curve.length - 1]?.x ?? 0.15;
    const yMax = Math.max(...curve.map((d) => d.density), 1) * 1.16;
    const tailPoints = curve.filter((d) => d.x <= computed.varLossReturnCutoff);

    return (
      <div>
        <PlotFrame
          title="Parametric Value at Risk left-tail normal distribution"
          height={height}
          margin={{ top: 24, right: 24, bottom: 64, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({ domain: [xMin, xMax], range: [0, innerWidth] });
            const yScale = scaleLinear<number>({ domain: [0, yMax], range: [innerHeight, 0] });

            const cutoffX = xScale(computed.varLossReturnCutoff);
            const cutoffY = yScale(
              tailPoints[tailPoints.length - 1]?.density ?? curve[0]?.density ?? 0,
            );
            const zeroX = xScale(0);
            const peakY = yScale(
              curve.reduce((m, p) => (p.density > m ? p.density : m), 0),
            );

            const callouts = resolveCalloutLayout({
              requests: [
                {
                  id: 'var-cutoff',
                  target: { x: cutoffX, y: cutoffY },
                  preferredPlacements: ['top-left', 'above', 'left'],
                  lines: [
                    {
                      text: `${Math.round(computed.confidenceLevel * 100)}% VaR: ${formatCurrencyCompact(computed.varCurrency)}`,
                      fill: 'var(--semantic-negative)',
                    },
                    {
                      text: `Cutoff ${(computed.varLossReturnCutoff * 100).toFixed(2)}% (Z=${computed.zOneTail.toFixed(3)})`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                  stroke: 'var(--semantic-negative)',
                },
                {
                  id: 'zero-mean',
                  target: { x: zeroX, y: peakY },
                  preferredPlacements: ['top-right', 'above'],
                  lines: [
                    {
                      text: `μ = 0%, σ = ${(computed.stdDev * 100).toFixed(2)}%`,
                      fill: 'var(--text-primary)',
                    },
                  ],
                },
              ],
              avoidPoints: [
                { x: cutoffX, y: cutoffY },
                { x: zeroX, y: peakY },
              ],
              curveSamples: curve
                .filter((_, idx) => idx % 5 === 0)
                .map((d) => ({ x: xScale(d.x), y: yScale(d.density) })),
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
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Safe/non-tail soft tint */}
                <AreaClosed
                  data={curve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.density)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--accent-primary)"
                  fillOpacity={0.07}
                />

                {/* Shaded left alpha VaR tail */}
                {tailPoints.length >= 2 && (
                  <AreaClosed
                    data={tailPoints}
                    x={(d) => xScale(d.x)}
                    y={(d) => yScale(d.density)}
                    yScale={yScale}
                    curve={curveMonotoneX}
                    fill="var(--semantic-negative)"
                    fillOpacity={0.28}
                  />
                )}

                {/* Main normal density curve */}
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.density)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />

                {/* Zero-mean center line */}
                <line
                  x1={zeroX}
                  x2={zeroX}
                  y1={peakY}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeDasharray="3,3"
                />

                {/* VaR cutoff line */}
                <line
                  x1={cutoffX}
                  x2={cutoffX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--semantic-negative)"
                  strokeWidth={1.8}
                  strokeDasharray="4,3"
                />
                <circle
                  cx={cutoffX}
                  cy={cutoffY}
                  r={4.5}
                  fill="var(--semantic-negative)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => Number(v).toFixed(1)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Density"
                  labelOffset={40}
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
                  numTicks={isCompact ? 4 : 7}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Portfolio period return (zero-mean normal)"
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
            Zero-mean normal return density
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-negative)]/50 bg-[var(--semantic-negative)]/30" />
            Left α tail ({(computed.alpha * 100).toFixed(0)}% VaR loss zone)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-negative)]" />
            VaR cutoff ({formatCurrencyCompact(computed.varLossCurrency)})
          </span>
        </div>
      </div>
    );
  }

  // Primary CLT & Confidence Interval view (top panel: sampling bell + CI; bottom panel: SE vs n decay)
  const curve = computed.samplingCurve;
  const xMin = curve[0]?.x ?? computed.sampleMean - 0.02;
  const xMax = curve[curve.length - 1]?.x ?? computed.sampleMean + 0.02;
  const peakDensity = Math.max(...curve.map((d) => d.samplingDensity), 1);
  const yMax = peakDensity * 1.18;
  const ciPoints = curve.filter((d) => d.x >= computed.ciLower && d.x <= computed.ciUpper);

  const decay = computed.seDecayCurve;
  const dMinN = decay[0]?.n ?? 5;
  const dMaxN = decay[decay.length - 1]?.n ?? 500;
  const dMaxSe = Math.max(...decay.map((d) => d.se), computed.se) * 1.14;

  return (
    <div>
      <PlotFrame
        title="CLT sampling distribution with confidence interval and standard error decay"
        height={height}
        margin={{ top: 22, right: 24, bottom: 48, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const panelGap = isCompact ? 44 : 50;
          const topHeight = Math.round((innerHeight - panelGap) * 0.66);
          const bottomTop = topHeight + panelGap;
          const bottomHeight = Math.max(70, innerHeight - bottomTop);

          const xScale = scaleLinear<number>({ domain: [xMin, xMax], range: [0, innerWidth] });
          const yScale = scaleLinear<number>({ domain: [0, yMax], range: [topHeight, 0] });

          const meanX = xScale(computed.sampleMean);
          const meanY = yScale(peakDensity);
          const lowX = xScale(computed.ciLower);
          const highX = xScale(computed.ciUpper);
          const edgeDensity = ciPoints[0]?.samplingDensity ?? 0;
          const edgeY = yScale(edgeDensity);
          const zeroInRange = xMin <= 0 && xMax >= 0;

          const calloutRequests = [
            {
              id: 'ci-summary',
              target: { x: meanX, y: meanY },
              preferredPlacements: ['top-right', 'top-left', 'above'] as Array<
                'top-right' | 'top-left' | 'above'
              >,
              lines: [
                {
                  text: `${Math.round(computed.confidenceLevel * 100)}% CI: [${(computed.ciLower * 100).toFixed(2)}%, ${(computed.ciUpper * 100).toFixed(2)}%]`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `SE = ${(computed.se * 100).toFixed(3)}% (n=${computed.sampleSize})`,
                  fill: 'var(--accent-primary)',
                },
              ],
            },
          ];

          const avoidPoints: CalloutPoint[] = [
            { x: meanX, y: meanY },
            { x: lowX, y: edgeY },
            { x: highX, y: edgeY },
          ];

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            curveSamples: curve
              .filter((_, idx) => idx % 5 === 0)
              .map((d) => ({ x: xScale(d.x), y: yScale(d.samplingDensity) })),
            innerWidth,
            innerHeight: topHeight,
          });

          // Bottom SE(n) decay panel scales
          const nScale = scaleLinear<number>({ domain: [dMinN, dMaxN], range: [0, innerWidth] });
          const seScale = scaleLinear<number>({ domain: [0, dMaxSe], range: [bottomHeight, 0] });
          const clampedN = Math.min(dMaxN, Math.max(dMinN, computed.sampleSize));
          const pinX = nScale(clampedN);
          const pinY = seScale(computed.se);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Top Panel: CLT Sampling Distribution */}
              <GridRows
                scale={yScale}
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
                numTicks={isCompact ? 4 : 6}
              />

              {/* Population density reference (true unscaled height) */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.x)}
                y={(d) => yScale(d.populationDensity)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={1.6}
                strokeDasharray="4,4"
              />

              {/* Shaded confidence interval under sampling curve */}
              {ciPoints.length >= 2 && (
                <AreaClosed
                  data={ciPoints}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.samplingDensity)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--accent-primary)"
                  fillOpacity={0.18}
                />
              )}

              {/* Sampling distribution hero curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.x)}
                y={(d) => yScale(d.samplingDensity)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Optional zero-return reference line */}
              {zeroInRange && (
                <line
                  x1={xScale(0)}
                  x2={xScale(0)}
                  y1={0}
                  y2={topHeight}
                  stroke="var(--semantic-negative)"
                  strokeOpacity={0.6}
                  strokeWidth={1.2}
                  strokeDasharray="2,2"
                />
              )}

              {/* CI lower & upper ticks */}
              <line
                x1={lowX}
                x2={lowX}
                y1={edgeY}
                y2={topHeight}
                stroke="var(--accent-primary)"
                strokeWidth={1.4}
                strokeDasharray="3,3"
              />
              <line
                x1={highX}
                x2={highX}
                y1={edgeY}
                y2={topHeight}
                stroke="var(--accent-primary)"
                strokeWidth={1.4}
                strokeDasharray="3,3"
              />
              {/* Mean center line */}
              <line
                x1={meanX}
                x2={meanX}
                y1={meanY}
                y2={topHeight}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />
              {/* Horizontal CI bracket on baseline */}
              <line
                x1={lowX}
                x2={highX}
                y1={topHeight - 6}
                y2={topHeight - 6}
                stroke="var(--accent-primary)"
                strokeWidth={2.2}
              />
              <circle cx={lowX} cy={topHeight - 6} r={3} fill="var(--accent-primary)" />
              <circle cx={highX} cy={topHeight - 6} r={3} fill="var(--accent-primary)" />
              <circle
                cx={meanX}
                cy={meanY}
                r={4.5}
                fill="var(--bg-surface)"
                stroke="var(--accent-primary)"
                strokeWidth={2}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 3 : 4}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => Number(v).toFixed(0)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Density"
                labelOffset={40}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              <AxisBottom
                top={topHeight}
                scale={xScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(2)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Sample mean return (x̄)"
                labelOffset={24}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11.5,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              {/* Bottom Panel: SE(n) = sigma / sqrt(n) Decay */}
              <Group top={bottomTop}>
                <GridRows
                  scale={seScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={3}
                />

                {/* n = 30 CLT rule-of-thumb vertical line */}
                <line
                  x1={nScale(30)}
                  x2={nScale(30)}
                  y1={0}
                  y2={bottomHeight}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.45}
                  strokeDasharray="3,3"
                />
                {!isCompact && (
                  <text
                    x={nScale(30) + 5}
                    y={11}
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    n = 30 CLT
                  </text>
                )}

                <LinePath
                  data={decay}
                  x={(d) => nScale(d.n)}
                  y={(d) => seScale(d.se)}
                  curve={curveMonotoneX}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                />

                <circle
                  cx={pinX}
                  cy={pinY}
                  r={4.5}
                  fill="var(--semantic-positive)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />

                <AxisLeft
                  scale={seScale}
                  numTicks={3}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />

                <AxisBottom
                  top={bottomHeight}
                  scale={nScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Sample size (n) — SE(n) = σ / √n decay"
                  labelOffset={22}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11.5,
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
          Sampling distribution N(x̄, σ²/n)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/20" />
          {Math.round(computed.confidenceLevel * 100)}% confidence interval
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Population density N(x̄, σ²)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--semantic-positive)]" />
          SE decay (1/√n)
        </span>
      </div>
    </div>
  );
}
