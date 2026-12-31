'use client';

import React, { useId, useMemo } from 'react';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { curveMonotoneX } from '@visx/curve';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useEqJustifiedMultipleGrid } from '@/engine/use-surface-grid';
import {
  computeJustifiedMultipleGrid,
  type JustifiedMultiplesParams,
  type JustifiedMultiplesResult,
} from '@/math/equities/justified-price-multiples';

function formatSigned(val: number, digits = 2): string {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}${Math.abs(val).toFixed(digits)}`;
}

export function JustifiedPriceMultiplesChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<JustifiedMultiplesParams, JustifiedMultiplesResult>) {
  const clipId = useId();

  const {
    multipleMode,
    linkGrowthToSgr,
    requiredReturn,
    growthRate,
    payoutRatio,
    roe,
    netProfitMargin,
    observedMultiple,
  } = params;

  const fallbackHeatmapGrid = useMemo(
    () =>
      computeJustifiedMultipleGrid(
        {
          multipleMode,
          linkGrowthToSgr,
          requiredReturn,
          growthRate,
          payoutRatio,
          roe,
          netProfitMargin,
          observedMultiple,
        },
        26,
      ),
    [
      multipleMode,
      linkGrowthToSgr,
      requiredReturn,
      growthRate,
      payoutRatio,
      roe,
      netProfitMargin,
      observedMultiple,
    ],
  );
  const heatmapGrid = useEqJustifiedMultipleGrid(
    params,
    fallbackHeatmapGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    const valuePrefix =
      computed.mode === 0
        ? 'Trailing P/E '
        : computed.mode === 2
          ? 'Justified P/S '
          : 'Justified P/B ';
    const contextNote =
      computed.mode === 0
        ? `Payout ${(computed.payoutRatio * 100).toFixed(0)}%`
        : computed.mode === 2
          ? `NPM ${(computed.netProfitMargin * 100).toFixed(0)}% · Payout ${(computed.payoutRatio * 100).toFixed(0)}%`
          : `ROE ${(computed.roe * 100).toFixed(1)}% (GGM surface)`;

    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Cost of equity (rₑ) · Click any valid cell to jump"
        yLabel="Constant growth rate (g)"
        formatX={(x) => `${(x * 100).toFixed(2)}%`}
        formatY={(y) => `${(y * 100).toFixed(2)}%`}
        formatValue={(v) => `${v.toFixed(2)}x`}
        formatLegendValue={(v) => `${v.toFixed(1)}x`}
        xShortLabel="rₑ"
        yShortLabel="g"
        valuePrefix={valuePrefix}
        currentX={computed.requiredReturn}
        currentY={computed.effectiveGrowth}
        undefinedLabel="Divergent (g ≥ rₑ − 25 bps)"
        footnote={`Hatched region: g ≥ rₑ − 25 bps · ${contextNote} · Obs ${computed.observedMultiple.toFixed(2)}x`}
        ariaLabel="Sensitivity heatmap of justified price multiple across cost of equity and growth rate"
        height={height}
        onSelectPoint={(re, g) =>
          onChangeParams({
            requiredReturn: Math.round(re * 1000) / 1000,
            growthRate: Math.round(g * 400) / 400,
            linkGrowthToSgr: 0,
          })
        }
      />
    );
  }

  const signalLabel =
    computed.valuationSignal === 'undervalued'
      ? 'Undervalued vs justified'
      : computed.valuationSignal === 'overvalued'
        ? 'Overvalued vs justified'
        : 'Near fair value';

  const signalColorClass =
    computed.valuationSignal === 'undervalued'
      ? 'text-[var(--semantic-positive)]'
      : computed.valuationSignal === 'overvalued'
        ? 'text-[var(--semantic-negative)]'
        : 'text-[var(--text-secondary)]';

  // Mode 3: 10-Firm Cross-Sectional OLS P/B Scatter Plot
  if (computed.mode === 3) {
    const peers = computed.peerEvaluations;
    const firm3 = peers.find((p) => p.id === 3) ?? null;

    const allX = [
      ...peers.map((p) => p.predictedPb),
      computed.activeOlsPredictedPb,
    ];
    const allY = [
      ...peers.map((p) => p.actualPb),
      computed.observedMultiple,
    ];
    const rawMin = Math.min(0.8, ...allX, ...allY);
    const rawMax = Math.max(5.5, ...allX, ...allY);
    const pad = Math.max(0.4, (rawMax - rawMin) * 0.12);
    const axisMin = Math.max(0, Math.floor((rawMin - pad) * 2) / 2);
    const axisMax = Math.ceil((rawMax + pad) * 2) / 2;

    const activeMatchesFirm3 =
      firm3 !== null &&
      Math.abs(computed.activeOlsPredictedPb - firm3.predictedPb) < 0.08 &&
      Math.abs(computed.observedMultiple - firm3.actualPb) < 0.08;

    return (
      <div>
        <div className="mb-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              10-firm OLS P/B = {computed.ols.b0.toFixed(2)} + {computed.ols.bRoe.toFixed(2)}·ROE + {computed.ols.bGrowth.toFixed(2)}·g (R² = {(computed.ols.rSquared * 100).toFixed(1)}%)
            </span>
            <span className={`font-mono-num text-[11px] font-medium ${signalColorClass}`}>
              {signalLabel} ({formatSigned(computed.activeOlsResidual, 2)}x residual)
            </span>
          </div>
        </div>

        <PlotFrame
          title="Actual P/B versus 10-firm cross-sectional OLS predicted P/B with mispricing residual stems"
          height={Math.max(280, height - 56)}
          margin={{ top: 22, right: 24, bottom: 58, left: 58 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [axisMin, axisMax],
              range: [0, innerWidth],
              nice: true,
            });
            const yScale = scaleLinear<number>({
              domain: [axisMin, axisMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const xDom = xScale.domain();
            const diagMin = Math.max(xDom[0] ?? axisMin, yScale.domain()[0] ?? axisMin);
            const diagMax = Math.min(xDom[1] ?? axisMax, yScale.domain()[1] ?? axisMax);

            const diagSamples: CalloutPoint[] = Array.from({ length: 16 }, (_, idx) => {
              const v = diagMin + ((diagMax - diagMin) * idx) / 15;
              return { x: xScale(v), y: yScale(v) };
            });

            const avoidPoints: CalloutPoint[] = [
              ...peers.map((p) => ({ x: xScale(p.predictedPb), y: yScale(p.actualPb) })),
              {
                x: xScale(computed.activeOlsPredictedPb),
                y: yScale(computed.observedMultiple),
              },
            ];

            const calloutRequests: CalloutRequest[] = [];
            if (firm3) {
              calloutRequests.push({
                id: 'firm-3',
                target: { x: xScale(firm3.predictedPb), y: yScale(firm3.actualPb) },
                lines: activeMatchesFirm3
                  ? [
                      {
                        text: `Firm 3 (Active) · Act ${firm3.actualPb.toFixed(2)}x`,
                        fill: 'var(--text-primary)',
                      },
                      {
                        text: `OLS ${firm3.predictedPb.toFixed(2)}x (e ${formatSigned(firm3.residual, 2)}x) · GGM ${firm3.ggmJustifiedPb.toFixed(2)}x`,
                        fill: 'var(--semantic-positive)',
                      },
                    ]
                  : [
                      {
                        text: `Firm 3 · Act ${firm3.actualPb.toFixed(2)}x`,
                        fill: 'var(--series-secondary)',
                      },
                      {
                        text: `OLS ${firm3.predictedPb.toFixed(2)}x (e ${formatSigned(firm3.residual, 2)}x)`,
                        fill: 'var(--text-secondary)',
                      },
                    ],
                preferredPlacements: ['bottom-right', 'top-left', 'bottom-left'],
                priority: 10,
                stroke: activeMatchesFirm3
                  ? 'var(--accent-primary)'
                  : 'var(--series-secondary)',
              });
            }

            if (!activeMatchesFirm3) {
              calloutRequests.push({
                id: 'active-firm',
                target: {
                  x: xScale(computed.activeOlsPredictedPb),
                  y: yScale(computed.observedMultiple),
                },
                lines: [
                  {
                    text: `Active firm · Obs ${computed.observedMultiple.toFixed(2)}x`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text: `OLS ${computed.activeOlsPredictedPb.toFixed(2)}x (e ${formatSigned(computed.activeOlsResidual, 2)}x)`,
                    fill:
                      computed.activeOlsResidual < 0
                        ? 'var(--semantic-positive)'
                        : 'var(--semantic-negative)',
                  },
                ],
                preferredPlacements: ['top-left', 'bottom-right', 'top-right'],
                priority: 12,
                stroke: 'var(--accent-primary)',
              });
            }

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidPoints,
              curveSamples: diagSamples,
              innerWidth,
              innerHeight,
            });

            return (
              <Group left={margin.left} top={margin.top}>
                <defs>
                  <clipPath id={clipId}>
                    <rect x={0} y={0} width={innerWidth} height={innerHeight} />
                  </clipPath>
                </defs>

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
                  numTicks={isCompact ? 4 : 5}
                />

                <g clipPath={`url(#${clipId})`}>
                  {/* 45-degree fair-value line (Actual P/B = OLS Predicted P/B) */}
                  <line
                    x1={xScale(diagMin)}
                    y1={yScale(diagMin)}
                    x2={xScale(diagMax)}
                    y2={yScale(diagMax)}
                    stroke="var(--border-strong)"
                    strokeWidth={1.5}
                    strokeDasharray="5,4"
                  />

                  {/* Quiet quadrant annotations */}
                  {!isCompact && (
                    <>
                      <text
                        x={10}
                        y={16}
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-muted)"
                      >
                        Above 45° line: actual &gt; OLS (overvalued)
                      </text>
                      <text
                        x={innerWidth - 10}
                        y={innerHeight - 10}
                        textAnchor="end"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-muted)"
                      >
                        Below 45° line: actual &lt; OLS (undervalued)
                      </text>
                    </>
                  )}

                  {/* Vertical mispricing residual stems for all 10 peers */}
                  {peers.map((peer) => {
                    const px = xScale(peer.predictedPb);
                    const pyActual = yScale(peer.actualPb);
                    const pyPred = yScale(peer.predictedPb);
                    const isUndervalued = peer.residual < 0;
                    const isFirm3 = peer.id === 3;
                    return (
                      <line
                        key={`stem-${peer.id}`}
                        x1={px}
                        y1={pyPred}
                        x2={px}
                        y2={pyActual}
                        stroke={
                          isUndervalued
                            ? 'var(--semantic-positive)'
                            : 'var(--semantic-negative)'
                        }
                        strokeWidth={isFirm3 ? 2.25 : 1.5}
                        strokeOpacity={isFirm3 ? 0.95 : 0.7}
                      />
                    );
                  })}

                  {/* Active user firm vertical residual stem */}
                  {!activeMatchesFirm3 && (
                    <line
                      x1={xScale(computed.activeOlsPredictedPb)}
                      y1={yScale(computed.activeOlsPredictedPb)}
                      x2={xScale(computed.activeOlsPredictedPb)}
                      y2={yScale(computed.observedMultiple)}
                      stroke={
                        computed.activeOlsResidual <= 0
                          ? 'var(--semantic-positive)'
                          : 'var(--semantic-negative)'
                      }
                      strokeWidth={2.25}
                      strokeDasharray="3,2"
                    />
                  )}

                  {/* 10 peer scatter markers */}
                  {peers.map((peer) => {
                    const px = xScale(peer.predictedPb);
                    const py = yScale(peer.actualPb);
                    const isFirm3 = peer.id === 3;
                    return (
                      <g key={`peer-${peer.id}`}>
                        <circle
                          cx={px}
                          cy={py}
                          r={isFirm3 ? 5.5 : 4}
                          fill={
                            isFirm3
                              ? 'var(--series-secondary)'
                              : 'var(--text-secondary)'
                          }
                          stroke="var(--bg-surface)"
                          strokeWidth={1.5}
                        />
                        {(!isCompact || isFirm3) && (
                          <text
                            x={px + (isFirm3 ? 8 : 6)}
                            y={py - 5}
                            fontSize={10}
                            fontFamily="var(--font-mono)"
                            fill={
                              isFirm3
                                ? 'var(--series-secondary)'
                                : 'var(--text-muted)'
                            }
                          >
                            {isFirm3 ? 'F3' : `${peer.id}`}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Active firm marker */}
                  <circle
                    cx={xScale(computed.activeOlsPredictedPb)}
                    cy={yScale(computed.observedMultiple)}
                    r={6.5}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={2}
                  />
                </g>

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Actual peer P/B"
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
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="OLS predicted P/B (b₀ + b₁·ROE + b₂·g)"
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
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
            Active firm
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--series-secondary)]" />
            Firm 3 benchmark
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 border-t border-dashed border-[var(--border-strong)]" />
            45° fair value (y = x)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-0.5 bg-[var(--semantic-positive)]" />
            Undervalued residual (e &lt; 0)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-0.5 bg-[var(--semantic-negative)]" />
            Overvalued residual (e &gt; 0)
          </span>
        </div>
      </div>
    );
  }

  // Modes 0, 1, 2: Justified Multiple vs Growth Rate across 3 Payout Regimes
  const lowRegime = computed.sweepRegimes.find((r) => r.id === 'low');
  const activeRegime = computed.sweepRegimes.find((r) => r.id === 'active');
  const highRegime = computed.sweepRegimes.find((r) => r.id === 'high');

  const activePoints = activeRegime?.points ?? [];
  const xMin = activePoints[0]?.g ?? 0;
  const xMaxCurve = activePoints[activePoints.length - 1]?.g ?? computed.asymptoteGrowth;
  const xMax = Math.max(xMaxCurve, computed.requiredReturn);

  // Build readable y-domain that prevents asymptote blow-up from flattening the curve
  const midSamples = activePoints
    .filter((pt) => computed.requiredReturn - pt.g >= 0.015)
    .map((pt) => pt.activeValue);
  const referenceMax = Math.max(
    computed.activeJustifiedValue * 1.45,
    computed.observedMultiple * 1.2,
    ...(midSamples.length > 0 ? midSamples.map((v) => v * 1.2) : [10]),
  );
  const yCap = Math.min(
    Math.max(4, referenceMax),
    Math.max(computed.activeJustifiedValue * 1.8, computed.observedMultiple * 1.4, 12),
  );
  const yFloor = Math.min(0, computed.activeJustifiedValue * 1.15);

  const yAxisTitle =
    computed.mode === 0
      ? 'Justified trailing P/E (x)'
      : computed.mode === 1
        ? 'Justified P/B multiple (x)'
        : 'Justified P/S multiple (x)';

  return (
    <div>
      <div className="mb-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {computed.activeMetricLabel}: {computed.activeJustifiedValue.toFixed(2)}x vs observed{' '}
            {computed.observedMultiple.toFixed(2)}x
            {computed.linkGrowthToSgr ? ` · SGR-linked g = ${(computed.effectiveGrowth * 100).toFixed(2)}%` : ''}
          </span>
          <span className={`font-mono-num text-[11px] font-medium ${signalColorClass}`}>
            {signalLabel} ({formatSigned(computed.mispricingGapPct * 100, 1)}%)
          </span>
        </div>
      </div>

      <PlotFrame
        title={`${computed.activeMetricLabel} across constant growth rates and three payout regimes`}
        height={Math.max(280, height - 56)}
        margin={{ top: 22, right: 24, bottom: 58, left: 58 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yFloor, yCap],
            range: [innerHeight, 0],
            nice: true,
          });

          const yDomMax = yScale.domain()[1] ?? yCap;
          const activeX = xScale(computed.effectiveGrowth);
          const activeY = yScale(
            Math.min(yDomMax, Math.max(yFloor, computed.activeJustifiedValue)),
          );
          const obsInBounds =
            computed.observedMultiple >= yFloor &&
            computed.observedMultiple <= yDomMax;
          const obsY = yScale(
            Math.min(yDomMax, Math.max(yFloor, computed.observedMultiple)),
          );
          const asymptoteX = xScale(computed.asymptoteGrowth);

          const curveSamples: CalloutPoint[] = activePoints
            .filter((_, idx) => idx % 4 === 0)
            .map((pt) => ({
              x: xScale(pt.g),
              y: yScale(Math.min(yDomMax, Math.max(yFloor, pt.activeValue))),
            }));

          const activeDetailLine =
            computed.mode === 0
              ? `Lead ${computed.leadingPe.toFixed(2)}x · PEG ${computed.pegRatio !== null ? computed.pegRatio.toFixed(2) : 'n/a'}`
              : computed.mode === 1
                ? `ROE ${(computed.roe * 100).toFixed(1)}% · Eq.3 ${computed.justifiedPbFromPayout.toFixed(2)}x`
                : `Div yield ${(computed.trailingDividendYield * 100).toFixed(2)}% · g ${(computed.effectiveGrowth * 100).toFixed(2)}%`;

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'active-multiple',
              target: { x: activeX, y: activeY },
              lines: [
                {
                  text: `${computed.activeMetricShort} ${computed.activeJustifiedValue.toFixed(2)}x`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: activeDetailLine,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'top-right', 'bottom-left'],
              priority: 10,
              stroke: 'var(--accent-primary)',
            },
          ];

          if (obsInBounds) {
            calloutRequests.push({
              id: 'observed-benchmark',
              target: { x: activeX, y: obsY },
              lines: [
                {
                  text: `Observed ${computed.observedMultiple.toFixed(2)}x`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `Gap ${formatSigned(computed.mispricingGap, 2)}x (${formatSigned(computed.mispricingGapPct * 100, 1)}%)`,
                  fill:
                    computed.valuationSignal === 'undervalued'
                      ? 'var(--semantic-positive)'
                      : computed.valuationSignal === 'overvalued'
                        ? 'var(--semantic-negative)'
                        : 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-right', 'bottom-left', 'top-right'],
              priority: 6,
            });
          }

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints: [
              { x: activeX, y: activeY },
              ...(obsInBounds ? [{ x: activeX, y: obsY }] : []),
            ],
            curveSamples,
            innerWidth,
            innerHeight,
          });

          const showLowRegime =
            lowRegime &&
            Math.abs(lowRegime.payoutRatio - computed.payoutRatio) > 0.01;
          const showHighRegime =
            highRegime &&
            Math.abs(highRegime.payoutRatio - computed.payoutRatio) > 0.01;

          return (
            <Group left={margin.left} top={margin.top}>
              <defs>
                <clipPath id={clipId}>
                  <rect x={0} y={0} width={innerWidth} height={innerHeight} />
                </clipPath>
              </defs>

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
                numTicks={isCompact ? 4 : 5}
              />

              <g clipPath={`url(#${clipId})`}>
                {/* Divergent asymptote zone (g >= r_e - 25 bps) */}
                {asymptoteX < innerWidth && (
                  <>
                    <rect
                      x={Math.max(0, asymptoteX)}
                      y={0}
                      width={Math.max(0, innerWidth - asymptoteX)}
                      height={innerHeight}
                      fill="var(--semantic-negative)"
                      fillOpacity={0.07}
                    />
                    <line
                      x1={asymptoteX}
                      y1={0}
                      x2={asymptoteX}
                      y2={innerHeight}
                      stroke="var(--semantic-negative)"
                      strokeWidth={1.25}
                      strokeDasharray="4,3"
                    />
                  </>
                )}

                {/* Observed peer multiple horizontal reference line */}
                {obsInBounds && (
                  <line
                    x1={0}
                    y1={obsY}
                    x2={innerWidth}
                    y2={obsY}
                    stroke="var(--text-secondary)"
                    strokeWidth={1.25}
                    strokeDasharray="6,4"
                    strokeOpacity={0.75}
                  />
                )}

                {/* Low payout regime curve */}
                {showLowRegime && lowRegime && (
                  <LinePath
                    data={lowRegime.points}
                    x={(d) => xScale(d.g)}
                    y={(d) => yScale(d.activeValue)}
                    curve={curveMonotoneX}
                    stroke="var(--series-secondary)"
                    strokeWidth={1.75}
                    strokeDasharray="3,3"
                    strokeOpacity={0.85}
                  />
                )}

                {/* High payout regime curve */}
                {showHighRegime && highRegime && (
                  <LinePath
                    data={highRegime.points}
                    x={(d) => xScale(d.g)}
                    y={(d) => yScale(d.activeValue)}
                    curve={curveMonotoneX}
                    stroke="var(--semantic-positive)"
                    strokeWidth={1.75}
                    strokeDasharray="5,4"
                    strokeOpacity={0.85}
                  />
                )}

                {/* Active primary curve */}
                {activeRegime && (
                  <LinePath
                    data={activeRegime.points}
                    x={(d) => xScale(d.g)}
                    y={(d) => yScale(d.activeValue)}
                    curve={curveMonotoneX}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.5}
                  />
                )}

                {/* Vertical mispricing stem between observed and justified */}
                {obsInBounds && (
                  <line
                    x1={activeX}
                    y1={obsY}
                    x2={activeX}
                    y2={activeY}
                    stroke={
                      computed.valuationSignal === 'undervalued'
                        ? 'var(--semantic-positive)'
                        : computed.valuationSignal === 'overvalued'
                          ? 'var(--semantic-negative)'
                          : 'var(--border-strong)'
                    }
                    strokeWidth={2}
                  />
                )}

                {/* Observed dot at active g */}
                {obsInBounds && (
                  <circle
                    cx={activeX}
                    cy={obsY}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--text-secondary)"
                    strokeWidth={1.75}
                  />
                )}

                {/* Active justified marker dot */}
                <circle
                  cx={activeX}
                  cy={activeY}
                  r={6}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />
              </g>

              {/* Quiet asymptote label at top */}
              {!isCompact && asymptoteX > 40 && asymptoteX <= innerWidth && (
                <text
                  x={Math.min(innerWidth - 4, asymptoteX - 6)}
                  y={14}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-negative)"
                >
                  g → rₑ ({(computed.requiredReturn * 100).toFixed(1)}%)
                </text>
              )}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label={yAxisTitle}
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
                label="Expected constant growth rate (g)"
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

      {/* Quiet inline legend matching stroke styles */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          {computed.mode === 1
            ? 'Active GGM (ROE − g)/(rₑ − g)'
            : activeRegime?.label ?? 'Active payout'}
        </span>
        {lowRegime &&
          Math.abs(lowRegime.payoutRatio - computed.payoutRatio) > 0.01 && (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dotted border-[var(--series-secondary)]" />
              {computed.mode === 1
                ? `Eq. 3 low payout (${(lowRegime.payoutRatio * 100).toFixed(0)}%)`
                : lowRegime.label}
            </span>
          )}
        {highRegime &&
          Math.abs(highRegime.payoutRatio - computed.payoutRatio) > 0.01 && (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--semantic-positive)]" />
              {computed.mode === 1
                ? `Eq. 3 high payout (${(highRegime.payoutRatio * 100).toFixed(0)}%)`
                : highRegime.label}
            </span>
          )}
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t border-dashed border-[var(--text-secondary)]" />
          Observed multiple ({computed.observedMultiple.toFixed(2)}x)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t border-dashed border-[var(--semantic-negative)]" />
          Asymptote (rₑ − 25 bps)
        </span>
      </div>
    </div>
  );
}
