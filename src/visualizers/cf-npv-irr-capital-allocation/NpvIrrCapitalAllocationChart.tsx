'use client';

import React, { useId, useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { curveMonotoneX } from '@visx/curve';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  NpvIrrCapitalAllocationOutput,
  NpvIrrCapitalAllocationParams,
  NpvProfilePoint,
} from '@/math/corporate-finance/npv-irr-capital-allocation';

function fmtMoney(value: number, precision = 2): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }
  return `${sign}$${abs.toFixed(precision)}`;
}

function fmtSignedMoney(value: number, precision = 2): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '+';
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }
  return `${sign}$${abs.toFixed(precision)}`;
}

function fmtPct(rate: number, precision = 1): string {
  if (!Number.isFinite(rate)) return '—';
  return `${(rate * 100).toFixed(precision)}%`;
}

function fmtPeriod(t: number): string {
  if (!Number.isFinite(t)) return '0';
  return Math.abs(t - Math.round(t)) < 1e-6
    ? `t=${Math.round(t)}`
    : `t=${Number(t.toFixed(2))}`;
}

export function NpvIrrCapitalAllocationChart({
  computed,
  height = 400,
}: VisualizerChartProps<
  NpvIrrCapitalAllocationParams,
  NpvIrrCapitalAllocationOutput
>) {
  const clipId = useId().replace(/:/g, '');
  const isMultiIrr = computed.scenarioMode === 1;
  const isMutuallyExclusive = computed.scenarioMode === 2;
  const hasDelayGhost = computed.delayShift > 1e-6;

  const { yDomainMin, yDomainMax, isFloorClipped } = useMemo(() => {
    const samples: number[] = [0, computed.npv];
    if (hasDelayGhost) samples.push(computed.unshiftedNpv);
    if (computed.npvB !== null) samples.push(computed.npvB);

    for (const pt of computed.curvePoints) {
      if (Number.isFinite(pt.npvA)) samples.push(pt.npvA);
      if (hasDelayGhost && Number.isFinite(pt.npvUnshifted)) {
        samples.push(pt.npvUnshifted);
      }
      if (pt.npvB !== null && Number.isFinite(pt.npvB)) {
        samples.push(pt.npvB);
      }
    }

    let rawMin = Math.min(...samples);
    let rawMax = Math.max(...samples);

    // Keep multi-IRR positive arch prominent when left-side NPV plunges deeply negative
    let floorClipped = false;
    if (isMultiIrr && rawMax > 0) {
      const floorLimit = -Math.max(rawMax * 4.2, 160);
      if (rawMin < floorLimit) {
        rawMin = floorLimit;
        floorClipped = true;
      }
    }

    if (Math.abs(rawMax - rawMin) < 1e-3) {
      rawMin -= 20;
      rawMax += 20;
    }

    const span = rawMax - rawMin;
    const padTop = Math.max(span * 0.14, rawMax > 0 ? rawMax * 0.15 : 8);
    const padBottom = Math.max(span * 0.12, 8);

    return {
      yDomainMin: rawMin - padBottom,
      yDomainMax: rawMax + padTop,
      isFloorClipped: floorClipped,
    };
  }, [computed, hasDelayGhost, isMultiIrr]);

  const positiveArchPoints = useMemo(() => {
    if (!isMultiIrr || computed.positiveIrrs.length < 2) return [];
    const lo = computed.positiveIrrs[0];
    const hi = computed.positiveIrrs[1];
    if (lo === undefined || hi === undefined) return [];
    return computed.curvePoints.filter(
      (pt) => pt.r >= lo - 1e-6 && pt.r <= hi + 1e-6 && pt.npvA >= -1e-6,
    );
  }, [computed.curvePoints, computed.positiveIrrs, isMultiIrr]);

  const maxAbsCf = useMemo(() => {
    return Math.max(
      1,
      ...computed.periodRows.map((row) => Math.abs(row.afterTaxCf)),
    );
  }, [computed.periodRows]);

  const visibleIrrsA = useMemo(() => {
    return computed.positiveIrrs.filter(
      (r) =>
        r >= computed.curveDomainMin - 1e-6 &&
        r <= computed.curveDomainMax + 1e-6,
    );
  }, [computed.positiveIrrs, computed.curveDomainMin, computed.curveDomainMax]);

  const visibleIrrB = useMemo(() => {
    if (
      !isMutuallyExclusive ||
      computed.primaryIrrB === null ||
      computed.primaryIrrB < computed.curveDomainMin - 1e-6 ||
      computed.primaryIrrB > computed.curveDomainMax + 1e-6
    ) {
      return null;
    }
    return computed.primaryIrrB;
  }, [
    isMutuallyExclusive,
    computed.primaryIrrB,
    computed.curveDomainMin,
    computed.curveDomainMax,
  ]);

  const chartTitle = isMutuallyExclusive
    ? 'Mutually exclusive Project A and Project B NPV profiles with crossover rate and conflict zone'
    : isMultiIrr
      ? 'Unconventional project NPV profile showing multiple internal rates of return'
      : 'Project NPV profile across discount rates with hurdle line and IRR root';

  return (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-1.5 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {computed.modeLabel}: NPV(r) profile
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {isMutuallyExclusive && computed.primaryCrossoverRate !== null
              ? `Crossover r* = ${fmtPct(computed.primaryCrossoverRate, 2)} · Hurdle r = ${fmtPct(computed.discountRate, 1)}`
              : isMultiIrr &&
                  computed.positiveIrrs[0] !== undefined &&
                  computed.positiveIrrs[1] !== undefined
                ? `Accept arch: (${fmtPct(computed.positiveIrrs[0], 0)}, ${fmtPct(computed.positiveIrrs[1], 0)}) · Hurdle r = ${fmtPct(computed.discountRate, 1)}`
                : `Hurdle r = ${fmtPct(computed.discountRate, 1)} · ${computed.decision === 'accept' ? 'Accept (NPV ≥ 0)' : 'Reject (NPV < 0)'}`}
          </span>
        </div>

        <PlotFrame
          title={chartTitle}
          height={height <= 260 ? Math.max(185, height - 16) : Math.max(330, height - 20)}
          minHeight={185}
          margin={{ top: 20, right: 24, bottom: 50, left: 66 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [computed.curveDomainMin, computed.curveDomainMax],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [yDomainMin, yDomainMax],
              range: [innerHeight, 0],
            });

            const yZero = Math.min(innerHeight, Math.max(0, yScale(0)));
            const hurdleX = xScale(computed.discountRate);
            const activeY = Math.min(innerHeight, Math.max(0, yScale(computed.npv)));
            const unshiftedY = Math.min(
              innerHeight,
              Math.max(0, yScale(computed.unshiftedNpv)),
            );
            const activeBY =
              computed.npvB !== null
                ? Math.min(innerHeight, Math.max(0, yScale(computed.npvB)))
                : null;

            const crossoverPt =
              isMutuallyExclusive &&
              computed.primaryCrossoverRate !== null &&
              computed.crossoverNpv !== null &&
              computed.primaryCrossoverRate >= computed.curveDomainMin &&
              computed.primaryCrossoverRate <= computed.curveDomainMax
                ? {
                    x: xScale(computed.primaryCrossoverRate),
                    y: Math.min(
                      innerHeight,
                      Math.max(0, yScale(computed.crossoverNpv)),
                    ),
                  }
                : null;

            const conflictBox =
              isMutuallyExclusive && computed.conflictRange
                ? {
                    x: xScale(
                      Math.max(
                        computed.curveDomainMin,
                        computed.conflictRange.minRate,
                      ),
                    ),
                    xEnd: xScale(
                      Math.min(
                        computed.curveDomainMax,
                        computed.conflictRange.maxRate,
                      ),
                    ),
                  }
                : null;

            // Build collision-free callout requests
            const calloutRequests: CalloutRequest[] = [];
            const avoidPoints: CalloutPoint[] = [{ x: hurdleX, y: activeY }];

            if (isMutuallyExclusive && computed.npvB !== null) {
              calloutRequests.push({
                id: 'hurdle-compare',
                target: { x: hurdleX, y: activeY },
                lines: [
                  {
                    text: `r = ${fmtPct(computed.discountRate, 1)} · A: ${fmtSignedMoney(computed.npv)}`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text: `B: ${fmtSignedMoney(computed.npvB)} · Pick ${computed.preferredProject === 'neither' ? 'None' : computed.preferredProject}`,
                    fill: 'var(--series-secondary)',
                  },
                ],
                preferredPlacements: ['top-right', 'above', 'top-left', 'bottom-right'],
                priority: 10,
                stroke: 'var(--accent-primary)',
              });
              if (activeBY !== null) {
                avoidPoints.push({ x: hurdleX, y: activeBY });
              }
            } else {
              const lines = [
                {
                  text: `r = ${fmtPct(computed.discountRate, 1)} · ${computed.usesFractionalTiming ? 'XNPV' : 'NPV'} ${fmtSignedMoney(computed.npv)}`,
                  fill:
                    computed.decision === 'accept'
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)',
                },
              ];
              if (hasDelayGhost) {
                lines.push({
                  text: `Unshifted ${fmtSignedMoney(computed.unshiftedNpv)} (Δ ${fmtSignedMoney(computed.npvDeltaFromDelay)})`,
                  fill: 'var(--text-secondary)',
                });
              }
              calloutRequests.push({
                id: 'hurdle-npv',
                target: { x: hurdleX, y: activeY },
                lines,
                preferredPlacements: ['top-right', 'above', 'top-left', 'bottom-left'],
                priority: 10,
                stroke:
                  computed.decision === 'accept'
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)',
              });
            }

            if (crossoverPt && computed.primaryCrossoverRate !== null && computed.crossoverNpv !== null) {
              avoidPoints.push(crossoverPt);
              calloutRequests.push({
                id: 'crossover-point',
                target: crossoverPt,
                lines: [
                  {
                    text: `Crossover r* = ${fmtPct(computed.primaryCrossoverRate, 2)}`,
                    fill: 'var(--text-primary)',
                  },
                  {
                    text: `NPV_A = NPV_B = ${fmtMoney(computed.crossoverNpv)}`,
                    fill: 'var(--series-secondary)',
                  },
                ],
                preferredPlacements: ['top-right', 'below', 'right', 'above'],
                priority: 9,
                stroke: 'var(--series-secondary)',
              });
            }

            visibleIrrsA.forEach((irr, idx) => {
              const pt = { x: xScale(irr), y: yZero };
              avoidPoints.push(pt);
              const labelPrefix =
                visibleIrrsA.length > 1
                  ? `IRR${idx + 1}`
                  : computed.usesFractionalTiming
                    ? 'XIRR'
                    : isMutuallyExclusive
                      ? 'IRR_A'
                      : 'IRR';
              calloutRequests.push({
                id: `irr-a-${idx}`,
                target: pt,
                lines: [
                  {
                    text: `${labelPrefix} = ${fmtPct(irr, visibleIrrsA.length > 1 ? 0 : 2)}`,
                    fill: 'var(--accent-primary)',
                  },
                ],
                preferredPlacements:
                  idx === 0
                    ? ['below', 'bottom-left', 'top-left', 'above']
                    : ['below', 'bottom-right', 'top-right', 'above'],
                priority: 8 - idx,
                stroke: 'var(--accent-primary)',
              });
            });

            if (visibleIrrB !== null) {
              const ptB = { x: xScale(visibleIrrB), y: yZero };
              avoidPoints.push(ptB);
              calloutRequests.push({
                id: 'irr-b',
                target: ptB,
                lines: [
                  {
                    text: `IRR_B = ${fmtPct(visibleIrrB, 2)}`,
                    fill: 'var(--series-secondary)',
                  },
                ],
                preferredPlacements: ['below', 'bottom-left', 'above', 'top-left'],
                priority: 7,
                stroke: 'var(--series-secondary)',
              });
            }

            const curveSamples: CalloutPoint[] = [];
            for (let i = 0; i < computed.curvePoints.length; i += 6) {
              const pt = computed.curvePoints[i];
              if (!pt) continue;
              curveSamples.push({ x: xScale(pt.r), y: yScale(pt.npvA) });
              if (pt.npvB !== null) {
                curveSamples.push({ x: xScale(pt.r), y: yScale(pt.npvB) });
              }
            }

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
                <defs>
                  <clipPath id={clipId}>
                    <rect x={0} y={0} width={innerWidth} height={innerHeight} />
                  </clipPath>
                </defs>

                {/* Accept (NPV >= 0) and Reject (NPV < 0) horizontal regions */}
                <rect
                  x={0}
                  y={0}
                  width={innerWidth}
                  height={yZero}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.05}
                />
                <rect
                  x={0}
                  y={yZero}
                  width={innerWidth}
                  height={Math.max(0, innerHeight - yZero)}
                  fill="var(--semantic-negative)"
                  fillOpacity={0.045}
                />

                {/* Mutually exclusive NPV-IRR conflict zone band */}
                {conflictBox && conflictBox.xEnd > conflictBox.x + 2 && (
                  <g clipPath={`url(#${clipId})`}>
                    <rect
                      x={conflictBox.x}
                      y={0}
                      width={conflictBox.xEnd - conflictBox.x}
                      height={innerHeight}
                      fill="var(--series-secondary)"
                      fillOpacity={0.09}
                    />
                    {!isCompact && conflictBox.xEnd - conflictBox.x > 84 && (
                      <text
                        x={conflictBox.x + (conflictBox.xEnd - conflictBox.x) / 2}
                        y={15}
                        textAnchor="middle"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--series-secondary)"
                      >
                        NPV–IRR conflict zone
                      </text>
                    )}
                  </g>
                )}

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

                {/* NPV = 0 decision axis */}
                <line
                  x1={0}
                  y1={yZero}
                  x2={innerWidth}
                  y2={yZero}
                  stroke="var(--border-strong)"
                  strokeWidth={1.35}
                />

                {/* Quiet region watermarks */}
                {!isCompact && yZero > 24 && (
                  <text
                    x={innerWidth - 6}
                    y={Math.max(14, yZero - 8)}
                    textAnchor="end"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--semantic-positive)"
                  >
                    Accept (NPV ≥ 0)
                  </text>
                )}
                {!isCompact && innerHeight - yZero > 24 && (
                  <text
                    x={innerWidth - 6}
                    y={Math.min(innerHeight - 6, yZero + 15)}
                    textAnchor="end"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--semantic-negative)"
                  >
                    Reject (NPV &lt; 0)
                  </text>
                )}

                {/* Clipped curves & multi-IRR positive arch */}
                <g clipPath={`url(#${clipId})`}>
                  {positiveArchPoints.length >= 2 && (
                    <AreaClosed<NpvProfilePoint>
                      data={positiveArchPoints}
                      x={(d) => xScale(d.r)}
                      y={(d) => yScale(d.npvA)}
                      yScale={scaleLinear({
                        domain: [yDomainMin, yDomainMax],
                        range: [innerHeight, 0],
                      })}
                      y0={yZero}
                      curve={curveMonotoneX}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.14}
                    />
                  )}

                  {/* Dashed unshifted ghost curve when delayShift > 0 */}
                  {hasDelayGhost && (
                    <LinePath<NpvProfilePoint>
                      data={computed.curvePoints}
                      x={(d) => xScale(d.r)}
                      y={(d) => yScale(d.npvUnshifted)}
                      curve={curveMonotoneX}
                      stroke="var(--text-muted)"
                      strokeWidth={1.6}
                      strokeDasharray="5,4"
                    />
                  )}

                  {/* Companion Project B NPV(r) curve in Mode 2 */}
                  {isMutuallyExclusive && (
                    <LinePath<NpvProfilePoint>
                      data={computed.curvePoints.filter((d) => d.npvB !== null)}
                      x={(d) => xScale(d.r)}
                      y={(d) => yScale(d.npvB ?? 0)}
                      curve={curveMonotoneX}
                      stroke="var(--series-secondary)"
                      strokeWidth={2.2}
                    />
                  )}

                  {/* Primary Project A NPV(r) profile */}
                  <LinePath<NpvProfilePoint>
                    data={computed.curvePoints}
                    x={(d) => xScale(d.r)}
                    y={(d) => yScale(d.npvA)}
                    curve={curveMonotoneX}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.4}
                  />
                </g>

                {/* Vertical hurdle rate marker line */}
                <line
                  x1={hurdleX}
                  y1={0}
                  x2={hurdleX}
                  y2={innerHeight}
                  stroke="var(--accent-primary)"
                  strokeWidth={1.3}
                  strokeDasharray="4,3"
                  strokeOpacity={0.75}
                />

                {/* Vertical NPV drop stem from zero axis to current NPV */}
                <line
                  x1={hurdleX}
                  y1={yZero}
                  x2={hurdleX}
                  y2={activeY}
                  stroke={
                    computed.decision === 'accept'
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)'
                  }
                  strokeWidth={2.2}
                />

                {/* Delay erosion vertical connector */}
                {hasDelayGhost && (
                  <>
                    <line
                      x1={hurdleX}
                      y1={unshiftedY}
                      x2={hurdleX}
                      y2={activeY}
                      stroke="var(--series-secondary)"
                      strokeWidth={1.5}
                      strokeDasharray="2,2"
                    />
                    <circle
                      cx={hurdleX}
                      cy={unshiftedY}
                      r={4}
                      fill="var(--bg-surface)"
                      stroke="var(--text-muted)"
                      strokeWidth={1.6}
                    />
                  </>
                )}

                {/* Pinned IRR dot(s) for Project A */}
                {visibleIrrsA.map((irr, idx) => (
                  <circle
                    key={`irr-dot-${idx}`}
                    cx={xScale(irr)}
                    cy={yZero}
                    r={5}
                    fill="var(--bg-surface)"
                    stroke="var(--accent-primary)"
                    strokeWidth={2.2}
                  />
                ))}

                {/* Pinned IRR dot for Project B */}
                {visibleIrrB !== null && (
                  <circle
                    cx={xScale(visibleIrrB)}
                    cy={yZero}
                    r={4.5}
                    fill="var(--bg-surface)"
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                )}

                {/* Pinned Crossover marker in Mode 2 */}
                {crossoverPt && (
                  <>
                    <line
                      x1={crossoverPt.x}
                      y1={crossoverPt.y}
                      x2={crossoverPt.x}
                      y2={innerHeight}
                      stroke="var(--series-secondary)"
                      strokeWidth={1.1}
                      strokeDasharray="3,3"
                      strokeOpacity={0.8}
                    />
                    <circle
                      cx={crossoverPt.x}
                      cy={crossoverPt.y}
                      r={5.5}
                      fill="var(--series-secondary)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.8}
                    />
                  </>
                )}

                {/* Project B hurdle marker dot */}
                {isMutuallyExclusive && activeBY !== null && (
                  <circle
                    cx={hurdleX}
                    cy={activeBY}
                    r={5}
                    fill="var(--series-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.6}
                  />
                )}

                {/* Active Project A hurdle marker dot */}
                <circle
                  cx={hurdleX}
                  cy={activeY}
                  r={5.8}
                  fill={
                    computed.decision === 'accept'
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)'
                  }
                  stroke="var(--bg-surface)"
                  strokeWidth={1.8}
                />

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtMoney(Number(v), 0)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Net present value (NPV)"
                  labelOffset={50}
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
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Discount rate / required return (r)"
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

        {/* Quiet inline legend matching plot strokes/fills */}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-2 pt-2 text-[11px] text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-4"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />
              {isMutuallyExclusive ? 'Project A NPV(r)' : 'Project NPV(r)'}
            </span>
            {isMutuallyExclusive && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-4"
                  style={{ backgroundColor: 'var(--series-secondary)' }}
                />
                Project B NPV(r)
              </span>
            )}
            {hasDelayGhost && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-4 border-t-2 border-dashed"
                  style={{ borderColor: 'var(--text-muted)' }}
                />
                Unshifted ghost (Δt = 0)
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full border-2 bg-[var(--bg-surface)]"
                style={{ borderColor: 'var(--accent-primary)' }}
              />
              {visibleIrrsA.length > 1 ? 'IRR roots' : computed.usesFractionalTiming ? 'XIRR root' : 'IRR root'}
            </span>
            {isMutuallyExclusive && computed.conflictRange && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-3 rounded-[2px]"
                  style={{
                    backgroundColor: 'var(--series-secondary)',
                    opacity: 0.25,
                  }}
                />
                Conflict zone
              </span>
            )}
          </div>
          {isFloorClipped && (
            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
              Y-axis focused near accept arch
            </span>
          )}
        </div>
      </div>

      {/* Compact cash-flow timeline bar & period PV strip */}
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[var(--text-primary)]">
              Cash-flow schedule and discounted period PVs
            </span>
            <span
              className={`rounded-[4px] border px-1.5 py-0.5 font-mono-num text-[10px] font-medium ${
                computed.isUnconventional
                  ? 'border-[var(--series-secondary)] bg-[var(--series-secondary-soft)] text-[var(--series-secondary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {computed.signChanges}{' '}
              {computed.signChanges === 1 ? 'sign change' : 'sign changes'}
              {computed.isUnconventional ? ' · Multiple-IRR risk' : ' · Conventional'}
            </span>
          </div>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {computed.taxRate > 1e-6
              ? `After-tax (1 − ${(computed.taxRate * 100).toFixed(0)}%) · `
              : ''}
            Sum PV = {fmtSignedMoney(computed.npv)}
          </span>
        </div>

        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${Math.min(computed.periodRows.length, 7)}, minmax(0, 1fr))`,
          }}
        >
          {computed.periodRows.map((row, idx) => {
            const isPositive = row.afterTaxCf >= 0;
            const barWidthPct = Math.max(
              4,
              Math.min(100, (Math.abs(row.afterTaxCf) / maxAbsCf) * 100),
            );
            return (
              <div
                key={`${row.t}-${idx}`}
                className="flex flex-col justify-between rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5"
              >
                <div className="flex items-center justify-between gap-1 font-mono-num text-[10px] text-[var(--text-muted)]">
                  <span>{fmtPeriod(row.t)}</span>
                  {row.isSignFlip && (
                    <span
                      title="Cash flow sign reversal"
                      className="rounded-[3px] bg-[var(--series-secondary-soft)] px-1 text-[9px] font-medium text-[var(--series-secondary)]"
                    >
                      flip
                    </span>
                  )}
                </div>

                <div
                  className={`mt-1 font-mono-num text-[12px] font-semibold ${
                    row.afterTaxCf === 0
                      ? 'text-[var(--text-muted)]'
                      : isPositive
                        ? 'text-[var(--semantic-positive)]'
                        : 'text-[var(--semantic-negative)]'
                  }`}
                >
                  {row.afterTaxCf === 0
                    ? '$0'
                    : fmtSignedMoney(
                        row.afterTaxCf,
                        Math.abs(row.afterTaxCf - Math.round(row.afterTaxCf)) < 0.05
                          ? 0
                          : 1,
                      )}
                </div>

                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-[3px] bg-[var(--bg-raised)]">
                  {Math.abs(row.afterTaxCf) > 1e-9 && (
                    <div
                      className="h-full rounded-[3px]"
                      style={{
                        width: `${barWidthPct}%`,
                        backgroundColor: isPositive
                          ? 'var(--semantic-positive)'
                          : 'var(--semantic-negative)',
                      }}
                    />
                  )}
                </div>

                <div className="mt-1 font-mono-num text-[10px] text-[var(--text-secondary)]">
                  PV {fmtMoney(row.pv, Math.abs(row.pv) >= 100 ? 0 : 2)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
