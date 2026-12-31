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
import {
  EV_BRIDGE_VIEW_MODES,
  type BridgeStepKind,
  type EvBridgeParams,
  type EvBridgeResult,
} from '@/math/equities/ev-book-market-bridge';

function getStepFill(kind: BridgeStepKind, id: string): string {
  if (id === 'ev') return 'var(--series-secondary)';
  switch (kind) {
    case 'total':
      return 'var(--accent-primary)';
    case 'add':
      return 'var(--series-secondary)';
    case 'sub':
      return 'var(--semantic-positive)';
    case 'negative-base':
      return 'var(--semantic-negative)';
    case 'base':
    default:
      return 'var(--text-secondary)';
  }
}

function formatCompactAmount(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  if (abs >= 100) return val.toFixed(0);
  if (abs >= 10) return val.toFixed(1);
  return val.toFixed(2);
}

function formatSignedAmount(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${formatCompactAmount(val)}`;
}

export function EvBookMarketBridgeChart({
  params,
  computed,
  height = 400,
}: VisualizerChartProps<EvBridgeParams, EvBridgeResult>) {
  const showPeers = Math.round(params.viewMode) === EV_BRIDGE_VIEW_MODES.PEERS;

  const brwPeer = computed.peers.find((p) => p.id === 'brw');

  return (
    <div>
      {/* Quiet contextual summary strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        {showPeers ? (
          <>
            <span className="font-medium text-[var(--text-primary)]">
              Currency-neutral peer comparison (LM 5 case studies vs active firm)
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              Lowest EV/EBITDA: {computed.lowestEvEbitdaPeerLabel}
              {brwPeer?.reportedPe && brwPeer?.adjustedPe
                ? ` · BRW P/E ${brwPeer.reportedPe.toFixed(2)}x → ${brwPeer.adjustedPe.toFixed(2)}x`
                : ''}
            </span>
          </>
        ) : (
          <>
            <span className="font-medium text-[var(--text-primary)]">
              {computed.isNetCash
                ? 'Net-cash structure: excess cash reduces EV below market cap'
                : !computed.pbValid
                  ? 'Negative book equity: market cap diverges cleanly from BVE'
                  : 'Capital-structure bridge from book equity to enterprise value'}
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              MVE {formatCompactAmount(computed.marketCap)}M · Net debt{' '}
              {formatSignedAmount(computed.netDebt)}M · EV{' '}
              {formatCompactAmount(computed.enterpriseValue)}M
            </span>
          </>
        )}
      </div>

      {showPeers ? (
        <PeerMultiplesPlot computed={computed} height={Math.max(270, height - 96)} />
      ) : (
        <CapitalBridgePlot computed={computed} height={Math.max(270, height - 96)} />
      )}

      {/* Quiet inline legend */}
      {showPeers ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            EV / EBITDA
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--text-muted)] opacity-50" />
            Reported trailing P/E
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Adjusted trailing P/E
          </span>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--text-secondary)]" />
            Book equity (BVE)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Market cap (MVE)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Additions &amp; EV total
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
            Deductions (−Cash / disc.)
          </span>
          {!computed.pbValid && (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
              Negative BVE
            </span>
          )}
        </div>
      )}

      {/* Compact currency-neutral peer snapshot strip beneath Bridge view */}
      {!showPeers && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {computed.peers.map((peer) => {
            const isActive = peer.id === 'active';
            const isBrw = peer.id === 'brw';
            return (
              <div
                key={peer.id}
                className={`rounded-[8px] border px-3 py-2 text-[11px] ${
                  isActive
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-page)]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between font-medium text-[var(--text-primary)]">
                  <span>{peer.label}</span>
                  {peer.isNetCash && (
                    <span className="font-mono-num text-[10px] text-[var(--semantic-positive)]">
                      Net cash
                    </span>
                  )}
                </div>
                <div className="font-mono-num flex items-center justify-between text-[var(--text-secondary)]">
                  <span>EV/EBITDA</span>
                  <span>{peer.evToEbitda !== null ? `${peer.evToEbitda.toFixed(2)}x` : '—'}</span>
                </div>
                <div className="font-mono-num flex items-center justify-between text-[var(--text-secondary)]">
                  <span>{isBrw ? 'Adj. P/E' : 'P/E'}</span>
                  <span
                    className={
                      isBrw ? 'font-medium text-[var(--series-secondary)]' : undefined
                    }
                  >
                    {peer.adjustedPe !== null ? `${peer.adjustedPe.toFixed(2)}x` : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CapitalBridgePlot({
  computed,
  height,
}: {
  computed: EvBridgeResult;
  height: number;
}) {
  const steps = computed.bridgeSteps;
  const allValues = [0];
  for (const s of steps) {
    allValues.push(s.start, s.end);
  }
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(20, rawMax - rawMin);
  const domainMin = rawMin < 0 ? rawMin - span * 0.22 : 0;
  const domainMax = rawMax + span * 0.24;

  return (
    <PlotFrame
      title="Capital-structure waterfall bridge from book value of equity to enterprise value"
      height={height}
      margin={{ top: 24, right: 20, bottom: 60, left: 62 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const xScale = scaleBand<string>({
          domain: steps.map((s) => s.shortLabel),
          range: [0, innerWidth],
          padding: 0.24,
        });
        const yScale = scaleLinear<number>({
          domain: [domainMin, domainMax],
          range: [innerHeight, 0],
          nice: true,
        });

        const zeroY = yScale(0);
        const barBoxes: CalloutBox[] = [];
        const calloutRequests: CalloutRequest[] = [];

        steps.forEach((step) => {
          const bx = xScale(step.shortLabel) ?? 0;
          const bw = xScale.bandwidth();
          const yStart = yScale(step.start);
          const yEnd = yScale(step.end);
          const topY = Math.min(yStart, yEnd);
          const rectH = Math.max(Math.abs(yEnd - yStart), 2);

          barBoxes.push({ x: bx, y: topY, width: bw, height: rectH });

          const isKey =
            step.id === 'bve' || step.id === 'mve' || step.id === 'ev' || step.id === 'cash';
          if (!isCompact || isKey) {
            const isTotal = step.kind === 'total' || step.kind === 'base' || step.kind === 'negative-base';
            const valueText = isTotal
              ? formatCompactAmount(step.end)
              : formatSignedAmount(step.delta);
            const goesDown = step.end < step.start || (step.id === 'bve' && step.end < 0);

            calloutRequests.push({
              id: step.id,
              target: { x: bx + bw / 2, y: goesDown ? topY + rectH : topY },
              lines: [
                {
                  text: valueText,
                  fill:
                    step.id === 'ev'
                      ? 'var(--series-secondary)'
                      : step.kind === 'negative-base'
                        ? 'var(--semantic-negative)'
                        : step.kind === 'sub'
                          ? 'var(--semantic-positive)'
                          : 'var(--text-secondary)',
                },
              ],
              preferredPlacements: goesDown ? ['below', 'above'] : ['above', 'below'],
              priority: step.id === 'ev' || step.id === 'mve' ? 10 : step.id === 'bve' ? 8 : 3,
              fontSize: 11,
              lineHeight: 13,
              padX: 4,
              padY: 2,
              gapX: 0,
              gapY: 5,
            });
          }
        });

        const callouts = resolveCalloutLayout({
          requests: calloutRequests,
          avoidBoxes: barBoxes,
          innerWidth,
          innerHeight,
          boxMargin: 3,
          edgePad: 4,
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

            {/* Strong zero baseline so negative BVE and net-cash shifts read unambiguously */}
            <line
              x1={0}
              x2={innerWidth}
              y1={zeroY}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1.2}
            />

            {/* Connector lines between sequential floating waterfall steps */}
            {steps.slice(0, -1).map((step, idx) => {
              const next = steps[idx + 1];
              if (!next) return null;
              // Skip connector into standalone total bars (MVE and EV anchor at 0)
              const x1 = (xScale(step.shortLabel) ?? 0) + xScale.bandwidth();
              const x2 = xScale(next.shortLabel) ?? 0;
              const yConn = yScale(step.end);
              return (
                <line
                  key={`conn-${step.id}-${next.id}`}
                  x1={x1}
                  x2={x2}
                  y1={yConn}
                  y2={yConn}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="2,2"
                />
              );
            })}

            {steps.map((step, idx) => {
              const rect = barBoxes[idx];
              if (!rect) return null;
              const fill = getStepFill(step.kind, step.id);
              const isZeroDelta = Math.abs(step.delta) < 1e-6 && step.kind !== 'total';
              return (
                <rect
                  key={step.id}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={isZeroDelta ? 2 : rect.height}
                  rx={3}
                  fill={fill}
                  fillOpacity={
                    step.id === 'ev' || step.id === 'mve'
                      ? 0.92
                      : isZeroDelta
                        ? 0.35
                        : 0.82
                  }
                />
              );
            })}

            <ChartCalloutLayer callouts={callouts} />

            <AxisLeft
              scale={yScale}
              numTicks={isCompact ? 4 : 5}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickFormat={(v) => formatCompactAmount(Number(v))}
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
              label="Value bridge component (millions)"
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
  );
}

function PeerMultiplesPlot({
  computed,
  height,
}: {
  computed: EvBridgeResult;
  height: number;
}) {
  const peers = computed.peers;
  const values: number[] = [];
  for (const p of peers) {
    if (p.evToEbitda !== null && Number.isFinite(p.evToEbitda)) values.push(p.evToEbitda);
    if (p.reportedPe !== null && Number.isFinite(p.reportedPe)) values.push(p.reportedPe);
    if (p.adjustedPe !== null && Number.isFinite(p.adjustedPe)) values.push(p.adjustedPe);
  }
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(10, ...values);
  const domainMin = rawMin < 0 ? rawMin * 1.2 : 0;
  const domainMax = rawMax * 1.22;

  return (
    <PlotFrame
      title="Peer multiple comparison across EV/EBITDA, reported trailing P/E, and adjusted trailing P/E"
      height={height}
      margin={{ top: 24, right: 20, bottom: 60, left: 54 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const peerScale = scaleBand<string>({
          domain: peers.map((p) => p.label),
          range: [0, innerWidth],
          padding: 0.24,
        });
        const seriesKeys = ['evEbitda', 'repPe', 'adjPe'] as const;
        const innerScale = scaleBand<string>({
          domain: [...seriesKeys],
          range: [0, peerScale.bandwidth()],
          padding: 0.14,
        });
        const yScale = scaleLinear<number>({
          domain: [domainMin, domainMax],
          range: [innerHeight, 0],
          nice: true,
        });

        const zeroY = yScale(0);
        const barBoxes: CalloutBox[] = [];
        const calloutRequests: CalloutRequest[] = [];

        return (
          <Group left={margin.left} top={margin.top}>
            <GridRows
              scale={yScale}
              width={innerWidth}
              stroke="var(--border-hairline)"
              strokeDasharray="2,3"
              numTicks={isCompact ? 4 : 5}
            />

            <line
              x1={0}
              x2={innerWidth}
              y1={zeroY}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1.2}
            />

            {peers.map((peer) => {
              const gx = peerScale(peer.label) ?? 0;
              const isActive = peer.id === 'active';
              const entries: Array<{
                key: (typeof seriesKeys)[number];
                val: number | null;
                fill: string;
                opacity: number;
                textColor: string;
                priority: number;
              }> = [
                {
                  key: 'evEbitda',
                  val: peer.evToEbitda,
                  fill: 'var(--accent-primary)',
                  opacity: isActive ? 0.95 : 0.84,
                  textColor: 'var(--accent-primary)',
                  priority: isActive ? 9 : 6,
                },
                {
                  key: 'repPe',
                  val: peer.reportedPe,
                  fill: 'var(--text-muted)',
                  opacity: 0.45,
                  textColor: 'var(--text-muted)',
                  priority: peer.id === 'brw' ? 7 : 2,
                },
                {
                  key: 'adjPe',
                  val: peer.adjustedPe,
                  fill: 'var(--series-secondary)',
                  opacity: isActive ? 0.95 : 0.88,
                  textColor: 'var(--series-secondary)',
                  priority: peer.id === 'brw' || isActive ? 10 : 5,
                },
              ];

              return (
                <Group key={peer.id} left={gx}>
                  {entries.map((entry) => {
                    const bx = innerScale(entry.key) ?? 0;
                    const bw = innerScale.bandwidth();
                    const worldX = gx + bx;

                    if (entry.val === null || !Number.isFinite(entry.val)) {
                      return (
                        <text
                          key={entry.key}
                          x={bx + bw / 2}
                          y={zeroY - 6}
                          fontSize={9}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-muted)"
                          textAnchor="middle"
                        >
                          N/M
                        </text>
                      );
                    }

                    const yVal = yScale(entry.val);
                    const topY = Math.min(yVal, zeroY);
                    const bh = Math.max(Math.abs(zeroY - yVal), 2);
                    barBoxes.push({ x: worldX, y: topY, width: bw, height: bh });

                    if (!isCompact || entry.key !== 'repPe') {
                      const isNeg = entry.val < 0;
                      calloutRequests.push({
                        id: `${peer.id}-${entry.key}`,
                        target: { x: worldX + bw / 2, y: isNeg ? topY + bh : topY },
                        lines: [{ text: `${entry.val.toFixed(1)}x`, fill: entry.textColor }],
                        preferredPlacements: isNeg ? ['below', 'above'] : ['above', 'below'],
                        priority: entry.priority,
                        fontSize: 10,
                        lineHeight: 12,
                        padX: 3,
                        padY: 2,
                        gapX: 0,
                        gapY: 4,
                      });
                    }

                    return (
                      <rect
                        key={entry.key}
                        x={bx}
                        y={topY}
                        width={bw}
                        height={bh}
                        rx={3}
                        fill={entry.fill}
                        fillOpacity={entry.opacity}
                      />
                    );
                  })}
                </Group>
              );
            })}

            <ChartCalloutLayer
              callouts={resolveCalloutLayout({
                requests: calloutRequests,
                avoidBoxes: barBoxes,
                innerWidth,
                innerHeight,
                boxMargin: 3,
                edgePad: 4,
              }).map((c) => {
                const edge = closestPointOnBox(c.box, c.target);
                const displaced =
                  Math.abs(edge.x - c.target.x) > 4 || Math.abs(edge.y - c.target.y) > 12;
                return { ...c, showLeader: displaced };
              })}
            />

            <AxisLeft
              scale={yScale}
              numTicks={isCompact ? 4 : 5}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickFormat={(v) => `${Number(v).toFixed(0)}x`}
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
              scale={peerScale}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickLabelProps={() => ({
                fill: 'var(--text-muted)',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                textAnchor: 'middle',
              })}
              label="Currency-neutral peer comparison (valuation multiple)"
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
  );
}
