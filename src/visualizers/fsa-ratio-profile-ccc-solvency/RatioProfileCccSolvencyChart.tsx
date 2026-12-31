'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutBox,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  RatioProfileOutput,
  RatioProfileParams,
} from '@/math/fsa/ratio-profile-ccc-solvency';

export function RatioProfileCccSolvencyChart({
  computed,
  height = 420,
}: VisualizerChartProps<RatioProfileParams, RatioProfileOutput>) {
  const { categoryTab, periods, baselinePeriods, hasAnyShock, caseStudy } = computed;
  const latest = computed.latest;

  const titleByTab = [
    `${caseStudy.name} — Cash conversion cycle and liquidity ratios`,
    `${caseStudy.name} — Activity turnover and working-capital days`,
    `${caseStudy.name} — Solvency leverage and coverage ladder`,
    `${caseStudy.name} — Profitability margins and vertical common-size mix`,
  ];
  const chartTitle = titleByTab[categoryTab] ?? titleByTab[0]!;

  return (
    <div>
      <PlotFrame
        title={chartTitle}
        height={height}
        margin={{ top: 26, right: 24, bottom: 44, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const panelGap = isCompact ? 34 : 42;
          const topH = Math.max(96, Math.floor((innerHeight - panelGap) * 0.52));
          const botTop = topH + panelGap;
          const botH = Math.max(88, innerHeight - botTop);

          const periodLabels = periods.map((p) => p.label);
          const xBand = scaleBand<string>({
            domain: periodLabels,
            range: [0, innerWidth],
            padding: 0.28,
          });
          const bw = xBand.bandwidth();

          // -----------------------------------------------------------------
          // Tab 0: Liquidity & CCC
          // -----------------------------------------------------------------
          if (categoryTab === 0) {
            const maxPos = Math.max(
              20,
              ...periods.map((p) => p.doh + p.dso),
              ...baselinePeriods.map((p) => p.doh + p.dso),
            );
            const maxNeg = Math.max(
              20,
              ...periods.map((p) => p.dpo),
              ...baselinePeriods.map((p) => p.dpo),
            );
            const cccYScale = scaleLinear<number>({
              domain: [-maxNeg * 1.18, maxPos * 1.18],
              range: [topH, 0],
              nice: true,
            });
            const zeroY = cccYScale(0);

            const maxLiq = Math.max(
              1.4,
              ...periods.flatMap((p) => [p.currentRatio, p.quickRatio, p.cashRatio]),
              ...baselinePeriods.flatMap((p) => [p.currentRatio, p.quickRatio, p.cashRatio]),
            );
            const liqYScale = scaleLinear<number>({
              domain: [0, maxLiq * 1.18],
              range: [botH, 0],
              nice: true,
            });

            const cccBarW = Math.min(44, Math.max(18, bw * 0.48));
            const subGap = 3;
            const liqSubW = Math.max(8, (bw - subGap * 2) / 3);

            const calloutRequests: CalloutRequest[] = [];
            const avoidBoxes: CalloutBox[] = [];
            const lastX = (xBand(latest.label) ?? 0) + bw / 2;
            const lastCccY = cccYScale(latest.ccc);
            if (!isCompact) {
              calloutRequests.push({
                id: 'ccc-latest',
                target: { x: lastX, y: lastCccY },
                lines: [
                  { text: `CCC ${latest.ccc.toFixed(0)}d`, fill: 'var(--text-primary)' },
                  {
                    text: `DI ${latest.defensiveInterval.toFixed(0)}d`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['right', 'top-right', 'bottom-right', 'left'],
              });
            }

            const cccLinePts = periods.map((p) => ({
              x: (xBand(p.label) ?? 0) + bw / 2,
              y: cccYScale(p.ccc),
            }));

            return (
              <Group left={margin.left} top={margin.top}>
                {/* Panel A: CCC Timeline */}
                <text
                  x={0}
                  y={-10}
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-primary)"
                >
                  Cash conversion cycle (DOH + DSO − DPO, days)
                </text>
                <GridRows
                  scale={cccYScale}
                  width={innerWidth}
                  numTicks={isCompact ? 3 : 5}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                />
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={zeroY}
                  y2={zeroY}
                  stroke="var(--border-strong)"
                  strokeWidth={1.2}
                />

                {periods.map((p) => {
                  const gx = (xBand(p.label) ?? 0) + (bw - cccBarW) / 2;
                  const dohTop = cccYScale(p.doh);
                  const dsoTop = cccYScale(p.doh + p.dso);
                  const dpoBot = cccYScale(-p.dpo);
                  avoidBoxes.push(
                    { x: gx, y: dsoTop, width: cccBarW, height: Math.max(2, zeroY - dsoTop) },
                    { x: gx, y: zeroY, width: cccBarW, height: Math.max(2, dpoBot - zeroY) },
                  );
                  return (
                    <g key={p.label}>
                      {/* DOH */}
                      <rect
                        x={gx}
                        y={dohTop}
                        width={cccBarW}
                        height={Math.max(1, zeroY - dohTop)}
                        fill="var(--accent-primary)"
                        fillOpacity={0.85}
                        rx={2}
                      />
                      {/* DSO stacked above DOH */}
                      <rect
                        x={gx}
                        y={dsoTop}
                        width={cccBarW}
                        height={Math.max(1, dohTop - dsoTop)}
                        fill="var(--semantic-positive)"
                        fillOpacity={0.82}
                        rx={2}
                      />
                      {/* -DPO below zero */}
                      <rect
                        x={gx}
                        y={zeroY}
                        width={cccBarW}
                        height={Math.max(1, dpoBot - zeroY)}
                        fill="var(--series-secondary)"
                        fillOpacity={0.78}
                        rx={2}
                      />
                    </g>
                  );
                })}

                <LinePath
                  data={cccLinePts}
                  x={(d) => d.x}
                  y={(d) => d.y}
                  stroke="var(--text-primary)"
                  strokeWidth={2}
                />
                {periods.map((p, i) => {
                  const pt = cccLinePts[i]!;
                  const baseP = baselinePeriods[i];
                  return (
                    <g key={`dot-${p.label}`}>
                      {hasAnyShock && baseP && (
                        <line
                          x1={pt.x - 10}
                          x2={pt.x + 10}
                          y1={cccYScale(baseP.ccc)}
                          y2={cccYScale(baseP.ccc)}
                          stroke="var(--text-muted)"
                          strokeWidth={1.5}
                          strokeDasharray="3,2"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={4.2}
                        fill="var(--bg-surface)"
                        stroke="var(--text-primary)"
                        strokeWidth={2}
                      />
                    </g>
                  );
                })}

                <AxisLeft
                  scale={cccYScale}
                  numTicks={isCompact ? 3 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}d`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />

                {!isCompact && (
                  <ChartCalloutLayer
                    callouts={resolveCalloutLayout({
                      requests: calloutRequests,
                      avoidBoxes,
                      avoidPoints: cccLinePts,
                      innerWidth,
                      innerHeight: topH,
                    })}
                  />
                )}

                {/* Panel B: Current vs Quick vs Cash divergence */}
                <Group top={botTop}>
                  <text
                    x={0}
                    y={-10}
                    fontSize={12}
                    fontWeight={600}
                    fontFamily="var(--font-sans)"
                    fill="var(--text-primary)"
                  >
                    Liquidity ratios (Current vs. Quick vs. Cash)
                  </text>
                  <GridRows
                    scale={liqYScale}
                    width={innerWidth}
                    numTicks={isCompact ? 3 : 4}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                  />
                  {/* 1.0x reference rule */}
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={liqYScale(1)}
                    y2={liqYScale(1)}
                    stroke="var(--text-muted)"
                    strokeDasharray="4,3"
                    strokeOpacity={0.65}
                  />
                  {periods.map((p, idx) => {
                    const gx = xBand(p.label) ?? 0;
                    const baseP = baselinePeriods[idx];
                    const items = [
                      {
                        key: 'cur',
                        val: p.currentRatio,
                        base: baseP?.currentRatio ?? p.currentRatio,
                        fill: 'var(--accent-primary)',
                      },
                      {
                        key: 'qck',
                        val: p.quickRatio,
                        base: baseP?.quickRatio ?? p.quickRatio,
                        fill: 'var(--semantic-positive)',
                      },
                      {
                        key: 'csh',
                        val: p.cashRatio,
                        base: baseP?.cashRatio ?? p.cashRatio,
                        fill: 'var(--series-secondary)',
                      },
                    ];
                    return (
                      <g key={`liq-${p.label}`}>
                        {items.map((item, j) => {
                          const bx = gx + j * (liqSubW + subGap);
                          const by = liqYScale(item.val);
                          const baseY = liqYScale(item.base);
                          return (
                            <g key={item.key}>
                              <rect
                                x={bx}
                                y={by}
                                width={liqSubW}
                                height={Math.max(1, botH - by)}
                                fill={item.fill}
                                fillOpacity={0.86}
                                rx={2}
                              />
                              {hasAnyShock && Math.abs(item.val - item.base) > 0.005 && (
                                <line
                                  x1={bx - 1}
                                  x2={bx + liqSubW + 1}
                                  y1={baseY}
                                  y2={baseY}
                                  stroke="var(--text-primary)"
                                  strokeWidth={1.5}
                                  strokeDasharray="2,2"
                                />
                              )}
                              {!isCompact && (
                                <text
                                  x={bx + liqSubW / 2}
                                  y={Math.max(10, by - 4)}
                                  textAnchor="middle"
                                  fontSize={10}
                                  fontFamily="var(--font-mono)"
                                  fill="var(--text-secondary)"
                                >
                                  {item.val.toFixed(2)}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                  <AxisLeft
                    scale={liqYScale}
                    numTicks={isCompact ? 3 : 4}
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
                  />
                  <AxisBottom
                    top={botH}
                    scale={xBand}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickLabelProps={() => ({
                      fill: 'var(--text-primary)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                  />
                </Group>
              </Group>
            );
          }

          // -----------------------------------------------------------------
          // Tab 1: Activity Ratios (Turnover + Days)
          // -----------------------------------------------------------------
          if (categoryTab === 1) {
            const maxTo = Math.max(
              2,
              ...periods.flatMap((p) => [p.invTurnover, p.arTurnover, p.apTurnover]),
              ...baselinePeriods.flatMap((p) => [p.invTurnover, p.arTurnover, p.apTurnover]),
            );
            const toYScale = scaleLinear<number>({
              domain: [0, maxTo * 1.16],
              range: [topH, 0],
              nice: true,
            });
            const maxDays = Math.max(
              15,
              ...periods.flatMap((p) => [p.doh, p.dso, p.dpo]),
              ...baselinePeriods.flatMap((p) => [p.doh, p.dso, p.dpo]),
            );
            const daysYScale = scaleLinear<number>({
              domain: [0, maxDays * 1.16],
              range: [botH, 0],
              nice: true,
            });
            const subGap = 3;
            const subW = Math.max(8, (bw - subGap * 2) / 3);

            return (
              <Group left={margin.left} top={margin.top}>
                <text
                  x={0}
                  y={-10}
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-primary)"
                >
                  Working-capital turnover (times per period)
                </text>
                <GridRows
                  scale={toYScale}
                  width={innerWidth}
                  numTicks={isCompact ? 3 : 4}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                />
                {periods.map((p, idx) => {
                  const gx = xBand(p.label) ?? 0;
                  const baseP = baselinePeriods[idx];
                  const bars = [
                    { k: 'inv', v: p.invTurnover, b: baseP?.invTurnover ?? p.invTurnover, c: 'var(--accent-primary)' },
                    { k: 'ar', v: p.arTurnover, b: baseP?.arTurnover ?? p.arTurnover, c: 'var(--semantic-positive)' },
                    { k: 'ap', v: p.apTurnover, b: baseP?.apTurnover ?? p.apTurnover, c: 'var(--series-secondary)' },
                  ];
                  return (
                    <g key={`to-${p.label}`}>
                      {bars.map((bar, j) => {
                        const bx = gx + j * (subW + subGap);
                        const by = toYScale(bar.v);
                        return (
                          <g key={bar.k}>
                            <rect
                              x={bx}
                              y={by}
                              width={subW}
                              height={Math.max(1, topH - by)}
                              fill={bar.c}
                              fillOpacity={0.86}
                              rx={2}
                            />
                            {hasAnyShock && Math.abs(bar.v - bar.b) > 0.05 && (
                              <line
                                x1={bx - 1}
                                x2={bx + subW + 1}
                                y1={toYScale(bar.b)}
                                y2={toYScale(bar.b)}
                                stroke="var(--text-primary)"
                                strokeWidth={1.5}
                                strokeDasharray="2,2"
                              />
                            )}
                            {!isCompact && (
                              <text
                                x={bx + subW / 2}
                                y={Math.max(10, by - 4)}
                                textAnchor="middle"
                                fontSize={10}
                                fontFamily="var(--font-mono)"
                                fill="var(--text-secondary)"
                              >
                                {bar.v.toFixed(1)}x
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
                <AxisLeft
                  scale={toYScale}
                  numTicks={isCompact ? 3 : 4}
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
                />

                <Group top={botTop}>
                  <text
                    x={0}
                    y={-10}
                    fontSize={12}
                    fontWeight={600}
                    fontFamily="var(--font-sans)"
                    fill="var(--text-primary)"
                  >
                    Days efficiency ({computed.daysInPeriod}-day convention)
                  </text>
                  <GridRows
                    scale={daysYScale}
                    width={innerWidth}
                    numTicks={isCompact ? 3 : 4}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                  />
                  {periods.map((p, idx) => {
                    const gx = xBand(p.label) ?? 0;
                    const baseP = baselinePeriods[idx];
                    const bars = [
                      { k: 'doh', v: p.doh, b: baseP?.doh ?? p.doh, c: 'var(--accent-primary)' },
                      { k: 'dso', v: p.dso, b: baseP?.dso ?? p.dso, c: 'var(--semantic-positive)' },
                      { k: 'dpo', v: p.dpo, b: baseP?.dpo ?? p.dpo, c: 'var(--series-secondary)' },
                    ];
                    return (
                      <g key={`d-${p.label}`}>
                        {bars.map((bar, j) => {
                          const bx = gx + j * (subW + subGap);
                          const by = daysYScale(bar.v);
                          return (
                            <g key={bar.k}>
                              <rect
                                x={bx}
                                y={by}
                                width={subW}
                                height={Math.max(1, botH - by)}
                                fill={bar.c}
                                fillOpacity={0.86}
                                rx={2}
                              />
                              {hasAnyShock && Math.abs(bar.v - bar.b) > 0.2 && (
                                <line
                                  x1={bx - 1}
                                  x2={bx + subW + 1}
                                  y1={daysYScale(bar.b)}
                                  y2={daysYScale(bar.b)}
                                  stroke="var(--text-primary)"
                                  strokeWidth={1.5}
                                  strokeDasharray="2,2"
                                />
                              )}
                              {!isCompact && (
                                <text
                                  x={bx + subW / 2}
                                  y={Math.max(10, by - 4)}
                                  textAnchor="middle"
                                  fontSize={10}
                                  fontFamily="var(--font-mono)"
                                  fill="var(--text-secondary)"
                                >
                                  {bar.v.toFixed(0)}d
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                  <AxisLeft
                    scale={daysYScale}
                    numTicks={isCompact ? 3 : 4}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickFormat={(v) => `${Number(v).toFixed(0)}d`}
                    tickLabelProps={() => ({
                      fill: 'var(--text-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'end',
                      dy: '0.33em',
                    })}
                  />
                  <AxisBottom
                    top={botH}
                    scale={xBand}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickLabelProps={() => ({
                      fill: 'var(--text-primary)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                  />
                </Group>
              </Group>
            );
          }

          // -----------------------------------------------------------------
          // Tab 2: Solvency & Coverage Ladder
          // -----------------------------------------------------------------
          if (categoryTab === 2) {
            const maxLev = Math.max(
              1.0,
              ...periods.flatMap((p) => [p.debtToAssets, p.debtToCapital, p.debtToEquity]),
              ...baselinePeriods.flatMap((p) => [p.debtToAssets, p.debtToCapital, p.debtToEquity]),
            );
            const levYScale = scaleLinear<number>({
              domain: [0, maxLev * 1.2],
              range: [topH, 0],
              nice: true,
            });
            const maxCov = Math.max(
              2,
              ...periods.flatMap((p) => [p.interestCoverage, p.fixedChargeCoverage]),
              ...baselinePeriods.flatMap((p) => [p.interestCoverage, p.fixedChargeCoverage]),
            );
            const covYScale = scaleLinear<number>({
              domain: [0, maxCov * 1.18],
              range: [botH, 0],
              nice: true,
            });
            const subGap = 3;
            const levSubW = Math.max(8, (bw - subGap * 2) / 3);
            const covSubW = Math.max(10, (bw - subGap) / 2);

            return (
              <Group left={margin.left} top={margin.top}>
                <text
                  x={0}
                  y={-10}
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-primary)"
                >
                  Debt ratios (D/A, D/C, and D/E)
                </text>
                <GridRows
                  scale={levYScale}
                  width={innerWidth}
                  numTicks={isCompact ? 3 : 4}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                />
                {periods.map((p, idx) => {
                  const gx = xBand(p.label) ?? 0;
                  const baseP = baselinePeriods[idx];
                  const bars = [
                    { k: 'da', v: p.debtToAssets, b: baseP?.debtToAssets ?? p.debtToAssets, c: 'var(--accent-primary)', fmt: (x: number) => `${(x * 100).toFixed(0)}%` },
                    { k: 'dc', v: p.debtToCapital, b: baseP?.debtToCapital ?? p.debtToCapital, c: 'var(--semantic-positive)', fmt: (x: number) => `${(x * 100).toFixed(0)}%` },
                    { k: 'de', v: p.debtToEquity, b: baseP?.debtToEquity ?? p.debtToEquity, c: 'var(--series-secondary)', fmt: (x: number) => `${x.toFixed(2)}x` },
                  ];
                  return (
                    <g key={`lev-${p.label}`}>
                      {bars.map((bar, j) => {
                        const bx = gx + j * (levSubW + subGap);
                        const by = levYScale(bar.v);
                        return (
                          <g key={bar.k}>
                            <rect
                              x={bx}
                              y={by}
                              width={levSubW}
                              height={Math.max(1, topH - by)}
                              fill={bar.c}
                              fillOpacity={0.86}
                              rx={2}
                            />
                            {hasAnyShock && Math.abs(bar.v - bar.b) > 0.01 && (
                              <line
                                x1={bx - 1}
                                x2={bx + levSubW + 1}
                                y1={levYScale(bar.b)}
                                y2={levYScale(bar.b)}
                                stroke="var(--text-primary)"
                                strokeWidth={1.5}
                                strokeDasharray="2,2"
                              />
                            )}
                            {!isCompact && (
                              <text
                                x={bx + levSubW / 2}
                                y={Math.max(10, by - 4)}
                                textAnchor="middle"
                                fontSize={10}
                                fontFamily="var(--font-mono)"
                                fill="var(--text-secondary)"
                              >
                                {bar.fmt(bar.v)}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
                <AxisLeft
                  scale={levYScale}
                  numTicks={isCompact ? 3 : 4}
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
                />

                <Group top={botTop}>
                  <text
                    x={0}
                    y={-10}
                    fontSize={12}
                    fontWeight={600}
                    fontFamily="var(--font-sans)"
                    fill="var(--text-primary)"
                  >
                    Coverage ladder (Interest coverage vs. Fixed charge coverage)
                  </text>
                  <GridRows
                    scale={covYScale}
                    width={innerWidth}
                    numTicks={isCompact ? 3 : 4}
                    stroke="var(--border-hairline)"
                    strokeDasharray="2,3"
                  />
                  {/* 1.0x distress threshold */}
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={covYScale(1)}
                    y2={covYScale(1)}
                    stroke="var(--semantic-negative)"
                    strokeDasharray="4,3"
                    strokeWidth={1.2}
                    strokeOpacity={0.75}
                  />
                  {periods.map((p, idx) => {
                    const gx = xBand(p.label) ?? 0;
                    const baseP = baselinePeriods[idx];
                    const bars = [
                      { k: 'ic', v: p.interestCoverage, b: baseP?.interestCoverage ?? p.interestCoverage, c: 'var(--accent-primary)' },
                      { k: 'fcc', v: p.fixedChargeCoverage, b: baseP?.fixedChargeCoverage ?? p.fixedChargeCoverage, c: 'var(--series-secondary)' },
                    ];
                    return (
                      <g key={`cov-${p.label}`}>
                        {bars.map((bar, j) => {
                          const bx = gx + j * (covSubW + subGap);
                          const by = covYScale(bar.v);
                          return (
                            <g key={bar.k}>
                              <rect
                                x={bx}
                                y={by}
                                width={covSubW}
                                height={Math.max(1, botH - by)}
                                fill={bar.c}
                                fillOpacity={0.86}
                                rx={2}
                              />
                              {hasAnyShock && Math.abs(bar.v - bar.b) > 0.02 && (
                                <line
                                  x1={bx - 1}
                                  x2={bx + covSubW + 1}
                                  y1={covYScale(bar.b)}
                                  y2={covYScale(bar.b)}
                                  stroke="var(--text-primary)"
                                  strokeWidth={1.5}
                                  strokeDasharray="2,2"
                                />
                              )}
                              {!isCompact && (
                                <text
                                  x={bx + covSubW / 2}
                                  y={Math.max(10, by - 4)}
                                  textAnchor="middle"
                                  fontSize={10}
                                  fontFamily="var(--font-mono)"
                                  fill="var(--text-secondary)"
                                >
                                  {bar.v.toFixed(2)}x
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                  <AxisLeft
                    scale={covYScale}
                    numTicks={isCompact ? 3 : 4}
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
                  />
                  <AxisBottom
                    top={botH}
                    scale={xBand}
                    stroke="var(--border-strong)"
                    tickStroke="var(--border-strong)"
                    tickLabelProps={() => ({
                      fill: 'var(--text-primary)',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      textAnchor: 'middle',
                    })}
                  />
                </Group>
              </Group>
            );
          }

          // -----------------------------------------------------------------
          // Tab 3: Profitability & Vertical Common-Size Balance Sheet
          // -----------------------------------------------------------------
          const profMetrics = [
            { key: 'GPM', v: latest.gpm, b: computed.baselineLatest.gpm },
            { key: 'OPM', v: latest.opm, b: computed.baselineLatest.opm },
            { key: 'NPM', v: latest.npm, b: computed.baselineLatest.npm },
            { key: 'OpROA', v: latest.opRoa, b: computed.baselineLatest.opRoa },
            { key: 'ROIC', v: latest.roic, b: computed.baselineLatest.roic },
            { key: 'ROCE', v: latest.roce, b: computed.baselineLatest.roce },
          ];
          const profX = scaleBand<string>({
            domain: profMetrics.map((m) => m.key),
            range: [0, innerWidth],
            padding: 0.28,
          });
          const profMin = Math.min(0, ...profMetrics.map((m) => Math.min(m.v, m.b)));
          const profMax = Math.max(0.1, ...profMetrics.map((m) => Math.max(m.v, m.b)));
          const profY = scaleLinear<number>({
            domain: [profMin * 1.15, profMax * 1.2],
            range: [topH, 0],
            nice: true,
          });
          const profZeroY = profY(0);

          const csX = scaleLinear<number>({
            domain: [0, 1],
            range: [0, innerWidth],
          });
          const csRows = [
            ...periods.map((p) => ({
              label: `${p.label} A`,
              segs: [
                { k: 'Cash+Mkt', v: p.csCash, c: 'var(--semantic-positive)' },
                { k: 'AR', v: p.csReceivables, c: 'var(--accent-primary)' },
                { k: 'Inv', v: p.csInventory, c: 'var(--series-secondary)' },
                { k: 'Other/NCA', v: p.csOtherCa + p.csNonCurrentAssets, c: 'var(--border-strong)' },
              ],
            })),
            {
              label: `${latest.label} L+E`,
              segs: [
                { k: 'CL', v: latest.csCurrentLiab, c: 'var(--series-secondary)' },
                { k: 'LT Debt', v: latest.csNonCurrentDebt, c: 'var(--semantic-negative)' },
                { k: 'Other NC', v: latest.csOtherNonCurrentLiab, c: 'var(--border-strong)' },
                { k: 'Equity', v: latest.csEquity, c: 'var(--accent-primary)' },
              ],
            },
          ];
          const csBand = scaleBand<string>({
            domain: csRows.map((r) => r.label),
            range: [0, botH],
            padding: 0.28,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              <text
                x={0}
                y={-10}
                fontSize={12}
                fontWeight={600}
                fontFamily="var(--font-sans)"
                fill="var(--text-primary)"
              >
                {latest.label} profitability profile (margins and returns on capital)
              </text>
              <GridRows
                scale={profY}
                width={innerWidth}
                numTicks={isCompact ? 3 : 4}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
              />
              <line
                x1={0}
                x2={innerWidth}
                y1={profZeroY}
                y2={profZeroY}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />
              {profMetrics.map((m) => {
                const bx = profX(m.key) ?? 0;
                const mw = profX.bandwidth();
                const barTop = profY(Math.max(0, m.v));
                const barBot = profY(Math.min(0, m.v));
                const fill =
                  m.v < 0
                    ? 'var(--semantic-negative)'
                    : m.key === 'ROIC' || m.key === 'ROCE'
                      ? 'var(--semantic-positive)'
                      : 'var(--accent-primary)';
                return (
                  <g key={m.key}>
                    <rect
                      x={bx}
                      y={barTop}
                      width={mw}
                      height={Math.max(1, barBot - barTop)}
                      fill={fill}
                      fillOpacity={0.86}
                      rx={2}
                    />
                    {hasAnyShock && Math.abs(m.v - m.b) > 0.002 && (
                      <line
                        x1={bx - 2}
                        x2={bx + mw + 2}
                        y1={profY(m.b)}
                        y2={profY(m.b)}
                        stroke="var(--text-primary)"
                        strokeWidth={1.6}
                        strokeDasharray="2,2"
                      />
                    )}
                    {!isCompact && (
                      <text
                        x={bx + mw / 2}
                        y={m.v >= 0 ? Math.max(10, barTop - 5) : barBot + 12}
                        textAnchor="middle"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-secondary)"
                      >
                        {(m.v * 100).toFixed(1)}%
                      </text>
                    )}
                  </g>
                );
              })}
              <AxisLeft
                scale={profY}
                numTicks={isCompact ? 3 : 4}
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
              />
              <AxisBottom
                top={topH}
                scale={profX}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLabelProps={() => ({
                  fill: 'var(--text-primary)',
                  fontSize: 10.5,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
              />

              <Group top={botTop}>
                <text
                  x={0}
                  y={-10}
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-primary)"
                >
                  Vertical common-size balance sheet (% of Total Assets)
                </text>
                {csRows.map((row) => {
                  const ry = csBand(row.label) ?? 0;
                  const rh = csBand.bandwidth();
                  let cursor = 0;
                  return (
                    <g key={row.label}>
                      {row.segs.map((seg) => {
                        const clampedVal = Math.max(0, seg.v);
                        const x0 = csX(cursor);
                        cursor = Math.min(1, cursor + clampedVal);
                        const x1 = csX(cursor);
                        const sw = Math.max(0, x1 - x0);
                        return (
                          <g key={seg.k}>
                            <rect
                              x={x0}
                              y={ry}
                              width={sw}
                              height={rh}
                              fill={seg.c}
                              fillOpacity={0.82}
                              stroke="var(--bg-surface)"
                              strokeWidth={1}
                            />
                            {!isCompact && sw > 52 && (
                              <text
                                x={x0 + sw / 2}
                                y={ry + rh / 2 + 3.5}
                                textAnchor="middle"
                                fontSize={9.5}
                                fontFamily="var(--font-mono)"
                                fill="var(--bg-surface)"
                              >
                                {`${seg.k} ${(clampedVal * 100).toFixed(0)}%`}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
                <AxisLeft
                  scale={csBand}
                  stroke="var(--border-strong)"
                  hideTicks
                  tickLabelProps={() => ({
                    fill: 'var(--text-primary)',
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />
                <AxisBottom
                  top={botH}
                  scale={csX}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend + secondary metrics note */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {categoryTab === 0 && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
                DOH / Current
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
                DSO / Quick
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
                −DPO / Cash
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-[2px] w-4 bg-[var(--text-primary)]" />
                Net CCC
              </span>
            </>
          )}
          {categoryTab === 1 && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
                Inventory TO / DOH
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
                Receivables TO / DSO
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
                Payables TO / DPO
              </span>
            </>
          )}
          {categoryTab === 2 && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
                D/A / Interest cov.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
                D/C
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
                D/E / Fixed charge cov.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--semantic-negative)]" />
                1.0x threshold
              </span>
            </>
          )}
          {categoryTab === 3 && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
                Margins / AR / Equity
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
                ROIC & ROCE / Cash
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
                Inv / CL
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
                LT Debt / Neg. return
              </span>
            </>
          )}
          {hasAnyShock && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0 w-4 border-t-[1.5px] border-dashed border-[var(--text-primary)]" />
              Unshocked baseline
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          {categoryTab === 1
            ? `WC TO ${latest.wcTurnover.toFixed(1)}x · FAT ${latest.fixedAssetTurnover.toFixed(1)}x · TAT ${latest.totalAssetTurnover.toFixed(2)}x`
            : categoryTab === 2
              ? `Debt/EBITDA ${latest.debtToEbitda.toFixed(2)}x · Fin. Lev ${latest.financialLeverage.toFixed(2)}x`
              : `${caseStudy.citation} (${caseStudy.currencyUnit})`}
        </span>
      </div>
    </div>
  );
}
