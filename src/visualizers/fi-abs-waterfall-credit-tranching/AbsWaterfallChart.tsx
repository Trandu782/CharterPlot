'use client';

import React from 'react';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
  type CalloutRequest,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  AbsWaterfallAnalytics,
  AbsWaterfallParams,
  TrancheKey,
} from '@/math/fixed-income/abs-waterfall';

const TRANCHE_STROKE: Record<TrancheKey, string> = {
  A: 'var(--accent-primary)',
  B: 'var(--semantic-positive)',
  C: 'var(--series-secondary)',
  D: 'var(--text-secondary)',
};

const TRANCHE_STACK_OPACITY: Record<TrancheKey, number> = {
  A: 0.24,
  B: 0.24,
  C: 0.24,
  D: 0.2,
};

const TRANCHE_SHORT_NAME: Record<TrancheKey, string> = {
  A: 'A · Senior',
  B: 'B · Mezz',
  C: 'C · Junior',
  D: 'D · Equity',
};

function formatCompactMoney(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${Math.round(value).toLocaleString('en-US')}`;
  }
  return value.toFixed(0);
}

export function AbsWaterfallChart({
  computed,
  height = 410,
}: VisualizerChartProps<AbsWaterfallParams, AbsWaterfallAnalytics>) {
  const {
    currency,
    overcollateralization,
    ocUsed,
    ocRemaining,
    totalCollateral,
    clampedLoss,
    tranches,
    recoveryCurve,
    example3Investor,
  } = computed;

  const activeTranches = tranches.filter((t) => t.faceValue > 0);
  const safeMaxCollateral = Math.max(100, totalCollateral);

  return (
    <div>
      <PlotFrame
        title="ABS credit enhancement waterfall and tranche recovery curves"
        height={height}
        margin={{ top: 28, right: 24, bottom: 60, left: 54 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const stackWidth = isCompact
            ? Math.max(66, Math.round(innerWidth * 0.28))
            : Math.min(182, Math.max(118, Math.round(innerWidth * 0.27)));
          const panelGap = isCompact ? 38 : 66;
          const curveLeft = stackWidth + panelGap;
          const curveWidth = Math.max(110, innerWidth - curveLeft);

          // Left panel: vertical capital structure from 0 (bottom) to totalCollateral (top)
          const stackYScale = scaleLinear<number>({
            domain: [0, safeMaxCollateral],
            range: [innerHeight, 0],
          });

          // Right panel: Recovery % (0..1) over Pool Loss (0..totalCollateral)
          const lossXScale = scaleLinear<number>({
            domain: [0, safeMaxCollateral],
            range: [0, curveWidth],
          });
          const recoveryYScale = scaleLinear<number>({
            domain: [0, 1],
            range: [innerHeight, 0],
          });

          const floodY = stackYScale(clampedLoss);
          const lossLineX = lossXScale(clampedLoss);

          // Stack segments bottom-up: OC (optional), D, C, B, A
          interface StackLayer {
            id: string;
            label: string;
            shortLabel: string;
            bottom: number;
            top: number;
            loss: number;
            surviving: number;
            fill: string;
            fillOpacity: number;
            stroke: string;
          }

          const stackLayers: StackLayer[] = [];
          if (overcollateralization > 0) {
            stackLayers.push({
              id: 'OC',
              label: `OC · ${overcollateralization.toFixed(0)}M`,
              shortLabel: 'OC',
              bottom: 0,
              top: overcollateralization,
              loss: ocUsed,
              surviving: ocRemaining,
              fill: 'var(--semantic-positive)',
              fillOpacity: 0.14,
              stroke: 'var(--semantic-positive)',
            });
          }

          for (const t of activeTranches) {
            stackLayers.push({
              id: t.key,
              label: `${t.key} · ${t.faceValue.toFixed(0)}M`,
              shortLabel: t.key,
              bottom: t.attachment,
              top: t.detachment,
              loss: t.loss,
              surviving: t.survivingPrincipal,
              fill: TRANCHE_STROKE[t.key],
              fillOpacity: TRANCHE_STACK_OPACITY[t.key],
              stroke: TRANCHE_STROKE[t.key],
            });
          }

          // Collect callout requests for the right recovery panel (hidden on compact)
          const activePoint = activeTranches.find((t) => t.status === 'impaired') ?? activeTranches[activeTranches.length - 1];
          const calloutRequests: CalloutRequest[] = [];
          const avoidPoints: CalloutPoint[] = [];

          if (!isCompact && activeTranches.length > 0) {
            for (const t of activeTranches) {
              avoidPoints.push({
                x: lossLineX,
                y: recoveryYScale(t.recoveryPct),
              });
            }

            if (activePoint) {
              const targetX = lossLineX;
              const targetY = recoveryYScale(activePoint.recoveryPct);
              calloutRequests.push({
                id: 'active-loss',
                target: { x: targetX, y: targetY },
                lines: [
                  {
                    text: `L = ${clampedLoss.toFixed(0)}M (${(computed.lossPctOfCollateral * 100).toFixed(1)}%)`,
                    fill: 'var(--semantic-negative)',
                  },
                  {
                    text: `${activePoint.key} rec ${(activePoint.recoveryPct * 100).toFixed(1)}% (${activePoint.survivingPrincipal.toFixed(0)}M)`,
                    fill: 'var(--text-primary)',
                  },
                ],
                preferredPlacements:
                  clampedLoss > safeMaxCollateral * 0.65
                    ? ['top-left', 'bottom-left', 'left']
                    : ['top-right', 'bottom-right', 'right'],
                stroke: 'var(--border-strong)',
              });
            }
          }

          const curveSamples: CalloutPoint[] = [];
          for (const t of activeTranches) {
            curveSamples.push(
              { x: lossXScale(t.attachment), y: recoveryYScale(1) },
              { x: lossXScale(t.detachment), y: recoveryYScale(0) },
            );
          }

          const callouts =
            !isCompact && calloutRequests.length > 0
              ? resolveCalloutLayout({
                  requests: calloutRequests,
                  avoidPoints,
                  curveSamples,
                  innerWidth: curveWidth,
                  innerHeight,
                })
              : [];

          const barPadX = isCompact ? 6 : 16;
          const barWidth = Math.max(36, stackWidth - barPadX * 2);

          return (
            <Group left={margin.left} top={margin.top}>
              {/* LEFT PANEL: Capital Structure Loss-Absorption Waterfall */}
              <g>
                <text
                  x={barPadX + barWidth / 2}
                  y={-12}
                  textAnchor="middle"
                  fontSize={isCompact ? 10 : 11}
                  fontFamily="var(--font-sans)"
                  fontWeight={600}
                  fill="var(--text-secondary)"
                >
                  {isCompact ? 'Stack' : 'Loss-absorption stack'}
                </text>

                {/* Base backdrop */}
                <rect
                  x={barPadX}
                  y={0}
                  width={barWidth}
                  height={innerHeight}
                  rx={4}
                  fill="var(--bg-raised)"
                  stroke="var(--border-hairline)"
                />

                {/* Stacked blocks bottom-up */}
                {stackLayers.map((layer) => {
                  const yTop = stackYScale(layer.top);
                  const yBottom = stackYScale(layer.bottom);
                  const blockHeight = Math.max(0, yBottom - yTop);
                  if (blockHeight < 0.5) return null;

                  // Portion absorbed by default loss sits at the bottom of the block
                  const lostTopVal = Math.min(layer.top, layer.bottom + layer.loss);
                  const yLostTop = stackYScale(lostTopVal);
                  const lostHeight = Math.max(0, yBottom - yLostTop);

                  const showFullLabel = blockHeight >= 24;
                  const showCompactLabel = !showFullLabel && blockHeight >= 13;

                  return (
                    <g key={layer.id}>
                      {/* Surviving portion */}
                      <rect
                        x={barPadX}
                        y={yTop}
                        width={barWidth}
                        height={blockHeight}
                        fill={layer.fill}
                        fillOpacity={layer.fillOpacity}
                        stroke={layer.stroke}
                        strokeWidth={1.1}
                      />
                      {/* Absorbed loss portion */}
                      {lostHeight > 0.5 && (
                        <rect
                          x={barPadX + 0.5}
                          y={yLostTop}
                          width={Math.max(0, barWidth - 1)}
                          height={Math.max(0, lostHeight - 0.5)}
                          fill="var(--semantic-negative)"
                          fillOpacity={layer.id === 'OC' ? 0.2 : 0.28}
                        />
                      )}
                      {showFullLabel && (
                        <>
                          <text
                            x={barPadX + barWidth / 2}
                            y={yTop + blockHeight / 2 - (blockHeight >= 38 && !isCompact ? 4 : -4)}
                            textAnchor="middle"
                            fontSize={isCompact ? 9.5 : 11}
                            fontFamily="var(--font-mono)"
                            fontWeight={600}
                            fill="var(--text-primary)"
                          >
                            {isCompact ? layer.shortLabel : layer.label}
                          </text>
                          {blockHeight >= 38 && !isCompact && (
                            <text
                              x={barPadX + barWidth / 2}
                              y={yTop + blockHeight / 2 + 11}
                              textAnchor="middle"
                              fontSize={10}
                              fontFamily="var(--font-mono)"
                              fill={
                                layer.loss > 0.01
                                  ? 'var(--semantic-negative)'
                                  : 'var(--text-muted)'
                              }
                            >
                              {layer.loss > 0.01
                                ? `surv ${layer.surviving.toFixed(0)}M`
                                : 'intact'}
                            </text>
                          )}
                        </>
                      )}
                      {showCompactLabel && (
                        <text
                          x={barPadX + barWidth / 2}
                          y={yTop + blockHeight / 2 + 3.5}
                          textAnchor="middle"
                          fontSize={9}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-primary)"
                        >
                          {layer.shortLabel}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Rising red Default Loss Floodline */}
                <g>
                  <line
                    x1={barPadX - 6}
                    x2={barPadX + barWidth + 6}
                    y1={floodY}
                    y2={floodY}
                    stroke="var(--semantic-negative)"
                    strokeWidth={2.2}
                  />
                  <polygon
                    points={`${barPadX - 6},${floodY - 4} ${barPadX - 1},${floodY} ${barPadX - 6},${floodY + 4}`}
                    fill="var(--semantic-negative)"
                  />
                  {!isCompact && (
                    <text
                      x={barPadX + barWidth + 9}
                      y={Math.min(innerHeight - 3, Math.max(10, floodY + 3.5))}
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fontWeight={600}
                      fill="var(--semantic-negative)"
                    >
                      L {clampedLoss.toFixed(0)}
                    </text>
                  )}
                </g>

                <AxisLeft
                  scale={stackYScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />

                <text
                  x={barPadX + barWidth / 2}
                  y={innerHeight + 24}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  {`${totalCollateral.toFixed(0)}M ${currency}`}
                </text>
                <text
                  x={barPadX + barWidth / 2}
                  y={innerHeight + 42}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontFamily="var(--font-sans)"
                  fill="var(--text-secondary)"
                >
                  {isCompact ? 'Pool' : 'Collateral stack'}
                </text>
              </g>

              {/* RIGHT PANEL: Piecewise-Linear Tranche Recovery % Curves */}
              <Group left={curveLeft}>
                <text
                  x={curveWidth / 2}
                  y={-12}
                  textAnchor="middle"
                  fontSize={isCompact ? 10 : 11}
                  fontFamily="var(--font-sans)"
                  fontWeight={600}
                  fill="var(--text-secondary)"
                >
                  {isCompact ? 'Recovery %' : 'Tranche recovery % vs. pool default loss'}
                </text>

                <GridRows
                  scale={recoveryYScale}
                  width={curveWidth}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />
                <GridColumns
                  scale={lossXScale}
                  height={innerHeight}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2,3"
                  numTicks={isCompact ? 4 : 5}
                />

                {/* Overcollateralization protection band */}
                {overcollateralization > 0 && (
                  <g>
                    <rect
                      x={0}
                      y={0}
                      width={Math.max(0, lossXScale(overcollateralization))}
                      height={innerHeight}
                      fill="var(--semantic-positive)"
                      fillOpacity={0.09}
                    />
                    <line
                      x1={lossXScale(overcollateralization)}
                      x2={lossXScale(overcollateralization)}
                      y1={0}
                      y2={innerHeight}
                      stroke="var(--semantic-positive)"
                      strokeWidth={1}
                      strokeDasharray="3,3"
                    />
                  </g>
                )}

                {/* Tranche recovery curves */}
                {activeTranches.map((t) => (
                  <g key={t.key}>
                    <LinePath
                      data={recoveryCurve}
                      x={(d) => lossXScale(d.loss)}
                      y={(d) => recoveryYScale(d[t.key])}
                      stroke={TRANCHE_STROKE[t.key]}
                      strokeWidth={t.key === 'A' ? 2.6 : t.key === 'D' ? 1.8 : 2.1}
                      strokeDasharray={t.key === 'D' ? '5,4' : undefined}
                    />
                    {/* Attachment kink dot (100% recovery knee) */}
                    {t.attachment > 0 && t.attachment < totalCollateral && (
                      <circle
                        cx={lossXScale(t.attachment)}
                        cy={recoveryYScale(1)}
                        r={3}
                        fill="var(--bg-surface)"
                        stroke={TRANCHE_STROKE[t.key]}
                        strokeWidth={1.6}
                      />
                    )}
                    {/* Detachment kink dot (0% recovery knee) */}
                    {t.detachment > 0 && t.detachment < totalCollateral && (
                      <circle
                        cx={lossXScale(t.detachment)}
                        cy={recoveryYScale(0)}
                        r={3}
                        fill="var(--bg-surface)"
                        stroke={TRANCHE_STROKE[t.key]}
                        strokeWidth={1.6}
                      />
                    )}
                  </g>
                ))}

                {/* Current loss vertical flood cursor */}
                <line
                  x1={lossLineX}
                  x2={lossLineX}
                  y1={0}
                  y2={innerHeight}
                  stroke="var(--semantic-negative)"
                  strokeWidth={1.4}
                  strokeDasharray="4,3"
                />

                {/* Active recovery dots at current loss L */}
                {activeTranches.map((t) => (
                  <circle
                    key={`marker-${t.key}`}
                    cx={lossLineX}
                    cy={recoveryYScale(t.recoveryPct)}
                    r={4.2}
                    fill={TRANCHE_STROKE[t.key]}
                    stroke="var(--bg-surface)"
                    strokeWidth={1.5}
                  />
                ))}

                {!isCompact && callouts.length > 0 && <ChartCalloutLayer callouts={callouts} />}

                <AxisLeft
                  scale={recoveryYScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Math.round(Number(v) * 100)}%`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'end',
                    dy: '0.33em',
                  })}
                />

                <AxisBottom
                  top={innerHeight}
                  scale={lossXScale}
                  numTicks={isCompact ? 4 : 5}
                  stroke="var(--border-strong)"
                  tickStroke="var(--border-strong)"
                  tickFormat={(v) => `${Number(v).toFixed(0)}`}
                  tickLabelProps={() => ({
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                    textAnchor: 'middle',
                  })}
                  label={`Pool default loss L (${currency} millions)`}
                  labelOffset={28}
                  labelProps={{
                    fill: 'var(--text-secondary)',
                    fontSize: 11.5,
                    fontFamily: 'var(--font-sans)',
                    textAnchor: 'middle',
                  }}
                />
              </Group>
            </Group>
          );
        }}
      </PlotFrame>

      {/* Quiet inline legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          Tranche A (senior)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--semantic-positive)]" />
          Tranche B (mezzanine)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--series-secondary)]" />
          Tranche C (junior)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--text-secondary)]" />
          Tranche D (equity)
        </span>
        {overcollateralization > 0 && (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-3 rounded-[2px] border border-[var(--semantic-positive)]/40 bg-[var(--semantic-positive)]/15" />
            OC cushion
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 bg-[var(--semantic-negative)]" />
          Default loss floodline
        </span>
      </div>

      {/* Quiet tranche status & Example 3 interest readout strip */}
      <div className="mt-4 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 text-[var(--text-muted)]">
                <th className="px-3 py-2 font-medium">Layer</th>
                <th className="px-3 py-2 text-right font-medium">Face ({currency}M)</th>
                <th className="px-3 py-2 text-right font-medium">Attach A_k</th>
                <th className="px-3 py-2 text-right font-medium">Subord.</th>
                <th className="px-3 py-2 text-right font-medium">Loss</th>
                <th className="px-3 py-2 text-right font-medium">Surviving</th>
                <th className="px-3 py-2 text-right font-medium">Recovery</th>
                <th className="px-3 py-2 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] font-mono tabular-nums">
              {[...activeTranches].reverse().map((t) => {
                const statusClass =
                  t.status === 'wiped'
                    ? 'text-[var(--semantic-negative)]'
                    : t.status === 'impaired'
                      ? 'text-[var(--series-secondary)]'
                      : 'text-[var(--semantic-positive)]';
                const statusLabel =
                  t.status === 'wiped'
                    ? 'Wiped'
                    : t.status === 'impaired'
                      ? 'Impaired'
                      : 'Intact';
                return (
                  <tr key={t.key} className="text-[var(--text-primary)]">
                    <td className="px-3 py-1.5 font-sans font-medium">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: TRANCHE_STROKE[t.key] }}
                        />
                        {TRANCHE_SHORT_NAME[t.key]}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 text-right">{t.faceValue.toFixed(0)}</td>
                    <td className="px-3 py-1.5 text-right text-[var(--text-secondary)]">
                      {t.attachment.toFixed(0)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-[var(--text-secondary)]">
                      {(t.subordinationPctOfNotes * 100).toFixed(1)}%
                    </td>
                    <td
                      className={`px-3 py-1.5 text-right ${t.loss > 0 ? 'text-[var(--semantic-negative)]' : 'text-[var(--text-muted)]'}`}
                    >
                      {t.loss > 0 ? `-${t.loss.toFixed(0)}` : '0'}
                    </td>
                    <td className="px-3 py-1.5 text-right">{t.survivingPrincipal.toFixed(0)}</td>
                    <td className="px-3 py-1.5 text-right">{(t.recoveryPct * 100).toFixed(1)}%</td>
                    <td className={`px-3 py-1.5 text-right font-sans font-medium ${statusClass}`}>
                      {statusLabel}
                    </td>
                  </tr>
                );
              })}
              {overcollateralization > 0 && (
                <tr className="text-[var(--text-secondary)]">
                  <td className="px-3 py-1.5 font-sans font-medium text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: 'var(--semantic-positive)' }}
                      />
                      OC cushion
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-right">{overcollateralization.toFixed(0)}</td>
                  <td className="px-3 py-1.5 text-right">0</td>
                  <td className="px-3 py-1.5 text-right">—</td>
                  <td
                    className={`px-3 py-1.5 text-right ${computed.ocUsed > 0 ? 'text-[var(--semantic-negative)]' : 'text-[var(--text-muted)]'}`}
                  >
                    {computed.ocUsed > 0 ? `-${computed.ocUsed.toFixed(0)}` : '0'}
                  </td>
                  <td className="px-3 py-1.5 text-right">{computed.ocRemaining.toFixed(0)}</td>
                  <td className="px-3 py-1.5 text-right">
                    {((computed.ocRemaining / overcollateralization) * 100).toFixed(1)}%
                  </td>
                  <td className="px-3 py-1.5 text-right font-sans font-medium text-[var(--text-muted)]">
                    {computed.ocRemaining <= 1e-6 ? 'Depleted' : 'Buffer'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Example 3 Investor Interest Readout */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 px-3 py-2 text-[12px] text-[var(--text-secondary)]">
          <span>
            Interest check (3M B @ MRR+{example3Investor.bSpreadBps} bps, 2M C @ MRR+
            {example3Investor.cSpreadBps} bps)
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-[var(--text-primary)]">
            <span>
              B: {currency} {formatCompactMoney(example3Investor.bInterestPaid)}
            </span>
            <span>
              C: {currency} {formatCompactMoney(example3Investor.cInterestPaid)}
            </span>
            <span className="font-semibold">
              Total: {currency} {formatCompactMoney(example3Investor.totalInterestPaid)}
            </span>
            <span
              className={
                example3Investor.interestShortfall > 0
                  ? 'text-[var(--semantic-negative)]'
                  : 'text-[var(--semantic-positive)]'
              }
            >
              {example3Investor.interestShortfall > 0
                ? `-${currency} ${formatCompactMoney(example3Investor.interestShortfall)} vs unimpaired`
                : `Unimpaired (${currency} ${formatCompactMoney(example3Investor.baselineTotalInterest)})`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
