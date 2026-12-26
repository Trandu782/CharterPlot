'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCallout,
  estimateCalloutHeight,
  estimateCalloutWidth,
  resolveCalloutPair,
  type CalloutPoint,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type { BondAnalytics, BondParams } from '@/math/fixed-income/bond-pricing';

export function BondConvexityChart({
  params,
  computed,
  height = 400,
}: VisualizerChartProps<BondParams, BondAnalytics>) {
  const points = computed.curvePoints;
  const xMin = points[0]?.ytm ?? 0;
  const xMax = points[points.length - 1]?.ytm ?? 0.1;

  const allY = points.flatMap((p) => [p.exactPrice, p.tangentPrice]);
  const rawMinY = Math.min(...allY);
  const rawMaxY = Math.max(...allY);
  const yPad = Math.max(4, (rawMaxY - rawMinY) * 0.12);
  const yMin = Math.max(0, rawMinY - yPad);
  const yMax = rawMaxY + yPad;

  // Build shaded gap region between y0 and shockedYtm
  const gapMinYtm = Math.min(params.ytm, computed.shockedYtm);
  const gapMaxYtm = Math.max(params.ytm, computed.shockedYtm);
  const gapPoints = points.filter(
    (p) => p.ytm >= gapMinYtm - 1e-6 && p.ytm <= gapMaxYtm + 1e-6,
  );
  const hasShock = Math.abs(params.yieldShockBps) > 0;

  return (
    <div>
      <PlotFrame
        title="Bond price-yield convexity curve with duration tangent"
        height={height}
        margin={{ top: 24, right: 24, bottom: 64, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const anchorX = xScale(params.ytm);
          const anchorY = yScale(computed.price);
          const shockX = xScale(computed.shockedYtm);
          const exactShockY = yScale(computed.exactShockedPrice);
          const tangentShockY = yScale(computed.durationOnlyPrice);

          const anchorLines = [
            {
              text: `y₀ ${(params.ytm * 100).toFixed(2)}%`,
              fill: 'var(--text-secondary)',
            },
          ];
          const shockLines = [
            {
              text: `Exact $${computed.exactShockedPrice.toFixed(2)}`,
              fill: 'var(--text-primary)',
            },
            {
              text: `+$${computed.convexityDollarGain.toFixed(2)} vs tangent`,
              fill: 'var(--semantic-positive)',
            },
          ];

          const curveSamples: CalloutPoint[] = points
            .filter((_, idx) => idx % 4 === 0)
            .map((p) => ({
              x: xScale(p.ytm),
              y: yScale(p.exactPrice),
            }));

          const avoidPoints: CalloutPoint[] = hasShock
            ? [
                { x: anchorX, y: anchorY },
                { x: shockX, y: exactShockY },
                { x: shockX, y: tangentShockY },
              ]
            : [{ x: anchorX, y: anchorY }];

          const { anchorBox, shockBox } = resolveCalloutPair({
            anchorTarget: { x: anchorX, y: anchorY },
            anchorSize: {
              width: estimateCalloutWidth(anchorLines.map((l) => l.text)),
              height: estimateCalloutHeight(anchorLines.length),
            },
            shockTarget: hasShock ? { x: shockX, y: exactShockY } : null,
            shockSize: hasShock
              ? {
                  width: estimateCalloutWidth(shockLines.map((l) => l.text)),
                  height: estimateCalloutHeight(shockLines.length),
                }
              : null,
            avoidPoints,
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

              {/* Shaded convexity gain wedge between exact curve and tangent line */}
              {gapPoints.length >= 2 && (
                <AreaClosed
                  data={gapPoints}
                  x={(d) => xScale(d.ytm)}
                  y0={(d) => yScale(d.tangentPrice)}
                  y1={(d) => yScale(d.exactPrice)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.14}
                />
              )}

              {/* Quadratic Dur + Convexity approximation */}
              <LinePath
                data={points}
                x={(d) => xScale(d.ytm)}
                y={(d) => yScale(d.quadraticPrice)}
                curve={curveMonotoneX}
                stroke="var(--semantic-positive)"
                strokeWidth={1.6}
                strokeDasharray="5,4"
              />

              {/* Linear Modified Duration tangent line */}
              <LinePath
                data={points}
                x={(d) => xScale(d.ytm)}
                y={(d) => yScale(d.tangentPrice)}
                stroke="var(--series-secondary)"
                strokeWidth={1.8}
              />

              {/* Exact price-yield curve (hero Prussian ink stroke) */}
              <LinePath
                data={points}
                x={(d) => xScale(d.ytm)}
                y={(d) => yScale(d.exactPrice)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Zero yield vertical marker when negative yields are in view */}
              {xMin < 0 && xMax > 0 && (
                <line
                  x1={xScale(0)}
                  x2={xScale(0)}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.35}
                  strokeWidth={1}
                />
              )}

              {/* Vertical guide at shocked YTM */}
              {hasShock && (
                <g>
                  <line
                    x1={shockX}
                    x2={shockX}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--border-strong)"
                    strokeDasharray="3,3"
                  />
                  {/* Highlighted convexity gap segment */}
                  <line
                    x1={shockX}
                    x2={shockX}
                    y1={exactShockY}
                    y2={tangentShockY}
                    stroke="var(--semantic-positive)"
                    strokeWidth={3}
                  />
                  <circle
                    cx={shockX}
                    cy={tangentShockY}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                  <circle
                    cx={shockX}
                    cy={exactShockY}
                    r={5}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                </g>
              )}

              {/* Anchor point (y0, PV0) */}
              <circle
                cx={anchorX}
                cy={anchorY}
                r={5.5}
                fill="var(--bg-surface)"
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Collision-free badge callouts rendered above curves and markers */}
              {!isCompact && (
                <>
                  <ChartCallout
                    box={anchorBox}
                    target={{ x: anchorX, y: anchorY }}
                    lines={anchorLines}
                  />
                  {hasShock && shockBox && (
                    <ChartCallout
                      box={shockBox}
                      target={{ x: shockX, y: exactShockY }}
                      lines={shockLines}
                    />
                  )}
                </>
              )}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Yield-to-maturity (YTM)"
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

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Exact full price
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
          Modified duration tangent
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Duration + convexity estimate
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]/20 border border-[var(--semantic-positive)]/40" />
          Convexity gain
        </span>
      </div>
    </div>
  );
}
