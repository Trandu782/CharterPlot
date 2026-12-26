'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft, AxisRight } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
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
import { useEffDurGrid } from '@/engine/use-surface-grid';
import {
  computeEffDurGrid,
  EXAMPLE_3_KRD_LADDER,
  KRD_SCENARIOS,
  type EffectiveDurationKrdOutput,
  type EffectiveDurationKrdParams,
} from '@/math/fixed-income/effective-duration-krd';

function fmtSignedPct(dec: number, digits = 2): string {
  const pct = dec * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(digits)}%`;
}

function fmtSignedBps(bps: number, digits = 0): string {
  const sign = bps > 0 ? '+' : '';
  return `${sign}${bps.toFixed(digits)} bps`;
}

export function EffectiveDurationKrdChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<EffectiveDurationKrdParams, EffectiveDurationKrdOutput>) {
  // Compute synchronous fallback grid before conditional branches (Rules of Hooks),
  // then offload dense grid recomputation to the Web Worker when heatmap view is active.
  const fallbackGrid = useMemo(
    () =>
      computeEffDurGrid(
        {
          mode: params.mode,
          optionType: params.optionType,
          initialPrice: params.initialPrice,
          effDur: params.effDur,
          effCon: params.effCon,
          curveShiftBps: params.curveShiftBps,
          krdScenario: params.krdScenario,
          krdShortTiltBps: params.krdShortTiltBps,
          krdLongTiltBps: params.krdLongTiltBps,
          benchmarkSpreadCorr: params.benchmarkSpreadCorr,
          spreadVolRatio: params.spreadVolRatio,
        },
        28,
      ),
    [
      params.mode,
      params.optionType,
      params.initialPrice,
      params.effDur,
      params.effCon,
      params.curveShiftBps,
      params.krdScenario,
      params.krdShortTiltBps,
      params.krdLongTiltBps,
      params.benchmarkSpreadCorr,
      params.spreadVolRatio,
    ],
  );
  const grid = useEffDurGrid(params, fallbackGrid, viewMode === 'heatmap-2d', 28);

  // ── 2D Sensitivity Heatmap View ──────────────────────────────────────────
  if (viewMode === 'heatmap-2d') {
    if (computed.mode === 1) {
      const scenarioMeta = KRD_SCENARIOS[computed.krd.scenarioId];
      const shortKrdSum = EXAMPLE_3_KRD_LADDER[0].krd + EXAMPLE_3_KRD_LADDER[1].krd;
      const longKrdSum = EXAMPLE_3_KRD_LADDER[2].krd + EXAMPLE_3_KRD_LADDER[3].krd;
      const baseWeightedShort =
        (EXAMPLE_3_KRD_LADDER[0].krd * scenarioMeta.shortShiftsBps[0] +
          EXAMPLE_3_KRD_LADDER[1].krd * scenarioMeta.shortShiftsBps[1]) /
        shortKrdSum;
      const baseWeightedLong =
        (EXAMPLE_3_KRD_LADDER[2].krd * scenarioMeta.shortShiftsBps[2] +
          EXAMPLE_3_KRD_LADDER[3].krd * scenarioMeta.shortShiftsBps[3]) /
        longKrdSum;

      return (
        <Heatmap2D
          grid={grid}
          xLabel="1Y & 5Y short-end curve shift (bps)"
          yLabel="10Y & 20Y long-end curve shift (bps)"
          xShortLabel="Short"
          yShortLabel="Long"
          valuePrefix="%ΔPV "
          formatX={(x) => fmtSignedBps(x, 0)}
          formatY={(y) => fmtSignedBps(y, 0)}
          formatValue={(v) => fmtSignedPct(v, 2)}
          formatLegendValue={(v) => fmtSignedPct(v, 1)}
          currentX={computed.krd.weightedShortShiftBps}
          currentY={computed.krd.weightedLongShiftBps}
          footnote="Portfolio %ΔPVFull across non-parallel short-end (1Y/5Y) and long-end (10Y/20Y) shifts. Click any cell to tilt the curve."
          ariaLabel="KRD portfolio percentage price change heatmap across short-end and long-end curve shifts"
          onSelectPoint={(shortBps, longBps) => {
            const nextShortTilt = Math.max(
              -100,
              Math.min(100, Math.round((shortBps - baseWeightedShort) / 5) * 5),
            );
            const nextLongTilt = Math.max(
              -100,
              Math.min(100, Math.round((longBps - baseWeightedLong) / 5) * 5),
            );
            onChangeParams({
              krdShortTiltBps: nextShortTilt,
              krdLongTiltBps: nextLongTilt,
            });
          }}
          height={height}
        />
      );
    }

    return (
      <Heatmap2D
        grid={grid}
        xLabel="Benchmark curve shift ΔCurve (bps)"
        yLabel="Effective convexity (EffCon)"
        xShortLabel="ΔCurve"
        yShortLabel="EffCon"
        valuePrefix="%ΔPV "
        formatX={(x) => fmtSignedBps(x, 0)}
        formatY={(y) => `${Math.round(y)}`}
        formatValue={(v) => fmtSignedPct(v, 2)}
        formatLegendValue={(v) => fmtSignedPct(v, 1)}
        currentX={computed.curveShiftBps}
        currentY={computed.effCon}
        footnote={
          computed.mode === 2
            ? 'Realized empirical %ΔPVFull across benchmark shifts and convexity under active benchmark-spread correlation. Click to inspect.'
            : 'Curve-based %ΔPVFull across parallel benchmark shifts and effective convexity. Negative convexity tilts losses downward on both sides.'
        }
        ariaLabel="Percentage full price change sensitivity heatmap across benchmark curve shift and effective convexity"
        onSelectPoint={(shiftBps, effConVal) => {
          onChangeParams({
            curveShiftBps: Math.max(-300, Math.min(300, Math.round(shiftBps / 25) * 25)),
            effCon: Math.max(-1000, Math.min(500, Math.round(effConVal / 5) * 5)),
          });
        }}
        height={height}
      />
    );
  }

  // ── Mode 1: Key Rate Duration (KRD) Shaping Risk ─────────────────────────
  if (computed.mode === 1) {
    const tenors = computed.krd.tenors;
    const maxKrd = Math.max(3.5, ...tenors.map((t) => t.krd)) * 1.18;
    const maxAbsPct = Math.max(
      0.005,
      ...tenors.map((t) => Math.abs(t.pctChange)),
    ) * 1.32;

    return (
      <div>
        <PlotFrame
          title="Key rate durations and per-tenor percentage price attribution across 1Y, 5Y, 10Y, and 20Y"
          height={height}
          margin={{ top: 28, right: 64, bottom: 64, left: 56 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xBand = scaleBand<string>({
              domain: tenors.map((t) => t.tenorLabel),
              range: [0, innerWidth],
              padding: 0.28,
            });

            const krdScale = scaleLinear<number>({
              domain: [0, maxKrd],
              range: [innerHeight, 0],
              nice: true,
            });

            const pctScale = scaleLinear<number>({
              domain: [-maxAbsPct, maxAbsPct],
              range: [innerHeight, 0],
              nice: true,
            });

            const zeroPctY = pctScale(0);
            const bandW = xBand.bandwidth();
            const subGap = Math.max(4, Math.min(10, bandW * 0.08));
            const barW = Math.max(12, (bandW - subGap) / 2);

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={krdScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Zero-return reference line for %ΔPV attribution */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={zeroPctY}
                  y2={zeroPctY}
                  stroke="var(--border-strong)"
                  strokeDasharray="4,3"
                  strokeWidth={1}
                />

                {tenors.map((t) => {
                  const groupX = xBand(t.tenorLabel) ?? 0;
                  const krdX = groupX;
                  const pctX = groupX + barW + subGap;

                  const krdY = krdScale(t.krd);
                  const krdH = Math.max(0, innerHeight - krdY);

                  const pctYVal = pctScale(t.pctChange);
                  const pctTop = Math.min(zeroPctY, pctYVal);
                  const pctH = Math.max(2, Math.abs(pctYVal - zeroPctY));
                  const isGain = t.pctChange >= 0;

                  return (
                    <g key={t.tenorLabel}>
                      {/* KRD bar (left axis) */}
                      <rect
                        x={krdX}
                        y={krdY}
                        width={barW}
                        height={krdH}
                        rx={3}
                        fill="var(--accent-primary)"
                        fillOpacity={0.86}
                      />
                      <text
                        x={krdX + barW / 2}
                        y={Math.max(10, krdY - 6)}
                        textAnchor="middle"
                        fontSize={11}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-primary)"
                      >
                        {t.krd.toFixed(3)}
                      </text>

                      {/* %ΔPV attribution bar (right axis) */}
                      <rect
                        x={pctX}
                        y={pctTop}
                        width={barW}
                        height={pctH}
                        rx={3}
                        fill={isGain ? 'var(--semantic-positive)' : 'var(--semantic-negative)'}
                        fillOpacity={0.84}
                      />
                      <text
                        x={pctX + barW / 2}
                        y={isGain ? Math.max(10, pctTop - 6) : Math.min(innerHeight - 4, pctTop + pctH + 13)}
                        textAnchor="middle"
                        fontSize={11}
                        fontFamily="var(--font-mono)"
                        fill={isGain ? 'var(--semantic-positive)' : 'var(--semantic-negative)'}
                      >
                        {fmtSignedPct(t.pctChange, 2)}
                      </text>

                      {/* Key-rate shift pill below tenor label */}
                      {!isCompact && (
                        <text
                          x={groupX + bandW / 2}
                          y={innerHeight + 34}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-muted)"
                        >
                          {fmtSignedBps(t.shiftBps, 0)}
                        </text>
                      )}
                    </g>
                  );
                })}

                <AxisLeft
                  scale={krdScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(1)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Key rate duration (yrs)"
                  labelOffset={38}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisRight
                  left={innerWidth}
                  scale={pctScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtSignedPct(Number(v), 2)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'start',
                    dy: '0.33em',
                  })}
                  label="Price attribution (%ΔPV)"
                  labelOffset={46}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisBottom
                  top={innerHeight}
                  scale={xBand}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-primary)',
                    fontSize: 11.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Key rate tenor (with active Δr_k shift)"
                  labelOffset={40}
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
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Key rate duration (KRD_k)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
            Positive %ΔPV attribution
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
            Negative %ΔPV attribution
          </span>
        </div>

        {/* Σ KRD = EffDur summary strip */}
        <div className="mt-3 grid grid-cols-1 gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5 text-[12px] sm:grid-cols-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[var(--text-secondary)]">4-bond ladder additivity</span>
            <span className="font-mono-num text-[var(--text-primary)]">
              Σ KRD = {computed.krd.sumKrd.toFixed(3)} yrs · Net{' '}
              <span
                className={
                  computed.krd.totalPctChange >= 0
                    ? 'text-[var(--semantic-positive)]'
                    : 'text-[var(--semantic-negative)]'
                }
              >
                {fmtSignedPct(computed.krd.totalPctChange, 3)}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--border-hairline)] pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <span className="text-[var(--text-secondary)]">Exhibit 5 gov. portfolio</span>
            <span className="font-mono-num text-[var(--text-primary)]">
              {computed.krd.exhibit5Portfolio.positions
                .map((pos) => `${pos.tenorYears}Y ${pos.krd.toFixed(3)}`)
                .join(' + ')}{' '}
              = {computed.krd.exhibit5Portfolio.sumKrd.toFixed(3)} yrs
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ── Mode 2: Empirical vs. Analytical Duration ────────────────────────────
  if (computed.mode === 2) {
    const emp = computed.empirical;
    const pts = emp.curvePoints;
    const xMin = pts[0]?.benchmarkShiftBps ?? -250;
    const xMax = pts[pts.length - 1]?.benchmarkShiftBps ?? 250;

    const allY = pts.flatMap((p) => [p.analyticalPctChange, p.empiricalPctChange]);
    const rawMinY = Math.min(...allY, -0.05);
    const rawMaxY = Math.max(...allY, 0.05);
    const yPad = Math.max(0.015, (rawMaxY - rawMinY) * 0.14);
    const yMin = rawMinY - yPad;
    const yMax = rawMaxY + yPad;

    const activeBps = Math.max(xMin, Math.min(xMax, emp.benchmarkShiftBps));
    const hasShift = Math.abs(activeBps) > 0;
    const wedgeLo = Math.min(0, activeBps);
    const wedgeHi = Math.max(0, activeBps);
    const wedgePoints = pts.filter(
      (p) => p.benchmarkShiftBps >= wedgeLo - 1e-6 && p.benchmarkShiftBps <= wedgeHi + 1e-6,
    );

    return (
      <div>
        <PlotFrame
          title="Analytical versus empirical percentage bond price change under benchmark-spread correlation"
          height={height}
          margin={{ top: 24, right: 26, bottom: 64, left: 62 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [xMin, xMax],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [yMin, yMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const zeroX = xScale(0);
            const zeroY = yScale(0);
            const activeX = xScale(activeBps);
            const anaY = yScale(emp.analyticalPctChange);
            const empY = yScale(emp.empiricalPctChange);

            const requests: CalloutRequest[] = [];
            if (hasShift) {
              requests.push(
                {
                  id: 'empirical-pt',
                  priority: 2,
                  target: { x: activeX, y: empY },
                  preferredPlacements:
                    activeBps < 0 ? ['bottom-left', 'bottom-right', 'right'] : ['top-right', 'top-left'],
                  lines: [
                    {
                      text: `Empirical ${fmtSignedPct(emp.empiricalPctChange, 2)}`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text: `EmpDur ${emp.empiricalDuration.toFixed(2)} yrs (Δs ${fmtSignedBps(emp.impliedSpreadShiftBps, 0)})`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                },
                {
                  id: 'analytical-pt',
                  priority: 1,
                  target: { x: activeX, y: anaY },
                  preferredPlacements:
                    activeBps < 0 ? ['top-right', 'top-left'] : ['bottom-left', 'bottom-right'],
                  lines: [
                    {
                      text: `Analytical ${fmtSignedPct(emp.analyticalPctChange, 2)}`,
                      fill: 'var(--series-secondary)',
                    },
                    {
                      text: `AnaDur ${emp.analyticalDuration.toFixed(2)} yrs (Δs = 0)`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                },
              );
            }

            const curveSamples: CalloutPoint[] = pts
              .filter((_, i) => i % 4 === 0)
              .flatMap((p) => [
                { x: xScale(p.benchmarkShiftBps), y: yScale(p.empiricalPctChange) },
                { x: xScale(p.benchmarkShiftBps), y: yScale(p.analyticalPctChange) },
              ]);

            const callouts = resolveCalloutLayout({
              requests,
              avoidPoints: hasShift
                ? [
                    { x: activeX, y: empY },
                    { x: activeX, y: anaY },
                    { x: zeroX, y: zeroY },
                  ]
                : [{ x: zeroX, y: zeroY }],
              curveSamples,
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
                  numTicks={isCompact ? 4 : 6}
                />
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Zero axes */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={zeroY}
                  y2={zeroY}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />
                <line
                  x1={zeroX}
                  x2={zeroX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />

                {/* Shaded spread-compression wedge between Analytical and Empirical */}
                {wedgePoints.length >= 2 && (
                  <AreaClosed
                    data={wedgePoints}
                    x={(d) => xScale(d.benchmarkShiftBps)}
                    y0={(d) => yScale(d.analyticalPctChange)}
                    y1={(d) => yScale(d.empiricalPctChange)}
                    yScale={yScale}
                    curve={curveMonotoneX}
                    fill={
                      emp.benchmarkSpreadCorr < 0
                        ? 'var(--series-secondary)'
                        : 'var(--semantic-positive)'
                    }
                    fillOpacity={0.16}
                  />
                )}

                {/* Analytical curve (Δs = 0) */}
                <LinePath
                  data={pts}
                  x={(d) => xScale(d.benchmarkShiftBps)}
                  y={(d) => yScale(d.analyticalPctChange)}
                  curve={curveMonotoneX}
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                  strokeDasharray="6,4"
                />

                {/* Empirical curve (Δs = ρ * σ_s/σ_y * Δy) */}
                <LinePath
                  data={pts}
                  x={(d) => xScale(d.benchmarkShiftBps)}
                  y={(d) => yScale(d.empiricalPctChange)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.6}
                />

                {/* Active shock markers */}
                {hasShift && (
                  <g>
                    <line
                      x1={activeX}
                      x2={activeX}
                      y1={0}
                      y2={innerHeight}
                      stroke="var(--border-strong)"
                      strokeDasharray="3,3"
                    />
                    <line
                      x1={activeX}
                      x2={activeX}
                      y1={anaY}
                      y2={empY}
                      stroke="var(--series-secondary)"
                      strokeWidth={2.5}
                    />
                    <circle
                      cx={activeX}
                      cy={anaY}
                      r={4.5}
                      fill="var(--bg-surface)"
                      stroke="var(--series-secondary)"
                      strokeWidth={2}
                    />
                    <circle
                      cx={activeX}
                      cy={empY}
                      r={5.5}
                      fill="var(--accent-primary)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.5}
                    />
                  </g>
                )}

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtSignedPct(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Percentage price change (%ΔPVFull)"
                  labelOffset={44}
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
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtSignedBps(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Benchmark yield shift (Δy)"
                  labelOffset={30}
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
            <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
            Empirical price move (with spread response Δs)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Analytical price move (Δs = 0)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]/20 border border-[var(--series-secondary)]/40" />
            Flight-to-quality compression gap
          </span>
        </div>
      </div>
    );
  }

  // ── Mode 0: Embedded Options (Callable Negative Convexity / Putable Floor) ─
  const emb = computed.embedded;
  const pts = emb.curvePoints;
  const isCallable = emb.optionType === 0;

  const xMin = pts[0]?.benchmarkYield ?? 0.005;
  const xMax = pts[pts.length - 1]?.benchmarkYield ?? 0.11;

  const upYield = Math.min(xMax, emb.anchorYield + emb.upShiftBps / 10000);
  const downYield = Math.max(xMin, emb.anchorYield - emb.upShiftBps / 10000);

  const allY = [
    ...pts.flatMap((p) => [p.straightPrice, p.embeddedPrice]),
    emb.strikePrice,
    emb.upShockedPrice,
    emb.downShockedPrice,
  ];
  const rawMinY = Math.min(...allY);
  const rawMaxY = Math.max(...allY);
  const yPad = Math.max(4, (rawMaxY - rawMinY) * 0.12);
  const yMin = Math.max(40, rawMinY - yPad);
  const yMax = rawMaxY + yPad;

  return (
    <div>
      <PlotFrame
        title={
          isCallable
            ? 'Option-free versus callable bond price-yield curve showing negative convexity and call price cap'
            : 'Option-free versus putable bond price-yield curve showing positive convexity and put price floor'
        }
        height={height}
        margin={{ top: 24, right: 26, bottom: 64, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const anchorX = xScale(emb.anchorYield);
          const anchorY = yScale(emb.embeddedAnchorPrice);
          const strikeY = yScale(emb.strikePrice);
          const upX = xScale(upYield);
          const upY = yScale(emb.upShockedPrice);
          const downX = xScale(downYield);
          const downY = yScale(emb.downShockedPrice);

          const hasInflection =
            isCallable &&
            emb.inflectionYield !== null &&
            emb.inflectionPrice !== null;
          const inflX = hasInflection ? xScale(emb.inflectionYield as number) : 0;
          const inflY = hasInflection ? yScale(emb.inflectionPrice as number) : 0;

          const requests: CalloutRequest[] = [
            {
              id: 'up-shock',
              priority: 3,
              target: { x: upX, y: upY },
              preferredPlacements: ['bottom-right', 'top-right', 'below'],
              lines: [
                {
                  text: `+${emb.upShiftBps.toFixed(0)} bps: ${fmtSignedPct(emb.upChange.totalPctChange, 2)}`,
                  fill: 'var(--semantic-negative)',
                },
                {
                  text: `PV $${emb.upShockedPrice.toFixed(2)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
            },
            {
              id: 'down-shock',
              priority: 3,
              target: { x: downX, y: downY },
              preferredPlacements: ['bottom-left', 'top-left', 'below'],
              lines: [
                {
                  text: `-${emb.upShiftBps.toFixed(0)} bps: ${fmtSignedPct(emb.downChange.totalPctChange, 2)}`,
                  fill: 'var(--semantic-positive)',
                },
                {
                  text: `PV $${emb.downShockedPrice.toFixed(2)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
            },
          ];

          if (hasInflection) {
            requests.push({
              id: 'inflection',
              priority: 2,
              target: { x: inflX, y: inflY },
              preferredPlacements: ['top-right', 'bottom-left', 'above'],
              lines: [
                {
                  text: `Inflection ${((emb.inflectionYield as number) * 100).toFixed(2)}%`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: 'EffCon flips neg -> pos',
                  fill: 'var(--text-secondary)',
                },
              ],
            });
          } else {
            requests.push({
              id: 'anchor-put',
              priority: 2,
              target: { x: anchorX, y: anchorY },
              preferredPlacements: ['top-right', 'above'],
              lines: [
                {
                  text: `PV₀ $${emb.embeddedAnchorPrice.toFixed(2)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Put opt +$${emb.anchorOptionValue.toFixed(2)}`,
                  fill: 'var(--semantic-positive)',
                },
              ],
            });
          }

          const avoidPoints: CalloutPoint[] = [
            { x: anchorX, y: anchorY },
            { x: upX, y: upY },
            { x: downX, y: downY },
          ];
          if (hasInflection) {
            avoidPoints.push({ x: inflX, y: inflY });
          }

          const curveSamples: CalloutPoint[] = pts
            .filter((_, idx) => idx % 5 === 0)
            .flatMap((p) => [
              { x: xScale(p.benchmarkYield), y: yScale(p.embeddedPrice) },
              { x: xScale(p.benchmarkYield), y: yScale(p.straightPrice) },
            ]);

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples,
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
                numTicks={isCompact ? 4 : 6}
              />
              <GridColumns
                scale={xScale}
                height={innerHeight}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Shaded embedded option value gap between straight and embedded curves */}
              <AreaClosed
                data={pts}
                x={(d) => xScale(d.benchmarkYield)}
                y0={(d) => yScale(d.straightPrice)}
                y1={(d) => yScale(d.embeddedPrice)}
                yScale={yScale}
                curve={curveMonotoneX}
                fill={isCallable ? 'var(--series-secondary)' : 'var(--semantic-positive)'}
                fillOpacity={0.14}
              />

              {/* Call price cap or Put price floor horizontal line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={strikeY}
                y2={strikeY}
                stroke="var(--border-strong)"
                strokeDasharray="5,4"
                strokeWidth={1.2}
              />
              <text
                x={innerWidth - 4}
                y={strikeY - 6}
                textAnchor="end"
                fontSize={10.5}
                fontFamily="var(--font-mono)"
                fill="var(--text-secondary)"
              >
                {isCallable
                  ? `Call price $${emb.strikePrice.toFixed(1)}`
                  : `Put price $${emb.strikePrice.toFixed(1)}`}
              </text>

              {/* Callable inflection vertical divider */}
              {hasInflection && (
                <g>
                  <line
                    x1={inflX}
                    x2={inflX}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--text-muted)"
                    strokeOpacity={0.45}
                    strokeDasharray="2,3"
                  />
                  {!isCompact && (
                    <>
                      <text
                        x={Math.max(8, inflX - 8)}
                        y={14}
                        textAnchor="end"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        fill="var(--semantic-negative)"
                      >
                        Negative convexity
                      </text>
                      <text
                        x={Math.min(innerWidth - 8, inflX + 8)}
                        y={14}
                        textAnchor="start"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        fill="var(--semantic-positive)"
                      >
                        Positive convexity
                      </text>
                    </>
                  )}
                </g>
              )}

              {/* Option-free straight bond curve */}
              <LinePath
                data={pts}
                x={(d) => xScale(d.benchmarkYield)}
                y={(d) => yScale(d.straightPrice)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={1.9}
                strokeDasharray="6,4"
              />

              {/* Embedded-option bond curve (hero Prussian ink) */}
              <LinePath
                data={pts}
                x={(d) => xScale(d.benchmarkYield)}
                y={(d) => yScale(d.embeddedPrice)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Symmetric ±|ΔCurve| repricing markers (Equation 3) */}
              <circle
                cx={downX}
                cy={downY}
                r={4.5}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />
              <circle
                cx={upX}
                cy={upY}
                r={4.5}
                fill="var(--semantic-negative)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />

              {/* Inflection point marker */}
              {hasInflection && (
                <rect
                  x={inflX - 4.5}
                  y={inflY - 4.5}
                  width={9}
                  height={9}
                  transform={`rotate(45 ${inflX} ${inflY})`}
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth={2}
                />
              )}

              {/* Anchor point (y0, PV0) */}
              <circle
                cx={anchorX}
                cy={anchorY}
                r={5.5}
                fill="var(--bg-surface)"
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                label="Full bond price (per 100 par)"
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
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Benchmark yield curve level"
                labelOffset={30}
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
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          {isCallable ? 'Callable bond price' : 'Putable bond price'}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Option-free straight bond
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className={
              isCallable
                ? 'inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]/20 border border-[var(--series-secondary)]/40'
                : 'inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]/20 border border-[var(--semantic-positive)]/40'
            }
          />
          {isCallable ? 'Value of embedded call option' : 'Value of embedded put option'}
        </span>
      </div>
    </div>
  );
}
