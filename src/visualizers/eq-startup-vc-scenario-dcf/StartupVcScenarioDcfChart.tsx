'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { LinePath } from '@visx/shape';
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
import { useEqStartupVcGrid } from '@/engine/use-surface-grid';
import {
  computeStartupVcGrid,
  type StartupVcParams,
  type StartupVcResult,
} from '@/math/equities/startup-vc-scenario-dcf';

export function StartupVcScenarioDcfChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<StartupVcParams, StartupVcResult>) {
  const fallbackHeatmapGrid = useMemo(() => computeStartupVcGrid(params, 26), [params]);
  const heatmapGrid = useEqStartupVcGrid(
    params,
    fallbackHeatmapGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    if (computed.mode === 0) {
      return (
        <Heatmap2D
          grid={heatmapGrid}
          xLabel="Target ROI multiple (x) · Click any valid cell to jump"
          yLabel="Exit P/S multiple (x)"
          formatX={(x) => `${x.toFixed(1)}x`}
          formatY={(y) => `${y.toFixed(1)}x`}
          formatValue={(v) => `${v.toFixed(1)}M`}
          formatLegendValue={(v) => `${v.toFixed(0)}M`}
          xShortLabel="ROI"
          yShortLabel="P/S"
          valuePrefix="Pre-money "
          currentX={params.targetRoi}
          currentY={params.exitPsMultiple}
          undefinedLabel="Pre-money ≤ 0 (check ≥ post-money)"
          footnote={`Hatched region: Pre-money ≤ 0 · Exit rev ${computed.vc.exitRevenue.toFixed(0)}M · Check ${computed.vc.newEquity.toFixed(0)}M`}
          ariaLabel="Pre-money valuation heatmap across target ROI and exit P/S multiple"
          height={height}
          onSelectPoint={(roi, ps) =>
            onChangeParams({
              targetRoi: Math.round(roi * 2) / 2,
              exitPsMultiple: Math.round(ps * 4) / 4,
            })
          }
        />
      );
    }

    if (computed.mode === 1) {
      return (
        <Heatmap2D
          grid={heatmapGrid}
          xLabel="Folium WACC · Click any valid cell to jump"
          yLabel="Terminal FCFF scale (x)"
          formatX={(x) => `${(x * 100).toFixed(2)}%`}
          formatY={(y) => `${y.toFixed(2)}x`}
          formatValue={(v) => `EUR ${v.toFixed(1)}M`}
          formatLegendValue={(v) => `${v.toFixed(0)}M`}
          xShortLabel="WACC"
          yShortLabel="Scale"
          valuePrefix="Equity "
          currentX={params.foliumWacc}
          currentY={params.foliumFcffScale}
          undefinedLabel="Divergent (FCFF SGR ≥ WACC − 25 bps)"
          footnote="Hatched region: FCFF SGR ≥ WACC − 25 bps · Folium debt EUR 90M · Market cap EUR 200M"
          ariaLabel="Folium AG equity value heatmap across WACC and terminal FCFF scale"
          height={height}
          onSelectPoint={(wacc, scale) =>
            onChangeParams({
              foliumWacc: Math.round(wacc * 400) / 400,
              foliumFcffScale: Math.round(scale * 20) / 20,
            })
          }
        />
      );
    }

    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Cost of equity (rₑ) · Click any valid cell to jump"
        yLabel="Market cap Pₜ (M)"
        formatX={(x) => `${(x * 100).toFixed(2)}%`}
        formatY={(y) => `${(y / 1000).toFixed(0)}B`}
        formatValue={(v) => `${(v * 100).toFixed(2)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(1)}%`}
        xShortLabel="rₑ"
        yShortLabel="Pₜ"
        valuePrefix="Implied gₗ "
        currentX={params.merlionCostOfEquity}
        currentY={params.merlionMarketCap}
        undefinedLabel="Undefined (Pₜ ≤ explicit FCFE PV)"
        footnote={`Merlion Microtech · Explicit horizon n = ${computed.impliedGl.horizonYears} yrs · Analyst A ${(computed.impliedGl.analystA.impliedGl * 100).toFixed(2)}% vs B ${(computed.impliedGl.analystB.impliedGl * 100).toFixed(2)}%`}
        ariaLabel="Implied long-run growth heatmap across cost of equity and market capitalization"
        height={height}
        onSelectPoint={(re, pt) =>
          onChangeParams({
            merlionCostOfEquity: Math.round(re * 400) / 400,
            merlionMarketCap: Math.round(pt / 500) * 500,
          })
        }
      />
    );
  }

  // Primary 2D — Mode 0: Start-Up VC Pre/Post-Money Bar + ROI-to-IRR Curve
  if (computed.mode === 0) {
    const { vc } = computed;
    const prePct = vc.postMoney > 0 ? Math.max(0, Math.min(100, (vc.preMoney / vc.postMoney) * 100)) : 0;
    const newPct = Math.max(0, Math.min(100, vc.ownershipPct * 100));
    const maxIrr = Math.max(0.8, ...vc.roiIrrCurve.map((pt) => pt.irr), vc.impliedIrr);
    const distressRatio =
      vc.postMoney > 0
        ? Math.max(0, Math.min(100, (vc.distressWeightedValue / vc.postMoney) * 100))
        : 0;

    return (
      <div>
        {/* Stacked Pre-Money vs New Equity = Post-Money composition bar */}
        <div className="mb-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              Post-money valuation {vc.postMoney.toFixed(2)}M = Pre-money {vc.preMoney.toFixed(2)}M + New equity {vc.effectiveNewEquity.toFixed(2)}M
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              Founders {prePct.toFixed(2)}% · New investor {newPct.toFixed(2)}%
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-[4px] bg-[var(--bg-raised)]">
            <div
              className="h-full bg-[var(--accent-primary)] transition-[width] duration-200"
              style={{ width: `${prePct}%` }}
            />
            <div
              className="h-full bg-[var(--series-secondary)] transition-[width] duration-200"
              style={{ width: `${newPct}%` }}
            />
          </div>

          {vc.pDistress > 0 && (
            <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[var(--text-secondary)]">
                  Distress-weighted value ({((1 - vc.pDistress) * 100).toFixed(0)}% going concern + {(vc.pDistress * 100).toFixed(0)}% PV liquidation {vc.pvDistress.toFixed(2)}M)
                </span>
                <span className="font-mono-num font-medium text-[var(--text-primary)]">
                  {vc.distressWeightedValue.toFixed(2)}M ({vc.distressDrag.toFixed(2)}M)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-[3px] bg-[var(--bg-raised)]">
                <div
                  className="h-full bg-[var(--semantic-positive)] transition-[width] duration-200"
                  style={{ width: `${distressRatio}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <PlotFrame
          title="Venture capital annualized IRR versus target ROI multiple"
          height={Math.max(260, height - (vc.pDistress > 0 ? 110 : 72))}
          margin={{ top: 20, right: 24, bottom: 56, left: 60 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [2, 30],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [0, maxIrr * 1.15],
              range: [innerHeight, 0],
              nice: true,
            });

            const activeX = xScale(Math.min(30, Math.max(2, vc.targetRoi)));
            const activeY = yScale(vc.impliedIrr);
            const curveSamples: CalloutPoint[] = vc.roiIrrCurve.map((pt) => ({
              x: xScale(pt.roi),
              y: yScale(pt.irr),
            }));

            const calloutRequests: CalloutRequest[] = [
              {
                id: 'vc-active',
                target: { x: activeX, y: activeY },
                lines: [
                  {
                    text: `ROI ${vc.targetRoi.toFixed(1)}x -> IRR ${(vc.impliedIrr * 100).toFixed(2)}%`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text:
                      vc.pDistress > 0
                        ? `Weighted IV ${vc.distressWeightedValue.toFixed(2)}M`
                        : `Pre-money ${vc.preMoney.toFixed(1)}M (${(vc.ownershipPct * 100).toFixed(1)}% stake)`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['top-left', 'bottom-right', 'top-right'],
                priority: 10,
                stroke: 'var(--accent-primary)',
              },
            ];

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidPoints: [{ x: activeX, y: activeY }],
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
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Crosshair to active ROI / IRR */}
                <line
                  x1={activeX}
                  x2={activeX}
                  y1={activeY}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeDasharray="3,3"
                  strokeWidth={1}
                />
                <line
                  x1={0}
                  x2={activeX}
                  y1={activeY}
                  y2={activeY}
                  stroke="var(--border-strong)"
                  strokeDasharray="3,3"
                  strokeWidth={1}
                />

                {/* ROI-to-IRR curve */}
                <LinePath
                  data={vc.roiIrrCurve}
                  x={(d) => xScale(d.roi)}
                  y={(d) => yScale(d.irr)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.25}
                  curve={curveMonotoneX}
                />

                {/* Active operating marker */}
                <circle
                  cx={activeX}
                  cy={activeY}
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
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Annualized IRR"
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
                  tickFormat={(v) => `${Number(v).toFixed(0)}x`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label={`Target ROI multiple over ${vc.horizonYears}-year horizon`}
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
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Pre-money equity &amp; ROI-to-IRR curve
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            New equity check ({(vc.ownershipPct * 100).toFixed(2)}% ownership)
          </span>
        </div>
      </div>
    );
  }

  // Primary 2D — Mode 1: Folium AG 4-Scenario Horizontal Equity-Value Range Bars vs EUR 200M Market Cap
  if (computed.mode === 1) {
    const { folium } = computed;
    const rows = [
      ...folium.scenarios.map((s) => ({
        id: s.id,
        label: s.label,
        equityValue: s.equityValue,
        detail: `EBIT ${(s.ebitMarginY5 * 100).toFixed(1)}% · Wt ${(s.probability * 100).toFixed(0)}%`,
        kind: 'scenario' as const,
      })),
      {
        id: 'active-model',
        label: 'Active DCF',
        equityValue: folium.equityValue,
        detail: `WACC ${(folium.wacc * 100).toFixed(2)}% · SGR ${(folium.effectiveSgr * 100).toFixed(2)}%`,
        kind: 'active' as const,
      },
    ];

    const minVal = Math.min(-35, ...rows.map((r) => r.equityValue));
    const maxVal = Math.max(380, folium.marketCap + 40, ...rows.map((r) => r.equityValue) );

    return (
      <div>
        <div className="mb-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              Folium AG Active Equity EUR {folium.equityValue.toFixed(2)}M (Firm {folium.firmValue.toFixed(2)}M − 90M debt)
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              4-Scenario Prob-Weighted: EUR {folium.probabilityWeightedEquity.toFixed(2)}M vs EUR {folium.marketCap.toFixed(0)}M Market Cap
            </span>
          </div>
        </div>

        <PlotFrame
          title="Folium AG four-scenario equity value range versus EUR 200M market capitalization"
          height={Math.max(270, height - 64)}
          margin={{ top: 24, right: 28, bottom: 56, left: 88 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [minVal * 1.15, maxVal * 1.12],
              range: [0, innerWidth],
              nice: true,
            });
            const yScale = scaleBand<string>({
              domain: rows.map((r) => r.label),
              range: [0, innerHeight],
              padding: 0.3,
            });

            const zeroX = xScale(0);
            const mktCapX = xScale(folium.marketCap);
            const barBoxes: CalloutBox[] = [];
            const calloutRequests: CalloutRequest[] = [];

            for (const row of rows) {
              const y = yScale(row.label) ?? 0;
              const bh = yScale.bandwidth();
              const xEnd = xScale(row.equityValue);
              const bx = Math.min(zeroX, xEnd);
              const bw = Math.max(2, Math.abs(xEnd - zeroX));

              barBoxes.push({ x: bx, y, width: bw, height: bh });

              if (!isCompact || row.kind === 'active') {
                calloutRequests.push({
                  id: row.id,
                  target: { x: xEnd, y: y + bh / 2 },
                  lines: [
                    {
                      text: `${row.equityValue >= 0 ? '' : '−'}EUR ${Math.abs(row.equityValue).toFixed(2)}M`,
                      fill:
                        row.equityValue < 0
                          ? 'var(--semantic-negative)'
                          : row.kind === 'active'
                            ? 'var(--accent-primary)'
                            : 'var(--text-primary)',
                    },
                  ],
                  preferredPlacements: row.equityValue >= 0 ? ['right', 'left'] : ['right', 'above'],
                  priority: row.kind === 'active' ? 10 : 2,
                  fontSize: 11,
                  lineHeight: 13,
                  padX: 6,
                  padY: 3,
                  gapX: 8,
                  gapY: 4,
                  stroke: row.kind === 'active' ? 'var(--accent-primary)' : 'var(--border-hairline)',
                });
              }
            }

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidBoxes: barBoxes,
              innerWidth,
              innerHeight,
              boxMargin: 4,
              edgePad: 4,
            });

            return (
              <Group left={margin.left} top={margin.top}>
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 6}
                />

                {/* Zero equity threshold line */}
                <line
                  x1={zeroX}
                  x2={zeroX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1.25}
                />

                {/* EUR 200M market capitalization benchmark line */}
                <line
                  x1={mktCapX}
                  x2={mktCapX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.75}
                  strokeDasharray="5,4"
                />
                <text
                  x={mktCapX}
                  y={-7}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--series-secondary)"
                >
                  Market Cap EUR 200M
                </text>

                {/* Horizontal bars */}
                {rows.map((row, idx) => {
                  const box = barBoxes[idx];
                  if (!box) return null;
                  const fill =
                    row.equityValue < 0
                      ? 'var(--semantic-negative)'
                      : row.kind === 'active'
                        ? 'var(--accent-primary)'
                        : row.id === 'optimistic'
                          ? 'var(--semantic-positive)'
                          : 'var(--series-secondary)';
                  return (
                    <rect
                      key={row.id}
                      x={box.x}
                      y={box.y}
                      width={box.width}
                      height={box.height}
                      rx={4}
                      fill={fill}
                      fillOpacity={row.kind === 'active' ? 0.95 : 0.72}
                    />
                  );
                })}

                <ChartCalloutLayer callouts={callouts} />

                <AxisLeft
                  scale={yScale}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-primary)',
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
                  tickFormat={(v) => `${Number(v).toFixed(0)}M`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Folium AG estimated equity value (EUR millions)"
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
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Active DCF model (WACC &amp; FCFF scale)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Exhibit 31 scenarios &amp; EUR 200M market cap
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
            Negative equity (firm value below EUR 90M debt)
          </span>
        </div>
      </div>
    );
  }

  // Primary 2D — Mode 2: Merlion Microtech Implied Long-Run Growth g_l across n = 1..5
  const { impliedGl } = computed;
  const validPoints = impliedGl.horizonCurve.filter((pt) => pt.impliedGlValid);
  const yValues = [
    impliedGl.costOfEquity,
    ...validPoints.map((pt) => pt.impliedGl),
  ];
  const minY = Math.min(0, ...yValues) - 0.01;
  const maxY = Math.max(impliedGl.costOfEquity + 0.015, ...yValues);

  return (
    <div>
      <div className="mb-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {impliedGl.impliedGlValid
              ? `Merlion Microtech (n=${impliedGl.horizonYears}): Implied gₗ = ${(impliedGl.impliedGl * 100).toFixed(2)}% (rₑ ${(impliedGl.costOfEquity * 100).toFixed(2)}% − fwd FCFE yield ${(impliedGl.forwardFcfeYield * 100).toFixed(2)}%)`
              : `Market cap Pₜ (${impliedGl.marketCap.toFixed(0)}M) does not exceed explicit FCFE PV (${impliedGl.pvExplicit.toFixed(1)}M)`}
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Analyst A (n=3): {(impliedGl.analystA.impliedGl * 100).toFixed(2)}% · Analyst B (n=5): {(impliedGl.analystB.impliedGl * 100).toFixed(2)}%
          </span>
        </div>
      </div>

      <PlotFrame
        title="Merlion Microtech implied long-run FCFE growth rate across explicit forecast horizons"
        height={Math.max(270, height - 64)}
        margin={{ top: 22, right: 28, bottom: 56, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [1, 5],
            range: [18, innerWidth - 18],
          });
          const yScale = scaleLinear<number>({
            domain: [minY, maxY],
            range: [innerHeight, 0],
            nice: true,
          });

          const reY = yScale(impliedGl.costOfEquity);
          const avoidPoints: CalloutPoint[] = [];
          const curveSamples: CalloutPoint[] = [];

          for (const pt of validPoints) {
            const coord = { x: xScale(pt.n), y: yScale(pt.impliedGl) };
            avoidPoints.push(coord);
            curveSamples.push(coord);
          }

          const calloutRequests: CalloutRequest[] = [];
          if (impliedGl.analystA.impliedGlValid) {
            calloutRequests.push({
              id: 'analyst-a',
              target: {
                x: xScale(3),
                y: yScale(impliedGl.analystA.impliedGl),
              },
              lines: [
                {
                  text: `Analyst A (n=3): ${(impliedGl.analystA.impliedGl * 100).toFixed(2)}%`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `PV explicit ${impliedGl.analystA.pvExplicit.toFixed(0)}M`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-right', 'above', 'bottom-left'],
              priority: 9,
              stroke: 'var(--accent-primary)',
            });
          }

          if (impliedGl.analystB.impliedGlValid) {
            calloutRequests.push({
              id: 'analyst-b',
              target: {
                x: xScale(5),
                y: yScale(impliedGl.analystB.impliedGl),
              },
              lines: [
                {
                  text: `Analyst B (n=5): ${(impliedGl.analystB.impliedGl * 100).toFixed(2)}%`,
                  fill: 'var(--semantic-positive)',
                },
                {
                  text: `PV explicit ${impliedGl.analystB.pvExplicit.toFixed(0)}M`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-left', 'top-left', 'left'],
              priority: 9,
              stroke: 'var(--semantic-positive)',
            });
          }

          if (
            impliedGl.impliedGlValid &&
            impliedGl.horizonYears !== 3 &&
            impliedGl.horizonYears !== 5
          ) {
            calloutRequests.push({
              id: 'active-n',
              target: {
                x: xScale(impliedGl.horizonYears),
                y: yScale(impliedGl.impliedGl),
              },
              lines: [
                {
                  text: `Active (n=${impliedGl.horizonYears}): ${(impliedGl.impliedGl * 100).toFixed(2)}%`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['bottom-right', 'above', 'below'],
              priority: 10,
              stroke: 'var(--series-secondary)',
            });
          }

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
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
                numTicks={isCompact ? 4 : 5}
              />

              {/* Cost of equity r_e ceiling */}
              <line
                x1={0}
                x2={innerWidth}
                y1={reY}
                y2={reY}
                stroke="var(--series-secondary)"
                strokeWidth={1.5}
                strokeDasharray="5,4"
              />
              <text
                x={innerWidth - 4}
                y={Math.max(12, reY - 6)}
                textAnchor="end"
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--series-secondary)"
              >
                Cost of equity rₑ = {(impliedGl.costOfEquity * 100).toFixed(2)}%
              </text>

              {/* Horizon curve */}
              {validPoints.length > 1 && (
                <LinePath
                  data={validPoints}
                  x={(d) => xScale(d.n)}
                  y={(d) => yScale(d.impliedGl)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.25}
                  curve={curveMonotoneX}
                />
              )}

              {/* Vertical drop stems & horizon markers */}
              {validPoints.map((pt) => {
                const cx = xScale(pt.n);
                const cy = yScale(pt.impliedGl);
                const isActive = pt.n === impliedGl.horizonYears;
                const isAnalystA = pt.n === 3;
                const isAnalystB = pt.n === 5;
                const fill = isAnalystB
                  ? 'var(--semantic-positive)'
                  : isAnalystA
                    ? 'var(--accent-primary)'
                    : isActive
                      ? 'var(--series-secondary)'
                      : 'var(--text-secondary)';
                return (
                  <g key={pt.n}>
                    <line
                      x1={cx}
                      x2={cx}
                      y1={cy}
                      y2={innerHeight}
                      stroke="var(--border-hairline)"
                      strokeDasharray={isActive ? undefined : '2,3'}
                      strokeWidth={isActive ? 1.5 : 1}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isActive || isAnalystA || isAnalystB ? 6 : 4}
                      fill={fill}
                      stroke="var(--bg-surface)"
                      strokeWidth={2}
                    />
                  </g>
                );
              })}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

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
                label="Implied long-run growth (gₗ)"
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
                tickValues={[1, 2, 3, 4, 5]}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `n = ${Number(v)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Explicit FCFE forecast horizon (years)"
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
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Implied gₗ curve &amp; Analyst A (n = 3)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          Analyst B (n = 5, extended high-growth window)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Cost of equity ceiling (rₑ)
        </span>
      </div>
    </div>
  );
}
