'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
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
  APT_FOUR_FACTOR_VIEW_MODES,
  type AptFourFactorParams,
  type AptFourFactorResult,
  type WaterfallStepKind,
} from '@/math/equities/apt-four-factor';

function fmtPct(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(decimals)}%`;
}

function fmtSignedPct(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const pct = value * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(decimals)}%`;
}

function fmtSignedBps(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const bps = value * 10000;
  const sign = bps > 0 ? '+' : '';
  return `${sign}${bps.toFixed(0)} bps`;
}

function getStepFill(kind: WaterfallStepKind): string {
  switch (kind) {
    case 'base':
      return 'var(--text-secondary)';
    case 'market':
      return 'var(--accent-primary)';
    case 'add':
      return 'var(--series-secondary)';
    case 'sub':
      return 'var(--semantic-positive)';
    case 'total':
    default:
      return 'var(--accent-primary)';
  }
}

export function AptFourFactorChart({
  params,
  computed,
  height = 400,
}: VisualizerChartProps<AptFourFactorParams, AptFourFactorResult>) {
  const showBetasPeers =
    Math.round(params.viewMode) === APT_FOUR_FACTOR_VIEW_MODES.BETAS_PEERS;

  const activeLabel = computed.matchedPeerTicker
    ? `${computed.matchedPeerTicker} (Exhibit 9)`
    : 'Custom factor profile';

  return (
    <div>
      {/* Quiet contextual summary strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {showBetasPeers
            ? `Factor beta profile and Exhibit 9 peers · ${activeLabel}`
            : `Cost-of-equity attribution waterfall vs CAPM · ${activeLabel}`}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          CAPM {fmtPct(computed.capmExpectedReturn)} → 4-Factor{' '}
          {fmtPct(computed.fourFactorExpectedReturn)} (
          {fmtSignedBps(computed.styleOffsetTotal)})
        </span>
      </div>

      {showBetasPeers ? (
        <FactorBetasPeersView
          computed={computed}
          height={Math.max(240, height - 132)}
        />
      ) : (
        <CostWaterfallPlot
          computed={computed}
          height={Math.max(270, height - 92)}
        />
      )}

      {/* Quiet inline legend */}
      {showBetasPeers ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Market beta
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Positive style beta (SMB / value / momentum)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
            Negative style beta (large / growth / contrarian)
          </span>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--text-secondary)]" />
            Risk-free rate (r_f)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Market &amp; 4-factor total
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Style premium added
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
            Style discount offset
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-[1.5px] border-dashed border-[var(--series-secondary)]" />
            Single-factor CAPM
          </span>
        </div>
      )}

      {/* Compact annualized factor premium strip beneath waterfall */}
      {!showBetasPeers && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {computed.factorProfile.map((factor) => (
            <div
              key={factor.id}
              className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-[11px]"
            >
              <div className="mb-0.5 flex items-center justify-between font-medium text-[var(--text-primary)]">
                <span>{factor.shortLabel}</span>
                <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                  β {factor.beta >= 0 ? '+' : ''}
                  {factor.beta.toFixed(2)}
                </span>
              </div>
              <div className="font-mono-num flex items-center justify-between text-[var(--text-secondary)]">
                <span>Ann. prem</span>
                <span>{fmtPct(factor.annualPremium)}</span>
              </div>
              <div className="font-mono-num flex items-center justify-between text-[var(--text-secondary)]">
                <span>Impact</span>
                <span
                  className={
                    factor.id === 'market'
                      ? 'text-[var(--accent-primary)]'
                      : factor.contribution < -1e-6
                        ? 'text-[var(--semantic-positive)]'
                        : factor.contribution > 1e-6
                          ? 'text-[var(--series-secondary)]'
                          : undefined
                  }
                >
                  {fmtSignedPct(factor.contribution)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CostWaterfallPlot({
  computed,
  height,
}: {
  computed: AptFourFactorResult;
  height: number;
}) {
  const steps = computed.waterfallSteps;
  const allValues = [0, computed.capmExpectedReturn, computed.fourFactorExpectedReturn];
  for (const s of steps) {
    allValues.push(s.start, s.end);
  }
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(0.06, rawMax - rawMin);
  const domainMin = rawMin < 0 ? rawMin - span * 0.2 : 0;
  const domainMax = rawMax + span * 0.22;

  return (
    <PlotFrame
      title="APT four-factor cost-of-equity attribution waterfall compared with single-factor CAPM"
      height={height}
      margin={{ top: 28, right: 24, bottom: 58, left: 58 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const xScale = scaleBand<string>({
          domain: steps.map((s) => s.shortLabel),
          range: [0, innerWidth],
          padding: 0.26,
        });
        const yScale = scaleLinear<number>({
          domain: [domainMin, domainMax],
          range: [innerHeight, 0],
          nice: true,
        });

        const zeroY = yScale(0);
        const capmY = yScale(computed.capmExpectedReturn);
        const fourY = yScale(computed.fourFactorExpectedReturn);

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

          const isEndpoint = step.id === 'rf' || step.id === 'total';
          const valueText = isEndpoint
            ? fmtPct(step.end, 2)
            : fmtSignedPct(step.delta, 2);
          const goesDown = step.delta < 0;

          if (!isCompact || isEndpoint || step.id === 'market') {
            calloutRequests.push({
              id: step.id,
              target: { x: bx + bw / 2, y: goesDown ? topY + rectH : topY },
              lines: [
                {
                  text: valueText,
                  fill:
                    step.id === 'total' || step.id === 'market'
                      ? 'var(--accent-primary)'
                      : step.kind === 'add'
                        ? 'var(--series-secondary)'
                        : step.kind === 'sub'
                          ? 'var(--semantic-positive)'
                          : 'var(--text-secondary)',
                },
              ],
              preferredPlacements: goesDown ? ['below', 'above'] : ['above', 'below'],
              priority: step.id === 'total' ? 10 : step.id === 'rf' ? 8 : 5,
              fontSize: 11,
              lineHeight: 13,
              padX: 4,
              padY: 2,
              gapX: 0,
              gapY: 5,
            });
          }
        });

        const totalX = xScale('4-Factor') ?? 0;
        const totalBw = xScale.bandwidth();
        const totalCenterX = totalX + totalBw / 2;
        const hasStyleGap = Math.abs(computed.styleOffsetTotal) >= 0.0005;

        // Place CAPM reference pill cleanly near the left-end or right-end above the dashed line
        if (!isCompact) {
          calloutRequests.push({
            id: 'capm-line-pill',
            target: { x: totalCenterX, y: capmY },
            lines: [
              {
                text: hasStyleGap
                  ? `CAPM ${fmtPct(computed.capmExpectedReturn)} (${fmtSignedPct(computed.styleOffsetTotal)})`
                  : `CAPM ${fmtPct(computed.capmExpectedReturn)}`,
                fill: 'var(--series-secondary)',
              },
            ],
            preferredPlacements:
              computed.styleOffsetTotal <= 0
                ? ['above', 'top-left', 'left']
                : ['below', 'bottom-left', 'left'],
            priority: 9,
            fontSize: 10,
            lineHeight: 12,
            padX: 5,
            padY: 2,
            gapX: 6,
            gapY: 6,
            stroke: 'var(--series-secondary)',
          });
        }

        const callouts = resolveCalloutLayout({
          requests: calloutRequests,
          avoidBoxes: barBoxes,
          innerWidth,
          innerHeight,
          boxMargin: 4,
          edgePad: 4,
        }).map((c) => {
          const edge = closestPointOnBox(c.box, c.target);
          const displaced =
            Math.abs(edge.x - c.target.x) > 5 || Math.abs(edge.y - c.target.y) > 12;
          return { ...c, showLeader: c.id === 'capm-line-pill' ? false : displaced };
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

            {/* Baseline at 0% */}
            <line
              x1={0}
              x2={innerWidth}
              y1={zeroY}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1.2}
            />

            {/* Dashed CAPM reference line */}
            <line
              x1={0}
              x2={innerWidth}
              y1={capmY}
              y2={capmY}
              stroke="var(--series-secondary)"
              strokeWidth={1.5}
              strokeDasharray="5,4"
              strokeOpacity={0.85}
            />

            {/* Connector lines between sequential floating waterfall steps */}
            {steps.slice(0, -1).map((step, idx) => {
              const next = steps[idx + 1];
              if (!next) return null;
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

            {/* Style offset gap band over the 4-Factor column */}
            {hasStyleGap && (
              <g pointerEvents="none">
                <rect
                  x={totalX}
                  y={Math.min(capmY, fourY)}
                  width={totalBw}
                  height={Math.max(Math.abs(capmY - fourY), 1)}
                  fill={
                    computed.styleOffsetTotal < 0
                      ? 'var(--semantic-positive-soft)'
                      : 'var(--series-secondary-soft)'
                  }
                  rx={2}
                />
                <line
                  x1={totalCenterX}
                  x2={totalCenterX}
                  y1={capmY}
                  y2={fourY}
                  stroke={
                    computed.styleOffsetTotal < 0
                      ? 'var(--semantic-positive)'
                      : 'var(--series-secondary)'
                  }
                  strokeWidth={1.5}
                  strokeDasharray="3,2"
                />
                <circle
                  cx={totalCenterX}
                  cy={capmY}
                  r={3.2}
                  fill="var(--series-secondary)"
                />
              </g>
            )}

            {/* Waterfall bars */}
            {steps.map((step, idx) => {
              const rect = barBoxes[idx];
              if (!rect) return null;
              const isTotal = step.id === 'total';
              const isZero = Math.abs(step.delta) < 1e-6 && !isTotal;
              return (
                <rect
                  key={step.id}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={isZero ? 2 : rect.height}
                  rx={3}
                  fill={getStepFill(step.kind)}
                  fillOpacity={isTotal ? 0.94 : isZero ? 0.35 : 0.84}
                  stroke={isTotal ? 'var(--text-primary)' : 'none'}
                  strokeWidth={isTotal ? 1 : 0}
                  strokeOpacity={isTotal ? 0.25 : 0}
                />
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
              label="Annualized expected return attribution (%)"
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

function FactorBetasPeersView({
  computed,
  height,
}: {
  computed: AptFourFactorResult;
  height: number;
}) {
  const factors = computed.factorProfile;
  const maxAbsBeta = Math.max(
    1.5,
    ...factors.map((f) => Math.abs(f.beta)),
    ...computed.peers.flatMap((p) => [
      Math.abs(p.betaMkt),
      Math.abs(p.betaSmb),
      Math.abs(p.betaHml),
      Math.abs(p.betaUmd),
    ]),
  );
  const minBeta = Math.min(-0.6, ...factors.map((f) => f.beta));
  const domainMin = minBeta * 1.28;
  const domainMax = Math.max(1.5, maxAbsBeta) * 1.18;

  const peerMaxEr = Math.max(
    0.1,
    ...computed.peers.map((p) =>
      Math.max(p.capmExpectedReturn, p.fourFactorExpectedReturn, 0),
    ),
  );

  return (
    <div>
      <PlotFrame
        title="Diverging horizontal factor beta profile for the active equity"
        height={height}
        margin={{ top: 20, right: 26, bottom: 52, left: 102 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const yScale = scaleBand<string>({
            domain: factors.map((f) => f.shortLabel),
            range: [0, innerHeight],
            padding: 0.34,
          });
          const xScale = scaleLinear<number>({
            domain: [domainMin, domainMax],
            range: [0, innerWidth],
            nice: true,
          });

          const zeroX = xScale(0);
          const barBoxes: CalloutBox[] = [];
          const calloutRequests: CalloutRequest[] = [];

          factors.forEach((factor) => {
            const by = yScale(factor.shortLabel) ?? 0;
            const bh = yScale.bandwidth();
            const valX = xScale(factor.beta);
            const leftX = Math.min(zeroX, valX);
            const bw = Math.max(Math.abs(valX - zeroX), 2);
            const isNeg = factor.beta < 0;

            barBoxes.push({ x: leftX, y: by, width: bw, height: bh });

            const textColor =
              factor.id === 'market'
                ? 'var(--accent-primary)'
                : isNeg
                  ? 'var(--semantic-positive)'
                  : 'var(--series-secondary)';

            calloutRequests.push({
              id: factor.id,
              target: { x: isNeg ? leftX : leftX + bw, y: by + bh / 2 },
              lines: [
                {
                  text: isCompact
                    ? `${factor.beta >= 0 ? '+' : ''}${factor.beta.toFixed(2)}`
                    : `${factor.beta >= 0 ? '+' : ''}${factor.beta.toFixed(2)} · ${factor.tiltLabel}`,
                  fill: textColor,
                },
              ],
              preferredPlacements: isNeg ? ['left', 'above'] : ['right', 'above'],
              priority: factor.id === 'market' ? 9 : 6,
              fontSize: 11,
              lineHeight: 13,
              padX: 5,
              padY: 3,
              gapX: 6,
              gapY: 4,
            });
          });

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidBoxes: barBoxes,
            innerWidth,
            innerHeight,
            boxMargin: 4,
            edgePad: 4,
          }).map((c) => ({ ...c, showLeader: false }));

          return (
            <Group left={margin.left} top={margin.top}>
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Zero beta axis */}
              <line
                x1={zeroX}
                x2={zeroX}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1.4}
              />

              {/* Subtle β = +1.0 reference line for market sensitivity */}
              <line
                x1={xScale(1)}
                x2={xScale(1)}
                y1={0}
                y2={innerHeight}
                stroke="var(--accent-primary)"
                strokeWidth={1}
                strokeDasharray="4,4"
                strokeOpacity={0.4}
              />

              {factors.map((factor, idx) => {
                const rect = barBoxes[idx];
                if (!rect) return null;
                const fill =
                  factor.id === 'market'
                    ? 'var(--accent-primary)'
                    : factor.beta < 0
                      ? 'var(--semantic-positive)'
                      : 'var(--series-secondary)';
                const isZero = Math.abs(factor.beta) < 1e-6;
                return (
                  <rect
                    key={factor.id}
                    x={rect.x}
                    y={rect.y}
                    width={isZero ? 2 : rect.width}
                    height={rect.height}
                    rx={3}
                    fill={fill}
                    fillOpacity={isZero ? 0.35 : 0.88}
                  />
                );
              })}

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-primary)',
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
                tickFormat={(v) => `${Number(v).toFixed(1)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Factor sensitivity (beta loading)"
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

      {/* Compact Exhibit 9 peer comparison strip (dynamic at active r_f & premiums) */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {computed.peers.map((peer) => {
          const capmPct = Math.max(
            0,
            Math.min(100, (peer.capmExpectedReturn / (peerMaxEr * 1.08)) * 100),
          );
          const fourPct = Math.max(
            0,
            Math.min(100, (peer.fourFactorExpectedReturn / (peerMaxEr * 1.08)) * 100),
          );
          return (
            <div
              key={peer.id}
              className={`rounded-[8px] border px-3 py-2 text-[11px] ${
                peer.isMatchedActive
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-page)]'
              }`}
            >
              <div className="mb-1 flex items-center justify-between font-medium text-[var(--text-primary)]">
                <span>{peer.ticker}</span>
                <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                  {peer.isMatchedActive ? 'Active' : peer.name}
                </span>
              </div>

              {/* Relative bar with CAPM marker tick vs 4-factor fill */}
              <div className="relative mb-1.5 h-2 w-full rounded-[2px] bg-[var(--bg-raised)]">
                <div
                  className="h-full rounded-[2px] bg-[var(--accent-primary)] transition-[width] duration-200"
                  style={{ width: `${fourPct}%` }}
                />
                <div
                  className="absolute top-[-2px] bottom-[-2px] w-[2px] rounded-[1px] bg-[var(--series-secondary)]"
                  style={{ left: `${capmPct}%` }}
                  title={`CAPM ${fmtPct(peer.capmExpectedReturn)}`}
                />
              </div>

              <div className="font-mono-num flex items-center justify-between text-[var(--text-secondary)]">
                <span>CAPM</span>
                <span className="text-[var(--series-secondary)]">
                  {fmtPct(peer.capmExpectedReturn)}
                </span>
              </div>
              <div className="font-mono-num flex items-center justify-between text-[var(--text-primary)]">
                <span>4-Factor</span>
                <span className="font-medium">
                  {fmtPct(peer.fourFactorExpectedReturn)}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                <span>Offset</span>
                <span
                  className={
                    peer.styleOffsetTotal < -1e-6
                      ? 'text-[var(--semantic-positive)]'
                      : peer.styleOffsetTotal > 1e-6
                        ? 'text-[var(--series-secondary)]'
                        : undefined
                  }
                >
                  {fmtSignedBps(peer.styleOffsetTotal)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
