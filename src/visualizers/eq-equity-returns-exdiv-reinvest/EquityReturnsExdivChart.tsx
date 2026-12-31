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
import type {
  EquityReturnsParams,
  EquityReturnsResult,
} from '@/math/equities/equity-returns-exdiv';

function signedPct(value: number, digits = 2): string {
  const pct = value * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(digits)}%`;
}

function renderHprMode(
  params: EquityReturnsParams,
  computed: EquityReturnsResult,
  height: number,
) {
  const { hpr } = computed;
  const bars = [
    { id: 'price-only', label: 'Price-only', value: hpr.priceOnlyHpr, fill: 'var(--text-muted)' },
    { id: 'cash-div', label: 'Cash div', value: hpr.cashDivHpr, fill: 'var(--series-secondary)' },
    { id: 'rf-reinvest', label: 'r_f reinvest', value: hpr.rfReinvestedHpr, fill: 'var(--accent-primary)' },
    {
      id: 'share-reinvest',
      label: 'Share DRIP',
      value: hpr.shareReinvestedHpr,
      fill: hpr.reinvestmentHelps ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
    },
  ];

  const vals = bars.map((b) => b.value);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(0.05, ...vals);
  const pad = Math.max(0.02, (maxVal - minVal) * 0.22);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Mid-period reinvestment ({hpr.fractionalSharesAdded.toFixed(5)} shares at {params.paymentDatePrice.toFixed(2)})
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Split {hpr.splitRatio.toFixed(1)}x invariant (Δ {(hpr.splitInvarianceError * 100).toFixed(4)}%)
        </span>
      </div>

      <PlotFrame
        title="Holding period return comparison across dividend reinvestment methods"
        height={Math.max(270, height - 56)}
        margin={{ top: 28, right: 20, bottom: 58, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.3,
          });
          const yScale = scaleLinear<number>({
            domain: [minVal < 0 ? minVal - pad : 0, maxVal + pad],
            range: [innerHeight, 0],
            nice: true,
          });
          const zeroY = yScale(0);

          const avoidBoxes: CalloutBox[] = [];
          const requests: CalloutRequest[] = [];

          for (const bar of bars) {
            const x = xScale(bar.label) ?? 0;
            const width = xScale.bandwidth();
            const valY = yScale(bar.value);
            const y = Math.min(valY, zeroY);
            const barHeight = Math.max(1, Math.abs(zeroY - valY));
            avoidBoxes.push({ x, y, width, height: barHeight });

            requests.push({
              id: bar.id,
              target: { x: x + width / 2, y: bar.value >= 0 ? y : y + barHeight },
              lines: [
                {
                  text: signedPct(bar.value, bar.id === 'rf-reinvest' || bar.id === 'share-reinvest' ? 3 : 2),
                  fill: bar.id === 'share-reinvest' ? bar.fill : 'var(--text-primary)',
                },
              ],
              preferredPlacements: bar.value >= 0 ? ['above', 'below'] : ['below', 'above'],
              priority: bar.id === 'share-reinvest' ? 10 : 5,
              fontSize: 11,
              lineHeight: 13,
              padX: 6,
              padY: 3,
              gapX: 0,
              gapY: 6,
            });
          }

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests,
                avoidBoxes,
                innerWidth,
                innerHeight,
                boxMargin: 4,
                edgePad: 6,
              }).map((c) => {
                const edge = closestPointOnBox(c.box, c.target);
                return {
                  ...c,
                  showLeader: Math.abs(edge.x - c.target.x) > 6 || Math.abs(edge.y - c.target.y) > 12,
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
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1.25}
              />
              {bars.map((bar, idx) => {
                const rect = avoidBoxes[idx];
                if (!rect) return null;
                return (
                  <rect
                    key={bar.id}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={4}
                    fill={bar.fill}
                    fillOpacity={0.88}
                  />
                );
              })}
              <ChartCalloutLayer callouts={callouts} />
              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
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
                label="Holding period return basis"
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--text-muted)]" />
          Price appreciation only
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Cash dividend (unreinvested)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Cash reinvested at r_f
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{
              backgroundColor: hpr.reinvestmentHelps
                ? 'var(--semantic-positive)'
                : 'var(--semantic-negative)',
            }}
          />
          Fractional-share DRIP
        </span>
      </div>
    </div>
  );
}

function renderExDivMode(computed: EquityReturnsResult, height: number) {
  const { exDiv } = computed;

  const divStart = 0;
  const divEnd = exDiv.dividendDropPct;
  const mktStart = divEnd;
  const mktEnd = mktStart + exDiv.marketMovePct;
  const specStart = mktEnd;
  const specEnd = exDiv.observedPct;

  const steps = [
    {
      id: 'div',
      label: 'Div drop',
      start: divStart,
      end: divEnd,
      delta: exDiv.dividendDropPct,
      fill: 'var(--series-secondary)',
    },
    {
      id: 'market',
      label: 'Market move',
      start: mktStart,
      end: mktEnd,
      delta: exDiv.marketMovePct,
      fill: 'var(--accent-primary)',
    },
    {
      id: 'specific',
      label: 'Company-specific',
      start: specStart,
      end: specEnd,
      delta: exDiv.companySpecificPct,
      fill: exDiv.companySpecificPct >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
    },
    {
      id: 'total',
      label: 'Observed total',
      start: 0,
      end: exDiv.observedPct,
      delta: exDiv.observedPct,
      fill: 'var(--text-primary)',
    },
  ];

  const allVals = [0, divEnd, mktEnd, exDiv.observedPct];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const span = Math.max(0.02, maxV - minV);
  const pad = span * 0.28;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Ex-dividend price bridge ({exDiv.priorClose.toFixed(2)} → {exDiv.exClose.toFixed(2)})
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Expected ex-market {signedPct(exDiv.expectedExMarketPct, 2)} · Residual {signedPct(exDiv.companySpecificPct, 2)}
        </span>
      </div>

      <PlotFrame
        title="Ex-dividend closing price attribution waterfall"
        height={Math.max(270, height - 56)}
        margin={{ top: 28, right: 20, bottom: 58, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: steps.map((s) => s.label),
            range: [0, innerWidth],
            padding: 0.3,
          });
          const yScale = scaleLinear<number>({
            domain: [minV - pad, maxV + pad],
            range: [innerHeight, 0],
            nice: true,
          });
          const zeroY = yScale(0);

          const avoidBoxes: CalloutBox[] = [];
          const requests: CalloutRequest[] = [];

          for (const step of steps) {
            const x = xScale(step.label) ?? 0;
            const width = xScale.bandwidth();
            const yTop = Math.min(yScale(step.start), yScale(step.end));
            const yBot = Math.max(yScale(step.start), yScale(step.end));
            const barHeight = Math.max(2, yBot - yTop);
            avoidBoxes.push({ x, y: yTop, width, height: barHeight });

            const isBelow = step.delta < 0;
            requests.push({
              id: step.id,
              target: { x: x + width / 2, y: isBelow ? yBot : yTop },
              lines: [
                {
                  text: signedPct(step.delta, 2),
                  fill: step.id === 'specific' ? step.fill : 'var(--text-primary)',
                },
              ],
              preferredPlacements: isBelow ? ['below', 'above'] : ['above', 'below'],
              priority: step.id === 'total' || step.id === 'specific' ? 10 : 5,
              fontSize: 11,
              lineHeight: 13,
              padX: 6,
              padY: 3,
              gapX: 0,
              gapY: 6,
            });
          }

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests,
                avoidBoxes,
                innerWidth,
                innerHeight,
                boxMargin: 4,
                edgePad: 6,
              }).map((c) => ({ ...c, showLeader: false }));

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
                strokeWidth={1.25}
              />

              {/* Connector hairlines linking waterfall steps */}
              {steps.slice(0, 3).map((step, idx) => {
                const next = steps[idx + 1];
                if (!next) return null;
                const x1 = (xScale(step.label) ?? 0) + xScale.bandwidth();
                const x2 = xScale(next.label) ?? 0;
                const y = yScale(step.end);
                return (
                  <line
                    key={`conn-${step.id}`}
                    x1={x1}
                    x2={x2}
                    y1={y}
                    y2={y}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="3,3"
                  />
                );
              })}

              {steps.map((step, idx) => {
                const rect = avoidBoxes[idx];
                if (!rect) return null;
                return (
                  <rect
                    key={step.id}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={4}
                    fill={step.fill}
                    fillOpacity={0.88}
                  />
                );
              })}
              <ChartCalloutLayer callouts={callouts} />
              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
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
                label="Attribution component (% of prior close)"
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Expected dividend drop (−D / Pₜ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Broad market index move
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-3 rounded-[2px]"
            style={{
              backgroundColor:
                exDiv.companySpecificPct >= 0
                  ? 'var(--semantic-positive)'
                  : 'var(--semantic-negative)',
            }}
          />
          Company-specific residual
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--text-primary)]" />
          Observed total change
        </span>
      </div>
    </div>
  );
}

function renderPvHorizonMode(computed: EquityReturnsResult, height: number) {
  const { pvHorizon } = computed;
  const series = pvHorizon.series;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Active horizon n = {pvHorizon.horizonYears} yrs · PV total {pvHorizon.totalPrice.toFixed(2)}
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Dividends {(pvHorizon.dividendShare * 100).toFixed(1)}% ({pvHorizon.pvDividends.toFixed(2)}) · Terminal {(pvHorizon.terminalShare * 100).toFixed(1)}% ({pvHorizon.pvTerminalPrice.toFixed(2)})
        </span>
      </div>

      <PlotFrame
        title="Multi-period present value share between dividends and terminal price"
        height={Math.max(270, height - 56)}
        margin={{ top: 28, right: 20, bottom: 58, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: series.map((pt) => String(pt.horizon)),
            range: [0, innerWidth],
            padding: 0.22,
          });
          const yScale = scaleLinear<number>({
            domain: [0, 1],
            range: [innerHeight, 0],
          });

          const activeX = (xScale(String(pvHorizon.horizonYears)) ?? 0) + xScale.bandwidth() / 2;
          const activePoint = series.find((s) => s.horizon === pvHorizon.horizonYears);
          const activeSplitY = activePoint ? yScale(activePoint.dividendShare) : innerHeight / 2;

          const callouts =
            isCompact || !activePoint
              ? []
              : resolveCalloutLayout({
                  requests: [
                    {
                      id: 'active-horizon',
                      target: { x: activeX, y: activeSplitY },
                      lines: [
                        { text: `n=${activePoint.horizon}y: ${activePoint.totalPrice.toFixed(2)}`, fill: 'var(--text-primary)' },
                        {
                          text: `Div ${(activePoint.dividendShare * 100).toFixed(1)}% | Term ${(activePoint.terminalShare * 100).toFixed(1)}%`,
                          fill: 'var(--text-secondary)',
                        },
                      ],
                      preferredPlacements:
                        activePoint.horizon > 12 ? ['left', 'top-left'] : ['right', 'top-right'],
                      priority: 10,
                      fontSize: 11,
                      lineHeight: 14,
                      padX: 7,
                      padY: 4,
                      gapX: 12,
                      gapY: 10,
                    },
                  ],
                  avoidPoints: [{ x: activeX, y: activeSplitY }],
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
                numTicks={5}
              />

              {series.map((pt) => {
                const x = xScale(String(pt.horizon)) ?? 0;
                const w = xScale.bandwidth();
                const isActive = pt.horizon === pvHorizon.horizonYears;
                const divTop = yScale(pt.dividendShare);
                const divH = Math.max(0, innerHeight - divTop);
                const termH = Math.max(0, divTop);

                return (
                  <g key={pt.horizon}>
                    <rect
                      x={x}
                      y={divTop}
                      width={w}
                      height={divH}
                      rx={2}
                      fill="var(--accent-primary)"
                      fillOpacity={isActive ? 1 : 0.48}
                    />
                    <rect
                      x={x}
                      y={0}
                      width={w}
                      height={termH}
                      rx={2}
                      fill="var(--series-secondary)"
                      fillOpacity={isActive ? 0.96 : 0.42}
                    />
                    {isActive && (
                      <rect
                        x={x - 1}
                        y={0}
                        width={w + 2}
                        height={innerHeight}
                        rx={3}
                        fill="none"
                        stroke="var(--text-primary)"
                        strokeWidth={1.5}
                      />
                    )}
                  </g>
                );
              })}

              {activePoint && (
                <circle
                  cx={activeX}
                  cy={activeSplitY}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth={1.5}
                />
              )}

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={5}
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
                tickValues={isCompact ? ['1', '5', '10', '15', '20'] : ['1', '3', '5', '8', '10', '12', '15', '18', '20']}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Holding horizon n (years)"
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          PV(dividends) share
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          PV(terminal price) share
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--text-primary)] bg-transparent" />
          Selected horizon n = {pvHorizon.horizonYears}
        </span>
      </div>
    </div>
  );
}

function renderAdrMode(computed: EquityReturnsResult, height: number) {
  const { adr } = computed;
  const statusLabel =
    adr.parityStatus === 'parity'
      ? 'At FX parity'
      : adr.parityStatus === 'adr-rich'
        ? 'ADR rich vs spot'
        : 'ADR cheap vs spot';
  const statusColor =
    adr.parityStatus === 'parity'
      ? 'var(--text-secondary)'
      : adr.parityStatus === 'adr-rich'
        ? 'var(--semantic-negative)'
        : 'var(--semantic-positive)';

  const bars = [
    {
      id: 'domestic-usd',
      label: 'Domestic (spot FX)',
      value: adr.translatedDomPriceUsd,
      fill: 'var(--accent-primary)',
    },
    {
      id: 'adr-basket',
      label: `ADR basket (${adr.adrPerShare.toFixed(2)}x)`,
      value: adr.equivalentAdrBasketUsd,
      fill:
        adr.parityStatus === 'parity'
          ? 'var(--series-secondary)'
          : adr.parityStatus === 'adr-rich'
            ? 'var(--semantic-negative)'
            : 'var(--semantic-positive)',
    },
  ];

  const maxVal = Math.max(10, ...bars.map((b) => b.value));

  return (
    <div>
      <div className="mb-3 grid grid-cols-1 gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5 text-[12px] sm:grid-cols-3">
        <div>
          <span className="block text-[11px] text-[var(--text-muted)]">Implied FX (USD/dom)</span>
          <span className="font-mono-num font-medium text-[var(--text-primary)]">
            {adr.impliedFxUsdPerDom.toFixed(4)}
          </span>
          <span className="ml-1.5 font-mono-num text-[11px] text-[var(--text-muted)]">
            ({adr.impliedFxDomPerUsd.toFixed(4)} inv)
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-[var(--text-muted)]">Spot FX (USD/dom)</span>
          <span className="font-mono-num font-medium text-[var(--text-primary)]">
            {adr.spotFxUsdPerDom.toFixed(4)}
          </span>
          <span className="ml-1.5 font-mono-num text-[11px] text-[var(--text-muted)]">
            ({adr.spotFxDomPerUsd.toFixed(4)} inv)
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-[var(--text-muted)]">Mispricing status</span>
          <span className="font-mono-num font-medium" style={{ color: statusColor }}>
            {statusLabel} ({adr.mispricingBps > 0 ? '+' : ''}
            {adr.mispricingBps.toFixed(1)} bps)
          </span>
        </div>
      </div>

      <PlotFrame
        title="ADR basket versus domestic share price translated at spot FX"
        height={Math.max(260, height - 68)}
        margin={{ top: 28, right: 20, bottom: 58, left: 66 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.42,
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxVal * 1.25],
            range: [innerHeight, 0],
            nice: true,
          });

          const avoidBoxes: CalloutBox[] = [];
          const requests: CalloutRequest[] = [];

          for (const bar of bars) {
            const x = xScale(bar.label) ?? 0;
            const width = xScale.bandwidth();
            const y = yScale(bar.value);
            const barHeight = Math.max(1, innerHeight - y);
            avoidBoxes.push({ x, y, width, height: barHeight });

            requests.push({
              id: bar.id,
              target: { x: x + width / 2, y },
              lines: [{ text: `$${bar.value.toFixed(2)}`, fill: 'var(--text-primary)' }],
              preferredPlacements: ['above'],
              priority: 10,
              fontSize: 11,
              lineHeight: 13,
              padX: 7,
              padY: 3,
              gapX: 0,
              gapY: 6,
            });
          }

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests,
                avoidBoxes,
                innerWidth,
                innerHeight,
                edgePad: 6,
              }).map((c) => ({ ...c, showLeader: false }));

          const spreadSign = adr.mispricingUsd > 0 ? '+' : adr.mispricingUsd < 0 ? '-' : '';
          const midX = innerWidth / 2;
          const refY = yScale(adr.translatedDomPriceUsd);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Parity reference line from domestic share translated price */}
              <line
                x1={0}
                x2={innerWidth}
                y1={refY}
                y2={refY}
                stroke="var(--accent-primary)"
                strokeWidth={1}
                strokeDasharray="4,4"
                strokeOpacity={0.7}
              />

              {bars.map((bar, idx) => {
                const rect = avoidBoxes[idx];
                if (!rect) return null;
                return (
                  <rect
                    key={bar.id}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={4}
                    fill={bar.fill}
                    fillOpacity={0.88}
                  />
                );
              })}

              {!isCompact && (
                <text
                  x={midX}
                  y={Math.max(14, refY - 8)}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill={statusColor}
                >
                  Spread: {spreadSign}${Math.abs(adr.mispricingUsd).toFixed(2)} ({adr.mispricingBps > 0 ? '+' : ''}
                  {adr.mispricingBps.toFixed(1)} bps)
                </text>
              )}

              <ChartCalloutLayer callouts={callouts} />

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
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="USD equivalent price per domestic share"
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

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Domestic share translated at spot FX
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          ADR basket (k_ADR × P_ADR)
        </span>
      </div>
    </div>
  );
}

export function EquityReturnsExdivChart({
  params,
  computed,
  height = 400,
}: VisualizerChartProps<EquityReturnsParams, EquityReturnsResult>) {
  if (computed.viewMode === 1) {
    return renderExDivMode(computed, height);
  }
  if (computed.viewMode === 2) {
    return renderPvHorizonMode(computed, height);
  }
  if (computed.viewMode === 3) {
    return renderAdrMode(computed, height);
  }
  return renderHprMode(params, computed, height);
}
