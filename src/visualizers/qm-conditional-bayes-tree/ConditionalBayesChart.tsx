'use client';

import React from 'react';
import { Group } from '@visx/group';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  BayesStateRow,
  ConditionalBayesParams,
  ConditionalBayesResult,
} from '@/math/quant/conditional-bayes';

const ROLE_COLOR: Record<BayesStateRow['colorRole'], string> = {
  accent: 'var(--accent-primary)',
  'series-b': 'var(--series-secondary)',
  'series-a': 'var(--semantic-positive)',
};

function buildRibbonPath(
  x0: number,
  y0Top: number,
  y0Bot: number,
  x1: number,
  y1Top: number,
  y1Bot: number,
): string {
  const cx = (x0 + x1) / 2;
  return [
    `M ${x0} ${y0Top}`,
    `C ${cx} ${y0Top}, ${cx} ${y1Top}, ${x1} ${y1Top}`,
    `L ${x1} ${y1Bot}`,
    `C ${cx} ${y1Bot}, ${cx} ${y0Bot}, ${x0} ${y0Bot}`,
    'Z',
  ].join(' ');
}

function BayesFlowSvg({
  computed,
  innerWidth,
  innerHeight,
  isCompact,
}: {
  computed: ConditionalBayesResult;
  innerWidth: number;
  innerHeight: number;
  isCompact: boolean;
}) {
  const { bayes } = computed;
  const colW = isCompact ? 34 : 52;
  const headerY = 18;
  const plotTop = 42;
  const plotH = Math.max(140, innerHeight - plotTop - 28);
  const gap = isCompact ? 8 : 10;
  const usableH = plotH - gap * 2;

  const col1X = 0;
  const col2X = Math.round((innerWidth - colW) / 2);
  const col3X = innerWidth - colW;

  // Column 1: Prior heights (sum = 1 -> fills usableH)
  let priorCursor = plotTop;
  const priorRects = bayes.states.map((s) => {
    const h = Math.max(2, s.prior * usableH);
    const rect = { state: s, y: priorCursor, h };
    priorCursor += h + gap;
    return rect;
  });

  // Column 2: Joint heights (share same scale as Prior so contraction equals likelihood P(S|Ai))
  // Inside each state band, align the joint portion cleanly to the bottom/center with dashed complement above.
  const jointRects = priorRects.map(({ state, y, h }) => {
    const jointH = Math.max(bayes.isZeroLikelihood ? 0 : 1, state.joint * usableH);
    const jointY = y + (h - jointH);
    return {
      state,
      bandY: y,
      bandH: h,
      jointY,
      jointH,
    };
  });

  // Column 3: Posterior heights (renormalized to sum = 1 -> fills usableH)
  let postCursor = plotTop;
  const postRects = bayes.states.map((s) => {
    const h = bayes.isZeroLikelihood ? 0 : Math.max(2, s.posterior * usableH);
    const rect = { state: s, y: postCursor, h };
    postCursor += h + gap;
    return rect;
  });

  return (
    <g>
      {/* Column headers */}
      <text
        x={col1X + colW / 2}
        y={headerY}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize={12}
        fontFamily="var(--font-sans)"
        fontWeight={600}
      >
        Prior P(Aᵢ)
      </text>
      <text
        x={col2X + colW / 2}
        y={headerY}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize={12}
        fontFamily="var(--font-sans)"
        fontWeight={600}
      >
        Joint P(Aᵢ ∩ S)
      </text>
      <text
        x={col3X + colW / 2}
        y={headerY}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize={12}
        fontFamily="var(--font-sans)"
        fontWeight={600}
      >
        Posterior P(Aᵢ | S)
      </text>

      {/* Ribbons: Prior -> Joint */}
      {priorRects.map((pr, idx) => {
        const jr = jointRects[idx]!;
        const color = ROLE_COLOR[pr.state.colorRole];
        return (
          <g key={`r1-${pr.state.id}`}>
            {/* Subtle discarded complement flow */}
            <path
              d={buildRibbonPath(
                col1X + colW,
                pr.y,
                pr.y + pr.h - jr.jointH,
                col2X,
                jr.bandY,
                jr.jointY,
              )}
              fill="var(--border-hairline)"
              fillOpacity={0.35}
            />
            {/* Surviving joint signal flow */}
            <path
              d={buildRibbonPath(
                col1X + colW,
                pr.y + pr.h - jr.jointH,
                pr.y + pr.h,
                col2X,
                jr.jointY,
                jr.jointY + jr.jointH,
              )}
              fill={color}
              fillOpacity={0.22}
            />
          </g>
        );
      })}

      {/* Ribbons: Joint -> Posterior */}
      {!bayes.isZeroLikelihood &&
        jointRects.map((jr, idx) => {
          const po = postRects[idx]!;
          const color = ROLE_COLOR[jr.state.colorRole];
          return (
            <path
              key={`r2-${jr.state.id}`}
              d={buildRibbonPath(
                col2X + colW,
                jr.jointY,
                jr.jointY + jr.jointH,
                col3X,
                po.y,
                po.y + po.h,
              )}
              fill={color}
              fillOpacity={0.26}
            />
          );
        })}

      {/* Column 1 bars + labels */}
      {priorRects.map(({ state, y, h }) => {
        const color = ROLE_COLOR[state.colorRole];
        const midY = y + h / 2;
        return (
          <g key={`p-${state.id}`}>
            <rect
              x={col1X}
              y={y}
              width={colW}
              height={h}
              rx={3}
              fill={color}
              fillOpacity={0.85}
            />
            {!isCompact && (
              <>
                <text
                  x={col1X - 10}
                  y={midY - 5}
                  textAnchor="end"
                  fill="var(--text-primary)"
                  fontSize={11}
                  fontFamily="var(--font-sans)"
                  fontWeight={500}
                >
                  {state.label}
                </text>
                <text
                  x={col1X - 10}
                  y={midY + 9}
                  textAnchor="end"
                  fill="var(--text-muted)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  {(state.prior * 100).toFixed(1)}%
                </text>
              </>
            )}
          </g>
        );
      })}

      {/* Column 2 bars (dashed complement outline + solid joint fill) */}
      {jointRects.map(({ state, bandY, bandH, jointY, jointH }) => {
        const color = ROLE_COLOR[state.colorRole];
        const midY = bandY + bandH / 2;
        return (
          <g key={`j-${state.id}`}>
            <rect
              x={col2X}
              y={bandY}
              width={colW}
              height={bandH}
              rx={3}
              fill="var(--bg-raised)"
              fillOpacity={0.5}
              stroke="var(--border-strong)"
              strokeDasharray="3,2"
              strokeWidth={1}
            />
            {jointH > 0 && (
              <rect
                x={col2X}
                y={jointY}
                width={colW}
                height={jointH}
                rx={2}
                fill={color}
                fillOpacity={0.9}
              />
            )}
            <text
              x={col2X + colW / 2}
              y={midY + 4}
              textAnchor="middle"
              fill={jointH > 22 ? 'var(--accent-on-primary)' : 'var(--text-secondary)'}
              fontSize={10}
              fontFamily="var(--font-mono)"
              fontWeight={500}
            >
              {(state.joint * 100).toFixed(1)}%
            </text>
          </g>
        );
      })}

      {/* Column 3 bars + labels */}
      {postRects.map(({ state, y, h }) => {
        const color = ROLE_COLOR[state.colorRole];
        const midY = y + h / 2;
        const shiftPp = state.shift * 100;
        const shiftText = `${shiftPp >= 0 ? '+' : ''}${shiftPp.toFixed(1)} pp`;
        return (
          <g key={`po-${state.id}`}>
            <rect
              x={col3X}
              y={y}
              width={colW}
              height={h}
              rx={3}
              fill={color}
              fillOpacity={bayes.isZeroLikelihood ? 0.15 : 0.92}
            />
            {!isCompact && (
              <>
                <text
                  x={col3X + colW + 10}
                  y={midY - 5}
                  textAnchor="start"
                  fill="var(--text-primary)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                >
                  {(state.posterior * 100).toFixed(2)}%
                </text>
                <text
                  x={col3X + colW + 10}
                  y={midY + 9}
                  textAnchor="start"
                  fill={shiftPp >= 0 ? 'var(--semantic-positive)' : 'var(--text-muted)'}
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                >
                  {shiftText} ({state.bayesFactor.toFixed(2)}×)
                </text>
              </>
            )}
          </g>
        );
      })}

      {/* Footer note */}
      <text
        x={innerWidth / 2}
        y={innerHeight - 6}
        textAnchor="middle"
        fill="var(--text-muted)"
        fontSize={11}
        fontFamily="var(--font-mono)"
      >
        {bayes.isZeroLikelihood
          ? 'P(S) = 0 — no evidence mass survives the likelihood gates'
          : `Total probability P(S) = ${(bayes.totalProbB * 100).toFixed(2)}%  ·  Complement P(Sᶜ) = ${(bayes.totalProbNotB * 100).toFixed(2)}%`}
      </text>
    </g>
  );
}

function BinomialTreeSvg({
  computed,
  innerWidth,
  innerHeight,
  isCompact,
  onSelectNode,
}: {
  computed: ConditionalBayesResult;
  innerWidth: number;
  innerHeight: number;
  isCompact: boolean;
  onSelectNode: (nodeId: number) => void;
}) {
  const { tree } = computed;
  const cols = 4;
  const colSpacing = innerWidth / (cols - 1);
  const topPad = 40;
  const botPad = 40;
  const usableH = Math.max(160, innerHeight - topPad - botPad);
  const maxRows = 4; // t=3 has 4 nodes
  const rowStep = usableH / (maxRows - 1);

  const nodePos = new Map<number, { x: number; y: number }>();
  for (const node of tree.nodes) {
    const x = node.t * colSpacing;
    const span = (node.t * rowStep) / 1;
    const downIndex = node.t - node.upCount;
    const y = topPad + (usableH - span) / 2 + downIndex * rowStep;
    nodePos.set(node.id, { x, y });
  }

  const nodeMap = new Map(tree.nodes.map((n) => [n.id, n]));
  const boxW = isCompact ? 56 : 74;
  const boxH = isCompact ? 34 : 38;

  return (
    <g>
      {/* Period column headers */}
      {[0, 1, 2, 3].map((t) => (
        <text
          key={`hdr-${t}`}
          x={t * colSpacing}
          y={14}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize={11}
          fontFamily="var(--font-mono)"
        >
          t = {t}
        </text>
      ))}

      {/* Edges */}
      {tree.edges.map((edge) => {
        const from = nodePos.get(edge.fromId)!;
        const to = nodePos.get(edge.toId)!;
        const midX = (from.x + to.x) / 2;
        const midY = (from.y + to.y) / 2;
        const color =
          edge.direction === 'up' ? 'var(--semantic-positive)' : 'var(--series-secondary)';
        return (
          <g
            key={`e-${edge.fromId}-${edge.toId}`}
            style={{
              opacity: edge.isReachable ? 1 : 0.16,
              transition: 'opacity 180ms ease-out',
            }}
          >
            <line
              x1={from.x + boxW / 2 - 4}
              y1={from.y}
              x2={to.x - boxW / 2 + 4}
              y2={to.y}
              stroke={edge.isReachable ? color : 'var(--border-strong)'}
              strokeWidth={edge.isReachable ? 1.8 : 1.1}
            />
            {!isCompact && edge.isReachable && (
              <text
                x={midX}
                y={midY + (edge.direction === 'up' ? -5 : 12)}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize={9.5}
                fontFamily="var(--font-mono)"
              >
                {(edge.prob * 100).toFixed(0)}%
              </text>
            )}
          </g>
        );
      })}

      {/* Nodes */}
      {tree.nodes.map((node) => {
        const pos = nodePos.get(node.id)!;
        const isTerminal = node.t === 3;
        const fill = node.isSelected
          ? 'var(--accent-primary)'
          : node.isReachable
            ? 'var(--bg-surface)'
            : 'var(--bg-raised)';
        const stroke = node.isSelected
          ? 'var(--accent-primary)'
          : node.isReachable
            ? 'var(--border-strong)'
            : 'var(--border-hairline)';
        const primaryText = node.isSelected ? 'var(--accent-on-primary)' : 'var(--text-primary)';
        const subText = node.isSelected ? 'var(--accent-on-primary)' : 'var(--text-muted)';

        return (
          <g
            key={`n-${node.id}`}
            transform={`translate(${pos.x}, ${pos.y})`}
            role={node.isClickable ? 'button' : undefined}
            tabIndex={node.isClickable ? 0 : undefined}
            aria-label={
              node.isClickable
                ? `Condition on ${node.pathLabel}, P${node.t} equals $${node.price.toFixed(0)}`
                : undefined
            }
            onClick={() => {
              if (node.isClickable) onSelectNode(node.id);
            }}
            onKeyDown={(e) => {
              if (node.isClickable && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onSelectNode(node.id);
              }
            }}
            style={{
              cursor: node.isClickable ? 'pointer' : 'default',
              opacity: node.isReachable ? 1 : 0.22,
              transition: 'opacity 180ms ease-out',
            }}
          >
            {node.isSelected && (
              <rect
                x={-boxW / 2 - 4}
                y={-boxH / 2 - 4}
                width={boxW + 8}
                height={boxH + 8}
                rx={10}
                fill="none"
                stroke="var(--accent-primary)"
                strokeOpacity={0.35}
                strokeWidth={2}
              />
            )}
            <rect
              x={-boxW / 2}
              y={-boxH / 2}
              width={boxW}
              height={boxH}
              rx={7}
              fill={fill}
              stroke={stroke}
              strokeWidth={node.isSelected ? 2 : 1.2}
            />
            <text
              x={0}
              y={-3}
              textAnchor="middle"
              fill={primaryText}
              fontSize={isCompact ? 11 : 12}
              fontFamily="var(--font-mono)"
              fontWeight={600}
            >
              ${node.price.toFixed(0)}
            </text>
            <text
              x={0}
              y={11}
              textAnchor="middle"
              fill={subText}
              fontSize={9.5}
              fontFamily="var(--font-mono)"
              fillOpacity={node.isSelected ? 0.9 : 1}
            >
              {isTerminal
                ? node.isReachable
                  ? `P=${(node.condProbFromSelected * 100).toFixed(1)}%`
                  : '—'
                : `E=${node.conditionalExpectation.toFixed(0)}`}
            </text>

            {/* Terminal probability bar */}
            {isTerminal && node.isReachable && !isCompact && (
              <g transform={`translate(${boxW / 2 + 8}, -5)`}>
                <rect
                  x={0}
                  y={0}
                  width={Math.max(2, node.condProbFromSelected * 44)}
                  height={10}
                  rx={2}
                  fill="var(--accent-primary)"
                  fillOpacity={0.7}
                />
              </g>
            )}
          </g>
        );
      })}

      {/* Bottom status caption */}
      <text
        x={innerWidth / 2}
        y={innerHeight - 6}
        textAnchor="middle"
        fill="var(--text-secondary)"
        fontSize={11}
        fontFamily="var(--font-mono)"
      >
        {`Selected ${nodeMap.get(tree.selectedNodeId)?.pathLabel ?? 'Root'} (P${tree.selectedNode.t}=$${tree.selectedNode.price.toFixed(0)})  ·  E[P₃]=$${tree.selectedNode.conditionalExpectation.toFixed(2)}  ·  Var=${tree.selectedNode.conditionalVariance.toFixed(1)}  ·  Click any t=0..2 node`}
      </text>
    </g>
  );
}

export function ConditionalBayesChart({
  computed,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<ConditionalBayesParams, ConditionalBayesResult>) {
  const isTreeMode = computed.viewModeTab === 1;

  return (
    <div>
      <PlotFrame
        title={
          isTreeMode
            ? 'Three-period additive binomial tree with conditional expectation and variance'
            : 'Three-state Bayesian probability updating flow diagram'
        }
        height={height}
        margin={
          isTreeMode
            ? { top: 20, right: 86, bottom: 20, left: 52 }
            : { top: 20, right: 112, bottom: 20, left: 86 }
        }
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => (
          <Group left={margin.left} top={margin.top}>
            {isTreeMode ? (
              <BinomialTreeSvg
                computed={computed}
                innerWidth={innerWidth}
                innerHeight={innerHeight}
                isCompact={isCompact}
                onSelectNode={(nodeId) => onChangeParams({ selectedNode: nodeId })}
              />
            ) : (
              <BayesFlowSvg
                computed={computed}
                innerWidth={innerWidth}
                innerHeight={innerHeight}
                isCompact={isCompact}
              />
            )}
          </Group>
        )}
      </PlotFrame>

      {/* Quiet inline legend */}
      {isTreeMode ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent-primary)]" />
            Selected conditioning node
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2px] w-5 bg-[var(--semantic-positive)]" />
            Up move (p = {(computed.tree.upProb * 100).toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
            Down move (1−p = {(computed.tree.downProb * 100).toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]/70" />
            Terminal probability P(P₃ | node)
          </span>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
            Exceed (A₁)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
            Meet (A₂)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
            Fall short (A₃)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-raised)]" />
            Complement P(Aᵢ ∩ Sᶜ)
          </span>
        </div>
      )}
    </div>
  );
}
