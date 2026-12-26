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
import { useCournotProfitGrid } from '@/engine/use-surface-grid';
import type {
  CournotOligopolyOutput,
  CournotOligopolyParams,
  Nash2x2Cell,
} from '@/math/economics/cournot-oligopoly';

function fmtQty(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= 100) return value.toFixed(0);
  if (Math.abs(value - Math.round(value)) < 0.05) return Math.round(value).toFixed(0);
  return value.toFixed(1);
}

function fmtPrice(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `$${Math.abs(value - Math.round(value)) < 0.05 ? Math.round(value).toFixed(0) : value.toFixed(1)}`;
}

function fmtProfit(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 10000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function fmtStrategy(s: 'low' | 'high'): string {
  return s === 'high' ? 'High price' : 'Low price';
}

function NashCellCard({ cell }: { cell: Nash2x2Cell }) {
  const borderClass = cell.isPureNash
    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
    : cell.isJointOptimum
      ? 'border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)]'
      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]';

  return (
    <div
      className={`flex flex-col justify-between rounded-[8px] border p-3 transition-colors ${borderClass}`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Joint ${cell.jointProfit.toFixed(0)}
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {cell.isPureNash && (
            <span className="rounded-[4px] bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-on-primary)]">
              Pure Nash
            </span>
          )}
          {cell.isJointOptimum && (
            <span className="rounded-[4px] border border-[var(--semantic-positive)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--semantic-positive)]">
              Joint max
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>ArcCo</span>
            {cell.isRowBestResponse && (
              <span className="font-mono-num text-[10px] font-medium text-[var(--accent-primary)]">
                BR
              </span>
            )}
          </div>
          <div
            className={`mt-0.5 font-mono-num text-[16px] font-semibold ${
              cell.isRowBestResponse
                ? 'text-[var(--accent-primary)] underline decoration-2 underline-offset-4'
                : 'text-[var(--text-primary)]'
            }`}
          >
            ${cell.rowPayoff.toFixed(0)}
          </div>
        </div>

        <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>BatCo</span>
            {cell.isColBestResponse && (
              <span className="font-mono-num text-[10px] font-medium text-[var(--series-secondary)]">
                BR
              </span>
            )}
          </div>
          <div
            className={`mt-0.5 font-mono-num text-[16px] font-semibold ${
              cell.isColBestResponse
                ? 'text-[var(--series-secondary)] underline decoration-2 underline-offset-4'
                : 'text-[var(--text-primary)]'
            }`}
          >
            ${cell.colPayoff.toFixed(0)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CournotOligopolyChart({
  params,
  computed,
  viewMode,
  height = 400,
}: VisualizerChartProps<CournotOligopolyParams, CournotOligopolyOutput>) {
  const profitGrid = useCournotProfitGrid(
    params,
    computed.profitGrid,
    viewMode === 'heatmap-2d',
    35,
  );

  const isStackelberg = computed.modelMode === 1;
  const isNashMode = computed.modelMode === 2;

  const benchmarks = useMemo(
    () => [
      {
        id: 'monopoly',
        label: 'Monopoly (N=1)',
        qty: computed.monopoly.totalQty,
        price: computed.monopoly.price,
        profit: computed.monopoly.totalProfit,
        colorVar: 'var(--text-secondary)',
      },
      {
        id: 'cournot',
        label: `Cournot (N=${computed.numFirms})`,
        qty: computed.cournot.totalQty,
        price: computed.cournot.price,
        profit: computed.cournot.totalProfit,
        colorVar: 'var(--accent-primary)',
      },
      {
        id: 'stackelberg',
        label: 'Stackelberg (N=2)',
        qty: computed.stackelberg.totalQty,
        price: computed.stackelberg.price,
        profit: computed.stackelberg.totalProfit,
        colorVar: 'var(--series-secondary)',
      },
      {
        id: 'competition',
        label: 'Competition (N→∞)',
        qty: computed.competition.totalQty,
        price: computed.competition.price,
        profit: computed.competition.totalProfit,
        colorVar: 'var(--semantic-positive)',
      },
    ],
    [computed],
  );

  if (viewMode === 'heatmap-2d') {
    const markerQ1 = isStackelberg
      ? computed.stackelberg.leaderQty
      : computed.duopoly.perFirmQty;
    const markerQ2 = isStackelberg
      ? computed.stackelberg.followerQty
      : computed.duopoly.perFirmQty;
    const markerProfit = isStackelberg
      ? computed.stackelberg.leaderProfit
      : computed.duopoly.perFirmProfit;
    const markerTag = isStackelberg ? 'Stackelberg (q_L, q_F)' : 'Cournot (q₁*, q₂*)';

    return (
      <Heatmap2D
        grid={profitGrid}
        xLabel="Firm 1 output (q₁)"
        yLabel="Firm 2 output (q₂)"
        formatX={(x) => fmtQty(x)}
        formatY={(y) => fmtQty(y)}
        formatValue={(v) => fmtProfit(v)}
        formatLegendValue={(v) => fmtProfit(v)}
        xShortLabel="q₁"
        yShortLabel="q₂"
        valuePrefix="π₁ "
        currentX={markerQ1}
        currentY={markerQ2}
        undefinedLabel="Market price ≤ 0"
        footnote={`${markerTag} = (${fmtQty(markerQ1)}, ${fmtQty(markerQ2)}) → π₁ = ${fmtProfit(markerProfit)} · Hatched zone: P ≤ 0`}
        ariaLabel="Firm 1 profit heatmap across Firm 1 output q1 and Firm 2 output q2"
        height={height}
      />
    );
  }

  if (isNashMode) {
    const { nash } = computed;
    const postTransferArcCo = nash.cellById.highHigh.rowPayoff - nash.minSidePayment;
    const postTransferBatCo = nash.cellById.highHigh.colPayoff + nash.minSidePayment;
    const maxQ = Math.max(1e-6, computed.competition.totalQty);

    return (
      <div data-export-chart="true" className="space-y-3">
        {/* Interactive 2x2 Payoff Matrix (ArcCo vs BatCo) */}
        <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-medium text-[var(--text-primary)]">
                Simultaneous pricing game: ArcCo vs. BatCo
              </h3>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Underlined payoffs with BR mark each firm&apos;s best response given its rival&apos;s price choice.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
              <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-secondary)]">
                ArcCo dominant:{' '}
                <strong className="text-[var(--accent-primary)]">
                  {nash.rowDominantStrategy
                    ? fmtStrategy(nash.rowDominantStrategy)
                    : 'None'}
                </strong>
              </span>
              <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-secondary)]">
                BatCo dominant:{' '}
                <strong className="text-[var(--series-secondary)]">
                  {nash.colDominantStrategy
                    ? fmtStrategy(nash.colDominantStrategy)
                    : 'None'}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[118px_1fr_1fr]">
            {/* Header corner + BatCo column labels */}
            <div className="hidden items-end pb-1 text-[11px] text-[var(--text-muted)] sm:flex">
              ArcCo \ BatCo
            </div>
            <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-center text-[12px] font-medium text-[var(--series-secondary)]">
              BatCo: High price
            </div>
            <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-center text-[12px] font-medium text-[var(--series-secondary)]">
              BatCo: Low price
            </div>

            {/* Row 1: ArcCo High */}
            <div className="flex items-center justify-center rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-2 text-center text-[12px] font-medium text-[var(--accent-primary)]">
              ArcCo: High price
            </div>
            <NashCellCard cell={nash.cellById.highHigh} />
            <NashCellCard cell={nash.cellById.highLow} />

            {/* Row 2: ArcCo Low */}
            <div className="flex items-center justify-center rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-2 text-center text-[12px] font-medium text-[var(--accent-primary)]">
              ArcCo: Low price
            </div>
            <NashCellCard cell={nash.cellById.lowHigh} />
            <NashCellCard cell={nash.cellById.lowLow} />
          </div>

          {/* Collusion & side-payment analysis strip */}
          <div className="mt-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[var(--text-primary)]">
                Collusion stability and side-payment check
              </span>
              <span
                className={`font-mono-num text-[11px] font-medium ${
                  nash.collusionSelfEnforcing || nash.sidePaymentFeasible
                    ? 'text-[var(--semantic-positive)]'
                    : 'text-[var(--semantic-negative)]'
                }`}
              >
                {nash.collusionSelfEnforcing
                  ? 'No transfer needed · (High, High) is Nash'
                  : nash.sidePaymentFeasible
                    ? `Min transfer T = $${nash.minSidePayment} → Split ($${postTransferArcCo}, $${postTransferBatCo})`
                    : `Infeasible · Required T = $${nash.minSidePayment} exceeds ArcCo surplus ($${nash.arccoCoopSurplus})`}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
              {nash.collusionSelfEnforcing
                ? `At BatCo's current cheating payoff ($${nash.payoffs.highLow.col}), pricing High strictly beats undercutting ($${nash.payoffs.highHigh.col}), so the cooperative outcome sustains itself without transfers.`
                : nash.sidePaymentFeasible
                  ? `Undercutting to Low earns BatCo an extra $${nash.batcoCheatGain} over (High, High). ArcCo must share at least $${nash.minSidePayment} of its $${nash.payoffs.highHigh.row} cooperative payoff so BatCo clears $${nash.payoffs.highLow.col} while ArcCo still beats its $${nash.payoffs.highLow.row} Nash payoff.`
                  : `BatCo's cheating gain ($${nash.batcoCheatGain}) requires a side-payment of at least $${nash.minSidePayment}, which would leave ArcCo with $${postTransferArcCo} — below its non-cooperative payoff of $${nash.payoffs.highLow.row}.`}
            </p>
          </div>
        </div>

        {/* Compact market-structure benchmark strip */}
        <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              Continuous market-structure benchmark (P = {computed.demandIntercept.toFixed(0)} −{' '}
              {computed.demandSlope.toFixed(2)}Q, MC = ${computed.marginalCost.toFixed(0)})
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              Q_M &lt; Q_Cournot(2) &lt; Q_S &lt; Q_C
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {benchmarks.map((item) => {
              const pct = Math.max(0, Math.min(100, (item.qty / maxQ) * 100));
              return (
                <div
                  key={item.id}
                  className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[var(--text-primary)]">
                      {item.label}
                    </span>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {fmtPrice(item.price)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-[3px] bg-[var(--bg-raised)]">
                    <div
                      className="h-full rounded-[3px]"
                      style={{ width: `${pct}%`, backgroundColor: item.colorVar }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between font-mono-num text-[10px] text-[var(--text-muted)]">
                    <span>Q = {fmtQty(item.qty)}</span>
                    <span>Π = {fmtProfit(item.profit)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Primary 2D mode: Synchronized Market Demand + Reaction-Function Phase Plot
  const panelHeight = Math.max(310, height - 44);
  const qDomainMax = computed.chokeQty * 1.05;
  const pDomainMax = computed.demandIntercept * 1.06;
  const phaseMax = computed.competition.totalQty * 1.08;

  const activeDemandQ = isStackelberg
    ? computed.stackelberg.totalQty
    : computed.cournot.totalQty;
  const activeDemandP = isStackelberg
    ? computed.stackelberg.price
    : computed.cournot.price;

  return (
    <div>
      {computed.mcClamped && (
        <div className="mb-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px] text-[var(--text-secondary)]">
          Marginal cost was clamped below the demand intercept (MC = ${computed.marginalCost.toFixed(0)}) to preserve positive economic trade.
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Panel 1: Market Demand P = a - bQ & Marginal Cost MC */}
        <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2">
          <div className="mb-1 flex items-center justify-between px-1.5 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              Market demand &amp; equilibria
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              P = {computed.demandIntercept.toFixed(0)} − {computed.demandSlope.toFixed(2)}Q
            </span>
          </div>

          <PlotFrame
            title="Market demand curve with Monopoly, Cournot, Stackelberg, and Perfect Competition equilibria"
            height={panelHeight}
            minHeight={250}
            margin={{ top: 18, right: 18, bottom: 48, left: 56 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const xScale = scaleLinear<number>({
                domain: [0, qDomainMax],
                range: [0, innerWidth],
              });
              const yScale = scaleLinear<number>({
                domain: [0, pDomainMax],
                range: [innerHeight, 0],
              });

              const mcY = yScale(computed.marginalCost);
              const monoX = xScale(computed.monopoly.totalQty);
              const monoY = yScale(computed.monopoly.price);
              const cournotX = xScale(computed.cournot.totalQty);
              const cournotY = yScale(computed.cournot.price);
              const stackX = xScale(computed.stackelberg.totalQty);
              const stackY = yScale(computed.stackelberg.price);
              const compX = xScale(computed.competition.totalQty);
              const compY = yScale(computed.competition.price);

              const activeX = xScale(activeDemandQ);
              const activeY = yScale(activeDemandP);
              const profitBoxTop = Math.min(activeY, mcY);
              const profitBoxHeight = Math.max(0, mcY - activeY);

              const calloutRequests: CalloutRequest[] = [
                {
                  id: 'active-eq',
                  target: { x: activeX, y: activeY },
                  lines: [
                    {
                      text: isStackelberg
                        ? `Stackelberg (${fmtQty(computed.stackelberg.totalQty)}, ${fmtPrice(computed.stackelberg.price)})`
                        : `Cournot N=${computed.numFirms} (${fmtQty(computed.cournot.totalQty)}, ${fmtPrice(computed.cournot.price)})`,
                      fill: isStackelberg
                        ? 'var(--series-secondary)'
                        : 'var(--accent-primary)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'above', 'right', 'bottom-left'],
                  priority: 10,
                  stroke: isStackelberg
                    ? 'var(--series-secondary)'
                    : 'var(--accent-primary)',
                },
                {
                  id: 'comp-eq',
                  target: { x: compX, y: compY },
                  lines: [
                    {
                      text: `Comp (${fmtQty(computed.competition.totalQty)}, ${fmtPrice(computed.competition.price)})`,
                      fill: 'var(--semantic-positive)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'above', 'top-left'],
                  priority: 6,
                  stroke: 'var(--semantic-positive)',
                },
              ];

              if (computed.numFirms !== 1 || isStackelberg) {
                calloutRequests.push({
                  id: 'mono-eq',
                  target: { x: monoX, y: monoY },
                  lines: [
                    {
                      text: `Mono (${fmtQty(computed.monopoly.totalQty)}, ${fmtPrice(computed.monopoly.price)})`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'above', 'bottom-left'],
                  priority: 5,
                  stroke: 'var(--border-strong)',
                });
              }

              const avoidPoints: CalloutPoint[] = [
                { x: monoX, y: monoY },
                { x: cournotX, y: cournotY },
                { x: stackX, y: stackY },
                { x: compX, y: compY },
              ];

              const curveSamples: CalloutPoint[] = Array.from({ length: 12 }, (_, idx) => {
                const q = (computed.chokeQty * idx) / 11;
                const p = Math.max(0, computed.demandIntercept - computed.demandSlope * q);
                return { x: xScale(q), y: yScale(p) };
              });

              const callouts = resolveCalloutLayout({
                requests: calloutRequests,
                avoidPoints,
                curveSamples,
                innerWidth,
                innerHeight,
                edgePad: 6,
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
                  <GridColumns
                    scale={xScale}
                    height={innerHeight}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                    numTicks={isCompact ? 4 : 5}
                  />

                  {/* Active industry profit rectangle (P* - MC) * Q* */}
                  {profitBoxHeight > 0 && activeX > 0 && (
                    <rect
                      x={0}
                      y={profitBoxTop}
                      width={activeX}
                      height={profitBoxHeight}
                      fill={
                        isStackelberg
                          ? 'var(--series-secondary)'
                          : 'var(--accent-primary)'
                      }
                      fillOpacity={0.09}
                    />
                  )}

                  {/* Monopoly Marginal Revenue reference MR = a - 2bQ */}
                  <line
                    x1={xScale(0)}
                    y1={yScale(computed.demandIntercept)}
                    x2={xScale(computed.chokeQty / 2)}
                    y2={yScale(0)}
                    stroke="var(--border-strong)"
                    strokeWidth={1.2}
                    strokeDasharray="4,3"
                  />

                  {/* Market Demand curve P = a - bQ */}
                  <line
                    x1={xScale(0)}
                    y1={yScale(computed.demandIntercept)}
                    x2={xScale(computed.chokeQty)}
                    y2={yScale(0)}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.2}
                  />

                  {/* Constant Marginal Cost line */}
                  <line
                    x1={0}
                    y1={mcY}
                    x2={innerWidth}
                    y2={mcY}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.8}
                    strokeDasharray="5,3"
                  />

                  {/* Active equilibrium guide hairlines */}
                  <line
                    x1={activeX}
                    y1={activeY}
                    x2={activeX}
                    y2={innerHeight}
                    stroke={
                      isStackelberg
                        ? 'var(--series-secondary)'
                        : 'var(--accent-primary)'
                    }
                    strokeWidth={1.1}
                    strokeDasharray="2,3"
                    strokeOpacity={0.7}
                  />
                  <line
                    x1={0}
                    y1={activeY}
                    x2={activeX}
                    y2={activeY}
                    stroke={
                      isStackelberg
                        ? 'var(--series-secondary)'
                        : 'var(--accent-primary)'
                    }
                    strokeWidth={1.1}
                    strokeDasharray="2,3"
                    strokeOpacity={0.7}
                  />

                  {/* Benchmark markers: Monopoly, Competition, Stackelberg, Cournot */}
                  <circle
                    cx={monoX}
                    cy={monoY}
                    r={4}
                    fill="var(--text-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.4}
                  />
                  <circle
                    cx={compX}
                    cy={compY}
                    r={4.2}
                    fill="var(--semantic-positive)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.4}
                  />
                  <circle
                    cx={stackX}
                    cy={stackY}
                    r={isStackelberg ? 5.8 : 4}
                    fill="var(--series-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.6}
                  />
                  <circle
                    cx={cournotX}
                    cy={cournotY}
                    r={isStackelberg ? 4 : 5.8}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.6}
                  />

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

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
                    label="Market price (P)"
                    labelOffset={42}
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
                    numTicks={isCompact ? 4 : 5}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => fmtQty(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                    label="Industry quantity (Q)"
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
        </div>

        {/* Panel 2: Duopoly Reaction-Function Phase Plot (q1 vs q2) */}
        <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2">
          <div className="mb-1 flex items-center justify-between px-1.5 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              Reaction-function phase plot
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              {computed.numFirms === 2
                ? 'R₁(q₂) ∩ R₂(q₁)'
                : `2-firm plane · Demand panel N=${computed.numFirms}`}
            </span>
          </div>

          <PlotFrame
            title="Duopoly reaction functions R1(q2) and R2(q1), collusive line, Cournot Nash intersection, and Stackelberg point"
            height={panelHeight}
            minHeight={250}
            margin={{ top: 18, right: 18, bottom: 48, left: 56 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const xScale = scaleLinear<number>({
                domain: [0, phaseMax],
                range: [0, innerWidth],
              });
              const yScale = scaleLinear<number>({
                domain: [0, phaseMax],
                range: [innerHeight, 0],
              });

              const { r1, r2, collusive } = computed.reactionLines;
              const cournotX = xScale(computed.duopoly.perFirmQty);
              const cournotY = yScale(computed.duopoly.perFirmQty);
              const stackX = xScale(computed.stackelberg.leaderQty);
              const stackY = yScale(computed.stackelberg.followerQty);
              const cartelX = xScale(computed.cartelSplit.q1);
              const cartelY = yScale(computed.cartelSplit.q2);

              const calloutRequests: CalloutRequest[] = [
                {
                  id: 'phase-cournot',
                  target: { x: cournotX, y: cournotY },
                  lines: [
                    {
                      text: `Cournot (${fmtQty(computed.duopoly.perFirmQty)}, ${fmtQty(computed.duopoly.perFirmQty)})`,
                      fill: 'var(--accent-primary)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'above', 'right'],
                  priority: isStackelberg ? 7 : 10,
                  stroke: 'var(--accent-primary)',
                },
                {
                  id: 'phase-stackelberg',
                  target: { x: stackX, y: stackY },
                  lines: [
                    {
                      text: `Stackelberg (${fmtQty(computed.stackelberg.leaderQty)}, ${fmtQty(computed.stackelberg.followerQty)})`,
                      fill: 'var(--series-secondary)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'right', 'below'],
                  priority: isStackelberg ? 10 : 6,
                  stroke: 'var(--series-secondary)',
                },
                {
                  id: 'phase-cartel',
                  target: { x: cartelX, y: cartelY },
                  lines: [
                    {
                      text: `Cartel (${fmtQty(computed.cartelSplit.q1)}, ${fmtQty(computed.cartelSplit.q2)})`,
                      fill: 'var(--semantic-positive)',
                    },
                  ],
                  preferredPlacements: ['bottom-left', 'left', 'below'],
                  priority: 5,
                  stroke: 'var(--semantic-positive)',
                },
              ];

              const avoidPoints: CalloutPoint[] = [
                { x: cournotX, y: cournotY },
                { x: stackX, y: stackY },
                { x: cartelX, y: cartelY },
              ];

              const curveSamples: CalloutPoint[] = [
                ...Array.from({ length: 8 }, (_, idx) => {
                  const t = idx / 7;
                  return {
                    x: xScale(r1.x1 + (r1.x2 - r1.x1) * t),
                    y: yScale(r1.y1 + (r1.y2 - r1.y1) * t),
                  };
                }),
                ...Array.from({ length: 8 }, (_, idx) => {
                  const t = idx / 7;
                  return {
                    x: xScale(r2.x1 + (r2.x2 - r2.x1) * t),
                    y: yScale(r2.y1 + (r2.y2 - r2.y1) * t),
                  };
                }),
              ];

              const callouts = resolveCalloutLayout({
                requests: calloutRequests,
                avoidPoints,
                curveSamples,
                innerWidth,
                innerHeight,
                edgePad: 6,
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
                  <GridColumns
                    scale={xScale}
                    height={innerHeight}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                    numTicks={isCompact ? 4 : 5}
                  />

                  {/* 45-degree symmetry ray q1 = q2 */}
                  <line
                    x1={xScale(0)}
                    y1={yScale(0)}
                    x2={xScale(phaseMax)}
                    y2={yScale(phaseMax)}
                    stroke="var(--border-hairline)"
                    strokeWidth={1}
                    strokeDasharray="2,4"
                  />

                  {/* Collusive contract line q1 + q2 = Q_M */}
                  <line
                    x1={xScale(collusive.x1)}
                    y1={yScale(collusive.y1)}
                    x2={xScale(collusive.x2)}
                    y2={yScale(collusive.y2)}
                    stroke="var(--semantic-positive)"
                    strokeWidth={1.6}
                    strokeDasharray="5,3"
                  />

                  {/* Firm 1 reaction curve R1(q2) */}
                  <line
                    x1={xScale(r1.x1)}
                    y1={yScale(r1.y1)}
                    x2={xScale(r1.x2)}
                    y2={yScale(r1.y2)}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.2}
                  />

                  {/* Firm 2 reaction curve R2(q1) */}
                  <line
                    x1={xScale(r2.x1)}
                    y1={yScale(r2.y1)}
                    x2={xScale(r2.x2)}
                    y2={yScale(r2.y2)}
                    stroke="var(--series-secondary)"
                    strokeWidth={2.2}
                  />

                  {/* Symmetric cartel split */}
                  <rect
                    x={cartelX - 4}
                    y={cartelY - 4}
                    width={8}
                    height={8}
                    transform={`rotate(45 ${cartelX} ${cartelY})`}
                    fill="var(--semantic-positive)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.4}
                  />

                  {/* Cournot Nash intersection */}
                  <circle
                    cx={cournotX}
                    cy={cournotY}
                    r={isStackelberg ? 4.4 : 5.8}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.6}
                  />

                  {/* Stackelberg leader-follower equilibrium on R2(q1) */}
                  <circle
                    cx={stackX}
                    cy={stackY}
                    r={isStackelberg ? 5.8 : 4.4}
                    fill="var(--series-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.6}
                  />

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                  <AxisLeft
                    scale={yScale}
                    numTicks={isCompact ? 4 : 5}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => fmtQty(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'end',
                      dy: '0.33em',
                    })}
                    label="Firm 2 output (q₂)"
                    labelOffset={42}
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
                    numTicks={isCompact ? 4 : 5}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => fmtQty(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                    label="Firm 1 output (q₁)"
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
        </div>
      </div>

      {/* Quiet inline legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Demand P(Q) / R₁(q₂) · Cournot
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--series-secondary)]" />
          MC / R₂(q₁) · Stackelberg
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Collusive q₁ + q₂ = Q_M · Competition
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--border-strong)]" />
          Monopoly MR = a − 2bQ
        </span>
      </div>
    </div>
  );
}
