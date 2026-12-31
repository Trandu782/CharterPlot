'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Area, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft, AxisRight } from '@visx/axis';
import { GridRows } from '@visx/grid';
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
import { useFsaProformaGrid } from '@/engine/use-surface-grid';
import {
  computeProformaFcffGrid,
  type ProformaModelOutput,
  type ProformaModelParams,
} from '@/math/fsa/proforma-model-fcff';

function formatSignedNumber(value: number, decimals = 0): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(decimals)}`;
}

function formatSignedPct(value: number, decimals = 1): string {
  const pct = value * 100;
  const sign = pct > 0 ? '+' : pct < 0 ? '-' : '';
  return `${sign}${Math.abs(pct).toFixed(decimals)}%`;
}

export function ProformaModelFcffChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<ProformaModelParams, ProformaModelOutput>) {
  const fallbackFcffGrid = useMemo(
    () =>
      computeProformaFcffGrid(
        {
          mode: params.mode,
          scenarioPreset: params.scenarioPreset,
          volumeGrowth: params.volumeGrowth,
          priceMixGrowth: params.priceMixGrowth,
          annualGmShiftBps: params.annualGmShiftBps,
          dohAnnualChange: params.dohAnnualChange,
          capexPctSales: params.capexPctSales,
          daPctPriorFa: params.daPctPriorFa,
          taxRate: params.taxRate,
          dividends: params.dividends,
          debtInterestRate: params.debtInterestRate,
        },
        26,
      ),
    [
      params.mode,
      params.scenarioPreset,
      params.volumeGrowth,
      params.priceMixGrowth,
      params.annualGmShiftBps,
      params.dohAnnualChange,
      params.capexPctSales,
      params.daPctPriorFa,
      params.taxRate,
      params.dividends,
      params.debtInterestRate,
    ],
  );
  const fcffGrid = useFsaProformaGrid(
    params,
    fallbackFcffGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={fcffGrid}
        xLabel="Organic revenue growth (g_org) · Click any cell to update (g_v, ΔGM)"
        yLabel="Annual margin shift (ΔGM, bps/yr)"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${y >= 0 ? '+' : ''}${y.toFixed(0)} bps`}
        formatValue={(v) => `EUR ${v.toFixed(0)}M`}
        formatLegendValue={(v) => `${v.toFixed(0)}M`}
        xShortLabel="g_org"
        yShortLabel="ΔGM"
        valuePrefix="3Y FCFF "
        currentX={computed.organicGrowth}
        currentY={params.annualGmShiftBps}
        footnote="Cumulative FY22E–FY24E FCFF (EUR M) holding working-capital days and CapEx intensity constant"
        ariaLabel="Cumulative 3-year FCFF sensitivity heatmap across organic revenue growth and annual gross margin shift"
        height={height}
        onSelectPoint={(nextOrgGrowth, nextGmBps) => {
          const denom = Math.max(0.5, 1 + params.priceMixGrowth);
          const impliedVol = (1 + nextOrgGrowth) / denom - 1;
          const snappedVol = Math.min(
            0.2,
            Math.max(-0.1, Math.round(impliedVol * 200) / 200),
          );
          const snappedGm = Math.min(
            250,
            Math.max(-200, Math.round(nextGmBps / 25) * 25),
          );
          onChangeParams({
            mode: 0,
            volumeGrowth: snappedVol,
            annualGmShiftBps: snappedGm,
          });
        }}
      />
    );
  }

  // Mode 1: Continental AG Cyclical Normalized Revenue (OLS Linear Trend)
  if (computed.mode === 1) {
    const ols = computed.normalizedRevenue;
    const plotHeight = Math.max(300, height - 88);
    const maxVal = Math.max(
      ...ols.points.map((pt) => Math.max(pt.actualRevenue ?? 0, pt.normalizedRevenue)),
      52,
    );
    const yMax = Math.ceil((maxVal * 1.14) / 5) * 5;

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {ols.company} · Cyclical actual revenue vs. OLS normalized trend (2011–2024E)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            R̂ = {ols.alpha.toFixed(2)} + {ols.beta.toFixed(2)}·t · R² = {(ols.rSquared * 100).toFixed(1)}% · 2018 true {formatSignedPct(ols.deviation2018TruePct)}
          </span>
        </div>

        <PlotFrame
          title="Continental AG historical revenue bars versus OLS linear normalized revenue trend from 2011 to 2024E"
          height={plotHeight}
          minHeight={260}
          margin={{ top: 24, right: 24, bottom: 52, left: 58 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleBand<string>({
              domain: ols.points.map((pt) => pt.label),
              range: [0, innerWidth],
              padding: 0.28,
            });
            const yScale = scaleLinear<number>({
              domain: [0, yMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const barWidth = xScale.bandwidth();
            const getCenterX = (label: string) => (xScale(label) ?? 0) + barWidth / 2;

            const pt2018 = ols.points.find((p) => p.year === 2018);
            const pt2020 = ols.points.find((p) => p.year === 2020);
            const pt2024 = ols.points[ols.points.length - 1];

            const avoidBoxes: CalloutBox[] = ols.points.map((pt) => {
              const x = xScale(pt.label) ?? 0;
              const topVal = pt.actualRevenue ?? pt.normalizedRevenue;
              const y = yScale(topVal);
              return { x, y, width: barWidth, height: Math.max(0, innerHeight - y) };
            });

            const curveSamples: CalloutPoint[] = ols.points.map((pt) => ({
              x: getCenterX(pt.label),
              y: yScale(pt.normalizedRevenue),
            }));

            const calloutRequests: CalloutRequest[] = [];
            if (pt2018 && pt2018.actualRevenue !== null && pt2018.deviationPct !== null) {
              calloutRequests.push({
                id: 'cont-2018',
                target: { x: getCenterX(pt2018.label), y: yScale(pt2018.actualRevenue) },
                lines: [
                  {
                    text: `2018: EUR ${pt2018.actualRevenue.toFixed(1)}B (${formatSignedPct(pt2018.deviationPct)})`,
                    fill: 'var(--semantic-positive)',
                  },
                  {
                    text: `Trend ${pt2018.normalizedRevenue.toFixed(1)}B · corrects -6.6% typo`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['top-left', 'above', 'top-right'],
                priority: 9,
                fontSize: 10.5,
                lineHeight: 14,
                padX: 7,
                padY: 4,
                gapX: 10,
                gapY: 12,
                stroke: 'var(--semantic-positive)',
              });
            }
            if (pt2020 && pt2020.actualRevenue !== null && pt2020.deviationPct !== null) {
              calloutRequests.push({
                id: 'cont-2020',
                target: { x: getCenterX(pt2020.label), y: yScale(pt2020.actualRevenue) },
                lines: [
                  {
                    text: `2020 trough: EUR ${pt2020.actualRevenue.toFixed(1)}B (${formatSignedPct(pt2020.deviationPct)})`,
                    fill: 'var(--semantic-negative)',
                  },
                  {
                    text: `Normalized trend: EUR ${pt2020.normalizedRevenue.toFixed(1)}B`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['bottom-right', 'top-right', 'below', 'above'],
                priority: 10,
                fontSize: 10.5,
                lineHeight: 14,
                padX: 7,
                padY: 4,
                gapX: 10,
                gapY: 12,
                stroke: 'var(--semantic-negative)',
              });
            }
            if (pt2024) {
              calloutRequests.push({
                id: 'cont-2024e',
                target: { x: getCenterX(pt2024.label), y: yScale(pt2024.normalizedRevenue) },
                lines: [
                  {
                    text: `2024E normalized: EUR ${pt2024.normalizedRevenue.toFixed(1)}B`,
                    fill: 'var(--accent-primary)',
                  },
                  {
                    text: 'Mid-cycle terminal base',
                    fill: 'var(--text-muted)',
                  },
                ],
                preferredPlacements: ['top-left', 'left', 'below'],
                priority: 8,
                fontSize: 10.5,
                lineHeight: 14,
                padX: 7,
                padY: 4,
                gapX: 10,
                gapY: 10,
                stroke: 'var(--accent-primary)',
              });
            }

            const callouts = resolveCalloutLayout({
              requests: calloutRequests,
              avoidBoxes,
              curveSamples,
              innerWidth,
              innerHeight,
              boxMargin: 8,
              edgePad: 6,
            });

            // Separator x-position between 2020 actual and 2021E forecast
            const x2020 = xScale('2020') ?? 0;
            const x2021 = xScale('2021E') ?? innerWidth;
            const dividerX = (x2020 + barWidth + x2021) / 2;

            return (
              <Group left={margin.left} top={margin.top}>
                {/* Subtle forecast horizon shading */}
                <rect
                  x={dividerX}
                  y={0}
                  width={Math.max(0, innerWidth - dividerX)}
                  height={innerHeight}
                  fill="var(--accent-primary)"
                  fillOpacity={0.035}
                />

                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Historical vs. Forecast vertical divider */}
                <line
                  x1={dividerX}
                  x2={dividerX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />
                {!isCompact && (
                  <text
                    x={dividerX + 6}
                    y={12}
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    Normalized forecast
                  </text>
                )}

                {/* Actual and forecast bars */}
                {ols.points.map((pt) => {
                  const x = xScale(pt.label) ?? 0;
                  if (pt.isForecast || pt.actualRevenue === null) {
                    const yNorm = yScale(pt.normalizedRevenue);
                    return (
                      <rect
                        key={pt.label}
                        x={x}
                        y={yNorm}
                        width={barWidth}
                        height={Math.max(0, innerHeight - yNorm)}
                        rx={2}
                        fill="var(--accent-primary)"
                        fillOpacity={0.11}
                        stroke="var(--accent-primary)"
                        strokeWidth={1}
                        strokeDasharray="3,2"
                      />
                    );
                  }

                  const yAct = yScale(pt.actualRevenue);
                  const isAbove = (pt.deviationPct ?? 0) >= 0;
                  const fillColor = isAbove
                    ? 'var(--semantic-positive)'
                    : 'var(--series-secondary)';
                  return (
                    <g key={pt.label}>
                      <rect
                        x={x}
                        y={yAct}
                        width={barWidth}
                        height={Math.max(0, innerHeight - yAct)}
                        rx={2}
                        fill={fillColor}
                        fillOpacity={0.26}
                        stroke={fillColor}
                        strokeWidth={1.1}
                      />
                      {!isCompact &&
                        pt.deviationPct !== null &&
                        pt.year !== 2018 &&
                        pt.year !== 2020 && (
                          <text
                            x={x + barWidth / 2}
                            y={Math.max(12, yAct - 5)}
                            textAnchor="middle"
                            fontSize={9.5}
                            fontFamily="var(--font-mono)"
                            fill={
                              isAbove
                                ? 'var(--semantic-positive)'
                                : 'var(--text-secondary)'
                            }
                          >
                            {formatSignedPct(pt.deviationPct, 1)}
                          </text>
                        )}
                    </g>
                  );
                })}

                {/* OLS Linear Trend Line */}
                <LinePath
                  data={ols.points}
                  x={(pt) => getCenterX(pt.label)}
                  y={(pt) => yScale(pt.normalizedRevenue)}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />

                {ols.points.map((pt) => (
                  <circle
                    key={`trend-dot-${pt.label}`}
                    cx={getCenterX(pt.label)}
                    cy={yScale(pt.normalizedRevenue)}
                    r={pt.isForecast ? 3.5 : 2.5}
                    fill={pt.isForecast ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                    stroke="var(--accent-primary)"
                    strokeWidth={1.6}
                  />
                ))}

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}B`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Revenue (EUR billions)"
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
                  tickValues={
                    isCompact
                      ? ['2011', '2014', '2017', '2020', '2024E']
                      : ols.points.map((p) => p.label)
                  }
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Fiscal year (historical actuals vs. OLS normalized forecast)"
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
            OLS linear trend (R̂_t)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive)]/25" />
            Actual above trend
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--series-secondary)] bg-[var(--series-secondary)]/25" />
            Actual below trend
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-dashed border-[var(--accent-primary)] bg-[var(--accent-primary)]/10" />
            2021E–2024E normalized forecast
          </span>
        </div>
      </div>
    );
  }

  // Mode 0: Rémy Cointreau 3-Statement Pro Forma + FCFF Scenario Fan + Live BS Check Badge
  const activeYears = computed.activeScenario.years;
  const baseYears = computed.referenceScenarios.base.years;
  const alt1Years = computed.referenceScenarios.alt1.years;
  const alt2Years = computed.referenceScenarios.alt2.years;

  const fanEnvelope = activeYears.map((yr, idx) => {
    const b = baseYears[idx]?.fcff ?? yr.fcff;
    const a1 = alt1Years[idx]?.fcff ?? yr.fcff;
    const a2 = alt2Years[idx]?.fcff ?? yr.fcff;
    return {
      year: yr.year,
      minFcff: Math.min(b, a1, a2),
      maxFcff: Math.max(b, a1, a2),
    };
  });

  const allFcff = [
    ...activeYears.map((y) => y.fcff),
    ...baseYears.map((y) => y.fcff),
    ...alt1Years.map((y) => y.fcff),
    ...alt2Years.map((y) => y.fcff),
  ];
  const rawMinFcff = Math.min(0, ...allFcff);
  const rawMaxFcff = Math.max(340, ...allFcff);
  const fcffPad = Math.max(30, (rawMaxFcff - rawMinFcff) * 0.14);
  const fcffMin = rawMinFcff < 0 ? Math.floor((rawMinFcff - fcffPad) / 25) * 25 : 0;
  const fcffMax = Math.ceil((rawMaxFcff + fcffPad) / 25) * 25;

  const maxStock = Math.max(
    1150,
    ...activeYears.map((y) => Math.max(y.cash, y.nwc)),
  );
  const stockMin = Math.min(
    0,
    ...activeYears.map((y) => Math.min(y.cash, y.nwc)),
  );
  const stockMax = Math.ceil((maxStock * 1.12) / 100) * 100;

  const plotHeight = Math.max(270, height - 122);

  return (
    <div className="space-y-3">
      {/* Quiet header with live Balance Sheet Accounting Identity Check Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-[var(--text-primary)]">
            {computed.activeScenario.label} · Organic growth {(computed.organicGrowth * 100).toFixed(1)}%
          </span>
          {computed.dohFloorApplied && (
            <span className="rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-num text-[10.5px] text-[var(--text-secondary)]">
              DOH floor active (30d)
            </span>
          )}
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono-num text-[11px] ${
            computed.isBalanced
              ? 'border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/10 text-[var(--semantic-positive)]'
              : 'border-[var(--semantic-negative)]/50 bg-[var(--semantic-negative)]/10 text-[var(--semantic-negative)]'
          }`}
        >
          Assets − (L + E) = {computed.maxBalanceSheetError.toFixed(1)}
        </span>
      </div>

      <PlotFrame
        title="Pro forma FY21 to FY24E FCFF scenario fan comparing Base Case, Alternative Scenario 1, Alternative Scenario 2, and active ending cash versus net working capital"
        height={plotHeight}
        minHeight={240}
        margin={{ top: 24, right: 62, bottom: 48, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: activeYears.map((y) => y.year),
            range: [0, innerWidth],
            padding: 0.32,
          });
          const yFcff = scaleLinear<number>({
            domain: [fcffMin, fcffMax],
            range: [innerHeight, 0],
            nice: true,
          });
          const yStock = scaleLinear<number>({
            domain: [stockMin, stockMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const bandW = xScale.bandwidth();
          const subBarW = Math.min(24, Math.max(8, bandW * 0.28));
          const getCenterX = (year: string) => (xScale(year) ?? 0) + bandW / 2;

          const fy22 = activeYears[1]!;
          const fy24 = activeYears[3]!;
          const alt1Fy22 = alt1Years[1]!;

          const avoidPoints: CalloutPoint[] = activeYears.map((y) => ({
            x: getCenterX(y.year),
            y: yFcff(y.fcff),
          }));

          const curveSamples: CalloutPoint[] = [
            ...activeYears.map((y) => ({ x: getCenterX(y.year), y: yFcff(y.fcff) })),
            ...alt1Years.map((y) => ({ x: getCenterX(y.year), y: yFcff(y.fcff) })),
          ];

          const calloutRequests: CalloutRequest[] = [
            {
              id: 'active-fy22-fcff',
              target: { x: getCenterX(fy22.year), y: yFcff(fy22.fcff) },
              lines: [
                {
                  text: `FY22E FCFF: EUR ${fy22.fcff.toFixed(0)}M`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `ΔWC CF: ${formatSignedNumber(fy22.deltaWcCf, 0)}M`,
                  fill:
                    fy22.deltaWcCf >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)',
                },
              ],
              preferredPlacements: ['top-left', 'above', 'bottom-left', 'top-right'],
              priority: 10,
              fontSize: 10.5,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 10,
              gapY: 12,
              stroke: 'var(--accent-primary)',
            },
            {
              id: 'active-fy24-fcff',
              target: { x: getCenterX(fy24.year), y: yFcff(fy24.fcff) },
              lines: [
                {
                  text: `FY24E FCFF: EUR ${fy24.fcff.toFixed(0)}M`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `Cash ${fy24.cash.toFixed(0)}M · NWC ${fy24.nwc.toFixed(0)}M`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'left', 'bottom-left'],
              priority: 9,
              fontSize: 10.5,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 10,
              gapY: 12,
              stroke: 'var(--accent-primary)',
            },
          ];

          // When viewing Base or Alt 2, also annotate Alt 1's Year-1 WC cash release spike
          if (computed.scenarioPreset !== 1) {
            calloutRequests.push({
              id: 'alt1-wc-paradox',
              target: { x: getCenterX(alt1Fy22.year), y: yFcff(alt1Fy22.fcff) },
              lines: [
                {
                  text: `Alt 1 Y1 spike: ${alt1Fy22.fcff.toFixed(0)}M`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: 'One-time 86% WC release',
                  fill: 'var(--text-muted)',
                },
              ],
              preferredPlacements: ['top-right', 'right', 'above'],
              priority: 7,
              fontSize: 10.5,
              lineHeight: 14,
              padX: 7,
              padY: 4,
              gapX: 10,
              gapY: 10,
              stroke: 'var(--series-secondary)',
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

          const yZeroFcff = yFcff(0);
          const yZeroStock = yStock(0);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yFcff}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {fcffMin < 0 && (
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yZeroFcff}
                  y2={yZeroFcff}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />
              )}

              {/* Background paired bars on right axis: Active NWC vs Ending Cash */}
              {activeYears.map((yr) => {
                const cx = getCenterX(yr.year);
                const nwcTop = Math.min(yZeroStock, yStock(yr.nwc));
                const nwcH = Math.abs(yZeroStock - yStock(yr.nwc));
                const cashTop = Math.min(yZeroStock, yStock(yr.cash));
                const cashH = Math.abs(yZeroStock - yStock(yr.cash));

                return (
                  <g key={`stock-bars-${yr.year}`}>
                    <rect
                      x={cx - subBarW - 2}
                      y={nwcTop}
                      width={subBarW}
                      height={nwcH}
                      rx={2}
                      fill="var(--text-muted)"
                      fillOpacity={0.14}
                      stroke="var(--text-muted)"
                      strokeOpacity={0.4}
                      strokeWidth={1}
                    />
                    <rect
                      x={cx + 2}
                      y={cashTop}
                      width={subBarW}
                      height={cashH}
                      rx={2}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.16}
                      stroke="var(--semantic-positive)"
                      strokeOpacity={0.48}
                      strokeWidth={1}
                    />
                  </g>
                );
              })}

              {/* Scenario fan shaded range across Base, Alt 1, Alt 2 */}
              <Area
                data={fanEnvelope}
                x={(d) => getCenterX(d.year)}
                y0={(d) => yFcff(d.minFcff)}
                y1={(d) => yFcff(d.maxFcff)}
                curve={curveMonotoneX}
                fill="var(--accent-primary)"
                fillOpacity={0.075}
              />

              {/* Reference scenario FCFF curves */}
              <LinePath
                data={baseYears}
                x={(d) => getCenterX(d.year)}
                y={(d) => yFcff(d.fcff)}
                curve={curveMonotoneX}
                stroke="var(--text-muted)"
                strokeWidth={1.5}
                strokeDasharray="5,4"
              />
              <LinePath
                data={alt1Years}
                x={(d) => getCenterX(d.year)}
                y={(d) => yFcff(d.fcff)}
                curve={curveMonotoneX}
                stroke="var(--series-secondary)"
                strokeWidth={1.7}
                strokeDasharray="2,3"
              />
              <LinePath
                data={alt2Years}
                x={(d) => getCenterX(d.year)}
                y={(d) => yFcff(d.fcff)}
                curve={curveMonotoneX}
                stroke="var(--text-secondary)"
                strokeWidth={1.4}
                strokeDasharray="6,3,2,3"
              />

              {/* Active scenario bold FCFF trajectory */}
              <LinePath
                data={activeYears}
                x={(d) => getCenterX(d.year)}
                y={(d) => yFcff(d.fcff)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.7}
              />

              {/* Marker dots for Alt 1 & Active FCFF */}
              {alt1Years.map((yr) => (
                <circle
                  key={`alt1-dot-${yr.year}`}
                  cx={getCenterX(yr.year)}
                  cy={yFcff(yr.fcff)}
                  r={3}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={1.5}
                />
              ))}

              {activeYears.map((yr) => (
                <circle
                  key={`active-dot-${yr.year}`}
                  cx={getCenterX(yr.year)}
                  cy={yFcff(yr.fcff)}
                  r={yr.isForecast ? 4.8 : 4}
                  fill={yr.isForecast ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                  stroke={yr.isForecast ? 'var(--bg-surface)' : 'var(--accent-primary)'}
                  strokeWidth={2}
                />
              ))}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yFcff}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Annual FCFF (EUR M)"
                labelOffset={44}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />

              {!isCompact && (
                <AxisRight
                  left={innerWidth}
                  scale={yStock}
                  numTicks={4}
                  stroke="var(--border-hairline)"
                  tickStroke="var(--border-hairline)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'start',
                    dy: '0.33em',
                  })}
                  label="Cash & NWC (EUR M)"
                  labelOffset={42}
                  labelProps={{
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              )}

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
                label="Fiscal year (FY21 historical · FY22E–FY24E pro forma)"
                labelOffset={26}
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

      {/* Quiet inline legend matching exact stroke/fill styles */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          Active FCFF
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--text-muted)]" />
          Base ref
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dotted border-[var(--series-secondary)]" />
          Alt 1 (86% WC)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--text-secondary)]" />
          Alt 2 (90% WC)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--text-muted)]/40 bg-[var(--text-muted)]/15" />
          NWC (right axis)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/50 bg-[var(--semantic-positive)]/15" />
          End cash (right axis)
        </span>
      </div>

      {/* Compact editorial 3-statement summary table */}
      <div className="overflow-x-auto rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <table className="w-full border-collapse text-left text-[11.5px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)]">
              <th className="px-2.5 py-1.5 font-medium">3-Statement Summary (EUR M)</th>
              {activeYears.map((yr) => (
                <th key={yr.year} className="px-2.5 py-1.5 text-right font-mono-num font-medium">
                  {yr.year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num text-[var(--text-primary)]">
            <tr>
              <td className="px-2.5 py-1 font-sans text-[var(--text-secondary)]">Sales</td>
              {activeYears.map((yr) => (
                <td key={yr.year} className="px-2.5 py-1 text-right">
                  {yr.sales.toFixed(0)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-2.5 py-1 font-sans text-[var(--text-secondary)]">EBIT (margin)</td>
              {activeYears.map((yr) => (
                <td key={yr.year} className="px-2.5 py-1 text-right">
                  {yr.ebit.toFixed(0)}{' '}
                  <span className="text-[var(--text-muted)]">
                    ({(yr.ebitMargin * 100).toFixed(1)}%)
                  </span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-2.5 py-1 font-sans text-[var(--text-secondary)]">Net income</td>
              {activeYears.map((yr) => (
                <td key={yr.year} className="px-2.5 py-1 text-right">
                  {yr.netIncome.toFixed(0)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-2.5 py-1 font-sans text-[var(--text-secondary)]">
                Net working capital (DOH)
              </td>
              {activeYears.map((yr) => (
                <td key={yr.year} className="px-2.5 py-1 text-right">
                  {yr.nwc.toFixed(0)}{' '}
                  <span className="text-[var(--text-muted)]">({yr.doh.toFixed(0)}d)</span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-2.5 py-1 font-sans text-[var(--text-secondary)]">Ending cash</td>
              {activeYears.map((yr) => (
                <td key={yr.year} className="px-2.5 py-1 text-right text-[var(--semantic-positive)]">
                  {yr.cash.toFixed(0)}
                </td>
              ))}
            </tr>
            <tr className="bg-[var(--bg-raised)]/60 font-medium">
              <td className="px-2.5 py-1 font-sans text-[var(--text-primary)]">
                Free cash flow to the firm (FCFF)
              </td>
              {activeYears.map((yr) => (
                <td key={yr.year} className="px-2.5 py-1 text-right text-[var(--accent-primary)]">
                  {yr.fcff.toFixed(0)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
