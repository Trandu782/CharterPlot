'use client';

import React, { useMemo } from 'react';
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
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useEqSgrGrid } from '@/engine/use-surface-grid';
import {
  computeSgrIsoGrid,
  FCFF_SGR_VIEW_MODES,
  type BridgeStepKind,
  type FcffFcfeRiSgrParams,
  type FcffFcfeRiSgrResult,
} from '@/math/equities/fcff-fcfe-ri-sgr';

function getBridgeFill(kind: BridgeStepKind, id: string): string {
  if (id === 'ebitda') return 'var(--text-muted)';
  if (id === 'fcff') return 'var(--series-secondary)';
  if (id === 'fcfe') return 'var(--accent-primary)';
  if (id === 'cfo') return 'var(--text-secondary)';
  switch (kind) {
    case 'add':
      return 'var(--semantic-positive)';
    case 'sub':
      return 'var(--semantic-negative)';
    case 'total':
      return 'var(--accent-primary)';
    case 'base':
    default:
      return 'var(--text-secondary)';
  }
}

function fmtMoney(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const sign = v < 0 ? '-' : '';
  return `${sign}$${Math.abs(v).toFixed(2)}`;
}

function fmtSignedMoney(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : v < 0 ? '-' : '';
  return `${sign}$${Math.abs(v).toFixed(2)}`;
}

export function FcffFcfeRiSgrChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<FcffFcfeRiSgrParams, FcffFcfeRiSgrResult>) {
  const fallbackSgrGrid = useMemo(() => computeSgrIsoGrid(params, 26), [params]);
  const sgrGrid = useEqSgrGrid(
    params,
    fallbackSgrGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    const activeRr = Math.min(0.9, Math.max(0.05, computed.divRetentionRate));
    const activeRet = Math.min(0.4, Math.max(0.04, computed.roe));

    return (
      <Heatmap2D
        grid={sgrGrid}
        xLabel="Reinvestment rate (1 − Payout) · Click any cell to jump"
        yLabel="Return on equity / capital (ROE / ROIC)"
        formatX={(x) => `${(x * 100).toFixed(0)}%`}
        formatY={(y) => `${(y * 100).toFixed(1)}%`}
        formatValue={(v) => `${(v * 100).toFixed(2)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(0)}%`}
        xShortLabel="RR"
        yShortLabel="ROE"
        valuePrefix="SGR "
        currentX={activeRr}
        currentY={activeRet}
        footnote={`Marker: Div SGR (${(computed.divRetentionRate * 100).toFixed(1)}% × ${(computed.roe * 100).toFixed(1)}% = ${(computed.divSgr * 100).toFixed(1)}%) · FCFE ${(computed.fcfeSgr * 100).toFixed(1)}% · FCFF ${(computed.fcffSgr * 100).toFixed(1)}%`}
        ariaLabel="Iso-SGR sensitivity heatmap across reinvestment rate and return on equity or capital"
        height={height}
        onSelectPoint={(rr, ret) => {
          const nextNi = Math.min(20, Math.max(0.5, Math.round(ret * computed.bve * 10) / 10));
          const nextDiv = Math.min(
            10,
            Math.max(0, Math.round(nextNi * (1 - rr) * 100) / 100),
          );
          onChangeParams({ ni: nextNi, dividends: nextDiv });
        }}
      />
    );
  }

  const mode = Math.round(params.viewMode);

  if (mode === FCFF_SGR_VIEW_MODES.RESIDUAL_INCOME) {
    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {computed.isValueCreating
              ? 'Value creation: ROE exceeds equity cost hurdle'
              : 'Value destruction: positive EPS still trails equity hurdle'}
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Spread {(computed.economicSpread * 100 >= 0 ? '+' : '')}
            {(computed.economicSpread * 100).toFixed(2)}% · RI {fmtMoney(computed.residualIncome)}/sh
          </span>
        </div>

        <ResidualIncomePlot computed={computed} height={Math.max(270, height - 80)} />

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            ROE / EPS
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Cost of equity hurdle (rₑ / equity charge)
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-3 rounded-[2px]"
              style={{
                backgroundColor: computed.isValueCreating
                  ? 'var(--semantic-positive)'
                  : 'var(--semantic-negative)',
              }}
            />
            Residual income per share (RI)
          </span>
        </div>
      </div>
    );
  }

  if (mode === FCFF_SGR_VIEW_MODES.SGR_TRIAD) {
    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Sustainable growth rate triad (reinvestment rate × return on capital)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            ROE {(computed.roe * 100).toFixed(2)}% · ROIC {(computed.roic * 100).toFixed(2)}% · DR{' '}
            {(computed.debtRatio * 100).toFixed(1)}%
          </span>
        </div>

        <SgrTriadPlot computed={computed} height={Math.max(270, height - 104)} />

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {computed.sgrBars.map((bar) => (
            <div
              key={bar.id}
              className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-[11px]"
            >
              <div className="mb-1 flex items-center justify-between font-medium text-[var(--text-primary)]">
                <span>{bar.label}</span>
                <span className="font-mono-num">{(bar.sgr * 100).toFixed(2)}%</span>
              </div>
              <div className="font-mono-num flex items-center justify-between text-[var(--text-secondary)]">
                <span>1 − {bar.payoutLabel}</span>
                <span>{(bar.reinvestmentRate * 100).toFixed(1)}%</span>
              </div>
              <div className="font-mono-num flex items-center justify-between text-[var(--text-secondary)]">
                <span>{bar.returnLabel}</span>
                <span>{(bar.returnRate * 100).toFixed(2)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          NI → CFO → FCFF ↔ FCFE bridge vs EBITDA benchmark ($M)
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          EBITDA − FCFF = {fmtMoney(computed.ebitdaToFcffGap)}M · CFO/EBITDA parity Δ{' '}
          {computed.fcffIdentityDiff < 1e-8 ? '$0.000M' : fmtMoney(computed.fcffIdentityDiff)}
        </span>
      </div>

      <CashFlowBridgePlot computed={computed} height={Math.max(270, height - 80)} />

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--text-muted)] opacity-60" />
          EBITDA benchmark
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          Cash inflows / add-backs
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
          Cash outflows / deductions
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          FCFF
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          FCFE
        </span>
      </div>
    </div>
  );
}

function CashFlowBridgePlot({
  computed,
  height,
}: {
  computed: FcffFcfeRiSgrResult;
  height: number;
}) {
  const steps = computed.bridgeSteps;
  const allVals = [0];
  for (const s of steps) {
    allVals.push(s.start, s.end);
  }
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(2, rawMax - rawMin);
  const domainMin = rawMin < 0 ? rawMin - span * 0.22 : 0;
  const domainMax = rawMax + span * 0.24;

  return (
    <PlotFrame
      title="Cash-flow waterfall bridge from net income to CFO, FCFF, and FCFE alongside EBITDA"
      height={height}
      margin={{ top: 24, right: 16, bottom: 68, left: 58 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const xScale = scaleBand<string>({
          domain: steps.map((s) => s.shortLabel),
          range: [0, innerWidth],
          padding: 0.2,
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
          const y1 = yScale(step.start);
          const y2 = yScale(step.end);
          const topY = Math.min(y1, y2);
          const rectH = Math.max(Math.abs(y2 - y1), 2);
          barBoxes.push({ x: bx, y: topY, width: bw, height: rectH });

          const isAnchor =
            step.id === 'ebitda' ||
            step.id === 'ni' ||
            step.id === 'cfo' ||
            step.id === 'fcff' ||
            step.id === 'fcfe';

          if (!isCompact || isAnchor) {
            const labelText = isAnchor ? fmtMoney(step.end) : fmtSignedMoney(step.delta);
            const goesDown = step.end < step.start || (isAnchor && step.end < 0);
            calloutRequests.push({
              id: step.id,
              target: { x: bx + bw / 2, y: goesDown ? topY + rectH : topY },
              lines: [
                {
                  text: labelText,
                  fill:
                    step.id === 'fcff'
                      ? 'var(--series-secondary)'
                      : step.id === 'fcfe'
                        ? 'var(--accent-primary)'
                        : step.kind === 'add'
                          ? 'var(--semantic-positive)'
                          : step.kind === 'sub'
                            ? 'var(--semantic-negative)'
                            : 'var(--text-secondary)',
                },
              ],
              preferredPlacements: goesDown ? ['below', 'above'] : ['above', 'below'],
              priority: step.id === 'fcff' || step.id === 'fcfe' ? 10 : isAnchor ? 7 : 3,
              fontSize: 10,
              lineHeight: 12,
              padX: 3,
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

        // Visual divider separating standalone EBITDA benchmark from waterfall bridge
        const ebitdaStep = steps[0];
        const niStep = steps[1];
        const sepX =
          ebitdaStep && niStep
            ? ((xScale(ebitdaStep.shortLabel) ?? 0) +
                xScale.bandwidth() +
                (xScale(niStep.shortLabel) ?? 0)) /
              2
            : 0;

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

            {sepX > 0 && (
              <line
                x1={sepX}
                x2={sepX}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-hairline)"
                strokeWidth={1}
                strokeDasharray="3,3"
              />
            )}

            {/* Connectors between waterfall steps (starting after EBITDA benchmark) */}
            {steps.slice(1, -1).map((step, i) => {
              const next = steps[i + 2];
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
                  strokeWidth={0.9}
                  strokeDasharray="2,2"
                />
              );
            })}

            {steps.map((step, idx) => {
              const rect = barBoxes[idx];
              if (!rect) return null;
              const isRef = step.kind === 'reference';
              return (
                <rect
                  key={step.id}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  rx={3}
                  fill={getBridgeFill(step.kind, step.id)}
                  fillOpacity={isRef ? 0.35 : step.kind === 'total' ? 0.92 : 0.82}
                  stroke={isRef ? 'var(--border-strong)' : 'none'}
                  strokeDasharray={isRef ? '3,2' : undefined}
                />
              );
            })}

            <ChartCalloutLayer callouts={callouts} />

            <AxisLeft
              scale={yScale}
              numTicks={isCompact ? 4 : 5}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickFormat={(v) => `$${Number(v).toFixed(1)}`}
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
                fontSize: isCompact ? 9 : 10,
                fontFamily: 'var(--font-mono)',
                textAnchor: 'middle',
                angle: isCompact ? -35 : -20,
                dy: '0.35em',
                dx: '-0.25em',
              })}
              label="Cash-flow bridge component ($M)"
              labelOffset={38}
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

function ResidualIncomePlot({
  computed,
  height,
}: {
  computed: FcffFcfeRiSgrResult;
  height: number;
}) {
  const rateMax = Math.max(0.15, computed.roe, computed.re) * 1.28;
  const dollarVals = [0, computed.eps, computed.equityCharge, computed.residualIncome];
  const dMin = Math.min(...dollarVals);
  const dMax = Math.max(1, ...dollarVals);
  const dSpan = Math.max(1, dMax - dMin);
  const dollarDomainMin = dMin < 0 ? dMin - dSpan * 0.28 : 0;
  const dollarDomainMax = dMax + dSpan * 0.26;

  return (
    <PlotFrame
      title="ROE versus cost of equity hurdle and residual income per share decomposition"
      height={height}
      margin={{ top: 28, right: 20, bottom: 56, left: 54 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const panelGap = isCompact ? 34 : 56;
        const leftW = Math.max(90, (innerWidth - panelGap) * 0.42);
        const rightW = Math.max(100, innerWidth - panelGap - leftW);
        const rightOffset = leftW + panelGap;

        // Left panel: ROE vs r_e
        const rateDomain = ['ROE', 'rₑ hurdle'];
        const xRate = scaleBand<string>({
          domain: rateDomain,
          range: [0, leftW],
          padding: 0.34,
        });
        const yRate = scaleLinear<number>({
          domain: [0, rateMax],
          range: [innerHeight, 0],
          nice: true,
        });

        // Right panel: EPS, Equity Charge, RI
        const dollarItems = [
          { label: 'EPS', value: computed.eps, fill: 'var(--accent-primary)' },
          {
            label: 'rₑ·BVE',
            value: computed.equityCharge,
            fill: 'var(--series-secondary)',
          },
          {
            label: 'RI / sh',
            value: computed.residualIncome,
            fill: computed.isValueCreating
              ? 'var(--semantic-positive)'
              : 'var(--semantic-negative)',
          },
        ];
        const xDollar = scaleBand<string>({
          domain: dollarItems.map((d) => d.label),
          range: [0, rightW],
          padding: 0.28,
        });
        const yDollar = scaleLinear<number>({
          domain: [dollarDomainMin, dollarDomainMax],
          range: [innerHeight, 0],
          nice: true,
        });
        const zeroDollarY = yDollar(0);

        const barBoxes: CalloutBox[] = [];
        const calloutRequests: CalloutRequest[] = [];

        // Left panel bars & callouts
        const roeX = xRate('ROE') ?? 0;
        const reX = xRate('rₑ hurdle') ?? 0;
        const rateBw = xRate.bandwidth();
        const roeY = yRate(Math.max(0, computed.roe));
        const reY = yRate(computed.re);

        barBoxes.push(
          { x: roeX, y: roeY, width: rateBw, height: Math.max(2, innerHeight - roeY) },
          { x: reX, y: reY, width: rateBw, height: Math.max(2, innerHeight - reY) },
        );
        calloutRequests.push(
          {
            id: 'roe-val',
            target: { x: roeX + rateBw / 2, y: roeY },
            lines: [{ text: `${(computed.roe * 100).toFixed(1)}%`, fill: 'var(--accent-primary)' }],
            preferredPlacements: ['above'],
            priority: 8,
            fontSize: 11,
            lineHeight: 13,
            padX: 4,
            padY: 2,
            gapX: 0,
            gapY: 5,
          },
          {
            id: 're-val',
            target: { x: reX + rateBw / 2, y: reY },
            lines: [{ text: `${(computed.re * 100).toFixed(1)}%`, fill: 'var(--series-secondary)' }],
            preferredPlacements: ['above'],
            priority: 8,
            fontSize: 11,
            lineHeight: 13,
            padX: 4,
            padY: 2,
            gapX: 0,
            gapY: 5,
          },
        );

        // Right panel bars & callouts (shifted by rightOffset into shared collision space)
        dollarItems.forEach((item) => {
          const bx = rightOffset + (xDollar(item.label) ?? 0);
          const bw = xDollar.bandwidth();
          const yVal = yDollar(item.value);
          const topY = Math.min(yVal, zeroDollarY);
          const bh = Math.max(2, Math.abs(zeroDollarY - yVal));
          barBoxes.push({ x: bx, y: topY, width: bw, height: bh });

          const isNeg = item.value < 0;
          calloutRequests.push({
            id: `ri-${item.label}`,
            target: { x: bx + bw / 2, y: isNeg ? topY + bh : topY },
            lines: [{ text: fmtMoney(item.value), fill: item.fill }],
            preferredPlacements: isNeg ? ['below', 'above'] : ['above', 'below'],
            priority: item.label === 'RI / sh' ? 10 : 6,
            fontSize: 11,
            lineHeight: 13,
            padX: 4,
            padY: 2,
            gapX: 0,
            gapY: 5,
          });
        });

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
            Math.abs(edge.x - c.target.x) > 4 || Math.abs(edge.y - c.target.y) > 12;
          return { ...c, showLeader: displaced };
        });

        return (
          <Group left={margin.left} top={margin.top}>
            {/* Left panel: Return hurdle */}
            <text
              x={leftW / 2}
              y={-12}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-sans)"
              fill="var(--text-secondary)"
            >
              Return vs equity hurdle
            </text>
            <GridRows
              scale={yRate}
              width={leftW}
              stroke="var(--border-hairline)"
              strokeDasharray="2,3"
              numTicks={isCompact ? 4 : 5}
            />
            <rect
              x={roeX}
              y={roeY}
              width={rateBw}
              height={Math.max(2, innerHeight - roeY)}
              rx={4}
              fill="var(--accent-primary)"
              fillOpacity={0.86}
            />
            <rect
              x={reX}
              y={reY}
              width={rateBw}
              height={Math.max(2, innerHeight - reY)}
              rx={4}
              fill="var(--series-secondary)"
              fillOpacity={0.86}
            />
            {/* Horizontal r_e hurdle line across ROE bar */}
            <line
              x1={0}
              x2={leftW}
              y1={reY}
              y2={reY}
              stroke="var(--series-secondary)"
              strokeWidth={1.25}
              strokeDasharray="4,3"
            />
            <AxisLeft
              scale={yRate}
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
              scale={xRate}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickLabelProps={() => ({
                fill: 'var(--text-muted)',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                textAnchor: 'middle',
              })}
            />

            {/* Right panel: Per-share dollar RI */}
            <Group left={rightOffset}>
              <text
                x={rightW / 2}
                y={-12}
                textAnchor="middle"
                fontSize={11}
                fontFamily="var(--font-sans)"
                fill="var(--text-secondary)"
              >
                Per-share economic profit ($ / share)
              </text>
              <GridRows
                scale={yDollar}
                width={rightW}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />
              <line
                x1={0}
                x2={rightW}
                y1={zeroDollarY}
                y2={zeroDollarY}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />
              {dollarItems.map((item) => {
                const bx = xDollar(item.label) ?? 0;
                const bw = xDollar.bandwidth();
                const yVal = yDollar(item.value);
                const topY = Math.min(yVal, zeroDollarY);
                const bh = Math.max(2, Math.abs(zeroDollarY - yVal));
                return (
                  <rect
                    key={item.label}
                    x={bx}
                    y={topY}
                    width={bw}
                    height={bh}
                    rx={4}
                    fill={item.fill}
                    fillOpacity={0.88}
                  />
                );
              })}
              <AxisLeft
                scale={yDollar}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(1)}`}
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
                scale={xDollar}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
              />
            </Group>

            <ChartCalloutLayer callouts={callouts} />
          </Group>
        );
      }}
    </PlotFrame>
  );
}

function SgrTriadPlot({
  computed,
  height,
}: {
  computed: FcffFcfeRiSgrResult;
  height: number;
}) {
  const bars = computed.sgrBars;
  const values = [0, ...bars.map((b) => b.sgr)];
  const rawMin = Math.min(...values);
  const rawMax = Math.max(0.15, ...values);
  const span = Math.max(0.1, rawMax - rawMin);
  const domainMin = rawMin < 0 ? rawMin - span * 0.28 : 0;
  const domainMax = rawMax + span * 0.28;

  const colors: Record<string, string> = {
    'div-sgr': 'var(--accent-primary)',
    'fcfe-sgr': 'var(--semantic-positive)',
    'fcff-sgr': 'var(--series-secondary)',
  };

  return (
    <PlotFrame
      title="Sustainable growth rate comparison across Dividend, FCFE, and FCFF definitions"
      height={height}
      margin={{ top: 24, right: 20, bottom: 58, left: 56 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const xScale = scaleBand<string>({
          domain: bars.map((b) => b.label),
          range: [0, innerWidth],
          padding: 0.34,
        });
        const yScale = scaleLinear<number>({
          domain: [domainMin, domainMax],
          range: [innerHeight, 0],
          nice: true,
        });

        const zeroY = yScale(0);
        const barBoxes: CalloutBox[] = [];
        const calloutRequests: CalloutRequest[] = [];

        bars.forEach((bar) => {
          const bx = xScale(bar.label) ?? 0;
          const bw = xScale.bandwidth();
          const yVal = yScale(bar.sgr);
          const topY = Math.min(yVal, zeroY);
          const bh = Math.max(2, Math.abs(zeroY - yVal));
          barBoxes.push({ x: bx, y: topY, width: bw, height: bh });

          const isNeg = bar.sgr < 0;
          const fill = colors[bar.id] ?? 'var(--accent-primary)';
          calloutRequests.push({
            id: bar.id,
            target: { x: bx + bw / 2, y: isNeg ? topY + bh : topY },
            lines: [
              { text: `${(bar.sgr * 100).toFixed(1)}%`, fill },
              ...(isCompact
                ? []
                : [
                    {
                      text: `${(bar.reinvestmentRate * 100).toFixed(0)}% × ${(bar.returnRate * 100).toFixed(1)}%`,
                      fill: 'var(--text-muted)',
                    },
                  ]),
            ],
            preferredPlacements: isNeg ? ['below', 'above'] : ['above', 'below'],
            priority: 8,
            fontSize: 11,
            lineHeight: 14,
            padX: 6,
            padY: 3,
            gapX: 0,
            gapY: 6,
          });
        });

        const callouts = resolveCalloutLayout({
          requests: calloutRequests,
          avoidBoxes: barBoxes,
          innerWidth,
          innerHeight,
          boxMargin: 5,
          edgePad: 6,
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

            <line
              x1={0}
              x2={innerWidth}
              y1={zeroY}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1.2}
            />

            {bars.map((bar, idx) => {
              const rect = barBoxes[idx];
              if (!rect) return null;
              return (
                <rect
                  key={bar.id}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  rx={4}
                  fill={colors[bar.id] ?? 'var(--accent-primary)'}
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
              label="Sustainable growth rate definition (annualized %)"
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
