'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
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
  computeTradeDwlHeatmap,
  type TradeWelfareOutput,
  type TradeWelfareParams,
} from '@/math/economics/trade-welfare';

function formatK(value: number): string {
  return `$${(value / 1000).toFixed(1)}k`;
}

export function TradeWelfareChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<TradeWelfareParams, TradeWelfareOutput>) {
  const heatmapGrid = useMemo(
    () =>
      computeTradeDwlHeatmap(
        {
          worldPrice: params.worldPrice,
          tariffRate: 0,
          supplyResponsiveness: params.supplyResponsiveness,
          demandResponsiveness: 30,
          policyInstrument: params.policyInstrument,
        },
        25,
      ),
    [params.worldPrice, params.supplyResponsiveness, params.policyInstrument],
  );

  if (viewMode === 'heatmap-2d') {
    const lossNoun = computed.isRentLeaked
      ? 'Total loss (B+C+D)'
      : 'Deadweight loss (B+D)';
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Ad-valorem tariff rate (τ) · Click any cell to jump"
        yLabel="Demand responsiveness (1/b_D, k tons/$)"
        formatX={(x) => `${(x * 100).toFixed(0)}%`}
        formatY={(y) => `${y.toFixed(0)}`}
        formatValue={(v) => `$${v.toFixed(1)}k`}
        formatLegendValue={(v) => `$${v.toFixed(0)}k`}
        xShortLabel="τ"
        yShortLabel="1/b_D"
        valuePrefix={`${lossNoun} `}
        currentX={params.tariffRate}
        currentY={params.demandResponsiveness}
        footnote={`Policy: ${computed.policyLabel} · Prohibitive τ = ${(computed.prohibitiveTariffRate * 100).toFixed(0)}%`}
        ariaLabel="Sensitivity heatmap of national welfare loss across tariff rate and demand responsiveness"
        height={height}
        onSelectPoint={(tau, demandResp) =>
          onChangeParams({
            tariffRate: Math.round(tau * 100) / 100,
            demandResponsiveness: Math.round(demandResp),
          })
        }
      />
    );
  }

  const csLossAbs = Math.abs(computed.deltaCS);
  const shareA = csLossAbs > 0 ? (computed.areaA / csLossAbs) * 100 : 0;
  const shareC = csLossAbs > 0 ? (computed.areaC / csLossAbs) * 100 : 0;
  const shareB = csLossAbs > 0 ? (computed.areaB / csLossAbs) * 100 : 0;
  const shareD = csLossAbs > 0 ? (computed.areaD / csLossAbs) * 100 : 0;

  const qMax = Math.max(computed.q4, computed.autarkyQuantity) * 1.12;
  const pMin = Math.max(0, Math.min(computed.worldPrice, 3.8) - 1.2);
  const pMax = Math.max(computed.autarkyPrice + 1.5, computed.worldPrice + 2.6);

  const hasWedge = computed.effectiveTax > 1e-4;
  const clipId = 'trade-welfare-plot-clip';
  const hatchId = 'trade-welfare-leak-hatch';

  return (
    <div>
      <PlotFrame
        title="Small-country tariff, quota, and VER welfare decomposition"
        height={Math.max(280, height - 72)}
        margin={{ top: 26, right: 26, bottom: 60, left: 58 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, qMax],
            range: [0, innerWidth],
            nice: true,
          });
          const yScale = scaleLinear<number>({
            domain: [pMin, pMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xDomain = xScale.domain();
          const yDomain = yScale.domain();
          const xDomMin = xDomain[0] ?? 0;
          const xDomMax = xDomain[1] ?? qMax;
          const yDomMin = yDomain[0] ?? pMin;
          const yDomMax = yDomain[1] ?? pMax;

          // Endpoints for clipped linear S and D curves across domain
          const supplyAtMin =
            computed.autarkyPrice + (xDomMin - computed.autarkyQuantity) / computed.supplyResponsiveness;
          const supplyAtMax =
            computed.autarkyPrice + (xDomMax - computed.autarkyQuantity) / computed.supplyResponsiveness;
          const demandAtMin =
            computed.autarkyPrice - (xDomMin - computed.autarkyQuantity) / computed.demandResponsiveness;
          const demandAtMax =
            computed.autarkyPrice - (xDomMax - computed.autarkyQuantity) / computed.demandResponsiveness;

          const yWorld = yScale(computed.worldPrice);
          const yEff = yScale(computed.pEff);
          const xQ1 = xScale(computed.q1);
          const xQ2 = xScale(computed.q2);
          const xQ3 = xScale(computed.q3);
          const xQ4 = xScale(computed.q4);
          const xAutarky = xScale(computed.autarkyQuantity);
          const yAutarky = yScale(computed.autarkyPrice);

          const polyA = `0,${yEff} ${xQ2},${yEff} ${xQ1},${yWorld} 0,${yWorld}`;
          const polyB = `${xQ1},${yWorld} ${xQ2},${yEff} ${xQ2},${yWorld}`;
          const polyC = `${xQ2},${yEff} ${xQ3},${yEff} ${xQ3},${yWorld} ${xQ2},${yWorld}`;
          const polyD = `${xQ3},${yEff} ${xQ4},${yWorld} ${xQ3},${yWorld}`;

          const bandHeight = Math.abs(yWorld - yEff);
          const showLabelA = hasWedge && bandHeight >= 14 && xQ1 >= 24;
          const showLabelB = hasWedge && bandHeight >= 18 && Math.abs(xQ2 - xQ1) >= 20;
          const showLabelC =
            hasWedge && !computed.isProhibitive && bandHeight >= 14 && Math.abs(xQ3 - xQ2) >= 22;
          const showLabelD = hasWedge && bandHeight >= 18 && Math.abs(xQ4 - xQ3) >= 20;

          const areaCFill = computed.isRentLeaked
            ? 'var(--semantic-negative)'
            : 'var(--accent-primary)';

          // Build clean non-overlapping callouts
          const calloutRequests: CalloutRequest[] = [
            {
              id: 'autarky',
              target: { x: xAutarky, y: yAutarky },
              lines: [
                {
                  text: `Autarky ${computed.autarkyQuantity}k, $${computed.autarkyPrice.toFixed(2)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-right', 'above', 'top-left'],
              priority: 2,
            },
          ];

          if (hasWedge) {
            calloutRequests.push({
              id: 'peff',
              target: { x: Math.min(innerWidth - 6, xQ4), y: yEff },
              lines: [
                {
                  text: computed.isProhibitive
                    ? `P_t $${computed.pEff.toFixed(2)} (prohibitive)`
                    : `P_t $${computed.pEff.toFixed(2)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['right', 'top-right', 'above'],
              priority: 3,
            });
          }

          calloutRequests.push({
            id: 'pworld',
            target: { x: xQ4, y: yWorld },
            lines: [
              {
                text: `P* $${computed.worldPrice.toFixed(2)}`,
                fill: 'var(--text-primary)',
              },
            ],
            preferredPlacements: ['bottom-right', 'below', 'right'],
            priority: 1,
          });

          const curveSamples: CalloutPoint[] = [];
          for (let i = 0; i <= 16; i++) {
            const q = xDomMin + ((xDomMax - xDomMin) * i) / 16;
            const ps =
              computed.autarkyPrice + (q - computed.autarkyQuantity) / computed.supplyResponsiveness;
            const pd =
              computed.autarkyPrice - (q - computed.autarkyQuantity) / computed.demandResponsiveness;
            if (ps >= yDomMin && ps <= yDomMax) curveSamples.push({ x: xScale(q), y: yScale(ps) });
            if (pd >= yDomMin && pd <= yDomMax) curveSamples.push({ x: xScale(q), y: yScale(pd) });
          }

          const avoidPoints: CalloutPoint[] = [
            { x: xAutarky, y: yAutarky },
            { x: xQ1, y: yWorld },
            { x: xQ4, y: yWorld },
            ...(hasWedge
              ? [
                  { x: xQ2, y: yEff },
                  { x: xQ3, y: yEff },
                ]
              : []),
          ];

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
          });

          // Q1..Q4 marker specs (collapse labels cleanly when Q2 == Q3 at prohibitive tariff)
          const qMarkers: Array<{ x: number; label: string; yDot: number }> = hasWedge
            ? computed.isProhibitive
              ? [
                  { x: xQ1, label: 'Q₁', yDot: yWorld },
                  { x: xQ2, label: 'Q₂=Q₃', yDot: yEff },
                  { x: xQ4, label: 'Q₄', yDot: yWorld },
                ]
              : [
                  { x: xQ1, label: 'Q₁', yDot: yWorld },
                  { x: xQ2, label: 'Q₂', yDot: yEff },
                  { x: xQ3, label: 'Q₃', yDot: yEff },
                  { x: xQ4, label: 'Q₄', yDot: yWorld },
                ]
            : [
                { x: xQ1, label: 'Q₁', yDot: yWorld },
                { x: xQ4, label: 'Q₄', yDot: yWorld },
              ];

          return (
            <Group left={margin.left} top={margin.top}>
              <defs>
                <clipPath id={clipId}>
                  <rect x={0} y={0} width={innerWidth} height={innerHeight} />
                </clipPath>
                <pattern
                  id={hatchId}
                  width={6}
                  height={6}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={6}
                    stroke="var(--semantic-negative)"
                    strokeOpacity={0.35}
                    strokeWidth={1.6}
                  />
                </pattern>
              </defs>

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

              {/* Clipped welfare polygons and supply/demand curves */}
              <g clipPath={`url(#${clipId})`}>
                {hasWedge && (
                  <>
                    {/* Area A: Producer surplus gain */}
                    <polygon
                      points={polyA}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.2}
                      stroke="var(--semantic-positive)"
                      strokeOpacity={0.5}
                      strokeWidth={1}
                    />
                    {/* Area B: Production inefficiency DWL */}
                    <polygon
                      points={polyB}
                      fill="var(--series-secondary)"
                      fillOpacity={0.26}
                      stroke="var(--series-secondary)"
                      strokeOpacity={0.65}
                      strokeWidth={1}
                    />
                    {/* Area C: Tariff revenue or foreign-captured rent */}
                    {!computed.isProhibitive && (
                      <>
                        <polygon
                          points={polyC}
                          fill={areaCFill}
                          fillOpacity={computed.isRentLeaked ? 0.16 : 0.22}
                          stroke={areaCFill}
                          strokeOpacity={0.7}
                          strokeWidth={1}
                        />
                        {computed.isRentLeaked && (
                          <polygon points={polyC} fill={`url(#${hatchId})`} />
                        )}
                      </>
                    )}
                    {/* Area D: Consumption inefficiency DWL */}
                    <polygon
                      points={polyD}
                      fill="var(--series-secondary)"
                      fillOpacity={0.26}
                      stroke="var(--series-secondary)"
                      strokeOpacity={0.65}
                      strokeWidth={1}
                    />
                  </>
                )}

                {/* Domestic Supply curve (S) */}
                <line
                  x1={xScale(xDomMin)}
                  y1={yScale(supplyAtMin)}
                  x2={xScale(xDomMax)}
                  y2={yScale(supplyAtMax)}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2.2}
                />

                {/* Domestic Demand curve (D) */}
                <line
                  x1={xScale(xDomMin)}
                  y1={yScale(demandAtMin)}
                  x2={xScale(xDomMax)}
                  y2={yScale(demandAtMax)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                />

                {/* Free-trade world price P* */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yWorld}
                  y2={yWorld}
                  stroke="var(--text-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="5,4"
                />

                {/* Restricted domestic price P_t */}
                {hasWedge && (
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yEff}
                    y2={yEff}
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                )}
              </g>

              {/* Vertical guide lines and Q1..Q4 baseline markers */}
              {qMarkers.map((m) => (
                <g key={m.label}>
                  <line
                    x1={m.x}
                    x2={m.x}
                    y1={m.yDot}
                    y2={innerHeight}
                    stroke="var(--border-strong)"
                    strokeDasharray="2,3"
                    strokeWidth={1}
                  />
                  <circle
                    cx={m.x}
                    cy={m.yDot}
                    r={3.5}
                    fill="var(--bg-surface)"
                    stroke="var(--text-primary)"
                    strokeWidth={1.6}
                  />
                  <text
                    x={m.x}
                    y={innerHeight - 6}
                    textAnchor="middle"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-secondary)"
                  >
                    {m.label}
                  </text>
                </g>
              ))}

              {/* Autarky equilibrium dot */}
              <circle
                cx={xAutarky}
                cy={yAutarky}
                r={4.5}
                fill="var(--bg-surface)"
                stroke="var(--text-primary)"
                strokeWidth={2}
              />

              {/* Crisp centered area letters A, B, C, D */}
              {showLabelA && (
                <text
                  x={(xQ1 + xQ2) / 4}
                  y={(yEff + yWorld) / 2 + 4}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-positive)"
                >
                  A
                </text>
              )}
              {showLabelB && (
                <text
                  x={xQ1 + (2 / 3) * (xQ2 - xQ1)}
                  y={yWorld - (1 / 3) * (yWorld - yEff) + 3}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  B
                </text>
              )}
              {showLabelC && (
                <text
                  x={(xQ2 + xQ3) / 2}
                  y={(yEff + yWorld) / 2 + 4}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="var(--font-mono)"
                  fill={areaCFill}
                >
                  C
                </text>
              )}
              {showLabelD && (
                <text
                  x={xQ3 + (1 / 3) * (xQ4 - xQ3)}
                  y={yWorld - (1 / 3) * (yWorld - yEff) + 3}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  D
                </text>
              )}

              {/* Collision-free callouts */}
              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(2)}`}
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
                tickFormat={(v) => `${Number(v).toFixed(0)}k`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Quantity (thousands of tons)"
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

      {/* Compact welfare decomposition strip */}
      <div className="mt-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Consumer surplus loss breakdown ({formatK(csLossAbs)})
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            A {formatK(computed.areaA)} · C {formatK(computed.areaC)} · B {formatK(computed.areaB)} · D {formatK(computed.areaD)}
          </span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-[4px] bg-[var(--bg-raised)]">
          <div
            className="h-full bg-[var(--semantic-positive)] transition-[width] duration-200"
            style={{ width: `${shareA}%` }}
          />
          <div
            className="h-full transition-[width] duration-200"
            style={{
              width: `${shareC}%`,
              backgroundColor: computed.isRentLeaked
                ? 'var(--semantic-negative)'
                : 'var(--accent-primary)',
            }}
          />
          <div
            className="h-full bg-[var(--series-secondary)] transition-[width] duration-200"
            style={{ width: `${shareB}%` }}
          />
          <div
            className="h-full bg-[var(--series-secondary)]/65 transition-[width] duration-200"
            style={{ width: `${shareD}%` }}
          />
        </div>
      </div>

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--semantic-positive)]" />
          Supply (S)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--accent-primary)]" />
          Demand (D)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/50 bg-[var(--semantic-positive)]/20" />
          A: ΔPS
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px] border"
            style={{
              borderColor: computed.isRentLeaked
                ? 'var(--semantic-negative)'
                : 'var(--accent-primary)',
              backgroundColor: computed.isRentLeaked
                ? 'color-mix(in srgb, var(--semantic-negative) 22%, transparent)'
                : 'color-mix(in srgb, var(--accent-primary) 22%, transparent)',
            }}
          />
          {computed.isRentLeaked ? 'C: Foreign rent leakage' : 'C: Domestic revenue'}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--series-secondary)]/60 bg-[var(--series-secondary)]/25" />
          B + D: Deadweight loss
        </span>
      </div>
    </div>
  );
}
