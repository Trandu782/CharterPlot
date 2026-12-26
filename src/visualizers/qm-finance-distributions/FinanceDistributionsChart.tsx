'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX, curveStepAfter } from '@visx/curve';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  DISTRIBUTION_FAMILY,
  type FinanceDistributionsParams,
  type FinanceDistributionsResult,
} from '@/math/quant/finance-distributions';

const FAMILY_TABS: Array<{ id: number; label: string }> = [
  { id: DISTRIBUTION_FAMILY.DISCRETE_UNIFORM, label: 'Disc. Uniform' },
  { id: DISTRIBUTION_FAMILY.BINOMIAL, label: 'Binomial' },
  { id: DISTRIBUTION_FAMILY.POISSON, label: 'Poisson' },
  { id: DISTRIBUTION_FAMILY.CONTINUOUS_UNIFORM, label: 'Cont. Uniform' },
  { id: DISTRIBUTION_FAMILY.NORMAL, label: 'Normal' },
  { id: DISTRIBUTION_FAMILY.LOG_NORMAL, label: 'Log-Normal' },
  { id: DISTRIBUTION_FAMILY.LOGISTIC, label: 'Logistic' },
];

export function FinanceDistributionsChart({
  computed,
  onChangeParams,
  height = 460,
}: VisualizerChartProps<FinanceDistributionsParams, FinanceDistributionsResult>) {
  const {
    curve,
    isDiscrete,
    hasNormalOverlay,
    domainMin,
    domainMax,
    maxDensity,
    intervalLower,
    intervalUpper,
    cdfLower,
    cdfUpper,
    intervalProbability,
    familyId,
    familyName,
    mean,
    gbm,
    defaultHazard,
  } = computed;

  const formatX = (v: number): string => {
    if (isDiscrete) return Math.round(v).toString();
    if (familyId === DISTRIBUTION_FAMILY.LOG_NORMAL) return `$${v.toFixed(0)}`;
    return v.toFixed(2);
  };

  return (
    <div>
      {/* Compact family selector strip */}
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Distribution family">
        {FAMILY_TABS.map((tab) => {
          const active = tab.id === familyId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeParams({ family: tab.id })}
              className={`rounded-[var(--radius-control)] border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <PlotFrame
        title={`${familyName} PMF/PDF and linked CDF`}
        height={height}
        margin={{ top: 20, right: 24, bottom: 52, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const gap = 36;
          const topHeight = Math.max(96, Math.floor((innerHeight - gap) * 0.56));
          const bottomTop = topHeight + gap;
          const bottomHeight = Math.max(84, innerHeight - bottomTop);

          const xScale = scaleLinear<number>({
            domain: [domainMin, domainMax],
            range: [0, innerWidth],
          });

          const yPdfScale = scaleLinear<number>({
            domain: [0, maxDensity * 1.16],
            range: [topHeight, 0],
            nice: true,
          });

          const yCdfScale = scaleLinear<number>({
            domain: [0, 1.05],
            range: [bottomHeight, 0],
          });

          const intervalCurve = curve.filter((d) => d.inInterval);
          const barCount = isDiscrete ? curve.length : 1;
          const barWidth = isDiscrete
            ? Math.max(4, Math.min(28, (innerWidth / Math.max(barCount + 1, 2)) * 0.72))
            : 0;

          const xLow = xScale(Math.max(domainMin, intervalLower));
          const xHigh = xScale(Math.min(domainMax, intervalUpper));
          const yCdfLow = yCdfScale(cdfLower);
          const yCdfHigh = yCdfScale(cdfUpper);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* ── Top panel: PMF / PDF ── */}
              <text
                x={0}
                y={-6}
                fontSize={11}
                fontFamily="var(--font-sans)"
                fill="var(--text-secondary)"
              >
                {isDiscrete ? 'Probability mass function p(x)' : 'Probability density function f(x)'}
              </text>

              <GridRows
                scale={yPdfScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 3 : 4}
              />
              <GridColumns
                scale={xScale}
                height={topHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Continuous shaded interval area */}
              {!isDiscrete && intervalCurve.length >= 2 && (
                <AreaClosed
                  data={intervalCurve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yPdfScale(d.density)}
                  yScale={yPdfScale}
                  curve={curveMonotoneX}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.2}
                />
              )}

              {/* Variance-matched Normal comparison overlay */}
              {!isDiscrete && hasNormalOverlay && (
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yPdfScale(d.normalRefDensity ?? 0)}
                  curve={curveMonotoneX}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="5,4"
                />
              )}

              {/* Discrete bars or continuous curve */}
              {isDiscrete ? (
                curve.map((pt) => {
                  const bx = xScale(pt.x) - barWidth / 2;
                  const by = yPdfScale(pt.density);
                  const bh = Math.max(0, topHeight - by);
                  return (
                    <Bar
                      key={pt.x}
                      x={bx}
                      y={by}
                      width={barWidth}
                      height={bh}
                      rx={2}
                      fill={pt.inInterval ? 'var(--semantic-positive)' : 'var(--accent-primary)'}
                      fillOpacity={pt.inInterval ? 0.78 : 0.34}
                    />
                  );
                })
              ) : (
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yPdfScale(d.density)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />
              )}

              {/* Mean and (for Log-Normal) Median vertical reference lines */}
              <line
                x1={xScale(mean)}
                x2={xScale(mean)}
                y1={0}
                y2={topHeight}
                stroke="var(--accent-primary)"
                strokeOpacity={0.45}
                strokeWidth={1}
                strokeDasharray="3,3"
              />
              {gbm && (
                <line
                  x1={xScale(gbm.medianSt)}
                  x2={xScale(gbm.medianSt)}
                  y1={0}
                  y2={topHeight}
                  stroke="var(--series-secondary)"
                  strokeOpacity={0.7}
                  strokeWidth={1}
                  strokeDasharray="2,2"
                />
              )}

              {/* Interval boundary ticks */}
              {!isDiscrete && (
                <>
                  <line
                    x1={xLow}
                    x2={xLow}
                    y1={0}
                    y2={topHeight}
                    stroke="var(--semantic-positive)"
                    strokeOpacity={0.6}
                    strokeWidth={1}
                  />
                  <line
                    x1={xHigh}
                    x2={xHigh}
                    y1={0}
                    y2={topHeight}
                    stroke="var(--semantic-positive)"
                    strokeOpacity={0.6}
                    strokeWidth={1}
                  />
                </>
              )}

              <AxisLeft
                scale={yPdfScale}
                numTicks={isCompact ? 3 : 4}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => {
                  const num = Number(v);
                  return num >= 0.1 ? num.toFixed(2) : num.toFixed(3);
                }}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 10.5,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
              />

              {/* Compact inline badge inside top-right corner */}
              {!isCompact && (
                <g transform={`translate(${innerWidth - 156}, 6)`} pointerEvents="none">
                  <rect
                    width={152}
                    height={gbm || defaultHazard ? 40 : 24}
                    rx={6}
                    fill="var(--bg-surface)"
                    fillOpacity={0.92}
                    stroke="var(--border-hairline)"
                  />
                  <text
                    x={8}
                    y={15}
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fill="var(--semantic-positive)"
                  >
                    {`P(a≤X≤b) = ${(intervalProbability * 100).toFixed(2)}%`}
                  </text>
                  {gbm && (
                    <text
                      x={8}
                      y={31}
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-secondary)"
                    >
                      {`Med $${gbm.medianSt.toFixed(1)} | μ $${gbm.meanSt.toFixed(1)}`}
                    </text>
                  )}
                  {defaultHazard && (
                    <text
                      x={8}
                      y={31}
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-secondary)"
                    >
                      {`P(Def) ${(defaultHazard.probDefault * 100).toFixed(2)}%`}
                    </text>
                  )}
                </g>
              )}

              {/* ── Bottom panel: Linked CDF ── */}
              <Group top={bottomTop}>
                <text
                  x={0}
                  y={-8}
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  Cumulative distribution function F(x)
                </text>

                <GridRows
                  scale={yCdfScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  tickValues={[0, 0.25, 0.5, 0.75, 1]}
                />
                <GridColumns
                  scale={xScale}
                  height={bottomHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Vertical connectors showing F(a) and F(b) jump */}
                <line
                  x1={xLow}
                  x2={xLow}
                  y1={bottomHeight}
                  y2={yCdfLow}
                  stroke="var(--semantic-positive)"
                  strokeOpacity={0.5}
                  strokeDasharray="3,3"
                />
                <line
                  x1={xHigh}
                  x2={xHigh}
                  y1={bottomHeight}
                  y2={yCdfHigh}
                  stroke="var(--semantic-positive)"
                  strokeOpacity={0.5}
                  strokeDasharray="3,3"
                />
                <line
                  x1={xHigh}
                  x2={xHigh}
                  y1={yCdfLow}
                  y2={yCdfHigh}
                  stroke="var(--semantic-positive)"
                  strokeWidth={3}
                />
                <line
                  x1={xLow}
                  x2={xHigh}
                  y1={yCdfLow}
                  y2={yCdfLow}
                  stroke="var(--semantic-positive)"
                  strokeOpacity={0.6}
                  strokeWidth={1}
                  strokeDasharray="2,2"
                />

                {/* CDF curve */}
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yCdfScale(d.cdf)}
                  curve={isDiscrete ? curveStepAfter : curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                />

                {/* CDF endpoint markers */}
                <circle
                  cx={xLow}
                  cy={yCdfLow}
                  r={3.5}
                  fill="var(--bg-surface)"
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                />
                <circle
                  cx={xHigh}
                  cy={yCdfHigh}
                  r={3.5}
                  fill="var(--semantic-positive)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />

                <AxisLeft
                  scale={yCdfScale}
                  tickValues={[0, 0.25, 0.5, 0.75, 1]}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => Number(v).toFixed(2)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />

                <AxisBottom
                  top={bottomHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => formatX(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label={
                    isDiscrete
                      ? 'Outcome / count (x)'
                      : familyId === DISTRIBUTION_FAMILY.LOG_NORMAL
                        ? 'Terminal asset price (S_T)'
                        : 'Return / random variable (x)'
                  }
                  labelOffset={28}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11.5,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          {familyName} {isDiscrete ? 'PMF' : 'PDF'} &amp; CDF
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/50 bg-[var(--semantic-positive)]/25" />
          Interval P(a ≤ X ≤ b) = F(b) − F(a)
        </span>
        {hasNormalOverlay && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Normal overlay (matched μ, σ)
          </span>
        )}
      </div>
    </div>
  );
}
