'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Area, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft, AxisRight } from '@visx/axis';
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
import { useFsaInflationGrid } from '@/engine/use-surface-grid';
import {
  computeEuroAlcoScenario,
  computeInflationElasticityGrid,
  type InflationElasticityOutput,
  type InflationElasticityParams,
} from '@/math/fsa/inflation-elasticity-margins';

const Surface3DCanvas = dynamic(
  () => import('@/components/charts/Surface3DCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] items-center justify-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[13px] text-[var(--text-muted)]">
        Loading 3D surface…
      </div>
    ),
  },
);

export function InflationElasticityMarginsChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<InflationElasticityParams, InflationElasticityOutput>) {
  const fallbackSurfaceGrid = useMemo(
    () => computeInflationElasticityGrid(params, 26),
    [params],
  );
  const surfaceGrid = useFsaInflationGrid(
    params,
    fallbackSurfaceGrid,
    viewMode === 'heatmap-2d' || viewMode === 'surface-3d',
    26,
  );

  // Pure variable-cost reference curve for EuroAlco Mode 0 (f_COGS = 0%)
  const zeroFixedCurve = useMemo(() => {
    if (computed.mode !== 0) return [];
    return computeEuroAlcoScenario(params, { fixedCogsShare: 0 }).elasticityCurve;
  }, [computed.mode, params]);

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={surfaceGrid}
        xLabel="Price change g_P (%) · Click any cell to update (g_P, ε)"
        yLabel="Price elasticity of demand (ε)"
        formatX={(x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`}
        formatY={(y) => y.toFixed(1)}
        formatValue={(v) => `${surfaceGrid.unitPrefix}${v.toFixed(1)}${surfaceGrid.unitSuffix}`}
        formatLegendValue={(v) => `${surfaceGrid.unitPrefix}${v.toFixed(0)}${surfaceGrid.unitSuffix}`}
        xShortLabel="g_P"
        yShortLabel="ε"
        valuePrefix={`${surfaceGrid.metricLabel.split(' ')[0]} `}
        currentX={computed.priceChange}
        currentY={computed.elasticity}
        footnote={
          computed.mode === 0
            ? `Mode: ${computed.netPriceMode === 0 ? 'Excise / retail only' : 'Firm price hike'} · Fixed COGS ${(computed.fixedCogsShare * 100).toFixed(0)}%`
            : `Input inflation πc = ${(computed.inputInflation * 100).toFixed(0)}%`
        }
        ariaLabel={`${surfaceGrid.metricLabel} heatmap over price change and price elasticity`}
        height={height}
        onSelectPoint={(nextGp, nextEps) => {
          onChangeParams({
            priceChange: Math.min(0.2, Math.max(-0.1, Math.round(nextGp * 200) / 200)),
            elasticity: Math.min(2.0, Math.max(0.0, Math.round(nextEps * 10) / 10)),
          });
        }}
      />
    );
  }

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={surfaceGrid}
        caption={`Drag to orbit · Scroll to zoom · Height shows ${surfaceGrid.metricLabel} over (Price change g_P × Elasticity ε)`}
        height={height}
      />
    );
  }

  const plotHeight = Math.max(290, height - 104);

  // Mode 1: Carrefour 4-Analyst Dollar GP vs %-GM Paradox
  if (computed.mode === 1) {
    const rows = computed.carrefourAnalysts;
    const baseGp = computed.carrefourBase.grossProfit;
    const baseGmPct = computed.carrefourBase.grossMargin * 100;
    const barData = [
      {
        key: 'Base',
        grossProfit: baseGp,
        grossMarginPct: baseGmPct,
        isMaxGp: false,
        isMaxGm: false,
        subtitle: '0% P, 0% V',
      },
      ...rows.map((r) => ({
        key: r.id,
        grossProfit: r.grossProfit,
        grossMarginPct: r.grossMargin * 100,
        isMaxGp: r.isMaxGrossProfit,
        isMaxGm: r.isMaxGrossMargin,
        subtitle: `${r.priceChange >= 0 ? '+' : ''}${(r.priceChange * 100).toFixed(0)}% P, ${r.volumeChange >= 0 ? '+' : ''}${(r.volumeChange * 100).toFixed(0)}% V`,
      })),
    ];

    const gpMin = Math.min(...barData.map((d) => d.grossProfit)) - 550;
    const gpMax = Math.max(...barData.map((d) => d.grossProfit)) + 450;
    const gmMin = Math.min(...barData.map((d) => d.grossMarginPct)) - 1.2;
    const gmMax = Math.max(...barData.map((d) => d.grossMarginPct)) + 1.0;

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Carrefour: Dollar gross profit vs. gross margin % paradox
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            COGS inflation πc = {computed.inputInflation >= 0 ? '+' : ''}
            {(computed.inputInflation * 100).toFixed(0)}% · Base GP {baseGp.toLocaleString('en-US')} ({baseGmPct.toFixed(1)}%)
          </span>
        </div>

        <PlotFrame
          title="Carrefour 4-analyst comparison of dollar gross profit and gross margin percentage under input cost inflation"
          height={plotHeight}
          minHeight={260}
          margin={{ top: 24, right: 56, bottom: 54, left: 62 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleBand<string>({
              domain: barData.map((d) => d.key),
              range: [0, innerWidth],
              padding: 0.34,
            });
            const yGp = scaleLinear<number>({
              domain: [gpMin, gpMax],
              range: [innerHeight, 0],
              nice: true,
            });
            const yGm = scaleLinear<number>({
              domain: [gmMin, gmMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const bandW = xScale.bandwidth();
            const winnerC = barData.find((d) => d.isMaxGp);
            const winnerD = barData.find((d) => d.isMaxGm);
            const requests: CalloutRequest[] = [];
            if (winnerC) {
              const cx = (xScale(winnerC.key) ?? 0) + bandW / 2;
              requests.push({
                id: 'max-gp',
                target: { x: cx, y: yGp(winnerC.grossProfit) },
                lines: [
                  { text: `Max GP (${winnerC.key}): ${Math.round(winnerC.grossProfit).toLocaleString('en-US')}`, fill: 'var(--accent-primary)' },
                  { text: `GM ${winnerC.grossMarginPct.toFixed(1)}%`, fill: 'var(--text-secondary)' },
                ],
                preferredPlacements: ['above', 'top-left', 'top-right'],
                priority: 10,
                fontSize: 10.5,
                lineHeight: 13,
                padX: 7,
                padY: 4,
                stroke: 'var(--accent-primary)',
              });
            }
            if (winnerD) {
              const dx = (xScale(winnerD.key) ?? 0) + bandW / 2;
              requests.push({
                id: 'max-gm',
                target: { x: dx, y: yGm(winnerD.grossMarginPct) },
                lines: [
                  { text: `Max GM (${winnerD.key}): ${winnerD.grossMarginPct.toFixed(1)}%`, fill: 'var(--series-secondary)' },
                  { text: `GP ${Math.round(winnerD.grossProfit).toLocaleString('en-US')}`, fill: 'var(--text-secondary)' },
                ],
                preferredPlacements: ['top-right', 'right', 'above', 'bottom-right'],
                priority: 9,
                fontSize: 10.5,
                lineHeight: 13,
                padX: 7,
                padY: 4,
                stroke: 'var(--series-secondary)',
              });
            }
            const callouts = resolveCalloutLayout({
              requests,
              avoidPoints: barData.map((d) => ({
                x: (xScale(d.key) ?? 0) + bandW / 2,
                y: yGm(d.grossMarginPct),
              })),
              innerWidth,
              innerHeight,
              boxMargin: 8,
              edgePad: 6,
            });

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yGp}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Base GP dashed reference */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yGp(baseGp)}
                  y2={yGp(baseGp)}
                  stroke="var(--border-strong)"
                  strokeWidth={1.1}
                  strokeDasharray="4,4"
                />

                {/* Dollar Gross Profit Bars */}
                {barData.map((d) => {
                  const x = xScale(d.key) ?? 0;
                  const topY = yGp(d.grossProfit);
                  const barH = Math.max(2, innerHeight - topY);
                  const fill =
                    d.key === 'Base'
                      ? 'var(--text-muted)'
                      : d.isMaxGp
                        ? 'var(--accent-primary)'
                        : 'var(--semantic-positive)';
                  const fillOpacity = d.key === 'Base' ? 0.35 : d.isMaxGp ? 0.88 : 0.45;
                  return (
                    <g key={d.key}>
                      <Bar
                        x={x}
                        y={topY}
                        width={bandW}
                        height={barH}
                        rx={3}
                        fill={fill}
                        fillOpacity={fillOpacity}
                        stroke={fill}
                        strokeWidth={1}
                      />
                      {!isCompact && (
                        <text
                          x={x + bandW / 2}
                          y={innerHeight - 6}
                          textAnchor="middle"
                          fontSize={10}
                          fontFamily="var(--font-mono)"
                          fill="var(--bg-surface)"
                        >
                          {Math.round(d.grossProfit).toLocaleString('en-US')}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Gross Margin % Line Overlay */}
                <LinePath
                  data={barData}
                  x={(d) => (xScale(d.key) ?? 0) + bandW / 2}
                  y={(d) => yGm(d.grossMarginPct)}
                  stroke="var(--series-secondary)"
                  strokeWidth={2.2}
                />
                {barData.map((d) => (
                  <circle
                    key={`gm-${d.key}`}
                    cx={(xScale(d.key) ?? 0) + bandW / 2}
                    cy={yGm(d.grossMarginPct)}
                    r={d.isMaxGm ? 5.5 : 4}
                    fill={d.isMaxGm ? 'var(--series-secondary)' : 'var(--bg-surface)'}
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                ))}

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yGp}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => Math.round(Number(v)).toLocaleString('en-US')}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Dollar gross profit"
                  labelOffset={48}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
                <AxisRight
                  left={innerWidth}
                  scale={yGm}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--series-secondary)"
                  tickStroke="var(--series-secondary)"
                  tickFormat={(v) => `${Number(v).toFixed(1)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--series-secondary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'start',
                    dy: '0.33em',
                  })}
                  label="Gross margin %"
                  labelOffset={40}
                  labelProps={{
                    fill: 'var(--series-secondary)',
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
                    fill: 'var(--text-primary)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Scenario (analyst pass-through assumptions)"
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

        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]/85" />
              Max dollar GP (Analyst C)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2.5px] w-4 bg-[var(--series-secondary)]" />
              Gross margin % (right axis)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--border-strong)]" />
              Base GP ({baseGp.toLocaleString('en-US')})
            </span>
          </div>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Active ({(computed.priceChange * 100).toFixed(1)}% P, {(computed.volumeChangePct * 100).toFixed(1)}% V): GP {Math.round(computed.carrefourActive.newGrossProfit).toLocaleString('en-US')} · GM {(computed.carrefourActive.newGrossMargin * 100).toFixed(1)}%
          </span>
        </div>
      </div>
    );
  }

  // Mode 2: Sweet B vs Choco A Side-by-Side Margin & EBIT Waterfall
  if (computed.mode === 2) {
    const { sweetB, chocoA } = computed.sweetChoco;
    const raw = computed.sweetChocoRawMaterials;
    const items = [
      {
        key: 'B GM₀',
        group: 'Sweet B',
        value: sweetB.baseGrossMargin * 100,
        deltaLabel: '',
        color: 'var(--text-muted)',
        opacity: 0.45,
      },
      {
        key: 'B GM₁',
        group: 'Sweet B',
        value: sweetB.newGrossMargin * 100,
        deltaLabel: `${(sweetB.gmDeltaRelPct * 100).toFixed(0)}%`,
        color: 'var(--accent-primary)',
        opacity: 0.85,
      },
      {
        key: 'B EBIT₀',
        group: 'Sweet B',
        value: sweetB.baseEbitMargin * 100,
        deltaLabel: '',
        color: 'var(--text-muted)',
        opacity: 0.45,
      },
      {
        key: 'B EBIT₁',
        group: 'Sweet B',
        value: sweetB.newEbitMargin * 100,
        deltaLabel: `${(sweetB.ebitDeltaRelPct * 100).toFixed(0)}%`,
        color: sweetB.newEbitMargin < sweetB.baseEbitMargin ? 'var(--semantic-negative)' : 'var(--semantic-positive)',
        opacity: 0.88,
      },
      {
        key: 'A GM₀',
        group: 'Choco A',
        value: chocoA.baseGrossMargin * 100,
        deltaLabel: '',
        color: 'var(--text-muted)',
        opacity: 0.45,
      },
      {
        key: 'A GM₁',
        group: 'Choco A',
        value: chocoA.newGrossMargin * 100,
        deltaLabel: `${(chocoA.gmDeltaRelPct * 100).toFixed(0)}%`,
        color: 'var(--series-secondary)',
        opacity: 0.85,
      },
      {
        key: 'A EBIT₀',
        group: 'Choco A',
        value: chocoA.baseEbitMargin * 100,
        deltaLabel: '',
        color: 'var(--text-muted)',
        opacity: 0.45,
      },
      {
        key: 'A EBIT₁',
        group: 'Choco A',
        value: chocoA.newEbitMargin * 100,
        deltaLabel: `${(chocoA.ebitDeltaRelPct * 100).toFixed(0)}%`,
        color: chocoA.newEbitMargin < chocoA.baseEbitMargin ? 'var(--semantic-negative)' : 'var(--semantic-positive)',
        opacity: 0.88,
      },
    ];

    const yMin = Math.min(0, ...items.map((d) => d.value)) - 2;
    const yMax = Math.max(72, ...items.map((d) => d.value)) + 8;

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Sweet B vs. Choco A: Unpassed cost inflation margin &amp; EBIT impact
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Cost shock πc = {computed.inputInflation >= 0 ? '+' : ''}
            {(computed.inputInflation * 100).toFixed(0)}% ex-depreciation
          </span>
        </div>

        <PlotFrame
          title="Side-by-side gross margin and EBIT margin compression for Sweet B and Choco A under unpassed input inflation"
          height={plotHeight}
          minHeight={260}
          margin={{ top: 24, right: 24, bottom: 54, left: 56 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleBand<string>({
              domain: items.map((d) => d.key),
              range: [0, innerWidth],
              padding: 0.28,
            });
            const yScale = scaleLinear<number>({
              domain: [yMin, yMax],
              range: [innerHeight, 0],
              nice: true,
            });
            const yZero = yScale(0);
            const bandW = xScale.bandwidth();
            const dividerX = innerWidth / 2;

            return (
              <Group left={margin.left} top={margin.top}>
                <GridRows
                  scale={yScale}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Company group divider */}
                <line
                  x1={dividerX}
                  x2={dividerX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />

                {/* Zero line */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yZero}
                  y2={yZero}
                  stroke="var(--border-strong)"
                  strokeWidth={1.1}
                />

                {/* Group headers */}
                <text
                  x={dividerX / 2}
                  y={-6}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fontWeight={600}
                  fill="var(--text-primary)"
                >
                  Sweet B (SG&amp;A 30% · D&amp;A 4%)
                </text>
                <text
                  x={dividerX + dividerX / 2}
                  y={-6}
                  textAnchor="middle"
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fontWeight={600}
                  fill="var(--text-primary)"
                >
                  Choco A (SG&amp;A 44% · D&amp;A 7%)
                </text>

                {items.map((d) => {
                  const x = xScale(d.key) ?? 0;
                  const topY = Math.min(yScale(d.value), yZero);
                  const barH = Math.max(2, Math.abs(yScale(d.value) - yZero));
                  return (
                    <g key={d.key}>
                      <Bar
                        x={x}
                        y={topY}
                        width={bandW}
                        height={barH}
                        rx={3}
                        fill={d.color}
                        fillOpacity={d.opacity}
                        stroke={d.color}
                        strokeWidth={1}
                      />
                      <text
                        x={x + bandW / 2}
                        y={d.value >= 0 ? topY - 5 : topY + barH + 12}
                        textAnchor="middle"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-primary)"
                      >
                        {d.value.toFixed(1)}%
                      </text>
                      {!isCompact && d.deltaLabel && (
                        <text
                          x={x + bandW / 2}
                          y={d.value >= 0 ? topY - 17 : topY + barH + 23}
                          textAnchor="middle"
                          fontSize={9.5}
                          fontFamily="var(--font-mono)"
                          fill={d.value < 0 ? 'var(--semantic-negative)' : 'var(--text-secondary)'}
                        >
                          ({d.deltaLabel} rel)
                        </text>
                      )}
                    </g>
                  );
                })}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Margin (% of sales)"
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
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickLabelProps={() => ({
                    fill: 'var(--text-secondary)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label="Base (0) vs. post-shock (1) margin profile"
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

        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--text-muted)]/45" />
              Base margin
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--accent-primary)]/85" />
              Post-shock GM
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-negative)]/85" />
              Post-shock EBIT
            </span>
          </div>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Raw materials only (22% sales): {raw.sweetB.gmDeltaBps.toFixed(0)} bps both · EBIT {(raw.sweetB.ebitDeltaRelPct * 100).toFixed(1)}% vs {(raw.chocoA.ebitDeltaRelPct * 100).toFixed(1)}%
          </span>
        </div>
      </div>
    );
  }

  // Mode 0: EuroAlco Elasticity Operating-Profit Cliff
  const ea = computed.euroAlco;
  const curve = ea.elasticityCurve;
  const allOps = [
    ...curve.map((pt) => pt.operatingProfit),
    ...zeroFixedCurve.map((pt) => pt.operatingProfit),
    ea.baseOperatingProfit,
  ];
  const yMinRaw = Math.min(...allOps);
  const yMaxRaw = Math.max(...allOps);
  const yPad = Math.max(40, (yMaxRaw - yMinRaw) * 0.14);
  const yMin = yMinRaw - yPad;
  const yMax = yMaxRaw + yPad;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          EuroAlco: Operating profit cliff across demand elasticity ({computed.netPriceMode === 0 ? 'excise / retail only' : 'firm price hike'})
        </span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Base OP EUR {ea.baseOperatingProfit.toFixed(0)}M ({(ea.baseOperatingMargin * 100).toFixed(1)}%) · Base ROIC {(ea.baseRoic * 100).toFixed(1)}%
        </span>
      </div>

      <PlotFrame
        title="EuroAlco operating profit curve across price elasticity of demand comparing fixed-cost leverage against variable-only cost structure"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 22, right: 24, bottom: 52, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [0, 2.0],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const xActive = xScale(computed.elasticity);
          const yActive = yScale(ea.operatingProfit);
          const yBase = yScale(ea.baseOperatingProfit);
          const xQ2 = xScale(0.5);
          const xQ1 = xScale(0.8);

          const curveSamples: CalloutPoint[] = curve.map((pt) => ({
            x: xScale(pt.elasticity),
            y: yScale(pt.operatingProfit),
          }));

          const opTone =
            ea.opChangePct > 0.001
              ? 'var(--semantic-positive)'
              : ea.opChangePct < -0.001
                ? 'var(--semantic-negative)'
                : 'var(--accent-primary)';

          const requests: CalloutRequest[] = [
            {
              id: 'active-op',
              target: { x: xActive, y: yActive },
              lines: [
                {
                  text: `OP: EUR ${ea.operatingProfit.toFixed(0)}M (${ea.opChangePct >= 0 ? '+' : ''}${(ea.opChangePct * 100).toFixed(1)}%)`,
                  fill: opTone,
                },
                {
                  text: `OPM ${(ea.operatingMargin * 100).toFixed(1)}% · ROIC ${(ea.preTaxRoic * 100).toFixed(1)}%`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-left', 'top-right', 'top-left', 'bottom-right'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              stroke: opTone,
            },
          ];

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints: [{ x: xActive, y: yActive }],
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

              {/* Zero OP warning line when domain crosses 0 */}
              {yMin < 0 && yMax > 0 && (
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yScale(0)}
                  y2={yScale(0)}
                  stroke="var(--semantic-negative)"
                  strokeWidth={1}
                  strokeOpacity={0.45}
                  strokeDasharray="3,3"
                />
              )}

              {/* Shaded profit shortfall vs baseline */}
              <Area
                data={curve}
                x={(d) => xScale(d.elasticity)}
                y0={() => yBase}
                y1={(d) => yScale(d.operatingProfit)}
                fill={ea.opChangePct >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)'}
                fillOpacity={0.07}
              />

              {/* Baseline Operating Profit dashed reference */}
              <line
                x1={0}
                x2={innerWidth}
                y1={yBase}
                y2={yBase}
                stroke="var(--border-strong)"
                strokeWidth={1.3}
                strokeDasharray="5,4"
              />
              {!isCompact && (
                <text
                  x={innerWidth - 6}
                  y={Math.max(12, yBase - 6)}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  Base OP = EUR {ea.baseOperatingProfit.toFixed(0)}M
                </text>
              )}

              {/* Reference markers at ε = 0.5 (Q2) and ε = 0.8 (Q1) */}
              {!isCompact && (
                <g pointerEvents="none">
                  <line x1={xQ2} x2={xQ2} y1={0} y2={innerHeight} stroke="var(--border-hairline)" strokeDasharray="2,4" />
                  <text x={xQ2} y={innerHeight - 6} textAnchor="middle" fontSize={9.5} fontFamily="var(--font-mono)" fill="var(--text-muted)">
                    Q2 ε=0.5
                  </text>
                  <line x1={xQ1} x2={xQ1} y1={0} y2={innerHeight} stroke="var(--border-hairline)" strokeDasharray="2,4" />
                  <text x={xQ1} y={innerHeight - 6} textAnchor="middle" fontSize={9.5} fontFamily="var(--font-mono)" fill="var(--text-muted)">
                    Q1 ε=0.8
                  </text>
                </g>
              )}

              {/* Variable-only comparator (f_COGS = 0%) */}
              {zeroFixedCurve.length > 0 && (
                <LinePath
                  data={zeroFixedCurve}
                  x={(d) => xScale(d.elasticity)}
                  y={(d) => yScale(d.operatingProfit)}
                  curve={curveMonotoneX}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.8}
                  strokeDasharray="5,4"
                />
              )}

              {/* Active Operating Profit Curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.elasticity)}
                y={(d) => yScale(d.operatingProfit)}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Active Marker */}
              <line
                x1={xActive}
                x2={xActive}
                y1={yActive}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1}
                strokeDasharray="2,3"
              />
              <circle
                cx={xActive}
                cy={yActive}
                r={5.5}
                fill={opTone}
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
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
                label="Operating profit (EUR M)"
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
                scale={xScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => Number(v).toFixed(1)}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Price elasticity of demand (ε)"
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

      {/* Quiet inline legend matching plot strokes */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
            Active fixed COGS ({(computed.fixedCogsShare * 100).toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            Variable COGS only (0% fixed)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--border-strong)]" />
            Baseline OP
          </span>
        </div>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Input hit ({(computed.inputWeight * 100).toFixed(0)}% COGS, {(computed.inputInflation * 100).toFixed(0)}%): COGS {ea.singleInputHit.newCogs.toFixed(0)} · GPM {(ea.singleInputHit.newGrossMargin * 100).toFixed(1)}%
        </span>
      </div>
    </div>
  );
}
