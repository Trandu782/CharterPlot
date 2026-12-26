'use client';

import React from 'react';
import { Group } from '@visx/group';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  FxCrossRateOutput,
  FxCrossRateParams,
  FxNodeId,
} from '@/math/economics/fx-cross-rate';

function formatAmount(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: maxDecimals === 0 ? 0 : 2,
    maximumFractionDigits: maxDecimals,
  });
}

function getEdgeVector(
  from: { x: number; y: number },
  to: { x: number; y: number },
  startOffset: number,
  endOffset: number,
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  return {
    x1: from.x + ux * startOffset,
    y1: from.y + uy * startOffset,
    x2: to.x - ux * endOffset,
    y2: to.y - uy * endOffset,
    mx: (from.x + to.x) / 2,
    my: (from.y + to.y) / 2,
    ux,
    uy,
    nx: -uy,
    ny: ux,
  };
}

export function FxCrossRateChart({
  computed,
  height = 360,
}: VisualizerChartProps<FxCrossRateParams, FxCrossRateOutput>) {
  const isNoArb = computed.isNoArbitrage;
  const isSellDealer = computed.arbDirection === 'buy-implied-sell-dealer';
  const isBuyDealer = computed.arbDirection === 'buy-dealer-sell-implied';

  // Comparison bar geometry (0..100%)
  const minQuote = Math.min(computed.impliedCross, computed.dealerCross);
  const maxQuote = Math.max(computed.impliedCross, computed.dealerCross);
  const rawRange = maxQuote - minQuote;
  const pad = Math.max(computed.impliedCross * 0.0025, rawRange * 0.45, 1e-4);
  const barMin = Math.max(0, minQuote - pad);
  const barMax = maxQuote + pad;
  const barSpan = Math.max(1e-9, barMax - barMin);
  const impliedPct = ((computed.impliedCross - barMin) / barSpan) * 100;
  const dealerPct = ((computed.dealerCross - barMin) / barSpan) * 100;
  const gapLeftPct = Math.min(impliedPct, dealerPct);
  const gapWidthPct = Math.abs(dealerPct - impliedPct);

  const cycleSummary = isNoArb
    ? 'Fairly priced — zero triangular arbitrage'
    : isSellDealer
      ? 'Loop: A → C (dealer) → B → A (synth)'
      : 'Loop: C → A (dealer) → B → C (synth)';

  return (
    <div className="w-full space-y-3">
      <PlotFrame
        title="Three-currency cross-rate and triangular arbitrage loop"
        height={height}
        margin={{ top: 24, right: 24, bottom: 24, left: 24 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const nodeR = isCompact ? 26 : 32;
          const topY = isCompact ? 50 : 54;
          const botY = Math.max(topY + 135, innerHeight - (isCompact ? 52 : 58));
          const cx = innerWidth / 2;
          const spreadX = Math.min(
            innerWidth * (isCompact ? 0.36 : 0.33),
            isCompact ? 132 : 210,
          );

          const nodes: Record<FxNodeId, { x: number; y: number; code: string; role: string }> = {
            B: { x: cx, y: topY, code: 'B', role: 'Pivot' },
            A: { x: cx - spreadX, y: botY, code: 'A', role: 'Base' },
            C: { x: cx + spreadX, y: botY, code: 'C', role: 'Price' },
          };

          // Determine directional edge pairs for the active loop
          const legDealerFrom: FxNodeId = isBuyDealer ? 'C' : 'A';
          const legDealerTo: FxNodeId = isBuyDealer ? 'A' : 'C';

          const legABFrom: FxNodeId = isBuyDealer ? 'A' : 'B';
          const legABTo: FxNodeId = isBuyDealer ? 'B' : 'A';

          const legBCFrom: FxNodeId = isBuyDealer ? 'B' : 'C';
          const legBCTo: FxNodeId = isBuyDealer ? 'C' : 'B';

          const edgeDealer = getEdgeVector(
            nodes[legDealerFrom],
            nodes[legDealerTo],
            nodeR + 8,
            nodeR + 10,
          );
          const edgeAB = getEdgeVector(
            nodes[legABFrom],
            nodes[legABTo],
            nodeR + 8,
            nodeR + 10,
          );
          const edgeBC = getEdgeVector(
            nodes[legBCFrom],
            nodes[legBCTo],
            nodeR + 8,
            nodeR + 10,
          );

          const dealerStroke = isNoArb
            ? 'var(--border-strong)'
            : 'var(--series-secondary)';
          const synthStroke = isNoArb
            ? 'var(--border-strong)'
            : 'var(--accent-primary)';
          const dealerMarker = isNoArb
            ? 'url(#fx-arrow-muted)'
            : 'url(#fx-arrow-dealer)';
          const synthMarker = isNoArb
            ? 'url(#fx-arrow-muted)'
            : 'url(#fx-arrow-synth)';

          // Label anchors pushed cleanly outward from triangle centroid
          const triCy = (topY + botY * 2) / 3;
          const leftMidX = (nodes.A.x + nodes.B.x) / 2 - (isCompact ? 54 : 78);
          const leftMidY = (nodes.A.y + nodes.B.y) / 2 - 4;
          const rightMidX = (nodes.B.x + nodes.C.x) / 2 + (isCompact ? 54 : 78);
          const rightMidY = (nodes.B.y + nodes.C.y) / 2 - 4;

          const abLabel =
            computed.quoteMode === 0
              ? `S₂ (B/A) = ${computed.leg2Spot.toFixed(4)}`
              : `S₁ (A/B) = ${computed.leg1Spot.toFixed(4)}`;
          const abSubLabel =
            computed.quoteMode === 0
              ? 'Direct leg'
              : `S₁⁻¹ = ${computed.effectiveLeg1Multiplier.toFixed(4)}`;
          const bcLabel =
            computed.quoteMode === 0
              ? `S₁ (C/B) = ${computed.leg1Spot.toFixed(4)}`
              : `S₂ (C/B) = ${computed.leg2Spot.toFixed(4)}`;
          const bcSubLabel = 'Pivot leg (C/B)';

          const badgeW = isCompact ? 156 : 196;
          const badgeH = 44;

          return (
            <Group left={margin.left} top={margin.top}>
              <defs>
                <marker
                  id="fx-arrow-synth"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-primary)" />
                </marker>
                <marker
                  id="fx-arrow-dealer"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--series-secondary)" />
                </marker>
                <marker
                  id="fx-arrow-muted"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--text-muted)" />
                </marker>
              </defs>

              {/* Soft inner triangle backdrop */}
              <polygon
                points={`${nodes.B.x},${nodes.B.y} ${nodes.A.x},${nodes.A.y} ${nodes.C.x},${nodes.C.y}`}
                fill="var(--bg-raised)"
                fillOpacity={0.38}
                stroke="none"
              />

              {/* Pivot cancellation badge above node B */}
              <g transform={`translate(${nodes.B.x}, ${nodes.B.y - nodeR - 20})`}>
                <rect
                  x={isCompact ? -72 : -92}
                  y={-12}
                  width={isCompact ? 144 : 184}
                  height={22}
                  rx={11}
                  fill="var(--bg-surface)"
                  stroke="var(--border-hairline)"
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={3}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-secondary)"
                >
                  {computed.cancellationNote}
                </text>
              </g>

              {/* Synthetic leg A <-> B */}
              <line
                x1={edgeAB.x1}
                y1={edgeAB.y1}
                x2={edgeAB.x2}
                y2={edgeAB.y2}
                stroke={synthStroke}
                strokeWidth={isNoArb ? 1.5 : 2.5}
                strokeDasharray={isNoArb ? '5 4' : undefined}
                markerEnd={synthMarker}
              />

              {/* Synthetic leg B <-> C */}
              <line
                x1={edgeBC.x1}
                y1={edgeBC.y1}
                x2={edgeBC.x2}
                y2={edgeBC.y2}
                stroke={synthStroke}
                strokeWidth={isNoArb ? 1.5 : 2.5}
                strokeDasharray={isNoArb ? '5 4' : undefined}
                markerEnd={synthMarker}
              />

              {/* Direct dealer edge A <-> C */}
              <line
                x1={edgeDealer.x1}
                y1={edgeDealer.y1}
                x2={edgeDealer.x2}
                y2={edgeDealer.y2}
                stroke={dealerStroke}
                strokeWidth={isNoArb ? 1.5 : 2.75}
                strokeDasharray={isNoArb ? '5 4' : undefined}
                markerEnd={dealerMarker}
              />

              {/* Left edge label (A <-> B) */}
              <g transform={`translate(${leftMidX}, ${leftMidY})`}>
                <text
                  x={0}
                  y={0}
                  textAnchor="middle"
                  fontSize={isCompact ? 10 : 11}
                  fontFamily="var(--font-mono)"
                  fontWeight={500}
                  fill="var(--text-primary)"
                >
                  {abLabel}
                </text>
                <text
                  x={0}
                  y={15}
                  textAnchor="middle"
                  fontSize={isCompact ? 9.5 : 10.5}
                  fontFamily="var(--font-mono)"
                  fill={computed.quoteMode === 1 ? 'var(--accent-primary)' : 'var(--text-muted)'}
                >
                  {abSubLabel}
                </text>
              </g>

              {/* Right edge label (B <-> C) */}
              <g transform={`translate(${rightMidX}, ${rightMidY})`}>
                <text
                  x={0}
                  y={0}
                  textAnchor="middle"
                  fontSize={isCompact ? 10 : 11}
                  fontFamily="var(--font-mono)"
                  fontWeight={500}
                  fill="var(--text-primary)"
                >
                  {bcLabel}
                </text>
                <text
                  x={0}
                  y={15}
                  textAnchor="middle"
                  fontSize={isCompact ? 9.5 : 10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-positive)"
                >
                  {bcSubLabel}
                </text>
              </g>

              {/* Bottom edge label (Dealer vs Implied) */}
              <g transform={`translate(${cx}, ${botY + 24})`}>
                <text
                  x={0}
                  y={0}
                  textAnchor="middle"
                  fontSize={isCompact ? 10 : 11.5}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill={isNoArb ? 'var(--text-primary)' : 'var(--series-secondary)'}
                >
                  {`Dealer Q = ${computed.dealerCross.toFixed(4)} C/A`}
                </text>
                <text
                  x={0}
                  y={16}
                  textAnchor="middle"
                  fontSize={isCompact ? 9.5 : 10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  {`Implied Q = ${computed.impliedCross.toFixed(4)} C/A`}
                </text>
              </g>

              {/* Center equilibrium / arbitrage pill */}
              <g transform={`translate(${cx - badgeW / 2}, ${triCy - badgeH / 2 + 8})`}>
                <rect
                  width={badgeW}
                  height={badgeH}
                  rx={8}
                  fill="var(--bg-surface)"
                  stroke={
                    isNoArb ? 'var(--border-hairline)' : 'var(--semantic-positive)'
                  }
                  strokeWidth={1.25}
                />
                <text
                  x={badgeW / 2}
                  y={18}
                  textAnchor="middle"
                  fontSize={isCompact ? 10 : 11}
                  fontFamily="var(--font-sans)"
                  fontWeight={600}
                  fill={isNoArb ? 'var(--text-secondary)' : 'var(--text-primary)'}
                >
                  {isNoArb
                    ? 'No-arbitrage equilibrium'
                    : isSellDealer
                      ? 'Buy synth · sell dealer'
                      : 'Buy dealer · sell synth'}
                </text>
                <text
                  x={badgeW / 2}
                  y={34}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill={isNoArb ? 'var(--text-muted)' : 'var(--semantic-positive)'}
                >
                  {isNoArb
                    ? `Spread ${computed.mispricingBps.toFixed(2)} bps`
                    : `${computed.mispricingBps > 0 ? '+' : ''}${computed.mispricingBps.toFixed(2)} bps · +${formatAmount(computed.arbProfitPriceCcy, 2)} C`}
                </text>
              </g>

              {/* Currency Nodes */}
              {(['B', 'A', 'C'] as FxNodeId[]).map((id) => {
                const n = nodes[id];
                const strokeColor =
                  id === 'B'
                    ? 'var(--semantic-positive)'
                    : id === 'A'
                      ? 'var(--accent-primary)'
                      : 'var(--series-secondary)';
                return (
                  <g key={id} transform={`translate(${n.x}, ${n.y})`}>
                    <circle
                      r={nodeR}
                      fill="var(--bg-surface)"
                      stroke={strokeColor}
                      strokeWidth={2}
                    />
                    <text
                      x={0}
                      y={-1}
                      textAnchor="middle"
                      fontSize={isCompact ? 13 : 15}
                      fontFamily="var(--font-mono)"
                      fontWeight={600}
                      fill="var(--text-primary)"
                    >
                      {n.code}
                    </text>
                    <text
                      x={0}
                      y={14}
                      textAnchor="middle"
                      fontSize={10}
                      fontFamily="var(--font-sans)"
                      fill="var(--text-muted)"
                    >
                      {n.role}
                    </text>
                  </g>
                );
              })}
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-[12px] text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
            Synthetic spot legs (via pivot B)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-[var(--series-secondary)]" />
            Direct dealer cross-rate (C/A)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-[var(--semantic-positive)]" />
            Cancelled pivot node (B)
          </span>
        </div>
        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
          {cycleSummary}
        </span>
      </div>

      {/* Implied vs. dealer comparison bar */}
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Implied vs. dealer quote comparison (C/A)
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            {`Δ = ${computed.mispricing >= 0 ? '+' : ''}${computed.mispricing.toFixed(4)} C/A (${computed.mispricingBps >= 0 ? '+' : ''}${computed.mispricingBps.toFixed(2)} bps)`}
          </span>
        </div>

        <div className="relative h-6 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
          {!isNoArb && (
            <div
              className="absolute top-0 bottom-0 bg-[var(--semantic-positive-soft)] border-x border-[var(--semantic-positive)]"
              style={{
                left: `${gapLeftPct}%`,
                width: `${Math.max(0.8, gapWidthPct)}%`,
              }}
            />
          )}

          {/* Implied marker */}
          <div
            className="absolute top-[-3px] bottom-[-3px] w-[2.5px] -translate-x-1/2 rounded-full bg-[var(--accent-primary)]"
            style={{ left: `${impliedPct}%` }}
            title={`Implied ${computed.impliedCross.toFixed(4)}`}
          />

          {/* Dealer marker */}
          <div
            className="absolute top-[-3px] bottom-[-3px] w-[2.5px] -translate-x-1/2 rounded-full bg-[var(--series-secondary)]"
            style={{ left: `${dealerPct}%` }}
            title={`Dealer ${computed.dealerCross.toFixed(4)}`}
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <span className="text-[var(--accent-primary)]">
            {`Implied: ${computed.impliedCross.toFixed(4)}`}
          </span>
          <span className="text-[var(--text-muted)]">
            {isNoArb
              ? 'No spread to capture'
              : `Arbitrage gap: ${computed.absMispricing.toFixed(4)} per 1 A`}
          </span>
          <span className="text-[var(--series-secondary)]">
            {`Dealer: ${computed.dealerCross.toFixed(4)}`}
          </span>
        </div>
      </div>

      {/* 3-step trade execution summary */}
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 py-2">
          <span className="text-[12px] font-medium text-[var(--text-primary)]">
            3-leg execution trace (starting notional {formatAmount(computed.notionalBase, 0)} A)
          </span>
          <span
            className="font-mono text-[11px]"
            style={{
              color: isNoArb
                ? 'var(--text-muted)'
                : 'var(--semantic-positive)',
            }}
          >
            {isNoArb
              ? 'Net: 0 A · 0 B · 0.00 C'
              : `Net: 0 A · 0 B · +${formatAmount(computed.netPriceProfit, 2)} C`}
          </span>
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {computed.legs.map((leg) => (
            <div
              key={leg.step}
              className="grid grid-cols-1 gap-1 px-4 py-2.5 text-[12px] sm:grid-cols-[auto_1fr_auto_auto] sm:items-center sm:gap-3"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] font-mono text-[10.5px] font-medium text-[var(--text-secondary)]">
                {leg.step}
              </span>
              <span className="text-[var(--text-primary)]">{leg.action}</span>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {`${leg.rateLabel} = ${leg.rateValue.toFixed(4)}`}
              </span>
              <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums sm:text-right">
                {`−${formatAmount(leg.amountOut, leg.outCurrency === 'A' ? 0 : 2)} ${leg.outCurrency} → +${formatAmount(leg.amountIn, leg.inCurrency === 'A' ? 0 : 2)} ${leg.inCurrency}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
