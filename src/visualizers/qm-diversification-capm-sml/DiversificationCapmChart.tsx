'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCallout,
  estimateCalloutHeight,
  estimateCalloutWidth,
  resolveCalloutPair,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  DiversificationCapmParams,
  DiversificationCapmResult,
} from '@/math/quant/diversification-capm';

export function DiversificationCapmChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<DiversificationCapmParams, DiversificationCapmResult>) {
  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.heatmap}
        xLabel="Number of equally-weighted assets (N) · Click any cell to jump"
        yLabel="Average pairwise correlation (ρ̄)"
        formatX={(x) => `${Math.round(x)}`}
        formatY={(y) => y.toFixed(2)}
        formatValue={(v) => `${(v * 100).toFixed(2)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(1)}%`}
        xShortLabel="N"
        yShortLabel="ρ̄"
        valuePrefix="σₚ "
        currentX={params.numAssets}
        currentY={params.avgCorr}
        footnote={`Asset vol σ = ${(computed.diversification.assetVol * 100).toFixed(1)}% · Floor approaches √ρ̄ · σ`}
        ariaLabel="Sensitivity heatmap of portfolio volatility across asset count and average correlation"
        height={height}
        onSelectPoint={(n, rho) =>
          onChangeParams({
            numAssets: Math.min(100, Math.max(1, Math.round(n))),
            avgCorr: Math.min(1, Math.max(0, Math.round(rho * 50) / 50)),
          })
        }
      />
    );
  }

  if (computed.workspaceMode === 1) {
    return <SmlCmlDualPanel computed={computed} height={height} />;
  }

  if (computed.workspaceMode === 2) {
    return <WeightDriftPanel computed={computed} height={height} />;
  }

  return <NAssetDecayPanel computed={computed} height={height} />;
}

function NAssetDecayPanel({
  computed,
  height,
}: {
  computed: DiversificationCapmResult;
  height: number;
}) {
  const { diversification } = computed;
  const curve = diversification.decayCurve;
  const yMax = Math.max(0.05, diversification.assetVol * 1.12);

  return (
    <div>
      <PlotFrame
        title="Equally-weighted N-asset portfolio volatility decay"
        height={height}
        margin={{ top: 24, right: 24, bottom: 56, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [1, 100],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const curX = xScale(diversification.numAssets);
          const curY = yScale(diversification.portfolioVol);
          const floorY = yScale(diversification.systematicVol);

          const anchorLines = [
            {
              text: `N = ${diversification.numAssets}: σₚ ${(diversification.portfolioVol * 100).toFixed(2)}%`,
              fill: 'var(--text-primary)',
            },
            {
              text: `Unsyst. +${(diversification.unsystematicVol * 100).toFixed(2)}%`,
              fill: 'var(--semantic-positive)',
            },
          ];

          const floorLines = [
            {
              text: `Floor σ∞ ${(diversification.systematicVol * 100).toFixed(2)}%`,
              fill: 'var(--text-secondary)',
            },
          ];

          const { anchorBox, shockBox } = resolveCalloutPair({
            anchorTarget: { x: curX, y: curY },
            anchorSize: {
              width: estimateCalloutWidth(anchorLines.map((l) => l.text)),
              height: estimateCalloutHeight(anchorLines.length),
            },
            shockTarget: { x: xScale(85), y: floorY },
            shockSize: {
              width: estimateCalloutWidth(floorLines.map((l) => l.text)),
              height: estimateCalloutHeight(floorLines.length),
            },
            avoidPoints: [
              { x: curX, y: curY },
              { x: curX, y: floorY },
            ],
            curveSamples: curve
              .filter((_, idx) => idx % 5 === 0)
              .map((p) => ({ x: xScale(p.n), y: yScale(p.portfolioVol) })),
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

              {/* Shaded unsystematic risk band above systematic floor */}
              <AreaClosed
                data={curve}
                x={(d) => xScale(d.n)}
                y0={() => floorY}
                y1={(d) => yScale(d.portfolioVol)}
                yScale={yScale}
                curve={curveMonotoneX}
                fill="var(--semantic-positive)"
                fillOpacity={0.14}
              />

              {/* Asymptotic systematic risk floor */}
              <line
                x1={0}
                x2={innerWidth}
                y1={floorY}
                y2={floorY}
                stroke="var(--series-secondary)"
                strokeWidth={1.8}
                strokeDasharray="6,4"
              />

              {/* Total portfolio volatility decay curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.n)}
                y={(d) => yScale(d.portfolioVol)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Current N marker */}
              <line
                x1={curX}
                x2={curX}
                y1={curY}
                y2={floorY}
                stroke="var(--semantic-positive)"
                strokeWidth={2.5}
              />
              <line
                x1={curX}
                x2={curX}
                y1={floorY}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeDasharray="3,3"
              />
              <circle
                cx={curX}
                cy={curY}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />
              <circle
                cx={curX}
                cy={floorY}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />

              {!isCompact && (
                <>
                  <ChartCallout
                    box={anchorBox}
                    target={{ x: curX, y: curY }}
                    lines={anchorLines}
                  />
                  {shockBox && (
                    <ChartCallout
                      box={shockBox}
                      target={{ x: xScale(85), y: floorY }}
                      lines={floorLines}
                    />
                  )}
                </>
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
                tickFormat={(v) => `${Math.round(Number(v))}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Number of equally-weighted assets (N)"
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
          Total portfolio volatility (σₚ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Systematic risk floor (σ∞ = √ρ̄ · σ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/20" />
          Diversifiable unsystematic risk
        </span>
      </div>
    </div>
  );
}

function SmlCmlDualPanel({
  computed,
  height,
}: {
  computed: DiversificationCapmResult;
  height: number;
}) {
  const { capm } = computed;
  const panelHeight = Math.max(290, height - 24);
  const alphaPositive = capm.alpha >= 0;
  const alphaColor = alphaPositive
    ? 'var(--semantic-positive)'
    : 'var(--semantic-negative)';

  const smlBetaMin = capm.smlPoints[0]?.beta ?? -0.5;
  const smlBetaMax = capm.smlPoints[capm.smlPoints.length - 1]?.beta ?? 2.2;
  const smlReturns = [
    ...capm.smlPoints.map((p) => p.expectedReturn),
    capm.forecastReturn,
    capm.capmReturn,
    0,
  ];
  const smlYMin = Math.min(0, Math.min(...smlReturns) - 0.015);
  const smlYMax = Math.max(...smlReturns) + 0.025;

  const cmlMaxSigma = capm.cmlPoints[capm.cmlPoints.length - 1]?.sigma ?? 0.35;
  const cmlYMin = 0;
  const cmlYMax = Math.max(
    capm.cmlReturn(cmlMaxSigma),
    capm.forecastReturn,
    capm.capmReturn,
    capm.marketReturn,
  ) * 1.15;

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Security Market Line (SML) */}
        <PlotFrame
          title="Security Market Line (SML) and Jensen's alpha"
          height={panelHeight}
          margin={{ top: 20, right: 18, bottom: 54, left: 54 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [smlBetaMin, smlBetaMax],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [smlYMin, smlYMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const bx = xScale(capm.beta);
            const capmY = yScale(capm.capmReturn);
            const forecastY = yScale(capm.forecastReturn);
            const mktX = xScale(1);
            const mktY = yScale(capm.marketReturn);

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

                {/* SML line */}
                <LinePath
                  data={capm.smlPoints}
                  x={(d) => xScale(d.beta)}
                  y={(d) => yScale(d.expectedReturn)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />

                {/* Alpha vertical pin */}
                <line
                  x1={bx}
                  x2={bx}
                  y1={capmY}
                  y2={forecastY}
                  stroke={alphaColor}
                  strokeWidth={2.5}
                />

                {/* Market portfolio marker (beta = 1) */}
                <circle
                  cx={mktX}
                  cy={mktY}
                  r={4.5}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />
                <text
                  x={mktX + 7}
                  y={mktY + 4}
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-secondary)"
                >
                  M
                </text>

                {/* Required CAPM point */}
                <circle
                  cx={bx}
                  cy={capmY}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth={2}
                />

                {/* Forecasted asset pin */}
                <circle
                  cx={bx}
                  cy={forecastY}
                  r={5.5}
                  fill={alphaColor}
                  stroke="var(--bg-surface)"
                  strokeWidth={1.8}
                />
                {!isCompact && (
                  <text
                    x={bx + (capm.beta > (smlBetaMin + smlBetaMax) * 0.65 ? -8 : 8)}
                    y={forecastY - 7}
                    textAnchor={
                      capm.beta > (smlBetaMin + smlBetaMax) * 0.65 ? 'end' : 'start'
                    }
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fill={alphaColor}
                  >
                    α {capm.alpha >= 0 ? '+' : ''}
                    {(capm.alpha * 100).toFixed(2)}%
                  </text>
                )}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />
                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => Number(v).toFixed(1)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Systematic beta (βᵢ)"
                  labelOffset={26}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11.5,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            );
          }}
        </PlotFrame>

        {/* Capital Market Line (CML) */}
        <PlotFrame
          title="Capital Market Line (CML) vs. individual security"
          height={panelHeight}
          margin={{ top: 20, right: 18, bottom: 54, left: 54 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [0, cmlMaxSigma],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [cmlYMin, cmlYMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const mktX = xScale(capm.marketVol);
            const mktY = yScale(capm.marketReturn);
            const secX = xScale(capm.securityVol);
            const secY = yScale(capm.capmReturn);
            const cmlAtSecY = yScale(capm.cmlReturnAtSecurityVol);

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

                {/* CML line */}
                <LinePath
                  data={capm.cmlPoints}
                  x={(d) => xScale(d.sigma)}
                  y={(d) => yScale(d.expectedReturn)}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.4}
                />

                {/* Gap between CML and single security due to unsystematic risk */}
                <line
                  x1={secX}
                  x2={secX}
                  y1={cmlAtSecY}
                  y2={secY}
                  stroke="var(--text-muted)"
                  strokeDasharray="3,3"
                  strokeWidth={1.5}
                />

                {/* Market portfolio marker */}
                <circle
                  cx={mktX}
                  cy={mktY}
                  r={5}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />
                <text
                  x={mktX + 7}
                  y={mktY + 4}
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-secondary)"
                >
                  M ({capm.marketSharpe.toFixed(2)})
                </text>

                {/* Single security at (sigma_i, CAPM E[r_i]) */}
                <circle
                  cx={secX}
                  cy={secY}
                  r={5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.8}
                />
                {!isCompact && (
                  <text
                    x={secX}
                    y={Math.min(innerHeight - 6, secY + 16)}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-secondary)"
                  >
                    i (ρ {capm.assetMarketCorr.toFixed(2)})
                  </text>
                )}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />
                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Total volatility (σₚ)"
                  labelOffset={26}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11.5,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            );
          }}
        </PlotFrame>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Security Market Line (SML)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--series-secondary)]" />
          Capital Market Line (slope = Sharpe {capm.marketSharpe.toFixed(2)})
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: alphaColor }}
          />
          Forecasted security (α = {capm.alpha >= 0 ? '+' : ''}
          {(capm.alpha * 100).toFixed(2)}%)
        </span>
      </div>
    </div>
  );
}

function WeightDriftPanel({
  computed,
  height,
}: {
  computed: DiversificationCapmResult;
  height: number;
}) {
  const { drift } = computed;
  const snapshots = drift.snapshots;

  return (
    <div>
      {/* Compact multi-period return summary strip */}
      <div className="mb-3 grid grid-cols-3 gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5 text-[12px]">
        <div>
          <div className="text-[var(--text-muted)]">Cumulative return</div>
          <div className="font-mono-num text-[14px] font-medium text-[var(--text-primary)]">
            {(drift.cumulativeReturn * 100).toFixed(2)}%
          </div>
        </div>
        <div>
          <div className="text-[var(--text-muted)]">Geometric mean</div>
          <div className="font-mono-num text-[14px] font-medium text-[var(--text-primary)]">
            {(drift.geometricMean * 100).toFixed(2)}%
          </div>
        </div>
        <div>
          <div className="text-[var(--text-muted)]">Arithmetic mean</div>
          <div className="font-mono-num text-[14px] font-medium text-[var(--text-primary)]">
            {(drift.arithmeticMean * 100).toFixed(2)}%
          </div>
        </div>
      </div>

      <PlotFrame
        title="Multi-period buy-and-hold portfolio weight drift"
        height={Math.max(270, height - 72)}
        margin={{ top: 24, right: 20, bottom: 56, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: snapshots.map((s) => s.label),
            range: [0, innerWidth],
            padding: 0.34,
          });
          const yScale = scaleLinear<number>({
            domain: [0, 1],
            range: [innerHeight, 0],
          });

          const fiftyY = yScale(0.5);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={5}
              />

              {/* Stacked Asset A (bottom) + Asset B (top) bars */}
              {snapshots.map((snap) => {
                const bx = xScale(snap.label) ?? 0;
                const bw = xScale.bandwidth();
                const wA = snap.weightsAfter[0] ?? 0;
                const wB = snap.weightsAfter[1] ?? 0;

                const aTop = yScale(wA);
                const aHeight = Math.max(0, innerHeight - aTop);
                const bTop = yScale(Math.min(1, wA + wB));
                const bHeight = Math.max(0, aTop - bTop);

                return (
                  <g key={snap.period}>
                    <rect
                      x={bx}
                      y={aTop}
                      width={bw}
                      height={aHeight}
                      fill="var(--accent-primary)"
                      fillOpacity={0.88}
                    />
                    <rect
                      x={bx}
                      y={bTop}
                      width={bw}
                      height={bHeight}
                      rx={3}
                      fill="var(--series-secondary)"
                      fillOpacity={0.88}
                    />
                    {!isCompact && (
                      <>
                        <text
                          x={bx + bw / 2}
                          y={aTop + aHeight / 2 + 4}
                          textAnchor="middle"
                          fontSize={11}
                          fontFamily="var(--font-mono)"
                          fill="var(--bg-surface)"
                        >
                          {(wA * 100).toFixed(2)}%
                        </text>
                        <text
                          x={bx + bw / 2}
                          y={bTop + bHeight / 2 + 4}
                          textAnchor="middle"
                          fontSize={11}
                          fontFamily="var(--font-mono)"
                          fill="var(--bg-surface)"
                        >
                          {(wB * 100).toFixed(2)}%
                        </text>
                      </>
                    )}
                    {snap.period > 0 && (
                      <text
                        x={bx + bw / 2}
                        y={Math.max(12, bTop - 8)}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-secondary)"
                      >
                        rₚ {snap.portfolioReturn >= 0 ? '+' : ''}
                        {(snap.portfolioReturn * 100).toFixed(2)}%
                      </text>
                    )}
                  </g>
                );
              })}

              {/* 50/50 reference dashed line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={fiftyY}
                y2={fiftyY}
                stroke="var(--border-strong)"
                strokeDasharray="4,3"
              />

              <AxisLeft
                scale={yScale}
                numTicks={5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Math.round(Number(v) * 100)}%`}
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
                label="Buy-and-hold portfolio snapshot (no rebalancing · Example 2)"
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
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Asset A weight (returns: +20%, -10%, +25%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Asset B weight (returns: +5%, +15%, -5%)
        </span>
      </div>
    </div>
  );
}
