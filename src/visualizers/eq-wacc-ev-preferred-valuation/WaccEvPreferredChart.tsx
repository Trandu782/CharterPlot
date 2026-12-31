'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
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
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useEqPreferredGrid } from '@/engine/use-surface-grid';
import {
  computePreferredPriceGrid,
  DEFAULT_WACC_PREFERRED_PARAMS,
  PREFERRED_CURVE_RP_MAX,
  PREFERRED_CURVE_RP_MIN,
  WACC_PREFERRED_VIEW_MODES,
  type WaccEvPreferredParams,
  type WaccEvPreferredResult,
} from '@/math/equities/wacc-ev-preferred';

export function WaccEvPreferredChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<WaccEvPreferredParams, WaccEvPreferredResult>) {
  const { faceValue, dividendRate } = params;
  const fallbackHeatmapGrid = useMemo(
    () => computePreferredPriceGrid({ ...DEFAULT_WACC_PREFERRED_PARAMS, faceValue, dividendRate }, 26),
    [faceValue, dividendRate],
  );
  const heatmapGrid = useEqPreferredGrid(
    params,
    fallbackHeatmapGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Preferred required return (rₚ) · Click any cell to jump"
        yLabel="Maturity horizon (years)"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${Math.round(y)}y`}
        formatValue={(v) => `$${v.toFixed(2)}`}
        formatLegendValue={(v) => `$${v.toFixed(0)}`}
        xShortLabel="rₚ"
        yShortLabel="n"
        valuePrefix="IV "
        currentX={computed.preferred.requiredReturn}
        currentY={computed.preferred.maturityYears}
        footnote={`Par FV = $${computed.preferred.faceValue.toFixed(0)} · Fixed dividend D = $${computed.preferred.annualDividend.toFixed(2)}`}
        ariaLabel="Sensitivity heatmap of finite-maturity preferred stock value across required return and maturity"
        height={height}
        onSelectPoint={(rp, n) =>
          onChangeParams({
            preferredRequiredReturn: Math.round(rp * 400) / 400,
            maturityYears: Math.max(1, Math.min(50, Math.round(n))),
          })
        }
      />
    );
  }

  if (computed.activeViewMode === WACC_PREFERRED_VIEW_MODES.PARITY) {
    return <ParityBridgeChart computed={computed} height={height} />;
  }

  if (computed.activeViewMode === WACC_PREFERRED_VIEW_MODES.DISTRESS) {
    return <DistressWeightChart computed={computed} height={height} />;
  }

  return <PreferredCurveChart computed={computed} height={height} />;
}

function PreferredCurveChart({
  computed,
  height,
}: {
  computed: WaccEvPreferredResult;
  height: number;
}) {
  const pref = computed.preferred;
  const maxFinite = Math.max(...pref.curve.map((pt) => pt.finitePrice));
  // Cap perpetual curve display at 2.8x par so mid-range curvature remains readable
  const yCeiling = Math.max(pref.faceValue * 1.4, maxFinite * 1.15, pref.finiteIntrinsicValue * 1.15);
  const yMax = Math.min(pref.faceValue * 3.0, yCeiling);
  const yMin = Math.max(0, Math.min(...pref.curve.map((pt) => pt.perpetualPrice)) * 0.85);

  const parStatus =
    Math.abs(pref.finiteVsParPct) < 0.001
      ? 'At par'
      : pref.finiteVsParPct > 0
        ? 'Premium'
        : 'Discount';

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Finite ({pref.maturityYears}y) vs perpetual preferred price–yield curve
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {parStatus} · D = ${pref.annualDividend.toFixed(2)} · Gap (Perp − Fin){' '}
          {pref.perpMinusFinite >= 0 ? '+' : ''}${pref.perpMinusFinite.toFixed(2)}
        </span>
      </div>

      <PlotFrame
        title="Finite-maturity versus perpetual preferred stock price across required return"
        height={Math.max(280, height - 52)}
        margin={{ top: 24, right: 24, bottom: 58, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [PREFERRED_CURVE_RP_MIN, PREFERRED_CURVE_RP_MAX],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const clampedActiveRp = Math.min(
            PREFERRED_CURVE_RP_MAX,
            Math.max(PREFERRED_CURVE_RP_MIN, pref.requiredReturn),
          );
          const ax = xScale(clampedActiveRp);
          const finY = yScale(Math.min(yMax, Math.max(yMin, pref.finiteIntrinsicValue)));
          const perpY = yScale(Math.min(yMax, Math.max(yMin, pref.perpetualIntrinsicValue)));
          const parY = yScale(pref.faceValue);

          const avoidPoints: CalloutPoint[] = [
            { x: ax, y: finY },
            { x: ax, y: perpY },
          ];
          const curveSamples: CalloutPoint[] = [];
          for (let i = 0; i < pref.curve.length; i += 4) {
            const pt = pref.curve[i];
            if (!pt) continue;
            curveSamples.push({ x: xScale(pt.rp), y: yScale(Math.min(yMax, pt.finitePrice)) });
            curveSamples.push({ x: xScale(pt.rp), y: yScale(Math.min(yMax, pt.perpetualPrice)) });
          }

          const calloutRequests: CalloutRequest[] = [];
          if (!isCompact) {
            calloutRequests.push(
              {
                id: 'finite-pt',
                target: { x: ax, y: finY },
                lines: [
                  {
                    text: `Finite ${pref.maturityYears}y: $${pref.finiteIntrinsicValue.toFixed(2)}`,
                    fill: 'var(--accent-primary)',
                  },
                ],
                preferredPlacements: ['top-right', 'above', 'top-left'],
                priority: 10,
                stroke: 'var(--accent-primary)',
              },
              {
                id: 'perp-pt',
                target: { x: ax, y: perpY },
                lines: [
                  {
                    text: `Perp: $${pref.perpetualIntrinsicValue.toFixed(2)}`,
                    fill: 'var(--series-secondary)',
                  },
                ],
                preferredPlacements: ['bottom-left', 'below', 'bottom-right'],
                priority: 8,
                stroke: 'var(--series-secondary)',
              },
            );
          }

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
            boxMargin: 8,
            edgePad: 6,
          });

          const perpClippedData = pref.curve.filter((pt) => pt.perpetualPrice <= yMax * 1.02);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Par value reference line */}
              {pref.faceValue >= yMin && pref.faceValue <= yMax && (
                <>
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={parY}
                    y2={parY}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />
                  <text
                    x={innerWidth - 6}
                    y={Math.max(12, parY - 6)}
                    textAnchor="end"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Par FV ${pref.faceValue.toFixed(0)}
                  </text>
                </>
              )}

              {/* Active required return vertical guide */}
              <line
                x1={ax}
                x2={ax}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-hairline)"
                strokeWidth={1}
                strokeDasharray="3,3"
              />

              {/* Perpetual curve */}
              <LinePath
                data={perpClippedData}
                x={(d) => xScale(d.rp)}
                y={(d) => yScale(d.perpetualPrice)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={2}
                strokeDasharray="5,3"
                fill="none"
              />

              {/* Finite maturity curve */}
              <LinePath
                data={pref.curve}
                x={(d) => xScale(d.rp)}
                y={(d) => yScale(Math.min(yMax, d.finitePrice))}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
                fill="none"
              />

              {/* Active markers */}
              <circle
                cx={ax}
                cy={perpY}
                r={4.5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />
              <circle
                cx={ax}
                cy={finY}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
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
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                numTicks={isCompact ? 4 : 7}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${(Number(v) * 100).toFixed(1)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Preferred required return (rₚ)"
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
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          Finite maturity ({pref.maturityYears} yrs)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Perpetual preferred (D / rₚ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t border-dashed border-[var(--border-strong)]" />
          Par face value (FV)
        </span>
      </div>
    </div>
  );
}

function ParityBridgeChart({
  computed,
  height,
}: {
  computed: WaccEvPreferredResult;
  height: number;
}) {
  const p = computed.parity;
  const maxVal = Math.max(10, p.firmValue * 1.24);
  const categories = ['FCFE + Debt', 'FCFF / WACC Check'];
  const debtPct = p.debtWeight * 100;
  const eqPct = p.equityWeight * 100;

  return (
    <div>
      <div className="mb-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Capital structure parity: FV = {p.firmValue.toFixed(1)}M · Implied g_FCFF ={' '}
            {(p.impliedFcffGrowth * 100).toFixed(2)}%
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Equity {eqPct.toFixed(1)}% · Debt {debtPct.toFixed(1)}%
            {p.waccClamped ? ' · WACC clamped to rₑ' : ''}
          </span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-[4px] bg-[var(--bg-raised)]">
          <div
            className="h-full bg-[var(--accent-primary)] transition-[width] duration-200"
            style={{ width: `${Math.max(0, Math.min(100, eqPct))}%` }}
          />
          <div
            className="h-full bg-[var(--series-secondary)] transition-[width] duration-200"
            style={{ width: `${Math.max(0, Math.min(100, debtPct))}%` }}
          />
        </div>
      </div>

      <PlotFrame
        title="Stacked Debt plus FCFE Equity value reconciled to constant-growth FCFF Firm Value"
        height={Math.max(270, height - 64)}
        margin={{ top: 28, right: 24, bottom: 58, left: 64 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: categories,
            range: [0, innerWidth],
            padding: 0.36,
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxVal],
            range: [innerHeight, 0],
            nice: true,
          });

          const bw = xScale.bandwidth();
          const leftX = xScale(categories[0] ?? '') ?? 0;
          const rightX = xScale(categories[1] ?? '') ?? 0;

          const eqTop = yScale(p.ivFcfe);
          const eqH = Math.max(0, innerHeight - eqTop);
          const fvTop = yScale(p.firmValue);
          const debtH = Math.max(0, eqTop - fvTop);

          const checkTop = yScale(p.fcffCheckFirmValue);
          const checkH = Math.max(0, innerHeight - checkTop);

          const avoidBoxes: CalloutBox[] = [
            { x: leftX, y: fvTop, width: bw, height: debtH + eqH },
            { x: rightX, y: checkTop, width: bw, height: checkH },
          ];

          const calloutRequests: CalloutRequest[] = [];
          if (!isCompact) {
            calloutRequests.push(
              {
                id: 'left-total',
                target: { x: leftX + bw / 2, y: fvTop },
                lines: [
                  { text: `FV ${p.firmValue.toFixed(1)}M`, fill: 'var(--text-primary)' },
                  {
                    text: `Eq ${p.ivFcfe.toFixed(1)} + D ${p.marketValueDebt.toFixed(0)}`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['above'],
                priority: 10,
              },
              {
                id: 'right-total',
                target: { x: rightX + bw / 2, y: checkTop },
                lines: [
                  {
                    text: `FV ${p.fcffCheckFirmValue.toFixed(1)}M`,
                    fill: 'var(--semantic-positive)',
                  },
                  {
                    text: `g_FCFF ${(p.impliedFcffGrowth * 100).toFixed(2)}%`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['above'],
                priority: 9,
                stroke: 'var(--semantic-positive)',
              },
            );
          }

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidBoxes,
            innerWidth,
            innerHeight,
            boxMargin: 8,
            edgePad: 6,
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

              {/* Parity horizontal tie-line */}
              <line
                x1={leftX + bw}
                x2={rightX}
                y1={fvTop}
                y2={checkTop}
                stroke="var(--semantic-positive)"
                strokeWidth={1.5}
                strokeDasharray="4,4"
              />

              {/* Left stack: Equity (IV_FCFE) */}
              <rect
                x={leftX}
                y={eqTop}
                width={bw}
                height={eqH}
                rx={3}
                fill="var(--accent-primary)"
                fillOpacity={0.9}
              />

              {/* Left stack: Debt (MV_Debt) */}
              {debtH > 0 && (
                <rect
                  x={leftX}
                  y={fvTop}
                  width={bw}
                  height={Math.max(1, debtH - 1)}
                  rx={3}
                  fill="var(--series-secondary)"
                  fillOpacity={0.92}
                />
              )}

              {/* Right bar: FCFF / WACC check */}
              <rect
                x={rightX}
                y={checkTop}
                width={bw}
                height={checkH}
                rx={3}
                fill="var(--semantic-positive)"
                fillOpacity={0.85}
              />

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}M`}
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
                label="Reconciled firm value (millions)"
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
          Equity value (IV_FCFE at rₑ = {(p.requiredReturn * 100).toFixed(2)}%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Market value of debt (MV_Debt)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          FCFF/WACC check (WACC = {(p.effectiveWacc * 100).toFixed(2)}%)
        </span>
      </div>
    </div>
  );
}

function DistressWeightChart({
  computed,
  height,
}: {
  computed: WaccEvPreferredResult;
  height: number;
}) {
  const d = computed.distress;
  const yMax = Math.max(10, Math.max(d.ivSurvival, d.ivLiquidation) * 1.18);
  const yMin = Math.max(0, Math.min(d.ivSurvival, d.ivLiquidation) * 0.8);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Linear distress probability weighting across survival probability
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          IV_surv {d.ivSurvival.toFixed(1)}M · Weighted {d.ivWeighted.toFixed(2)}M · Haircut −
          {(d.expectedHaircutPct * 100).toFixed(1)}%
        </span>
      </div>

      <PlotFrame
        title="Probability-weighted equity intrinsic value across survival probability from 0 to 100 percent"
        height={Math.max(280, height - 52)}
        margin={{ top: 24, right: 24, bottom: 58, left: 68 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, 1],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const px = xScale(d.survivalProb);
          const py = yScale(d.ivWeighted);
          const survY = yScale(d.ivSurvival);
          const liqY = yScale(d.ivLiquidation);

          const avoidPoints: CalloutPoint[] = [
            { x: px, y: py },
            { x: innerWidth, y: survY },
            { x: 0, y: liqY },
          ];
          const curveSamples: CalloutPoint[] = d.curve
            .filter((_, idx) => idx % 2 === 0)
            .map((pt) => ({ x: xScale(pt.survivalProb), y: yScale(pt.weightedValue) }));

          const calloutRequests: CalloutRequest[] = [];
          if (!isCompact) {
            calloutRequests.push({
              id: 'weighted-pt',
              target: { x: px, y: py },
              lines: [
                {
                  text: `Weighted IV: ${d.ivWeighted.toFixed(2)}M`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `p_surv ${(d.survivalProb * 100).toFixed(1)}% · p_dist ${(d.distressProb * 100).toFixed(1)}%`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'bottom-right', 'above'],
              priority: 10,
              stroke: 'var(--accent-primary)',
            });
          }

          const callouts = resolveCalloutLayout({
            requests: calloutRequests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
            boxMargin: 8,
            edgePad: 6,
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

              {/* Survival ceiling reference */}
              <line
                x1={0}
                x2={innerWidth}
                y1={survY}
                y2={survY}
                stroke="var(--semantic-positive)"
                strokeWidth={1.2}
                strokeDasharray="4,4"
              />

              {/* Liquidation floor reference */}
              <line
                x1={0}
                x2={innerWidth}
                y1={liqY}
                y2={liqY}
                stroke="var(--series-secondary)"
                strokeWidth={1.2}
                strokeDasharray="4,4"
              />

              {/* Linear interpolation segment */}
              <LinePath
                data={d.curve}
                x={(pt) => xScale(pt.survivalProb)}
                y={(pt) => yScale(pt.weightedValue)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
                fill="none"
              />

              {/* Haircut vertical drop guide */}
              <line
                x1={px}
                x2={px}
                y1={survY}
                y2={py}
                stroke="var(--semantic-negative)"
                strokeWidth={1.5}
                strokeDasharray="3,3"
              />

              {/* Active point */}
              <circle
                cx={px}
                cy={py}
                r={5.5}
                fill="var(--accent-primary)"
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              />

              {/* Endpoints */}
              <circle
                cx={0}
                cy={liqY}
                r={4}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={1}
              />
              <circle
                cx={innerWidth}
                cy={survY}
                r={4}
                fill="var(--semantic-positive)"
                stroke="var(--bg-surface)"
                strokeWidth={1}
              />

              <ChartCalloutLayer callouts={callouts} />

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}M`}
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
                label="Going-concern survival probability (p_surv)"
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
          <span className="inline-block h-0.5 w-4 bg-[var(--accent-primary)]" />
          Probability-weighted IV
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t border-dashed border-[var(--semantic-positive)]" />
          Going-concern IV_survival ({d.ivSurvival.toFixed(1)}M)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 border-t border-dashed border-[var(--series-secondary)]" />
          Liquidation floor ({d.ivLiquidation.toFixed(0)}M)
        </span>
      </div>
    </div>
  );
}
