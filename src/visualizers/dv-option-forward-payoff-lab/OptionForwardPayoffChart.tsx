'use client';

import React from 'react';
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
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  MODE_COVERED_CALL,
  MODE_VS_FORWARD,
  type OptionForwardPayoffParams,
  type OptionForwardPayoffResult,
} from '@/math/derivatives/option-forward-payoff';

function formatCurrencyShort(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1000) return `${sign}$${abs.toFixed(0)}`;
  return `${sign}$${abs.toFixed(abs % 1 === 0 ? 0 : 2)}`;
}

export function OptionForwardPayoffChart({
  computed,
  height = 400,
}: VisualizerChartProps<OptionForwardPayoffParams, OptionForwardPayoffResult>) {
  const { curvePoints, xMin, xMax, mode, strikePrice, spotAtMaturity, breakevenPrice } =
    computed;

  const isVsForward = mode === MODE_VS_FORWARD;
  const isCovered = mode === MODE_COVERED_CALL;

  // Gather visible series values to compute clean y-domain
  const yValues: number[] = [0];
  for (const pt of curvePoints) {
    yValues.push(pt.profit);
    if (!isCovered) {
      yValues.push(pt.payoff);
    }
    if (isVsForward) {
      yValues.push(pt.forwardProfit);
    }
    if (isCovered) {
      yValues.push(pt.stockPnl, pt.shortCallProfit);
    }
  }

  const rawYMin = Math.min(...yValues);
  const rawYMax = Math.max(...yValues);
  const span = Math.max(20, rawYMax - rawYMin);
  const yMin = rawYMin - span * 0.14;
  const yMax = rawYMax + span * 0.16;

  // Split curve points into profit >= 0 and loss <= 0 bands for subtle shading
  const zeroLineValue = 0;

  return (
    <div>
      <PlotFrame
        title="Expiration payoff and net profit diagram"
        height={height}
        margin={{ top: 24, right: 26, bottom: 64, left: 66 }}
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

          const zeroY = yScale(zeroLineValue);
          const strikeX = xScale(strikePrice);
          const probeX = xScale(spotAtMaturity);
          const probeProfitY = yScale(computed.profitPerUnit);
          const beX = xScale(breakevenPrice);
          const showBe = breakevenPrice >= xMin && breakevenPrice <= xMax;

          const strikePt = curvePoints.find(
            (p) => Math.abs(p.spot - strikePrice) < 1e-3,
          );
          const strikeProfitY = yScale(strikePt ? strikePt.profit : 0);

          const crossX =
            computed.crossoverPrice !== null ? xScale(computed.crossoverPrice) : null;
          const crossY =
            computed.crossoverProfitPerUnit !== null
              ? yScale(computed.crossoverProfitPerUnit)
              : null;

          // Build collision-free callouts
          const curveSamples: CalloutPoint[] = curvePoints
            .filter((_, i) => i % 4 === 0)
            .map((p) => ({ x: xScale(p.spot), y: yScale(p.profit) }));

          const requests: CalloutRequest[] = [];
          const avoidPoints: CalloutPoint[] = [
            { x: probeX, y: probeProfitY },
            { x: strikeX, y: strikeProfitY },
          ];

          if (showBe) {
            avoidPoints.push({ x: beX, y: zeroY });
            requests.push({
              id: 'breakeven',
              target: { x: beX, y: zeroY },
              lines: [
                {
                  text: `BE ${formatCurrencyShort(breakevenPrice)}`,
                  fill: 'var(--text-primary)',
                },
              ],
              preferredPlacements: ['above', 'top-left', 'below'],
              priority: 2,
            });
          }

          requests.push({
            id: 'probe',
            target: { x: probeX, y: probeProfitY },
            lines: [
              {
                text: `S_T ${formatCurrencyShort(spotAtMaturity)}`,
                fill: 'var(--text-secondary)',
              },
              {
                text: `Profit ${formatCurrencyShort(computed.profitPerUnit)}`,
                fill:
                  computed.profitPerUnit >= 0
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)',
              },
            ],
            preferredPlacements: ['top-right', 'top-left', 'bottom-right', 'bottom-left'],
            priority: 3,
          });

          if (isVsForward && crossX !== null && crossY !== null && computed.crossoverPrice !== null) {
            avoidPoints.push({ x: crossX, y: crossY });
            requests.push({
              id: 'crossover',
              target: { x: crossX, y: crossY },
              lines: [
                {
                  text: `Cross ${formatCurrencyShort(computed.crossoverPrice)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['bottom-left', 'below', 'bottom-right'],
              priority: 1,
            });
          } else if (strikeX >= 0 && strikeX <= innerWidth) {
            requests.push({
              id: 'strike',
              target: { x: strikeX, y: strikeProfitY },
              lines: [
                {
                  text: `X ${formatCurrencyShort(strikePrice)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['below', 'bottom-right', 'bottom-left'],
              priority: 1,
            });
          }

          const callouts = resolveCalloutLayout({
            requests,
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

              {/* Subtle shaded profit (above zero) and loss (below zero) regions */}
              <AreaClosed
                data={curvePoints}
                x={(d) => xScale(d.spot)}
                y0={() => zeroY}
                y1={(d) => yScale(Math.max(0, d.profit))}
                yScale={yScale}
                fill="var(--semantic-positive)"
                fillOpacity={0.11}
              />
              <AreaClosed
                data={curvePoints}
                x={(d) => xScale(d.spot)}
                y0={() => zeroY}
                y1={(d) => yScale(Math.min(0, d.profit))}
                yScale={yScale}
                fill="var(--semantic-negative)"
                fillOpacity={0.09}
              />

              {/* Zero profit/loss axis line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />

              {/* Vertical strike price guide */}
              {strikeX >= 0 && strikeX <= innerWidth && (
                <line
                  x1={strikeX}
                  x2={strikeX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.3}
                  strokeDasharray="3,4"
                />
              )}

              {/* Mode-specific overlay lines */}
              {isVsForward && (
                <LinePath
                  data={curvePoints}
                  x={(d) => xScale(d.spot)}
                  y={(d) => yScale(d.forwardProfit)}
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />
              )}

              {isCovered && (
                <>
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.spot)}
                    y={(d) => yScale(d.stockPnl)}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.7}
                    strokeDasharray="6,4"
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.spot)}
                    y={(d) => yScale(d.shortCallProfit)}
                    stroke="var(--text-muted)"
                    strokeWidth={1.6}
                    strokeDasharray="2,3"
                  />
                </>
              )}

              {/* Dashed Payoff curve (for single option and vs-forward modes) */}
              {!isCovered && (
                <LinePath
                  data={curvePoints}
                  x={(d) => xScale(d.spot)}
                  y={(d) => yScale(d.payoff)}
                  stroke="var(--text-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="5,4"
                />
              )}

              {/* Solid Net Profit curve (primary ink) */}
              <LinePath
                data={curvePoints}
                x={(d) => xScale(d.spot)}
                y={(d) => yScale(d.profit)}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Active S_T probe guide */}
              <line
                x1={probeX}
                x2={probeX}
                y1={zeroY}
                y2={probeProfitY}
                stroke={
                  computed.profitPerUnit >= 0
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)'
                }
                strokeWidth={2}
                strokeDasharray="3,2"
              />

              {/* Strike kink marker */}
              {strikeX >= 0 && strikeX <= innerWidth && (
                <circle
                  cx={strikeX}
                  cy={strikeProfitY}
                  r={4.2}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth={2}
                />
              )}

              {/* Breakeven intercept marker */}
              {showBe && (
                <circle
                  cx={beX}
                  cy={zeroY}
                  r={4.5}
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth={2}
                />
              )}

              {/* Forward vs option crossover marker */}
              {isVsForward && crossX !== null && crossY !== null && (
                <circle
                  cx={crossX}
                  cy={crossY}
                  r={5}
                  fill="var(--series-secondary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />
              )}

              {/* Active S_T probe marker */}
              <circle
                cx={probeX}
                cy={probeProfitY}
                r={5.5}
                fill={
                  computed.profitPerUnit >= 0
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)'
                }
                stroke="var(--bg-surface)"
                strokeWidth={1.8}
              />

              {/* Collision-free badge callouts */}
              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCurrencyShort(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Profit / payoff per unit"
                labelOffset={50}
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
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatCurrencyShort(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Underlying spot price at maturity (S_T)"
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

      {/* Quiet inline legend matching exact stroke/fill styles */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          {isCovered ? 'Covered call profit' : `${computed.modeLabel.split(' vs.')[0]} profit`}
        </span>
        {!isCovered && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--text-secondary)]" />
            Option payoff
          </span>
        )}
        {isVsForward && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
            Long forward profit
          </span>
        )}
        {isCovered && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
              Long underlying (S_T − S₀)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t-2 border-dotted border-[var(--text-muted)]" />
              Short call profit
            </span>
          </>
        )}
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/20" />
          Profit zone
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-negative)]/40 bg-[var(--semantic-negative)]/20" />
          Loss zone
        </span>
      </div>
    </div>
  );
}
