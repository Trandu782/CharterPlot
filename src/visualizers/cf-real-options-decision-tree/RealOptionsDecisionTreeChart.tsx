'use client';

import React, { useState } from 'react';
import { Group } from '@visx/group';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { useRealOptionsNpvGrid } from '@/engine/use-surface-grid';
import type {
  RealOptionsOutput,
  RealOptionsParams,
  TreeBranchRole,
} from '@/math/corporate-finance/real-options-decision-tree';

function fmtSignedCurrency(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toFixed(decimals)}`;
}

function fmtPlainCurrency(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toFixed(decimals)}`;
}

function fmtPct(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(decimals)}%`;
}

function fmtBreakeven(value: number | null, fallbackNpv: number): string {
  if (value !== null && Number.isFinite(value)) {
    return `${(value * 100).toFixed(1)}%`;
  }
  return fallbackNpv >= 0 ? 'always ≥ 0' : 'unreachable';
}

function getRoleColor(role: TreeBranchRole): string {
  switch (role) {
    case 'positive':
      return 'var(--semantic-positive)';
    case 'accent':
      return 'var(--accent-primary)';
    case 'secondary':
      return 'var(--series-secondary)';
    case 'negative':
      return 'var(--semantic-negative)';
    case 'muted':
    default:
      return 'var(--text-muted)';
  }
}

function getToneColor(tone: 'positive' | 'negative' | 'accent' | 'neutral'): string {
  switch (tone) {
    case 'positive':
      return 'var(--semantic-positive)';
    case 'negative':
      return 'var(--semantic-negative)';
    case 'accent':
      return 'var(--accent-primary)';
    case 'neutral':
    default:
      return 'var(--text-muted)';
  }
}

function buildCubicBranch(x0: number, y0: number, x1: number, y1: number): string {
  const dx = (x1 - x0) * 0.48;
  return `M ${x0} ${y0} C ${x0 + dx} ${y0}, ${x1 - dx} ${y1}, ${x1} ${y1}`;
}

function scaleBranchStroke(prob: number): number {
  const clamped = Math.min(1, Math.max(0, prob));
  return 1.4 + clamped * 7.6;
}

export function RealOptionsDecisionTreeChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 420,
}: VisualizerChartProps<RealOptionsParams, RealOptionsOutput>) {
  const [hoveredBranchId, setHoveredBranchId] = useState<string | null>(null);
  const npvGrid = useRealOptionsNpvGrid(
    params,
    computed.npvGrid,
    viewMode === 'heatmap-2d',
    30,
  );

  if (viewMode === 'heatmap-2d') {
    const staticBe = fmtBreakeven(
      computed.breakevenProbWithoutOptions,
      computed.npvWithoutOptions,
    );
    const optionBe = fmtBreakeven(computed.breakevenProbWithOptions, computed.projectNpv);

    return (
      <Heatmap2D
        grid={npvGrid}
        xLabel="Stage-1 primary probability (p_succ)"
        yLabel="Required rate of return (r)"
        formatX={(x) => `${(x * 100).toFixed(0)}%`}
        formatY={(y) => `${(y * 100).toFixed(1)}%`}
        formatValue={(v) => fmtSignedCurrency(v, 2)}
        formatLegendValue={(v) => fmtSignedCurrency(v, 0)}
        xShortLabel="p"
        yShortLabel="r"
        valuePrefix="NPV "
        currentX={computed.probSuccess}
        currentY={computed.discountRate}
        footnote={`At r = ${(computed.discountRate * 100).toFixed(1)}%: breakeven p* shifts from ${staticBe} (static) to ${optionBe} (with options) · Click to move (p, r)`}
        ariaLabel="Project NPV sensitivity heatmap across Stage-1 probability and discount rate"
        onSelectPoint={(x, y) => {
          const snappedP = Math.min(1, Math.max(0, Math.round(x / 0.01) * 0.01));
          const snappedR = Math.min(0.35, Math.max(0, Math.round(y / 0.005) * 0.005));
          onChangeParams({
            probSuccess: Number(snappedP.toFixed(2)),
            discountRate: Number(snappedR.toFixed(3)),
          });
        }}
        height={height}
      />
    );
  }

  const [s1Primary, s1Continue] = computed.stage1Nodes;
  const [leafSuccess, leafAlt, leafSale, leafAbandon] = computed.terminalBranches;
  const maxBridgeAbs = Math.max(
    1,
    ...computed.valueBridge.map((item) => Math.abs(item.value)),
  );
  const hoveredBranch =
    computed.terminalBranches.find((b) => b.id === hoveredBranchId) ?? null;

  return (
    <div className="space-y-3">
      {computed.simplexClamped && (
        <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px] text-[var(--text-secondary)]">
          Conditional probabilities were constrained to the simplex so branch weights remain non-negative and sum strictly to 100%.
        </div>
      )}

      {/* Main two-stage decision tree card */}
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1.5 text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[var(--text-primary)]">
              {computed.presetName}
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-secondary)]">{computed.presetSubtitle}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
            <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-secondary)]">
              Σ Joint p = {(computed.jointProbSum * 100).toFixed(0)}%
            </span>
            <span
              className={`rounded-[4px] border px-2 py-0.5 font-medium ${
                computed.decisionWithOptions === 'accept'
                  ? 'border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)] text-[var(--semantic-positive)]'
                  : 'border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] text-[var(--semantic-negative)]'
              }`}
            >
              {computed.decisionWithOptions === 'accept' ? 'Accept' : 'Reject'} (
              {fmtSignedCurrency(computed.projectNpv, 2)})
            </span>
          </div>
        </div>

        <PlotFrame
          title="Two-stage real options decision tree from t=0 outlay through t=1 primary outcomes to t=2 embedded options"
          height={height <= 260 ? Math.max(195, height - 16) : Math.max(330, height - 48)}
          minHeight={195}
          margin={{ top: 26, right: 16, bottom: 18, left: 16 }}
        >
          {({ innerWidth, innerHeight, margin, isCompact }) => {
            const nodeW = isCompact
              ? Math.max(94, Math.min(116, innerWidth * 0.27))
              : Math.max(134, Math.min(168, innerWidth * 0.24));
            const rootW = isCompact ? Math.max(84, nodeW * 0.9) : Math.max(122, nodeW * 0.88);
            const nodeH = isCompact ? 50 : 54;
            const stage2NodeH = isCompact ? 46 : 50;

            const col0X = 0;
            const col2X = Math.max(col0X + rootW + 76, innerWidth - nodeW);
            const col1X = Math.round((col0X + rootW + col2X - nodeW) / 2);

            const rootY = innerHeight * 0.5;
            const s1PrimaryY = innerHeight * 0.21;
            const s1ContinueY = innerHeight * 0.68;

            const s2TopY = Math.max(stage2NodeH / 2 + 8, innerHeight * 0.43);
            const s2MidY = innerHeight * 0.68;
            const s2BotY = Math.min(innerHeight - stage2NodeH / 2 - 4, innerHeight * 0.91);

            const s2Targets = [
              { branch: leafAlt, y: s2TopY },
              { branch: leafSale, y: s2MidY },
              { branch: leafAbandon, y: s2BotY },
            ];

            const rootRightX = col0X + rootW;
            const col1LeftX = col1X;
            const col1RightX = col1X + nodeW;
            const col2LeftX = col2X;

            const isPrimaryHighlighted =
              hoveredBranchId === null || hoveredBranchId === 's1-success';
            const isContinueHighlighted =
              hoveredBranchId === null || hoveredBranchId !== 's1-success';

            const renderBadge = (
              cx: number,
              cy: number,
              text: string,
              color: string,
              opacity: number,
            ) => {
              const badgeW = Math.max(54, text.length * 6.3 + 12);
              const badgeH = 18;
              return (
                <g opacity={opacity}>
                  <rect
                    x={cx - badgeW / 2}
                    y={cy - badgeH / 2}
                    width={badgeW}
                    height={badgeH}
                    rx={4}
                    fill="var(--bg-surface)"
                    stroke={color}
                    strokeOpacity={0.55}
                    strokeWidth={1}
                  />
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                  >
                    {text}
                  </text>
                </g>
              );
            };

            return (
              <Group left={margin.left} top={margin.top}>
                {/* Stage horizon column headers & vertical guides */}
                {[
                  {
                    x: col0X + rootW / 2,
                    label: isCompact ? 't = 0' : 't = 0 · Outlay',
                  },
                  {
                    x: col1X + nodeW / 2,
                    label: isCompact ? 't = 1' : 't = 1 · Primary stage',
                  },
                  {
                    x: col2X + nodeW / 2,
                    label: isCompact ? 't = 2' : 't = 2 · Embedded options',
                  },
                ].map((col) => (
                  <g key={col.label}>
                    <line
                      x1={col.x}
                      y1={0}
                      x2={col.x}
                      y2={innerHeight}
                      stroke="var(--border-hairline)"
                      strokeDasharray="3,4"
                      strokeWidth={1}
                    />
                    <text
                      x={col.x}
                      y={-10}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize={11}
                      fontFamily="var(--font-sans)"
                    >
                      {col.label}
                    </text>
                  </g>
                ))}

                {/* Branch: t=0 -> Stage 1 Primary */}
                <path
                  d={buildCubicBranch(rootRightX, rootY, col1LeftX, s1PrimaryY)}
                  fill="none"
                  stroke={getRoleColor(s1Primary.role)}
                  strokeWidth={scaleBranchStroke(s1Primary.prob)}
                  strokeOpacity={isPrimaryHighlighted ? 0.72 : 0.2}
                  strokeLinecap="round"
                  onMouseEnter={() => setHoveredBranchId('s1-success')}
                  onMouseLeave={() => setHoveredBranchId(null)}
                />
                {renderBadge(
                  (rootRightX + col1LeftX) / 2,
                  (rootY + s1PrimaryY) / 2 - 6,
                  isCompact
                    ? fmtPct(s1Primary.prob)
                    : `p = ${fmtPct(s1Primary.prob)}`,
                  getRoleColor(s1Primary.role),
                  isPrimaryHighlighted ? 1 : 0.35,
                )}

                {/* Branch: t=0 -> Stage 1 Continuation */}
                <path
                  d={buildCubicBranch(rootRightX, rootY, col1LeftX, s1ContinueY)}
                  fill="none"
                  stroke={getRoleColor(s1Continue.role)}
                  strokeWidth={scaleBranchStroke(s1Continue.prob)}
                  strokeOpacity={isContinueHighlighted ? 0.68 : 0.2}
                  strokeLinecap="round"
                />
                {renderBadge(
                  (rootRightX + col1LeftX) / 2,
                  (rootY + s1ContinueY) / 2 + 8,
                  isCompact
                    ? fmtPct(s1Continue.prob)
                    : `1−p = ${fmtPct(s1Continue.prob)}`,
                  getRoleColor(s1Continue.role),
                  isContinueHighlighted ? 1 : 0.35,
                )}

                {/* Branches: Stage 1 Continuation -> Stage 2 Option Outcomes */}
                {s2Targets.map(({ branch, y }, idx) => {
                  const isActive =
                    hoveredBranchId === null || hoveredBranchId === branch.id;
                  const roleColor = getRoleColor(branch.role);
                  const midX = col1RightX + (col2LeftX - col1RightX) * 0.52;
                  const midY =
                    idx === 0
                      ? (s1ContinueY + y) / 2 - 8
                      : idx === 2
                        ? (s1ContinueY + y) / 2 + 10
                        : y - 10;

                  return (
                    <g
                      key={branch.id}
                      onMouseEnter={() => setHoveredBranchId(branch.id)}
                      onMouseLeave={() => setHoveredBranchId(null)}
                    >
                      <path
                        d={buildCubicBranch(col1RightX, s1ContinueY, col2LeftX, y)}
                        fill="none"
                        stroke={roleColor}
                        strokeWidth={scaleBranchStroke(branch.jointProb)}
                        strokeOpacity={isActive ? 0.78 : 0.18}
                        strokeLinecap="round"
                      />
                      {renderBadge(
                        midX,
                        midY,
                        isCompact
                          ? fmtPct(branch.jointProb, 0)
                          : `${fmtPct(branch.conditionalProb)} · J ${fmtPct(branch.jointProb, 0)}`,
                        roleColor,
                        isActive ? 1 : 0.3,
                      )}
                    </g>
                  );
                })}

                {/* Node: t=0 Root Outlay */}
                <g>
                  <rect
                    x={col0X}
                    y={rootY - nodeH / 2}
                    width={rootW}
                    height={nodeH + (computed.optionCost > 0 ? 14 : 0)}
                    rx={8}
                    fill="var(--bg-surface)"
                    stroke="var(--border-strong)"
                    strokeWidth={1.4}
                  />
                  <text
                    x={col0X + 10}
                    y={rootY - nodeH / 2 + 18}
                    fill="var(--text-secondary)"
                    fontSize={11}
                    fontFamily="var(--font-sans)"
                    fontWeight={500}
                  >
                    {isCompact ? 'Outlay' : 'Initial outlay'}
                  </text>
                  <text
                    x={col0X + 10}
                    y={rootY - nodeH / 2 + 37}
                    fill="var(--text-primary)"
                    fontSize={13}
                    fontFamily="var(--font-mono)"
                    fontWeight={600}
                  >
                    {fmtPlainCurrency(computed.initialOutlay, 0)}
                  </text>
                  {computed.optionCost > 0 && (
                    <text
                      x={col0X + 10}
                      y={rootY - nodeH / 2 + 54}
                      fill="var(--semantic-negative)"
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                    >
                      Opt cost -{fmtPlainCurrency(computed.optionCost, 0)}
                    </text>
                  )}
                </g>

                {/* Node: Stage 1 Primary (Terminal) */}
                <g
                  opacity={isPrimaryHighlighted ? 1 : 0.35}
                  onMouseEnter={() => setHoveredBranchId('s1-success')}
                  onMouseLeave={() => setHoveredBranchId(null)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={col1X}
                    y={s1PrimaryY - nodeH / 2}
                    width={nodeW}
                    height={nodeH}
                    rx={8}
                    fill="var(--bg-surface)"
                    stroke={getRoleColor(leafSuccess.role)}
                    strokeWidth={hoveredBranchId === 's1-success' ? 2 : 1.4}
                  />
                  <text
                    x={col1X + 10}
                    y={s1PrimaryY - nodeH / 2 + 17}
                    fill="var(--text-primary)"
                    fontSize={11}
                    fontFamily="var(--font-sans)"
                    fontWeight={500}
                  >
                    {isCompact ? 'Stage-1 primary' : leafSuccess.label}
                  </text>
                  <text
                    x={col1X + 10}
                    y={s1PrimaryY - nodeH / 2 + 33}
                    fill="var(--text-secondary)"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                  >
                    CF₁ {fmtSignedCurrency(leafSuccess.stage1CashFlow, 0)}
                  </text>
                  <text
                    x={col1X + 10}
                    y={s1PrimaryY - nodeH / 2 + 46}
                    fill="var(--semantic-positive)"
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fontWeight={600}
                  >
                    PV {fmtSignedCurrency(leafSuccess.weightedPv, 2)}
                  </text>
                </g>

                {/* Node: Stage 1 Continuation Decision Node */}
                <g opacity={isContinueHighlighted ? 1 : 0.45}>
                  <rect
                    x={col1X}
                    y={s1ContinueY - nodeH / 2}
                    width={nodeW}
                    height={nodeH}
                    rx={8}
                    fill="var(--bg-surface)"
                    stroke={getRoleColor(s1Continue.role)}
                    strokeWidth={1.4}
                    strokeDasharray="4,2"
                  />
                  <text
                    x={col1X + 10}
                    y={s1ContinueY - nodeH / 2 + 17}
                    fill="var(--text-primary)"
                    fontSize={11}
                    fontFamily="var(--font-sans)"
                    fontWeight={500}
                  >
                    {isCompact ? 'Continue' : s1Continue.label}
                  </text>
                  <text
                    x={col1X + 10}
                    y={s1ContinueY - nodeH / 2 + 33}
                    fill="var(--text-secondary)"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                  >
                    {Math.abs(s1Continue.cashFlow) > 1e-9
                      ? `CF₁ ${fmtSignedCurrency(s1Continue.cashFlow, 0)}`
                      : 'CF₁ $0 · Option node'}
                  </text>
                  <text
                    x={col1X + 10}
                    y={s1ContinueY - nodeH / 2 + 46}
                    fill="var(--accent-primary)"
                    fontSize={10.5}
                    fontFamily="var(--font-mono)"
                    fontWeight={600}
                  >
                    Opt PV {fmtSignedCurrency(computed.optionValue, 2)}
                  </text>
                </g>

                {/* Nodes: Stage 2 Terminal Option Outcomes */}
                {s2Targets.map(({ branch, y }) => {
                  const isActive =
                    hoveredBranchId === null || hoveredBranchId === branch.id;
                  const roleColor = getRoleColor(branch.role);
                  return (
                    <g
                      key={`node-${branch.id}`}
                      opacity={isActive ? 1 : 0.32}
                      onMouseEnter={() => setHoveredBranchId(branch.id)}
                      onMouseLeave={() => setHoveredBranchId(null)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={col2X}
                        y={y - stage2NodeH / 2}
                        width={nodeW}
                        height={stage2NodeH}
                        rx={8}
                        fill="var(--bg-surface)"
                        stroke={roleColor}
                        strokeWidth={hoveredBranchId === branch.id ? 2 : 1.3}
                      />
                      <text
                        x={col2X + 10}
                        y={y - stage2NodeH / 2 + 16}
                        fill="var(--text-primary)"
                        fontSize={11}
                        fontFamily="var(--font-sans)"
                        fontWeight={500}
                      >
                        {isCompact ? branch.label.split(' ')[0] : branch.label}
                      </text>
                      <text
                        x={col2X + 10}
                        y={y - stage2NodeH / 2 + 31}
                        fill="var(--text-secondary)"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                      >
                        CF₂ {fmtSignedCurrency(branch.stage2CashFlow, 0)}
                      </text>
                      <text
                        x={col2X + 10}
                        y={y - stage2NodeH / 2 + 43}
                        fill={
                          branch.weightedPv < 0
                            ? 'var(--semantic-negative)'
                            : roleColor
                        }
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                        fontWeight={600}
                      >
                        PV {fmtSignedCurrency(branch.weightedPv, 2)}
                      </text>
                    </g>
                  );
                })}
              </Group>
            );
          }}
        </PlotFrame>

        {/* Quiet inline legend + active branch readout */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-1.5 pt-2 text-[11px] text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-4 rounded-[2px]"
                style={{ backgroundColor: 'var(--semantic-positive)' }}
              />
              Primary payoff
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-4 rounded-[2px]"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />
              Alt. / upgrade option
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-4 rounded-[2px]"
                style={{ backgroundColor: 'var(--series-secondary)' }}
              />
              Facility sale
            </span>
            <span>Stroke width scales with joint unconditional probability</span>
          </div>
          {hoveredBranch && (
            <span className="font-mono-num text-[var(--text-primary)]">
              {hoveredBranch.label}: joint {fmtPct(hoveredBranch.jointProb, 1)} · path PV{' '}
              {fmtSignedCurrency(hoveredBranch.branchPv, 2)} · weighted{' '}
              {fmtSignedCurrency(hoveredBranch.weightedPv, 2)}
            </span>
          )}
        </div>
      </div>

      {/* Equation (4) Value Bridge Strip */}
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            Real options value bridge (Equation 4)
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Breakeven p*: {fmtBreakeven(computed.breakevenProbWithoutOptions, computed.npvWithoutOptions)}{' '}
            static →{' '}
            {fmtBreakeven(computed.breakevenProbWithOptions, computed.projectNpv)}{' '}
            with options
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {computed.valueBridge.map((step) => {
            const pct = Math.min(100, Math.max(4, (Math.abs(step.value) / maxBridgeAbs) * 100));
            const color = getToneColor(step.tone);
            const prefix =
              step.displaySign === 'minus'
                ? '− '
                : step.displaySign === 'plus'
                  ? '+ '
                  : step.displaySign === 'total'
                    ? '= '
                    : '';
            const formatted =
              step.displaySign === 'minus'
                ? `$${Math.abs(step.value).toFixed(2)}`
                : fmtSignedCurrency(step.value, 2);

            return (
              <div
                key={step.id}
                className={`rounded-[6px] border px-2.5 py-2 ${
                  step.id === 'project-npv'
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <span>{step.label}</span>
                  <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                    {prefix.trim() || 'Base'}
                  </span>
                </div>
                <div
                  className="mt-0.5 font-mono-num text-[15px] font-semibold"
                  style={{ color }}
                >
                  {step.displaySign === 'minus' ? `−${formatted}` : formatted}
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-[3px] bg-[var(--bg-raised)]">
                  <div
                    className="h-full rounded-[3px]"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
