'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { PlotFrame } from '@/components/charts/PlotFrame';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useFsaDupontGrid } from '@/engine/use-surface-grid';
import {
  computeDupontRoeGrid,
  type AttributionFactor,
  type DupontRoeOutput,
  type DupontRoeParams,
} from '@/math/fsa/dupont-roe-decomposition';

const Surface3DCanvas = dynamic(
  () => import('@/components/charts/Surface3DCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] items-center justify-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[13px] text-[var(--text-muted)]">
        Loading 3D surface...
      </div>
    ),
  },
);

function formatFactorVal(
  val: number | null,
  kind: 'decimal' | 'percent' | 'ratio',
): string {
  if (val === null || !Number.isFinite(val)) return '—';
  if (kind === 'percent') return `${(val * 100).toFixed(2)}%`;
  if (kind === 'ratio') return `${val.toFixed(2)}x`;
  return val.toFixed(2);
}

function formatDeltaPp(delta: number): string {
  const pp = delta * 100;
  const sign = pp > 0 ? '+' : '';
  return `${sign}${pp.toFixed(2)} pp`;
}

function roleColor(role: AttributionFactor['colorRole']): string {
  switch (role) {
    case 'accent':
      return 'var(--accent-primary)';
    case 'series-a':
      return 'var(--semantic-positive)';
    case 'series-b':
      return 'var(--series-secondary)';
    default:
      return 'var(--text-secondary)';
  }
}

interface TreeNodeData {
  id: string;
  label: string;
  formulaHint: string;
  valueText: string;
  deltaText?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  accentStroke: string;
  row: 0 | 1 | 2;
  xCenter: number;
  yTop: number;
  width: number;
  height: number;
}

export function DuPontRoeChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 500,
}: VisualizerChartProps<DupontRoeParams, DupontRoeOutput>) {
  const fallbackSurfaceGrid = useMemo(
    () =>
      computeDupontRoeGrid(
        {
          depth: params.depth,
          taxBurden: params.taxBurden,
          interestBurden: params.interestBurden,
          ebitMargin: params.ebitMargin,
          assetTurnover: params.assetTurnover,
          financialLeverage: params.financialLeverage,
          comparisonPreset: params.comparisonPreset,
        },
        26,
      ),
    [
      params.depth,
      params.taxBurden,
      params.interestBurden,
      params.ebitMargin,
      params.assetTurnover,
      params.financialLeverage,
      params.comparisonPreset,
    ],
  );
  const surfaceGrid = useFsaDupontGrid(
    params,
    fallbackSurfaceGrid,
    viewMode === 'heatmap-2d' || viewMode === 'surface-3d',
    26,
  );

  if (viewMode === 'heatmap-2d') {
    return (
      <Heatmap2D
        grid={surfaceGrid}
        xLabel="EBIT margin (EBIT / Revenue) · Click any cell to update (EM, Lev)"
        yLabel="Financial leverage (Avg. TA / Avg. SE)"
        formatX={(x) => `${(x * 100).toFixed(1)}%`}
        formatY={(y) => `${y.toFixed(2)}x`}
        formatValue={(v) => `${(v * 100).toFixed(2)}%`}
        formatLegendValue={(v) => `${(v * 100).toFixed(0)}%`}
        xShortLabel="EM"
        yShortLabel="Lev"
        valuePrefix="ROE "
        currentX={computed.ebitMargin}
        currentY={computed.financialLeverage}
        footnote="Negative EBIT margin turns leverage into loss magnification across the 0% hinge"
        ariaLabel="DuPont ROE sensitivity heatmap across EBIT margin and financial leverage"
        height={height}
        onSelectPoint={(nextEm, nextLev) => {
          onChangeParams({
            ebitMargin: Math.min(0.4, Math.max(-0.1, Math.round(nextEm * 200) / 200)),
            financialLeverage: Math.min(6, Math.max(1, Math.round(nextLev * 20) / 20)),
          });
        }}
      />
    );
  }

  if (viewMode === 'surface-3d') {
    return (
      <Surface3DCanvas
        grid={surfaceGrid}
        caption="Drag to orbit · Scroll to zoom · Height shows ROE over (EBIT Margin × Financial Leverage), highlighting loss magnification below 0%"
        height={height}
      />
    );
  }

  const plotHeight = height <= 260 ? height : Math.max(440, height);
  const methodLabel =
    computed.attributionMethod === 'lmdi-log-additive'
      ? 'Exact log-additive (LMDI)'
      : 'Exact linear Shapley (non-positive regime)';

  const baselineDelta = (curr: number, base: number | null) => {
    if (base === null || !Number.isFinite(base)) return undefined;
    const d = curr - base;
    return {
      value: d,
      tone: (Math.abs(d) < 1e-6 ? 'neutral' : d > 0 ? 'positive' : 'negative') as
        | 'positive'
        | 'negative'
        | 'neutral',
    };
  };

  return (
    <div className="space-y-2.5">
      {/* Quiet context header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px]">
        <span className="font-medium text-[var(--text-primary)]">
          {computed.depthLabel} DuPont tree · {computed.caseStudy.currentLabel} vs.{' '}
          {computed.caseStudy.baselineLabel}
        </span>
        <span
          className={`font-mono-num text-[11px] ${
            computed.isLossMagnification
              ? 'text-[var(--semantic-negative)] font-medium'
              : 'text-[var(--text-muted)]'
          }`}
        >
          {computed.isLossMagnification
            ? `Loss magnification active: ${(computed.ebitMargin * 100).toFixed(2)}% EBIT × ${computed.financialLeverage.toFixed(2)}x Lev`
            : `${methodLabel} · ΔROE ${formatDeltaPp(computed.roeDelta)}`}
        </span>
      </div>

      <PlotFrame
        title="DuPont ROE decomposition hierarchy tree and exact factor variance attribution waterfall"
        height={plotHeight}
        minHeight={height <= 260 ? 200 : 390}
        margin={{ top: 14, right: 20, bottom: 38, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          // Split vertical space: top 50% DuPont tree, bottom 50% Attribution waterfall
          const treeHeight = Math.round(innerHeight * 0.48);
          const wfGap = isCompact ? 24 : 42;
          const wfTop = treeHeight + wfGap;
          const wfHeight = Math.max(64, innerHeight - wfTop);

          // Tree box geometry
          const nodeH = isCompact ? 42 : 48;
          const row0Y = 0;
          const row1Y = Math.round((treeHeight - nodeH) * 0.5);
          const row2Y = Math.max(row1Y + nodeH + 10, treeHeight - nodeH);
          const showRow1 = computed.depth >= 1;
          const showRow2 = computed.depth >= 2;

          // Build dynamic tree nodes and links
          const wSingle = Math.min(isCompact ? 118 : 158, Math.max(94, innerWidth * 0.25));
          const wRow1 = Math.min(isCompact ? 110 : 146, Math.max(82, innerWidth * 0.28));
          const wRow2 = Math.min(isCompact ? 90 : 118, Math.max(66, innerWidth * 0.24));

          const roeDeltaObj = baselineDelta(computed.roe, computed.baseline.roe);
          const roaDeltaObj = baselineDelta(computed.roa, computed.baseline.roa);
          const levDeltaObj = baselineDelta(
            computed.financialLeverage,
            computed.baseline.financialLeverage,
          );
          const npmDeltaObj = baselineDelta(
            computed.netProfitMargin,
            computed.baseline.netProfitMargin,
          );
          const tatDeltaObj = baselineDelta(
            computed.assetTurnover,
            computed.baseline.assetTurnover,
          );
          const tbDeltaObj = baselineDelta(computed.taxBurden, computed.baseline.taxBurden);
          const ibDeltaObj = baselineDelta(
            computed.interestBurden,
            computed.baseline.interestBurden,
          );
          const emDeltaObj = baselineDelta(computed.ebitMargin, computed.baseline.ebitMargin);

          // Horizontal positions balanced cleanly across innerWidth
          const xCenterRoot = innerWidth * 0.5;
          const xRoa = showRow2 ? innerWidth * 0.36 : innerWidth * 0.29;
          const xLev = showRow2 ? innerWidth * 0.84 : innerWidth * 0.71;
          const xNpm = showRow2 ? innerWidth * 0.24 : innerWidth * 0.17;
          const xTat = showRow2 ? innerWidth * 0.56 : innerWidth * 0.48;
          const leafGap = isCompact ? 6 : 12;
          const leafW = Math.min(
            isCompact ? 76 : 118,
            Math.max(52, Math.floor((innerWidth - leafGap * 3) / 4)),
          );
          const totalLeafSpan = leafW * 4 + leafGap * 3;
          const leafStartX = (innerWidth - totalLeafSpan) / 2;
          const leafCenter = (idx: number) => leafStartX + idx * (leafW + leafGap) + leafW / 2;

          const nodes: TreeNodeData[] = [
            {
              id: 'roe',
              label: 'ROE',
              formulaHint: 'NI / Avg. SE',
              valueText: formatFactorVal(computed.roe, 'percent'),
              deltaText: roeDeltaObj ? formatDeltaPp(roeDeltaObj.value) : undefined,
              deltaTone: roeDeltaObj?.tone,
              accentStroke:
                computed.roe < 0 ? 'var(--semantic-negative)' : 'var(--accent-primary)',
              row: 0,
              xCenter: xCenterRoot,
              yTop: row0Y,
              width: wSingle,
              height: nodeH,
            },
            {
              id: 'roa',
              label: 'ROA',
              formulaHint: 'NI / Avg. TA',
              valueText: formatFactorVal(computed.roa, 'percent'),
              deltaText: roaDeltaObj ? formatDeltaPp(roaDeltaObj.value) : undefined,
              deltaTone: roaDeltaObj?.tone,
              accentStroke: 'var(--semantic-positive)',
              row: 1,
              xCenter: xRoa,
              yTop: showRow2 ? row1Y : row2Y,
              width: wRow1,
              height: nodeH,
            },
            {
              id: 'lev',
              label: 'Leverage',
              formulaHint: 'Avg. TA / SE',
              valueText: formatFactorVal(computed.financialLeverage, 'ratio'),
              deltaText: levDeltaObj
                ? `${levDeltaObj.value >= 0 ? '+' : ''}${levDeltaObj.value.toFixed(2)}x`
                : undefined,
              deltaTone: levDeltaObj?.tone,
              accentStroke: 'var(--series-secondary)',
              row: 1,
              xCenter: xLev,
              yTop: showRow2 ? row1Y : row2Y,
              width: wRow1,
              height: nodeH,
            },
          ];

          if (showRow1) {
            // Shift ROA & Leverage up one level when 3-step is active without 5-step
            if (!showRow2) {
              const roaNode = nodes[1]!;
              const levNode = nodes[2]!;
              roaNode.yTop = row1Y;
              levNode.yTop = row1Y;
              roaNode.xCenter = innerWidth * 0.34;
              levNode.xCenter = innerWidth * 0.8;
            }
            nodes.push(
              {
                id: 'npm',
                label: isCompact ? 'NPM' : 'Net Margin',
                formulaHint: 'NI / Rev',
                valueText: formatFactorVal(computed.netProfitMargin, 'percent'),
                deltaText: npmDeltaObj ? formatDeltaPp(npmDeltaObj.value) : undefined,
                deltaTone: npmDeltaObj?.tone,
                accentStroke: 'var(--accent-primary)',
                row: 2,
                xCenter: showRow2 ? xNpm : innerWidth * 0.17,
                yTop: row2Y,
                width: showRow2 ? wRow1 : wRow1,
                height: nodeH,
              },
              {
                id: 'tat',
                label: isCompact ? 'TAT' : 'Asset TO',
                formulaHint: 'Rev / Avg. TA',
                valueText: formatFactorVal(computed.assetTurnover, 'ratio'),
                deltaText: tatDeltaObj
                  ? `${tatDeltaObj.value >= 0 ? '+' : ''}${tatDeltaObj.value.toFixed(2)}x`
                  : undefined,
                deltaTone: tatDeltaObj?.tone,
                accentStroke: 'var(--semantic-positive)',
                row: 2,
                xCenter: showRow2 ? xTat : innerWidth * 0.52,
                yTop: row2Y,
                width: wRow1,
                height: nodeH,
              },
            );
          }

          if (showRow2) {
            const roaNode = nodes[1]!;
            const levNode = nodes[2]!;
            const npmNode = nodes[3]!;
            const tatNode = nodes[4]!;

            const midW = Math.min(isCompact ? 110 : 168, Math.max(84, innerWidth * 0.28));
            const topW = Math.min(isCompact ? 124 : 164, Math.max(96, innerWidth * 0.25));

            nodes[0]!.xCenter = innerWidth * 0.5;
            nodes[0]!.width = topW;

            roaNode.yTop = row1Y;
            roaNode.xCenter = innerWidth * 0.34;
            roaNode.width = midW;
            roaNode.formulaHint = `NPM ${(computed.netProfitMargin * 100).toFixed(2)}% × TAT`;

            levNode.yTop = row1Y;
            levNode.xCenter = innerWidth * 0.78;
            levNode.width = midW;

            // Replace NPM node with its 3 explicit 5-step leaves and align TAT beside them
            npmNode.id = 'tb';
            npmNode.label = isCompact ? 'TB' : 'Tax Burden';
            npmNode.formulaHint = 'NI / EBT';
            npmNode.valueText = formatFactorVal(computed.taxBurden, 'decimal');
            npmNode.deltaText = tbDeltaObj
              ? `${tbDeltaObj.value >= 0 ? '+' : ''}${tbDeltaObj.value.toFixed(2)}`
              : undefined;
            npmNode.deltaTone = tbDeltaObj?.tone;
            npmNode.accentStroke = 'var(--border-strong)';
            npmNode.xCenter = leafCenter(0);
            npmNode.width = leafW;

            tatNode.xCenter = leafCenter(3);
            tatNode.width = leafW;
            tatNode.label = isCompact ? 'TAT' : 'Asset TO';
            tatNode.yTop = row2Y;

            nodes.push(
              {
                id: 'ib',
                label: isCompact ? 'IB' : 'Int. Burden',
                formulaHint: 'EBT / EBIT',
                valueText: formatFactorVal(computed.interestBurden, 'decimal'),
                deltaText: ibDeltaObj
                  ? `${ibDeltaObj.value >= 0 ? '+' : ''}${ibDeltaObj.value.toFixed(2)}`
                  : undefined,
                deltaTone: ibDeltaObj?.tone,
                accentStroke: 'var(--border-strong)',
                row: 2,
                xCenter: leafCenter(1),
                yTop: row2Y,
                width: leafW,
                height: nodeH,
              },
              {
                id: 'em',
                label: isCompact ? 'EM' : 'EBIT Margin',
                formulaHint: 'EBIT / Rev',
                valueText: formatFactorVal(computed.ebitMargin, 'percent'),
                deltaText: emDeltaObj ? formatDeltaPp(emDeltaObj.value) : undefined,
                deltaTone: emDeltaObj?.tone,
                accentStroke:
                  computed.ebitMargin < 0 ? 'var(--semantic-negative)' : 'var(--accent-primary)',
                row: 2,
                xCenter: leafCenter(2),
                yTop: row2Y,
                width: leafW,
                height: nodeH,
              },
            );
            void wRow2;
          }

          const nodeById = (id: string) => nodes.find((n) => n.id === id);

          const drawConnector = (parentId: string, childIds: string[], opLabel: string) => {
            const p = nodeById(parentId);
            if (!p) return null;
            const children = childIds
              .map((cid) => nodeById(cid))
              .filter((c): c is TreeNodeData => c !== undefined);
            if (children.length === 0) return null;

            const pBottom = p.yTop + p.height;
            const cTop = children[0]!.yTop;
            const midY = (pBottom + cTop) / 2;
            const minX = Math.min(...children.map((c) => c.xCenter));
            const maxX = Math.max(...children.map((c) => c.xCenter));

            return (
              <g key={`conn-${parentId}`} pointerEvents="none">
                <line
                  x1={p.xCenter}
                  x2={p.xCenter}
                  y1={pBottom}
                  y2={midY}
                  stroke="var(--border-strong)"
                  strokeWidth={1.1}
                />
                <line
                  x1={minX}
                  x2={maxX}
                  y1={midY}
                  y2={midY}
                  stroke="var(--border-strong)"
                  strokeWidth={1.1}
                />
                {children.map((c) => (
                  <line
                    key={`drop-${c.id}`}
                    x1={c.xCenter}
                    x2={c.xCenter}
                    y1={midY}
                    y2={cTop}
                    stroke="var(--border-strong)"
                    strokeWidth={1.1}
                  />
                ))}
                <text
                  x={(minX + maxX) / 2}
                  y={midY - 3}
                  textAnchor="middle"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  {opLabel}
                </text>
              </g>
            );
          };

          // Build waterfall data: [Baseline, ...factors, Current]
          interface WfBar {
            id: string;
            label: string;
            subLabel: string;
            start: number;
            end: number;
            value: number;
            kind: 'baseline' | 'factor' | 'current';
            fill: string;
          }

          const wfBars: WfBar[] = [
            {
              id: 'baseline',
              label: isCompact ? 'Base' : computed.caseStudy.baselineLabel.split(' ')[0]!,
              subLabel: 'Base',
              start: 0,
              end: computed.baseline.roe,
              value: computed.baseline.roe,
              kind: 'baseline',
              fill: 'var(--border-strong)',
            },
            ...computed.attributionFactors.map((f) => ({
              id: f.key,
              label: f.shortLabel,
              subLabel: formatDeltaPp(f.contribution),
              start: f.startRoe,
              end: f.endRoe,
              value: f.contribution,
              kind: 'factor' as const,
              fill:
                Math.abs(f.contribution) < 1e-6
                  ? 'var(--border-strong)'
                  : f.contribution > 0
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)',
            })),
            {
              id: 'current',
              label: isCompact ? 'Curr' : computed.caseStudy.currentLabel.split(' ')[0]!,
              subLabel: 'Curr',
              start: 0,
              end: computed.roe,
              value: computed.roe,
              kind: 'current',
              fill: computed.roe < 0 ? 'var(--semantic-negative)' : 'var(--accent-primary)',
            },
          ];

          const allWfY = [0];
          for (const b of wfBars) {
            allWfY.push(b.start, b.end);
          }
          const rawMinY = Math.min(...allWfY);
          const rawMaxY = Math.max(...allWfY);
          const ySpan = Math.max(0.05, rawMaxY - rawMinY);
          const yPad = ySpan * 0.18;

          const xBand = scaleBand<string>({
            domain: wfBars.map((b) => b.id),
            range: [0, innerWidth],
            padding: 0.24,
          });
          const yWf = scaleLinear<number>({
            domain: [rawMinY - (rawMinY < 0 ? yPad : 0.01), rawMaxY + yPad],
            range: [wfHeight, 0],
            nice: true,
          });

          const yZeroWf = yWf(0);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* ===== TOP PANEL: DUPONT HIERARCHY TREE ===== */}
              {drawConnector('roe', ['roa', 'lev'], 'ROA × Lev')}
              {showRow1 && !showRow2 && drawConnector('roa', ['npm', 'tat'], 'NPM × TAT')}
              {showRow2 &&
                drawConnector('roa', ['tb', 'ib', 'em', 'tat'], 'TB × IB × EM × TAT')}

              {nodes.map((node) => {
                const xLeft = Math.max(
                  0,
                  Math.min(innerWidth - node.width, node.xCenter - node.width / 2),
                );
                const showDelta = !isCompact && node.deltaText !== undefined;
                const deltaFill =
                  node.deltaTone === 'positive'
                    ? 'var(--semantic-positive)'
                    : node.deltaTone === 'negative'
                      ? 'var(--semantic-negative)'
                      : 'var(--text-muted)';

                return (
                  <g key={node.id}>
                    <rect
                      x={xLeft}
                      y={node.yTop}
                      width={node.width}
                      height={node.height}
                      rx={6}
                      ry={6}
                      fill="var(--bg-surface)"
                      stroke={node.accentStroke}
                      strokeWidth={node.row === 0 ? 1.8 : 1.2}
                    />
                    <text
                      x={xLeft + node.width / 2}
                      y={node.yTop + (showDelta ? 13 : 16)}
                      textAnchor="middle"
                      fontSize={isCompact ? 9.5 : 10.5}
                      fontFamily="var(--font-sans)"
                      fontWeight={600}
                      fill="var(--text-secondary)"
                    >
                      {node.label}
                    </text>
                    <text
                      x={xLeft + node.width / 2}
                      y={node.yTop + (showDelta ? 29 : 33)}
                      textAnchor="middle"
                      fontSize={isCompact ? 11.5 : 13}
                      fontFamily="var(--font-mono)"
                      fontWeight={600}
                      fill="var(--text-primary)"
                    >
                      {node.valueText}
                    </text>
                    {showDelta && (
                      <text
                        x={xLeft + node.width / 2}
                        y={node.yTop + 42}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontFamily="var(--font-mono)"
                        fill={deltaFill}
                      >
                        {node.deltaText}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Small section divider & waterfall title */}
              <line
                x1={0}
                x2={innerWidth}
                y1={treeHeight + 16}
                y2={treeHeight + 16}
                stroke="var(--border-hairline)"
                strokeWidth={1}
              />
              <text
                x={0}
                y={treeHeight + 31}
                fontSize={11}
                fontFamily="var(--font-sans)"
                fontWeight={600}
                fill="var(--text-secondary)"
              >
                ROE variance attribution ({computed.caseStudy.baselineLabel} →{' '}
                {computed.caseStudy.currentLabel})
              </text>
              {!isCompact && computed.depth > computed.attributionDepth && (
                <text
                  x={innerWidth}
                  y={treeHeight + 31}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  Baseline reported at 3-step depth (NPM, TAT, Lev)
                </text>
              )}

              {/* ===== BOTTOM PANEL: FACTOR ATTRIBUTION WATERFALL ===== */}
              <Group top={wfTop}>
                <GridRows
                  scale={yWf}
                  width={innerWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Zero ROE reference line */}
                {yZeroWf >= 0 && yZeroWf <= wfHeight && (
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={yZeroWf}
                    y2={yZeroWf}
                    stroke="var(--border-strong)"
                    strokeWidth={1.1}
                  />
                )}

                {/* Connector lines between consecutive waterfall bars */}
                {wfBars.slice(0, -1).map((bar, idx) => {
                  const next = wfBars[idx + 1]!;
                  const x1 = (xBand(bar.id) ?? 0) + xBand.bandwidth();
                  const x2 = xBand(next.id) ?? 0;
                  const yConn = yWf(bar.end);
                  return (
                    <line
                      key={`wf-conn-${bar.id}`}
                      x1={x1}
                      x2={x2}
                      y1={yConn}
                      y2={yConn}
                      stroke="var(--border-strong)"
                      strokeWidth={1}
                      strokeDasharray="2,2"
                    />
                  );
                })}

                {/* Bars */}
                {wfBars.map((bar) => {
                  const bx = xBand(bar.id) ?? 0;
                  const bw = xBand.bandwidth();
                  const yTopBar = Math.min(yWf(bar.start), yWf(bar.end));
                  const barH = Math.max(2, Math.abs(yWf(bar.end) - yWf(bar.start)));
                  const isPositiveDir =
                    bar.kind === 'factor' ? bar.value >= 0 : bar.end >= 0;
                  const labelY = isPositiveDir
                    ? Math.max(10, yTopBar - 5)
                    : Math.min(wfHeight - 4, yTopBar + barH + 12);
                  const valLabel =
                    bar.kind === 'factor'
                      ? `${bar.value > 0 ? '+' : ''}${(bar.value * 100).toFixed(2)}`
                      : `${(bar.end * 100).toFixed(2)}%`;

                  return (
                    <g key={bar.id}>
                      <rect
                        x={bx}
                        y={yTopBar}
                        width={bw}
                        height={barH}
                        rx={3}
                        ry={3}
                        fill={bar.fill}
                        fillOpacity={bar.kind === 'baseline' ? 0.55 : 0.88}
                      />
                      <text
                        x={bx + bw / 2}
                        y={labelY}
                        textAnchor="middle"
                        fontSize={isCompact ? 9 : 10.5}
                        fontFamily="var(--font-mono)"
                        fontWeight={bar.kind !== 'factor' ? 600 : 400}
                        fill={
                          bar.kind === 'factor'
                            ? bar.value > 1e-6
                              ? 'var(--semantic-positive)'
                              : bar.value < -1e-6
                                ? 'var(--semantic-negative)'
                                : 'var(--text-muted)'
                            : 'var(--text-primary)'
                        }
                      >
                        {valLabel}
                      </text>
                    </g>
                  );
                })}

                <AxisLeft
                  scale={yWf}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                  label="ROE (%)"
                  labelOffset={42}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11.5,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />

                <AxisBottom
                  top={wfHeight}
                  scale={xBand}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(id) => wfBars.find((b) => b.id === String(id))?.label ?? String(id)}
                  tickLabelProps={() => ({
                    fill: 'var(--text-secondary)',
                    fontSize: isCompact ? 9.5 : 11,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend matching exact stroke/fill styles */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Active ROE / EBIT margin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
            Positive driver (pp)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]" />
            Negative driver / loss
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--border-strong)]/60" />
            Baseline ROE
          </span>
        </div>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Factor color key:{' '}
          {computed.attributionFactors.map((f, i) => (
            <React.Fragment key={f.key}>
              {i > 0 && ' · '}
              <span style={{ color: roleColor(f.colorRole) }}>{f.shortLabel}</span>
            </React.Fragment>
          ))}
        </span>
      </div>
    </div>
  );
}
