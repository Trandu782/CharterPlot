'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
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
import { useYieldSpreadsGrid } from '@/engine/use-surface-grid';
import {
  buildBenchmarkSpotCurve,
  computeYieldSpreadsGrid,
  priceBondWithSpotAndZSpread,
  type YieldSpreadsOutput,
  type YieldSpreadsParams,
} from '@/math/fixed-income/yield-spreads';

function fmtBps(bps: number, digits = 1): string {
  const sign = bps > 0 ? '+' : '';
  return `${sign}${bps.toFixed(digits)} bps`;
}

function fmtPct(dec: number, digits = 2): string {
  return `${(dec * 100).toFixed(digits)}%`;
}

export function YieldSpreadsChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 380,
}: VisualizerChartProps<YieldSpreadsParams, YieldSpreadsOutput>) {
  // Compute synchronous fallback grid before conditional branches (Rules of Hooks),
  // then offload dense grid recomputation to the Web Worker when heatmap view is active.
  const fallbackGrid = useMemo(
    () =>
      computeYieldSpreadsGrid(
        {
          mode: params.mode,
          marketPrice: params.marketPrice,
          couponRate: params.couponRate,
          maturityYears: params.maturityYears,
          frequency: params.frequency,
          spotBase1Y: params.spotBase1Y,
          spotSlope: params.spotSlope,
          swapRate: params.swapRate,
          optionCostBps: params.optionCostBps,
          benchShortTenor: params.benchShortTenor,
          benchLongTenor: params.benchLongTenor,
          benchShortYield: params.benchShortYield,
          benchLongYield: params.benchLongYield,
        },
        28,
      ),
    [
      params.mode,
      params.marketPrice,
      params.couponRate,
      params.maturityYears,
      params.frequency,
      params.spotBase1Y,
      params.spotSlope,
      params.swapRate,
      params.optionCostBps,
      params.benchShortTenor,
      params.benchLongTenor,
      params.benchShortYield,
      params.benchLongYield,
    ],
  );
  const grid = useYieldSpreadsGrid(params, fallbackGrid, viewMode === 'heatmap-2d', 28);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={grid}
        xLabel="Parallel spot-curve shift (bps)"
        yLabel="Credit Z-spread (bps)"
        xShortLabel="Shift"
        yShortLabel="Z"
        valuePrefix="PV "
        formatX={(x) => `${x > 0 ? '+' : ''}${Math.round(x)} bps`}
        formatY={(y) => `${Math.round(y)} bps`}
        formatValue={(v) => `$${v.toFixed(2)}`}
        formatLegendValue={(v) => `$${v.toFixed(0)}`}
        currentX={0}
        currentY={computed.zSpreadBps}
        undefinedLabel="Domain guard (1 + z + shift + Z <= 1%)"
        footnote="Bond full price per 100 par across parallel spot-curve shifts and Z-spreads. Click any cell to reprice."
        ariaLabel="Bond price sensitivity heatmap across parallel spot-curve shift and credit Z-spread"
        onSelectPoint={(shiftBps, zBps) => {
          const nextBase = Math.max(
            -0.01,
            Math.min(0.08, params.spotBase1Y + shiftBps / 10000),
          );
          const shiftedCurve = buildBenchmarkSpotCurve(
            nextBase,
            params.spotSlope,
            params.maturityYears,
            computed.frequency,
          );
          const nextPrice = priceBondWithSpotAndZSpread(
            shiftedCurve,
            params.couponRate,
            zBps / 10000,
            computed.frequency,
          );
          if (Number.isFinite(nextPrice) && nextPrice >= 60 && nextPrice <= 140) {
            onChangeParams({
              spotBase1Y: Number(nextBase.toFixed(5)),
              marketPrice: Number(nextPrice.toFixed(2)),
            });
          }
        }}
        height={height}
      />
    );
  }

  // Mode 1: Linear Benchmark Interpolation & G-Spread
  if (computed.mode === 1) {
    const interp = computed.interpolated;
    const tSpan = Math.max(2, interp.longTenor - interp.shortTenor);
    const xPad = Math.max(1, tSpan * 0.14);
    const xMin = Math.max(0, interp.shortTenor - xPad);
    const xMax = interp.longTenor + xPad;

    const yValues = [
      interp.shortYield,
      interp.longYield,
      interp.interpolatedBenchmarkYield,
      computed.ytm,
    ];
    const rawMinY = Math.min(...yValues);
    const rawMaxY = Math.max(...yValues);
    const ySpan = Math.max(0.006, rawMaxY - rawMinY);
    const yMin = rawMinY - ySpan * 0.25;
    const yMax = rawMaxY + ySpan * 0.28;

    const chordData = [
      { year: interp.shortTenor, rate: interp.shortYield },
      { year: interp.longTenor, rate: interp.longYield },
    ];

    const showSwapLine =
      computed.swapRate >= yMin && computed.swapRate <= yMax;

    return (
      <div>
        <PlotFrame
          title="Linearly interpolated government benchmark chord and G-spread"
          height={height - 32}
          margin={{ top: 24, right: 24, bottom: 58, left: 60 }}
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

            const x1 = xScale(interp.shortTenor);
            const y1 = yScale(interp.shortYield);
            const x2 = xScale(interp.longTenor);
            const y2 = yScale(interp.longYield);
            const xT = xScale(interp.targetMaturity);
            const yBench = yScale(interp.interpolatedBenchmarkYield);
            const yYtm = yScale(computed.ytm);

            const arrowDir = yYtm < yBench ? -1 : 1;
            const hasArrow = Math.abs(yYtm - yBench) > 10;

            const calloutRequests: CalloutRequest[] = [
              {
                id: 'g-spread-ytm',
                target: { x: xT, y: yYtm },
                priority: 2,
                preferredPlacements: ['top-right', 'top-left', 'right', 'left'],
                lines: [
                  {
                    text: `YTM ${fmtPct(computed.ytm, 3)}`,
                    fill: 'var(--text-primary)',
                  },
                  {
                    text: `G-spread ${fmtBps(interp.gSpreadBps, 1)}`,
                    fill: 'var(--accent-primary)',
                  },
                ],
              },
              {
                id: 'interp-bench',
                target: { x: xT, y: yBench },
                priority: 1,
                preferredPlacements: ['bottom-right', 'bottom-left', 'below', 'right'],
                lines: [
                  {
                    text: `r(${interp.targetMaturity}Y) ${fmtPct(interp.interpolatedBenchmarkYield, 2)}`,
                    fill: 'var(--text-primary)',
                  },
                  {
                    text: `${(interp.weightShort * 100).toFixed(0)}% @ ${interp.shortTenor}Y · ${(interp.weightLong * 100).toFixed(0)}% @ ${interp.longTenor}Y`,
                    fill: 'var(--text-secondary)',
                  },
                ],
              },
            ];

            const curveSamples: CalloutPoint[] = Array.from({ length: 12 }, (_, idx) => {
              const frac = idx / 11;
              return {
                x: x1 + (x2 - x1) * frac,
                y: y1 + (y2 - y1) * frac,
              };
            });

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidPoints: [
                { x: x1, y: y1 },
                { x: x2, y: y2 },
                { x: xT, y: yBench },
                { x: xT, y: yYtm },
              ],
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

                {/* Swap rate reference line if within visible yield range */}
                {showSwapLine && (
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yScale(computed.swapRate)}
                    y2={yScale(computed.swapRate)}
                    stroke="var(--semantic-positive)"
                    strokeWidth={1.3}
                    strokeDasharray="5,4"
                    strokeOpacity={0.75}
                  />
                )}

                {/* Vertical maturity guide at target T */}
                <line
                  x1={xT}
                  x2={xT}
                  y1={Math.min(yBench, yYtm)}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeDasharray="3,3"
                />

                {/* Linear interpolation chord (T1, r1) -> (T2, r2) */}
                <LinePath
                  data={chordData}
                  x={(d) => xScale(d.year)}
                  y={(d) => yScale(d.rate)}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.4}
                />

                {/* Vertical G-spread segment and arrowhead */}
                <line
                  x1={xT}
                  x2={xT}
                  y1={yBench}
                  y2={yYtm}
                  stroke="var(--accent-primary)"
                  strokeWidth={3}
                />
                {hasArrow && (
                  <path
                    d={`M ${xT - 5} ${yYtm - arrowDir * 8} L ${xT} ${yYtm} L ${xT + 5} ${yYtm - arrowDir * 8}`}
                    fill="none"
                    stroke="var(--accent-primary)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Endpoint markers (T1, r1) and (T2, r2) */}
                <circle
                  cx={x1}
                  cy={y1}
                  r={5}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2.2}
                />
                <circle
                  cx={x2}
                  cy={y2}
                  r={5}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2.2}
                />

                {!isCompact && (
                  <>
                    <text
                      x={x1}
                      y={y1 + 18}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-secondary)"
                    >
                      {interp.shortTenor}Y: {fmtPct(interp.shortYield, 2)}
                    </text>
                    <text
                      x={x2}
                      y={y2 + 18}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-secondary)"
                    >
                      {interp.longTenor}Y: {fmtPct(interp.longYield, 2)}
                    </text>
                  </>
                )}

                {/* Interpolated benchmark point (T, r_T) */}
                <circle
                  cx={xT}
                  cy={yBench}
                  r={5.5}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2.5}
                />

                {/* Bond YTM marker (T, YTM) */}
                <circle
                  cx={xT}
                  cy={yYtm}
                  r={6}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.8}
                />

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(2)}%`}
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
                  tickFormat={(v) => `${Number(v).toFixed(0)}Y`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Benchmark and bond maturity (years)"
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

        {/* Concise Interpolation & Spread-Bridge Strip */}
        <div className="mt-3 grid grid-cols-1 gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3 sm:grid-cols-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[var(--text-muted)]">
              Interpolated benchmark ({interp.targetMaturity}Y)
            </span>
            <span className="font-mono-num text-[13px] font-medium text-[var(--text-primary)]">
              {fmtPct(interp.interpolatedBenchmarkYield, 3)}
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
              {(interp.weightShort * 100).toFixed(0)}%({interp.shortTenor}Y) +{' '}
              {(interp.weightLong * 100).toFixed(0)}%({interp.longTenor}Y)
            </span>
          </div>

          <div className="flex flex-col gap-0.5 border-t border-[var(--border-hairline)] pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <span className="text-[11px] text-[var(--text-muted)]">
              G-spread (YTM − r_T)
            </span>
            <span className="font-mono-num text-[13px] font-medium text-[var(--accent-primary)]">
              {fmtBps(interp.gSpreadBps, 1)}
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
              {fmtPct(computed.ytm, 3)} − {fmtPct(interp.interpolatedBenchmarkYield, 3)}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 border-t border-[var(--border-hairline)] pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <span className="text-[11px] text-[var(--text-muted)]">
              I-spread (YTM − r_swap)
            </span>
            <span className="font-mono-num text-[13px] font-medium text-[var(--semantic-positive)]">
              {fmtBps(computed.iSpreadBps, 1)}
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
              Swap {fmtPct(computed.swapRate, 3)}
            </span>
          </div>
        </div>

        {/* Quiet inline legend */}
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-5 bg-[var(--series-secondary)]" />
            Benchmark interpolation chord
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
            Bond YTM and G-spread
          </span>
          {showSwapLine && (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
              Swap rate benchmark
            </span>
          )}
        </div>
      </div>
    );
  }

  // Mode 0: Benchmark Spot Curve vs. Shifted Corporate Curve (z_t + Z) + Spread-Bridge Strip
  const curve = computed.spotCurve;
  const xMin = curve[0]?.year ?? 1;
  const xMax = curve[curve.length - 1]?.year ?? params.maturityYears;

  const allRates = [
    ...curve.map((p) => p.spotRate),
    ...curve.map((p) => p.shiftedRate),
    computed.ytm,
    computed.swapRate,
  ];
  const rawMinY = Math.min(...allRates);
  const rawMaxY = Math.max(...allRates);
  const ySpan = Math.max(0.008, rawMaxY - rawMinY);
  const yMin = rawMinY - ySpan * 0.2;
  const yMax = rawMaxY + ySpan * 0.22;

  const midIdx = Math.floor((curve.length - 1) / 2);
  const midPt = curve[midIdx] ?? curve[0];
  const lastPt = curve[curve.length - 1] ?? curve[0];

  // Spread-bridge bar scaling (positive basis-point magnitude scale)
  const bridgeMaxBps = Math.max(
    40,
    Math.abs(computed.gSpreadBps),
    Math.abs(computed.iSpreadBps),
    Math.abs(computed.zSpreadBps),
    Math.abs(computed.oasBps) + Math.abs(computed.optionCostBps),
  );

  const barPct = (bps: number) =>
    `${Math.min(100, Math.max(0, (Math.abs(bps) / bridgeMaxBps) * 100)).toFixed(1)}%`;

  return (
    <div>
      <PlotFrame
        title="Benchmark spot curve and constant Z-spread corporate curve"
        height={height - 40}
        margin={{ top: 24, right: 24, bottom: 58, left: 60 }}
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

          const midX = midPt ? xScale(midPt.year) : innerWidth / 2;
          const midSpotY = midPt ? yScale(midPt.spotRate) : innerHeight / 2;
          const midShiftY = midPt ? yScale(midPt.shiftedRate) : innerHeight / 2;
          const lastX = lastPt ? xScale(lastPt.year) : innerWidth;
          const lastShiftY = lastPt ? yScale(lastPt.shiftedRate) : 0;
          const lastSpotY = lastPt ? yScale(lastPt.spotRate) : innerHeight;
          const ytmY = yScale(computed.ytm);

          const calloutRequests: CalloutRequest[] = [];
          if (midPt) {
            calloutRequests.push({
              id: 'z-ribbon',
              target: { x: midX, y: (midSpotY + midShiftY) / 2 },
              priority: 2,
              preferredPlacements: ['top-left', 'top-right', 'above', 'left'],
              lines: [
                {
                  text: `Z-spread ${fmtBps(computed.zSpreadBps, 2)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text:
                    computed.optionCostBps !== 0
                      ? `OAS ${fmtBps(computed.oasBps, 2)}`
                      : `Constant shift over zₜ`,
                  fill: 'var(--text-secondary)',
                },
              ],
            });
          }
          if (lastPt) {
            calloutRequests.push({
              id: 'maturity-ytm',
              target: { x: lastX, y: ytmY },
              priority: 1,
              preferredPlacements: ['bottom-left', 'top-left', 'left', 'below'],
              lines: [
                {
                  text: `YTM ${fmtPct(computed.ytm, 3)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `G ${fmtBps(computed.gSpreadBps, 1)} · I ${fmtBps(computed.iSpreadBps, 1)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
            });
          }

          const curveSamples: CalloutPoint[] = [
            ...curve.map((p) => ({ x: xScale(p.year), y: yScale(p.spotRate) })),
            ...curve.map((p) => ({ x: xScale(p.year), y: yScale(p.shiftedRate) })),
          ];

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints: [
              { x: midX, y: midSpotY },
              { x: midX, y: midShiftY },
              { x: lastX, y: lastSpotY },
              { x: lastX, y: lastShiftY },
              { x: lastX, y: ytmY },
            ],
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
                numTicks={isCompact ? 4 : Math.min(8, curve.length)}
              />

              {/* Zero yield reference line when negative spots are in view */}
              {yMin < 0 && yMax > 0 && (
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yScale(0)}
                  y2={yScale(0)}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.35}
                  strokeWidth={1}
                />
              )}

              {/* Shaded Z-spread ribbon between z_t and z_t + Z */}
              {curve.length >= 2 && (
                <AreaClosed
                  data={curve}
                  x={(d) => xScale(d.year)}
                  y0={(d) => yScale(d.spotRate)}
                  y1={(d) => yScale(d.shiftedRate)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--accent-primary)"
                  fillOpacity={0.14}
                />
              )}

              {/* Swap rate reference line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yScale(computed.swapRate)}
                y2={yScale(computed.swapRate)}
                stroke="var(--semantic-positive)"
                strokeWidth={1.3}
                strokeDasharray="5,4"
                strokeOpacity={0.7}
              />

              {/* Bond YTM horizontal dashed line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={ytmY}
                y2={ytmY}
                stroke="var(--text-primary)"
                strokeWidth={1.3}
                strokeDasharray="3,3"
                strokeOpacity={0.55}
              />

              {/* Benchmark government spot curve z_t */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.spotRate)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2.1}
              />

              {/* Shifted corporate curve z_t + Z */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.year)}
                y={(d) => yScale(d.shiftedRate)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.6}
              />

              {/* Midpoint vertical Z-spread connector */}
              {midPt && Math.abs(midSpotY - midShiftY) > 4 && (
                <line
                  x1={midX}
                  x2={midX}
                  y1={midSpotY}
                  y2={midShiftY}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                  strokeDasharray="2,2"
                />
              )}

              {/* Tenor markers along both curves */}
              {curve.map((pt) => {
                const cx = xScale(pt.year);
                return (
                  <g key={pt.period}>
                    <circle
                      cx={cx}
                      cy={yScale(pt.spotRate)}
                      r={3.5}
                      fill="var(--bg-surface)"
                      stroke="var(--series-secondary)"
                      strokeWidth={1.8}
                    />
                    <circle
                      cx={cx}
                      cy={yScale(pt.shiftedRate)}
                      r={3.8}
                      fill="var(--accent-primary)"
                      stroke="var(--bg-surface)"
                      strokeWidth={1.3}
                    />
                  </g>
                );
              })}

              {/* YTM marker at maturity */}
              {lastPt && (
                <circle
                  cx={lastX}
                  cy={ytmY}
                  r={4.5}
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth={2}
                />
              )}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                numTicks={isCompact ? 4 : Math.min(8, computed.maturityYears)}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(computed.frequency === 2 && Number(v) % 1 !== 0 ? 1 : 0)}Y`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Cash-flow tenor (years)"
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

      {/* Concise Spread-Bridge Strip: G-Spread vs. I-Spread vs. Z-Spread (OAS + Option Cost) */}
      <div className="mt-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-3 py-2.5">
        <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span className="font-medium text-[var(--text-secondary)]">
            Spread bridge comparison
          </span>
          <span className="font-mono-num">
            Z − G: {fmtBps(computed.zMinusGBps, 2)}
          </span>
        </div>

        <div className="space-y-1.5 text-[12px]">
          {/* G-Spread */}
          <div className="grid grid-cols-[88px_1fr_76px] items-center gap-2">
            <span className="text-[var(--text-secondary)]">G-spread</span>
            <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--border-hairline)]">
              <div
                className="h-full bg-[var(--series-secondary)]"
                style={{ width: barPct(computed.gSpreadBps) }}
              />
            </div>
            <span className="text-right font-mono-num text-[var(--text-primary)]">
              {fmtBps(computed.gSpreadBps, 1)}
            </span>
          </div>

          {/* I-Spread */}
          <div className="grid grid-cols-[88px_1fr_76px] items-center gap-2">
            <span className="text-[var(--text-secondary)]">I-spread</span>
            <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--border-hairline)]">
              <div
                className="h-full bg-[var(--semantic-positive)]"
                style={{ width: barPct(computed.iSpreadBps) }}
              />
            </div>
            <span className="text-right font-mono-num text-[var(--text-primary)]">
              {fmtBps(computed.iSpreadBps, 1)}
            </span>
          </div>

          {/* Z-Spread = OAS + Option Cost */}
          <div className="grid grid-cols-[88px_1fr_76px] items-center gap-2">
            <span className="text-[var(--text-secondary)]">
              {computed.optionCostBps === 0 ? 'Z = OAS' : 'OAS + Opt.'}
            </span>
            <div className="flex h-2 w-full overflow-hidden rounded-[2px] bg-[var(--border-hairline)]">
              <div
                className="h-full bg-[var(--accent-primary)]"
                style={{ width: barPct(Math.max(0, computed.oasBps)) }}
                title={`OAS: ${fmtBps(computed.oasBps, 2)}`}
              />
              {computed.optionCostBps > 0 && (
                <div
                  className="h-full bg-[var(--series-secondary)]/75"
                  style={{ width: barPct(computed.optionCostBps) }}
                  title={`Option cost: +${computed.optionCostBps.toFixed(0)} bps`}
                />
              )}
            </div>
            <span className="text-right font-mono-num text-[var(--accent-primary)]">
              {fmtBps(computed.zSpreadBps, 1)}
            </span>
          </div>
        </div>

        {computed.optionCostBps !== 0 && (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-1.5 font-mono-num text-[11px] text-[var(--text-secondary)]">
            <span>OAS {fmtBps(computed.oasBps, 2)}</span>
            <span>
              {computed.optionCostBps > 0
                ? `Call option cost +${computed.optionCostBps.toFixed(0)} bps/yr`
                : `Put option value ${computed.optionCostBps.toFixed(0)} bps/yr`}
            </span>
          </div>
        )}
      </div>

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Corporate curve (zₜ + Z)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
          Benchmark spot curve (zₜ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15" />
          Z-spread ribbon
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--text-primary)]/60" />
          Bond YTM
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
          Swap rate
        </span>
      </div>
    </div>
  );
}
