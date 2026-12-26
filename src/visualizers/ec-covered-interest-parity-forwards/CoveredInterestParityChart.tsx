'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { Line, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  CoveredInterestParityOutput,
  CoveredInterestParityParams,
} from '@/math/economics/covered-interest-parity';

function fmtPoints(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)}`;
}

function fmtSignedPct(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${(val * 100).toFixed(2)}%`;
}

function fmtBps(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)} bps`;
}

export function CoveredInterestParityChart({
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<CoveredInterestParityParams, CoveredInterestParityOutput>) {
  const yDomain = useMemo<[number, number]>(() => {
    const vals: number[] = [0, computed.forwardPoints, computed.naiveLinearPoints];
    for (const pt of computed.termCurve) {
      vals.push(pt.forwardPoints, pt.naiveLinearPoints);
    }
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    if (Math.abs(rawMax - rawMin) < 1e-6) {
      return [-10, 10];
    }
    const span = rawMax - rawMin;
    const pad = span * 0.14;
    return [rawMin - pad, rawMax + pad];
  }, [computed]);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.pointsHeatmap}
        xLabel="Rate differential (r_f − r_d)"
        yLabel="Maturity (days, Actual/360)"
        formatX={(x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${Math.round(y)}d`}
        formatValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} pts`}
        formatLegendValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}`}
        xShortLabel="r_f−r_d"
        yShortLabel="t"
        valuePrefix="Pts = "
        currentX={computed.rateDifferential}
        currentY={computed.maturityDays}
        onSelectPoint={(x, y) => {
          const snappedForeign = Math.round((computed.domesticRate + x) * 2000) / 2000;
          const clampedForeign = Math.min(0.2, Math.max(-0.02, snappedForeign));
          const clampedDays = Math.min(365, Math.max(1, Math.round(y)));
          onChangeParams({
            foreignRate: clampedForeign,
            maturityDays: clampedDays,
          });
        }}
        footnote={`Holding r_d = ${(computed.domesticRate * 100).toFixed(2)}% · Scale ×${computed.pipScale.toLocaleString('en-US')} · Click cell to update`}
        ariaLabel="Forward points sensitivity heatmap across interest rate differential r_f minus r_d and maturity days"
        height={height}
      />
    );
  }

  const termHeight = Math.max(250, height - 108);
  const maxBarMagnitude = Math.max(
    Math.abs(computed.domesticReturn),
    Math.abs(computed.hedgedForeignReturn),
    0.005,
  );
  const domesticBarWidthPct = Math.min(
    100,
    Math.max(4, (Math.abs(computed.domesticReturn) / maxBarMagnitude) * 100),
  );
  const foreignBarWidthPct = Math.min(
    100,
    Math.max(4, (Math.abs(computed.hedgedForeignReturn) / maxBarMagnitude) * 100),
  );
  const isArb = computed.arbitrageDirection !== 'no-arbitrage';
  const spreadToneColor =
    computed.arbitrageDirection === 'no-arbitrage'
      ? 'var(--text-secondary)'
      : computed.arbSpreadBps > 0
        ? 'var(--semantic-positive)'
        : 'var(--semantic-negative)';

  return (
    <div className="space-y-3">
      <div>
        <PlotFrame
          title="Exact CIP forward points term curve versus naive linear scaling ray"
          height={termHeight}
          minHeight={230}
          margin={{ top: 20, right: 24, bottom: 48, left: 64 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [1, 365],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: yDomain,
              range: [innerHeight, 0],
              nice: true,
            });

            const zeroY = yScale(0);
            const activeX = xScale(computed.maturityDays);
            const activeExactY = yScale(computed.forwardPoints);
            const activeNaiveY = yScale(computed.naiveLinearPoints);
            const isGapSignificant = Math.abs(computed.nonlinearityGapPoints) >= 0.05;

            const curveSamples: CalloutPoint[] = [
              ...computed.termCurve.map((pt) => ({
                x: xScale(pt.days),
                y: yScale(pt.forwardPoints),
              })),
              ...computed.termCurve.map((pt) => ({
                x: xScale(pt.days),
                y: yScale(pt.naiveLinearPoints),
              })),
            ];

            const calloutRequests: CalloutRequest[] = [];
            if (!isCompact) {
              const gapLabel =
                Math.abs(computed.nonlinearityGapPoints) < 0.05
                  ? 'No curvature gap'
                  : `Curvature ${fmtPoints(computed.nonlinearityGapPoints)} pts`;

              calloutRequests.push({
                id: 'active-cip-points',
                target: { x: activeX, y: activeExactY },
                lines: [
                  {
                    text: `${computed.maturityDays}d CIP: ${fmtPoints(computed.forwardPoints)} pts`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text: gapLabel,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements:
                  computed.forwardPoints >= 0
                    ? ['top-left', 'left', 'bottom-left', 'top-right']
                    : ['bottom-left', 'left', 'top-left', 'bottom-right'],
                priority: 3,
              });

              if (isGapSignificant) {
                calloutRequests.push({
                  id: 'active-naive-points',
                  target: { x: activeX, y: activeNaiveY },
                  lines: [
                    {
                      text: `Linear: ${fmtPoints(computed.naiveLinearPoints)} pts`,
                      fill: 'var(--series-secondary)',
                    },
                  ],
                  preferredPlacements:
                    computed.naiveLinearPoints >= computed.forwardPoints
                      ? ['above', 'top-right', 'right']
                      : ['below', 'bottom-right', 'right'],
                  priority: 2,
                });
              }
            }

            const callouts =
              calloutRequests.length > 0
                ? resolveCalloutLayout({
                    requests: calloutRequests,
                    avoidPoints: [
                      { x: activeX, y: activeExactY },
                      { x: activeX, y: activeNaiveY },
                    ],
                    curveSamples,
                    innerWidth,
                    innerHeight,
                  })
                : [];

            const xTickValues = isCompact
              ? [1, 90, 180, 270, 360]
              : [1, 30, 90, 180, 270, 360];

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {/* Zero forward-par baseline */}
                <Line
                  from={{ x: 0, y: zeroY }}
                  to={{ x: innerWidth, y: zeroY }}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />

                {/* Active maturity vertical guide */}
                <Line
                  from={{ x: activeX, y: 0 }}
                  to={{ x: activeX, y: innerHeight }}
                  stroke="var(--border-hairline)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />

                {/* Naive linear scaling ray S(r_f - r_d)τ × Scale */}
                <LinePath
                  data={computed.termCurve}
                  x={(d) => xScale(d.days)}
                  y={(d) => yScale(d.naiveLinearPoints)}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  fill="none"
                />

                {/* Exact CIP forward points curve */}
                <LinePath
                  data={computed.termCurve}
                  x={(d) => xScale(d.days)}
                  y={(d) => yScale(d.forwardPoints)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  fill="none"
                />

                {/* Nonlinearity gap segment at active maturity */}
                {isGapSignificant && (
                  <Line
                    from={{ x: activeX, y: activeExactY }}
                    to={{ x: activeX, y: activeNaiveY }}
                    stroke="var(--semantic-negative)"
                    strokeWidth={1.5}
                    strokeDasharray="2 2"
                  />
                )}

                {/* Active naive linear marker */}
                <circle
                  cx={activeX}
                  cy={activeNaiveY}
                  r={3.5}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={1.75}
                />

                {/* Active exact CIP marker */}
                <circle
                  cx={activeX}
                  cy={activeExactY}
                  r={5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />

                {!isCompact && callouts.length > 0 && (
                  <ChartCalloutLayer callouts={callouts} />
                )}

                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  tickValues={xTickValues}
                  tickFormat={(v) => `${Math.round(Number(v))}d`}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                  label="Maturity (days, Actual/360)"
                  labelOffset={30}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => fmtPoints(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label={`Forward points (×${computed.pipScale.toLocaleString('en-US')})`}
                  labelOffset={48}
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
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
            Exact CIP forward points
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Naive linear ray S(r_f − r_d)τ
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
            Active tenor ({computed.maturityDays}d)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {computed.isDenominatorGuarded
              ? 'Denominator floored at 0.05'
              : `Gap ${fmtPoints(computed.nonlinearityGapPoints)} pts`}
          </span>
        </div>
      </div>

      {/* Two-Bar Arbitrage Parity Panel */}
      <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 py-3">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[12px] font-medium text-[var(--text-primary)]">
            Arbitrage parity check at F quote ={' '}
            <span className="font-mono-num">
              {computed.quotedForward.toFixed(computed.pipScale === 100 ? 3 : 4)}
            </span>
          </span>
          <span
            className="font-mono-num text-[12px] font-medium"
            style={{ color: spreadToneColor }}
          >
            {fmtBps(computed.arbSpreadBps)}
            {isArb
              ? ` · ${computed.quoteDiffPoints >= 0 ? '+' : ''}${computed.quoteDiffPoints.toFixed(1)} pts vs fair`
              : ''}
          </span>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(120px,155px)_1fr_auto] items-center gap-3 text-[12px]">
            <span className="text-[var(--text-secondary)]">Domestic (1 + r_d τ)</span>
            <div className="h-3.5 w-full overflow-hidden rounded-[3px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <div
                className="h-full rounded-[2px] transition-all duration-150"
                style={{
                  width: `${domesticBarWidthPct}%`,
                  backgroundColor: 'var(--series-secondary)',
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-[var(--text-primary)]">
              {fmtSignedPct(computed.domesticReturn)}
            </span>
          </div>

          <div className="grid grid-cols-[minmax(120px,155px)_1fr_auto] items-center gap-3 text-[12px]">
            <span className="text-[var(--text-secondary)]">Hedged foreign</span>
            <div className="h-3.5 w-full overflow-hidden rounded-[3px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <div
                className="h-full rounded-[2px] transition-all duration-150"
                style={{
                  width: `${foreignBarWidthPct}%`,
                  backgroundColor: isArb
                    ? 'var(--accent-primary)'
                    : 'var(--semantic-positive)',
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-[var(--text-primary)]">
              {fmtSignedPct(computed.hedgedForeignReturn)}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">
            {computed.arbitrageLabel}:
          </span>
          {computed.arbitrageSteps.map((step, idx) => (
            <React.Fragment key={step}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-[var(--text-muted)]">
                  →
                </span>
              )}
              <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-num text-[11px] text-[var(--text-primary)]">
                {step}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
