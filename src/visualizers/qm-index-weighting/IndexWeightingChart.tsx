'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  closestPointOnBox,
  resolveCalloutLayout,
  type CalloutBox,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  IndexWeightingParams,
  IndexWeightingResult,
} from '@/math/quant/index-weighting';

const STOCK_FILLS = [
  'var(--accent-primary)',
  'var(--series-secondary)',
  'var(--semantic-positive)',
  'var(--semantic-negative)',
  'var(--text-muted)',
] as const;

export function IndexWeightingChart({
  computed,
  height = 400,
}: VisualizerChartProps<IndexWeightingParams, IndexWeightingResult>) {
  const isWeightsMode = computed.chartMode === 1;
  const schemes = computed.orderedSchemes;
  const stocks = computed.postSplitStocks;

  return (
    <div>
      {/* Compact split-divisor summary bar */}
      <div className="mb-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {isWeightsMode
              ? 'Constituent weights by weighting scheme (post-split t = 0)'
              : 'One-period index return comparison (V₀ = 100.00)'}
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {computed.splitRatio > 1
              ? `Stock A ${computed.splitRatio}:1 split · D_PRI ${computed.schemes.price.divisorInitial.toFixed(2)} → ${computed.schemes.price.divisorEffective.toFixed(2)} · Float-cap unchanged`
              : `D_Float ${computed.schemes.floatCap.divisorEffective.toLocaleString('en-US', { maximumFractionDigits: 0 })} · D_PRI ${computed.schemes.price.divisorEffective.toFixed(2)} · D_Equal ${computed.schemes.equal.divisorEffective.toFixed(0)}`}
          </span>
        </div>
      </div>

      {isWeightsMode ? (
        <PlotFrame
          title="Stacked constituent weights across five index weighting schemes"
          height={Math.max(290, height - 64)}
          margin={{ top: 24, right: 20, bottom: 56, left: 54 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleBand<string>({
              domain: schemes.map((s) => s.shortLabel),
              range: [0, innerWidth],
              padding: 0.34,
            });
            const yScale = scaleLinear<number>({
              domain: [0, 1],
              range: [innerHeight, 0],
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

                {schemes.map((scheme) => {
                  const x = xScale(scheme.shortLabel) ?? 0;
                  const bw = xScale.bandwidth();
                  let cumulative = 0;

                  return (
                    <g key={scheme.key}>
                      {stocks.map((stock, idx) => {
                        const weight = scheme.postSplitWeights[idx] ?? 0;
                        const yBottom = yScale(cumulative);
                        cumulative += weight;
                        const yTop = yScale(cumulative);
                        const segHeight = Math.max(0, yBottom - yTop);
                        const showLabel = !isCompact && segHeight >= 20;

                        return (
                          <g key={`${scheme.key}-${stock.id}`}>
                            <rect
                              x={x}
                              y={yTop}
                              width={bw}
                              height={segHeight}
                              fill={STOCK_FILLS[idx % STOCK_FILLS.length]}
                              fillOpacity={idx === 0 ? 0.92 : 0.84}
                              stroke="var(--bg-surface)"
                              strokeWidth={1}
                            />
                            {showLabel && (
                              <text
                                x={x + bw / 2}
                                y={yTop + segHeight / 2}
                                textAnchor="middle"
                                dy="0.35em"
                                fill="var(--bg-surface)"
                                fontSize={10.5}
                                fontFamily="var(--font-mono)"
                              >
                                {stock.id} {(weight * 100).toFixed(1)}%
                              </text>
                            )}
                          </g>
                        );
                      })}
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
                  label="Index weighting methodology"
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
      ) : (
        <PlotFrame
          title="Grouped bar chart comparing price return and total return across five weighting schemes"
          height={Math.max(290, height - 64)}
          margin={{ top: 28, right: 20, bottom: 56, left: 54 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const allReturns = schemes.flatMap((s) => [s.priceReturn, s.totalReturn]);
            const minRet = Math.min(0, ...allReturns);
            const maxRet = Math.max(0.1, ...allReturns);
            const padTop = Math.max(0.05, (maxRet - minRet) * 0.22);
            const padBottom = minRet < 0 ? Math.max(0.03, (maxRet - minRet) * 0.14) : 0;

            const xScale = scaleBand<string>({
              domain: schemes.map((s) => s.shortLabel),
              range: [0, innerWidth],
              padding: 0.26,
            });
            const yScale = scaleLinear<number>({
              domain: [minRet - padBottom, maxRet + padTop],
              range: [innerHeight, 0],
              nice: true,
            });
            const zeroY = yScale(0);

            const barBoxes: CalloutBox[] = [];
            const calloutRequests: CalloutRequest[] = [];

            for (const scheme of schemes) {
              const gx = xScale(scheme.shortLabel) ?? 0;
              const gw = xScale.bandwidth();
              const barW = Math.max(8, (gw - 6) / 2);

              const priceY = yScale(scheme.priceReturn);
              const priceTop = Math.min(priceY, zeroY);
              const priceH = Math.max(1, Math.abs(zeroY - priceY));
              barBoxes.push({ x: gx, y: priceTop, width: barW, height: priceH });

              const totalY = yScale(scheme.totalReturn);
              const totalTop = Math.min(totalY, zeroY);
              const totalH = Math.max(1, Math.abs(zeroY - totalY));
              barBoxes.push({ x: gx + barW + 6, y: totalTop, width: barW, height: totalH });

              if (!isCompact) {
                calloutRequests.push({
                  id: `${scheme.key}-total`,
                  target: {
                    x: gx + barW + 6 + barW / 2,
                    y: scheme.totalReturn >= 0 ? totalTop : totalTop + totalH,
                  },
                  lines: [
                    {
                      text: `${(scheme.totalReturn * 100).toFixed(1)}%`,
                      fill: 'var(--semantic-positive)',
                    },
                  ],
                  preferredPlacements: scheme.totalReturn >= 0 ? ['above', 'below'] : ['below', 'above'],
                  priority: scheme.key === 'floatCap' || scheme.key === 'equal' ? 10 : 5,
                  fontSize: 11,
                  lineHeight: 13,
                  padX: 4,
                  padY: 2,
                  gapX: 0,
                  gapY: 5,
                });
              }
            }

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidBoxes: barBoxes,
              innerWidth,
              innerHeight,
              boxMargin: 4,
              edgePad: 6,
            }).map((c) => {
              const edge = closestPointOnBox(c.box, c.target);
              const displaced =
                Math.abs(edge.x - c.target.x) > 4 || Math.abs(edge.y - c.target.y) > 12;
              return { ...c, showLeader: displaced };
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

                {/* Zero baseline */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={zeroY}
                  y2={zeroY}
                  stroke="var(--border-strong)"
                  strokeWidth={1.2}
                />

                {schemes.map((scheme, idx) => {
                  const pBox = barBoxes[idx * 2];
                  const tBox = barBoxes[idx * 2 + 1];
                  if (!pBox || !tBox) return null;

                  return (
                    <g key={scheme.key}>
                      <rect
                        x={pBox.x}
                        y={pBox.y}
                        width={pBox.width}
                        height={pBox.height}
                        rx={3}
                        fill="var(--accent-primary)"
                        fillOpacity={0.88}
                      />
                      <rect
                        x={tBox.x}
                        y={tBox.y}
                        width={tBox.width}
                        height={tBox.height}
                        rx={3}
                        fill="var(--semantic-positive)"
                        fillOpacity={0.88}
                      />
                    </g>
                  );
                })}

                <ChartCalloutLayer callouts={callouts} />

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
                  label="Index weighting methodology (labels show total return)"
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
      )}

      {/* Quiet inline legend matching exact fills on plot */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        {isWeightsMode ? (
          stocks.map((stock, idx) => (
            <span key={stock.id} className="inline-flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-3 rounded-[2px]"
                style={{ backgroundColor: STOCK_FILLS[idx % STOCK_FILLS.length] }}
              />
              {stock.label} (${stock.price0.toFixed(0)})
            </span>
          ))
        ) : (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
              Price return (ex-dividends)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
              Total return (incl. dividends)
            </span>
          </>
        )}
      </div>
    </div>
  );
}
