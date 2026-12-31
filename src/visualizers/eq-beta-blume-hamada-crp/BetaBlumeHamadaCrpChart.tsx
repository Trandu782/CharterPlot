'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { LinePath } from '@visx/shape';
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
import { useEqHamadaBetaGrid } from '@/engine/use-surface-grid';
import {
  BETA_MODE_BLUME,
  BETA_MODE_CRP,
  BETA_MODE_IMPLIED_MRP,
  computeHamadaBetaGrid,
  type BetaBlumeHamadaParams,
  type BetaBlumeHamadaResult,
} from '@/math/equities/beta-blume-hamada-crp';

interface WaterfallBar {
  id: string;
  label: string;
  start: number;
  end: number;
  valueLabel: string;
  fill: string;
  kind: 'base' | 'add' | 'sub' | 'total';
}

function WaterfallChart({
  title,
  bars,
  yAxisLabel,
  height,
  legend,
}: {
  title: string;
  bars: WaterfallBar[];
  yAxisLabel: string;
  height: number;
  legend: Array<{ label: string; colorVar: string }>;
}) {
  const allVals = bars.flatMap((b) => [0, b.start, b.end]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(0.02, rawMax - rawMin);
  const yMin = rawMin < 0 ? rawMin - span * 0.18 : 0;
  const yMax = rawMax + span * 0.22;

  return (
    <div>
      <PlotFrame
        title={title}
        height={height}
        margin={{ top: 26, right: 20, bottom: 62, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bars.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.3,
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const zeroY = yScale(0);
          const barBoxes: CalloutBox[] = [];
          const calloutRequests: CalloutRequest[] = [];

          for (const bar of bars) {
            const bx = xScale(bar.label) ?? 0;
            const bw = xScale.bandwidth();
            const topVal = Math.max(bar.start, bar.end);
            const botVal = Math.min(bar.start, bar.end);
            const by = yScale(topVal);
            const bh = Math.max(2, yScale(botVal) - by);
            barBoxes.push({ x: bx, y: by, width: bw, height: bh });

            const anchorY = bar.end >= bar.start ? by : by + bh;
            calloutRequests.push({
              id: bar.id,
              target: { x: bx + bw / 2, y: anchorY },
              lines: [
                {
                  text: bar.valueLabel,
                  fill: bar.kind === 'total' ? 'var(--text-primary)' : bar.fill,
                },
              ],
              preferredPlacements: bar.end >= bar.start ? ['above', 'below'] : ['below', 'above'],
              priority: bar.kind === 'total' ? 10 : 4,
              fontSize: 11,
              lineHeight: 13,
              padX: 6,
              padY: 3,
              gapX: 0,
              gapY: 6,
            });
          }

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests: calloutRequests,
                avoidBoxes: barBoxes,
                innerWidth,
                innerHeight,
                boxMargin: 4,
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

              {/* Zero baseline */}
              <line
                x1={0}
                x2={innerWidth}
                y1={zeroY}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />

              {/* Step connector dashed lines */}
              {bars.slice(0, -1).map((bar, idx) => {
                const nextBar = bars[idx + 1];
                const currRect = barBoxes[idx];
                const nextRect = barBoxes[idx + 1];
                if (!nextBar || !currRect || !nextRect) return null;
                if (bar.kind === 'total') return null;
                const connY = yScale(bar.end);
                return (
                  <line
                    key={`conn-${bar.id}`}
                    x1={currRect.x + currRect.width}
                    x2={nextRect.x}
                    y1={connY}
                    y2={connY}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="3,3"
                  />
                );
              })}

              {/* Bars */}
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
                    fill={bar.fill}
                    fillOpacity={bar.kind === 'total' ? 0.92 : 0.82}
                  />
                );
              })}

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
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
                label={yAxisLabel}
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
          );
        }}
      </PlotFrame>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        {legend.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-3 rounded-[2px]"
              style={{ backgroundColor: item.colorVar }}
            />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BetaBlumeHamadaCrpChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<BetaBlumeHamadaParams, BetaBlumeHamadaResult>) {
  const fallbackHamadaGrid = useMemo(() => computeHamadaBetaGrid(params, 26), [params]);
  const hamadaGrid = useEqHamadaBetaGrid(
    params,
    fallbackHamadaGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={hamadaGrid}
        xLabel="Target firm D/MVE · Click any cell to jump"
        yLabel="Target firm tax rate (t_f)"
        formatX={(x) => `${x.toFixed(2)}x`}
        formatY={(y) => `${(y * 100).toFixed(0)}%`}
        formatValue={(v) => v.toFixed(3)}
        formatLegendValue={(v) => v.toFixed(2)}
        xShortLabel="D/MVE"
        yShortLabel="t"
        valuePrefix="β_L "
        currentX={params.targetDebtToMve}
        currentY={params.targetTaxRate}
        footnote={`Peer unlevered βᵤ = ${computed.betaUnlevered.toFixed(3)} · Active firm β_L = ${computed.betaRelevered.toFixed(3)}`}
        ariaLabel="Sensitivity heatmap of Hamada relevered beta across target D/MVE and tax rate"
        height={height}
        onSelectPoint={(dToMve, tFirm) =>
          onChangeParams({
            targetDebtToMve: Math.round(dToMve * 20) / 20,
            targetTaxRate: Math.round(tFirm * 100) / 100,
          })
        }
      />
    );
  }

  // Mode 1: Blume Shrinkage curve vs 45-degree raw beta line
  if (computed.activeMode === BETA_MODE_BLUME) {
    const rawMin = 0.2;
    const rawMax = 2.4;
    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Blume shrinkage: w₁ = {computed.blumeWeight1.toFixed(2)} · w₂ ={' '}
            {computed.blumeWeight2.toFixed(2)}
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Covariance identity: ρ ({params.corrMarket.toFixed(3)}) × σᵢ/σₘ (
            {params.assetVolRatio.toFixed(3)}) = {computed.covarianceBeta.toFixed(3)}
          </span>
        </div>

        <PlotFrame
          title="Blume adjusted beta shrinkage line compared with unadjusted 45-degree raw beta line"
          height={Math.max(270, height - 48)}
          margin={{ top: 24, right: 24, bottom: 60, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [rawMin, rawMax],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [rawMin, rawMax],
              range: [innerHeight, 0],
            });

            const clampedRaw = Math.min(rawMax, Math.max(rawMin, params.rawBeta));
            const rawPt = { x: xScale(clampedRaw), y: yScale(clampedRaw) };
            const adjPt = { x: xScale(clampedRaw), y: yScale(computed.adjustedBeta) };
            const pivotPt = { x: xScale(1.0), y: yScale(1.0) };

            const curveSamples = computed.blumeCurve.map((pt) => ({
              x: xScale(pt.rawBeta),
              y: yScale(pt.adjustedBeta),
            }));

            const calloutRequests: CalloutRequest[] = [
              {
                id: 'adjusted',
                target: adjPt,
                lines: [
                  {
                    text: `Adj β = ${computed.adjustedBeta.toFixed(3)}`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text: `Δ = ${computed.shrinkageDelta >= 0 ? '+' : ''}${computed.shrinkageDelta.toFixed(3)}`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements:
                  computed.adjustedBeta >= params.rawBeta
                    ? ['top-left', 'above', 'left']
                    : ['bottom-right', 'right', 'below'],
                priority: 10,
              },
              {
                id: 'raw',
                target: rawPt,
                lines: [
                  {
                    text: `Raw β = ${params.rawBeta.toFixed(3)}`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements:
                  computed.adjustedBeta >= params.rawBeta
                    ? ['bottom-right', 'below', 'right']
                    : ['top-left', 'above', 'left'],
                priority: 6,
              },
            ];

            const callouts = isCompact
              ? []
              : resolveCalloutLayout({
                  requests: calloutRequests,
                  avoidPoints: [rawPt, adjPt, pivotPt],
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
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Mean-reversion horizontal reference at beta = 1.0 */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={pivotPt.y}
                  y2={pivotPt.y}
                  stroke="var(--series-secondary)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                  strokeOpacity={0.75}
                />

                {/* 45-degree unadjusted line */}
                <LinePath
                  data={computed.blumeCurve}
                  x={(d) => xScale(d.rawBeta)}
                  y={(d) => yScale(d.unadjustedBeta)}
                  stroke="var(--border-strong)"
                  strokeWidth={1.5}
                  strokeDasharray="5,4"
                />

                {/* Blume shrinkage line */}
                <LinePath
                  data={computed.blumeCurve}
                  x={(d) => xScale(d.rawBeta)}
                  y={(d) => yScale(d.adjustedBeta)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                />

                {/* Vertical shrinkage pull segment */}
                <line
                  x1={rawPt.x}
                  x2={adjPt.x}
                  y1={rawPt.y}
                  y2={adjPt.y}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                />

                {/* Pivot marker at (1.0, 1.0) */}
                <circle
                  cx={pivotPt.x}
                  cy={pivotPt.y}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />

                {/* Raw beta marker */}
                <circle
                  cx={rawPt.x}
                  cy={rawPt.y}
                  r={4.5}
                  fill="var(--bg-surface)"
                  stroke="var(--border-strong)"
                  strokeWidth={2}
                />

                {/* Adjusted beta marker */}
                <circle
                  cx={adjPt.x}
                  cy={adjPt.y}
                  r={5.5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />

                <ChartCalloutLayer callouts={callouts} />

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => Number(v).toFixed(1)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Adjusted beta"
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
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => Number(v).toFixed(1)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Raw historical regression beta"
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
            <span className="inline-block h-[2.5px] w-4 rounded-full bg-[var(--accent-primary)]" />
            Blume adjusted line (w₁·β_raw + w₂·1.0)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-[1.5px] border-dashed border-[var(--border-strong)]" />
            Unadjusted 45° line (β = β_raw)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full border border-[var(--series-secondary)] bg-[var(--bg-surface)]" />
            Mean-reversion pivot (1.0, 1.0)
          </span>
        </div>
      </div>
    );
  }

  // Mode 2: Country Risk CAPM cost-of-equity waterfall
  if (computed.activeMode === BETA_MODE_CRP) {
    const crpBars: WaterfallBar[] = [
      {
        id: 'rf',
        label: 'r_f',
        start: 0,
        end: computed.rfContribution,
        valueLabel: `${(computed.rfContribution * 100).toFixed(2)}%`,
        fill: 'var(--border-strong)',
        kind: 'base',
      },
      {
        id: 'mrp-dev',
        label: '+ β·MRP_d',
        start: computed.rfContribution,
        end: computed.rfContribution + computed.devMrpContribution,
        valueLabel: `+${(computed.devMrpContribution * 100).toFixed(2)}%`,
        fill: 'var(--accent-primary)',
        kind: 'add',
      },
      {
        id: 'crp',
        label: '+ β·CRP',
        start: computed.rfContribution + computed.devMrpContribution,
        end: computed.expectedReturnCrp,
        valueLabel: `+${(computed.crpContribution * 100).toFixed(2)}%`,
        fill: 'var(--series-secondary)',
        kind: 'add',
      },
      {
        id: 'total-er',
        label: 'E[rᵢ]',
        start: 0,
        end: computed.expectedReturnCrp,
        valueLabel: `${(computed.expectedReturnCrp * 100).toFixed(2)}%`,
        fill: 'var(--semantic-positive)',
        kind: 'total',
      },
    ];

    return (
      <WaterfallChart
        title="Developing-market CAPM cost of equity waterfall with country risk premium"
        bars={crpBars}
        yAxisLabel="Annualized return (%)"
        height={height}
        legend={[
          { label: 'Risk-free rate (r_f)', colorVar: 'var(--border-strong)' },
          { label: 'Developed equity premium (β·MRP_d)', colorVar: 'var(--accent-primary)' },
          { label: 'Country risk premium (β·CRP)', colorVar: 'var(--series-secondary)' },
          { label: 'Total required return E[rᵢ]', colorVar: 'var(--semantic-positive)' },
        ]}
      />
    );
  }

  // Mode 3: Implied MRP waterfall
  if (computed.activeMode === BETA_MODE_IMPLIED_MRP) {
    const impliedBars: WaterfallBar[] = [
      {
        id: 'div-yield',
        label: 'D₁ / P₀',
        start: 0,
        end: computed.forwardDividendYield,
        valueLabel: `${(computed.forwardDividendYield * 100).toFixed(2)}%`,
        fill: 'var(--accent-primary)',
        kind: 'base',
      },
      {
        id: 'growth',
        label: '+ gₗ,m',
        start: computed.forwardDividendYield,
        end: computed.expectedMarketReturn,
        valueLabel: `${params.impliedGrowth >= 0 ? '+' : ''}${(params.impliedGrowth * 100).toFixed(2)}%`,
        fill: 'var(--series-secondary)',
        kind: 'add',
      },
      {
        id: 'erm',
        label: 'E[rₘ]',
        start: 0,
        end: computed.expectedMarketReturn,
        valueLabel: `${(computed.expectedMarketReturn * 100).toFixed(2)}%`,
        fill: 'var(--border-strong)',
        kind: 'total',
      },
      {
        id: 'less-rf',
        label: '− r_f',
        start: computed.expectedMarketReturn,
        end: computed.impliedMrp,
        valueLabel: `−${(params.riskFreeRate * 100).toFixed(2)}%`,
        fill: 'var(--semantic-negative)',
        kind: 'sub',
      },
      {
        id: 'implied-mrp',
        label: 'Implied MRP',
        start: 0,
        end: computed.impliedMrp,
        valueLabel: `${(computed.impliedMrp * 100).toFixed(2)}%`,
        fill:
          computed.impliedMrp >= 0
            ? 'var(--semantic-positive)'
            : 'var(--semantic-negative)',
        kind: 'total',
      },
    ];

    return (
      <WaterfallChart
        title="Forward-looking implied market risk premium waterfall"
        bars={impliedBars}
        yAxisLabel="Annualized rate (%)"
        height={height}
        legend={[
          { label: 'Forward dividend yield (D₁/P₀)', colorVar: 'var(--accent-primary)' },
          { label: 'Long-run dividend growth (gₗ,m)', colorVar: 'var(--series-secondary)' },
          { label: 'Less risk-free rate (−r_f)', colorVar: 'var(--semantic-negative)' },
          { label: 'Implied equity MRP', colorVar: 'var(--semantic-positive)' },
        ]}
      />
    );
  }

  // Mode 0: Hamada pure-play U-shape bridge + leverage line
  const bridgeBars = [
    {
      id: 'comps',
      label: 'β_L,Comps',
      value: params.compsBetaLevered,
      detail: `D/MVE ${params.compsDebtToMve.toFixed(2)}x`,
      fill: 'var(--accent-primary)',
    },
    {
      id: 'unlevered',
      label: 'β_u (Asset)',
      value: computed.betaUnlevered,
      detail: 'D/MVE 0.00x',
      fill: 'var(--semantic-positive)',
    },
    {
      id: 'firm',
      label: 'β_L,firm',
      value: computed.betaRelevered,
      detail: `D/MVE ${params.targetDebtToMve.toFixed(2)}x`,
      fill: 'var(--series-secondary)',
    },
  ];
  const bridgeMax = Math.max(
    1.8,
    ...bridgeBars.map((b) => b.value),
  ) * 1.24;
  const lineMax = Math.max(
    bridgeMax,
    ...computed.hamadaLeverageCurve.map((d) => d.betaLeveredFirm),
  ) * 1.1;

  const topPlotH = Math.max(190, Math.round(height * 0.56));
  const bottomPlotH = Math.max(150, height - topPlotH - 36);

  return (
    <div className="space-y-3">
      {/* U-shape step bridge: β_L,Comps -> β_u -> β_L,firm */}
      <PlotFrame
        title="Hamada pure-play bridge from peer levered beta down to unlevered asset beta and up to target firm beta"
        height={topPlotH}
        margin={{ top: 24, right: 24, bottom: 52, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: bridgeBars.map((b) => b.label),
            range: [0, innerWidth],
            padding: 0.42,
          });
          const yScale = scaleLinear<number>({
            domain: [0, bridgeMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const barBoxes: CalloutBox[] = [];
          const stepPoints: Array<{ x: number; y: number }> = [];
          const calloutRequests: CalloutRequest[] = [];

          for (const bar of bridgeBars) {
            const bx = xScale(bar.label) ?? 0;
            const bw = xScale.bandwidth();
            const by = yScale(bar.value);
            const bh = Math.max(0, innerHeight - by);
            barBoxes.push({ x: bx, y: by, width: bw, height: bh });
            stepPoints.push({ x: bx + bw / 2, y: by });

            calloutRequests.push({
              id: bar.id,
              target: { x: bx + bw / 2, y: by },
              lines: [
                { text: bar.value.toFixed(2), fill: bar.fill },
                ...(!isCompact
                  ? [{ text: bar.detail, fill: 'var(--text-secondary)' }]
                  : []),
              ],
              preferredPlacements: ['above', 'right', 'left'],
              priority: bar.id === 'unlevered' ? 10 : 6,
              fontSize: 11,
              lineHeight: 13,
              padX: 6,
              padY: 3,
              gapX: 0,
              gapY: 6,
            });
          }

          const callouts = isCompact
            ? []
            : resolveCalloutLayout({
                requests: calloutRequests,
                avoidBoxes: barBoxes,
                innerWidth,
                innerHeight,
                boxMargin: 4,
                edgePad: 6,
              });

          const betaUY = yScale(computed.betaUnlevered);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={4}
              />

              {/* Pure business-risk floor */}
              <line
                x1={0}
                x2={innerWidth}
                y1={betaUY}
                y2={betaUY}
                stroke="var(--semantic-positive)"
                strokeWidth={1}
                strokeDasharray="4,4"
                strokeOpacity={0.75}
              />

              {/* Pillars */}
              {bridgeBars.map((bar, idx) => {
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
                    fill={bar.fill}
                    fillOpacity={0.86}
                  />
                );
              })}

              {/* U-shape bridge polyline */}
              <LinePath
                data={stepPoints}
                x={(d) => d.x}
                y={(d) => d.y}
                stroke="var(--text-primary)"
                strokeWidth={1.75}
                strokeDasharray="3,3"
              />
              {stepPoints.map((pt, idx) => (
                <circle
                  key={`dot-${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth={1.75}
                />
              ))}

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={4}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => Number(v).toFixed(1)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Beta (β)"
                labelOffset={38}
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
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
              />
            </Group>
          );
        }}
      </PlotFrame>

      {/* Secondary leverage sensitivity line: β_L vs D/MVE */}
      <PlotFrame
        title="Hamada relevered beta as a linear function of target debt-to-equity ratio"
        height={bottomPlotH}
        margin={{ top: 18, right: 24, bottom: 52, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, 2.5],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, lineMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const firmPt = {
            x: xScale(Math.min(2.5, Math.max(0, params.targetDebtToMve))),
            y: yScale(computed.betaRelevered),
          };
          const compPt = {
            x: xScale(Math.min(2.5, Math.max(0, params.compsDebtToMve))),
            y: yScale(params.compsBetaLevered),
          };
          const zeroPt = { x: xScale(0), y: yScale(computed.betaUnlevered) };

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={3}
              />

              <LinePath
                data={computed.hamadaLeverageCurve}
                x={(d) => xScale(d.dToMve)}
                y={(d) => yScale(d.betaLeveredFirm)}
                stroke="var(--series-secondary)"
                strokeWidth={2}
              />

              {/* Reference drop line for active firm D/MVE */}
              <line
                x1={firmPt.x}
                x2={firmPt.x}
                y1={firmPt.y}
                y2={innerHeight}
                stroke="var(--series-secondary)"
                strokeWidth={1}
                strokeDasharray="3,3"
                strokeOpacity={0.65}
              />

              <circle
                cx={zeroPt.x}
                cy={zeroPt.y}
                r={4}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />
              <circle
                cx={compPt.x}
                cy={compPt.y}
                r={4.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />
              <circle
                cx={firmPt.x}
                cy={firmPt.y}
                r={5.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {!isCompact && (
                <text
                  x={firmPt.x > innerWidth - 155 ? firmPt.x - 10 : firmPt.x + 10}
                  y={Math.max(14, firmPt.y - 6)}
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                  textAnchor={firmPt.x > innerWidth - 155 ? 'end' : 'start'}
                >
                  Target ({params.targetDebtToMve.toFixed(2)}x, {computed.betaRelevered.toFixed(2)})
                </text>
              )}

              <AxisLeft
                scale={yScale}
                numTicks={3}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => Number(v).toFixed(1)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="β_L(D/MVE)"
                labelOffset={38}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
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
                tickFormat={(v) => `${Number(v).toFixed(1)}x`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label={`Target firm D/MVE at tax rate t_f = ${(params.targetTaxRate * 100).toFixed(0)}%`}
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

      {/* Quiet inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Peer average levered beta (β_L,Comps)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          Unlevered asset beta (β_u)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Target relevered beta (β_L,firm)
        </span>
      </div>
    </div>
  );
}
