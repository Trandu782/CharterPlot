'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type { TwoAssetModel, TwoAssetParams } from '@/math/portfolio/two-asset-frontier';

export function TwoAssetCalChart({
  params,
  computed,
  height = 400,
}: VisualizerChartProps<TwoAssetParams, TwoAssetModel>) {
  const efficientPoints = computed.frontierPoints.filter((p) => p.isEfficient);
  const inefficientPoints = computed.frontierPoints.filter((p) => !p.isEfficient);

  const linearVolAtSelected =
    computed.selected.w1 * params.vol1 + computed.selected.w2 * params.vol2;

  return (
    <div>
      <PlotFrame
        title="Two-asset opportunity set, Capital Allocation Line and utility indifference curve"
        height={height}
        margin={{ top: 24, right: 24, bottom: 64, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, computed.maxPlotVol],
            range: [0, innerWidth],
            nice: true,
          });
          const yScale = scaleLinear<number>({
            domain: [computed.minPlotReturn, computed.maxPlotReturn],
            range: [innerHeight, 0],
            nice: true,
          });

          const selX = xScale(computed.selected.volatility);
          const selY = yScale(computed.selected.expectedReturn);
          const linX = xScale(linearVolAtSelected);

          const indVisible = computed.indifferencePoints.filter(
            (pt) => pt.expectedReturn <= computed.maxPlotReturn * 1.05,
          );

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

              {/* Reference straight line (rho = +1) */}
              <LinePath
                data={computed.linearPoints}
                x={(d) => xScale(d.volatility)}
                y={(d) => yScale(d.expectedReturn)}
                stroke="var(--text-muted)"
                strokeOpacity={0.45}
                strokeWidth={1.4}
                strokeDasharray="4,4"
              />

              {/* Diversification risk reduction horizontal span at selected w1 */}
              {computed.diversificationRiskReduction > 0.002 && (
                <g>
                  <line
                    x1={selX}
                    x2={linX}
                    y1={selY}
                    y2={selY}
                    stroke="var(--semantic-positive)"
                    strokeWidth={2}
                  />
                  <circle cx={linX} cy={selY} r={2.5} fill="var(--text-muted)" />
                </g>
              )}

              {/* Inefficient lower branch */}
              {inefficientPoints.length >= 2 && (
                <LinePath
                  data={inefficientPoints}
                  x={(d) => xScale(d.volatility)}
                  y={(d) => yScale(d.expectedReturn)}
                  stroke="var(--accent-primary)"
                  strokeOpacity={0.45}
                  strokeWidth={1.8}
                  strokeDasharray="3,3"
                />
              )}

              {/* Efficient frontier branch */}
              <LinePath
                data={efficientPoints}
                x={(d) => xScale(d.volatility)}
                y={(d) => yScale(d.expectedReturn)}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Capital Allocation Line (CAL) */}
              <LinePath
                data={computed.calPoints.filter(
                  (pt) => pt.expectedReturn <= computed.maxPlotReturn * 1.15,
                )}
                x={(d) => xScale(d.volatility)}
                y={(d) => yScale(d.expectedReturn)}
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />

              {/* Utility indifference curve U* */}
              <LinePath
                data={indVisible}
                x={(d) => xScale(d.volatility)}
                y={(d) => yScale(d.expectedReturn)}
                stroke="var(--text-primary)"
                strokeOpacity={0.55}
                strokeWidth={1.5}
                strokeDasharray="6,3"
              />

              {/* Individual assets 1 & 2 */}
              <circle
                cx={xScale(computed.asset1Point.volatility)}
                cy={yScale(computed.asset1Point.expectedReturn)}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--text-secondary)"
                strokeWidth={1.8}
              />
              <circle
                cx={xScale(computed.asset2Point.volatility)}
                cy={yScale(computed.asset2Point.expectedReturn)}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--text-secondary)"
                strokeWidth={1.8}
              />
              {!isCompact && (
                <>
                  <text
                    x={xScale(computed.asset1Point.volatility) + 8}
                    y={yScale(computed.asset1Point.expectedReturn) + 4}
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Asset 1
                  </text>
                  <text
                    x={xScale(computed.asset2Point.volatility) + 8}
                    y={yScale(computed.asset2Point.expectedReturn) + 12}
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Asset 2
                  </text>
                </>
              )}

              {/* Risk-free intercept */}
              <circle
                cx={xScale(0)}
                cy={yScale(params.riskFreeRate)}
                r={4}
                fill="var(--series-secondary)"
              />
              {!isCompact && (
                <text
                  x={xScale(0) + 8}
                  y={yScale(params.riskFreeRate) + 4}
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  R_f
                </text>
              )}

              {/* Minimum Variance Portfolio (MVP) */}
              <circle
                cx={xScale(computed.mvp.volatility)}
                cy={yScale(computed.mvp.expectedReturn)}
                r={5}
                fill="var(--bg-surface)"
                stroke="var(--accent-primary)"
                strokeWidth={2.2}
              />
              {!isCompact && (
                <text
                  x={
                    computed.mvp.volatility < 0.025
                      ? xScale(computed.mvp.volatility) + 10
                      : xScale(computed.mvp.volatility) - 8
                  }
                  y={yScale(computed.mvp.expectedReturn) + 16}
                  textAnchor={computed.mvp.volatility < 0.025 ? 'start' : 'end'}
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--accent-primary)"
                >
                  MVP
                </text>
              )}

              {/* Tangency Portfolio (P*) */}
              <circle
                cx={xScale(computed.tangency.volatility)}
                cy={yScale(computed.tangency.expectedReturn)}
                r={5.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />
              {!isCompact && (
                <text
                  x={xScale(computed.tangency.volatility) - 8}
                  y={yScale(computed.tangency.expectedReturn) - 10}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  P*
                </text>
              )}

              {/* Optimal Complete Portfolio (C*) */}
              <circle
                cx={xScale(computed.optimalComplete.volatility)}
                cy={yScale(computed.optimalComplete.expectedReturn)}
                r={5.5}
                fill="var(--text-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />
              {!isCompact && (
                <text
                  x={xScale(computed.optimalComplete.volatility)}
                  y={yScale(computed.optimalComplete.expectedReturn) - 12}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-primary)"
                >
                  C*
                </text>
              )}

              {/* Selected weight w1 marker */}
              <circle
                cx={selX}
                cy={selY}
                r={4.5}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />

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
                tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Portfolio volatility (σ)"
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

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Efficient frontier
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
          CAL (P* tangent)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--text-primary)]/60" />
          Indifference curve (U*)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--semantic-positive)]" />
          Selected w₁ &amp; risk saved
        </span>
      </div>
    </div>
  );
}
