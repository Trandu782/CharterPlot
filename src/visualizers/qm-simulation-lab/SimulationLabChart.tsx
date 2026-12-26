'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { LinePath } from '@visx/shape';
import { curveMonotoneX } from '@visx/curve';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useOptionSurfaceGrid } from '@/engine/use-surface-grid';
import type {
  HistogramBin,
  SamplePath,
  SimulationLabParams,
  SimulationLabResult,
} from '@/math/quant/simulation-lab';

// Lazy-load WebGL Three.js 3D surface only when user explicitly selects it
const Surface3DCanvas = dynamic(
  () => import('@/components/charts/Surface3DCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] items-center justify-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[13px] text-[var(--text-muted)]">
        Loading 3D option surface…
      </div>
    ),
  },
);

function PathFanView({
  paths,
  strikePrice,
  expectedTerminal,
  meanTerminal,
  steps,
  terminalBins,
  title,
  highlightColor,
  height,
  summaryItems,
  legendTerminalLabel,
}: {
  paths: SamplePath[];
  strikePrice: number;
  expectedTerminal: number;
  meanTerminal: number;
  steps: number;
  terminalBins: HistogramBin[];
  title: string;
  highlightColor: string;
  height: number;
  summaryItems: Array<{ label: string; value: string }>;
  legendTerminalLabel: string;
}) {
  const pathExtent = useMemo(() => {
    let minP = strikePrice;
    let maxP = Math.max(strikePrice, expectedTerminal, meanTerminal);
    for (const p of paths) {
      for (const v of p.points) {
        if (v < minP) minP = v;
        if (v > maxP) maxP = v;
      }
    }
    const pad = Math.max(4, (maxP - minP) * 0.08);
    return [Math.max(0, minP - pad), maxP + pad] as const;
  }, [paths, strikePrice, expectedTerminal, meanTerminal]);

  const fanHeight = Math.max(210, Math.round(height * 0.58));
  const histHeight = Math.max(150, height - fanHeight);

  const histDomain = useMemo(() => {
    const x0 = terminalBins[0]?.x0 ?? 0;
    const x1 = terminalBins[terminalBins.length - 1]?.x1 ?? 100;
    const maxCount = Math.max(1, ...terminalBins.map((b) => b.count));
    return { x0: Math.min(x0, strikePrice * 0.92), x1: Math.max(x1, strikePrice * 1.08), maxCount };
  }, [terminalBins, strikePrice]);

  return (
    <div className="space-y-3">
      {/* Compact stats strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        {summaryItems.map((item) => (
          <div key={item.label} className="flex items-baseline gap-1.5">
            <span className="text-[var(--text-muted)]">{item.label}</span>
            <span className="font-mono-num font-medium text-[var(--text-primary)]">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      {/* Top panel: Spaghetti path fan */}
      <PlotFrame
        title={title}
        height={fanHeight}
        minHeight={190}
        margin={{ top: 18, right: 20, bottom: 42, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, Math.max(1, steps)],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [pathExtent[0], pathExtent[1]],
            range: [innerHeight, 0],
            nice: true,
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

              {/* Sample trajectories */}
              {paths.map((path) => (
                <LinePath
                  key={path.id}
                  data={path.points.map((val, stepIdx) => ({ stepIdx, val }))}
                  x={(d) => xScale(d.stepIdx)}
                  y={(d) => yScale(d.val)}
                  stroke={path.inTheMoney ? highlightColor : 'var(--text-muted)'}
                  strokeWidth={path.inTheMoney ? 1.2 : 0.9}
                  strokeOpacity={path.inTheMoney ? 0.55 : 0.25}
                />
              ))}

              {/* Strike line K */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yScale(strikePrice)}
                y2={yScale(strikePrice)}
                stroke="var(--series-secondary)"
                strokeWidth={1.6}
                strokeDasharray="5,4"
              />
              {!isCompact && (
                <text
                  x={innerWidth - 4}
                  y={yScale(strikePrice) - 6}
                  textAnchor="end"
                  fill="var(--series-secondary)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  K = ${strikePrice.toFixed(0)}
                </text>
              )}

              {/* Terminal expected price marker */}
              <circle
                cx={innerWidth}
                cy={yScale(expectedTerminal)}
                r={4.5}
                fill="var(--bg-surface)"
                stroke="var(--text-primary)"
                strokeWidth={1.8}
              />
              <circle
                cx={innerWidth}
                cy={yScale(meanTerminal)}
                r={3.5}
                fill={highlightColor}
                stroke="var(--bg-surface)"
                strokeWidth={1.2}
              />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(0)}`}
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
                tickFormat={(v) => `${Math.round(Number(v))}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Simulation step (t)"
                labelOffset={22}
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

      {/* Bottom panel: Terminal price distribution histogram */}
      <PlotFrame
        title="Terminal price distribution relative to strike price K"
        height={histHeight}
        minHeight={145}
        margin={{ top: 10, right: 20, bottom: 44, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [histDomain.x0, histDomain.x1],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, histDomain.maxCount * 1.15],
            range: [innerHeight, 0],
            nice: true,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={3}
              />

              {terminalBins.map((bin) => {
                const bx0 = xScale(bin.x0);
                const bx1 = xScale(bin.x1);
                const bw = Math.max(1, bx1 - bx0 - 1);
                const by = yScale(bin.count);
                const bh = Math.max(0, innerHeight - by);
                return (
                  <rect
                    key={bin.x0.toFixed(4)}
                    x={bx0}
                    y={by}
                    width={bw}
                    height={bh}
                    rx={2}
                    fill={bin.isHighlighted ? highlightColor : 'var(--border-strong)'}
                    fillOpacity={bin.isHighlighted ? 0.85 : 0.6}
                  />
                );
              })}

              {/* Strike line */}
              <line
                x1={xScale(strikePrice)}
                x2={xScale(strikePrice)}
                y1={0}
                y2={innerHeight}
                stroke="var(--series-secondary)"
                strokeWidth={1.6}
                strokeDasharray="4,3"
              />

              {/* Sample mean terminal price */}
              <line
                x1={xScale(meanTerminal)}
                x2={xScale(meanTerminal)}
                y1={0}
                y2={innerHeight}
                stroke="var(--text-primary)"
                strokeWidth={1.4}
              />

              <AxisLeft
                scale={yScale}
                numTicks={3}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Math.round(Number(v))}`}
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
                label={legendTerminalLabel}
                labelOffset={22}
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
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{ background: highlightColor }}
          />
          In-the-money paths / bins (P_T &gt; K)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--border-strong)]" />
          Out-of-the-money paths / bins
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Strike K
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--text-primary)]" />
          Simulated mean P_T
        </span>
      </div>
    </div>
  );
}

function VarHistogramView({
  computed,
  height,
}: {
  computed: SimulationLabResult;
  height: number;
}) {
  const v = computed.varAnalysis;
  const xMin = Math.min(
    v.varBins[0]?.x0 ?? -3e6,
    v.normalCurve[0]?.x ?? -3e6,
    -v.parametricVar95TwoTail * 1.1,
  );
  const xMax = Math.max(
    v.varBins[v.varBins.length - 1]?.x1 ?? 3e6,
    v.normalCurve[v.normalCurve.length - 1]?.x ?? 3e6,
  );
  const maxDensity = Math.max(
    ...v.varBins.map((b) => b.density),
    ...v.normalCurve.map((pt) => pt.density),
    1e-9,
  );

  const histCutoffX = -v.historicalVar95;
  const paramCutoffX = -v.parametricVar95;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[var(--text-muted)]">Historical 95% VaR</span>
          <span className="font-mono-num font-medium text-[var(--semantic-negative)]">
            HKD {(v.historicalVar95 / 1e6).toFixed(2)}M
          </span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-[var(--text-muted)]">Parametric 95% (z=1.645)</span>
          <span className="font-mono-num font-medium text-[var(--series-secondary)]">
            {(v.parametricVar95 / 1e6).toFixed(2)}M
          </span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-[var(--text-muted)]">z=1.96 ref</span>
          <span className="font-mono-num text-[var(--text-primary)]">
            {(v.parametricVar95TwoTail / 1e6).toFixed(2)}M
          </span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-[var(--text-muted)]">Rank {v.empiricalRank.toFixed(1)} / {v.nObservations}</span>
        </div>
      </div>

      <PlotFrame
        title="Historical daily portfolio P/L histogram overlaid with parametric normal density"
        height={Math.max(280, height - 56)}
        margin={{ top: 24, right: 20, bottom: 52, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxDensity * 1.18],
            range: [innerHeight, 0],
            nice: true,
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

              {/* Empirical P/L histogram bars */}
              {v.varBins.map((bin) => {
                const bx0 = xScale(bin.x0);
                const bx1 = xScale(bin.x1);
                const bw = Math.max(1, bx1 - bx0 - 1);
                const by = yScale(bin.density);
                const bh = Math.max(0, innerHeight - by);
                return (
                  <rect
                    key={bin.x0.toFixed(1)}
                    x={bx0}
                    y={by}
                    width={bw}
                    height={bh}
                    rx={2}
                    fill={
                      bin.isHighlighted
                        ? 'var(--semantic-negative)'
                        : 'var(--accent-primary)'
                    }
                    fillOpacity={bin.isHighlighted ? 0.8 : 0.45}
                  />
                );
              })}

              {/* Parametric Normal PDF overlay */}
              <LinePath
                data={v.normalCurve}
                x={(d) => xScale(d.x)}
                y={(d) => yScale(d.density)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />

              {/* Historical VaR line */}
              <line
                x1={xScale(histCutoffX)}
                x2={xScale(histCutoffX)}
                y1={0}
                y2={innerHeight}
                stroke="var(--semantic-negative)"
                strokeWidth={1.8}
              />
              {!isCompact && (
                <text
                  x={xScale(histCutoffX) - 6}
                  y={14}
                  textAnchor="end"
                  fill="var(--semantic-negative)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  Hist -{(v.historicalVar95 / 1e6).toFixed(2)}M
                </text>
              )}

              {/* Parametric VaR line (1-tail 95%) */}
              <line
                x1={xScale(paramCutoffX)}
                x2={xScale(paramCutoffX)}
                y1={0}
                y2={innerHeight}
                stroke="var(--series-secondary)"
                strokeWidth={1.6}
                strokeDasharray="5,4"
              />
              {!isCompact && (
                <text
                  x={xScale(paramCutoffX) + 6}
                  y={30}
                  textAnchor="start"
                  fill="var(--series-secondary)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  Normal -{(v.parametricVar95 / 1e6).toFixed(2)}M
                </text>
              )}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(val) => `${(Number(val) * 1e6).toFixed(2)}`}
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
                tickFormat={(val) => `${(Number(val) / 1e6).toFixed(1)}M`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Daily portfolio P/L (HKD millions · HSI 55M + CSI 300 40M)"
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
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
          Empirical worst 5% tail (interpolated rank {v.empiricalRank.toFixed(1)})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)] opacity-60" />
          Empirical daily P/L body ({v.nObservations} obs)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--series-secondary)]" />
          Parametric normal overlay (σₚ = {(v.portfolioSigma / 1e6).toFixed(3)}M)
        </span>
      </div>
    </div>
  );
}

function CholeskyScatterView({
  computed,
  height,
}: {
  computed: SimulationLabResult;
  height: number;
}) {
  const ch = computed.cholesky;
  const maxAbsX = Math.max(ch.sigma1 * 3.2, ...ch.points.map((p) => Math.abs(p.x1)));
  const maxAbsY = Math.max(ch.sigma2 * 3.2, ...ch.points.map((p) => Math.abs(p.x2)));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[var(--text-muted)]">Target ρ</span>
          <span className="font-mono-num font-medium text-[var(--text-primary)]">
            {ch.targetCorr.toFixed(2)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-[var(--text-muted)]">Sample ρ̂</span>
          <span className="font-mono-num font-medium text-[var(--semantic-positive)]">
            {ch.sampleCorr.toFixed(2)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-[var(--text-muted)]">KC 1 draw (Z₁=0.4, Z₂=−1.2)</span>
          <span className="font-mono-num text-[var(--series-secondary)]">
            ({(ch.demoDraw.x1 * 100).toFixed(2)}%, {(ch.demoDraw.x2 * 100).toFixed(2)}%)
          </span>
        </div>
      </div>

      <PlotFrame
        title="Bivariate correlated normal scatter cloud generated via Cholesky decomposition"
        height={Math.max(290, height - 56)}
        margin={{ top: 22, right: 24, bottom: 52, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [-maxAbsX, maxAbsX],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [-maxAbsY, maxAbsY],
            range: [innerHeight, 0],
          });

          const demoPx = xScale(ch.demoDraw.x1);
          const demoPy = yScale(ch.demoDraw.x2);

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
                numTicks={isCompact ? 4 : 5}
              />

              {/* Zero reference axes */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yScale(0)}
                y2={yScale(0)}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />
              <line
                x1={xScale(0)}
                x2={xScale(0)}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />

              {/* 2-sigma theoretical Cholesky ellipse */}
              <LinePath
                data={ch.ellipsePoints}
                x={(d) => xScale(d.x1)}
                y={(d) => yScale(d.x2)}
                stroke="var(--series-secondary)"
                strokeWidth={1.8}
                strokeDasharray="5,4"
              />

              {/* 250 simulated points */}
              {ch.points.map((pt, i) => (
                <circle
                  key={i}
                  cx={xScale(pt.x1)}
                  cy={yScale(pt.x2)}
                  r={2.8}
                  fill="var(--accent-primary)"
                  fillOpacity={0.55}
                />
              ))}

              {/* Highlighted KC 1 benchmark draw */}
              <circle
                cx={demoPx}
                cy={demoPy}
                r={5.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.8}
              />
              {!isCompact && (
                <text
                  x={demoPx + (ch.demoDraw.x1 >= 0 ? 9 : -9)}
                  y={demoPy + 4}
                  textAnchor={ch.demoDraw.x1 >= 0 ? 'start' : 'end'}
                  fill="var(--text-primary)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  ({(ch.demoDraw.x1 * 100).toFixed(2)}%, {(ch.demoDraw.x2 * 100).toFixed(2)}%)
                </text>
              )}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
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
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Asset 1 daily return X₁ (%)"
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
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)] opacity-75" />
          Simulated draws ({ch.points.length} pairs)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          2σ Cholesky contour ellipse
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--series-secondary)]" />
          Benchmark draw (Z₁ = 0.4, Z₂ = −1.2)
        </span>
      </div>
    </div>
  );
}

export function SimulationLabChart({
  params,
  computed,
  viewMode,
  height = 420,
}: VisualizerChartProps<SimulationLabParams, SimulationLabResult>) {
  const surfaceGrid = useOptionSurfaceGrid(
    computed.sanitized.strikePrice,
    computed.sanitized.riskFreeRate,
    computed.sanitized.horizonYears,
    computed.optionSurfaceGrid,
    viewMode === 'surface-3d',
    30,
  );

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={surfaceGrid}
        caption={`Drag to orbit · Scroll to zoom · Call value V₀(P₀, σ) at K = $${params.strikePrice.toFixed(0)}, r = ${(params.riskFreeRate * 100).toFixed(1)}%, T = ${params.horizonYears.toFixed(2)}y`}
        height={height}
      />
    );
  }

  if (computed.activeMode === 1) {
    return <VarHistogramView computed={computed} height={height} />;
  }

  if (computed.activeMode === 2) {
    const bs = computed.bootstrap;
    return (
      <PathFanView
        paths={bs.samplePaths}
        strikePrice={computed.sanitized.strikePrice}
        expectedTerminal={bs.expectedTerminal}
        meanTerminal={bs.meanTerminal}
        steps={bs.steps}
        terminalBins={bs.terminalBins}
        title="Bootstrap resampled asset price trajectories"
        highlightColor="var(--semantic-positive)"
        height={height}
        summaryItems={[
          { label: 'Bootstrap Call', value: `$${bs.bootstrapCall.toFixed(2)}` },
          { label: 'BSM Call', value: `$${bs.bsmCall.toFixed(2)}` },
          { label: 'Mean P_T', value: `$${bs.meanTerminal.toFixed(2)}` },
          { label: 'Pool', value: `${bs.samplePoolSize} days` },
        ]}
        legendTerminalLabel="Bootstrapped terminal price P_T ($)"
      />
    );
  }

  if (computed.activeMode === 3) {
    return <CholeskyScatterView computed={computed} height={height} />;
  }

  const mc = computed.monteCarlo;
  return (
    <PathFanView
      paths={mc.samplePaths}
      strikePrice={computed.sanitized.strikePrice}
      expectedTerminal={mc.expectedTerminal}
      meanTerminal={mc.meanTerminal}
      steps={mc.steps}
      terminalBins={mc.terminalBins}
      title="Risk-neutral Monte Carlo GBM price paths"
      highlightColor="var(--accent-primary)"
      height={height}
      summaryItems={[
        { label: 'MC Euro Call', value: `$${mc.europeanCall.toFixed(2)}` },
        { label: 'Asian Call', value: `$${mc.asianCall.toFixed(2)}` },
        { label: 'BSM', value: `$${mc.bsmCall.toFixed(2)}` },
        { label: 'SE', value: `±$${mc.stdError.toFixed(2)}` },
        { label: 'ITM', value: `${(mc.itmProbability * 100).toFixed(1)}%` },
      ]}
      legendTerminalLabel={`Terminal price P_T ($) across N = ${mc.numSimulations.toLocaleString()} simulated paths`}
    />
  );
}
