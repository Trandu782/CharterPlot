'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  computeRepoMarginGrid,
  type RepoMarginAnalytics,
  type RepoMarginParams,
} from '@/math/fixed-income/repo-margin-mechanics';

function formatSignedMillions(value: number): string {
  const sign = value > 0.0005 ? '+' : value < -0.0005 ? '-' : '';
  return `${sign}$${Math.abs(value).toFixed(2)}M`;
}

export function RepoMarginMechanicsChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<RepoMarginParams, RepoMarginAnalytics>) {
  const heatmapGrid = useMemo(
    () => (viewMode === 'heatmap-2d' ? computeRepoMarginGrid(params, 41, 41) : null),
    [viewMode, params],
  );

  if (viewMode === 'heatmap-2d' && heatmapGrid) {
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Collateral price (% of par)"
        yLabel="Required initial margin (%)"
        xShortLabel="Pₜ"
        yShortLabel="IM"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${(y * 100).toFixed(1)}%`}
        formatValue={(v) => formatSignedMillions(v)}
        formatLegendValue={(v) => `${v >= 0 ? '+' : '-'}$${Math.abs(v).toFixed(1)}M`}
        currentX={params.collateralPriceRatio}
        currentY={params.initialMargin}
        ariaLabel="Variation margin heatmap across collateral price percent and required initial margin"
        footnote="Fixed cash loan balance (Purchase Price_t); positive = margin call, negative = release"
        onSelectPoint={(x, y) =>
          onChangeParams({
            collateralPriceRatio: Number(x.toFixed(3)),
            initialMargin: Number(y.toFixed(3)),
          })
        }
        height={height}
      />
    );
  }

  const isReverseMode = computed.mode === 1;
  const points = computed.curvePoints;
  const xMin = points[0]?.collateralPriceRatio ?? 0.85;
  const xMax = points[points.length - 1]?.collateralPriceRatio ?? 1.15;

  const yValues = points.map((p) =>
    isReverseMode ? p.reverseRepoProfitM : p.variationMarginM,
  );
  const rawMinY = Math.min(0, ...yValues);
  const rawMaxY = Math.max(0, ...yValues);
  const yPad = Math.max(1.5, (rawMaxY - rawMinY) * 0.14);
  const yMin = rawMinY - yPad;
  const yMax = rawMaxY + yPad;

  const breakevenX = isReverseMode
    ? computed.breakevenShortPriceRatio
    : computed.breakevenCollateralRatio;

  const positiveZone = points.filter((p) =>
    isReverseMode ? p.reverseRepoProfitM >= 0 : p.variationMarginM >= 0,
  );
  const negativeZone = points.filter((p) =>
    isReverseMode ? p.reverseRepoProfitM <= 0 : p.variationMarginM <= 0,
  );

  // Append exact zero-crossing anchor so shaded polygons meet cleanly at the axis
  const zeroPoint = {
    collateralPriceRatio: breakevenX,
    variationMargin: 0,
    variationMarginM: 0,
    reverseRepoProfit: 0,
    reverseRepoProfitM: 0,
  };
  const posAreaData =
    breakevenX >= xMin && breakevenX <= xMax
      ? [...positiveZone, zeroPoint].sort(
          (a, b) => a.collateralPriceRatio - b.collateralPriceRatio,
        )
      : positiveZone;
  const negAreaData =
    breakevenX >= xMin && breakevenX <= xMax
      ? [zeroPoint, ...negativeZone].sort(
          (a, b) => a.collateralPriceRatio - b.collateralPriceRatio,
        )
      : negativeZone;

  const activeYVal = isReverseMode
    ? computed.reverseRepoProfitM
    : computed.variationMarginM;

  return (
    <div>
      <PlotFrame
        title={
          isReverseMode
            ? 'Reverse-repo short-sale profit versus ending bond price'
            : 'Variation margin versus mark-to-market collateral price'
        }
        height={height}
        margin={{ top: 24, right: 24, bottom: 64, left: 66 }}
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

          const zeroY = yScale(0);
          const activePxX = xScale(computed.collateralPriceRatio);
          const activePxY = yScale(activeYVal);
          const breakPxX = xScale(breakevenX);
          const showBreakeven = breakevenX >= xMin && breakevenX <= xMax;

          const requests: CalloutRequest[] = [
            {
              id: 'active-point',
              target: { x: activePxX, y: activePxY },
              priority: 2,
              preferredPlacements: ['top-right', 'bottom-left', 'top-left', 'bottom-right'],
              lines: isReverseMode
                ? [
                    {
                      text: `Buyback ${(computed.collateralPriceRatio * 100).toFixed(1)}% par`,
                      fill: 'var(--text-secondary)',
                    },
                    {
                      text: `P&L ${formatSignedMillions(computed.reverseRepoProfitM)}`,
                      fill:
                        computed.reverseRepoProfitM >= 0
                          ? 'var(--semantic-positive)'
                          : 'var(--semantic-negative)',
                    },
                  ]
                : [
                    {
                      text: `VM ${formatSignedMillions(computed.variationMarginM)}`,
                      fill:
                        computed.marginStatus === 'call'
                          ? 'var(--semantic-negative)'
                          : computed.marginStatus === 'release'
                            ? 'var(--semantic-positive)'
                            : 'var(--text-primary)',
                    },
                    {
                      text:
                        computed.marginStatus === 'call'
                          ? `Call ~$${computed.collateralActionFaceValueM.toFixed(2)}M face`
                          : computed.marginStatus === 'release'
                            ? `Release ~$${computed.collateralActionFaceValueM.toFixed(2)}M face`
                            : 'At margin target',
                      fill: 'var(--text-secondary)',
                    },
                  ],
            },
          ];

          if (showBreakeven) {
            requests.push({
              id: 'breakeven',
              target: { x: breakPxX, y: zeroY },
              priority: 1,
              preferredPlacements: ['above', 'below', 'top-left', 'bottom-right'],
              lines: [
                {
                  text: `Breakeven ${(breakevenX * 100).toFixed(2)}%`,
                  fill: 'var(--text-primary)',
                },
              ],
            });
          }

          const avoidPoints: CalloutPoint[] = showBreakeven
            ? [
                { x: activePxX, y: activePxY },
                { x: breakPxX, y: zeroY },
              ]
            : [{ x: activePxX, y: activePxY }];

          const curveSamples: CalloutPoint[] = points
            .filter((_, idx) => idx % 4 === 0)
            .map((p) => ({
              x: xScale(p.collateralPriceRatio),
              y: yScale(isReverseMode ? p.reverseRepoProfitM : p.variationMarginM),
            }));

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
          });

          // Financing repo: VM > 0 is Margin Call (negative tone), VM < 0 is Release (positive tone)
          // Reverse-repo: Profit > 0 is positive tone, Profit < 0 is negative tone
          const posZoneColor = isReverseMode
            ? 'var(--semantic-positive)'
            : 'var(--semantic-negative)';
          const negZoneColor = isReverseMode
            ? 'var(--semantic-negative)'
            : 'var(--semantic-positive)';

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

              {/* Shaded regime zones above and below zero */}
              {posAreaData.length >= 2 && (
                <AreaClosed
                  data={posAreaData}
                  x={(d) => xScale(d.collateralPriceRatio)}
                  y0={() => zeroY}
                  y1={(d) =>
                    yScale(isReverseMode ? d.reverseRepoProfitM : d.variationMarginM)
                  }
                  yScale={yScale}
                  fill={posZoneColor}
                  fillOpacity={0.14}
                />
              )}
              {negAreaData.length >= 2 && (
                <AreaClosed
                  data={negAreaData}
                  x={(d) => xScale(d.collateralPriceRatio)}
                  y0={() => zeroY}
                  y1={(d) =>
                    yScale(isReverseMode ? d.reverseRepoProfitM : d.variationMarginM)
                  }
                  yScale={yScale}
                  fill={negZoneColor}
                  fillOpacity={0.14}
                />
              )}

              {/* Zero reference line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1.25}
              />

              {/* Primary linear schedule */}
              <LinePath
                data={points}
                x={(d) => xScale(d.collateralPriceRatio)}
                y={(d) =>
                  yScale(isReverseMode ? d.reverseRepoProfitM : d.variationMarginM)
                }
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Vertical guide at current mark-to-market price */}
              <line
                x1={activePxX}
                x2={activePxX}
                y1={zeroY}
                y2={activePxY}
                stroke={
                  isReverseMode
                    ? computed.reverseRepoProfitM >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)'
                    : computed.marginStatus === 'call'
                      ? 'var(--semantic-negative)'
                      : 'var(--semantic-positive)'
                }
                strokeWidth={2.5}
              />

              {/* Breakeven marker */}
              {showBreakeven && (
                <circle
                  cx={breakPxX}
                  cy={zeroY}
                  r={4.5}
                  fill="var(--bg-surface)"
                  stroke="var(--border-strong)"
                  strokeWidth={2}
                />
              )}

              {/* Active point marker */}
              <circle
                cx={activePxX}
                cy={activePxY}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => {
                  const n = Number(v);
                  const sign = n < -0.001 ? '-' : '';
                  return `${sign}$${Math.abs(n).toFixed(0)}M`;
                }}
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
                label={
                  isReverseMode
                    ? 'Ending bond buyback price (% of par)'
                    : 'Mark-to-market collateral price (% of par)'
                }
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
          {isReverseMode ? 'Short-sale profit ($M)' : 'Variation margin ($M)'}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-negative)]/40 bg-[var(--semantic-negative)]/20" />
          {isReverseMode ? 'Short-sale loss' : 'Margin call (VM > 0)'}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/20" />
          {isReverseMode ? 'Short-sale gain' : 'Collateral release (VM < 0)'}
        </span>
      </div>
    </div>
  );
}
