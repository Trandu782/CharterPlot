'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  FirmShareRow,
  MarketConcentrationOutput,
  MarketConcentrationParams,
} from '@/math/economics/market-concentration';

function getDisplayFirms(computed: MarketConcentrationOutput): FirmShareRow[] {
  return computed.post.firms;
}

export function MarketConcentrationChart({
  computed,
  height = 400,
}: VisualizerChartProps<MarketConcentrationParams, MarketConcentrationOutput>) {
  const firms = getDisplayFirms(computed);
  const { pre, post, merger, measureMode } = computed;
  const maxShare = Math.max(0.25, ...firms.map((f) => f.share));
  const maxShareSq = Math.max(0.1, ...firms.map((f) => f.shareSq));
  const yMax = Math.min(1, Math.max(maxShare, maxShareSq) * 1.18);
  const effectiveTopN = post.effectiveTopN;

  // Equal-firm equivalent ruler bounds
  const rulerMax = Math.max(
    10,
    pre.firmCount,
    Math.ceil(Math.max(computed.effectiveFirmsPre, computed.effectiveFirmsPost)),
  );

  const hhiLabel = measureMode === 1 ? 'Full HHI' : `Top-${effectiveTopN} HHI`;
  const activeBarMax = Math.max(0.25, pre.hhiFull, post.hhiFull, pre.hhiTopN, post.hhiTopN, post.crN);
  const stripScaleMax = Math.min(1, Math.max(0.5, activeBarMax * 1.08));

  const preHhiPct = Math.min(100, (computed.activeHhiPre / stripScaleMax) * 100);
  const postBaseWidthPct = merger.applied
    ? Math.min(100, (Math.min(computed.activeHhiPre, computed.activeHhiPost) / stripScaleMax) * 100)
    : preHhiPct;
  const crossTermWidthPct = merger.applied
    ? Math.min(100 - postBaseWidthPct, (Math.max(0, merger.exactDeltaHhiFull) / stripScaleMax) * 100)
    : 0;
  const boundaryWidthPct =
    merger.applied && measureMode === 0 && merger.topNBoundaryEffect > 1e-6
      ? Math.min(
          100 - postBaseWidthPct - crossTermWidthPct,
          (merger.topNBoundaryEffect / stripScaleMax) * 100,
        )
      : 0;

  return (
    <div className="space-y-3">
      {/* Compact top summary strip */}
      <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Ranked market shares (sᵢ) vs. squared HHI contributions (sᵢ²)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {computed.isValid
              ? merger.applied && merger.mergedLabels
                ? `Merged ${merger.mergedLabels[0]} + ${merger.mergedLabels[1]} → ${(merger.combinedShare * 100).toFixed(1)}% · 2sᵢsⱼ = ${merger.exactDeltaHhiFull.toFixed(4)}`
                : `${pre.firmCount} active firms · CR_${pre.effectiveTopN} = ${(pre.crN * 100).toFixed(1)}% · ${hhiLabel} = ${computed.activeHhiPre.toFixed(4)}`
              : 'Enter positive sales or weights to compute concentration'}
          </span>
        </div>
      </div>

      {/* Main ranked bar comparison */}
      <PlotFrame
        title="Grouped bar chart comparing ranked market shares s_i against squared HHI contributions s_i^2 with Top-N cutoff"
        height={Math.max(250, height - 120)}
        margin={{ top: 28, right: 20, bottom: 52, left: 54 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          if (!computed.isValid || firms.length === 0) {
            return (
              <Group left={margin.left} top={margin.top}>
                <text
                  x={innerWidth / 2}
                  y={innerHeight / 2}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize={12}
                  fontFamily="var(--font-sans)"
                >
                  All firm weights are zero. Adjust sales or weights to populate shares.
                </text>
              </Group>
            );
          }

          const xScale = scaleBand<string>({
            domain: firms.map((f) => f.shortLabel),
            range: [0, innerWidth],
            padding: 0.24,
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const step = xScale.step();
          const bw = xScale.bandwidth();
          const gap = Math.max(2, bw * 0.08);
          const singleW = Math.max(4, (bw - gap) / 2);

          // Cutoff vertical dashed line right after Top-N firm
          const cutoffFirm = firms[effectiveTopN - 1];
          const nextFirm = firms[effectiveTopN];
          let cutoffX: number | null = null;
          if (cutoffFirm && nextFirm) {
            const leftEnd = (xScale(cutoffFirm.shortLabel) ?? 0) + bw;
            const rightStart = xScale(nextFirm.shortLabel) ?? leftEnd + step * 0.24;
            cutoffX = (leftEnd + rightStart) / 2;
          }

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {/* Subtle Top-N region shading */}
              {cutoffX !== null && (
                <rect
                  x={0}
                  y={0}
                  width={cutoffX}
                  height={innerHeight}
                  fill="var(--accent-primary)"
                  fillOpacity={0.035}
                />
              )}

              {/* Grouped bars: linear share (s_i) and squared share (s_i^2) */}
              {firms.map((firm) => {
                const gx = xScale(firm.shortLabel) ?? 0;
                const linearY = yScale(firm.share);
                const linearH = Math.max(1, innerHeight - linearY);

                const sqX = gx + singleW + gap;
                const sqY = yScale(firm.shareSq);
                const sqH = Math.max(1, innerHeight - sqY);

                const baseH = firm.isMerged
                  ? Math.max(0, yScale(0) - yScale(firm.baseShareSq))
                  : sqH;
                const crossH = firm.isMerged
                  ? Math.max(0, yScale(firm.baseShareSq) - yScale(firm.shareSq))
                  : 0;

                const outsideOpacity = firm.inTopN || measureMode === 1 ? 0.9 : 0.34;
                const linearOpacity = firm.inTopN ? 0.88 : 0.34;

                return (
                  <g key={firm.id}>
                    {/* Linear share s_i */}
                    <rect
                      x={gx}
                      y={linearY}
                      width={singleW}
                      height={linearH}
                      rx={2}
                      fill="var(--accent-primary)"
                      fillOpacity={linearOpacity}
                    />
                    {!isCompact && firm.share >= 0.06 && (
                      <text
                        x={gx + singleW / 2}
                        y={linearY - 5}
                        textAnchor="middle"
                        fill="var(--text-secondary)"
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                      >
                        {(firm.share * 100).toFixed(0)}%
                      </text>
                    )}

                    {/* Squared share s_i^2 (split into base + 2s_is_j when merged) */}
                    {firm.isMerged ? (
                      <>
                        <rect
                          x={sqX}
                          y={innerHeight - baseH}
                          width={singleW}
                          height={baseH}
                          rx={1.5}
                          fill="var(--semantic-positive)"
                          fillOpacity={outsideOpacity}
                        />
                        <rect
                          x={sqX}
                          y={innerHeight - baseH - crossH}
                          width={singleW}
                          height={Math.max(1, crossH)}
                          rx={1.5}
                          fill="var(--series-secondary)"
                          fillOpacity={0.94}
                        />
                      </>
                    ) : (
                      <rect
                        x={sqX}
                        y={sqY}
                        width={singleW}
                        height={sqH}
                        rx={2}
                        fill="var(--semantic-positive)"
                        fillOpacity={outsideOpacity}
                      />
                    )}
                    {!isCompact && firm.shareSq >= 0.03 && (
                      <text
                        x={sqX + singleW / 2}
                        y={sqY - 5}
                        textAnchor="middle"
                        fill={firm.isMerged ? 'var(--series-secondary)' : 'var(--semantic-positive)'}
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                      >
                        {firm.shareSq.toFixed(2)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Top-N cutoff divider */}
              {cutoffX !== null && (
                <g>
                  <line
                    x1={cutoffX}
                    x2={cutoffX}
                    y1={-6}
                    y2={innerHeight}
                    stroke="var(--text-muted)"
                    strokeWidth={1.2}
                    strokeDasharray="4,3"
                  />
                  {!isCompact && (
                    <text
                      x={cutoffX - 6}
                      y={-10}
                      textAnchor="end"
                      fill="var(--text-secondary)"
                      fontSize={10.5}
                      fontFamily="var(--font-mono)"
                    >
                      Top-{effectiveTopN} cutoff
                    </text>
                  )}
                </g>
              )}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(2)}`}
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
                  fontSize: 10.5,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Firms ranked descending by market share (linear sᵢ in blue, squared sᵢ² in green)"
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

      {/* Pre- vs. Post-Merger HHI Delta Strip + Equal-Firm Equivalent Ruler */}
      <div className="grid grid-cols-1 gap-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-3 md:grid-cols-2">
        {/* Left: Pre vs Post HHI with 2s_is_j cross-term isolation */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-[var(--text-primary)]">
              Pre- vs. post-merger {hhiLabel}
            </span>
            <span className="font-mono-num text-[var(--text-muted)]">
              {merger.applied
                ? `${computed.activeHhiPre.toFixed(4)} → ${computed.activeHhiPost.toFixed(4)} (+${computed.activeDeltaHhi.toFixed(4)})`
                : `No merger (${computed.activeHhiPre.toFixed(4)})`}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[10.5px] font-mono-num text-[var(--text-muted)]">
              <span className="w-8 shrink-0">Pre</span>
              <div className="relative h-3.5 flex-1 overflow-hidden rounded-[3px] bg-[var(--bg-surface)] ring-1 ring-[var(--border-hairline)]">
                <div
                  className="h-full bg-[var(--accent-primary)] opacity-75"
                  style={{ width: `${Math.max(0, preHhiPct)}%` }}
                />
              </div>
              <span className="w-12 text-right">{computed.activeHhiPre.toFixed(3)}</span>
            </div>

            <div className="flex items-center gap-2 text-[10.5px] font-mono-num text-[var(--text-muted)]">
              <span className="w-8 shrink-0">Post</span>
              <div className="relative flex h-3.5 flex-1 overflow-hidden rounded-[3px] bg-[var(--bg-surface)] ring-1 ring-[var(--border-hairline)]">
                <div
                  className="h-full bg-[var(--semantic-positive)] opacity-85"
                  style={{ width: `${Math.max(0, postBaseWidthPct)}%` }}
                />
                {crossTermWidthPct > 0 && (
                  <div
                    className="h-full bg-[var(--series-secondary)] opacity-95"
                    style={{ width: `${crossTermWidthPct}%` }}
                    title={`2sᵢsⱼ cross-term = ${merger.exactDeltaHhiFull.toFixed(4)}`}
                  />
                )}
                {boundaryWidthPct > 0 && (
                  <div
                    className="h-full bg-[var(--semantic-negative)] opacity-75"
                    style={{ width: `${boundaryWidthPct}%` }}
                    title={`Top-N entry effect = ${merger.topNBoundaryEffect.toFixed(4)}`}
                  />
                )}
              </div>
              <span className="w-12 text-right text-[var(--text-primary)]">
                {computed.activeHhiPost.toFixed(3)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Equal-firm equivalent ruler M_eff = 1 / HHI */}
        <div className="space-y-2 md:border-l md:border-[var(--border-hairline)] md:pl-3.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-[var(--text-primary)]">
              Equal-firm equivalent (Mₑff = 1 / HHI)
            </span>
            <span className="font-mono-num text-[var(--text-muted)]">
              {computed.isValid
                ? `${computed.effectiveFirmsPost.toFixed(2)} equal firms`
                : '—'}
            </span>
          </div>

          <div className="pt-1">
            <div className="relative h-6">
              <div className="absolute left-0 right-0 top-2.5 h-[2px] bg-[var(--border-strong)]" />
              {[1, Math.round(rulerMax / 2), rulerMax].map((tick) => {
                const leftPct = ((tick - 1) / Math.max(1, rulerMax - 1)) * 100;
                return (
                  <div
                    key={tick}
                    className="absolute top-1.5 -translate-x-1/2"
                    style={{ left: `${leftPct}%` }}
                  >
                    <div className="mx-auto h-2.5 w-[1px] bg-[var(--border-strong)]" />
                    <div className="mt-0.5 font-mono-num text-[10px] text-[var(--text-muted)]">
                      {tick}
                    </div>
                  </div>
                );
              })}

              {/* Pre-merger M_eff marker */}
              {computed.isValid && merger.applied && (
                <div
                  className="absolute top-1 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                  style={{
                    left: `${Math.min(100, Math.max(0, ((computed.effectiveFirmsPre - 1) / Math.max(1, rulerMax - 1)) * 100))}%`,
                  }}
                  title={`Pre-merger M_eff = ${computed.effectiveFirmsPre.toFixed(2)}`}
                />
              )}

              {/* Post-merger (or current) M_eff marker */}
              {computed.isValid && (
                <div
                  className="absolute top-1 h-3.5 w-3.5 -translate-x-1/2 rounded-full border border-[var(--bg-surface)] bg-[var(--series-secondary)]"
                  style={{
                    left: `${Math.min(100, Math.max(0, ((computed.effectiveFirmsPost - 1) / Math.max(1, rulerMax - 1)) * 100))}%`,
                  }}
                  title={`Active M_eff = ${computed.effectiveFirmsPost.toFixed(2)}`}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quiet inline legend matching exact fills on plot */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Linear share (sᵢ)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
          Squared share (sᵢ²)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Merger cross-term (2sᵢsⱼ)
        </span>
        {measureMode === 0 && merger.applied && merger.topNBoundaryEffect > 1e-6 && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
            Top-N entry effect
          </span>
        )}
        <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
          <span className="inline-block h-0 w-3 border-t border-dashed border-[var(--text-muted)]" />
          Top-{effectiveTopN} cutoff
        </span>
      </div>
    </div>
  );
}
