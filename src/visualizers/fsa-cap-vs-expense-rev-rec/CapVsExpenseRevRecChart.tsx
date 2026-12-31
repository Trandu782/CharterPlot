'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft, AxisRight } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import {
  computeCapVsExpenseGrid,
  type CapVsExpenseOutput,
  type CapVsExpenseParams,
} from '@/math/fsa/cap-vs-expense-rev-rec';

function fmtCurrencyShort(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function CapVsExpenseRevRecChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 420,
}: VisualizerChartProps<CapVsExpenseParams, CapVsExpenseOutput>) {
  const heatmapGrid = useMemo(
    () =>
      computeCapVsExpenseGrid(
        {
          mode: 0,
          initialEquity: params.initialEquity,
          annualRevenue: params.annualRevenue,
          annualOpEx: params.annualOpEx,
          capexCost: params.capexCost,
          usefulLife: params.usefulLife,
          taxRate: params.taxRate,
          capexGrowth: params.capexGrowth,
          capDevCost: params.capDevCost,
          contractPrice: params.contractPrice,
          estimatedCost: params.estimatedCost,
        },
        21,
        9,
      ),
    [
      params.initialEquity,
      params.annualRevenue,
      params.annualOpEx,
      params.capexCost,
      params.usefulLife,
      params.taxRate,
      params.capexGrowth,
      params.capDevCost,
      params.contractPrice,
      params.estimatedCost,
    ],
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel="Marginal tax rate (t) · Click any cell to update (t, L)"
        yLabel="Useful life (L, years)"
        formatX={(x) => `${(x * 100).toFixed(0)}%`}
        formatY={(y) => `${Math.round(y)}y`}
        formatValue={(v) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)} pp`}
        formatLegendValue={(v) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(0)} pp`}
        xShortLabel="t"
        yShortLabel="L"
        valuePrefix="ΔROE₁ "
        currentX={computed.taxRate}
        currentY={computed.usefulLife}
        footnote="Year-1 ROE gap (CAP − NOW) widens as useful life L rises and compresses slightly as tax rate t rises"
        ariaLabel="Year-1 ROE difference heatmap across marginal tax rate and useful life"
        height={height}
        onSelectPoint={(nextTax, nextLife) => {
          onChangeParams({
            taxRate: Math.min(0.5, Math.max(0, Math.round(nextTax * 100) / 100)),
            usefulLife: Math.min(10, Math.max(2, Math.round(nextLife))),
          });
        }}
      />
    );
  }

  const plotHeight = Math.max(290, height - 92);

  // MODE 0: Single-Purchase CAP vs NOW (NI bars + ROE line overlay)
  if (computed.mode === 0) {
    const rows = computed.singleYears;
    const labels = rows.map((r) => `Year ${r.year}`);
    const maxNi = Math.max(...rows.map((r) => Math.max(r.capNetIncome, r.expNetIncome)), 100);
    const minNi = Math.min(0, ...rows.map((r) => Math.min(r.capNetIncome, r.expNetIncome)));
    const maxRoe = Math.max(...rows.map((r) => Math.max(r.capRoe, r.expRoe)), 0.15);

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Single-purchase comparison (CAP vs. NOW) · L = {computed.usefulLife} yrs
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Cum. NI: CAP ${computed.cumulativeCapNi.toFixed(0)} = NOW ${computed.cumulativeExpNi.toFixed(0)} · Y1 ΔCFO +${computed.year1CfoDelta.toFixed(0)}
          </span>
        </div>

        <PlotFrame
          title="Capitalize versus expense annual net income bars and ROE curves"
          height={plotHeight}
          margin={{ top: 24, right: 56, bottom: 48, left: 62 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xBand = scaleBand<string>({
              domain: labels,
              range: [0, innerWidth],
              paddingInner: 0.28,
              paddingOuter: 0.18,
            });
            const yNi = scaleLinear<number>({
              domain: [minNi < 0 ? minNi * 1.15 : 0, maxNi * 1.2],
              range: [innerHeight, 0],
              nice: true,
            });
            const yRoe = scaleLinear<number>({
              domain: [0, maxRoe * 1.25],
              range: [innerHeight, 0],
              nice: true,
            });
            const bw = xBand.bandwidth();
            const subW = Math.max(8, bw * 0.42);
            const zeroY = yNi(0);

            const first = rows[0]!;
            const callouts = resolveCalloutLayout({
              requests: [
                {
                  id: 'y1-gap',
                  target: {
                    x: (xBand(labels[0]!) ?? 0) + subW * 0.5,
                    y: yNi(first.capNetIncome),
                  },
                  lines: [
                    { text: `Y1 ΔNI: +$${first.niDelta.toFixed(0)}`, fill: 'var(--accent-primary)' },
                    { text: `ΔROE: +${(first.roeDelta * 100).toFixed(1)} pp`, fill: 'var(--text-secondary)' },
                  ],
                  preferredPlacements: ['top-right', 'above', 'right'],
                  stroke: 'var(--accent-primary)',
                },
              ],
              innerWidth,
              innerHeight,
            });

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yNi}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {rows.map((r, i) => {
                  const x0 = xBand(labels[i]!) ?? 0;
                  const capTop = Math.min(zeroY, yNi(r.capNetIncome));
                  const capH = Math.abs(zeroY - yNi(r.capNetIncome));
                  const expTop = Math.min(zeroY, yNi(r.expNetIncome));
                  const expH = Math.abs(zeroY - yNi(r.expNetIncome));
                  return (
                    <g key={r.year}>
                      <Bar
                        x={x0}
                        y={capTop}
                        width={subW}
                        height={capH}
                        rx={3}
                        fill="var(--accent-primary)"
                        fillOpacity={0.85}
                      />
                      <Bar
                        x={x0 + bw - subW}
                        y={expTop}
                        width={subW}
                        height={expH}
                        rx={3}
                        fill="var(--series-secondary)"
                        fillOpacity={0.78}
                      />
                    </g>
                  );
                })}

                <LinePath
                  data={rows}
                  x={(d) => (xBand(`Year ${d.year}`) ?? 0) + bw * 0.5}
                  y={(d) => yRoe(Math.max(0, d.capRoe))}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                />
                <LinePath
                  data={rows}
                  x={(d) => (xBand(`Year ${d.year}`) ?? 0) + bw * 0.5}
                  y={(d) => yRoe(Math.max(0, d.expRoe))}
                  curve={curveMonotoneX}
                  stroke="var(--semantic-positive)"
                  strokeWidth={2}
                  strokeDasharray="5,4"
                />

                {rows.map((r) => {
                  const cx = (xBand(`Year ${r.year}`) ?? 0) + bw * 0.5;
                  return (
                    <g key={`dots-${r.year}`}>
                      <circle
                        cx={cx}
                        cy={yRoe(Math.max(0, r.capRoe))}
                        r={3.5}
                        fill="var(--accent-primary)"
                        stroke="var(--bg-surface)"
                        strokeWidth={1.4}
                      />
                      <circle
                        cx={cx}
                        cy={yRoe(Math.max(0, r.expRoe))}
                        r={3.5}
                        fill="var(--semantic-positive)"
                        stroke="var(--bg-surface)"
                        strokeWidth={1.4}
                      />
                    </g>
                  );
                })}

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yNi}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtCurrencyShort(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Net income ($)"
                  labelOffset={46}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
                <AxisRight
                  left={innerWidth}
                  scale={yRoe}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'start',
                    dy: '0.33em',
                  })}
                  label="ROE (%)"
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
                  scale={xBand}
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

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]/85" />
            CAP Net Income
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]/80" />
            NOW Net Income
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
            CAP ROE (%)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--semantic-positive)]" />
            NOW ROE (%)
          </span>
        </div>
      </div>
    );
  }

  // MODE 1: Ongoing CapEx Convergence
  if (computed.mode === 1) {
    const rows = computed.ongoingYears;
    const labels = rows.map((r) => `Y${r.year}`);
    const maxVal = Math.max(...rows.map((r) => Math.max(r.capex, r.depreciation, r.preTaxDiff)), 100);
    const minVal = Math.min(0, ...rows.map((r) => r.preTaxDiff));

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Ongoing annual CapEx convergence · g_C = {(computed.capexGrowth * 100).toFixed(0)}% · L = {computed.usefulLife} yrs
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {computed.ongoingConvergenceYear !== null
              ? `Exact convergence at Year ${computed.ongoingConvergenceYear} (diff = $0)`
              : `No convergence: final-year pre-tax diff = ${fmtCurrencyShort(computed.ongoingLastYearDiff)}`}
          </span>
        </div>

        <PlotFrame
          title="Ongoing CapEx versus accumulated depreciation and pre-tax income spread"
          height={plotHeight}
          margin={{ top: 24, right: 26, bottom: 48, left: 62 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xBand = scaleBand<string>({
              domain: labels,
              range: [0, innerWidth],
              paddingInner: 0.35,
              paddingOuter: 0.16,
            });
            const yScale = scaleLinear<number>({
              domain: [minVal < 0 ? minVal * 1.15 : 0, maxVal * 1.2],
              range: [innerHeight, 0],
              nice: true,
            });
            const zeroY = yScale(0);
            const bw = xBand.bandwidth();

            const last = rows[rows.length - 1]!;
            const callouts = resolveCalloutLayout({
              requests: [
                {
                  id: 'convergence-note',
                  target: {
                    x: (xBand(labels[rows.length - 1]!) ?? 0) + bw * 0.5,
                    y: yScale(last.preTaxDiff),
                  },
                  lines: [
                    {
                      text:
                        computed.ongoingConvergenceYear !== null
                          ? `Converges Y${computed.ongoingConvergenceYear}: $0`
                          : `Permanent boost: ${fmtCurrencyShort(last.preTaxDiff)}`,
                      fill:
                        computed.ongoingConvergenceYear !== null
                          ? 'var(--semantic-positive)'
                          : 'var(--accent-primary)',
                    },
                  ],
                  preferredPlacements: ['top-left', 'above', 'left'],
                  stroke: 'var(--border-strong)',
                },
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
                  numTicks={isCompact ? 4 : 5}
                />

                {rows.map((r, i) => {
                  const x = xBand(labels[i]!) ?? 0;
                  const top = Math.min(zeroY, yScale(r.preTaxDiff));
                  const h = Math.abs(zeroY - yScale(r.preTaxDiff));
                  return (
                    <Bar
                      key={r.year}
                      x={x}
                      y={top}
                      width={bw}
                      height={h}
                      rx={3}
                      fill={
                        r.preTaxDiff >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)'
                      }
                      fillOpacity={0.32}
                      stroke={
                        r.preTaxDiff >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)'
                      }
                      strokeWidth={1}
                    />
                  );
                })}

                <LinePath
                  data={rows}
                  x={(d) => (xBand(`Y${d.year}`) ?? 0) + bw * 0.5}
                  y={(d) => yScale(d.capex)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />
                <LinePath
                  data={rows}
                  x={(d) => (xBand(`Y${d.year}`) ?? 0) + bw * 0.5}
                  y={(d) => yScale(d.depreciation)}
                  curve={curveMonotoneX}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.2}
                  strokeDasharray="5,4"
                />

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtCurrencyShort(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Annual amount ($)"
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
                  scale={xBand}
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

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
            Annual CapEx (expensed)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Annual depreciation (capitalized)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive)]/30" />
            Pre-tax profit spread (CAP − EXP)
          </span>
        </div>
      </div>
    );
  }

  // MODE 2: Software Dev Adjustment Multiples & Capitalized Interest note
  if (computed.mode === 2) {
    const sw = computed.softwareDev;
    const ic = computed.capInterest;
    const groups = [
      { metric: 'P/E', reported: sw.reportedPe, adjusted: sw.adjustedPe },
      { metric: 'P/CFO', reported: sw.reportedPcfo, adjusted: sw.adjustedPcfo },
      { metric: 'EV/EBITDA', reported: sw.reportedEvEbitda, adjusted: sw.adjustedEvEbitda },
    ];
    const maxMult = Math.max(...groups.map((g) => Math.max(g.reported, g.adjusted)), 20);

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Software dev. capitalization adjustment (as reported vs. expensed)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Cap. interest benchmark: IC {ic.unadjustedCoverage.toFixed(2)}x → {ic.adjustedCoverage.toFixed(2)}x · CFO growth {(ic.unadjustedCfoGrowth * 100).toFixed(1)}% → {(ic.adjustedCfoGrowth * 100).toFixed(1)}%
          </span>
        </div>

        <PlotFrame
          title="As-reported versus expensed valuation multiples"
          height={plotHeight}
          margin={{ top: 24, right: 26, bottom: 48, left: 56 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xBand = scaleBand<string>({
              domain: groups.map((g) => g.metric),
              range: [0, innerWidth],
              paddingInner: 0.3,
              paddingOuter: 0.18,
            });
            const yScale = scaleLinear<number>({
              domain: [0, maxMult * 1.25],
              range: [innerHeight, 0],
              nice: true,
            });
            const bw = xBand.bandwidth();
            const subW = Math.max(12, bw * 0.42);
            const requests: CalloutRequest[] = groups.map((g) => ({
              id: `mult-${g.metric}`,
              target: { x: (xBand(g.metric) ?? 0) + bw - subW * 0.5, y: yScale(g.adjusted) },
              lines: [
                {
                  text: `${g.reported.toFixed(1)}x → ${g.adjusted.toFixed(1)}x`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['above', 'top-right', 'top-left'],
              stroke: 'var(--border-hairline)',
              padX: 6,
              padY: 3,
              fontSize: 10,
              lineHeight: 13,
            }));
            const callouts = resolveCalloutLayout({ requests, innerWidth, innerHeight });

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />
                {groups.map((g) => {
                  const x0 = xBand(g.metric) ?? 0;
                  return (
                    <g key={g.metric}>
                      <Bar
                        x={x0}
                        y={yScale(g.reported)}
                        width={subW}
                        height={Math.max(0, innerHeight - yScale(g.reported))}
                        rx={3}
                        fill="var(--accent-primary)"
                        fillOpacity={0.85}
                      />
                      <Bar
                        x={x0 + bw - subW}
                        y={yScale(g.adjusted)}
                        width={subW}
                        height={Math.max(0, innerHeight - yScale(g.adjusted))}
                        rx={3}
                        fill="var(--series-secondary)"
                        fillOpacity={0.85}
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
                  tickFormat={(v) => `${Number(v).toFixed(0)}x`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Valuation multiple"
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
                  scale={xBand}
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

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]/85" />
            As reported (capitalized)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]/85" />
            Adjusted (expensed)
          </span>
        </div>
      </div>
    );
  }

  // MODE 3: Percentage of Completion vs Completed Contract + Principal vs Agent summary
  const poc = computed.pocYears;
  const pva = computed.principalVsAgent;
  const seriesPoints = [
    { label: 'Start', pocRev: 0, ccRev: 0, pocProf: 0, ccProf: 0 },
    ...poc.map((r) => ({
      label: `Year ${r.year}`,
      pocRev: r.pocCumRevenue,
      ccRev: r.ccCumRevenue,
      pocProf: r.pocCumProfit,
      ccProf: r.ccCumProfit,
    })),
  ];
  const maxRev = Math.max(...seriesPoints.map((d) => Math.max(d.pocRev, d.ccRev, d.pocProf)), 1);
  const minVal = Math.min(0, ...seriesPoints.map((d) => Math.min(d.pocProf, d.ccProf)));

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          Percentage of completion vs. completed contract ($M)
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Principal vs. agent: GPM {(pva.principalGrossMargin * 100).toFixed(0)}% vs {(pva.agentGrossMargin * 100).toFixed(0)}% · NPM {(pva.principalNetMargin * 100).toFixed(0)}% vs {(pva.agentNetMargin * 100).toFixed(0)}%
        </span>
      </div>

      <PlotFrame
        title="Cumulative revenue and profit under percentage of completion versus completed contract"
        height={plotHeight}
        margin={{ top: 24, right: 26, bottom: 48, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xBand = scaleBand<string>({
            domain: seriesPoints.map((d) => d.label),
            range: [0, innerWidth],
            padding: 0.2,
          });
          const yScale = scaleLinear<number>({
            domain: [minVal < 0 ? minVal * 1.15 : 0, maxRev * 1.18],
            range: [innerHeight, 0],
            nice: true,
          });
          const xCenter = (label: string) => (xBand(label) ?? 0) + xBand.bandwidth() * 0.5;
          const y1 = poc[0]!;
          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'poc-y1',
                target: { x: xCenter('Year 1'), y: yScale(y1.pocCumRevenue) },
                lines: [
                  {
                    text: `PoC Y1: $${y1.pocCumRevenue.toFixed(2)}M (${(y1.percentComplete * 100).toFixed(0)}%)`,
                    fill: 'var(--accent-primary)',
                  },
                  { text: `Profit: $${y1.pocPeriodProfit.toFixed(2)}M`, fill: 'var(--semantic-positive)' },
                ],
                preferredPlacements: ['top-left', 'above', 'left'],
                stroke: 'var(--accent-primary)',
              },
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
                numTicks={isCompact ? 4 : 5}
              />

              <LinePath
                data={seriesPoints}
                x={(d) => xCenter(d.label)}
                y={(d) => yScale(d.pocRev)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />
              <LinePath
                data={seriesPoints}
                x={(d) => xCenter(d.label)}
                y={(d) => yScale(d.ccRev)}
                stroke="var(--series-secondary)"
                strokeWidth={2.2}
                strokeDasharray="5,4"
              />
              <LinePath
                data={seriesPoints}
                x={(d) => xCenter(d.label)}
                y={(d) => yScale(d.pocProf)}
                stroke="var(--semantic-positive)"
                strokeWidth={2}
              />

              {seriesPoints.map((d) => (
                <g key={d.label}>
                  <circle
                    cx={xCenter(d.label)}
                    cy={yScale(d.pocRev)}
                    r={4}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={xCenter(d.label)}
                    cy={yScale(d.ccRev)}
                    r={3.5}
                    fill="var(--series-secondary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                </g>
              ))}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(1)}M`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Cumulative ($M)"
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
                scale={xBand}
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

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          PoC cumulative revenue
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
          Completed-contract revenue
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-4 bg-[var(--semantic-positive)]" />
          PoC cumulative profit
        </span>
      </div>
    </div>
  );
}
