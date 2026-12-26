'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
} from '@/components/charts/ChartCallout';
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

          const asset1Pt: CalloutPoint = {
            x: xScale(computed.asset1Point.volatility),
            y: yScale(computed.asset1Point.expectedReturn),
          };
          const asset2Pt: CalloutPoint = {
            x: xScale(computed.asset2Point.volatility),
            y: yScale(computed.asset2Point.expectedReturn),
          };
          const rfPt: CalloutPoint = {
            x: xScale(0),
            y: yScale(params.riskFreeRate),
          };
          const mvpPt: CalloutPoint = {
            x: xScale(computed.mvp.volatility),
            y: yScale(computed.mvp.expectedReturn),
          };
          const tangencyPt: CalloutPoint = {
            x: xScale(computed.tangency.volatility),
            y: yScale(computed.tangency.expectedReturn),
          };
          const optimalPt: CalloutPoint = {
            x: xScale(computed.optimalComplete.volatility),
            y: yScale(computed.optimalComplete.expectedReturn),
          };

          const indVisible = computed.indifferencePoints.filter(
            (pt) => pt.expectedReturn <= computed.maxPlotReturn * 1.05,
          );
          const calVisible = computed.calPoints.filter(
            (pt) => pt.expectedReturn <= computed.maxPlotReturn * 1.15,
          );

          const curveSamples: CalloutPoint[] = [
            ...efficientPoints
              .filter((_, i) => i % 4 === 0)
              .map((p) => ({ x: xScale(p.volatility), y: yScale(p.expectedReturn) })),
            ...calVisible
              .filter((_, i) => i % 4 === 0)
              .map((p) => ({ x: xScale(p.volatility), y: yScale(p.expectedReturn) })),
          ];

          const avoidPoints: CalloutPoint[] = [
            asset1Pt,
            asset2Pt,
            rfPt,
            mvpPt,
            tangencyPt,
            optimalPt,
            { x: selX, y: selY },
          ];

          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'optimal',
                target: optimalPt,
                lines: [{ text: 'C*', fill: 'var(--text-primary)' }],
                preferredPlacements: ['above', 'top-left', 'top-right', 'below'],
                priority: 6,
                padX: 7,
                padY: 3,
                lineHeight: 13,
                gapX: 12,
                gapY: 12,
              },
              {
                id: 'tangency',
                target: tangencyPt,
                lines: [{ text: 'P*', fill: 'var(--series-secondary)' }],
                preferredPlacements: ['top-left', 'above', 'bottom-right', 'top-right'],
                priority: 5,
                padX: 7,
                padY: 3,
                lineHeight: 13,
                gapX: 12,
                gapY: 12,
              },
              {
                id: 'mvp',
                target: mvpPt,
                lines: [{ text: 'MVP', fill: 'var(--accent-primary)' }],
                preferredPlacements:
                  computed.mvp.volatility < 0.025
                    ? ['right', 'top-right', 'bottom-right']
                    : ['left', 'bottom-left', 'top-left'],
                priority: 4,
                padX: 7,
                padY: 3,
                lineHeight: 13,
                gapX: 12,
                gapY: 12,
              },
              {
                id: 'rf',
                target: rfPt,
                lines: [{ text: 'R_f', fill: 'var(--series-secondary)' }],
                preferredPlacements: ['right', 'top-right', 'bottom-right'],
                priority: 3,
                padX: 7,
                padY: 3,
                lineHeight: 13,
                gapX: 12,
                gapY: 10,
              },
              {
                id: 'asset-1',
                target: asset1Pt,
                lines: [{ text: 'Asset 1', fill: 'var(--text-secondary)' }],
                preferredPlacements: ['right', 'top-right', 'bottom-right', 'left'],
                priority: 2,
                padX: 7,
                padY: 3,
                lineHeight: 13,
                gapX: 12,
                gapY: 10,
              },
              {
                id: 'asset-2',
                target: asset2Pt,
                lines: [{ text: 'Asset 2', fill: 'var(--text-secondary)' }],
                preferredPlacements: ['bottom-right', 'right', 'below', 'bottom-left'],
                priority: 1,
                padX: 7,
                padY: 3,
                lineHeight: 13,
                gapX: 12,
                gapY: 10,
              },
            ],
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
            boxMargin: 6,
            edgePad: 8,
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
                data={calVisible}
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
                cx={asset1Pt.x}
                cy={asset1Pt.y}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--text-secondary)"
                strokeWidth={1.8}
              />
              <circle
                cx={asset2Pt.x}
                cy={asset2Pt.y}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--text-secondary)"
                strokeWidth={1.8}
              />

              {/* Risk-free intercept */}
              <circle
                cx={rfPt.x}
                cy={rfPt.y}
                r={4}
                fill="var(--series-secondary)"
              />

              {/* Minimum Variance Portfolio (MVP) */}
              <circle
                cx={mvpPt.x}
                cy={mvpPt.y}
                r={5}
                fill="var(--bg-surface)"
                stroke="var(--accent-primary)"
                strokeWidth={2.2}
              />

              {/* Tangency Portfolio (P*) */}
              <circle
                cx={tangencyPt.x}
                cy={tangencyPt.y}
                r={5.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />

              {/* Optimal Complete Portfolio (C*) */}
              <circle
                cx={optimalPt.x}
                cy={optimalPt.y}
                r={5.5}
                fill="var(--text-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />

              {/* Selected weight w1 marker */}
              <circle
                cx={selX}
                cy={selY}
                r={4.5}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />

              {/* Collision-free badge callouts rendered above curves and markers */}
              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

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
