'use client';

import React, { useMemo } from 'react';
import { scaleLinear } from '@visx/scale';
import { Bar, Line, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft, AxisRight } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveLinear } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  type WaccLeverageOutput,
  type WaccLeverageParams,
} from '@/math/corporate-finance/wacc-leverage';

function fmtPct(val: number, digits = 1): string {
  if (!Number.isFinite(val)) return '—';
  return `${(val * 100).toFixed(digits)}%`;
}

function fmtSignedPct(val: number, digits = 0): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${(val * 100).toFixed(digits)}%`;
}

export function WaccLeverageChart({
  computed,
  viewMode,
  onChangeParams,
  height = 420,
}: VisualizerChartProps<WaccLeverageParams, WaccLeverageOutput>) {
  const isFinancialMode = computed.leverageMode === 1;

  const roeDomain = useMemo<[number, number]>(() => {
    const vals: number[] = [0];
    for (const pt of computed.shockSeries) {
      if (isFinancialMode) {
        vals.push(pt.firmARoe, pt.firmBRoe);
      } else {
        vals.push(pt.firmFcHighRoe, pt.firmFcLowRoe);
      }
      if (computed.debtWeight > 0 || !isFinancialMode) {
        vals.push(pt.customRoe);
      }
    }
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const clampedMin = Math.max(-1.6, rawMin);
    const clampedMax = Math.min(2.2, rawMax);
    const span = Math.max(0.4, clampedMax - clampedMin);
    return [clampedMin - span * 0.08, clampedMax + span * 0.1];
  }, [computed, isFinancialMode]);

  const icrDomain = useMemo<[number, number]>(() => {
    return [0, 24];
  }, []);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={computed.roeHeatmapGrid}
        xLabel="Sales / revenue shock (ΔS)"
        yLabel="Debt weight (w_d)"
        formatX={(x) => fmtSignedPct(x, 0)}
        formatY={(y) => fmtPct(y, 0)}
        formatValue={(v) => fmtPct(v, 1)}
        formatLegendValue={(v) => fmtPct(v, 0)}
        xShortLabel="ΔS"
        yShortLabel="w_d"
        valuePrefix="Pre-tax ROE "
        currentX={computed.salesShock}
        currentY={computed.debtWeight}
        onSelectPoint={(x, y) => {
          onChangeParams({
            salesShock: Math.round(x * 20) / 20,
            debtWeight: Math.round(y * 100) / 100,
          });
        }}
        footnote={`Current ROE ${fmtPct(computed.customAtShock.roe, 1)} at ΔS ${fmtSignedPct(computed.salesShock, 0)}, w_d ${fmtPct(computed.debtWeight, 0)} · Click cell to update`}
        ariaLabel="Pre-tax ROE sensitivity heatmap across sales shock and debt weight"
        height={height}
      />
    );
  }

  const barPlotHeight = 112;
  const curvePlotHeight = Math.max(250, height - 168);

  const waccMax = Math.max(
    0.12,
    computed.preTaxWacc * 1.18,
    computed.equityCost * 1.05,
  );

  const { companyX } = computed;
  const showCustomCurve =
    isFinancialMode ||
    computed.debtWeight > 0.005 ||
    Math.abs(computed.operatingLeverage - 50 / 70) > 0.015 ||
    Math.abs(computed.baseSales - 100) > 1 ||
    Math.abs(computed.baseTotalCosts - 70) > 1;

  return (
    <div className="flex flex-col gap-3">
      {/* Top panel: WACC stacked contribution bar + tax shield */}
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 pt-2.5 pb-2">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 px-1">
          <span className="text-[12px] font-medium text-[var(--text-primary)]">
            WACC component decomposition
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
            After-tax WACC {fmtPct(computed.wacc, 2)} · Pre-tax WACC{' '}
            {fmtPct(computed.preTaxWacc, 2)} · Shield −
            {(computed.taxShieldSaving * 10000).toFixed(0)} bps
          </span>
        </div>

        <PlotFrame
          title="Stacked horizontal bar showing after-tax debt contribution, tax shield saving, and equity contribution to WACC"
          height={barPlotHeight}
          minHeight={96}
          margin={{ top: 10, right: 20, bottom: 32, left: 16 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [0, waccMax],
              range: [0, innerWidth],
              nice: true,
            });
            const barY = Math.max(8, (innerHeight - 28) / 2);
            const barH = 28;

            const debtW = Math.max(0, xScale(computed.debtContribution));
            const shieldW = Math.max(
              0,
              xScale(computed.debtContribution + computed.taxShieldSaving) - debtW,
            );
            const eqStart = computed.debtContribution;
            const eqEnd = computed.wacc;
            const preTaxEnd = computed.preTaxWacc;

            // Stack order: After-tax debt | Equity | Tax shield (dashed ghost extending to pre-tax WACC)
            const eqX = debtW;
            const eqW = Math.max(0, xScale(eqEnd) - xScale(eqStart));
            const shieldX = eqX + eqW;
            const preTaxX = xScale(preTaxEnd);
            const waccX = xScale(computed.wacc);

            return (
              <Group left={margin.left} top={margin.top}>
                <GridColumns
                  scale={xScale}
                  height={innerHeight}
                  numTicks={isCompact ? 4 : 6}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {/* After-tax debt contribution */}
                {debtW > 0.5 && (
                  <Bar
                    x={0}
                    y={barY}
                    width={debtW}
                    height={barH}
                    rx={2}
                    fill="var(--accent-primary)"
                    fillOpacity={0.9}
                  />
                )}

                {/* Equity contribution */}
                {eqW > 0.5 && (
                  <Bar
                    x={eqX}
                    y={barY}
                    width={eqW}
                    height={barH}
                    rx={2}
                    fill="var(--series-secondary)"
                    fillOpacity={0.85}
                  />
                )}

                {/* Saved tax shield ghost bar extending to pre-tax WACC */}
                {shieldW > 0.5 && (
                  <Bar
                    x={shieldX}
                    y={barY}
                    width={shieldW}
                    height={barH}
                    rx={2}
                    fill="var(--semantic-positive-soft)"
                    stroke="var(--semantic-positive)"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                )}

                {/* Active WACC marker line */}
                <Line
                  from={{ x: waccX, y: barY - 6 }}
                  to={{ x: waccX, y: barY + barH + 4 }}
                  stroke="var(--text-primary)"
                  strokeWidth={1.75}
                />

                {/* Pre-tax WACC reference tick */}
                {computed.taxShieldSaving > 0.0001 && (
                  <Line
                    from={{ x: preTaxX, y: barY - 4 }}
                    to={{ x: preTaxX, y: barY + barH + 4 }}
                    stroke="var(--semantic-positive)"
                    strokeWidth={1.25}
                    strokeDasharray="2 2"
                  />
                )}

                {/* Inline segment labels when wide enough */}
                {!isCompact && debtW > 56 && (
                  <text
                    x={debtW / 2}
                    y={barY + barH / 2 + 4}
                    textAnchor="middle"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--accent-on-primary)"
                  >
                    {fmtPct(computed.debtContribution, 2)}
                  </text>
                )}
                {!isCompact && eqW > 56 && (
                  <text
                    x={eqX + eqW / 2}
                    y={barY + barH / 2 + 4}
                    textAnchor="middle"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--bg-surface)"
                  >
                    {fmtPct(computed.equityContribution, 2)}
                  </text>
                )}

                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  numTicks={isCompact ? 4 : 6}
                  tickFormat={(v) => fmtPct(Number(v), 1)}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                />
              </Group>
            );
          }}
        </PlotFrame>

        {/* Quiet inline legend for WACC bar */}
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            After-tax debt ({fmtPct(computed.debtContribution, 2)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Equity ({fmtPct(computed.equityContribution, 2)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-3 rounded-[2px] border border-dashed border-[var(--semantic-positive)]"
              style={{ backgroundColor: 'var(--semantic-positive-soft)' }}
            />
            Saved tax shield ({fmtPct(computed.taxShieldSaving, 2)})
          </span>
        </div>

        {/* Company X book vs. market weights strip */}
        <div className="mt-2 grid gap-2 border-t border-[var(--border-hairline)] pt-2 px-1 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[var(--text-secondary)]">
                Company X book weights ($400k D / $600k E)
              </span>
              <span className="font-mono-num text-[var(--text-primary)]">
                WACC {fmtPct(companyX.bookWacc, 2)}
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-[2px] border border-[var(--border-hairline)]">
              <div
                style={{
                  width: `${companyX.bookDebtWeight * 100}%`,
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
              <div
                style={{
                  width: `${companyX.bookEquityWeight * 100}%`,
                  backgroundColor: 'var(--series-secondary)',
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              w_d {fmtPct(companyX.bookDebtWeight, 1)} · w_e{' '}
              {fmtPct(companyX.bookEquityWeight, 1)}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[var(--text-secondary)]">
                Market weights at ${companyX.sharePrice.toFixed(0)}/sh ($
                {companyX.marketEquity.toFixed(0)}k E)
              </span>
              <span className="font-mono-num text-[var(--text-primary)]">
                WACC {fmtPct(companyX.marketWacc, 2)}
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-[2px] border border-[var(--border-hairline)]">
              <div
                style={{
                  width: `${companyX.marketDebtWeight * 100}%`,
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
              <div
                style={{
                  width: `${companyX.marketEquityWeight * 100}%`,
                  backgroundColor: 'var(--series-secondary)',
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              w_d {fmtPct(companyX.marketDebtWeight, 1)} · w_e{' '}
              {fmtPct(companyX.marketEquityWeight, 1)} (Δ{' '}
              {companyX.waccDifference >= 0 ? '+' : ''}
              {(companyX.waccDifference * 10000).toFixed(0)} bps)
            </span>
          </div>
        </div>
      </div>

      {/* Bottom panel: Dual-firm ROE & ICR shock curves */}
      <div>
        <PlotFrame
          title={
            isFinancialMode
              ? 'Firm A versus Firm B pre-tax ROE and interest coverage across operating income shocks'
              : 'FirmFC+ versus FirmFC− pre-tax ROE sensitivity across sales shocks'
          }
          height={curvePlotHeight}
          minHeight={240}
          margin={{
            top: 20,
            right: isFinancialMode ? 56 : 24,
            bottom: 48,
            left: 60,
          }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [-0.5, 0.5],
              range: [0, innerWidth],
            });
            const yRoeScale = scaleLinear<number>({
              domain: roeDomain,
              range: [innerHeight, 0],
              nice: true,
            });
            const yIcrScale = scaleLinear<number>({
              domain: icrDomain,
              range: [innerHeight, 0],
            });

            const zeroRoeY = yRoeScale(0);
            const showZeroRoe = zeroRoeY >= 0 && zeroRoeY <= innerHeight;
            const probeX = xScale(computed.salesShock);
            const icrOneY = yIcrScale(1);

            const lineAValue = (d: WaccLeverageOutput['shockSeries'][number]) =>
              isFinancialMode ? d.firmARoe : d.firmFcLowRoe;
            const lineBValue = (d: WaccLeverageOutput['shockSeries'][number]) =>
              isFinancialMode ? d.firmBRoe : d.firmFcHighRoe;

            const clampRoe = (v: number) =>
              Math.max(roeDomain[0], Math.min(roeDomain[1], v));
            const clampIcr = (v: number) =>
              Math.max(icrDomain[0], Math.min(icrDomain[1], v));

            const probeAY = yRoeScale(
              clampRoe(
                isFinancialMode
                  ? computed.firmAAtShock.roe
                  : computed.firmFcLowAtShock.roe,
              ),
            );
            const probeBY = yRoeScale(
              clampRoe(
                isFinancialMode
                  ? computed.firmBAtShock.roe
                  : computed.firmFcHighAtShock.roe,
              ),
            );
            const probeCustomY = yRoeScale(clampRoe(computed.customAtShock.roe));

            const avoidPoints: CalloutPoint[] = [
              { x: probeX, y: probeAY },
              { x: probeX, y: probeBY },
            ];
            if (showCustomCurve) {
              avoidPoints.push({ x: probeX, y: probeCustomY });
            }

            const curveSamples: CalloutPoint[] = [];
            for (const pt of computed.shockSeries) {
              curveSamples.push(
                { x: xScale(pt.shock), y: yRoeScale(clampRoe(lineAValue(pt))) },
                { x: xScale(pt.shock), y: yRoeScale(clampRoe(lineBValue(pt))) },
              );
            }

            const calloutRequests: CalloutRequest[] = [];
            if (!isCompact) {
              calloutRequests.push({
                id: 'firm-b-callout',
                target: { x: probeX, y: probeBY },
                lines: [
                  {
                    text: isFinancialMode
                      ? `Firm B ROE ${fmtPct(computed.firmBAtShock.roe, 1)}`
                      : `FirmFC+ ROE ${fmtPct(computed.firmFcHighAtShock.roe, 1)}`,
                    fill: 'var(--series-secondary)',
                  },
                  ...(isFinancialMode && computed.firmBAtShock.icr !== null
                    ? [
                        {
                          text: `ICR ${computed.firmBAtShock.icr.toFixed(2)}x`,
                          fill: 'var(--text-secondary)',
                        },
                      ]
                    : []),
                ],
                preferredPlacements:
                  computed.salesShock > 0.15
                    ? ['top-left', 'left', 'bottom-left']
                    : ['top-right', 'right', 'above'],
                priority: 3,
              });

              calloutRequests.push({
                id: 'firm-a-callout',
                target: { x: probeX, y: probeAY },
                lines: [
                  {
                    text: isFinancialMode
                      ? `Firm A ROE ${fmtPct(computed.firmAAtShock.roe, 1)}`
                      : `FirmFC− ROE ${fmtPct(computed.firmFcLowAtShock.roe, 1)}`,
                    fill: 'var(--semantic-positive)',
                  },
                ],
                preferredPlacements:
                  computed.salesShock > 0.15
                    ? ['bottom-left', 'left', 'below']
                    : ['bottom-right', 'right', 'below'],
                priority: 2,
              });
            }

            const callouts =
              calloutRequests.length > 0
                ? resolveCalloutLayout({
                    requests: calloutRequests,
                    avoidPoints,
                    curveSamples,
                    innerWidth,
                    innerHeight,
                  })
                : [];

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yRoeScale}
                  width={innerWidth}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />

                {/* Zero ROE baseline */}
                {showZeroRoe && (
                  <Line
                    from={{ x: 0, y: zeroRoeY }}
                    to={{ x: innerWidth, y: zeroRoeY }}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                  />
                )}

                {/* Distress line ICR = 1.0x in financial leverage mode */}
                {isFinancialMode && (
                  <>
                    <Line
                      from={{ x: 0, y: icrOneY }}
                      to={{ x: innerWidth, y: icrOneY }}
                      stroke="var(--semantic-negative)"
                      strokeWidth={1.25}
                      strokeDasharray="5 4"
                    />
                    {!isCompact && (
                      <text
                        x={6}
                        y={icrOneY - 5}
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--semantic-negative)"
                      >
                        ICR = 1.0x distress threshold
                      </text>
                    )}
                  </>
                )}

                {/* Vertical shock probe */}
                <Line
                  from={{ x: probeX, y: 0 }}
                  to={{ x: probeX, y: innerHeight }}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />

                {/* Right-axis ICR curves (dotted) in financial leverage mode */}
                {isFinancialMode && (
                  <>
                    <LinePath
                      data={computed.shockSeries.filter((d) => d.firmAIcr !== null)}
                      x={(d) => xScale(d.shock)}
                      y={(d) => yIcrScale(clampIcr(d.firmAIcr ?? 0))}
                      curve={curveLinear}
                      stroke="var(--semantic-positive)"
                      strokeOpacity={0.5}
                      strokeWidth={1.25}
                      strokeDasharray="2 3"
                      fill="none"
                    />
                    <LinePath
                      data={computed.shockSeries.filter((d) => d.firmBIcr !== null)}
                      x={(d) => xScale(d.shock)}
                      y={(d) => yIcrScale(clampIcr(d.firmBIcr ?? 0))}
                      curve={curveLinear}
                      stroke="var(--series-secondary)"
                      strokeOpacity={0.55}
                      strokeWidth={1.25}
                      strokeDasharray="2 3"
                      fill="none"
                    />
                  </>
                )}

                {/* Low-leverage / FirmFC− / Firm A ROE curve */}
                <LinePath
                  data={computed.shockSeries}
                  x={(d) => xScale(d.shock)}
                  y={(d) => yRoeScale(clampRoe(lineAValue(d)))}
                  curve={curveLinear}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2.25}
                  fill="none"
                />

                {/* High-leverage / FirmFC+ / Firm B ROE curve */}
                <LinePath
                  data={computed.shockSeries}
                  x={(d) => xScale(d.shock)}
                  y={(d) => yRoeScale(clampRoe(lineBValue(d)))}
                  curve={curveLinear}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.25}
                  fill="none"
                />

                {/* Active custom firm ROE curve when different from benchmark */}
                {showCustomCurve && (
                  <LinePath
                    data={computed.shockSeries}
                    x={(d) => xScale(d.shock)}
                    y={(d) => yRoeScale(clampRoe(d.customRoe))}
                    curve={curveLinear}
                    stroke="var(--accent-primary)"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    fill="none"
                  />
                )}

                {/* Markers at active shock */}
                <circle
                  cx={probeX}
                  cy={probeAY}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                />
                <circle
                  cx={probeX}
                  cy={probeBY}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--series-secondary)"
                  strokeWidth={2}
                />
                {showCustomCurve && (
                  <circle
                    cx={probeX}
                    cy={probeCustomY}
                    r={4}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                )}

                {!isCompact && callouts.length > 0 && (
                  <ChartCalloutLayer callouts={callouts} />
                )}

                <AxisBottom
                  top={innerHeight}
                  scale={xScale}
                  numTicks={isCompact ? 5 : 9}
                  tickFormat={(v) => fmtSignedPct(Number(v), 0)}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                    dy: '0.25em',
                  })}
                  label={
                    isFinancialMode
                      ? 'Operating income (EBIT) shock'
                      : 'Sales shock (ΔS)'
                  }
                  labelOffset={30}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisLeft
                  scale={yRoeScale}
                  numTicks={isCompact ? 4 : 5}
                  tickFormat={(v) => fmtPct(Number(v), 0)}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-hairline)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Pre-tax ROE"
                  labelOffset={44}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                {isFinancialMode && (
                  <AxisRight
                    left={innerWidth}
                    scale={yIcrScale}
                    numTicks={isCompact ? 4 : 5}
                    tickFormat={(v) => `${Number(v).toFixed(0)}x`}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-hairline)"
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'start',
                      dx: '0.25em',
                      dy: '0.33em',
                    })}
                    label="ICR (right axis)"
                    labelOffset={38}
                    labelProps={{
                      fill: 'var(--text-secondary)',
                      fontSize: 11,
                      fontFamily: 'var(--font-sans)',
                      textAnchor: 'middle',
                    }}
                  />
                )}
              </Group>
            );
          }}
        </PlotFrame>

        {/* Quiet inline legend for ROE & ICR curves */}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--series-secondary)]" />
            {isFinancialMode
              ? 'Firm B ROE (D=60, Int=9)'
              : 'FirmFC+ ROE (OL 71.4%)'}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--semantic-positive)]" />
            {isFinancialMode
              ? 'Firm A ROE (D=20, Int=2)'
              : 'FirmFC− ROE (OL 28.6%)'}
          </span>
          {showCustomCurve && (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--accent-primary)]" />
              Active firm ROE ({fmtPct(computed.customAtShock.roe, 1)})
            </span>
          )}
          {isFinancialMode && (
            <>
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-0 w-4 border-t border-dotted border-[var(--text-muted)]" />
                ICR curves (right axis)
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--semantic-negative)]" />
                ICR = 1.0x distress
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
