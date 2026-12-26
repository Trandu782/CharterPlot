'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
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
import { useHypothesisPowerGrid } from '@/engine/use-surface-grid';
import type {
  DensityPoint,
  HypothesisTestComputed,
  HypothesisTestingParams,
} from '@/math/quant/hypothesis-testing';

function interpolateDensityAt(curve: DensityPoint[], targetX: number): DensityPoint | null {
  if (curve.length === 0) return null;
  if (targetX <= curve[0]!.x) return { x: targetX, h0: curve[0]!.h0, hA: curve[0]!.hA };
  const last = curve[curve.length - 1]!;
  if (targetX >= last.x) return { x: targetX, h0: last.h0, hA: last.hA };
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1]!;
    const b = curve[i]!;
    if (targetX >= a.x && targetX <= b.x) {
      const span = b.x - a.x;
      const t = span > 0 ? (targetX - a.x) / span : 0;
      return {
        x: targetX,
        h0: a.h0 + (b.h0 - a.h0) * t,
        hA: a.hA + (b.hA - a.hA) * t,
      };
    }
  }
  return null;
}

function sliceCurve(
  curve: DensityPoint[],
  low: number | null,
  high: number | null,
): DensityPoint[] {
  const inner = curve.filter(
    (d) => (low === null || d.x > low) && (high === null || d.x < high),
  );
  const out: DensityPoint[] = [];
  if (low !== null) {
    const pLow = interpolateDensityAt(curve, low);
    if (pLow) out.push(pLow);
  }
  out.push(...inner);
  if (high !== null) {
    const pHigh = interpolateDensityAt(curve, high);
    if (pHigh) out.push(pHigh);
  }
  return out;
}

export function HypothesisTestingChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<HypothesisTestingParams, HypothesisTestComputed>) {
  const powerGrid = useHypothesisPowerGrid(
    params,
    computed.powerGrid,
    viewMode === 'heatmap-2d' && computed.family !== 6,
    28,
  );

  if (viewMode === 'heatmap-2d') {
    if (computed.family === 6 && computed.contingencyTable) {
      const table = computed.contingencyTable;
      const colLabel = (x: number) => {
        const idx = Math.round(x);
        return table.colLabels[idx] ?? '';
      };
      const rowLabel = (y: number) => {
        const idx = table.rowLabels.length - 1 - Math.round(y);
        return table.rowLabels[idx] ?? '';
      };

      return (
        <div>
          <Heatmap2D
            grid={computed.powerGrid}
            xLabel="ETF size bucket"
            yLabel="Investment style"
            formatX={colLabel}
            formatY={rowLabel}
            formatValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`}
            formatLegendValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`}
            valuePrefix="z = "
            undefinedLabel="Empty cell"
            footnote={`χ² = ${table.chiSquare.toFixed(2)} (df = ${table.df}, crit ${table.criticalValue.toFixed(2)}) · |z| ≥ 2 signals strong departure`}
            ariaLabel="Standardized residuals heatmap for 3 by 3 ETF size versus style table"
            height={height}
          />
        </div>
      );
    }

    const currentEffect = Math.abs(computed.effectSize);
    return (
      <Heatmap2D
        grid={powerGrid}
        xLabel={`${computed.effectLabel} · Click any cell to jump`}
        yLabel="Sample size (n)"
        formatX={(x) =>
          computed.family === 5 || computed.family === 3
            ? computed.family === 3
              ? `${(1 + x * 6).toFixed(2)}x`
              : x.toFixed(2)
            : `${(x * 100).toFixed(1)}%`
        }
        formatY={(y) => `${Math.round(y)}`}
        formatValue={(v) => `${(v * 100).toFixed(1)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(0)}%`}
        xShortLabel="Effect"
        yShortLabel="n"
        valuePrefix="Power "
        currentX={currentEffect}
        currentY={params.sampleSize}
        footnote={`α = ${(computed.alpha * 100).toFixed(1)}% · Active power = ${(computed.power * 100).toFixed(1)}%`}
        ariaLabel="Statistical power sensitivity heatmap across effect size and sample size"
        height={height}
        onSelectPoint={(eff, nVal) => {
          const nextN = Math.max(3, Math.min(300, Math.round(nVal)));
          if (computed.family === 5) {
            onChangeParams({
              sampleSize: nextN,
              altMean: Number(Math.min(0.95, Math.max(0.01, eff)).toFixed(3)),
            });
          } else if (computed.family === 1) {
            const sigma0 = Math.max(0.01, Math.abs(params.secondaryStat));
            onChangeParams({
              sampleSize: nextN,
              altMean: Number((sigma0 + eff).toFixed(3)),
            });
          } else if (computed.family === 3) {
            onChangeParams({ sampleSize: nextN });
          } else {
            onChangeParams({
              sampleSize: nextN,
              altMean: Number((params.nullMean + eff).toFixed(3)),
            });
          }
        }}
      />
    );
  }

  const [xMin, xMax] = computed.xDomain;
  const yMax = computed.yMax;
  const h0Curve = computed.h0Curve;
  const critLow = computed.criticalLow;
  const critHigh = computed.criticalHigh;

  const alphaLeftPts =
    critLow !== null ? sliceCurve(h0Curve, null, critLow) : [];
  const alphaRightPts =
    critHigh !== null ? sliceCurve(h0Curve, critHigh, null) : [];

  const betaPts = sliceCurve(h0Curve, critLow, critHigh);
  const powerLeftPts = alphaLeftPts;
  const powerRightPts = alphaRightPts;

  const showHA = computed.family !== 6 || computed.altScale > 1.001;

  return (
    <div>
      <PlotFrame
        title={`Null and alternative ${computed.statSymbol} distributions with rejection regions`}
        height={height}
        margin={{ top: 26, right: 24, bottom: 64, left: 58 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const obsX = Math.min(innerWidth, Math.max(0, xScale(computed.testStatistic)));
          const obsDensity =
            h0Curve.length > 0
              ? h0Curve.reduce((best, pt) =>
                  Math.abs(pt.x - computed.testStatistic) < Math.abs(best.x - computed.testStatistic)
                    ? pt
                    : best,
                ).h0
              : 0;
          const obsY = yScale(obsDensity);

          const requests: CalloutRequest[] = [
            {
              id: 'obs-stat',
              target: { x: obsX, y: obsY },
              priority: 2,
              preferredPlacements: ['top-right', 'top-left', 'above'],
              lines: [
                {
                  text: `${computed.statSymbol} = ${computed.testStatistic.toFixed(3)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `p = ${computed.pValue.toFixed(4)} · ${computed.rejectNull ? 'Reject H₀' : 'Keep H₀'}`,
                  fill: computed.rejectNull
                    ? 'var(--semantic-positive)'
                    : 'var(--text-secondary)',
                },
              ],
            },
          ];

          const avoidPoints: CalloutPoint[] = [{ x: obsX, y: obsY }];

          const primaryCrit = critHigh ?? critLow;
          if (primaryCrit !== null && primaryCrit >= xMin && primaryCrit <= xMax) {
            const cx = xScale(primaryCrit);
            avoidPoints.push({ x: cx, y: innerHeight * 0.6 });
            requests.push({
              id: 'crit',
              target: { x: cx, y: innerHeight * 0.34 },
              priority: 1,
              preferredPlacements: ['left', 'right', 'top-left', 'top-right'],
              lines: [
                {
                  text: `Crit ${primaryCrit.toFixed(3)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
            });
          }

          const curveSamples: CalloutPoint[] = h0Curve
            .filter((_, i) => i % 6 === 0)
            .map((p) => ({ x: xScale(p.x), y: yScale(p.h0) }));

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
          });

          const xAxisLabel =
            computed.distribution === 't'
              ? `t statistic (df = ${computed.df1})`
              : computed.distribution === 'chi2'
                ? `χ² statistic (df = ${computed.df1})`
                : `F statistic (df₁ = ${computed.df1}, df₂ = ${computed.df2 ?? computed.df1})`;

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Power (1 - β) region under H_A */}
              {showHA && powerLeftPts.length >= 2 && (
                <AreaClosed
                  data={powerLeftPts}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.hA)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.14}
                />
              )}
              {showHA && powerRightPts.length >= 2 && (
                <AreaClosed
                  data={powerRightPts}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.hA)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.14}
                />
              )}

              {/* Type II error (β) region under H_A inside non-rejection zone */}
              {showHA && betaPts.length >= 2 && (
                <AreaClosed
                  data={betaPts}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.hA)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--text-muted)"
                  fillOpacity={0.1}
                />
              )}

              {/* Type I error (α) rejection regions under H_0 */}
              {alphaLeftPts.length >= 2 && (
                <AreaClosed
                  data={alphaLeftPts}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.h0)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--series-secondary)"
                  fillOpacity={0.22}
                />
              )}
              {alphaRightPts.length >= 2 && (
                <AreaClosed
                  data={alphaRightPts}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.h0)}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--series-secondary)"
                  fillOpacity={0.22}
                />
              )}

              {/* Alternative H_A density curve */}
              {showHA && (
                <LinePath
                  data={h0Curve}
                  x={(d) => xScale(d.x)}
                  y={(d) => yScale(d.hA)}
                  curve={curveMonotoneX}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                  strokeDasharray="5,4"
                />
              )}

              {/* Null H_0 density curve */}
              <LinePath
                data={h0Curve}
                x={(d) => xScale(d.x)}
                y={(d) => yScale(d.h0)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Critical cutoff vertical lines */}
              {critLow !== null && critLow >= xMin && critLow <= xMax && (
                <line
                  x1={xScale(critLow)}
                  x2={xScale(critLow)}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="4,3"
                />
              )}
              {critHigh !== null && critHigh >= xMin && critHigh <= xMax && (
                <line
                  x1={xScale(critHigh)}
                  x2={xScale(critHigh)}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="4,3"
                />
              )}

              {/* Observed statistic pin */}
              <line
                x1={obsX}
                x2={obsX}
                y1={0}
                y2={innerHeight}
                stroke="var(--text-primary)"
                strokeWidth={1.5}
              />
              <circle
                cx={obsX}
                cy={obsY}
                r={5}
                fill={computed.rejectNull ? 'var(--semantic-positive)' : 'var(--accent-primary)'}
                stroke="var(--bg-surface)"
                strokeWidth={1.75}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => Number(v).toFixed(2)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Density"
                labelOffset={40}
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
                numTicks={isCompact ? 4 : 7}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => Number(v).toFixed(1)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label={xAxisLabel}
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
          Null H₀ density
        </span>
        {showHA && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
            Alternative Hₐ density
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--series-secondary)]/50 bg-[var(--series-secondary)]/25" />
          Type I α ({(computed.alpha * 100).toFixed(1)}%)
        </span>
        {showHA && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--border-strong)] bg-[var(--text-muted)]/15" />
              Type II β ({(computed.beta * 100).toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/20" />
              Power 1 − β ({(computed.power * 100).toFixed(1)}%)
            </span>
          </>
        )}
      </div>

      {/* Contextual table / breakdown for specific test families */}
      {computed.twoMeansDetail && (
        <div className="mt-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px] font-mono-num text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
          <span>
            Pooled: t = {computed.twoMeansDetail.pooled.tStat.toFixed(4)} (df ={' '}
            {computed.twoMeansDetail.pooled.df}, p ={' '}
            {computed.twoMeansDetail.pooled.pValue.toFixed(4)})
          </span>
          <span>
            Welch unpooled: t = {computed.twoMeansDetail.unpooled.tStat.toFixed(4)} (df ={' '}
            {computed.twoMeansDetail.unpooled.df}, p ={' '}
            {computed.twoMeansDetail.unpooled.pValue.toFixed(4)})
          </span>
        </div>
      )}

      {computed.family === 5 && computed.spearmanSample && (
        <div className="mt-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px] text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
          <span>{computed.secondaryContextLabel}</span>
          <span className="font-mono-num">
            Spearman check (n = {computed.spearmanSample.n}, Σd² ={' '}
            {computed.spearmanSample.sumDSquared}): r_s ={' '}
            {computed.spearmanSample.rs.toFixed(4)}
          </span>
        </div>
      )}

      {computed.contingencyTable && (
        <div className="mt-4 overflow-x-auto rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)]">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                <th className="px-3 py-2 text-left font-medium">Style / Size</th>
                {computed.contingencyTable.colLabels.map((col) => (
                  <th key={col} className="px-3 py-2 text-right font-medium">
                    {col}
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {computed.contingencyTable.rowLabels.map((rowLabel, rIdx) => (
                <tr
                  key={rowLabel}
                  className="border-b border-[var(--border-hairline)] last:border-b-0"
                >
                  <td className="px-3 py-2 font-sans font-medium text-[var(--text-primary)]">
                    {rowLabel}
                  </td>
                  {computed.contingencyTable!.colLabels.map((colLabel, cIdx) => {
                    const obs = computed.contingencyTable!.observed[rIdx]![cIdx]!;
                    const exp = computed.contingencyTable!.expected[rIdx]![cIdx]!;
                    const resid = computed.contingencyTable!.stdResiduals[rIdx]![cIdx]!;
                    const strong = Math.abs(resid) >= 2;
                    return (
                      <td
                        key={colLabel}
                        className="px-3 py-2 text-right"
                        style={{
                          backgroundColor: strong
                            ? resid > 0
                              ? 'var(--semantic-positive-soft)'
                              : 'var(--semantic-negative-soft)'
                            : undefined,
                        }}
                      >
                        <div className="text-[var(--text-primary)]">
                          {obs}{' '}
                          <span className="text-[11px] text-[var(--text-muted)]">
                            / {exp.toFixed(1)}
                          </span>
                        </div>
                        <div
                          className="text-[11px]"
                          style={{
                            color: strong
                              ? resid > 0
                                ? 'var(--semantic-positive)'
                                : 'var(--semantic-negative)'
                              : 'var(--text-secondary)',
                          }}
                        >
                          z = {resid >= 0 ? '+' : ''}
                          {resid.toFixed(2)}
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                    {computed.contingencyTable!.rowTotals[rIdx]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
