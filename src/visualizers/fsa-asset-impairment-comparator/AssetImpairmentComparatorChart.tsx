'use client';

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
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
import {
  computeAssetImpairmentGrid,
  type AssetImpairmentOutput,
  type AssetImpairmentParams,
} from '@/math/fsa/asset-impairment-comparator';

function fmtAxisDollar(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1000) {
    return `${sign}$${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

function fmtExactDollar(val: number): string {
  const sign = val < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(val)).toLocaleString('en-US')}`;
}

export function AssetImpairmentComparatorChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 440,
}: VisualizerChartProps<AssetImpairmentParams, AssetImpairmentOutput>) {
  const sensitivityGrid = useMemo(
    () => computeAssetImpairmentGrid(params, 23),
    [params],
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={sensitivityGrid}
        xLabel="CGU discount rate (r) · Click any cell to update (r, g)"
        yLabel="Perpetuity growth rate (g)"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${(y * 100).toFixed(1)}%`}
        formatValue={(v) => fmtExactDollar(v)}
        formatLegendValue={(v) => fmtAxisDollar(v)}
        xShortLabel="r"
        yShortLabel="g"
        valuePrefix="Headroom "
        currentX={computed.cguDiscountRate}
        currentY={computed.cguGrowth}
        undefinedLabel="Undefined (r − g < 1%)"
        footnote="Hatched zone marks the perpetuity asymptote guard where r − g < 1.0%"
        ariaLabel="CGU goodwill Value in Use headroom sensitivity across discount rate and perpetuity growth rate"
        height={height}
        onSelectPoint={(nextR, nextG) => {
          const roundedR = Math.min(0.15, Math.max(0.04, Math.round(nextR * 200) / 200));
          const maxG = Math.min(0.05, Math.round((roundedR - 0.01) * 200) / 200);
          const roundedG = Math.min(maxG, Math.max(-0.02, Math.round(nextG * 200) / 200));
          onChangeParams({
            cguDiscountRate: roundedR,
            cguGrowth: roundedG,
          });
        }}
      />
    );
  }

  const plotHeight = Math.max(290, height - 92);

  // Mode 2: Reversal Test comparison bars
  if (computed.mode === 2) {
    const groups = [
      {
        key: 'ifrs',
        label: 'IFRS (IAS 36)',
        preCa: computed.carryingAmount,
        impairedCa: computed.carryingAmount - Math.max(0, computed.carryingAmount - Math.max(computed.fairValueLessCosts, computed.valueInUse)),
        postCa: computed.ifrsReversal.newCarryingAmount,
        recognized: computed.ifrsReversal.recognizedReversal,
        unrecognized: computed.ifrsReversal.unrecognizedExcess,
        color: 'var(--accent-primary)',
      },
      {
        key: 'gaap',
        label: 'US GAAP (Held-for-Use)',
        preCa: computed.carryingAmount,
        impairedCa:
          computed.carryingAmount > computed.undiscountedCf + 1e-9
            ? computed.fairValue
            : computed.carryingAmount,
        postCa: computed.usGaapReversal.newCarryingAmount,
        recognized: computed.usGaapReversal.recognizedReversal,
        unrecognized: computed.usGaapReversal.unrecognizedExcess,
        color: 'var(--series-secondary)',
      },
    ];

    const yMax = Math.max(
      computed.carryingAmount,
      computed.reversalRecoverable,
      1000,
    ) * 1.15;

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Post-impairment reversal ceiling comparison
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Pre-impairment cost ceiling {fmtExactDollar(computed.carryingAmount)} · Recovery value {fmtExactDollar(computed.reversalRecoverable)}
          </span>
        </div>

        <PlotFrame
          title="Comparison of post-impairment carrying amounts and reversal ceilings under IFRS and US GAAP"
          height={plotHeight}
          minHeight={260}
          margin={{ top: 24, right: 26, bottom: 52, left: 66 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xBand = scaleBand<string>({
              domain: groups.map((g) => g.label),
              range: [0, innerWidth],
              padding: 0.34,
            });
            const yScale = scaleLinear<number>({
              domain: [0, yMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const bw = xBand.bandwidth();
            const subW = Math.min(54, Math.max(24, (bw - 14) / 2));
            const yCeiling = yScale(computed.carryingAmount);
            const yRecovery = yScale(computed.reversalRecoverable);

            const avoidBoxes: CalloutBox[] = [];
            const requests: CalloutRequest[] = [];

            for (const g of groups) {
              const gx = (xBand(g.label) ?? 0) + (bw - (subW * 2 + 12)) / 2;
              const xImpaired = gx;
              const xPost = gx + subW + 12;
              const yImp = yScale(g.impairedCa);
              const yPost = yScale(g.postCa);
              avoidBoxes.push({ x: xImpaired, y: yImp, width: subW, height: innerHeight - yImp });
              avoidBoxes.push({ x: xPost, y: yPost, width: subW, height: innerHeight - yPost });

              requests.push({
                id: `${g.key}-post`,
                target: { x: xPost + subW / 2, y: yPost },
                lines: [
                  { text: `Post-reversal: ${fmtExactDollar(g.postCa)}`, fill: g.color },
                  {
                    text:
                      g.key === 'ifrs'
                        ? `Reversal +${fmtExactDollar(g.recognized)}`
                        : 'Held-for-use reversal prohibited',
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['above', 'top-right', 'top-left'],
                priority: g.key === 'ifrs' ? 10 : 8,
                fontSize: 11,
                lineHeight: 14,
                padX: 8,
                padY: 5,
                stroke: g.color,
              });
            }

            const callouts = resolveCalloutLayout({
              requests,
              avoidBoxes,
              innerWidth,
              innerHeight,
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

                {/* Pre-impairment cost ceiling */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yCeiling}
                  y2={yCeiling}
                  stroke="var(--accent-primary)"
                  strokeWidth={1.4}
                  strokeDasharray="5,4"
                />
                {!isCompact && (
                  <text
                    x={6}
                    y={Math.max(12, yCeiling - 6)}
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--accent-primary)"
                  >
                    Pre-impairment cost ceiling ({fmtExactDollar(computed.carryingAmount)})
                  </text>
                )}

                {/* Subsequent recoverable amount line */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yRecovery}
                  y2={yRecovery}
                  stroke="var(--semantic-positive)"
                  strokeWidth={1.3}
                  strokeDasharray="2,3"
                />
                {!isCompact && (
                  <text
                    x={innerWidth - 6}
                    y={Math.max(12, yRecovery - 6)}
                    textAnchor="end"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--semantic-positive)"
                  >
                    Recovered value ({fmtExactDollar(computed.reversalRecoverable)})
                  </text>
                )}

                {groups.map((g) => {
                  const gx = (xBand(g.label) ?? 0) + (bw - (subW * 2 + 12)) / 2;
                  const xImpaired = gx;
                  const xPost = gx + subW + 12;
                  const yImp = yScale(g.impairedCa);
                  const yPost = yScale(g.postCa);
                  const yGainTop = yPost;
                  const gainHeight = Math.max(0, yImp - yPost);

                  return (
                    <g key={g.key}>
                      {/* Impaired carrying amount bar */}
                      <rect
                        x={xImpaired}
                        y={yImp}
                        width={subW}
                        height={Math.max(0, innerHeight - yImp)}
                        rx={3}
                        fill="var(--text-muted)"
                        fillOpacity={0.28}
                        stroke="var(--border-strong)"
                        strokeWidth={1}
                      />
                      <text
                        x={xImpaired + subW / 2}
                        y={innerHeight - 6}
                        textAnchor="middle"
                        fontSize={9}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-primary)"
                      >
                        Imp.
                      </text>

                      {/* Post-recovery carrying amount bar */}
                      <rect
                        x={xPost}
                        y={yImp}
                        width={subW}
                        height={Math.max(0, innerHeight - yImp)}
                        rx={3}
                        fill={g.color}
                        fillOpacity={0.2}
                        stroke={g.color}
                        strokeWidth={1.2}
                      />
                      {gainHeight > 0.5 && (
                        <rect
                          x={xPost}
                          y={yGainTop}
                          width={subW}
                          height={gainHeight}
                          rx={2}
                          fill="var(--semantic-positive)"
                          fillOpacity={0.65}
                          stroke="var(--semantic-positive)"
                          strokeWidth={1}
                        />
                      )}
                      <text
                        x={xPost + subW / 2}
                        y={innerHeight - 6}
                        textAnchor="middle"
                        fontSize={9}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-primary)"
                      >
                        Post
                      </text>
                    </g>
                  );
                })}

                {!isCompact && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={yScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => fmtAxisDollar(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="Carrying amount ($)"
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
                  tickLabelProps={() => ({
                    fill: 'var(--text-primary)',
                    fontSize: 12,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  })}
                />
              </Group>
            );
          }}
        </PlotFrame>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--text-muted)]/30" />
            Impaired carrying amount
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-positive)]/65" />
            Recognized reversal (capped)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--accent-primary)]" />
            Pre-impairment cost ceiling
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t border-dotted border-[var(--semantic-positive)]" />
            Subsequent recoverable value
          </span>
        </div>
      </div>
    );
  }

  // Mode 3: Goodwill CGU Perpetuity Sensitivity Curve + Reference Allocation Summary
  if (computed.mode === 3) {
    const curve = computed.cguCurve;
    const minR = curve[0]?.discountRate ?? 0.04;
    const maxR = curve[curve.length - 1]?.discountRate ?? 0.15;
    const maxViu = Math.min(
      computed.carryingAmount * 3.2,
      Math.max(
        computed.carryingAmount * 1.25,
        computed.cguViu * 1.15,
        ...curve.map((p) => p.viu),
      ),
    );
    const yMax = Math.max(maxViu, 10000);
    const clippedCurve = curve.map((p) => ({
      ...p,
      plotViu: Math.min(yMax, p.viu),
    }));
    const refGw = computed.referenceGoodwill;

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            CGU Value in Use vs. discount rate (g = {(computed.cguGrowth * 100).toFixed(1)}%)
          </span>
          <span
            className={`font-mono-num text-[11px] ${
              computed.cguHeadroom < 0
                ? 'font-medium text-[var(--semantic-negative)]'
                : 'text-[var(--semantic-positive)]'
            }`}
          >
            {computed.cguHeadroom >= 0
              ? `Headroom +${fmtExactDollar(computed.cguHeadroom)}`
              : `Goodwill impairment ${fmtExactDollar(computed.cguImpliedLoss)}`}
            {computed.cguBreakevenRate !== null
              ? ` · Breakeven r* = ${(computed.cguBreakevenRate * 100).toFixed(2)}%`
              : ''}
          </span>
        </div>

        <PlotFrame
          title="CGU goodwill Value in Use convexity curve versus discount rate"
          height={Math.max(260, plotHeight - 36)}
          minHeight={240}
          margin={{ top: 22, right: 26, bottom: 50, left: 66 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const xScale = scaleLinear<number>({
              domain: [minR, maxR],
              range: [0, innerWidth],
            });
            const yScale = scaleLinear<number>({
              domain: [0, yMax],
              range: [innerHeight, 0],
              nice: true,
            });

            const xCurr = xScale(Math.min(maxR, Math.max(minR, computed.cguDiscountRate)));
            const yCurr = yScale(Math.min(yMax, computed.cguViu));
            const yCa = yScale(computed.carryingAmount);

            const curveSamples: CalloutPoint[] = clippedCurve
              .filter((_, i) => i % 2 === 0)
              .map((p) => ({ x: xScale(p.discountRate), y: yScale(p.plotViu) }));

            const callouts = resolveCalloutLayout({
              requests: [
                {
                  id: 'cgu-active',
                  target: { x: xCurr, y: yCurr },
                  lines: [
                    {
                      text: `VIU: ${fmtExactDollar(computed.cguViu)}`,
                      fill: 'var(--accent-primary)',
                    },
                    {
                      text:
                        computed.cguHeadroom >= 0
                          ? `Headroom +${fmtExactDollar(computed.cguHeadroom)}`
                          : `Impair ${fmtExactDollar(computed.cguImpliedLoss)}`,
                      fill:
                        computed.cguHeadroom >= 0
                          ? 'var(--semantic-positive)'
                          : 'var(--semantic-negative)',
                    },
                  ],
                  preferredPlacements: ['top-right', 'right', 'top-left', 'above'],
                  priority: 10,
                  fontSize: 11,
                  lineHeight: 14,
                  padX: 8,
                  padY: 5,
                  stroke:
                    computed.cguHeadroom >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)',
                },
              ],
              avoidPoints: [{ x: xCurr, y: yCurr }],
              curveSamples,
              innerWidth,
              innerHeight,
              edgePad: 6,
            });

            const beR = computed.cguBreakevenRate;
            const xBe = beR !== null ? xScale(beR) : -1;

            return (
              <Group left={margin.left} top={margin.top}>
                {/* Impairment zone below carrying amount */}
                <rect
                  x={0}
                  y={yCa}
                  width={innerWidth}
                  height={Math.max(0, innerHeight - yCa)}
                  fill="var(--semantic-negative)"
                  fillOpacity={0.045}
                />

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

                {/* CGU Carrying amount threshold */}
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yCa}
                  y2={yCa}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.6}
                  strokeDasharray="5,4"
                />
                {!isCompact && (
                  <text
                    x={innerWidth - 6}
                    y={Math.max(12, yCa - 6)}
                    textAnchor="end"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    fill="var(--series-secondary)"
                  >
                    CGU carrying amount ({fmtExactDollar(computed.carryingAmount)})
                  </text>
                )}

                {/* Breakeven discount rate guide */}
                {beR !== null && xBe >= 0 && xBe <= innerWidth && (
                  <line
                    x1={xBe}
                    x2={xBe}
                    y1={yCa}
                    y2={innerHeight}
                    stroke="var(--border-strong)"
                    strokeWidth={1.1}
                    strokeDasharray="3,3"
                  />
                )}

                {/* VIU perpetuity curve */}
                <LinePath
                  data={clippedCurve}
                  x={(d) => xScale(d.discountRate)}
                  y={(d) => yScale(d.plotViu)}
                  curve={curveMonotoneX}
                  stroke="var(--accent-primary)"
                  strokeWidth={2.4}
                />

                {/* Active headroom / loss vertical connector */}
                <line
                  x1={xCurr}
                  x2={xCurr}
                  y1={yCa}
                  y2={yCurr}
                  stroke={
                    computed.cguHeadroom >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--semantic-negative)'
                  }
                  strokeWidth={4}
                />

                <circle
                  cx={xCurr}
                  cy={yCurr}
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
                  tickFormat={(v) => fmtAxisDollar(Number(v))}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="CGU Value in Use ($)"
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
                  label="CGU discount rate (r)"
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

        {/* Quiet inline full-goodwill allocation reference strip (AB InBev / SABMiller Ex. 1) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
          <span>
            Full-goodwill reference (AB InBev / SABMiller, USD M): Consideration $103,136 + NCI $6,200 − Net identifiable ${refGw.netIdentifiableAssets.toLocaleString('en-US')}
          </span>
          <span className="font-mono-num font-medium text-[var(--text-primary)]">
            Goodwill = ${refGw.goodwill.toLocaleString('en-US')}M
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
            CGU Value in Use (CF₁ / (r − g))
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--series-secondary)]" />
            CGU carrying amount
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] bg-[var(--semantic-negative)]/10 border border-[var(--semantic-negative)]/30" />
            Goodwill impairment zone
          </span>
        </div>
      </div>
    );
  }

  // Modes 0 & 1: Primary 2D Impairment Loss vs Carrying Amount (Cliff Discontinuity)
  const isHeldForSale = computed.mode === 1;
  const curve = computed.lossCurve;
  const maxLoss = Math.max(
    ...curve.map((p) => Math.max(p.ifrsLoss, p.usGaapLoss)),
    computed.ifrsLoss,
    computed.usGaapLoss,
    computed.cliffJumpSize,
    1000,
  );
  const yMax = maxLoss * 1.16;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.modeLabel} · {computed.regimeLabel}
        </span>
        <span
          className={`font-mono-num text-[11px] ${
            computed.ifrsLoss > 0 || computed.usGaapLoss > 0
              ? 'text-[var(--text-primary)]'
              : 'text-[var(--semantic-positive)]'
          }`}
        >
          IFRS {fmtExactDollar(computed.ifrsLoss)} · US GAAP {fmtExactDollar(computed.usGaapLoss)}
          {!isHeldForSale && computed.cliffJumpSize > 0
            ? ` · Cliff jump ${fmtExactDollar(computed.cliffJumpSize)}`
            : ''}
        </span>
      </div>

      <PlotFrame
        title="IFRS single-step ramp versus US GAAP two-step impairment cliff against carrying amount"
        height={plotHeight}
        minHeight={260}
        margin={{ top: 24, right: 26, bottom: 52, left: 66 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [computed.curveDomainMin, computed.curveDomainMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const clampX = (v: number) =>
            Math.min(innerWidth, Math.max(0, xScale(v)));

          const xIfrs = clampX(computed.ifrsThreshold);
          const xGaap = clampX(computed.usGaapThreshold);
          const xCa = clampX(computed.carryingAmount);

          const yIfrsActive = yScale(computed.ifrsLoss);
          const yGaapActive = yScale(computed.usGaapLoss);
          const yCliffBottom = yScale(0);
          const yCliffTop = yScale(computed.cliffJumpSize);

          // Three regime zones (Mode 0)
          const zone1End = Math.min(xIfrs, xGaap);
          const zone2Start = zone1End;
          const zone2End = Math.max(xIfrs, xGaap);

          const curveSamples: CalloutPoint[] = curve
            .filter((_, i) => i % 2 === 0)
            .flatMap((p) => [
              { x: xScale(p.carryingAmount), y: yScale(p.ifrsLoss) },
              { x: xScale(p.carryingAmount), y: yScale(p.usGaapLoss) },
            ]);

          const avoidPoints: CalloutPoint[] = [
            { x: xCa, y: yIfrsActive },
            { x: xCa, y: yGaapActive },
          ];
          if (!isHeldForSale && computed.cliffJumpSize > 0) {
            avoidPoints.push({ x: xGaap, y: yCliffTop });
          }

          const requests: CalloutRequest[] = [
            {
              id: 'ifrs-point',
              target: { x: xCa, y: yIfrsActive },
              lines: [
                {
                  text: `IFRS loss: ${fmtExactDollar(computed.ifrsLoss)}`,
                  fill: 'var(--accent-primary)',
                },
                {
                  text: `New CA ${fmtExactDollar(computed.ifrsNewCarryingAmount)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'left', 'above', 'bottom-left'],
              priority: 10,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              stroke: 'var(--accent-primary)',
            },
          ];

          if (!isHeldForSale) {
            requests.push({
              id: 'gaap-point',
              target: { x: xCa, y: yGaapActive },
              lines: [
                {
                  text: `US GAAP loss: ${fmtExactDollar(computed.usGaapLoss)}`,
                  fill: 'var(--series-secondary)',
                },
                {
                  text: computed.usGaapTriggered
                    ? `Triggered > ${fmtAxisDollar(computed.undiscountedCf)}`
                    : `No loss ≤ ${fmtAxisDollar(computed.undiscountedCf)}`,
                  fill: 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['bottom-right', 'right', 'below', 'top-right'],
              priority: 9,
              fontSize: 11,
              lineHeight: 14,
              padX: 8,
              padY: 5,
              stroke: 'var(--series-secondary)',
            });

            if (computed.cliffJumpSize > 0 && Math.abs(xGaap - xCa) > 18) {
              requests.push({
                id: 'cliff-note',
                target: { x: xGaap, y: (yCliffBottom + yCliffTop) / 2 },
                lines: [
                  {
                    text: `Cliff +${fmtExactDollar(computed.cliffJumpSize)}`,
                    fill: 'var(--semantic-negative)',
                  },
                ],
                preferredPlacements: ['top-right', 'right', 'top-left'],
                priority: 5,
                fontSize: 10,
                lineHeight: 13,
                padX: 7,
                padY: 4,
                stroke: 'var(--semantic-negative)',
              });
            }
          }

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples,
            innerWidth,
            innerHeight,
            boxMargin: 8,
            edgePad: 6,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Zone 1: Neither impairs */}
              {zone1End > 0 && (
                <rect
                  x={0}
                  y={0}
                  width={zone1End}
                  height={innerHeight}
                  fill="var(--semantic-positive)"
                  fillOpacity={0.045}
                />
              )}

              {/* Zone 2: IFRS only impairs (Held-for-Use window) */}
              {!isHeldForSale && zone2End > zone2Start && (
                <rect
                  x={zone2Start}
                  y={0}
                  width={zone2End - zone2Start}
                  height={innerHeight}
                  fill="var(--accent-primary)"
                  fillOpacity={0.065}
                />
              )}

              {/* Zone 3: Both impair */}
              {innerWidth > zone2End && (
                <rect
                  x={zone2End}
                  y={0}
                  width={innerWidth - zone2End}
                  height={innerHeight}
                  fill="var(--semantic-negative)"
                  fillOpacity={0.045}
                />
              )}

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

              {/* Subtle zone corner labels */}
              {!isCompact && zone1End > 78 && (
                <text
                  x={8}
                  y={15}
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-positive)"
                >
                  Neither impairs
                </text>
              )}
              {!isCompact && !isHeldForSale && zone2End - zone2Start > 58 && (
                <text
                  x={(zone2Start + zone2End) / 2}
                  y={15}
                  textAnchor="middle"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--accent-primary)"
                >
                  IFRS only
                </text>
              )}
              {!isCompact && innerWidth - zone2End > 72 && (
                <text
                  x={innerWidth - 8}
                  y={15}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-negative)"
                >
                  Both impair
                </text>
              )}

              {/* Vertical guide for IFRS recoverable threshold */}
              <line
                x1={xIfrs}
                x2={xIfrs}
                y1={0}
                y2={innerHeight}
                stroke="var(--accent-primary)"
                strokeWidth={1}
                strokeOpacity={0.45}
                strokeDasharray="3,3"
              />

              {/* Vertical guide for US GAAP Step-1 trigger */}
              {!isHeldForSale && (
                <line
                  x1={xGaap}
                  x2={xGaap}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--series-secondary)"
                  strokeWidth={1.1}
                  strokeOpacity={0.55}
                  strokeDasharray="4,4"
                />
              )}

              {/* Active Carrying Amount reference line */}
              <line
                x1={xCa}
                x2={xCa}
                y1={Math.min(yIfrsActive, yGaapActive)}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1}
                strokeDasharray="2,3"
              />

              {/* IFRS smooth 45-degree impairment loss ramp */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.carryingAmount)}
                y={(d) => yScale(d.ifrsLoss)}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* US GAAP pre-cliff flat line */}
              <LinePath
                data={computed.usGaapPreCliff}
                x={(d) => xScale(d.x)}
                y={(d) => yScale(d.y)}
                stroke="var(--series-secondary)"
                strokeWidth={isHeldForSale ? 1.8 : 2.3}
                strokeDasharray={isHeldForSale ? '5,4' : undefined}
              />

              {/* US GAAP vertical cliff discontinuity & post-cliff ramp */}
              {!isHeldForSale &&
                computed.usGaapThreshold >= computed.curveDomainMin &&
                computed.usGaapThreshold <= computed.curveDomainMax && (
                  <g>
                    {computed.cliffJumpSize > 0 && (
                      <line
                        x1={xGaap}
                        x2={xGaap}
                        y1={yCliffBottom}
                        y2={yCliffTop}
                        stroke="var(--series-secondary)"
                        strokeWidth={2}
                        strokeDasharray="4,3"
                      />
                    )}
                    {/* Open circle right at Step-1 boundary (no loss) */}
                    <circle
                      cx={xGaap}
                      cy={yCliffBottom}
                      r={4}
                      fill="var(--bg-surface)"
                      stroke="var(--series-secondary)"
                      strokeWidth={2}
                    />
                    {/* Filled circle at post-cliff jump */}
                    {computed.cliffJumpSize > 0 && (
                      <circle
                        cx={xGaap}
                        cy={yCliffTop}
                        r={4}
                        fill="var(--series-secondary)"
                        stroke="var(--bg-surface)"
                        strokeWidth={1.5}
                      />
                    )}
                    {computed.usGaapPostCliff.length >= 2 && (
                      <LinePath
                        data={computed.usGaapPostCliff}
                        x={(d) => xScale(d.x)}
                        y={(d) => yScale(d.y)}
                        stroke="var(--series-secondary)"
                        strokeWidth={2.3}
                      />
                    )}
                  </g>
                )}

              {/* Gap segment connecting IFRS and US GAAP active losses */}
              {!isHeldForSale && Math.abs(yIfrsActive - yGaapActive) > 2 && (
                <line
                  x1={xCa}
                  x2={xCa}
                  y1={yIfrsActive}
                  y2={yGaapActive}
                  stroke="var(--text-primary)"
                  strokeWidth={2}
                  strokeOpacity={0.35}
                />
              )}

              {/* Active markers */}
              <circle
                cx={xCa}
                cy={yGaapActive}
                r={5}
                fill="var(--series-secondary)"
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />
              <circle
                cx={xCa}
                cy={yIfrsActive}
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
                tickFormat={(v) => fmtAxisDollar(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'end',
                  dy: '0.33em',
                })}
                label="Impairment loss ($)"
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
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => fmtAxisDollar(Number(v))}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Pre-test carrying amount (CA)"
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

      {/* Quiet inline legend matching plot strokes and fills */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-4 bg-[var(--accent-primary)]" />
          IFRS single-step loss (45° ramp)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className={`inline-block w-4 ${
              isHeldForSale
                ? 'h-0 border-t-2 border-dashed border-[var(--series-secondary)]'
                : 'h-[2.5px] bg-[var(--series-secondary)]'
            }`}
          />
          {isHeldForSale
            ? 'US GAAP HFS loss (coincides)'
            : 'US GAAP two-step loss (vertical cliff)'}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--semantic-positive)]/35 bg-[var(--semantic-positive)]/10" />
          Neither impairs
        </span>
        {!isHeldForSale && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/10" />
            IFRS only
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[var(--semantic-negative)]/35 bg-[var(--semantic-negative)]/10" />
          Both impair
        </span>
      </div>
    </div>
  );
}
