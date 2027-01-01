'use client';

import React, { useMemo } from 'react';
import { Group } from '@visx/group';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useBinomialGrid } from '@/engine/use-surface-grid';
import {
  computeBinomialGrid,
  type OnePeriodBinomialOutput,
  type OnePeriodBinomialParams,
} from '@/math/derivatives/one-period-binomial';

function formatAmount(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000 && decimals <= 2) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`;
  }
  return `${sign}$${abs.toFixed(decimals)}`;
}

function formatAxisStrike(value: number): string {
  if (value >= 1000) {
    return `$${Math.round(value).toLocaleString('en-US')}`;
  }
  return `$${value.toFixed(0)}`;
}

export function OnePeriodBinomialChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<OnePeriodBinomialParams, OnePeriodBinomialOutput>) {
  const fallbackBinomialGrid = useMemo(
    () =>
      computeBinomialGrid(
        {
          optionType: params.optionType,
          spotPrice: params.spotPrice,
          exercisePrice: params.exercisePrice,
          upReturn: params.upReturn,
          downReturn: params.downReturn,
          riskFreeRate: params.riskFreeRate,
          realWorldUpProb: params.realWorldUpProb,
        },
        26,
      ),
    [
      params.optionType,
      params.spotPrice,
      params.exercisePrice,
      params.upReturn,
      params.downReturn,
      params.riskFreeRate,
      params.realWorldUpProb,
    ],
  );
  const binomialGrid = useBinomialGrid(
    params,
    fallbackBinomialGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  const sym = computed.isPut ? 'p' : 'c';

  if (viewMode === 'heatmap-2d') {
    const midReturn = 0.5 * (computed.upReturn + computed.downReturn);
    return (
      <div className="space-y-2.5">
        <Heatmap2D
          grid={binomialGrid}
          xLabel="Volatility spread (Rᵤ − R_d) · Click any valid cell to update tree & strike"
          yLabel="Exercise price (X)"
          formatX={(s) => `${(s * 100).toFixed(0)}%`}
          formatY={formatAxisStrike}
          formatValue={(v) => formatAmount(v, 2)}
          formatLegendValue={(v) => formatAmount(v, 1)}
          xShortLabel="Spread"
          yShortLabel="X"
          valuePrefix={`${sym}₀ `}
          currentX={computed.volatilitySpread}
          currentY={computed.exercisePrice}
          undefinedLabel="No-arbitrage violated (R_d < 1 + r < Rᵤ)"
          footnote="Hatched cells violate R_d < 1 + r < Rᵤ · Wider dispersion lifts both calls and puts"
          ariaLabel={`One-period binomial ${computed.isPut ? 'put' : 'call'} price heatmap across volatility spread and exercise price`}
          height={height <= 260 ? height : Math.max(320, height - 48)}
          onSelectPoint={(spreadRaw, strikeRaw) => {
            const nextRu = Math.min(1.8, Math.max(1.02, Number((midReturn + 0.5 * spreadRaw).toFixed(3))));
            const nextRd = Math.min(0.98, Math.max(0.4, Number((midReturn - 0.5 * spreadRaw).toFixed(3))));
            const nextX = Math.min(10000, Math.max(10, Math.round(strikeRaw)));
            onChangeParams({
              upReturn: nextRu,
              downReturn: nextRd,
              exercisePrice: nextX,
            });
          }}
        />

        {/* Put-Call Parity verification badge */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <span className="text-[var(--text-secondary)]">
            Put-call parity check (S₀ + p₀ = c₀ + X / (1 + r))
          </span>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num text-[12px]">
            <span className="text-[var(--text-primary)]">
              {formatAmount(computed.spotPrice)} + {formatAmount(computed.putPrice)} ={' '}
              {formatAmount(computed.protectivePutValue)}
            </span>
            <span className="font-medium text-[var(--semantic-positive)]">=</span>
            <span className="text-[var(--text-primary)]">
              {formatAmount(computed.callPrice)} + {formatAmount(computed.pvExercisePrice)} ={' '}
              {formatAmount(computed.fiduciaryCallValue)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const plotHeight = Math.max(250, height - 170);

  // Comparison bar scaling for q-invariance visual
  const barMax = Math.max(
    1e-6,
    computed.optionPrice,
    computed.realWorldDiscountedAtRf,
    computed.optionUp,
    computed.optionDown,
  );
  const rnBarPct = Math.min(100, Math.max(2, (computed.optionPrice / barMax) * 100));
  const rwBarPct = Math.min(100, Math.max(2, (computed.realWorldDiscountedAtRf / barMax) * 100));

  return (
    <div className="space-y-2.5">
      {/* Domain warning banner if caller passes out-of-bounds values */}
      {!computed.isNoArbitrageValid && computed.noArbitrageViolationReason && (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--bg-surface)] px-3.5 py-2 text-[12px] text-[var(--semantic-negative)]">
          {computed.noArbitrageViolationReason}
        </div>
      )}

      {/* Quiet context header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          One-period {computed.isPut ? 'European put' : 'European call'} lattice · t = 0 → t = 1
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          R_d {computed.downReturn.toFixed(3)} &lt; 1 + r {computed.grossRiskFree.toFixed(4)} &lt; Rᵤ{' '}
          {computed.upReturn.toFixed(3)} · Spread {(computed.volatilitySpread * 100).toFixed(1)}%
        </span>
      </div>

      {/* Primary 2D Binomial Lattice SVG */}
      <PlotFrame
        title="One-period binomial lattice showing spot prices, option payoffs, risk-neutral probabilities, and constant hedged portfolio value"
        height={plotHeight}
        minHeight={240}
        margin={{ top: 18, right: 20, bottom: 18, left: 20 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const boxW = isCompact ? Math.min(132, innerWidth * 0.4) : Math.min(182, innerWidth * 0.3);
          const boxH = isCompact ? 74 : 84;
          const rightPad = isCompact ? 6 : 96;

          const xLeft = 4;
          const yMid = innerHeight / 2;

          const xRight = Math.max(xLeft + boxW + 40, innerWidth - boxW - rightPad);
          const yUp = Math.max(boxH / 2 + 8, innerHeight * 0.24);
          const yDown = Math.min(innerHeight - boxH / 2 - 8, innerHeight * 0.76);

          const branchStartX = xLeft + boxW;
          const branchEndX = xRight;
          const midX = 0.5 * (branchStartX + branchEndX);
          const upMidY = 0.5 * (yMid + yUp);
          const downMidY = 0.5 * (yMid + yDown);

          const bracketX = xRight + boxW + 14;

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Column time labels */}
              <text
                x={xLeft + boxW / 2}
                y={6}
                textAnchor="middle"
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                t = 0 (Today)
              </text>
              <text
                x={xRight + boxW / 2}
                y={6}
                textAnchor="middle"
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                t = 1 (Expiration)
              </text>

              {/* Up branch line */}
              <line
                x1={branchStartX}
                y1={yMid - 8}
                x2={branchEndX}
                y2={yUp}
                stroke="var(--semantic-positive)"
                strokeWidth={2.2}
              />
              {/* Down branch line */}
              <line
                x1={branchStartX}
                y1={yMid + 8}
                x2={branchEndX}
                y2={yDown}
                stroke="var(--series-secondary)"
                strokeWidth={2.2}
                strokeDasharray="6,4"
              />

              {/* Up branch label pill */}
              <g transform={`translate(${midX}, ${upMidY - 10})`}>
                <rect
                  x={-54}
                  y={-13}
                  width={108}
                  height={22}
                  rx={4}
                  fill="var(--bg-surface)"
                  stroke="var(--semantic-positive)"
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={2}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-positive)"
                >
                  Rᵤ {computed.upReturn.toFixed(3)} · π {(computed.riskNeutralProb * 100).toFixed(1)}%
                </text>
              </g>

              {/* Down branch label pill */}
              <g transform={`translate(${midX}, ${downMidY + 12})`}>
                <rect
                  x={-56}
                  y={-13}
                  width={112}
                  height={22}
                  rx={4}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={2}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  R_d {computed.downReturn.toFixed(3)} · {(computed.riskNeutralDownProb * 100).toFixed(1)}%
                </text>
              </g>

              {/* Root Node (t = 0) */}
              <g transform={`translate(${xLeft}, ${yMid - boxH / 2})`}>
                <rect
                  width={boxW}
                  height={boxH}
                  rx={6}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth={1.8}
                />
                <text
                  x={10}
                  y={20}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  Spot S₀
                </text>
                <text
                  x={boxW - 10}
                  y={20}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill="var(--text-primary)"
                >
                  {formatAmount(computed.spotPrice)}
                </text>

                <text
                  x={10}
                  y={42}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--accent-primary)"
                  fontWeight={600}
                >
                  {sym}₀ value
                </text>
                <text
                  x={boxW - 10}
                  y={42}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill="var(--accent-primary)"
                >
                  {formatAmount(computed.optionPrice, 4)}
                </text>

                <line
                  x1={10}
                  x2={boxW - 10}
                  y1={52}
                  y2={52}
                  stroke="var(--border-hairline)"
                  strokeWidth={1}
                />

                <text
                  x={10}
                  y={69}
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  V₀ = {formatAmount(computed.hedgedPortfolioValueT0)}
                </text>
              </g>

              {/* Up Terminal Node (t = 1, Up) */}
              <g transform={`translate(${xRight}, ${yUp - boxH / 2})`}>
                <rect
                  width={boxW}
                  height={boxH}
                  rx={6}
                  fill="var(--bg-surface)"
                  stroke="var(--semantic-positive)"
                  strokeWidth={1.6}
                />
                <text
                  x={10}
                  y={20}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  Up S₁ᵘ
                </text>
                <text
                  x={boxW - 10}
                  y={20}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill="var(--text-primary)"
                >
                  {formatAmount(computed.spotUp)}
                </text>

                <text
                  x={10}
                  y={42}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill={computed.optionUp > 0 ? 'var(--semantic-positive)' : 'var(--text-muted)'}
                >
                  Payoff {sym}₁ᵘ
                </text>
                <text
                  x={boxW - 10}
                  y={42}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill={computed.optionUp > 0 ? 'var(--semantic-positive)' : 'var(--text-muted)'}
                >
                  {formatAmount(computed.optionUp)}
                </text>

                <line
                  x1={10}
                  x2={boxW - 10}
                  y1={52}
                  y2={52}
                  stroke="var(--border-hairline)"
                  strokeWidth={1}
                />

                <text
                  x={10}
                  y={69}
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-secondary)"
                >
                  V₁ᵘ = {formatAmount(computed.hedgedPortfolioUp)}
                </text>
              </g>

              {/* Down Terminal Node (t = 1, Down) */}
              <g transform={`translate(${xRight}, ${yDown - boxH / 2})`}>
                <rect
                  width={boxW}
                  height={boxH}
                  rx={6}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={1.6}
                />
                <text
                  x={10}
                  y={20}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  Down S₁ᵈ
                </text>
                <text
                  x={boxW - 10}
                  y={20}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill="var(--text-primary)"
                >
                  {formatAmount(computed.spotDown)}
                </text>

                <text
                  x={10}
                  y={42}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill={computed.optionDown > 0 ? 'var(--accent-primary)' : 'var(--text-muted)'}
                >
                  Payoff {sym}₁ᵈ
                </text>
                <text
                  x={boxW - 10}
                  y={42}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill={computed.optionDown > 0 ? 'var(--accent-primary)' : 'var(--text-muted)'}
                >
                  {formatAmount(computed.optionDown)}
                </text>

                <line
                  x1={10}
                  x2={boxW - 10}
                  y1={52}
                  y2={52}
                  stroke="var(--border-hairline)"
                  strokeWidth={1}
                />

                <text
                  x={10}
                  y={69}
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-secondary)"
                >
                  V₁ᵈ = {formatAmount(computed.hedgedPortfolioDown)}
                </text>
              </g>

              {/* Constant Hedged Portfolio Bracket (hidden on compact widths) */}
              {!isCompact && (
                <g>
                  <path
                    d={`M ${xRight + boxW + 6} ${yUp} L ${bracketX} ${yUp} L ${bracketX} ${yDown} L ${xRight + boxW + 6} ${yDown}`}
                    fill="none"
                    stroke="var(--border-strong)"
                    strokeWidth={1.4}
                  />
                  <line
                    x1={bracketX}
                    x2={bracketX + 8}
                    y1={yMid}
                    y2={yMid}
                    stroke="var(--border-strong)"
                    strokeWidth={1.4}
                  />
                  <rect
                    x={bracketX + 8}
                    y={yMid - 24}
                    width={72}
                    height={48}
                    rx={5}
                    fill="var(--bg-page)"
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                  />
                  <text
                    x={bracketX + 44}
                    y={yMid - 7}
                    textAnchor="middle"
                    fontSize={10}
                    fontFamily="var(--font-sans)"
                    fill="var(--text-secondary)"
                  >
                    Riskless V₁
                  </text>
                  <text
                    x={bracketX + 44}
                    y={yMid + 8}
                    textAnchor="middle"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fontWeight={600}
                    fill="var(--text-primary)"
                  >
                    {formatAmount(computed.hedgedPortfolioValueT1)}
                  </text>
                  <text
                    x={bracketX + 44}
                    y={yMid + 20}
                    textAnchor="middle"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    h* {computed.hedgeRatio.toFixed(3)}
                  </text>
                </g>
              )}
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--semantic-positive)]" />
          Up branch (Rᵤ, π)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Down branch (R_d, 1 − π)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--accent-primary)] bg-[var(--bg-surface)]" />
          Hedged portfolio V₁ᵘ = V₁ᵈ = V₁
        </span>
      </div>

      {/* Replication vs. Risk-Neutral Equivalence & Put-Call Parity Strip */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <div className="text-[var(--text-secondary)]">
            Replication vs. risk-neutral equivalence
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono-num text-[12px]">
            <span className="text-[var(--text-primary)]">
              h*S₀ − V₁/(1+r) = {formatAmount(computed.optionPriceReplication, 4)}
            </span>
            <span className="font-medium text-[var(--semantic-positive)]">=</span>
            <span className="text-[var(--accent-primary)] font-medium">
              RN {sym}₀ = {formatAmount(computed.optionPriceRiskNeutral, 4)}
            </span>
          </div>
        </div>

        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <div className="text-[var(--text-secondary)]">
            Put-call parity (S₀ + p₀ = c₀ + X / (1 + r))
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono-num text-[12px]">
            <span className="text-[var(--text-primary)]">
              {formatAmount(computed.protectivePutValue)}
            </span>
            <span className="font-medium text-[var(--semantic-positive)]">=</span>
            <span className="text-[var(--text-primary)]">
              {formatAmount(computed.fiduciaryCallValue)}
            </span>
            <span className="text-[var(--text-muted)]">
              · c₀ {formatAmount(computed.callPrice)} · p₀ {formatAmount(computed.putPrice)}
            </span>
          </div>
        </div>
      </div>

      {/* Real-world probability q invariance comparison bar */}
      <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[12px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-[var(--text-primary)]">
            Real-world probability (q = {(computed.realWorldUpProb * 100).toFixed(0)}%) invariance test
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            E_q[S₁] = {formatAmount(computed.realWorldExpectedSpot)} vs. E_π[S₁] ={' '}
            {formatAmount(computed.riskNeutralExpectedSpot)} = S₀(1 + r)
          </span>
        </div>

        <div className="mt-2 space-y-1.5">
          {/* No-arbitrage price bar (invariant) */}
          <div className="flex items-center gap-3">
            <span className="w-40 shrink-0 text-[11px] text-[var(--text-secondary)]">
              No-arb {sym}₀ (π = {(computed.riskNeutralProb * 100).toFixed(1)}%)
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-[3px] bg-[var(--bg-page)]">
              <div
                className="h-full rounded-[3px] bg-[var(--accent-primary)] transition-all duration-150"
                style={{ width: `${rnBarPct}%` }}
              />
            </div>
            <span className="w-20 shrink-0 text-right font-mono-num text-[11px] font-medium text-[var(--accent-primary)]">
              {formatAmount(computed.optionPrice, 4)}
            </span>
          </div>

          {/* Real-world discounted payoff bar (moves with q) */}
          <div className="flex items-center gap-3">
            <span className="w-40 shrink-0 text-[11px] text-[var(--text-secondary)]">
              E_q[{sym}₁]/(1+r) (q = {(computed.realWorldUpProb * 100).toFixed(0)}%)
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-[3px] bg-[var(--bg-page)]">
              <div
                className="h-full rounded-[3px] bg-[var(--series-secondary)] transition-all duration-150"
                style={{ width: `${rwBarPct}%` }}
              />
            </div>
            <span className="w-20 shrink-0 text-right font-mono-num text-[11px] text-[var(--series-secondary)]">
              {formatAmount(computed.realWorldDiscountedAtRf, 4)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
