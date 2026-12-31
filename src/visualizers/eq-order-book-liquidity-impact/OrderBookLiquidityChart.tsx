'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { LinePath } from '@visx/shape';
import { curveMonotoneX, curveStepAfter } from '@visx/curve';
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
  OrderBookLiquidityParams,
  OrderBookLiquidityResult,
} from '@/math/equities/order-book-liquidity';

function OrderBookView({
  computed,
  height,
}: {
  computed: OrderBookLiquidityResult;
  height: number;
}) {
  // Ordered top-to-bottom: highest ask -> lowest ask -> highest bid -> lowest bid
  const asksTopDown = [...computed.asks].reverse();
  const ladderRows = [...asksTopDown, ...computed.bids];
  const maxTierSize = Math.max(100, ...ladderRows.map((t) => t.size));
  const sideLabel = computed.orderSide === 0 ? 'Buy market order' : 'Sell market order';
  const maxOrderQ = Math.max(100, computed.totalSideDepth);
  const maxSlip = Math.max(0.25, ...computed.slippageCurve.map((p) => p.adverseImpactVsMid));
  const ladderHeight = Math.max(220, Math.round(height * 0.62));
  const slipHeight = Math.max(165, Math.round(height * 0.42));

  return (
    <div>
      {/* Compact execution summary strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {sideLabel}: {computed.effectiveOrderSize} sh @ ${computed.weightedAvgExecPrice.toFixed(2)} avg
          {computed.exceedsDepth ? ` (${computed.unfilledShares} sh unfilled)` : ''}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Mid ${computed.midMarketPrice.toFixed(2)} · Spread ${computed.bidAskSpread.toFixed(2)} (
          {(computed.bidAskSpreadPct * 100).toFixed(4)}%) · Impact ${computed.adverseImpactVsMid.toFixed(2)} (
          {computed.priceImpactBps.toFixed(1)} bps)
        </span>
      </div>

      {/* Horizontal Bid / Ask depth ladder */}
      <PlotFrame
        title="Limit order book depth ladder showing resting bids, resting asks, and swept shares"
        height={ladderHeight}
        minHeight={200}
        margin={{ top: 20, right: 24, bottom: 44, left: 74 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const yScale = scaleBand<string>({
            domain: ladderRows.map((t) => `${t.side}-${t.level}`),
            range: [0, innerHeight],
            padding: 0.24,
          });
          const xScale = scaleLinear<number>({
            domain: [0, maxTierSize * 1.24],
            range: [0, innerWidth],
            nice: true,
          });

          const lastAskKey = asksTopDown[asksTopDown.length - 1]
            ? `${asksTopDown[asksTopDown.length - 1]!.side}-${asksTopDown[asksTopDown.length - 1]!.level}`
            : null;
          const firstBidKey = computed.bids[0] ? `${computed.bids[0].side}-${computed.bids[0].level}` : null;
          const midY =
            lastAskKey && firstBidKey
              ? ((yScale(lastAskKey) ?? 0) + yScale.bandwidth() + (yScale(firstBidKey) ?? 0)) / 2
              : innerHeight / 2;

          return (
            <Group left={margin.left} top={margin.top}>
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Mid-market separator line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={midY}
                y2={midY}
                stroke="var(--border-strong)"
                strokeDasharray="4,3"
                strokeWidth={1.25}
              />
              {!isCompact && (
                <text
                  x={innerWidth - 4}
                  y={midY - 4}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-secondary)"
                >
                  Mid ${computed.midMarketPrice.toFixed(2)}
                </text>
              )}

              {ladderRows.map((tier) => {
                const key = `${tier.side}-${tier.level}`;
                const ty = yScale(key) ?? 0;
                const bh = yScale.bandwidth();
                const fullW = Math.max(0, xScale(tier.size));
                const filledW = Math.max(0, xScale(tier.filledSize));
                const baseColor =
                  tier.side === 'ask' ? 'var(--semantic-negative)' : 'var(--semantic-positive)';

                return (
                  <g key={key}>
                    {/* Unfilled resting liquidity */}
                    <rect
                      x={0}
                      y={ty}
                      width={fullW}
                      height={bh}
                      rx={3}
                      fill={baseColor}
                      fillOpacity={tier.isSwept ? 0.18 : 0.34}
                      stroke={baseColor}
                      strokeOpacity={tier.isSwept ? 0.45 : 0.25}
                      strokeWidth={1}
                    />
                    {/* Swept portion */}
                    {tier.filledSize > 0 && (
                      <rect
                        x={0}
                        y={ty}
                        width={filledW}
                        height={bh}
                        rx={3}
                        fill={baseColor}
                        fillOpacity={0.88}
                      />
                    )}
                    {/* Right-side share label */}
                    <text
                      x={fullW + 6}
                      y={ty + bh / 2 + 4}
                      fontSize={10.5}
                      fontFamily="var(--font-mono)"
                      fill={tier.isSwept ? 'var(--text-primary)' : 'var(--text-muted)'}
                    >
                      {tier.isSwept
                        ? `${tier.filledSize}/${tier.size} sh`
                        : `${tier.size} sh`}
                    </text>
                  </g>
                );
              })}

              <AxisLeft
                scale={yScale}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(k) => {
                  const found = ladderRows.find((t) => `${t.side}-${t.level}` === k);
                  return found ? `$${found.price.toFixed(2)}` : '';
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
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Resting limit order size (shares)"
                labelOffset={22}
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

      {/* Slippage curve over order size */}
      <PlotFrame
        title="Cumulative adverse price impact versus market order size"
        height={slipHeight}
        minHeight={150}
        margin={{ top: 18, right: 24, bottom: 48, left: 74 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, maxOrderQ],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxSlip * 1.32],
            range: [innerHeight, 0],
            nice: true,
          });

          const activeX = xScale(computed.effectiveOrderSize);
          const activeY = yScale(computed.adverseImpactVsMid);

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests: [
                  {
                    id: 'active-slip',
                    target: { x: activeX, y: activeY },
                    lines: [
                      {
                        text: `Q=${computed.effectiveOrderSize} sh`,
                        fill: 'var(--text-primary)',
                      },
                      {
                        text: `+$${computed.adverseImpactVsMid.toFixed(2)} (${computed.priceImpactBps.toFixed(1)} bps)`,
                        fill: 'var(--accent-primary)',
                      },
                    ],
                    preferredPlacements: ['top-left', 'top-right', 'above', 'below'],
                    padX: 8,
                    padY: 5,
                  },
                ],
                avoidPoints: [{ x: activeX, y: activeY }],
                curveSamples: computed.slippageCurve.map((pt) => ({
                  x: xScale(pt.orderSize),
                  y: yScale(pt.adverseImpactVsMid),
                })),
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
                numTicks={isCompact ? 3 : 4}
              />

              {/* Tier boundary guide lines */}
              {(computed.orderSide === 0 ? computed.asks : computed.bids).map((tier) => (
                <line
                  key={`b-${tier.level}`}
                  x1={xScale(tier.cumulativeSize)}
                  x2={xScale(tier.cumulativeSize)}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,4"
                />
              ))}

              <LinePath
                data={computed.slippageCurve}
                x={(d) => xScale(d.orderSize)}
                y={(d) => yScale(d.adverseImpactVsMid)}
                stroke="var(--accent-primary)"
                strokeWidth={2}
                curve={curveMonotoneX}
              />

              {/* Active order-size crosshair */}
              <line
                x1={activeX}
                x2={activeX}
                y1={activeY}
                y2={innerHeight}
                stroke="var(--accent-primary)"
                strokeDasharray="3,3"
                strokeOpacity={0.55}
              />
              <circle
                cx={activeX}
                cy={activeY}
                r={5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 3 : 4}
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
                tickFormat={(v) => `${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Cumulative market order size (shares) · Slippage vs mid-market price"
                labelOffset={24}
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
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
          Ask tiers (filled solid / resting translucent)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          Bid tiers (filled solid / resting translucent)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          Execution slippage vs mid-market
        </span>
      </div>
    </div>
  );
}

function VwapView({
  computed,
  height,
}: {
  computed: OrderBookLiquidityResult;
  height: number;
}) {
  const trades = computed.vwapTrades;
  const prices = trades.map((t) => t.price);
  const minPrice = Math.min(...prices, computed.vwap, computed.equalWeightedAvgPrice);
  const maxPrice = Math.max(...prices, computed.vwap, computed.equalWeightedAvgPrice);
  const maxVol = Math.max(100, ...trades.map((t) => t.volume));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Intraday VWAP: ${computed.vwap.toFixed(2)} vs Equal-weighted avg: $
          {computed.equalWeightedAvgPrice.toFixed(2)}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Total notional ${computed.vwapNumerator.toLocaleString('en-US', { maximumFractionDigits: 0 })} /{' '}
          {computed.vwapDenominator.toLocaleString('en-US')} sh
        </span>
      </div>

      <PlotFrame
        title="Volume-sized intraday trades plotted against running cumulative VWAP and equal-weighted average price"
        height={Math.max(290, height - 42)}
        margin={{ top: 28, right: 32, bottom: 56, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0.5, trades.length + 0.5],
            range: [0, innerWidth],
          });
          const pad = Math.max(0.4, (maxPrice - minPrice) * 0.35);
          const yScale = scaleLinear<number>({
            domain: [minPrice - pad, maxPrice + pad],
            range: [innerHeight, 0],
            nice: true,
          });

          const bubbleRadius = (vol: number) => 8 + Math.sqrt(vol / maxVol) * (isCompact ? 14 : 22);

          const avoidPoints = trades.map((t) => ({ x: xScale(t.index), y: yScale(t.price) }));
          const calloutRequests: CalloutRequest[] = isCompact
            ? []
            : trades.map((t) => ({
                id: `trade-${t.index}`,
                target: { x: xScale(t.index), y: yScale(t.price) },
                lines: [
                  { text: `$${t.price.toFixed(2)}`, fill: 'var(--text-primary)' },
                  {
                    text: `${t.volume} sh (${(t.weight * 100).toFixed(0)}%)`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: t.price >= computed.vwap ? ['above', 'top-right'] : ['below', 'bottom-right'],
                gapY: bubbleRadius(t.volume) + 8,
                gapX: 12,
                padX: 7,
                padY: 4,
              }));

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            innerWidth,
            innerHeight,
            boxMargin: 6,
          }).map((c) => ({ ...c, showLeader: true }));

          const vwapY = yScale(computed.vwap);
          const eqY = yScale(computed.equalWeightedAvgPrice);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Equal-weighted mean reference */}
              <line
                x1={0}
                x2={innerWidth}
                y1={eqY}
                y2={eqY}
                stroke="var(--series-secondary)"
                strokeDasharray="5,4"
                strokeWidth={1.6}
              />
              {!isCompact && (
                <text
                  x={innerWidth - 4}
                  y={eqY + (eqY > vwapY ? 13 : -5)}
                  textAnchor="end"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  Equal-wt ${computed.equalWeightedAvgPrice.toFixed(2)}
                </text>
              )}

              {/* Final VWAP reference */}
              <line
                x1={0}
                x2={innerWidth}
                y1={vwapY}
                y2={vwapY}
                stroke="var(--accent-primary)"
                strokeDasharray="2,3"
                strokeOpacity={0.5}
                strokeWidth={1.2}
              />

              {/* Running cumulative VWAP line */}
              <LinePath
                data={trades}
                x={(d) => xScale(d.index)}
                y={(d) => yScale(d.runningVwap)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
                curve={curveMonotoneX}
              />

              {/* Volume-sized trade bubbles */}
              {trades.map((t) => {
                const cx = xScale(t.index);
                const cy = yScale(t.price);
                const r = bubbleRadius(t.volume);
                return (
                  <g key={t.index}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.22}
                      stroke="var(--semantic-positive)"
                      strokeWidth={1.8}
                    />
                    <circle
                      cx={cx}
                      cy={yScale(t.runningVwap)}
                      r={4}
                      fill="var(--accent-primary)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.5}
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
                tickValues={trades.map((t) => t.index)}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => {
                  const found = trades.find((t) => t.index === Number(v));
                  return found ? found.label : '';
                }}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Sequential intraday trade prints (bubble area proportional to volume)"
                labelOffset={26}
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

      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          Running cumulative VWAP
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Equal-weighted average price
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--semantic-positive)] bg-[var(--semantic-positive)]/25" />
          Trade print (sized by volume)
        </span>
      </div>
    </div>
  );
}

function LiquidationView({
  computed,
  height,
}: {
  computed: OrderBookLiquidityResult;
  height: number;
}) {
  const curve = computed.liquidationCurve;
  const maxShownDays = Math.min(
    60,
    Math.max(8, Math.ceil(computed.minTradingDays * 1.8), Math.ceil(computed.exactLiquidationDays * 2.2)),
  );
  const clippedCurve = curve.map((pt) => ({
    ...pt,
    exactClamped: Math.min(maxShownDays, pt.exactDays),
    minClamped: Math.min(maxShownDays, pt.minDays),
  }));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Min horizon: {computed.minTradingDays} trading day{computed.minTradingDays === 1 ? '' : 's'} (
          {computed.exactLiquidationDays.toFixed(2)} exact) at {(computed.maxAdvParticipation * 100).toFixed(0)}% ADV
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Float {computed.marketFloatM.toFixed(0)}M ({(computed.freeFloatPct * 100).toFixed(0)}%) · Turnover{' '}
          {(computed.dailyTurnoverRatio * 100).toFixed(2)}%/day · Position {(computed.positionPctAdv * 100).toFixed(1)}%
          ADV
        </span>
      </div>

      <PlotFrame
        title="Hyperbolic exact liquidation days and discrete integer ceiling step curve across max ADV participation cap"
        height={Math.max(290, height - 42)}
        margin={{ top: 24, right: 24, bottom: 56, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0.01, 0.3],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxShownDays],
            range: [innerHeight, 0],
            nice: true,
          });

          const activeX = xScale(Math.min(0.3, Math.max(0.01, computed.maxAdvParticipation)));
          const activeExactY = yScale(Math.min(maxShownDays, computed.exactLiquidationDays));
          const activeMinY = yScale(Math.min(maxShownDays, computed.minTradingDays));

          const avoidBoxes: CalloutBox[] = [];
          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests: [
                  {
                    id: 'liq-active',
                    target: { x: activeX, y: activeMinY },
                    lines: [
                      {
                        text: `Cap ${(computed.maxAdvParticipation * 100).toFixed(0)}% ADV`,
                        fill: 'var(--text-primary)',
                      },
                      {
                        text: `${computed.exactLiquidationDays.toFixed(2)} -> ${computed.minTradingDays} days`,
                        fill: 'var(--accent-primary)',
                      },
                    ],
                    preferredPlacements: ['top-right', 'top-left', 'above', 'right'],
                    padX: 8,
                    padY: 5,
                  },
                ],
                avoidPoints: [
                  { x: activeX, y: activeExactY },
                  { x: activeX, y: activeMinY },
                ],
                avoidBoxes,
                curveSamples: clippedCurve.map((pt) => ({
                  x: xScale(pt.participationPct),
                  y: yScale(pt.exactClamped),
                })),
                innerWidth,
                innerHeight,
              }).map((c) => {
                const edge = closestPointOnBox(c.box, c.target);
                return {
                  ...c,
                  showLeader: Math.hypot(edge.x - c.target.x, edge.y - c.target.y) > 4,
                };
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

              {/* Integer ceiling step curve */}
              <LinePath
                data={clippedCurve}
                x={(d) => xScale(d.participationPct)}
                y={(d) => yScale(d.minClamped)}
                stroke="var(--accent-primary)"
                strokeWidth={2.2}
                curve={curveStepAfter}
              />

              {/* Smooth continuous hyperbolic curve */}
              <LinePath
                data={clippedCurve}
                x={(d) => xScale(d.participationPct)}
                y={(d) => yScale(d.exactClamped)}
                stroke="var(--series-secondary)"
                strokeWidth={1.7}
                strokeDasharray="5,4"
                curve={curveMonotoneX}
              />

              {/* Active participation threshold vertical guide */}
              <line
                x1={activeX}
                x2={activeX}
                y1={0}
                y2={innerHeight}
                stroke="var(--accent-primary)"
                strokeDasharray="3,3"
                strokeOpacity={0.55}
              />

              {/* Active exact and ceiling markers */}
              <circle
                cx={activeX}
                cy={activeExactY}
                r={4}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />
              <circle
                cx={activeX}
                cy={activeMinY}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}d`}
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
                label="Maximum daily participation cap (% of ADV)"
                labelOffset={26}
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

      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          Minimum trading days (ceiling step)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Exact liquidation days (Position / (ADV × p))
        </span>
      </div>
    </div>
  );
}

export function OrderBookLiquidityChart({
  computed,
  height = 400,
}: VisualizerChartProps<OrderBookLiquidityParams, OrderBookLiquidityResult>) {
  if (computed.viewMode === 1) {
    return <VwapView computed={computed} height={height} />;
  }
  if (computed.viewMode === 2) {
    return <LiquidationView computed={computed} height={height} />;
  }
  return <OrderBookView computed={computed} height={height} />;
}
