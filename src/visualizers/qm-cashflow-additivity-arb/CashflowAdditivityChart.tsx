'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
} from '@/components/charts/ChartCallout';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  CashflowAdditivityParams,
  CashflowAdditivityResult,
} from '@/math/quant/cashflow-additivity';

function BinomialTreeSvg({
  computed,
  height,
}: {
  computed: CashflowAdditivityResult;
  height: number;
}) {
  const b = computed.binomial;
  const isCall = computed.optionType === 0;
  const active = b.active;
  const optLabel = isCall ? 'c' : 'p';

  return (
    <PlotFrame
      title="One-period binomial option pricing tree"
      height={height}
      margin={{ top: 24, right: 28, bottom: 32, left: 28 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const leftX = isCompact ? 62 : 108;
        const rightX = Math.max(leftX + 140, innerWidth - (isCompact ? 90 : 148));
        const midY = innerHeight * 0.44;
        const upY = Math.max(48, innerHeight * 0.16);
        const downY = Math.min(innerHeight - 92, innerHeight * 0.72);
        const cardW = isCompact ? 116 : 164;
        const cardH = isCompact ? 62 : 70;
        const rootW = isCompact ? 112 : 154;
        const rootH = isCompact ? 68 : 78;
        const stripY = innerHeight - 54;

        return (
          <Group left={margin.left} top={margin.top}>
            {/* Branches */}
            <line
              x1={leftX + rootW / 2}
              y1={midY - 8}
              x2={rightX - cardW / 2}
              y2={upY}
              stroke={b.isNoArbitrage ? 'var(--semantic-positive)' : 'var(--semantic-negative)'}
              strokeWidth={1.75}
            />
            <line
              x1={leftX + rootW / 2}
              y1={midY + 8}
              x2={rightX - cardW / 2}
              y2={downY}
              stroke="var(--text-muted)"
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />

            {/* Branch labels */}
            <text
              x={(leftX + rightX) / 2 - 4}
              y={(midY + upY) / 2 - 10}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill="var(--semantic-positive)"
            >
              {`u = ${(b.upReturn >= 0 ? '+' : '') + (b.upReturn * 100).toFixed(1)}%`}
            </text>
            <text
              x={(leftX + rightX) / 2 - 4}
              y={(midY + downY) / 2 + 20}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill="var(--text-secondary)"
            >
              {`d = ${(b.downReturn * 100).toFixed(1)}%`}
            </text>

            {/* Time labels */}
            <text
              x={leftX}
              y={10}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-sans)"
              fill="var(--text-muted)"
            >
              t = 0 (Today)
            </text>
            <text
              x={rightX}
              y={10}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-sans)"
              fill="var(--text-muted)"
            >
              t = 1 (Expiry)
            </text>

            {/* Root node (t = 0) */}
            <g transform={`translate(${leftX - rootW / 2}, ${midY - rootH / 2})`}>
              <rect
                width={rootW}
                height={rootH}
                rx={8}
                fill="var(--bg-surface)"
                stroke="var(--accent-primary)"
                strokeWidth={1.75}
              />
              <text
                x={12}
                y={22}
                fontSize={12}
                fontFamily="var(--font-mono)"
                fontWeight={600}
                fill="var(--text-primary)"
              >
                {`S₀ = $${b.spotPrice.toFixed(2)}`}
              </text>
              <text
                x={12}
                y={41}
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--series-secondary)"
              >
                {`${optLabel}₀ = $${active.optionPrice.toFixed(2)}`}
              </text>
              <text
                x={12}
                y={58}
                fontSize={10.5}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                {`h = ${active.hedgeRatio.toFixed(3)} · r = ${(b.riskFreeRate * 100).toFixed(1)}%`}
              </text>
            </g>

            {/* Up node (t = 1) */}
            <g transform={`translate(${rightX - cardW / 2}, ${upY - cardH / 2})`}>
              <rect
                width={cardW}
                height={cardH}
                rx={8}
                fill="var(--bg-surface)"
                stroke="var(--semantic-positive)"
                strokeWidth={1.5}
              />
              <text
                x={12}
                y={21}
                fontSize={11.5}
                fontFamily="var(--font-mono)"
                fontWeight={600}
                fill="var(--text-primary)"
              >
                {`S₁ᵘ = $${b.upPrice.toFixed(2)}`}
              </text>
              <text
                x={12}
                y={39}
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--series-secondary)"
              >
                {`${optLabel}₁ᵘ = $${active.payoffUp.toFixed(2)}`}
              </text>
              <text
                x={12}
                y={55}
                fontSize={10.5}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                {`V₁ᵘ = $${active.replicatedValueUp.toFixed(2)}`}
              </text>
            </g>

            {/* Down node (t = 1) */}
            <g transform={`translate(${rightX - cardW / 2}, ${downY - cardH / 2})`}>
              <rect
                width={cardW}
                height={cardH}
                rx={8}
                fill="var(--bg-surface)"
                stroke="var(--border-strong)"
                strokeWidth={1.5}
              />
              <text
                x={12}
                y={21}
                fontSize={11.5}
                fontFamily="var(--font-mono)"
                fontWeight={600}
                fill="var(--text-primary)"
              >
                {`S₁ᵈ = $${b.downPrice.toFixed(2)}`}
              </text>
              <text
                x={12}
                y={39}
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--series-secondary)"
              >
                {`${optLabel}₁ᵈ = $${active.payoffDown.toFixed(2)}`}
              </text>
              <text
                x={12}
                y={55}
                fontSize={10.5}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                {`V₁ᵈ = $${active.replicatedValueDown.toFixed(2)}`}
              </text>
            </g>

            {/* Bottom status / replicating portfolio summary strip */}
            <g transform={`translate(0, ${stripY})`}>
              <rect
                width={innerWidth}
                height={42}
                rx={6}
                fill="var(--bg-raised)"
                stroke={b.isNoArbitrage ? 'var(--border-hairline)' : 'var(--semantic-negative)'}
                strokeWidth={1}
              />
              <text
                x={12}
                y={25}
                fontSize={isCompact ? 10 : 11}
                fontFamily="var(--font-mono)"
                fill={b.isNoArbitrage ? 'var(--text-primary)' : 'var(--semantic-negative)'}
              >
                {b.isNoArbitrage
                  ? `No-arb check: $${b.downPrice.toFixed(2)} < $${(b.spotPrice * b.growthFactor).toFixed(2)} < $${b.upPrice.toFixed(2)} · V₁ᵘ = V₁ᵈ = $${active.replicatedValue.toFixed(2)} · X = $${b.strikePrice.toFixed(2)}`
                  : b.violationReason ?? 'No-arbitrage bound violated.'}
              </text>
            </g>
          </Group>
        );
      }}
    </PlotFrame>
  );
}

function ForwardBridgeSvg({
  computed,
  height,
}: {
  computed: CashflowAdditivityResult;
  height: number;
}) {
  const f = computed.forward;

  return (
    <PlotFrame
      title="Two-path implied forward rate bridge"
      height={height}
      margin={{ top: 24, right: 28, bottom: 32, left: 28 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const x0 = isCompact ? 34 : 58;
        const x1 = innerWidth / 2;
        const x2 = innerWidth - (isCompact ? 34 : 58);
        const yTop = innerHeight * 0.25;
        const yBot = innerHeight * 0.62;
        const yMid = (yTop + yBot) / 2;
        const nodeR = 7;

        const dirLabel =
          f.arbitrageDirection === 'lend-rollover'
            ? `Arbitrage: borrow 2Y at ${(f.r2 * 100).toFixed(2)}%, invest 1Y + forward at ${(f.marketF12 * 100).toFixed(2)}% → +$${f.arbitrageProfitAtT2.toFixed(2)} at t=2`
            : f.arbitrageDirection === 'lock-2y'
              ? `Arbitrage: lock 2Y at ${(f.r2 * 100).toFixed(2)}%, borrow 1Y + forward at ${(f.marketF12 * 100).toFixed(2)}% → +$${f.arbitrageProfitAtT2.toFixed(2)} at t=2`
              : `No-arbitrage equilibrium: rollover equals 2Y compounding ($${f.fv2.toFixed(2)})`;

        return (
          <Group left={margin.left} top={margin.top}>
            {/* Time guides */}
            {[
              { x: x0, label: 't = 0' },
              { x: x1, label: 't = 1' },
              { x: x2, label: 't = 2' },
            ].map((t) => (
              <g key={t.label}>
                <line
                  x1={t.x}
                  y1={24}
                  x2={t.x}
                  y2={innerHeight - 66}
                  stroke="var(--border-hairline)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <text
                  x={t.x}
                  y={14}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-muted)"
                >
                  {t.label}
                </text>
              </g>
            ))}

            {/* Path A: Direct 2Y spot */}
            <line
              x1={x0}
              y1={yTop}
              x2={x2}
              y2={yTop}
              stroke="var(--accent-primary)"
              strokeWidth={2.5}
            />
            <circle cx={x0} cy={yTop} r={nodeR} fill="var(--accent-primary)" />
            <circle cx={x2} cy={yTop} r={nodeR} fill="var(--accent-primary)" />
            <text
              x={x1}
              y={yTop - 16}
              textAnchor="middle"
              fontSize={11.5}
              fontFamily="var(--font-mono)"
              fill="var(--accent-primary)"
            >
              {`Path A (2Y Spot): (1 + ${(f.r2 * 100).toFixed(2)}%)²`}
            </text>
            <text
              x={x0}
              y={yTop + 26}
              textAnchor="start"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill="var(--text-primary)"
            >
              {`PV₀ $${f.pv0.toFixed(0)}`}
            </text>
            <text
              x={x2}
              y={yTop + 26}
              textAnchor="end"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill="var(--accent-primary)"
            >
              {`FV₂ $${f.fv2.toFixed(2)}`}
            </text>

            {/* Path B: 1Y spot + Forward rollover */}
            <line
              x1={x0}
              y1={yBot}
              x2={x1}
              y2={yBot}
              stroke="var(--semantic-positive)"
              strokeWidth={2.2}
            />
            <line
              x1={x1}
              y1={yBot}
              x2={x2}
              y2={yBot}
              stroke={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--semantic-positive)'}
              strokeWidth={2.2}
              strokeDasharray={f.hasArbitrage ? '6 3' : undefined}
            />
            <circle cx={x0} cy={yBot} r={nodeR} fill="var(--semantic-positive)" />
            <circle cx={x1} cy={yBot} r={nodeR} fill="var(--semantic-positive)" />
            <circle
              cx={x2}
              cy={yBot}
              r={nodeR}
              fill={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--semantic-positive)'}
            />

            <text
              x={(x0 + x1) / 2}
              y={yBot - 14}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill="var(--semantic-positive)"
            >
              {`r₁ = ${(f.r1 * 100).toFixed(2)}%`}
            </text>
            <text
              x={(x1 + x2) / 2}
              y={yBot - 14}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--semantic-positive)'}
            >
              {`F₁,₂ = ${(f.marketF12 * 100).toFixed(2)}% (fair ${(f.impliedF12 * 100).toFixed(2)}%)`}
            </text>
            <text
              x={x1}
              y={yBot + 24}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill="var(--text-secondary)"
            >
              {`FV₁ $${f.fv1.toFixed(2)}`}
            </text>
            <text
              x={x2}
              y={yBot + 24}
              textAnchor="end"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--semantic-positive)'}
            >
              {`FV₂ᵐᵏᵗ $${f.fv2RolloverAtMarket.toFixed(2)}`}
            </text>

            {/* Equality / Arbitrage vertical bridge */}
            <line
              x1={x2}
              y1={yTop + nodeR + 4}
              x2={x2}
              y2={yBot - nodeR - 4}
              stroke={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--border-strong)'}
              strokeWidth={1.25}
            />
            <text
              x={x2 - 10}
              y={yMid + 4}
              textAnchor="end"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--text-muted)'}
            >
              {f.hasArbitrage
                ? `Δ = $${f.arbitrageProfitAtT2.toFixed(2)}`
                : 'Equal at t=2'}
            </text>

            {/* Summary strip */}
            <g transform={`translate(0, ${innerHeight - 50})`}>
              <rect
                width={innerWidth}
                height={42}
                rx={6}
                fill="var(--bg-raised)"
                stroke={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--border-hairline)'}
                strokeWidth={1}
              />
              <text
                x={12}
                y={25}
                fontSize={isCompact ? 9.5 : 11}
                fontFamily="var(--font-mono)"
                fill={f.hasArbitrage ? 'var(--series-secondary)' : 'var(--text-primary)'}
              >
                {dirLabel}
              </text>
            </g>
          </Group>
        );
      }}
    </PlotFrame>
  );
}

function FxParitySvg({
  computed,
  height,
}: {
  computed: CashflowAdditivityResult;
  height: number;
}) {
  const fx = computed.fx;

  const yDomain = useMemo<[number, number]>(() => {
    const vals = fx.curve.map((p) => p.forwardRate);
    const min = Math.min(...vals, fx.spot);
    const max = Math.max(...vals, fx.spot);
    const pad = Math.max(0.5, (max - min) * 0.14);
    return [min - pad, max + pad];
  }, [fx]);

  return (
    <PlotFrame
      title="Covered interest rate FX forward parity curve"
      height={height}
      margin={{ top: 20, right: 24, bottom: 56, left: 64 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const xScale = scaleLinear({ domain: [-0.1, 0.1], range: [0, innerWidth] });
        const yScale = scaleLinear({ domain: yDomain, range: [innerHeight, 0] });

        const clampedDiff = Math.min(0.1, Math.max(-0.1, fx.rateDiff));
        const activeX = xScale(clampedDiff);
        const activeY = yScale(fx.forwardRate);
        const spotY = yScale(fx.spot);
        const zeroX = xScale(0);

        const callouts = isCompact
          ? []
          : resolveCalloutLayout({
              requests: [
                {
                  id: 'fx-active',
                  target: { x: activeX, y: activeY },
                  lines: [
                    { text: `F₀ = ${fx.forwardRate.toFixed(3)}`, fill: 'var(--accent-primary)' },
                    {
                      text: `${fx.forwardPoints >= 0 ? '+' : ''}${fx.forwardPoints.toFixed(3)} pts (${(fx.forwardPointsPct * 100).toFixed(2)}%)`,
                      fill: fx.isDiscount ? 'var(--semantic-negative)' : 'var(--semantic-positive)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'bottom-right', 'top-left'],
                  stroke: 'var(--accent-primary)',
                },
              ],
              avoidPoints: [{ x: activeX, y: activeY }],
              curveSamples: fx.curve.map((p) => ({
                x: xScale(p.rateDiff),
                y: yScale(p.forwardRate),
              })),
              innerWidth,
              innerHeight,
            });

        return (
          <Group left={margin.left} top={margin.top}>
            <GridRows
              scale={yScale}
              width={innerWidth}
              numTicks={isCompact ? 4 : 5}
              stroke="var(--border-hairline)"
            />
            <GridColumns
              scale={xScale}
              height={innerHeight}
              numTicks={isCompact ? 4 : 5}
              stroke="var(--border-hairline)"
            />

            {/* Spot rate baseline */}
            <line
              x1={0}
              y1={spotY}
              x2={innerWidth}
              y2={spotY}
              stroke="var(--text-muted)"
              strokeWidth={1.25}
              strokeDasharray="4 3"
            />
            {/* Zero differential line */}
            <line
              x1={zeroX}
              y1={0}
              x2={zeroX}
              y2={innerHeight}
              stroke="var(--border-strong)"
              strokeWidth={1}
              strokeDasharray="3 3"
            />

            {/* FX parity curve */}
            <LinePath
              data={fx.curve}
              x={(d) => xScale(d.rateDiff)}
              y={(d) => yScale(d.forwardRate)}
              stroke="var(--accent-primary)"
              strokeWidth={2.25}
              curve={curveMonotoneX}
            />

            {/* Active marker */}
            <line
              x1={activeX}
              y1={spotY}
              x2={activeX}
              y2={activeY}
              stroke={fx.isDiscount ? 'var(--semantic-negative)' : 'var(--semantic-positive)'}
              strokeWidth={1.75}
            />
            <circle
              cx={activeX}
              cy={activeY}
              r={5.5}
              fill="var(--accent-primary)"
              stroke="var(--bg-surface)"
              strokeWidth={2}
            />

            <ChartCalloutLayer callouts={callouts} />

            <AxisBottom
              top={innerHeight}
              scale={xScale}
              numTicks={isCompact ? 4 : 5}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
              tickLabelProps={() => ({
                fill: 'var(--text-muted)',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                textAnchor: 'middle',
              })}
              label="Rate differential (r_f − r_d)"
              labelProps={{
                fill: 'var(--text-secondary)',
                fontSize: 12,
                fontFamily: 'var(--font-sans)',
                textAnchor: 'middle',
              }}
              labelOffset={30}
            />

            <AxisLeft
              scale={yScale}
              numTicks={isCompact ? 4 : 5}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickFormat={(v) => Number(v).toFixed(1)}
              tickLabelProps={() => ({
                fill: 'var(--text-muted)',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                textAnchor: 'end',
                dy: '0.33em',
              })}
              label="Forward rate F₀ (f/d)"
              labelProps={{
                fill: 'var(--text-secondary)',
                fontSize: 12,
                fontFamily: 'var(--font-sans)',
                textAnchor: 'middle',
              }}
              labelOffset={44}
            />
          </Group>
        );
      }}
    </PlotFrame>
  );
}

export function CashflowAdditivityChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 380,
}: VisualizerChartProps<CashflowAdditivityParams, CashflowAdditivityResult>) {
  if (viewMode === 'heatmap-2d') {
    const isCall = computed.optionType === 0;
    return (
      <Heatmap2D
        grid={computed.heatmapGrid}
        xLabel="Current stock price S₀ ($)"
        yLabel="Exercise price X ($)"
        xShortLabel="S₀"
        yShortLabel="X"
        valuePrefix={isCall ? 'c₀ ' : 'p₀ '}
        formatX={(x) => `$${x.toFixed(1)}`}
        formatY={(y) => `$${y.toFixed(1)}`}
        formatValue={(v) => `$${v.toFixed(2)}`}
        currentX={params.spotPrice}
        currentY={params.strikePrice}
        undefinedLabel="Arb violation"
        footnote="Hatched cells violate S₁ᵈ < S₀(1+r) < S₁ᵘ"
        ariaLabel="Binomial option price heatmap across spot and strike"
        onSelectPoint={(spot, strike) =>
          onChangeParams({
            spotPrice: Math.round(spot),
            strikePrice: Math.round(strike),
          })
        }
        height={height}
      />
    );
  }

  return (
    <div className="w-full">
      {computed.workspaceMode === 0 && (
        <BinomialTreeSvg computed={computed} height={height} />
      )}
      {computed.workspaceMode === 1 && (
        <ForwardBridgeSvg computed={computed} height={height} />
      )}
      {computed.workspaceMode === 2 && (
        <FxParitySvg computed={computed} height={height} />
      )}

      <div className="mt-2 flex flex-wrap items-center gap-4 px-1 text-[12px] text-[var(--text-muted)]">
        {computed.workspaceMode === 0 && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
              Current stock node (S₀)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--semantic-positive)]" />
              Up branch (S₁ᵘ)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--series-secondary)]" />
              Option payoff / fair value
            </span>
          </>
        )}
        {computed.workspaceMode === 1 && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
              Direct 2Y spot compounding
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[var(--semantic-positive)]" />
              1Y spot + fair forward rollover
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-b border-dashed border-[var(--series-secondary)]" />
              Misquoted market forward
            </span>
          </>
        )}
        {computed.workspaceMode === 2 && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
              No-arbitrage FX forward curve
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-b border-dashed border-[var(--text-muted)]" />
              Spot baseline S₀ = {computed.fx.spot.toFixed(2)}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
