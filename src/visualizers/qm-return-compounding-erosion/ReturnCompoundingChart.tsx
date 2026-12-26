'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCallout,
  estimateCalloutHeight,
  estimateCalloutWidth,
  resolveCalloutLayout,
  resolveCalloutPair,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  ReturnCompoundingAnalytics,
  ReturnCompoundingParams,
  WaterfallStage,
} from '@/math/quant/return-compounding';

function getStageFill(kind: WaterfallStage['kind']): string {
  switch (kind) {
    case 'gain':
      return 'var(--semantic-positive)';
    case 'drag':
      return 'var(--semantic-negative)';
    case 'subtotal':
      return 'var(--text-secondary)';
    case 'total':
    default:
      return 'var(--accent-primary)';
  }
}

export function ReturnCompoundingChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<ReturnCompoundingParams, ReturnCompoundingAnalytics>) {
  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.heatmapGrid}
        xLabel="Unleveraged portfolio return (r_p)"
        yLabel="Debt-to-equity ratio (V_D / V_E)"
        xShortLabel="r_p"
        yShortLabel="D/E"
        valuePrefix="r_LP "
        formatX={(x) => `${(x * 100).toFixed(0)}%`}
        formatY={(y) => `${y.toFixed(1)}x`}
        formatValue={(v) => `${(v * 100).toFixed(1)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(0)}%`}
        currentX={computed.totalReturn}
        currentY={params.debtToEquity}
        footnote={`Pivot at r_p = r_d (${(params.costOfDebt * 100).toFixed(2)}%)`}
        ariaLabel="Leveraged portfolio return heatmap across unleveraged return and debt-to-equity ratio"
        height={height}
        onSelectPoint={(rp, de) => {
          const nextEndingPrice = Math.max(
            0,
            Math.round((params.initialPrice * (1 + rp) - params.distribution) * 100) / 100,
          );
          onChangeParams({
            debtToEquity: Math.round(de * 10) / 10,
            endingPrice: nextEndingPrice,
          });
        }}
      />
    );
  }

  const focus = Math.round(params.chartFocus);

  if (focus === 1) {
    // Compounding frequency asymptote curve
    const points = computed.compoundingCurve;
    const fvs = points.map((p) => p.fv);
    const minFv = Math.min(...fvs, computed.fvContinuous);
    const maxFv = Math.max(...fvs, computed.fvContinuous);
    const span = Math.max(1, maxFv - minFv);
    const yMin = minFv - span * 0.28;
    const yMax = maxFv + span * 0.24;

    const selectedPoint =
      points.find((pt) =>
        params.compoundingFreq <= 0 ? pt.isContinuous : pt.m === params.compoundingFreq,
      ) ?? points[points.length - 1]!;

    return (
      <div>
        <PlotFrame
          title="Future value convergence toward continuous compounding asymptote"
          height={height}
          margin={{ top: 28, right: 28, bottom: 64, left: 68 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleBand<string>({
              domain: points.map((p) => p.shortLabel),
              range: [0, innerWidth],
              padding: 0.2,
            });
            const bandCenter = (label: string) =>
              (xScale(label) ?? 0) + xScale.bandwidth() / 2;

            const yScale = scaleLinear<number>({
              domain: [yMin, yMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const activeX = bandCenter(selectedPoint.shortLabel);
            const activeY = yScale(selectedPoint.fv);
            const asymY = yScale(computed.fvContinuous);

            const callouts = resolveCalloutLayout({
              requests: [
                {
                  id: 'selected-fv',
                  target: { x: activeX, y: activeY },
                  lines: [
                    { text: `${selectedPoint.shortLabel}: $${selectedPoint.fv.toFixed(2)}`, fill: 'var(--text-primary)' },
                    { text: `EAR ${(selectedPoint.ear * 100).toFixed(2)}%`, fill: 'var(--text-secondary)' },
                  ],
                  preferredPlacements: ['below', 'bottom-right', 'top-left'],
                },
                {
                  id: 'asymptote',
                  target: { x: innerWidth - 16, y: asymY },
                  lines: [
                    { text: `PV·e^(rt) $${computed.fvContinuous.toFixed(2)}`, fill: 'var(--series-secondary)' },
                  ],
                  preferredPlacements: ['above', 'top-left'],
                },
              ],
              avoidPoints: points.map((p) => ({ x: bandCenter(p.shortLabel), y: yScale(p.fv) })),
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

                {/* Horizontal continuous-compounding asymptote */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={asymY}
                  y2={asymY}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.75}
                  strokeDasharray="6,4"
                />

                {/* Discrete compounding convergence line */}
                <LinePath
                  data={points}
                  x={(d) => bandCenter(d.shortLabel)}
                  y={(d) => yScale(d.fv)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                />

                {/* Points for each frequency */}
                {points.map((pt) => {
                  const cx = bandCenter(pt.shortLabel);
                  const cy = yScale(pt.fv);
                  const isActive = pt.id === selectedPoint.id;
                  return (
                    <circle
                      key={pt.id}
                      cx={cx}
                      cy={cy}
                      r={isActive ? 6 : 3.5}
                      fill={isActive ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                      stroke="var(--accent-primary)"
                      strokeWidth={isActive ? 2 : 1.75}
                    />
                  );
                })}

                {!isCompact && callouts.map((c) => (
                  <ChartCallout
                    key={c.id}
                    box={c.box}
                    target={c.target}
                    lines={c.lines}
                  />
                ))}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `$${Number(v).toFixed(2)}`}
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
                  label="Compounding frequency per year (m) on $1,000 for 1 year"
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
            Discrete FV(m)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Continuous asymptote (PV·e^(rt))
          </span>
        </div>
      </div>
    );
  }

  if (focus === 2) {
    // Leverage fan chart: r_LP vs r_p
    const fan = computed.leverageFan;
    const xMin = fan[0]?.rp ?? -0.4;
    const xMax = fan[fan.length - 1]?.rp ?? 0.4;
    const allY = fan.flatMap((d) => [d.de0, d.de05, d.de1, d.de2, d.active]);
    const yMin = Math.min(...allY);
    const yMax = Math.max(...allY);
    const yPad = Math.max(0.08, (yMax - yMin) * 0.1);

    const activeRp = Math.min(xMax, Math.max(xMin, computed.totalReturn));
    const activeRlp =
      activeRp + params.debtToEquity * (activeRp - params.costOfDebt);

    return (
      <div>
        <PlotFrame
          title="Leveraged portfolio return fan across debt-to-equity multiples"
          height={height}
          margin={{ top: 24, right: 24, bottom: 64, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [xMin, xMax],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [yMin - yPad, yMax + yPad],
              range: [innerHeight, 0],
              nice: true,
            });

            const pivotX = xScale(params.costOfDebt);
            const pivotY = yScale(params.costOfDebt);
            const currX = xScale(activeRp);
            const currY = yScale(activeRlp);

            const anchorLines = [
              {
                text: `Pivot r_p = r_d (${(params.costOfDebt * 100).toFixed(1)}%)`,
                fill: 'var(--text-secondary)',
              },
            ];
            const shockLines = [
              {
                text: `r_LP ${(computed.leveragedReturn * 100).toFixed(1)}%`,
                fill: 'var(--text-primary)',
              },
              {
                text: `at ${params.debtToEquity.toFixed(1)}x D/E`,
                fill: computed.leverageBoost >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
              },
            ];

            const { anchorBox, shockBox } = resolveCalloutPair({
              anchorTarget: { x: pivotX, y: pivotY },
              anchorSize: {
                width: estimateCalloutWidth(anchorLines.map((l) => l.text)),
                height: estimateCalloutHeight(anchorLines.length),
              },
              shockTarget: { x: currX, y: currY },
              shockSize: {
                width: estimateCalloutWidth(shockLines.map((l) => l.text)),
                height: estimateCalloutHeight(shockLines.length),
              },
              avoidPoints: [
                { x: pivotX, y: pivotY },
                { x: currX, y: currY },
              ],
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
                  y1={yScale(0)}
                  y2={yScale(0)}
                  stroke="var(--border-strong)"
                  strokeOpacity={0.5}
                />
                <line
                  x1={xScale(0)}
                  x2={xScale(0)}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeOpacity={0.4}
                />

                {/* Vertical breakeven guide at r_p = r_d */}
                {params.costOfDebt >= xMin && params.costOfDebt <= xMax && (
                  <line
                    x1={pivotX}
                    x2={pivotX}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--series-secondary)"
                    strokeDasharray="4,4"
                    strokeWidth={1.25}
                  />
                )}

                {/* Reference leverage fan lines */}
                <LinePath
                  data={fan}
                  x={(d) => xScale(d.rp)}
                  y={(d) => yScale(d.de0)}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.55}
                  strokeWidth={1.3}
                  strokeDasharray="4,3"
                />
                <LinePath
                  data={fan}
                  x={(d) => xScale(d.rp)}
                  y={(d) => yScale(d.de05)}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.55}
                  strokeWidth={1.3}
                />
                <LinePath
                  data={fan}
                  x={(d) => xScale(d.rp)}
                  y={(d) => yScale(d.de1)}
                  stroke="var(--series-secondary)"
                  strokeOpacity={0.7}
                  strokeWidth={1.5}
                />
                <LinePath
                  data={fan}
                  x={(d) => xScale(d.rp)}
                  y={(d) => yScale(d.de2)}
                  stroke="var(--semantic-negative)"
                  strokeOpacity={0.55}
                  strokeWidth={1.4}
                />

                {/* Active D/E leverage line */}
                <LinePath
                  data={fan}
                  x={(d) => xScale(d.rp)}
                  y={(d) => yScale(d.active)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.6}
                />

                {/* Pivot marker */}
                <circle
                  cx={pivotX}
                  cy={pivotY}
                  r={4.5}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />

                {/* Active portfolio marker */}
                <circle
                  cx={currX}
                  cy={currY}
                  r={5.5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.5}
                />

                {!isCompact && (
                  <>
                    <ChartCallout
                      box={anchorBox}
                      target={{ x: pivotX, y: pivotY }}
                      lines={anchorLines}
                    />
                    {shockBox && (
                      <ChartCallout
                        box={shockBox}
                        target={{ x: currX, y: currY }}
                        lines={shockLines}
                      />
                    )}
                  </>
                )}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 6}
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
                  label="Unleveraged portfolio return (r_p)"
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
            Active ({params.debtToEquity.toFixed(1)}x D/E)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t border-dashed border-[var(--text-muted)]" />
            0x (unleveraged)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[1.5px] w-5 bg-[var(--series-secondary)]" />
            1.0x reference
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[1.5px] w-5 bg-[var(--semantic-negative)]/70" />
            2.0x reference
          </span>
        </div>
      </div>
    );
  }

  // Default focus === 0: Waterfall erosion bridge
  const stages = computed.waterfallStages;
  const allVals = stages.flatMap((s) => [0, s.start, s.end]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const pad = Math.max(0.05, (rawMax - rawMin) * 0.14);
  const yMin = rawMin - pad;
  const yMax = rawMax + pad;
  const showFxNote = Math.abs(params.fxReturn) > 1e-4;

  return (
    <div>
      <PlotFrame
        title="Return decomposition and erosion waterfall"
        height={height}
        margin={{ top: 28, right: 20, bottom: 64, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: stages.map((s) => s.shortLabel),
            range: [0, innerWidth],
            padding: 0.24,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const zeroY = yScale(0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 6}
              />

              {/* Zero baseline */}
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />

              {/* Connector hairlines between consecutive waterfall steps */}
              {stages.slice(0, -1).map((stage, i) => {
                const next = stages[i + 1]!;
                if (next.kind === 'subtotal' || next.kind === 'total') return null;
                const x1 = (xScale(stage.shortLabel) ?? 0) + xScale.bandwidth();
                const x2 = xScale(next.shortLabel) ?? 0;
                const y = yScale(stage.end);
                return (
                  <line
                    key={`conn-${stage.id}`}
                    x1={x1}
                    x2={x2}
                    y1={y}
                    y2={y}
                    stroke="var(--border-strong)"
                    strokeDasharray="2,2"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Bars */}
              {stages.map((stage) => {
                const x = xScale(stage.shortLabel) ?? 0;
                const width = xScale.bandwidth();
                const yTop = Math.min(yScale(stage.start), yScale(stage.end));
                const yBot = Math.max(yScale(stage.start), yScale(stage.end));
                const barHeight = Math.max(1.5, yBot - yTop);
                const labelY = stage.value >= 0 ? yTop - 6 : yBot + 12;
                const displayVal =
                  stage.kind === 'subtotal' || stage.kind === 'total'
                    ? `${(stage.end * 100).toFixed(1)}%`
                    : `${stage.value >= 0 ? '+' : ''}${(stage.value * 100).toFixed(1)}%`;

                return (
                  <g key={stage.id}>
                    <rect
                      x={x}
                      y={yTop}
                      width={width}
                      height={barHeight}
                      rx={2}
                      fill={getStageFill(stage.kind)}
                      fillOpacity={stage.kind === 'subtotal' ? 0.3 : 0.85}
                      stroke={getStageFill(stage.kind)}
                      strokeWidth={1}
                    />
                    {!isCompact && (
                      <text
                        x={x + width / 2}
                        y={Math.min(innerHeight - 4, Math.max(10, labelY))}
                        textAnchor="middle"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-secondary)"
                      >
                        {displayVal}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Optional FX compounded return callout */}
              {showFxNote && !isCompact && (
                <g transform={`translate(${innerWidth - 196}, 6)`}>
                  <rect
                    width={190}
                    height={26}
                    rx={6}
                    fill="var(--bg-surface)"
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                  />
                  <text
                    x={10}
                    y={17}
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-primary)"
                  >
                    {`FX-adj net: ${(computed.fxAdjustedReturn * 100).toFixed(2)}%`}
                  </text>
                </g>
              )}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                  fontSize: isCompact ? 9 : 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Return bridge from gross components to real after-tax return"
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
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          Return component
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
          Fee / tax / inflation drag
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--text-secondary)]/30 border border-[var(--text-secondary)]" />
          Subtotal
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Real after-tax return
        </span>
      </div>
    </div>
  );
}
