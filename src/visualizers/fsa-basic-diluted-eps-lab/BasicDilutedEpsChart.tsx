'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Area, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutBox,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  computeBasicDilutedEpsGrid,
  type BasicDilutedEpsOutput,
  type BasicDilutedEpsParams,
} from '@/math/fsa/basic-diluted-eps-lab';

function formatEps(value: number): string {
  if (!Number.isFinite(value)) return '$0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toFixed(2)}`;
}

function formatSharesAxis(value: number): string {
  if (Math.abs(value) >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (Math.abs(value) >= 1000) return `${Math.round(value / 1000)}k`;
  return `${Math.round(value)}`;
}

export function BasicDilutedEpsChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<BasicDilutedEpsParams, BasicDilutedEpsOutput>) {
  const heatmapGrid = useMemo(() => computeBasicDilutedEpsGrid(params, 26), [params]);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Average market price (P_avg, pre-split $) · Click any cell to update (P_avg, X)"
        yLabel="Option exercise price (X, pre-split $)"
        formatX={(x) => `$${x.toFixed(0)}`}
        formatY={(y) => `$${y.toFixed(0)}`}
        formatValue={(v) => `${v.toFixed(0)} bps`}
        formatLegendValue={(v) => `${v.toFixed(0)}`}
        xShortLabel="P_avg"
        yShortLabel="X"
        valuePrefix="Drag "
        currentX={params.avgMarketPrice}
        currentY={params.exercisePrice}
        undefinedLabel="Loss guard"
        footnote={
          params.securityMode === 3
            ? 'Combined EPS dilution drag in bps (options + dilutive convertibles); options add zero drag where P_avg <= X'
            : 'Options dilution drag in bps relative to Basic EPS; below the P_avg = X diagonal options are OTM (0 bps)'
        }
        ariaLabel="EPS dilution drag sensitivity heatmap across average market price and option exercise price"
        height={height}
        onSelectPoint={(nextPrice, nextStrike) => {
          onChangeParams({
            avgMarketPrice: Math.min(200, Math.max(5, Math.round(nextPrice))),
            exercisePrice: Math.min(150, Math.max(5, Math.round(nextStrike))),
          });
        }}
      />
    );
  }

  const plotHeight = Math.max(290, height - 96);
  const statusSummary = computed.isNetLossGuardActive
    ? 'Net-loss guard active: all potential shares antidilutive'
    : computed.hasAntidilutiveExclusion
      ? `Antidilution ceiling applied: tentative ${formatEps(computed.tentativeDilutedEps)} capped`
      : computed.securityMode === 0 && !computed.optionsAreItm
        ? 'Options out of the money: 0 incremental shares'
        : `Dilution drag: -${formatEps(computed.dilutionDollars)} (${computed.dilutionBps.toFixed(0)} bps)`;

  // Mode 3: Sequential Waterfall Chart
  if (computed.securityMode === 3) {
    const steps = computed.waterfallSteps;
    const allVals = steps.flatMap((s) => [s.startEps, s.endEps, 0]);
    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const pad = Math.max(0.2, (rawMax - rawMin) * 0.22);
    const yMin = rawMin < 0 ? rawMin - pad : 0;
    const yMax = rawMax + pad;

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {computed.modeLabel} · Ranked by incremental EPS
          </span>
          <span
            className={`font-mono-num text-[11px] ${
              computed.hasAntidilutiveExclusion || computed.isNetLossGuardActive
                ? 'font-medium text-[var(--series-secondary)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {statusSummary}
          </span>
        </div>

        <PlotFrame
          title="Sequential diluted EPS waterfall ranked from lowest to highest incremental EPS"
          height={plotHeight}
          minHeight={260}
          margin={{ top: 26, right: 24, bottom: 56, left: 62 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleBand<string>({
              domain: steps.map((s) => s.id),
              range: [0, innerWidth],
              padding: 0.28,
            });
            const yScale = scaleLinear<number>({
              domain: [yMin, yMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const bandwidth = xScale.bandwidth();
            const yZero = yScale(0);
            const avoidBoxes: CalloutBox[] = [];
            const requests: CalloutRequest[] = [];

            steps.forEach((step, idx) => {
              const x = xScale(step.id) ?? 0;
              const topVal = step.isExcluded
                ? step.startEps
                : Math.max(step.startEps, step.endEps);
              const botVal = step.isExcluded
                ? step.startEps
                : Math.min(step.startEps, step.endEps);
              const yTop = yScale(topVal);
              const yBot = yScale(botVal);
              const barH = Math.max(step.isExcluded ? 2 : 3, yBot - yTop);
              avoidBoxes.push({ x, y: yTop, width: bandwidth, height: barH });

              if (!isCompact && step.kind === 'security') {
                const incText =
                  step.incrementalEps !== null
                    ? `Inc ${formatEps(step.incrementalEps)}`
                    : step.status === 'otm'
                      ? 'OTM'
                      : 'Excluded';
                requests.push({
                  id: `wf-${step.id}`,
                  target: { x: x + bandwidth / 2, y: yTop },
                  lines: [
                    {
                      text: step.isExcluded
                        ? `Excluded (${incText})`
                        : `${formatEps(step.deltaEps)} (${incText})`,
                      fill: step.isExcluded
                        ? 'var(--series-secondary)'
                        : 'var(--accent-primary)',
                    },
                  ],
                  preferredPlacements: idx % 2 === 0 ? ['above', 'below'] : ['below', 'above'],
                  priority: step.isExcluded ? 9 : 7,
                  fontSize: 10,
                  lineHeight: 13,
                  padX: 6,
                  padY: 4,
                  gapX: 8,
                  gapY: 10,
                  stroke: step.isExcluded ? 'var(--series-secondary)' : 'var(--border-strong)',
                });
              }
            });

            const callouts = resolveCalloutLayout({
              requests,
              avoidBoxes,
              innerWidth,
              innerHeight,
              edgePad: 4,
              boxMargin: 6,
            });

            return (
              <Group left={margin.left} top={margin.top}>
                <defs>
                  <pattern
                    id="eps-excluded-hatch"
                    width={6}
                    height={6}
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <line
                      x1={0}
                      y1={0}
                      x2={0}
                      y2={6}
                      stroke="var(--series-secondary)"
                      strokeWidth={1.5}
                      strokeOpacity={0.5}
                    />
                  </pattern>
                </defs>

                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Basic EPS ceiling reference line */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yScale(computed.basicEps)}
                  y2={yScale(computed.basicEps)}
                  stroke="var(--text-muted)"
                  strokeWidth={1.2}
                  strokeDasharray="5,4"
                />

                {/* Zero baseline */}
                {yMin < 0 && (
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yZero}
                    y2={yZero}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                  />
                )}

                {/* Connector lines between sequential steps */}
                {steps.slice(0, -1).map((step, i) => {
                  const next = steps[i + 1]!;
                  const x1 = (xScale(step.id) ?? 0) + bandwidth;
                  const x2 = xScale(next.id) ?? 0;
                  const yConn = yScale(step.endEps);
                  return (
                    <line
                      key={`conn-${step.id}`}
                      x1={x1}
                      x2={x2}
                      y1={yConn}
                      y2={yConn}
                      stroke="var(--border-strong)"
                      strokeWidth={1}
                      strokeDasharray="2,2"
                    />
                  );
                })}

                {/* Bars */}
                {steps.map((step) => {
                  const x = xScale(step.id) ?? 0;
                  const isEndpoint = step.kind === 'base' || step.kind === 'total';
                  if (step.isExcluded) {
                    const yRef = yScale(step.startEps);
                    return (
                      <g key={step.id}>
                        <rect
                          x={x}
                          y={yRef - 10}
                          width={bandwidth}
                          height={10}
                          rx={2}
                          fill="url(#eps-excluded-hatch)"
                          stroke="var(--series-secondary)"
                          strokeWidth={1.2}
                          strokeDasharray="3,2"
                        />
                        <text
                          x={x + bandwidth / 2}
                          y={yRef - 15}
                          textAnchor="middle"
                          fontSize={10}
                          fontFamily="var(--font-mono)"
                          fill="var(--series-secondary)"
                        >
                          Cap
                        </text>
                      </g>
                    );
                  }

                  const yTop = yScale(Math.max(step.startEps, step.endEps));
                  const yBot = yScale(Math.min(step.startEps, step.endEps));
                  const barH = Math.max(3, yBot - yTop);
                  const fill =
                    step.kind === 'base'
                      ? 'var(--text-muted)'
                      : step.kind === 'total'
                        ? 'var(--accent-primary)'
                        : 'var(--semantic-negative)';
                  const fillOpacity = isEndpoint ? 0.9 : 0.78;

                  return (
                    <g key={step.id}>
                      <Bar
                        x={x}
                        y={yTop}
                        width={bandwidth}
                        height={barH}
                        rx={3}
                        fill={fill}
                        fillOpacity={fillOpacity}
                        stroke={fill}
                        strokeWidth={1}
                      />
                      {isEndpoint && (
                        <text
                          x={x + bandwidth / 2}
                          y={step.endEps >= 0 ? yTop - 7 : yBot + 14}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={600}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-primary)"
                        >
                          {formatEps(step.endEps)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => formatEps(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="EPS ($ per share)"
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
                  scale={xScale}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(id) => steps.find((s) => s.id === id)?.label ?? id}
                  tickLabelProps={() => ({
                    fill: 'var(--text-secondary)',
                    fontSize: isCompact ? 10 : 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  })}
                  label="Sequential dilution ranking step"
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

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--text-muted)]" />
            Basic EPS
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-negative)] opacity-80" />
            Dilutive step
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-dashed border-[var(--series-secondary)] bg-transparent" />
            Excluded (antidilutive / OTM)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]" />
            Reported Diluted EPS
          </span>
        </div>
      </div>
    );
  }

  // Modes 0, 1, 2: Continuous EPS Curve (Basic vs Tentative vs Reported Diluted)
  const curve = computed.curvePoints;
  const allCurveYs = curve.flatMap((pt) => [
    pt.basicEps,
    pt.tentativeEps,
    pt.reportedEps,
    computed.securityMode === 0 ? computed.optionAsymptoteEps : pt.reportedEps,
  ]);
  const rawMinY = Math.min(...allCurveYs);
  const rawMaxY = Math.max(...allCurveYs);
  const spanY = Math.max(0.15, rawMaxY - rawMinY);
  const yMin = rawMinY - spanY * 0.25;
  const yMax = rawMaxY + spanY * 0.28;

  const activeX =
    computed.securityMode === 0
      ? computed.effectiveAvgMarketPrice
      : computed.securityMode === 1
        ? computed.convPrefNewShares
        : computed.convDebtNewSharesEffective;
  const kinkX =
    computed.securityMode === 0
      ? computed.effectiveExercisePrice
      : computed.breakevenConversionShares;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.modeLabel}
          {computed.splitFactor > 1 ? ` · ${computed.splitFactor}:1 split adjusted` : ''}
        </span>
        <span
          className={`font-mono-num text-[11px] ${
            computed.hasAntidilutiveExclusion || computed.isNetLossGuardActive
              ? 'font-medium text-[var(--series-secondary)]'
              : 'text-[var(--text-muted)]'
          }`}
        >
          {statusSummary}
        </span>
      </div>

      <PlotFrame
        title="Basic, tentative diluted, and reported diluted EPS curve with antidilution ceiling"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 22, right: 26, bottom: 52, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [computed.curveXMin, computed.curveXMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xActive = xScale(Math.min(computed.curveXMax, Math.max(computed.curveXMin, activeX)));
          const yBasic = yScale(computed.basicEps);
          const yReported = yScale(computed.reportedDilutedEps);
          const yTentative = yScale(computed.tentativeDilutedEps);
          const xKink = kinkX !== null ? xScale(kinkX) : null;

          // Shade OTM zone (mode 0) or Antidilutive zone (modes 1 & 2)
          const hasLeftShieldZone =
            xKink !== null && xKink > 0 && !computed.isNetLossGuardActive;
          const shieldWidth = hasLeftShieldZone ? Math.min(innerWidth, xKink) : 0;

          const curveSamples: CalloutPoint[] = curve
            .filter((_, idx) => idx % 3 === 0)
            .map((pt) => ({ x: xScale(pt.x), y: yScale(pt.reportedEps) }));

          const avoidPoints: CalloutPoint[] = [
            { x: xActive, y: yReported },
            { x: xActive, y: yTentative },
          ];
          if (xKink !== null && xKink >= 0 && xKink <= innerWidth) {
            avoidPoints.push({ x: xKink, y: yBasic });
          }

          const requests: CalloutRequest[] = [
            {
              id: 'active-point',
              target: { x: xActive, y: yReported },
              lines: [
                {
                  text: `Reported: ${formatEps(computed.reportedDilutedEps)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: computed.hasAntidilutiveExclusion
                    ? `Tentative ${formatEps(computed.tentativeDilutedEps)} > Basic`
                    : `Basic ${formatEps(computed.basicEps)}`,
                  fill: computed.hasAntidilutiveExclusion
                    ? 'var(--series-secondary)'
                    : 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-right', 'top-right', 'bottom-left', 'top-left'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              gapX: 12,
              gapY: 12,
              stroke: 'var(--accent-primary)',
            },
          ];

          if (xKink !== null && xKink >= 0 && xKink <= innerWidth && !computed.isNetLossGuardActive) {
            requests.push({
              id: 'kink-point',
              target: { x: xKink, y: yBasic },
              lines: [
                {
                  text:
                    computed.securityMode === 0
                      ? `Strike X = ${formatEps(computed.effectiveExercisePrice)}`
                      : `Breakeven ${formatSharesAxis(kinkX ?? 0)} sh.`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'above', 'top-right'],
              priority: 8,
              fontSize: 10,
              lineHeight: 13,
              padX: 7,
              padY: 4,
              gapX: 10,
              gapY: 10,
              stroke: 'var(--series-secondary)',
            });
          }

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
            boxMargin: 8,
            edgePad: 6,
          });

          const antidilutivePoints = curve.filter((pt) => pt.isAntidilutive);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Shaded OTM / Antidilutive zone */}
              {hasLeftShieldZone && shieldWidth > 0 && (
                <rect
                  x={0}
                  y={0}
                  width={shieldWidth}
                  height={innerHeight}
                  fill="var(--series-secondary)"
                  fillOpacity={0.045}
                />
              )}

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
                numTicks={isCompact ? 4 : 6}
              />

              {/* Zone corner label */}
              {!isCompact && hasLeftShieldZone && shieldWidth > 72 && (
                <text
                  x={8}
                  y={15}
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                  fillOpacity={0.9}
                >
                  {computed.securityMode === 0 ? 'OTM (0 dilution)' : 'Antidilutive zone'}
                </text>
              )}
              {!isCompact && hasLeftShieldZone && innerWidth - shieldWidth > 86 && (
                <text
                  x={innerWidth - 8}
                  y={15}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--accent-primary)"
                  fillOpacity={0.9}
                >
                  {computed.securityMode === 0 ? 'ITM (dilutive)' : 'Dilutive zone'}
                </text>
              )}

              {/* Shaded gap between Tentative > Basic (excluded region) in modes 1 & 2 */}
              {antidilutivePoints.length > 1 && (
                <Area
                  data={antidilutivePoints}
                  x={(d) => xScale(d.x)}
                  y0={(d) => yScale(d.basicEps)}
                  y1={(d) => yScale(d.tentativeEps)}
                  fill="var(--series-secondary)"
                  fillOpacity={0.1}
                />
              )}

              {/* Vertical kink reference line */}
              {xKink !== null && xKink >= 0 && xKink <= innerWidth && (
                <line
                  x1={xKink}
                  x2={xKink}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.15}
                  strokeDasharray="4,4"
                />
              )}

              {/* Horizontal Basic EPS ceiling */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yBasic}
                y2={yBasic}
                stroke="var(--text-muted)"
                strokeWidth={1.5}
                strokeDasharray="6,4"
              />

              {/* Options asymptote line (Mode 0) */}
              {computed.securityMode === 0 && !computed.isNetLossGuardActive && (
                <g>
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yScale(computed.optionAsymptoteEps)}
                    y2={yScale(computed.optionAsymptoteEps)}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.2}
                    strokeOpacity={0.75}
                    strokeDasharray="2,3"
                  />
                  {!isCompact && (
                    <text
                      x={innerWidth - 6}
                      y={yScale(computed.optionAsymptoteEps) - 5}
                      textAnchor="end"
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill="var(--series-secondary)"
                    >
                      Asymptote {formatEps(computed.optionAsymptoteEps)}
                    </text>
                  )}
                </g>
              )}

              {/* Tentative Diluted EPS curve (shows where it exceeds Basic EPS) */}
              {(computed.securityMode === 1 || computed.securityMode === 2) && (
                <LinePath
                  data={curve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.tentativeEps)}
                  curve={curveMonotoneX}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.8}
                  strokeDasharray="5,4"
                />
              )}

              {/* Reported Diluted EPS curve (capped at Basic EPS) */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.x)}
                y={(d) => yScale(d.reportedEps)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Kink marker */}
              {xKink !== null && xKink >= 0 && xKink <= innerWidth && !computed.isNetLossGuardActive && (
                <circle
                  cx={xKink}
                  cy={yBasic}
                  r={4.2}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />
              )}

              {/* Active guide line */}
              <line
                x1={xActive}
                x2={xActive}
                y1={Math.min(yBasic, yReported, yTentative)}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1}
                strokeDasharray="2,3"
              />

              {/* Hollow marker if tentative EPS diverges above reported */}
              {computed.hasAntidilutiveExclusion && (
                <>
                  <line
                    x1={xActive}
                    x2={xActive}
                    y1={yReported}
                    y2={yTentative}
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                    strokeDasharray="2,2"
                  />
                  <circle
                    cx={xActive}
                    cy={yTentative}
                    r={4.2}
                    fill="var(--bg-surface)"
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                </>
              )}

              {/* Active Reported Diluted EPS marker */}
              <circle
                cx={xActive}
                cy={yReported}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => formatEps(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="EPS ($ per share)"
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
                scale={xScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) =>
                  computed.securityMode === 0
                    ? `$${Number(v).toFixed(0)}`
                    : formatSharesAxis(Number(v))
                }
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label={computed.curveXLabel}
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

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Reported Diluted EPS
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--text-muted)]" />
          Basic EPS ceiling
        </span>
        {computed.securityMode === 0 ? (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t border-dotted border-[var(--series-secondary)]" />
            Max-dilution asymptote
          </span>
        ) : (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Tentative If-Converted EPS
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--series-secondary)]/40 bg-[var(--series-secondary)]/10" />
          {computed.securityMode === 0 ? 'OTM region' : 'Antidilutive (excluded)'}
        </span>
      </div>
    </div>
  );
}
