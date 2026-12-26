'use client';

import React, { useId } from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  FirmCostBreakevenOutput,
  FirmCostBreakevenParams,
} from '@/math/economics/firm-cost-breakeven';

function decisionColor(decision: FirmCostBreakevenOutput['optimalDecision']['decision']): string {
  switch (decision) {
    case 'operate-profit':
      return 'var(--semantic-positive)';
    case 'operate-sr-exit-lr':
      return 'var(--series-secondary)';
    case 'shutdown-sr-exit-lr':
    default:
      return 'var(--semantic-negative)';
  }
}

export function FirmCostBreakevenChart({
  computed,
  onChangeParams,
  height = 460,
}: VisualizerChartProps<FirmCostBreakevenParams, FirmCostBreakevenOutput>) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const topClipId = `ec-cost-top-clip-${uid}`;
  const bottomClipId = `ec-cost-bot-clip-${uid}`;

  const topHeight = Math.max(240, Math.round(height * 0.58));
  const bottomHeight = Math.max(200, Math.round(height * 0.44));

  const points = computed.curvePoints;
  const xMin = 0;
  const xMax = computed.qMax;

  // Per-unit Y domain
  const isLrac = computed.regime === 2;
  const isImperfect = computed.regime === 1;

  const perUnitCandidates: number[] = [];
  if (isLrac) {
    for (const pt of computed.lrac.envelopePoints) {
      perUnitCandidates.push(pt.lrac);
    }
    for (const plant of computed.lrac.plantCurves) {
      for (const pt of plant.points) {
        perUnitCandidates.push(pt.satc);
      }
    }
  } else {
    for (const p of points) {
      if (p.q >= xMax * 0.08) {
        perUnitCandidates.push(p.smc, p.avc);
        if (p.atc !== null) perUnitCandidates.push(p.atc);
      }
      if (p.price >= 0) perUnitCandidates.push(p.price);
    }
    perUnitCandidates.push(computed.breakevenPrice, computed.shutdownPrice);
  }
  const rawUnitMin = Math.min(...perUnitCandidates);
  const rawUnitMax = Math.max(...perUnitCandidates);
  const unitSpan = Math.max(20, rawUnitMax - rawUnitMin);
  const unitYMin = Math.max(0, Math.floor((rawUnitMin - unitSpan * 0.14) / 5) * 5);
  const unitYMax = Math.min(
    Math.max(computed.breakevenPrice * 2.8, computed.priceAtQStar * 1.45, 160),
    Math.ceil((rawUnitMax + unitSpan * 0.08) / 5) * 5,
  );

  // Total revenue / total cost Y domain
  const totalMax = Math.max(
    1000,
    ...points.map((p) => Math.max(p.tr, p.tc, p.tvc, p.tfc)),
  );
  const totalYMax = Math.ceil((totalMax * 1.08) / 500) * 500;

  const handlePointerProbe = (
    event: React.PointerEvent<SVGRectElement>,
    innerWidth: number,
  ) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = Math.max(0, Math.min(innerWidth, event.clientX - rect.left));
    const nextQ = Math.round((relX / innerWidth) * xMax);
    onChangeParams({ probeQ: nextQ });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Panel: Per-unit curves (or LRAC envelope) */}
      <PlotFrame
        title={
          isLrac
            ? 'Long-run average cost envelope and short-run plant curves'
            : 'Per-unit cost curves, marginal revenue, breakeven, and shutdown thresholds'
        }
        height={topHeight}
        minHeight={220}
        margin={{ top: 22, right: 24, bottom: 44, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [unitYMin, unitYMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const probeX = xScale(computed.probe.q);
          const clampY = (val: number) => Math.max(0, Math.min(innerHeight, yScale(val)));

          const atcPoints = points.filter((p): p is typeof p & { atc: number } => p.atc !== null && p.q >= xMax * 0.04);

          const calloutRequests: CalloutRequest[] = [];
          const avoidPoints: CalloutPoint[] = [];
          const curveSamples: CalloutPoint[] = [];

          if (isLrac) {
            const mesX = xScale(computed.lrac.mesQ);
            const mesY = yScale(computed.lrac.mesCost);
            avoidPoints.push({ x: mesX, y: mesY });
            for (let i = 0; i < computed.lrac.envelopePoints.length; i += 6) {
              const pt = computed.lrac.envelopePoints[i];
              if (pt) {
                curveSamples.push({ x: xScale(pt.q), y: yScale(pt.lrac) });
              }
            }
            calloutRequests.push({
              id: 'mes',
              target: { x: mesX, y: mesY },
              lines: [
                { text: 'MES', fill: 'var(--accent-primary)' },
                {
                  text: `Q ${computed.lrac.mesQ.toFixed(1)} · $${computed.lrac.mesCost.toFixed(1)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['above', 'top-right', 'top-left'],
              priority: 3,
              stroke: 'var(--accent-primary)',
            });
          } else {
            const beX = xScale(computed.minAtcQ);
            const beY = yScale(computed.breakevenPrice);
            const sdX = xScale(computed.minAvcQ);
            const sdY = yScale(computed.shutdownPrice);
            avoidPoints.push({ x: beX, y: beY }, { x: sdX, y: sdY });

            calloutRequests.push({
              id: 'breakeven',
              target: { x: beX, y: beY },
              lines: [
                { text: `Breakeven $${computed.breakevenPrice.toFixed(1)}`, fill: 'var(--text-primary)' },
              ],
              preferredPlacements: ['top-left', 'above', 'top-right'],
              priority: 2,
            });
            calloutRequests.push({
              id: 'shutdown',
              target: { x: sdX, y: sdY },
              lines: [
                { text: `Shutdown $${computed.shutdownPrice.toFixed(1)}`, fill: 'var(--semantic-negative)' },
              ],
              preferredPlacements: ['bottom-left', 'below', 'bottom-right'],
              priority: 2,
            });

            if (computed.qStar > 0) {
              const qx = xScale(computed.qStar);
              const qy = yScale(computed.priceAtQStar);
              avoidPoints.push({ x: qx, y: qy });
              calloutRequests.push({
                id: 'qstar',
                target: { x: qx, y: qy },
                lines: [
                  {
                    text: `Q* ${computed.qStar.toFixed(1)} · P* $${computed.priceAtQStar.toFixed(1)}`,
                    fill: decisionColor(computed.optimalDecision.decision),
                  },
                ],
                preferredPlacements: ['top-right', 'above', 'right'],
                priority: 3,
                stroke: decisionColor(computed.optimalDecision.decision),
              });
            }

            for (let i = 0; i < points.length; i += 8) {
              const p = points[i];
              if (p) {
                curveSamples.push(
                  { x: xScale(p.q), y: clampY(p.smc) },
                  { x: xScale(p.q), y: clampY(p.avc) },
                );
              }
            }
          }

          const resolvedCallouts = !isCompact
            ? resolveCalloutLayout({
                requests: calloutRequests,
                avoidPoints,
                curveSamples,
                innerWidth,
                innerHeight,
              })
            : [];

          const beBandTop = 0;
          const beBandBottom = clampY(computed.breakevenPrice);
          const sdBandBottom = clampY(computed.shutdownPrice);
          const mesXPos = xScale(computed.lrac.mesQ);

          return (
            <Group left={margin.left} top={margin.top}>
              <defs>
                <clipPath id={topClipId}>
                  <rect x={0} y={0} width={innerWidth} height={innerHeight} />
                </clipPath>
              </defs>

              {/* Background decision / scale bands */}
              <g clipPath={`url(#${topClipId})`}>
                {isLrac ? (
                  <>
                    <rect
                      x={0}
                      y={0}
                      width={Math.max(0, mesXPos)}
                      height={innerHeight}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.05}
                    />
                    <rect
                      x={mesXPos}
                      y={0}
                      width={Math.max(0, innerWidth - mesXPos)}
                      height={innerHeight}
                      fill="var(--series-secondary)"
                      fillOpacity={0.05}
                    />
                  </>
                ) : (
                  <>
                    <rect
                      x={0}
                      y={beBandTop}
                      width={innerWidth}
                      height={Math.max(0, beBandBottom - beBandTop)}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.05}
                    />
                    <rect
                      x={0}
                      y={beBandBottom}
                      width={innerWidth}
                      height={Math.max(0, sdBandBottom - beBandBottom)}
                      fill="var(--series-secondary)"
                      fillOpacity={0.07}
                    />
                    <rect
                      x={0}
                      y={sdBandBottom}
                      width={innerWidth}
                      height={Math.max(0, innerHeight - sdBandBottom)}
                      fill="var(--semantic-negative)"
                      fillOpacity={0.06}
                    />
                  </>
                )}
              </g>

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

              {/* Panel label */}
              <text
                x={6}
                y={13}
                fontSize={11}
                fontFamily="var(--font-sans)"
                fontWeight={500}
                fill="var(--text-secondary)"
              >
                {isLrac ? 'Unit cost — Long-run scale envelope' : 'Per-unit cost & revenue ($/unit)'}
              </text>

              <g clipPath={`url(#${topClipId})`}>
                {isLrac ? (
                  <>
                    {!isCompact && (
                      <>
                        <text
                          x={Math.max(10, mesXPos * 0.5)}
                          y={innerHeight - 10}
                          textAnchor="middle"
                          fontSize={11}
                          fontFamily="var(--font-sans)"
                          fill="var(--semantic-positive)"
                        >
                          Economies of scale
                        </text>
                        <text
                          x={Math.min(innerWidth - 10, mesXPos + (innerWidth - mesXPos) * 0.5)}
                          y={innerHeight - 10}
                          textAnchor="middle"
                          fontSize={11}
                          fontFamily="var(--font-sans)"
                          fill="var(--series-secondary)"
                        >
                          Diseconomies of scale
                        </text>
                      </>
                    )}

                    {/* Short-run plant curves SATC1..SATC5 */}
                    {computed.lrac.plantCurves.map((plant) => (
                      <g key={plant.id}>
                        <LinePath
                          data={plant.points}
                          x={(d) => xScale(d.q)}
                          y={(d) => yScale(d.satc)}
                          curve={curveMonotoneX}
                          stroke="var(--text-muted)"
                          strokeOpacity={0.55}
                          strokeWidth={1.35}
                        />
                        <circle
                          cx={xScale(plant.tangencyQ)}
                          cy={yScale(plant.tangencyCost)}
                          r={3}
                          fill="var(--bg-surface)"
                          stroke="var(--text-muted)"
                          strokeWidth={1.3}
                        />
                      </g>
                    ))}

                    {/* LRAC lower envelope */}
                    <LinePath
                      data={computed.lrac.envelopePoints}
                      x={(d) => xScale(d.q)}
                      y={(d) => yScale(d.lrac)}
                      curve={curveMonotoneX}
                      stroke="var(--accent-primary)"
                      strokeWidth={2.7}
                    />

                    {/* MES guide */}
                    <line
                      x1={mesXPos}
                      x2={mesXPos}
                      y1={0}
                      y2={innerHeight}
                      stroke="var(--accent-primary)"
                      strokeDasharray="3,3"
                      strokeOpacity={0.55}
                    />
                    <circle
                      cx={mesXPos}
                      cy={yScale(computed.lrac.mesCost)}
                      r={5}
                      fill="var(--accent-primary)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.5}
                    />
                  </>
                ) : (
                  <>
                    {/* Horizontal threshold dashed guides */}
                    <line
                      x1={0}
                      x2={innerWidth}
                      y1={beBandBottom}
                      y2={beBandBottom}
                      stroke="var(--text-muted)"
                      strokeDasharray="3,3"
                      strokeOpacity={0.5}
                    />
                    <line
                      x1={0}
                      x2={innerWidth}
                      y1={sdBandBottom}
                      y2={sdBandBottom}
                      stroke="var(--semantic-negative)"
                      strokeDasharray="3,3"
                      strokeOpacity={0.45}
                    />

                    {/* AVC */}
                    <LinePath
                      data={points}
                      x={(d) => xScale(d.q)}
                      y={(d) => yScale(d.avc)}
                      curve={curveMonotoneX}
                      stroke="var(--text-secondary)"
                      strokeWidth={1.7}
                      strokeDasharray="5,3"
                    />

                    {/* ATC */}
                    <LinePath
                      data={atcPoints}
                      x={(d) => xScale(d.q)}
                      y={(d) => yScale(d.atc)}
                      curve={curveMonotoneX}
                      stroke="var(--text-primary)"
                      strokeWidth={1.9}
                    />

                    {/* SMC */}
                    <LinePath
                      data={points}
                      x={(d) => xScale(d.q)}
                      y={(d) => yScale(d.smc)}
                      curve={curveMonotoneX}
                      stroke="var(--series-secondary)"
                      strokeWidth={2.2}
                    />

                    {/* MR (separate dashed curve when imperfect competition) */}
                    {isImperfect && (
                      <LinePath
                        data={points}
                        x={(d) => xScale(d.q)}
                        y={(d) => yScale(d.mr)}
                        stroke="var(--accent-primary)"
                        strokeWidth={1.8}
                        strokeDasharray="4,4"
                      />
                    )}

                    {/* Price / AR / Demand */}
                    <LinePath
                      data={points}
                      x={(d) => xScale(d.q)}
                      y={(d) => yScale(d.price)}
                      stroke="var(--accent-primary)"
                      strokeWidth={2.5}
                    />

                    {/* Q* vertical guide & markers */}
                    {computed.qStar > 0 && (
                      <g>
                        <line
                          x1={xScale(computed.qStar)}
                          x2={xScale(computed.qStar)}
                          y1={yScale(computed.priceAtQStar)}
                          y2={innerHeight}
                          stroke={decisionColor(computed.optimalDecision.decision)}
                          strokeDasharray="3,3"
                          strokeOpacity={0.75}
                        />
                        {isImperfect && (
                          <circle
                            cx={xScale(computed.qStar)}
                            cy={yScale(computed.mrAtQStar)}
                            r={4}
                            fill="var(--bg-surface)"
                            stroke="var(--series-secondary)"
                            strokeWidth={2}
                          />
                        )}
                        <circle
                          cx={xScale(computed.qStar)}
                          cy={yScale(computed.priceAtQStar)}
                          r={5}
                          fill={decisionColor(computed.optimalDecision.decision)}
                          stroke="var(--bg-surface)"
                          strokeWidth={1.5}
                        />
                      </g>
                    )}

                    {/* Breakeven & Shutdown dots */}
                    <circle
                      cx={xScale(computed.minAtcQ)}
                      cy={yScale(computed.breakevenPrice)}
                      r={4.2}
                      fill="var(--bg-surface)"
                      stroke="var(--text-primary)"
                      strokeWidth={2}
                    />
                    <circle
                      cx={xScale(computed.minAvcQ)}
                      cy={yScale(computed.shutdownPrice)}
                      r={4.2}
                      fill="var(--bg-surface)"
                      stroke="var(--semantic-negative)"
                      strokeWidth={2}
                    />
                  </>
                )}

                {/* Probe line */}
                <line
                  x1={probeX}
                  x2={probeX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--accent-primary)"
                  strokeWidth={1.2}
                  strokeOpacity={0.45}
                />
              </g>

              {!isCompact && <ChartCalloutLayer callouts={resolvedCallouts} />}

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
                tickFormat={(v) => `${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
              />

              {/* Click-to-probe overlay */}
              <rect
                x={0}
                y={0}
                width={innerWidth}
                height={innerHeight}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onPointerDown={(e) => handlePointerProbe(e, innerWidth)}
              />
            </Group>
          );
        }}
      </PlotFrame>

      {/* Bottom Panel: Total Revenue vs Total Cost */}
      <PlotFrame
        title="Total revenue, total cost, variable cost, and profit or loss gap"
        height={bottomHeight}
        minHeight={180}
        margin={{ top: 18, right: 24, bottom: 52, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, totalYMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const probeX = xScale(computed.probe.q);
          const probeTrY = yScale(Math.max(0, computed.probe.tr));
          const probeTcY = yScale(computed.probe.tc);
          const probeStroke = decisionColor(computed.probe.decision.decision);

          // Profit lens region (where TR >= TC)
          const profitLens = computed.profitBand
            ? points.filter(
                (p) =>
                  p.q >= computed.profitBand!.lowerQ - 0.5 &&
                  p.q <= computed.profitBand!.upperQ + 0.5 &&
                  p.tr >= p.tc - 1,
              )
            : [];

          const calloutRequests: CalloutRequest[] = [];
          const avoidPoints: CalloutPoint[] = [
            { x: probeX, y: probeTrY },
            { x: probeX, y: probeTcY },
          ];
          const midProbeY = (probeTrY + probeTcY) / 2;
          const profitPrefix = computed.probe.profit >= 0 ? '+$' : '-$';
          calloutRequests.push({
            id: 'probe-gap',
            target: { x: probeX, y: midProbeY },
            lines: [
              {
                text: `π(${computed.probe.q.toFixed(0)}) ${profitPrefix}${Math.abs(computed.probe.profit).toFixed(0)}`,
                fill: probeStroke,
              },
            ],
            preferredPlacements: ['right', 'left', 'top-right', 'top-left'],
            priority: 3,
            stroke: probeStroke,
          });

          const curveSamples: CalloutPoint[] = points
            .filter((_, i) => i % 10 === 0)
            .map((p) => ({ x: xScale(p.q), y: yScale(p.tc) }));

          const resolvedCallouts = !isCompact
            ? resolveCalloutLayout({
                requests: calloutRequests,
                avoidPoints,
                curveSamples,
                innerWidth,
                innerHeight,
              })
            : [];

          return (
            <Group left={margin.left} top={margin.top}>
              <defs>
                <clipPath id={bottomClipId}>
                  <rect x={0} y={0} width={innerWidth} height={innerHeight} />
                </clipPath>
              </defs>

              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 3 : 4}
              />
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              <text
                x={6}
                y={13}
                fontSize={11}
                fontFamily="var(--font-sans)"
                fontWeight={500}
                fill="var(--text-secondary)"
              >
                Total revenue &amp; total cost ($)
              </text>

              <g clipPath={`url(#${bottomClipId})`}>
                {/* Shaded profit lens where TR >= TC */}
                {profitLens.length >= 2 && (
                  <AreaClosed
                    data={profitLens}
                    x={(d) => xScale(d.q)}
                    y0={(d) => yScale(d.tc)}
                    y1={(d) => yScale(d.tr)}
                    yScale={yScale}
                    curve={curveMonotoneX}
                    fill="var(--semantic-positive)"
                    fillOpacity={0.14}
                  />
                )}

                {/* Breakeven vertical lines */}
                {computed.breakevenQuantities.map((beq) => (
                  <line
                    key={beq.toFixed(2)}
                    x1={xScale(beq)}
                    x2={xScale(beq)}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--text-muted)"
                    strokeDasharray="2,4"
                    strokeOpacity={0.45}
                  />
                ))}

                {/* TFC horizontal */}
                <LinePath
                  data={points}
                  x={(d) => xScale(d.q)}
                  y={(d) => yScale(d.tfc)}
                  stroke="var(--text-muted)"
                  strokeWidth={1.3}
                  strokeDasharray="2,3"
                />

                {/* TVC */}
                <LinePath
                  data={points}
                  x={(d) => xScale(d.q)}
                  y={(d) => yScale(d.tvc)}
                  curve={curveMonotoneX}
                  stroke="var(--text-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="5,3"
                />

                {/* TC */}
                <LinePath
                  data={points}
                  x={(d) => xScale(d.q)}
                  y={(d) => yScale(d.tc)}
                  curve={curveMonotoneX}
                  stroke="var(--text-primary)"
                  strokeWidth={2.1}
                />

                {/* TR */}
                <LinePath
                  data={points}
                  x={(d) => xScale(d.q)}
                  y={(d) => yScale(d.tr)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />

                {/* Optimal Q* reference */}
                {computed.qStar > 0 && (
                  <line
                    x1={xScale(computed.qStar)}
                    x2={xScale(computed.qStar)}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--border-strong)"
                    strokeDasharray="3,3"
                  />
                )}

                {/* Probe profit/loss vertical bracket */}
                <line
                  x1={probeX}
                  x2={probeX}
                  y1={probeTrY}
                  y2={probeTcY}
                  stroke={probeStroke}
                  strokeWidth={3}
                />
                <circle
                  cx={probeX}
                  cy={probeTrY}
                  r={4.2}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.4}
                />
                <circle
                  cx={probeX}
                  cy={probeTcY}
                  r={4.2}
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth={2}
                />
              </g>

              {!isCompact && <ChartCalloutLayer callouts={resolvedCallouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 3 : 4}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => {
                  const n = Number(v);
                  return n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${n.toFixed(0)}`;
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
                tickFormat={(v) => `${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Output quantity (Q) — click either panel to move probe"
                labelOffset={28}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              <rect
                x={0}
                y={0}
                width={innerWidth}
                height={innerHeight}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onPointerDown={(e) => handlePointerProbe(e, innerWidth)}
              />
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        {isLrac ? (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
              LRAC envelope
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[1.5px] w-5 bg-[var(--text-muted)]" />
              Plant curves (SATC₁–SATC₅)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/15" />
              Economies of scale
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--series-secondary)]/40 bg-[var(--series-secondary)]/15" />
              Diseconomies of scale
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
              {isImperfect ? 'P / AR (demand) & TR' : 'P = MR & TR'}
            </span>
            {isImperfect && (
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--accent-primary)]" />
                MR
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
              SMC
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2px] w-5 bg-[var(--text-primary)]" />
              ATC &amp; TC
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t-[1.7px] border-dashed border-[var(--text-secondary)]" />
              AVC &amp; TVC
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t border-dotted border-[var(--text-muted)]" />
              TFC
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/15" />
              Economic profit
            </span>
          </>
        )}
      </div>
    </div>
  );
}
