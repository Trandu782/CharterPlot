'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type { TwrMwrAnalytics, TwrMwrParams } from '@/math/quant/twr-mwr';

function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}$${k >= 10 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

function formatPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return 'n/a';
  const sign = value > 0 ? '+' : '';
  return `${sign}${(value * 100).toFixed(digits)}%`;
}

export function TwrMwrChart({
  computed,
  height = 460,
}: VisualizerChartProps<TwrMwrParams, TwrMwrAnalytics>) {
  const effectiveHeight = height <= 260 ? height : Math.max(height, 460);
  const timeline = computed.timeline;
  const curve = computed.npvCurvePoints;
  const [xMin, xMax] = computed.npvDomain;

  // Top panel Y domain (portfolio AUM)
  const maxAum = Math.max(
    1,
    ...timeline.flatMap((pt) => [pt.preFlowValue, pt.postFlowValue, Math.abs(pt.externalFlow)]),
  );
  const aumMax = maxAum * 1.24;

  // Bottom panel Y domain (NPV)
  const npvValues = curve.map((p) => p.npv).filter(Number.isFinite);
  const rawNpvMin = npvValues.length > 0 ? Math.min(0, ...npvValues) : -1;
  const rawNpvMax = npvValues.length > 0 ? Math.max(0, ...npvValues) : 1;
  const npvPad = Math.max(10, (rawNpvMax - rawNpvMin) * 0.14);
  const npvMin = rawNpvMin - npvPad;
  const npvMax = rawNpvMax + npvPad;

  const isSubAnnual = computed.periodsPerYear > 1;
  const periodLabel = isSubAnnual
    ? `per ${12 / computed.periodsPerYear}-mo period`
    : 'annual';

  const gapPositive = computed.timingSpreadPeriodic >= 0;
  const spreadColor = gapPositive ? 'var(--semantic-positive)' : 'var(--semantic-negative)';

  return (
    <div>
      <PlotFrame
        title="Portfolio AUM cash-flow timeline and NPV root-finding curve"
        height={effectiveHeight}
        margin={{ top: 28, right: 24, bottom: 54, left: 66 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const panelGap = isCompact ? 42 : 58;
          const usableHeight = Math.max(100, innerHeight - panelGap);
          const topHeight = Math.round(usableHeight * 0.44);
          const bottomTop = topHeight + panelGap;
          const bottomHeight = Math.max(50, usableHeight - topHeight);

          // Scales for Top Panel (AUM & Cash-Flow Timeline)
          const tScale = scaleLinear<number>({
            domain: [-0.45, 3.45],
            range: [0, innerWidth],
          });
          const aumScale = scaleLinear<number>({
            domain: [0, aumMax],
            range: [topHeight, 0],
            nice: true,
          });

          const barGroupWidth = Math.min(54, Math.max(22, innerWidth * 0.085));
          const subBarW = barGroupWidth * 0.46;

          // Scales for Bottom Panel (NPV curve)
          const rScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const npvScale = scaleLinear<number>({
            domain: [npvMin, npvMax],
            range: [bottomHeight, 0],
            nice: true,
          });
          const zeroY = npvScale(0);

          const mwrX = Number.isFinite(computed.periodicMwr)
            ? rScale(computed.periodicMwr)
            : null;
          const twrX = rScale(computed.periodicTwr);
          const arithX = rScale(computed.arithmeticMean);

          // Shaded horizontal timing-spread ribbon on bottom panel
          const showSpreadBand =
            mwrX !== null && Math.abs(computed.periodicMwr - computed.periodicTwr) > 0.001;
          const bandLeft = showSpreadBand ? Math.min(mwrX, twrX) : 0;
          const bandWidth = showSpreadBand ? Math.abs(mwrX - twrX) : 0;

          // Curve samples for collision avoidance on bottom panel
          const curveSamples = curve
            .filter((_, i) => i % 4 === 0)
            .map((p) => ({ x: rScale(p.rate), y: npvScale(p.npv) }));

          const calloutRequests: CalloutRequest[] = [];
          const avoidPoints: Array<{ x: number; y: number }> = [{ x: twrX, y: zeroY }];

          if (mwrX !== null && computed.mwrConverged) {
            avoidPoints.push({ x: mwrX, y: zeroY });
            calloutRequests.push({
              id: 'mwr-callout',
              target: { x: mwrX, y: zeroY },
              lines: [
                {
                  text: `r_MW ${formatPct(computed.periodicMwr, 2)}`,
                  fill: 'var(--series-secondary)',
                },
                ...(isSubAnnual
                  ? [
                      {
                        text: `Ann. ${formatPct(computed.annualizedMwr, 2)}`,
                        fill: 'var(--text-secondary)',
                      },
                    ]
                  : []),
              ],
              preferredPlacements: ['top-right', 'bottom-right', 'top-left', 'bottom-left'],
              priority: 2,
              stroke: 'var(--series-secondary)',
            });
          }

          calloutRequests.push({
            id: 'twr-callout',
            target: { x: twrX, y: Math.min(bottomHeight - 16, Math.max(16, npvScale(computed.npvAtTwr))) },
            lines: [
              {
                text: `r_TW ${formatPct(computed.periodicTwr, 2)}`,
                fill: 'var(--semantic-positive)',
              },
              ...(isSubAnnual
                ? [
                    {
                      text: `Ann. ${formatPct(computed.annualizedTwr, 2)}`,
                      fill: 'var(--text-secondary)',
                    },
                  ]
                : []),
            ],
            preferredPlacements: ['bottom-left', 'top-left', 'bottom-right', 'top-right'],
            priority: 1,
            stroke: 'var(--semantic-positive)',
          });

          const callouts = !isCompact
            ? resolveCalloutLayout({
                requests: calloutRequests,
                avoidPoints,
                curveSamples,
                innerWidth,
                innerHeight: bottomHeight,
                edgePad: 6,
              })
            : [];

          return (
            <Group left={margin.left} top={margin.top}>
              {/* ── TOP PANEL: PORTFOLIO AUM & EXTERNAL CASH-FLOW TIMELINE ── */}
              <g>
                <text
                  x={0}
                  y={-10}
                  fontSize={12}
                  fontFamily="var(--font-sans)"
                  fontWeight={500}
                  fill="var(--text-primary)"
                >
                  Portfolio value &amp; cash-flow timing
                </text>
                {computed.anyWithdrawalClamped && (
                  <text
                    x={innerWidth}
                    y={-10}
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    textAnchor="end"
                    fill="var(--semantic-negative)"
                  >
                    Withdrawal capped at balance
                  </text>
                )}

                <GridRows
                  scale={aumScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 3 : 4}
                />

                {/* Subperiod return connectors & badges between bars */}
                {[1, 2, 3].map((idx) => {
                  const prev = timeline[idx - 1];
                  const curr = timeline[idx];
                  if (!prev || !curr) return null;
                  const x1 = tScale(idx - 1) + (idx - 1 === 0 ? barGroupWidth * 0.24 : barGroupWidth * 0.5);
                  const x2 = tScale(idx) - (idx === 3 ? barGroupWidth * 0.24 : barGroupWidth * 0.5);
                  const y1 = aumScale(prev.postFlowValue);
                  const y2 = aumScale(curr.preFlowValue);
                  const midX = (x1 + x2) / 2;
                  const midY = Math.min(y1, y2) - 10;
                  const isPos = curr.subperiodReturn >= 0;
                  return (
                    <g key={`link-${idx}`}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="var(--border-strong)"
                        strokeWidth={1.25}
                        strokeDasharray="3,3"
                      />
                      <rect
                        x={midX - 24}
                        y={Math.max(-2, midY - 9)}
                        width={48}
                        height={16}
                        rx={4}
                        fill="var(--bg-surface)"
                        stroke="var(--border-hairline)"
                      />
                      <text
                        x={midX}
                        y={Math.max(9, midY + 2)}
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        textAnchor="middle"
                        fill={isPos ? 'var(--semantic-positive)' : 'var(--semantic-negative)'}
                      >
                        {formatPct(curr.subperiodReturn, 0)}
                      </text>
                    </g>
                  );
                })}

                {/* Bars at t = 0, 1, 2, 3 */}
                {timeline.map((pt) => {
                  const cx = tScale(pt.period);
                  const hasInterimFlow = (pt.period === 1 || pt.period === 2) && Math.abs(pt.externalFlow) > 1e-6;
                  const baseY = aumScale(0);

                  if (pt.period === 0 || pt.period === 3) {
                    const w = barGroupWidth * 0.58;
                    const yTop = aumScale(pt.postFlowValue);
                    const h = Math.max(1, baseY - yTop);
                    const fill =
                      pt.period === 0
                        ? 'var(--accent-primary)'
                        : computed.totalInvestmentGain >= 0
                          ? 'var(--semantic-positive)'
                          : 'var(--accent-primary)';
                    return (
                      <g key={pt.period}>
                        <rect
                          x={cx - w / 2}
                          y={yTop}
                          width={w}
                          height={h}
                          rx={2}
                          fill={fill}
                          fillOpacity={pt.period === 0 ? 0.9 : 0.88}
                        />
                        <text
                          x={cx}
                          y={yTop - 5}
                          fontSize={10.5}
                          fontFamily="var(--font-mono)"
                          textAnchor="middle"
                          fill="var(--text-primary)"
                        >
                          {formatCompactCurrency(pt.postFlowValue)}
                        </text>
                      </g>
                    );
                  }

                  // Interim periods t = 1, 2: show pre-flow bar + stacked/adjacent post-flow bar
                  const preTop = aumScale(pt.preFlowValue);
                  const preH = Math.max(1, baseY - preTop);
                  const postTop = aumScale(pt.postFlowValue);
                  const postH = Math.max(1, baseY - postTop);
                  const isContribution = pt.externalFlow > 0;
                  const flowY = isContribution ? postTop : preTop;
                  const flowH = Math.abs(postTop - preTop);

                  if (!hasInterimFlow) {
                    const w = barGroupWidth * 0.58;
                    return (
                      <g key={pt.period}>
                        <rect
                          x={cx - w / 2}
                          y={preTop}
                          width={w}
                          height={preH}
                          rx={2}
                          fill="var(--accent-primary)"
                          fillOpacity={0.62}
                        />
                        <text
                          x={cx}
                          y={preTop - 5}
                          fontSize={10.5}
                          fontFamily="var(--font-mono)"
                          textAnchor="middle"
                          fill="var(--text-secondary)"
                        >
                          {formatCompactCurrency(pt.preFlowValue)}
                        </text>
                      </g>
                    );
                  }

                  return (
                    <g key={pt.period}>
                      {/* Pre-flow value bar */}
                      <rect
                        x={cx - subBarW - 1}
                        y={preTop}
                        width={subBarW}
                        height={preH}
                        rx={2}
                        fill="var(--accent-primary)"
                        fillOpacity={0.38}
                        stroke="var(--accent-primary)"
                        strokeOpacity={0.4}
                        strokeWidth={1}
                      />
                      {/* Post-flow value bar: retained base + external flow highlight */}
                      <rect
                        x={cx + 1}
                        y={isContribution ? preTop : postTop}
                        width={subBarW}
                        height={isContribution ? preH : postH}
                        rx={2}
                        fill="var(--accent-primary)"
                        fillOpacity={0.85}
                      />
                      <rect
                        x={cx + 1}
                        y={flowY}
                        width={subBarW}
                        height={Math.max(2, flowH)}
                        rx={2}
                        fill={isContribution ? 'var(--series-secondary)' : 'var(--semantic-negative)'}
                        fillOpacity={isContribution ? 0.92 : 0.72}
                      />
                      <text
                        x={cx + 1 + subBarW / 2}
                        y={Math.min(postTop, preTop) - 5}
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        textAnchor="middle"
                        fill={isContribution ? 'var(--series-secondary)' : 'var(--semantic-negative)'}
                      >
                        {pt.externalFlow > 0 ? '+' : ''}
                        {formatCompactCurrency(pt.externalFlow)}
                      </text>
                    </g>
                  );
                })}

                <AxisLeft
                  scale={aumScale}
                  numTicks={isCompact ? 3 : 4}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => formatCompactCurrency(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />

                <AxisBottom
                  top={topHeight}
                  scale={tScale}
                  tickValues={[0, 1, 2, 3]}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => {
                    const idx = Number(v);
                    if (isSubAnnual) return `t=${idx} (${(idx * 12) / computed.periodsPerYear}m)`;
                    return `t=${idx} (Yr ${idx})`;
                  }}
                  tickLabelProps={() => ({
                    fill: 'var(--text-secondary)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                />
              </g>

              {/* ── BOTTOM PANEL: NPV(r) ROOT-FINDING CURVE ── */}
              <Group top={bottomTop}>
                <text
                  x={0}
                  y={isCompact ? -7 : -12}
                  fontSize={isCompact ? 10.5 : 12}
                  fontFamily="var(--font-sans)"
                  fontWeight={500}
                  fill="var(--text-primary)"
                >
                  NPV(r) curve &amp; return markers ({periodLabel})
                </text>
                {computed.mwrHasMultipleRoots && (
                  <text
                    x={innerWidth}
                    y={-12}
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    textAnchor="end"
                    fill="var(--semantic-negative)"
                  >
                    {computed.mwrSignChanges} sign changes — multiple roots possible
                  </text>
                )}

                <GridRows
                  scale={npvScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 3 : 4}
                />
                <GridColumns
                  scale={rScale}
                  height={bottomHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Timing-gap band between r_TW and r_MW */}
                {showSpreadBand && (
                  <rect
                    x={bandLeft}
                    y={0}
                    width={Math.max(1, bandWidth)}
                    height={bottomHeight}
                    fill={spreadColor}
                    fillOpacity={0.09}
                  />
                )}

                {/* Subtle area under curve to zero baseline */}
                <AreaClosed
                  data={curve}
                  x={(d) => rScale(d.rate)}
                  y0={() => zeroY}
                  y1={(d) => npvScale(d.npv)}
                  yScale={npvScale}
                  curve={curveMonotoneX}
                  fill="var(--accent-primary)"
                  fillOpacity={0.05}
                />

                {/* NPV = 0 horizontal axis */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={zeroY}
                  y2={zeroY}
                  stroke="var(--border-strong)"
                  strokeWidth={1.3}
                />

                {/* Arithmetic mean marker (subtle dotted) */}
                {arithX >= 0 && arithX <= innerWidth && (
                  <line
                    x1={arithX}
                    x2={arithX}
                    y1={0}
                    y2={bottomHeight}
                    stroke="var(--text-muted)"
                    strokeWidth={1.2}
                    strokeDasharray="2,3"
                  />
                )}

                {/* TWR vertical reference marker */}
                <line
                  x1={twrX}
                  x2={twrX}
                  y1={0}
                  y2={bottomHeight}
                  stroke="var(--semantic-positive)"
                  strokeWidth={1.6}
                  strokeDasharray="5,4"
                />

                {/* MWR vertical reference marker */}
                {mwrX !== null && computed.mwrConverged && (
                  <line
                    x1={mwrX}
                    x2={mwrX}
                    y1={0}
                    y2={bottomHeight}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.6}
                    strokeDasharray="4,3"
                  />
                )}

                {/* NPV(r) curve */}
                <LinePath
                  data={curve}
                  x={(d) => rScale(d.rate)}
                  y={(d) => npvScale(d.npv)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                />

                {/* Point marker at NPV(r_TW) */}
                <circle
                  cx={twrX}
                  cy={Math.min(bottomHeight, Math.max(0, npvScale(computed.npvAtTwr)))}
                  r={4.2}
                  fill="var(--bg-surface)"
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                />

                {/* Root pin marker at (r_MW, 0) */}
                {mwrX !== null && computed.mwrConverged && (
                  <circle
                    cx={mwrX}
                    cy={zeroY}
                    r={5.5}
                    fill="var(--series-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.8}
                  />
                )}

                {/* Collision-free callouts */}
                {!isCompact && callouts.length > 0 && (
                  <ChartCalloutLayer callouts={callouts} />
                )}

                <AxisLeft
                  scale={npvScale}
                  numTicks={isCompact ? 3 : 4}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => formatCompactCurrency(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />

                <AxisBottom
                  top={bottomHeight}
                  scale={rScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label={`Discount rate r (${periodLabel})`}
                  labelOffset={28}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          NPV(r) / AUM balance
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Contributions &amp; r_MW root
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Time-weighted (r_TW)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dotted border-[var(--text-muted)]" />
          Arithmetic mean ({(computed.arithmeticMean * 100).toFixed(1)}%)
        </span>
      </div>
    </div>
  );
}
