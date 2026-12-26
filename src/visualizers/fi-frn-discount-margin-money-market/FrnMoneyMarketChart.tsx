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
import { useFrnMmGrid } from '@/engine/use-surface-grid';
import {
  computeFrnMmGrid,
  type FrnMoneyMarketOutput,
  type FrnMoneyMarketParams,
} from '@/math/fixed-income/frn-money-market';

const TENOR_STYLES: Record<
  number,
  { stroke: string; strokeWidth: number; opacity: number; dash?: string }
> = {
  30: { stroke: 'var(--text-muted)', strokeWidth: 1.3, opacity: 0.65, dash: '3,3' },
  90: { stroke: 'var(--text-secondary)', strokeWidth: 1.6, opacity: 0.85 },
  180: { stroke: 'var(--series-secondary)', strokeWidth: 2.0, opacity: 1 },
  360: { stroke: 'var(--semantic-positive)', strokeWidth: 2.2, opacity: 1 },
};

export function FrnMoneyMarketChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 420,
}: VisualizerChartProps<FrnMoneyMarketParams, FrnMoneyMarketOutput>) {
  const fallbackHeatmapGrid = useMemo(
    () =>
      computeFrnMmGrid(
        {
          mode: params.mode,
          mrr: params.mrr,
          quotedMargin: params.quotedMargin,
          discountMargin: params.discountMargin,
          frnFrequency: params.frnFrequency,
          frnMaturityYears: params.frnMaturityYears,
          mmQuoteType: params.mmQuoteType,
          mmQuotedRate: params.mmQuotedRate,
          daysToMaturity: params.daysToMaturity,
          yearBasis: params.yearBasis,
        },
        28,
      ),
    [
      params.mode,
      params.mrr,
      params.quotedMargin,
      params.discountMargin,
      params.frnFrequency,
      params.frnMaturityYears,
      params.mmQuoteType,
      params.mmQuotedRate,
      params.daysToMaturity,
      params.yearBasis,
    ],
  );
  const heatmapGrid = useFrnMmGrid(params, fallbackHeatmapGrid, viewMode === 'heatmap-2d', 28);

  if (viewMode === 'heatmap-2d') {
    if (computed.mode === 0) {
      return (
        <Heatmap2D
          grid={heatmapGrid}
          xLabel="Market reference rate (MRR) · Click any cell to update (MRR, DM)"
          yLabel="Discount margin (DM)"
          formatX={(x) => `${(x * 100).toFixed(1)}%`}
          formatY={(y) => `${(y * 100).toFixed(1)}%`}
          formatValue={(v) => `$${v.toFixed(2)}`}
          formatLegendValue={(v) => `$${v.toFixed(0)}`}
          xShortLabel="MRR"
          yShortLabel="DM"
          valuePrefix="FRN "
          currentX={computed.frn.mrr}
          currentY={computed.frn.discountMargin}
          undefinedLabel="Invalid (1 + (MRR+DM)/m < 0.01)"
          footnote={`Nearly horizontal bands show FRN price is driven by DM relative to QM (${(computed.frn.quotedMargin * 10000).toFixed(0)} bps), not MRR`}
          ariaLabel="Heatmap of floating-rate note price across market reference rate and discount margin"
          height={height}
          onSelectPoint={(mrr, dm) =>
            onChangeParams({
              mrr: Math.round(mrr * 2000) / 2000,
              discountMargin: Math.round(dm * 10000) / 10000,
            })
          }
        />
      );
    }

    return (
      <Heatmap2D
        grid={heatmapGrid}
        xLabel={`Discount rate (DR, ${computed.mm.yearBasis}-day) · Click any cell to update (DR, Days)`}
        yLabel="Days to maturity"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${Math.round(y)}d`}
        formatValue={(v) => `+${v.toFixed(1)} bps`}
        formatLegendValue={(v) => `+${v.toFixed(0)} bps`}
        xShortLabel="DR"
        yShortLabel="Days"
        valuePrefix="BEY − DR "
        currentX={computed.mm.discountRateOnBasis}
        currentY={computed.mm.daysToMaturity}
        footnote="Understatement gap widens nonlinearly with higher discount rates and longer maturities"
        ariaLabel="Heatmap of bond equivalent yield minus discount rate understatement gap across discount rate and days to maturity"
        height={height}
        onSelectPoint={(dr, days) =>
          onChangeParams({
            mmQuoteType: 0,
            mmQuotedRate: Math.round(dr * 10000) / 10000,
            daysToMaturity: Math.max(
              7,
              Math.min(computed.mm.yearBasis, Math.round(days)),
            ),
          })
        }
      />
    );
  }

  // Primary 2D — Mode 0: FRN Pricing & Discount Margin + MRR Sensitivity Comparison
  if (computed.mode === 0) {
    const { frn } = computed;
    const dmPoints = frn.dmCurve;
    const dmMin = dmPoints[0]?.dm ?? 0;
    const dmMax = dmPoints[dmPoints.length - 1]?.dm ?? 0.08;

    const dmPrices = dmPoints.map((p) => p.price);
    const dmRawMinY = Math.min(98, ...dmPrices);
    const dmRawMaxY = Math.max(102, ...dmPrices);
    const dmPadY = Math.max(1.5, (dmRawMaxY - dmRawMinY) * 0.12);
    const dmYMin = Math.max(50, dmRawMinY - dmPadY);
    const dmYMax = dmRawMaxY + dmPadY;

    // Partition curve into premium (DM <= QM) and discount (DM >= QM) regions
    const clampedQm = Math.min(dmMax, Math.max(dmMin, frn.quotedMargin));
    const premiumPoints = dmPoints.filter((p) => p.dm <= clampedQm + 1e-9);
    if (
      premiumPoints.length > 0 &&
      Math.abs((premiumPoints[premiumPoints.length - 1]?.dm ?? 0) - clampedQm) > 1e-6
    ) {
      premiumPoints.push({ dm: clampedQm, price: 100 });
    }
    const discountPoints = dmPoints.filter((p) => p.dm >= clampedQm - 1e-9);
    if (
      discountPoints.length > 0 &&
      Math.abs((discountPoints[0]?.dm ?? 0) - clampedQm) > 1e-6
    ) {
      discountPoints.unshift({ dm: clampedQm, price: 100 });
    }

    // Secondary companion plot data: FRN vs. comparable fixed-rate bond across MRR
    const mrrPoints = frn.mrrSensitivityCurve;
    const mrrMin = mrrPoints[0]?.mrr ?? -0.02;
    const mrrMax = mrrPoints[mrrPoints.length - 1]?.mrr ?? 0.1;
    const mrrAllY = mrrPoints.flatMap((p) => [p.frnPrice, p.fixedBondPrice]);
    const mrrRawMinY = Math.min(...mrrAllY);
    const mrrRawMaxY = Math.max(...mrrAllY);
    const mrrPadY = Math.max(2, (mrrRawMaxY - mrrRawMinY) * 0.14);
    const mrrYMin = Math.max(40, mrrRawMinY - mrrPadY);
    const mrrYMax = mrrRawMaxY + mrrPadY;

    const topHeight = Math.max(260, Math.round(height * 0.66));
    const bottomHeight = 200;

    return (
      <div className="space-y-4">
        {/* Panel 1: FRN Price vs. Discount Margin */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              FRN price vs. discount margin (DM)
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              MRR {(frn.mrr * 100).toFixed(2)}% · QM {(frn.quotedMargin * 10000).toFixed(0)} bps ·{' '}
              {frn.maturityYears.toFixed(1)}Y ({frn.frequency}/yr)
            </span>
          </div>

          <PlotFrame
            title="Floating-rate note price versus discount margin with par reference at DM equal to QM"
            height={topHeight}
            margin={{ top: 20, right: 24, bottom: 56, left: 58 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const xScale = scaleLinear<number>({
                domain: [dmMin, dmMax],
                range: [0, innerWidth],
              });
              const yScale = scaleLinear<number>({
                domain: [dmYMin, dmYMax],
                range: [innerHeight, 0],
                nice: true,
              });

              const parX = xScale(clampedQm);
              const parY = yScale(100);
              const activeX = xScale(frn.discountMargin);
              const activeY = yScale(frn.price);

              const priceDiff = frn.price - 100;
              const diffText =
                frn.priceStatus === 'par'
                  ? 'At par (DM = QM)'
                  : `${frn.priceStatus === 'premium' ? 'Premium +' : 'Discount −'}$${Math.abs(priceDiff).toFixed(2)} vs par`;

              const requests: CalloutRequest[] = [
                {
                  id: 'active-dm',
                  target: { x: activeX, y: activeY },
                  priority: 2,
                  preferredPlacements: ['top-right', 'bottom-left', 'top-left', 'bottom-right'],
                  lines: [
                    {
                      text: `DM ${(frn.discountMargin * 10000).toFixed(0)} bps · PV $${frn.price.toFixed(2)}`,
                      fill: 'var(--text-primary)',
                    },
                    {
                      text: diffText,
                      fill:
                        frn.priceStatus === 'premium'
                          ? 'var(--semantic-positive)'
                          : frn.priceStatus === 'discount'
                            ? 'var(--semantic-negative)'
                            : 'var(--text-secondary)',
                    },
                  ],
                },
              ];

              if (Math.abs(frn.discountMargin - frn.quotedMargin) > 0.0025 && frn.quotedMargin >= dmMin) {
                requests.push({
                  id: 'par-qm',
                  target: { x: parX, y: parY },
                  priority: 1,
                  preferredPlacements: ['bottom-left', 'top-left', 'top-right', 'bottom-right'],
                  lines: [
                    {
                      text: `Par: DM = QM (${(frn.quotedMargin * 10000).toFixed(0)} bps)`,
                      fill: 'var(--text-secondary)',
                    },
                  ],
                });
              }

              const curveSamples: CalloutPoint[] = dmPoints
                .filter((_, idx) => idx % 4 === 0)
                .map((p) => ({ x: xScale(p.dm), y: yScale(p.price) }));

              const callouts = resolveCalloutLayout({
                requests,
                avoidPoints: [
                  { x: activeX, y: activeY },
                  { x: parX, y: parY },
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
                    numTicks={isCompact ? 4 : 5}
                  />
                  <GridColumns
                    scale={xScale}
                    height={innerHeight}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                    numTicks={isCompact ? 4 : 6}
                  />

                  {/* Premium shading (DM < QM, PV > 100) */}
                  {premiumPoints.length >= 2 && (
                    <AreaClosed
                      data={premiumPoints}
                      x={(d) => xScale(d.dm)}
                      y0={() => parY}
                      y1={(d) => yScale(d.price)}
                      yScale={yScale}
                      curve={curveMonotoneX}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.11}
                    />
                  )}

                  {/* Discount shading (DM > QM, PV < 100) */}
                  {discountPoints.length >= 2 && (
                    <AreaClosed
                      data={discountPoints}
                      x={(d) => xScale(d.dm)}
                      y0={() => parY}
                      y1={(d) => yScale(d.price)}
                      yScale={yScale}
                      curve={curveMonotoneX}
                      fill="var(--semantic-negative)"
                      fillOpacity={0.1}
                    />
                  )}

                  {/* Horizontal par line (PV = 100) */}
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={parY}
                    y2={parY}
                    stroke="var(--border-strong)"
                    strokeDasharray="4,4"
                    strokeWidth={1.1}
                  />

                  {/* Vertical par reference line at DM = QM */}
                  {frn.quotedMargin >= dmMin && frn.quotedMargin <= dmMax && (
                    <line
                      x1={parX}
                      x2={parX}
                      y1={0}
                      y2={innerHeight}
                      stroke="var(--semantic-positive)"
                      strokeDasharray="4,3"
                      strokeWidth={1.3}
                    />
                  )}

                  {/* Hero FRN Price vs. DM curve */}
                  <LinePath
                    data={dmPoints}
                    x={(d) => xScale(d.dm)}
                    y={(d) => yScale(d.price)}
                    curve={curveMonotoneX}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.6}
                  />

                  {/* Par anchor dot */}
                  {frn.quotedMargin >= dmMin && frn.quotedMargin <= dmMax && (
                    <circle
                      cx={parX}
                      cy={parY}
                      r={4.5}
                      fill="var(--bg-surface)"
                      stroke="var(--semantic-positive)"
                      strokeWidth={2}
                    />
                  )}

                  {/* Active DM vertical guide & marker */}
                  <line
                    x1={activeX}
                    x2={activeX}
                    y1={activeY}
                    y2={innerHeight}
                    stroke="var(--accent-primary)"
                    strokeOpacity={0.35}
                    strokeDasharray="2,3"
                  />
                  <circle
                    cx={activeX}
                    cy={activeY}
                    r={5.5}
                    fill="var(--accent-primary)"
                    stroke="var(--bg-surface)"
                    strokeWidth={1.8}
                  />

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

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
                    label="Discount margin (DM)"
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
        </div>

        {/* Panel 2: FRN vs. Comparable Fixed-Rate Bond over MRR */}
        <div className="border-t border-[var(--border-hairline)] pt-3">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              Benchmark rate invariance: FRN vs. comparable fixed-rate bond across MRR
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              +100 bps MRR: FRN {frn.frnMrrDelta100bps >= 0 ? '+' : ''}
              {frn.frnMrrDelta100bps.toFixed(2)} vs. Fixed{' '}
              {frn.fixedMrrDelta100bps >= 0 ? '+' : ''}
              {frn.fixedMrrDelta100bps.toFixed(2)}
            </span>
          </div>

          <PlotFrame
            title="Comparison of flat FRN price curve versus steep fixed-rate bond price curve across market reference rates"
            height={bottomHeight}
            minHeight={175}
            margin={{ top: 14, right: 24, bottom: 52, left: 58 }}
          >
            {({ innerWidth, innerHeight, margin, isCompact }) => {
              const xScale = scaleLinear<number>({
                domain: [mrrMin, mrrMax],
                range: [0, innerWidth],
              });
              const yScale = scaleLinear<number>({
                domain: [mrrYMin, mrrYMax],
                range: [innerHeight, 0],
                nice: true,
              });

              const activeMrrX = xScale(frn.mrr);
              const activeMrrY = yScale(frn.price);
              const zeroX = xScale(0);

              const callouts = resolveCalloutLayout({
                requests: [
                  {
                    id: 'mrr-crossover',
                    target: { x: activeMrrX, y: activeMrrY },
                    priority: 1,
                    preferredPlacements: ['top-right', 'bottom-left', 'top-left', 'bottom-right'],
                    lines: [
                      {
                        text: `MRR ${(frn.mrr * 100).toFixed(2)}% · Both $${frn.price.toFixed(2)}`,
                        fill: 'var(--text-primary)',
                      },
                      {
                        text: `Fixed coupon locked at ${(frn.annualCouponRate * 100).toFixed(2)}%`,
                        fill: 'var(--series-secondary)',
                      },
                    ],
                  },
                ],
                avoidPoints: [{ x: activeMrrX, y: activeMrrY }],
                curveSamples: mrrPoints
                  .filter((_, idx) => idx % 4 === 0)
                  .flatMap((p) => [
                    { x: xScale(p.mrr), y: yScale(p.frnPrice) },
                    { x: xScale(p.mrr), y: yScale(p.fixedBondPrice) },
                  ]),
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
                    numTicks={isCompact ? 3 : 4}
                  />
                  <GridColumns
                    scale={xScale}
                    height={innerHeight}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                    numTicks={isCompact ? 4 : 6}
                  />

                  {/* Zero MRR vertical hairline */}
                  <line
                    x1={zeroX}
                    x2={zeroX}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--text-muted)"
                    strokeOpacity={0.35}
                    strokeWidth={1}
                  />

                  {/* Steep fixed-rate bond curve */}
                  <LinePath
                    data={mrrPoints}
                    x={(d) => xScale(d.mrr)}
                    y={(d) => yScale(d.fixedBondPrice)}
                    curve={curveMonotoneX}
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                    strokeDasharray="6,4"
                  />

                  {/* Nearly flat FRN curve */}
                  <LinePath
                    data={mrrPoints}
                    x={(d) => xScale(d.mrr)}
                    y={(d) => yScale(d.frnPrice)}
                    curve={curveMonotoneX}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.4}
                  />

                  {/* Crossover marker at active MRR */}
                  <circle
                    cx={activeMrrX}
                    cy={activeMrrY}
                    r={5}
                    fill="var(--bg-surface)"
                    stroke="var(--accent-primary)"
                    strokeWidth={2.2}
                  />

                  {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                  <AxisLeft
                    scale={yScale}
                    numTicks={isCompact ? 3 : 4}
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
                    label="Market reference rate (MRR)"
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
        </div>

        {/* Quiet inline legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
            FRN reset-date price
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Comparable fixed-rate bond
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/15" />
            Premium zone (DM &lt; QM)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-negative)]/40 bg-[var(--semantic-negative)]/15" />
            Discount zone (DM &gt; QM)
          </span>
        </div>
      </div>
    );
  }

  // Primary 2D — Mode 1: Money Market BEY vs. DR across Maturities + Example 4 Table
  const { mm, mmTenorCurves, mmActiveTenorCurve, example4Comparison } = computed;
  const maxDr = 0.15;
  const maxBey = Math.max(
    0.18,
    mm.bey + 0.015,
    ...mmTenorCurves.flatMap((c) => c.points.map((p) => p.bey)),
  );
  const standardDaysSet = new Set(mmTenorCurves.map((c) => c.days));
  const showCustomTenor = !standardDaysSet.has(mmActiveTenorCurve.days);

  return (
    <div className="space-y-4">
      <PlotFrame
        title="Money market bond equivalent yield versus discount rate across maturities above the 45-degree identity line"
        height={height}
        margin={{ top: 24, right: 24, bottom: 60, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, maxDr],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxBey],
            range: [innerHeight, 0],
            nice: true,
          });

          const activeDr = Math.min(maxDr, Math.max(0, mm.discountRateOnBasis));
          const activeX = xScale(activeDr);
          const activeBeyY = yScale(mm.bey);
          const activeDiagY = yScale(activeDr);

          const diagPoints = [
            { x: 0, y: 0 },
            { x: maxDr, y: maxDr },
          ];

          const curveSamples: CalloutPoint[] = [
            ...mmActiveTenorCurve.points
              .filter((_, i) => i % 4 === 0)
              .map((p) => ({ x: xScale(p.dr), y: yScale(p.bey) })),
            ...mmTenorCurves
              .flatMap((c) => c.points.filter((_, i) => i % 8 === 0))
              .map((p) => ({ x: xScale(p.dr), y: yScale(p.bey) })),
          ];

          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'active-mm',
                target: { x: activeX, y: activeBeyY },
                priority: 2,
                preferredPlacements: ['top-left', 'top-right', 'bottom-right', 'above'],
                lines: [
                  {
                    text: `BEY ${(mm.bey * 100).toFixed(3)}% (${mm.daysToMaturity}d · ${mm.yearBasis}d basis)`,
                    fill: 'var(--text-primary)',
                  },
                  {
                    text: `+${mm.beyMinusDrBps.toFixed(1)} bps above DR · APR₂ ${(mm.semiannualApr2 * 100).toFixed(3)}%`,
                    fill: 'var(--semantic-positive)',
                  },
                ],
              },
            ],
            avoidPoints: [
              { x: activeX, y: activeBeyY },
              { x: activeX, y: activeDiagY },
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

              {/* 45-degree identity line (BEY = DR) */}
              <LinePath
                data={diagPoints}
                x={(d) => xScale(d.x)}
                y={(d) => yScale(d.y)}
                stroke="var(--border-strong)"
                strokeWidth={1.3}
                strokeDasharray="5,4"
              />

              {/* 45-degree label */}
              {!isCompact && (
                <text
                  x={xScale(maxDr * 0.78)}
                  y={yScale(maxDr * 0.74)}
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  BEY = DR (45°)
                </text>
              )}

              {/* Standard maturity curves (30d, 90d, 180d, 360d) */}
              {mmTenorCurves.map((tenor) => {
                const style = TENOR_STYLES[tenor.days] ?? {
                  stroke: 'var(--text-secondary)',
                  strokeWidth: 1.6,
                  opacity: 0.85,
                };
                const isSelected = tenor.days === mm.daysToMaturity;
                return (
                  <LinePath
                    key={tenor.days}
                    data={tenor.points}
                    x={(d) => xScale(d.dr)}
                    y={(d) => yScale(d.bey)}
                    curve={curveMonotoneX}
                    stroke={isSelected ? 'var(--accent-primary)' : style.stroke}
                    strokeWidth={isSelected ? 2.6 : style.strokeWidth}
                    strokeOpacity={isSelected ? 1 : style.opacity}
                    strokeDasharray={isSelected ? undefined : style.dash}
                  />
                );
              })}

              {/* Custom active maturity curve when days is not 30/90/180/360 */}
              {showCustomTenor && (
                <LinePath
                  data={mmActiveTenorCurve.points}
                  x={(d) => xScale(d.dr)}
                  y={(d) => yScale(d.bey)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.6}
                />
              )}

              {/* Vertical understatement gap segment (DR -> BEY) */}
              <line
                x1={activeX}
                x2={activeX}
                y1={activeDiagY}
                y2={activeBeyY}
                stroke="var(--accent-primary)"
                strokeWidth={2.8}
              />

              {/* Diagonal base dot */}
              <circle
                cx={activeX}
                cy={activeDiagY}
                r={4}
                fill="var(--bg-surface)"
                stroke="var(--border-strong)"
                strokeWidth={2}
              />

              {/* Active BEY point */}
              <circle
                cx={activeX}
                cy={activeBeyY}
                r={5.5}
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
                tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Bond equivalent yield (BEY, 365-day)"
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
                tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label={`Equivalent discount rate (DR, ${mm.yearBasis}-day basis)`}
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
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Active maturity ({mm.daysToMaturity}d)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--semantic-positive)]" />
          360d
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
          180d
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[1.5px] w-5 bg-[var(--text-secondary)]" />
          90d
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t border-dashed border-[var(--text-muted)]" />
          30d
        </span>
      </div>

      {/* Example 4: Four 180-day instruments comparison table */}
      <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            180-day quote convention comparison (click a row to load)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Standardized on 365-day BEY
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)]">
                <th className="py-1.5 pr-3 font-medium">Instrument</th>
                <th className="py-1.5 pr-3 font-medium">Convention</th>
                <th className="py-1.5 pr-3 text-right font-medium">Quoted</th>
                <th className="py-1.5 pr-3 text-right font-medium">Price (PV)</th>
                <th className="py-1.5 pr-3 text-right font-medium">BEY (365d)</th>
                <th className="py-1.5 text-right font-medium">APR₂</th>
              </tr>
            </thead>
            <tbody>
              {example4Comparison.map((row) => {
                const isActive =
                  mm.daysToMaturity === row.daysToMaturity &&
                  mm.quoteType === row.quoteType &&
                  mm.yearBasis === row.yearBasis &&
                  Math.abs(mm.quotedRate - row.quotedRate) < 1e-5;

                return (
                  <tr
                    key={row.id}
                    onClick={() =>
                      onChangeParams({
                        mode: 1,
                        mmQuoteType: row.quoteType,
                        mmQuotedRate: row.quotedRate,
                        daysToMaturity: row.daysToMaturity,
                        yearBasis: row.yearBasis,
                      })
                    }
                    className={`cursor-pointer border-b border-[var(--border-hairline)] last:border-b-0 transition-colors hover:bg-[var(--bg-surface)] ${
                      isActive ? 'bg-[var(--bg-surface)]' : ''
                    }`}
                  >
                    <td className="py-1.5 pr-3 font-medium text-[var(--text-primary)]">
                      {row.label}
                      {row.isHighestBey && (
                        <span className="ml-2 font-mono-num text-[10px] text-[var(--semantic-positive)]">
                          Highest BEY
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pr-3 font-mono-num text-[var(--text-secondary)]">
                      {row.conventionLabel}
                    </td>
                    <td className="py-1.5 pr-3 text-right font-mono-num text-[var(--text-secondary)]">
                      {(row.quotedRate * 100).toFixed(2)}%
                    </td>
                    <td className="py-1.5 pr-3 text-right font-mono-num text-[var(--text-secondary)]">
                      ${row.pv.toFixed(3)}
                    </td>
                    <td
                      className={`py-1.5 pr-3 text-right font-mono-num font-medium ${
                        row.isHighestBey
                          ? 'text-[var(--semantic-positive)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {(row.bey * 100).toFixed(3)}%
                    </td>
                    <td className="py-1.5 text-right font-mono-num text-[var(--text-secondary)]">
                      {(row.semiannualApr2 * 100).toFixed(3)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
