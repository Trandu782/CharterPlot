'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Area, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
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
import { useFsaLeaseGrid } from '@/engine/use-surface-grid';
import {
  computeLeaseSensitivityGrid,
  type LeaseAccountingOutput,
  type LeaseAccountingParams,
} from '@/math/fsa/lease-accounting-ifrs-gaap';

type LeasePanelId = 'pnl' | 'balance-sheet' | 'cash-flow';

function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

function formatExactCurrency(value: number): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.round(Math.abs(value)).toLocaleString('en-US')}`;
}

export function LeaseAccountingChart({
  params,
  computed,
  viewMode,
  activeOverlays,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<LeaseAccountingParams, LeaseAccountingOutput>) {
  const [selectedPanel, setSelectedPanel] = useState<LeasePanelId>('pnl');

  // Allow story steps via activeOverlays to focus the matching schedule view
  useEffect(() => {
    if (activeOverlays.includes('rou-wedge')) {
      setSelectedPanel('balance-sheet');
    } else if (activeOverlays.includes('cash-split')) {
      setSelectedPanel('cash-flow');
    } else if (activeOverlays.includes('pnl-crossover')) {
      setSelectedPanel('pnl');
    }
  }, [activeOverlays]);

  const effectivePanel: LeasePanelId =
    computed.isLessor && selectedPanel === 'cash-flow' ? 'pnl' : selectedPanel;

  const fallbackSensitivityGrid = useMemo(
    () =>
      computeLeaseSensitivityGrid(
        {
          perspectiveMode: params.perspectiveMode,
          annualPayment: params.annualPayment,
          discountRate: params.discountRate,
          leaseTerm: params.leaseTerm,
          lessorCarryingValue: params.lessorCarryingValue,
          assetFairValue: params.assetFairValue,
        },
        26,
      ),
    [
      params.perspectiveMode,
      params.annualPayment,
      params.discountRate,
      params.leaseTerm,
      params.lessorCarryingValue,
      params.assetFairValue,
    ],
  );
  const sensitivityGrid = useFsaLeaseGrid(
    params,
    fallbackSensitivityGrid,
    viewMode === 'heatmap-2d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={sensitivityGrid}
        xLabel="Implicit / incremental borrowing rate (r) · Click any cell to update (r, n)"
        yLabel="Lease term (n, years)"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${Math.round(y)}y`}
        formatValue={(v) => `+${(v * 100).toFixed(1)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(0)}%`}
        xShortLabel="r"
        yShortLabel="n"
        valuePrefix="Y1 Gap "
        currentX={computed.discountRate}
        currentY={computed.leaseTerm}
        footnote="Year-1 Finance vs. Operating expense front-loading gap (% of PMT); peaks along an intermediate-to-long maturity ridge"
        ariaLabel="Lease accounting Year-1 Finance versus Operating front-loading gap sensitivity heatmap across discount rate and lease term"
        height={height}
        onSelectPoint={(nextRate, nextTerm) => {
          onChangeParams({
            discountRate: Math.min(0.2, Math.max(0.005, Math.round(nextRate * 200) / 200)),
            leaseTerm: Math.min(15, Math.max(2, Math.round(nextTerm))),
          });
        }}
      />
    );
  }

  const plotHeight =
    height <= 260 ? Math.max(170, height - 38) : Math.max(280, height - 118);

  const panelTabs: Array<{ id: LeasePanelId; label: string }> = computed.isLessor
    ? [
        { id: 'pnl', label: 'Lessor P&L timing' },
        { id: 'balance-sheet', label: 'Receivable vs. Net PP&E' },
      ]
    : [
        { id: 'pnl', label: 'P&L crossover' },
        { id: 'balance-sheet', label: 'ROU vs. Liability' },
        { id: 'cash-flow', label: 'CFO / CFF split' },
      ];

  const regimeSummary = computed.isLessor
    ? `Upfront Finance gain ${formatExactCurrency(computed.lessorUpfrontGain)} · Cumulative profit ${formatExactCurrency(computed.lessorTotalFinanceProfit)} (identical)`
    : `Crosses below Operating at Yr ${computed.crossoverYear.toFixed(1)} · Total P&L ${formatExactCurrency(computed.totalFinancePnlExpense)} (identical)`;

  return (
    <div className="space-y-1.5 md:space-y-2.5">
      {/* Quiet regime header + sub-panel switcher */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5 text-[12px] md:gap-2 md:px-1">
        <div
          role="tablist"
          aria-label="Lease schedule view"
          className="inline-flex items-center rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5"
        >
          {panelTabs.map((tab) => {
            const active = effectivePanel === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedPanel(tab.id)}
                className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium transition-colors md:px-2.5 md:py-1 ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="hidden font-mono-num text-[11px] text-[var(--text-muted)] md:inline">
          {regimeSummary}
        </span>
      </div>

      {/* PANEL 1: LESSEE P&L CROSSOVER */}
      {!computed.isLessor && effectivePanel === 'pnl' && (
        <>
          <PlotFrame
            title="Lessee annual P&L expense comparing front-loaded IFRS Finance lease against straight-line US GAAP Operating lease"
            height={plotHeight}
            minHeight={170}
            margin={{ top: 22, right: 24, bottom: 48, left: 64 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const rows = computed.schedule;
              const yMaxRaw = Math.max(
                computed.year1FinanceTotalExpense,
                computed.annualPayment,
                1,
              );
              const yMax = yMaxRaw * 1.18;

              const xScale = scaleLinear<number>({
                domain: [0.6, computed.leaseTerm + 0.4],
                range: [0, innerWidth],
              });
              const yScale = scaleLinear<number>({
                domain: [0, yMax],
                range: [innerHeight, 0],
                nice: true,
              });

              const barWidth = Math.max(
                10,
                Math.min(36, (innerWidth / Math.max(1, computed.leaseTerm)) * 0.46),
              );

              const yOp = yScale(computed.annualPayment);
              const xCross = xScale(computed.crossoverYear);
              const firstRow = rows[0];
              const lastRow = rows[rows.length - 1];

              const curveSamples: CalloutPoint[] = rows.map((r) => ({
                x: xScale(r.year),
                y: yScale(r.financeTotalExpense),
              }));

              const avoidPoints: CalloutPoint[] = [
                ...curveSamples,
                { x: xCross, y: yOp },
              ];

              const calloutRequests: CalloutRequest[] = [];
              if (firstRow) {
                calloutRequests.push({
                  id: 'y1-frontload',
                  target: {
                    x: xScale(firstRow.year),
                    y: yScale(firstRow.financeTotalExpense),
                  },
                  lines: [
                    {
                      text: `Yr 1 Fin: ${formatExactCurrency(firstRow.financeTotalExpense)}`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text: `+${formatExactCurrency(firstRow.pnlExpenseGap)} vs. Op (${(computed.year1PnlFrontLoadGapPct * 100).toFixed(1)}%)`,
                      fill: 'var(--semantic-negative)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'right', 'above', 'bottom-right'],
                  priority: 10,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke: 'var(--accent-primary)',
                });
              }

              if (lastRow && computed.leaseTerm >= 2) {
                calloutRequests.push({
                  id: 'yn-relief',
                  target: {
                    x: xScale(lastRow.year),
                    y: yScale(lastRow.financeTotalExpense),
                  },
                  lines: [
                    {
                      text: `Yr ${lastRow.year} Fin: ${formatExactCurrency(lastRow.financeTotalExpense)}`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text: `${formatExactCurrency(lastRow.pnlExpenseGap)} vs. Op (relief)`,
                      fill: 'var(--semantic-positive)',
                    },
                  ],
                  preferredPlacements: ['bottom-left', 'left', 'top-left', 'below'],
                  priority: 8,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke: 'var(--border-strong)',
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
                  <GridColumns
                    scale={xScale}
                    height={innerHeight}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                    tickValues={rows.map((r) => r.year)}
                  />

                  {/* Subtle stacked component bars for Finance Lease: ROU Amort (bottom) + Interest (top) */}
                  {rows.map((r) => {
                    const cx = xScale(r.year);
                    const yBase = yScale(0);
                    const yAmortTop = yScale(r.financeRouAmort);
                    const yTotalTop = yScale(r.financeTotalExpense);
                    return (
                      <g key={r.year}>
                        <Bar
                          x={cx - barWidth / 2}
                          y={yAmortTop}
                          width={barWidth}
                          height={Math.max(0, yBase - yAmortTop)}
                          fill="var(--accent-primary)"
                          fillOpacity={0.14}
                          rx={2}
                        />
                        <Bar
                          x={cx - barWidth / 2}
                          y={yTotalTop}
                          width={barWidth}
                          height={Math.max(0, yAmortTop - yTotalTop)}
                          fill="var(--series-secondary)"
                          fillOpacity={0.22}
                          rx={2}
                        />
                      </g>
                    );
                  })}

                  {/* Vertical crossover guide */}
                  {computed.discountRate > 1e-6 &&
                    xCross >= 0 &&
                    xCross <= innerWidth && (
                      <g>
                        <line
                          x1={xCross}
                          x2={xCross}
                          y1={0}
                          y2={innerHeight}
                          stroke="var(--border-strong)"
                          strokeWidth={1.1}
                          strokeDasharray="3,3"
                        />
                        {!isCompact && (
                          <text
                            x={Math.min(innerWidth - 4, Math.max(4, xCross + 5))}
                            y={14}
                            fontSize={10}
                            fontFamily="var(--font-mono)"
                            fill="var(--text-muted)"
                          >
                            Crossover Yr {computed.crossoverYear.toFixed(1)}
                          </text>
                        )}
                      </g>
                    )}

                  {/* Flat US GAAP Operating Lease Expense reference line (PMT) */}
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yOp}
                    y2={yOp}
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                    strokeDasharray="6,4"
                  />

                  {/* Finance Total P&L Expense curve */}
                  <LinePath
                    data={rows}
                    x={(d) => xScale(d.year)}
                    y={(d) => yScale(d.financeTotalExpense)}
                    curve={curveMonotoneX}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.4}
                  />

                  {/* Year markers */}
                  {rows.map((r) => (
                    <circle
                      key={`pt-${r.year}`}
                      cx={xScale(r.year)}
                      cy={yScale(r.financeTotalExpense)}
                      r={4}
                      fill={
                        r.pnlExpenseGap > 0.5
                          ? 'var(--accent-primary)'
                          : 'var(--semantic-positive)'
                      }
                      stroke="var(--bg-surface)"
                      strokeWidth={1.6}
                    />
                  ))}

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                  <AxisLeft
                    scale={yScale}
                    numTicks={isCompact ? 4 : 5}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => formatCompactCurrency(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'end',
                      dy: '0.33em',
                    })}
                    label="Annual P&L expense"
                    labelOffset={48}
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
                    tickValues={
                      computed.leaseTerm <= 8
                        ? rows.map((r) => r.year)
                        : rows.filter((r) => r.year === 1 || r.year % 2 === 0 || r.year === computed.leaseTerm).map((r) => r.year)
                    }
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => `Yr ${Number(v)}`}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                    label="Lease year"
                    labelOffset={24}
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
              IFRS Finance total expense (Int + Amort)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
              US GAAP Operating expense (PMT)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--series-secondary)]/25" />
              Interest component
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]/15" />
              ROU amortization
            </span>
          </div>
        </>
      )}

      {/* PANEL 2: LESSEE ROU ASSET VS. LEASE LIABILITY WEDGE */}
      {!computed.isLessor && effectivePanel === 'balance-sheet' && (
        <>
          <PlotFrame
            title="Lessee balance-sheet trajectory showing IFRS Finance straight-line ROU asset falling below Lease Liability"
            height={plotHeight}
            minHeight={170}
            margin={{ top: 22, right: 24, bottom: 48, left: 64 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const pts = computed.balanceTrajectory;
              const yMax = Math.max(computed.initialPv * 1.12, 1);

              const xScale = scaleLinear<number>({
                domain: [0, computed.leaseTerm],
                range: [0, innerWidth],
              });
              const yScale = scaleLinear<number>({
                domain: [0, yMax],
                range: [innerHeight, 0],
                nice: true,
              });

              const peakPoint = pts.find(
                (pt) => pt.year === computed.peakEquityWedgeYear,
              );

              const curveSamples: CalloutPoint[] = pts.flatMap((pt) => [
                { x: xScale(pt.year), y: yScale(pt.leaseLiability) },
                { x: xScale(pt.year), y: yScale(pt.financeRouAsset) },
              ]);

              const calloutRequests: CalloutRequest[] = [];
              if (peakPoint && computed.peakEquityWedge < -0.5) {
                const midY =
                  (yScale(peakPoint.leaseLiability) +
                    yScale(peakPoint.financeRouAsset)) /
                  2;
                calloutRequests.push({
                  id: 'peak-wedge',
                  target: { x: xScale(peakPoint.year), y: midY },
                  lines: [
                    {
                      text: `Peak wedge (Yr ${peakPoint.year}): ${formatExactCurrency(peakPoint.rouLiabilityWedge)}`,
                      fill: 'var(--semantic-negative)',
                    },
                    {
                      text: `ROU ${formatExactCurrency(peakPoint.financeRouAsset)} vs. Liab ${formatExactCurrency(peakPoint.leaseLiability)}`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                  preferredPlacements: ['bottom-left', 'top-right', 'left', 'right'],
                  priority: 10,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke: 'var(--semantic-negative)',
                });
              }

              calloutRequests.push({
                id: 'initial-pv',
                target: { x: xScale(0), y: yScale(computed.initialPv) },
                lines: [
                  {
                    text: `Commencement: ${formatExactCurrency(computed.initialPv)}`,
                    fill: 'var(--text-primary)',
                  },
                  {
                    text: 'US GAAP Op: ROU = Liability every year',
                    fill: 'var(--text-muted)',
                  },
                ],
                preferredPlacements: ['right', 'top-right', 'bottom-right'],
                priority: 7,
                fontSize: 11,
                lineHeight: 14,
                padX: 8,
                padY: 5,
                stroke: 'var(--border-strong)',
              });

              const callouts = resolveCalloutLayout({
                requests: calloutRequests,
                avoidPoints: peakPoint
                  ? [
                      {
                        x: xScale(peakPoint.year),
                        y: yScale(peakPoint.leaseLiability),
                      },
                      {
                        x: xScale(peakPoint.year),
                        y: yScale(peakPoint.financeRouAsset),
                      },
                    ]
                  : [],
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
                  <GridColumns
                    scale={xScale}
                    height={innerHeight}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                    numTicks={isCompact ? 4 : Math.min(8, computed.leaseTerm)}
                  />

                  {/* Shaded Temporary Equity Drag Wedge (ROU_Fin < Liability) */}
                  <Area
                    data={pts}
                    x={(d) => xScale(d.year)}
                    y0={(d) => yScale(d.financeRouAsset)}
                    y1={(d) => yScale(d.leaseLiability)}
                    curve={curveMonotoneX}
                    fill="var(--semantic-negative)"
                    fillOpacity={0.12}
                  />

                  {/* Lease Liability (= US GAAP Operating ROU Asset) */}
                  <LinePath
                    data={pts}
                    x={(d) => xScale(d.year)}
                    y={(d) => yScale(d.leaseLiability)}
                    curve={curveMonotoneX}
                    stroke="var(--series-secondary)"
                    strokeWidth={2.4}
                  />

                  {/* IFRS / Finance ROU Asset (straight line) */}
                  <LinePath
                    data={pts}
                    x={(d) => xScale(d.year)}
                    y={(d) => yScale(d.financeRouAsset)}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.4}
                  />

                  {/* Vertical caliper at peak wedge year */}
                  {peakPoint && computed.peakEquityWedge < -0.5 && (
                    <g>
                      <line
                        x1={xScale(peakPoint.year)}
                        x2={xScale(peakPoint.year)}
                        y1={yScale(peakPoint.leaseLiability)}
                        y2={yScale(peakPoint.financeRouAsset)}
                        stroke="var(--semantic-negative)"
                        strokeWidth={2.2}
                      />
                      <circle
                        cx={xScale(peakPoint.year)}
                        cy={yScale(peakPoint.leaseLiability)}
                        r={4}
                        fill="var(--series-secondary)"
                        stroke="var(--bg-surface)"
                        strokeWidth={1.5}
                      />
                      <circle
                        cx={xScale(peakPoint.year)}
                        cy={yScale(peakPoint.financeRouAsset)}
                        r={4}
                        fill="var(--accent-primary)"
                        stroke="var(--bg-surface)"
                        strokeWidth={1.5}
                      />
                    </g>
                  )}

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                  <AxisLeft
                    scale={yScale}
                    numTicks={isCompact ? 4 : 5}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => formatCompactCurrency(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'end',
                      dy: '0.33em',
                    })}
                    label="Carrying value"
                    labelOffset={48}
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
                    numTicks={isCompact ? 4 : Math.min(8, computed.leaseTerm)}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => `Yr ${Number(v)}`}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                    label="End of lease year"
                    labelOffset={24}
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
              <span className="inline-block h-[2.5px] w-4 bg-[var(--series-secondary)]" />
              Lease Liability (= US GAAP Operating ROU)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
              IFRS Finance ROU Asset (straight-line)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--semantic-negative)]/40 bg-[var(--semantic-negative)]/15" />
              Temporary Finance equity drag (ROU &lt; Liab)
            </span>
          </div>
        </>
      )}

      {/* PANEL 3: LESSEE CFO / CFF CASH OUTFLOW SPLIT */}
      {!computed.isLessor && effectivePanel === 'cash-flow' && (
        <>
          <PlotFrame
            title="Lessee annual cash outflow reclassification showing Finance CFO plus CFF split versus 100% Operating CFO"
            height={plotHeight}
            minHeight={170}
            margin={{ top: 22, right: 24, bottom: 48, left: 64 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const rows = computed.schedule;
              const yMax = Math.max(computed.annualPayment * 1.24, 1);

              const xBand = scaleBand<number>({
                domain: rows.map((r) => r.year),
                range: [0, innerWidth],
                padding: 0.28,
              });
              const yScale = scaleLinear<number>({
                domain: [0, yMax],
                range: [innerHeight, 0],
                nice: true,
              });

              const groupW = xBand.bandwidth();
              const subW = Math.max(6, (groupW - 4) / 2);
              const firstRow = rows[0];
              const lastRow = rows[rows.length - 1];

              const avoidBoxes: CalloutBox[] = rows.map((r) => {
                const bx = xBand(r.year) ?? 0;
                const topY = yScale(r.payment);
                return {
                  x: bx,
                  y: topY,
                  width: groupW,
                  height: innerHeight - topY,
                };
              });

              const calloutRequests: CalloutRequest[] = [];
              if (firstRow) {
                const x1 = (xBand(firstRow.year) ?? 0) + subW / 2;
                calloutRequests.push({
                  id: 'y1-cfo-split',
                  target: { x: x1, y: yScale(firstRow.payment) },
                  lines: [
                    {
                      text: `Yr 1 Fin: CFO ${formatCompactCurrency(firstRow.financeCfo)} · CFF ${formatCompactCurrency(firstRow.financeCff)}`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text: `CFO boost vs. Op: +${formatExactCurrency(firstRow.cfoBoostFinance)}`,
                      fill: 'var(--semantic-positive)',
                    },
                  ],
                  preferredPlacements: ['above', 'top-right', 'right'],
                  priority: 10,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke: 'var(--accent-primary)',
                });
              }

              if (lastRow && computed.leaseTerm >= 3) {
                const xLast = (xBand(lastRow.year) ?? 0) + subW / 2;
                calloutRequests.push({
                  id: 'yn-cfo-split',
                  target: { x: xLast, y: yScale(lastRow.interestExpense) },
                  lines: [
                    {
                      text: `Yr ${lastRow.year}: ${((lastRow.principalReduction / lastRow.payment) * 100).toFixed(0)}% in CFF`,
                      fill: 'var(--series-secondary)',
                    },
                  ],
                  preferredPlacements: ['top-left', 'above', 'left'],
                  priority: 7,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 7,
                  padY: 4,
                  stroke: 'var(--border-strong)',
                });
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

                  {/* Total cash outflow PMT guide */}
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yScale(computed.annualPayment)}
                    y2={yScale(computed.annualPayment)}
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />

                  {rows.map((r) => {
                    const bx = xBand(r.year) ?? 0;
                    const yBase = yScale(0);
                    const yIntTop = yScale(r.interestExpense);
                    const yPmtTop = yScale(r.payment);

                    return (
                      <g key={r.year}>
                        {/* Finance Lease Bar: CFO (Interest) bottom + CFF (Principal) top */}
                        <Bar
                          x={bx}
                          y={yIntTop}
                          width={subW}
                          height={Math.max(0, yBase - yIntTop)}
                          fill="var(--accent-primary)"
                          fillOpacity={0.85}
                          rx={2}
                        />
                        <Bar
                          x={bx}
                          y={yPmtTop}
                          width={subW}
                          height={Math.max(0, yIntTop - yPmtTop)}
                          fill="var(--series-secondary)"
                          fillOpacity={0.78}
                          rx={2}
                        />

                        {/* US GAAP Operating Lease Bar: 100% CFO */}
                        <Bar
                          x={bx + subW + 4}
                          y={yPmtTop}
                          width={subW}
                          height={Math.max(0, yBase - yPmtTop)}
                          fill="var(--text-muted)"
                          fillOpacity={0.28}
                          stroke="var(--text-muted)"
                          strokeWidth={1}
                          rx={2}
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
                    tickFormat={(v) => formatCompactCurrency(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'end',
                      dy: '0.33em',
                    })}
                    label="Annual cash outflow magnitude"
                    labelOffset={48}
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
                    tickFormat={(v) => `Yr ${Number(v)}`}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                    label="Lease year (left: Finance split · right: Operating 100% CFO)"
                    labelOffset={24}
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
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]/85" />
              Finance CFO outflow (Interest)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--series-secondary)]/80" />
              Finance CFF outflow (Principal)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--text-muted)] bg-[var(--text-muted)]/30" />
              Operating 100% CFO outflow (PMT)
            </span>
          </div>
        </>
      )}

      {/* PANEL 4: LESSOR P&L PROFIT TIMING */}
      {computed.isLessor && effectivePanel === 'pnl' && (
        <>
          <PlotFrame
            title="Lessor profit recognition comparing Finance upfront gain plus interest revenue against Operating steady net profit"
            height={plotHeight}
            minHeight={170}
            margin={{ top: 22, right: 24, bottom: 48, left: 64 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const years = [0, ...computed.schedule.map((r) => r.year)];
              const financeProfits = [
                computed.lessorUpfrontGain,
                ...computed.schedule.map((r) => r.lessorFinanceInterestRevenue),
              ];
              const opProfits = [
                0,
                ...computed.schedule.map((r) => r.lessorOperatingNetProfit),
              ];

              const minY = Math.min(0, ...financeProfits, ...opProfits);
              const maxY = Math.max(1, ...financeProfits, ...opProfits);
              const pad = Math.max((maxY - minY) * 0.18, 1000);

              const xBand = scaleBand<number>({
                domain: years,
                range: [0, innerWidth],
                padding: 0.28,
              });
              const yScale = scaleLinear<number>({
                domain: [minY < 0 ? minY - pad : 0, maxY + pad],
                range: [innerHeight, 0],
                nice: true,
              });

              const yZero = yScale(0);
              const groupW = xBand.bandwidth();
              const subW = Math.max(6, (groupW - 4) / 2);

              const x0Center = (xBand(0) ?? 0) + subW / 2;
              const y0Val = yScale(computed.lessorUpfrontGain);
              const firstRow = computed.schedule[0];

              const calloutRequests: CalloutRequest[] = [
                {
                  id: 'lessor-upfront-gain',
                  target: { x: x0Center, y: y0Val },
                  lines: [
                    {
                      text: `t = 0 Fin Gain: ${formatExactCurrency(computed.lessorUpfrontGain)}`,
                      fill:
                        computed.lessorUpfrontGain >= 0
                          ? 'var(--semantic-positive)'
                          : 'var(--semantic-negative)',
                    },
                    {
                      text: `PV ${formatCompactCurrency(computed.initialPv)} − CV₀ ${formatCompactCurrency(computed.lessorCarryingValue)}`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'right', 'above'],
                  priority: 10,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke:
                    computed.lessorUpfrontGain >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)',
                },
              ];

              if (firstRow) {
                const x1Center = (xBand(1) ?? 0) + subW + 4 + subW / 2;
                calloutRequests.push({
                  id: 'lessor-op-steady',
                  target: {
                    x: x1Center,
                    y: yScale(firstRow.lessorOperatingNetProfit),
                  },
                  lines: [
                    {
                      text: `Op Net: ${formatExactCurrency(firstRow.lessorOperatingNetProfit)}/yr`,
                      fill: 'var(--series-secondary)',
                    },
                    {
                      text: `Rent ${formatCompactCurrency(firstRow.lessorOperatingRentalRevenue)} − Depr ${formatCompactCurrency(firstRow.lessorOperatingDepreciation)}`,
                      fill: 'var(--text-muted)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'above', 'bottom-right'],
                  priority: 8,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke: 'var(--border-strong)',
                });
              }

              const callouts = resolveCalloutLayout({
                requests: calloutRequests,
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

                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yZero}
                    y2={yZero}
                    stroke="var(--border-strong)"
                    strokeWidth={1.2}
                  />

                  {years.map((yr, idx) => {
                    const bx = xBand(yr) ?? 0;
                    const finVal = financeProfits[idx] ?? 0;
                    const opVal = opProfits[idx] ?? 0;
                    const finTop = finVal >= 0 ? yScale(finVal) : yZero;
                    const finH = Math.abs(yScale(finVal) - yZero);
                    const opTop = opVal >= 0 ? yScale(opVal) : yZero;
                    const opH = Math.abs(yScale(opVal) - yZero);

                    return (
                      <g key={yr}>
                        <Bar
                          x={bx}
                          y={finTop}
                          width={subW}
                          height={finH}
                          fill={
                            yr === 0
                              ? finVal >= 0
                                ? 'var(--semantic-positive)'
                                : 'var(--semantic-negative)'
                              : 'var(--accent-primary)'
                          }
                          fillOpacity={0.85}
                          rx={2}
                        />
                        {yr > 0 && (
                          <Bar
                            x={bx + subW + 4}
                            y={opTop}
                            width={subW}
                            height={opH}
                            fill="var(--series-secondary)"
                            fillOpacity={0.75}
                            rx={2}
                          />
                        )}
                      </g>
                    );
                  })}

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                  <AxisLeft
                    scale={yScale}
                    numTicks={isCompact ? 4 : 5}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => formatCompactCurrency(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'end',
                      dy: '0.33em',
                    })}
                    label="Annual pre-tax profit"
                    labelOffset={48}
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
                    tickFormat={(v) => (Number(v) === 0 ? 't = 0' : `Yr ${Number(v)}`)}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                    label="Lease timeline (t = 0 commencement + Years 1..n)"
                    labelOffset={24}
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
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-positive)]/85" />
              Finance upfront selling gain (t = 0)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]/85" />
              Finance interest revenue (Years 1..n)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--series-secondary)]/75" />
              Operating net profit (Rent − Depr)
            </span>
          </div>
        </>
      )}

      {/* PANEL 5: LESSOR LEASE RECEIVABLE VS. OPERATING NET PP&E */}
      {computed.isLessor && effectivePanel === 'balance-sheet' && (
        <>
          <PlotFrame
            title="Lessor balance-sheet asset carrying value comparing Finance Lease Receivable against Operating Net PP&E"
            height={plotHeight}
            minHeight={170}
            margin={{ top: 22, right: 24, bottom: 48, left: 64 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const pts = computed.balanceTrajectory;
              const yMax = Math.max(
                computed.initialPv,
                computed.lessorCarryingValue,
                1,
              ) * 1.14;

              const xScale = scaleLinear<number>({
                domain: [0, computed.leaseTerm],
                range: [0, innerWidth],
              });
              const yScale = scaleLinear<number>({
                domain: [0, yMax],
                range: [innerHeight, 0],
                nice: true,
              });

              const yr1Pt = pts[1];
              const calloutRequests: CalloutRequest[] = [];
              if (yr1Pt) {
                calloutRequests.push({
                  id: 'lessor-y1-assets',
                  target: {
                    x: xScale(1),
                    y: yScale(yr1Pt.lessorLeaseReceivable),
                  },
                  lines: [
                    {
                      text: `Yr 1 Fin Rec: ${formatExactCurrency(yr1Pt.lessorLeaseReceivable)}`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text: `Yr 1 Op Net PP&E: ${formatExactCurrency(yr1Pt.lessorOperatingNetPpe)}`,
                      fill: 'var(--series-secondary)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'right', 'bottom-left'],
                  priority: 10,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke: 'var(--accent-primary)',
                });
              }

              const callouts = resolveCalloutLayout({
                requests: calloutRequests,
                curveSamples: pts.map((pt) => ({
                  x: xScale(pt.year),
                  y: yScale(pt.lessorLeaseReceivable),
                })),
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
                  <GridColumns
                    scale={xScale}
                    height={innerHeight}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                    numTicks={isCompact ? 4 : Math.min(8, computed.leaseTerm)}
                  />

                  <Area
                    data={pts}
                    x={(d) => xScale(d.year)}
                    y0={(d) => yScale(d.lessorOperatingNetPpe)}
                    y1={(d) => yScale(d.lessorLeaseReceivable)}
                    curve={curveMonotoneX}
                    fill="var(--accent-primary)"
                    fillOpacity={0.1}
                  />

                  <LinePath
                    data={pts}
                    x={(d) => xScale(d.year)}
                    y={(d) => yScale(d.lessorLeaseReceivable)}
                    curve={curveMonotoneX}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.4}
                  />

                  <LinePath
                    data={pts}
                    x={(d) => xScale(d.year)}
                    y={(d) => yScale(d.lessorOperatingNetPpe)}
                    stroke="var(--series-secondary)"
                    strokeWidth={2.4}
                    strokeDasharray="6,4"
                  />

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                  <AxisLeft
                    scale={yScale}
                    numTicks={isCompact ? 4 : 5}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => formatCompactCurrency(Number(v))}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'end',
                      dy: '0.33em',
                    })}
                    label="Lessor asset carrying value"
                    labelOffset={48}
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
                    numTicks={isCompact ? 4 : Math.min(8, computed.leaseTerm)}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => `Yr ${Number(v)}`}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                    label="End of lease year"
                    labelOffset={24}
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
              Finance Lease Receivable (starts at PV₀)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
              Operating Net PP&amp;E (starts at CV₀, SL depr)
            </span>
          </div>
        </>
      )}

      {/* Quiet ratio impact summary footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[11px] font-mono-num text-[var(--text-secondary)]">
        {computed.isLessor ? (
          <>
            <span>
              Finance total profit: {formatExactCurrency(computed.lessorTotalFinanceProfit)}
            </span>
            <span>
              Operating total profit: {formatExactCurrency(computed.lessorTotalOperatingProfit)}
            </span>
            <span>
              PV / FV probe: {(computed.pvToFvRatio * 100).toFixed(1)}%
            </span>
          </>
        ) : (
          <>
            <span>
              Finance EBITDA boost: +{formatExactCurrency(computed.year1EbitdaBoost)}/yr
            </span>
            <span>
              Finance EBIT boost: +{formatExactCurrency(computed.year1EbitBoost)}/yr
            </span>
            <span>
              Mid-lease Asset Turnover: Higher under Finance (ROU &lt; Liab)
            </span>
          </>
        )}
      </div>
    </div>
  );
}
