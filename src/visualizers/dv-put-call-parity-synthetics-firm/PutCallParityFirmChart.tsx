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
  PutCallParityFirmParams,
  PutCallParityFirmResult,
} from '@/math/derivatives/put-call-parity-firm';

function colorVarForRole(
  role: 'accent' | 'series-a' | 'series-b' | 'neutral',
): string {
  switch (role) {
    case 'accent':
      return 'var(--accent-primary)';
    case 'series-a':
      return 'var(--semantic-positive)';
    case 'series-b':
      return 'var(--series-secondary)';
    case 'neutral':
    default:
      return 'var(--text-secondary)';
  }
}

export function PutCallParityFirmChart({
  computed,
  height = 400,
}: VisualizerChartProps<PutCallParityFirmParams, PutCallParityFirmResult>) {
  const { mode, curvePoints, xMin, xMax, strikePrice, forwardPrice } = computed;

  const yValues: number[] = [];
  if (mode === 'parity-arbitrage') {
    for (const p of curvePoints) {
      yValues.push(p.protectivePutPayoff, p.fiduciaryCallPayoff, p.rfBondPayoff);
    }
    yValues.push(0);
  } else if (mode === 'synthetic-builder') {
    for (const p of curvePoints) {
      yValues.push(p.syntheticTargetPayoff, p.leg1Payoff, p.leg2Payoff);
      if (computed.syntheticLegs.length === 3) {
        yValues.push(p.leg3Payoff);
      }
    }
    yValues.push(0);
  } else if (mode === 'forward-parity') {
    for (const p of curvePoints) {
      yValues.push(
        p.forwardFiduciaryPayoff,
        p.forwardProtectivePayoff,
        p.forwardPayoff,
      );
    }
  } else {
    for (const p of curvePoints) {
      yValues.push(p.equityPayoff, p.debtPayoff, p.terminalPrice);
    }
    yValues.push(0);
  }

  const rawMinY = Math.min(...yValues);
  const rawMaxY = Math.max(...yValues);
  const ySpan = Math.max(40, rawMaxY - rawMinY);
  const yMin = mode === 'firm-value' || mode === 'parity-arbitrage'
    ? Math.max(0, rawMinY - ySpan * 0.06)
    : rawMinY - ySpan * 0.1;
  const yMax = rawMaxY + ySpan * 0.1;

  const chartTitle =
    mode === 'parity-arbitrage'
      ? 'Protective put vs. fiduciary call terminal payoff equivalence'
      : mode === 'synthetic-builder'
        ? `${computed.syntheticLabel} built from constituent parity legs`
        : mode === 'forward-parity'
          ? 'Put–call forward parity payoff equivalence'
          : 'Firm value decomposed into equity call and risky debt';

  const xAxisLabel =
    mode === 'firm-value'
      ? 'Terminal firm asset value (Vₜ)'
      : 'Terminal underlying price (Sₜ)';

  const maxCostBar = Math.max(
    1,
    computed.protectivePutCost,
    computed.fiduciaryCallCost,
  );

  return (
    <div>
      <PlotFrame
        title={chartTitle}
        height={height}
        margin={{ top: 26, right: 26, bottom: 62, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const strikeX = xScale(strikePrice);
          const forwardX = xScale(forwardPrice);
          const zeroY = yScale(0);

          const requests: CalloutRequest[] = [];
          const avoidPoints: CalloutPoint[] = [];

          if (mode === 'parity-arbitrage') {
            const kinkY = yScale(strikePrice);
            avoidPoints.push({ x: strikeX, y: kinkY });
            requests.push({
              id: 'kink',
              target: { x: strikeX, y: kinkY },
              lines: [
                {
                  text: `Kink at X = $${strikePrice.toFixed(0)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: computed.isArbitrage
                    ? `Arb gap: $${computed.arbitrageProfit.toFixed(2)}`
                    : 'No-arbitrage parity',
                  fill: computed.isArbitrage
                    ? 'var(--semantic-positive)'
                    : 'var(--text-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'above', 'top-right'],
            });
          } else if (mode === 'synthetic-builder') {
            const midPt =
              curvePoints.find((p) => p.terminalPrice >= strikePrice) ??
              curvePoints[Math.floor(curvePoints.length / 2)];
            if (midPt) {
              const targetY = yScale(midPt.syntheticTargetPayoff);
              avoidPoints.push({ x: strikeX, y: targetY });
              requests.push({
                id: 'synth',
                target: { x: strikeX, y: targetY },
                lines: [
                  {
                    text: computed.syntheticLabel,
                    fill: 'var(--text-primary)',
                  },
                  {
                    text: computed.syntheticEquationLabel,
                    fill: 'var(--accent-primary)',
                  },
                ],
                preferredPlacements: ['top-left', 'above', 'bottom-right'],
              });
            }
          } else if (mode === 'forward-parity') {
            const diffPayoff = strikePrice - forwardPrice;
            const kinkY = yScale(diffPayoff);
            avoidPoints.push({ x: strikeX, y: kinkY });
            requests.push({
              id: 'fwd-parity',
              target: { x: strikeX, y: kinkY },
              lines: [
                {
                  text: `Floor: X − F₀ = $${diffPayoff.toFixed(2)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `p₀ − c₀ = $${computed.forwardParityPutDiff.toFixed(2)}`,
                  fill: 'var(--semantic-positive)',
                },
              ],
              preferredPlacements: ['top-left', 'above', 'bottom-right'],
            });
          } else {
            const eqKinkY = yScale(0);
            const debtCapY = yScale(strikePrice);
            avoidPoints.push({ x: strikeX, y: eqKinkY }, { x: strikeX, y: debtCapY });
            requests.push({
              id: 'debt-cap',
              target: { x: strikeX, y: debtCapY },
              lines: [
                {
                  text: `Debt face D = $${strikePrice.toFixed(0)}`,
                  fill: 'var(--text-primary)',
                },
                {
                  text: `PV(D) − p₀ = $${computed.riskyDebtValue.toFixed(2)}`,
                  fill: 'var(--series-secondary)',
                },
              ],
              preferredPlacements: ['top-left', 'above', 'left'],
            });
          }

          const callouts = resolveCalloutLayout({
            requests,
            avoidPoints,
            curveSamples: [],
            innerWidth,
            innerHeight,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Firm value regime shading */}
              {mode === 'firm-value' && (
                <>
                  <rect
                    x={0}
                    y={0}
                    width={Math.max(0, strikeX)}
                    height={innerHeight}
                    fill="var(--semantic-negative)"
                    fillOpacity={0.05}
                  />
                  <rect
                    x={Math.max(0, strikeX)}
                    y={0}
                    width={Math.max(0, innerWidth - strikeX)}
                    height={innerHeight}
                    fill="var(--semantic-positive)"
                    fillOpacity={0.05}
                  />
                  {!isCompact && strikeX > 80 && (
                    <text
                      x={strikeX / 2}
                      y={16}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize={11}
                      fontFamily="var(--font-sans)"
                    >
                      Insolvency (Vₜ &lt; D)
                    </text>
                  )}
                  {!isCompact && innerWidth - strikeX > 80 && (
                    <text
                      x={strikeX + (innerWidth - strikeX) / 2}
                      y={16}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize={11}
                      fontFamily="var(--font-sans)"
                    >
                      Solvency (Vₜ ≥ D)
                    </text>
                  )}
                </>
              )}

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

              {/* Zero payoff reference line when in view */}
              {yMin < 0 && yMax > 0 && (
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={zeroY}
                  y2={zeroY}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />
              )}

              {/* Vertical guide at X (or D) */}
              <line
                x1={strikeX}
                x2={strikeX}
                y1={0}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeDasharray="3,3"
              />

              {/* Mode-specific curves */}
              {mode === 'parity-arbitrage' && (
                <>
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.rfBondPayoff)}
                    stroke="var(--text-muted)"
                    strokeWidth={1.3}
                    strokeDasharray="4,4"
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.protectivePutPayoff)}
                    stroke="var(--accent-primary)"
                    strokeWidth={3.2}
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.fiduciaryCallPayoff)}
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                    strokeDasharray="7,5"
                  />
                  <circle
                    cx={strikeX}
                    cy={yScale(strikePrice)}
                    r={5}
                    fill="var(--bg-surface)"
                    stroke="var(--accent-primary)"
                    strokeWidth={2.5}
                  />
                </>
              )}

              {mode === 'synthetic-builder' && (
                <>
                  {computed.syntheticLegs.map((leg) => (
                    <LinePath
                      key={leg.id}
                      data={curvePoints}
                      x={(d) => xScale(d.terminalPrice)}
                      y={(d) =>
                        yScale(
                          leg.id === 'leg1'
                            ? d.leg1Payoff
                            : leg.id === 'leg2'
                              ? d.leg2Payoff
                              : d.leg3Payoff,
                        )
                      }
                      stroke={colorVarForRole(leg.colorRole)}
                      strokeWidth={1.5}
                      strokeDasharray="5,4"
                      strokeOpacity={0.85}
                    />
                  ))}
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.syntheticTargetPayoff)}
                    stroke="var(--accent-primary)"
                    strokeWidth={3}
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.syntheticReplicatingPayoff)}
                    stroke="var(--text-primary)"
                    strokeWidth={1.4}
                    strokeDasharray="3,5"
                  />
                </>
              )}

              {mode === 'forward-parity' && (
                <>
                  <line
                    x1={forwardX}
                    x2={forwardX}
                    y1={0}
                    y2={innerHeight}
                    stroke="var(--text-muted)"
                    strokeOpacity={0.45}
                    strokeDasharray="2,4"
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.forwardPayoff)}
                    stroke="var(--text-muted)"
                    strokeWidth={1.4}
                    strokeDasharray="4,4"
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.forwardProtectivePayoff)}
                    stroke="var(--accent-primary)"
                    strokeWidth={3.2}
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.forwardFiduciaryPayoff)}
                    stroke="var(--semantic-positive)"
                    strokeWidth={2}
                    strokeDasharray="7,5"
                  />
                  <circle
                    cx={strikeX}
                    cy={yScale(strikePrice - forwardPrice)}
                    r={5}
                    fill="var(--bg-surface)"
                    stroke="var(--accent-primary)"
                    strokeWidth={2.5}
                  />
                </>
              )}

              {mode === 'firm-value' && (
                <>
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.terminalPrice)}
                    stroke="var(--text-muted)"
                    strokeWidth={1.4}
                    strokeDasharray="4,4"
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.debtPayoff)}
                    stroke="var(--series-secondary)"
                    strokeWidth={2.5}
                  />
                  <LinePath
                    data={curvePoints}
                    x={(d) => xScale(d.terminalPrice)}
                    y={(d) => yScale(d.equityPayoff)}
                    stroke="var(--accent-primary)"
                    strokeWidth={2.8}
                  />
                  <circle
                    cx={strikeX}
                    cy={yScale(strikePrice)}
                    r={4.5}
                    fill="var(--bg-surface)"
                    stroke="var(--series-secondary)"
                    strokeWidth={2}
                  />
                  <circle
                    cx={strikeX}
                    cy={yScale(0)}
                    r={4.5}
                    fill="var(--bg-surface)"
                    stroke="var(--accent-primary)"
                    strokeWidth={2}
                  />
                </>
              )}

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                tickFormat={(v) => `$${Number(v).toFixed(0)}`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label={xAxisLabel}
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

      {/* Inline legend matching exact chart strokes */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        {mode === 'parity-arbitrage' && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[3px] w-5 bg-[var(--accent-primary)]" />
              Protective put (Sₜ + pₜ)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--series-secondary)]" />
              Fiduciary call (cₜ + X)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t border-dashed border-[var(--text-muted)]" />
              Risk-free bond floor (X)
            </span>
          </>
        )}
        {mode === 'synthetic-builder' && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[3px] w-5 bg-[var(--accent-primary)]" />
              {computed.syntheticLabel} ({computed.syntheticEquationLabel})
            </span>
            {computed.syntheticLegs.map((leg) => (
              <span key={leg.id} className="inline-flex items-center gap-2">
                <span
                  className="inline-block h-0 w-5 border-t-2 border-dashed"
                  style={{ borderColor: colorVarForRole(leg.colorRole) }}
                />
                {leg.label}
              </span>
            ))}
          </>
        )}
        {mode === 'forward-parity' && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[3px] w-5 bg-[var(--accent-primary)]" />
              Forward + put payoff
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--semantic-positive)]" />
              Call + (X − F₀) payoff
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t border-dashed border-[var(--text-muted)]" />
              Long forward (Sₜ − F₀)
            </span>
          </>
        )}
        {mode === 'firm-value' && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
              Shareholder equity max(0, Vₜ − D)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[2.5px] w-5 bg-[var(--series-secondary)]" />
              Debtholder risky debt min(Vₜ, D)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0 w-5 border-t border-dashed border-[var(--text-muted)]" />
              Total firm value (Vₜ = Equity + Debt)
            </span>
          </>
        )}
      </div>

      {/* Mode-specific compact quantitative breakdown strip */}
      {mode === 'parity-arbitrage' && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <div className="mb-2 flex items-baseline justify-between text-[12px]">
              <span className="font-medium text-[var(--text-primary)]">
                Cost at t = 0
              </span>
              <span
                className="font-mono text-[11px]"
                style={{
                  color: computed.isArbitrage
                    ? 'var(--semantic-positive)'
                    : 'var(--text-muted)',
                }}
              >
                {computed.isArbitrage
                  ? `Arb profit: $${computed.arbitrageProfit.toFixed(2)}`
                  : 'Parity holds'}
              </span>
            </div>
            <div className="space-y-2 text-[11px]">
              <div>
                <div className="mb-1 flex justify-between font-mono text-[var(--text-secondary)]">
                  <span>Protective put (S₀ + p₀)</span>
                  <span>${computed.protectivePutCost.toFixed(2)}</span>
                </div>
                <div className="h-2 w-full rounded-sm bg-[var(--border-hairline)]">
                  <div
                    className="h-2 rounded-sm bg-[var(--accent-primary)]"
                    style={{
                      width: `${(computed.protectivePutCost / maxCostBar) * 100}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between font-mono text-[var(--text-secondary)]">
                  <span>Fiduciary call (c₀ + PV(X))</span>
                  <span>${computed.fiduciaryCallCost.toFixed(2)}</span>
                </div>
                <div className="h-2 w-full rounded-sm bg-[var(--border-hairline)]">
                  <div
                    className="h-2 rounded-sm bg-[var(--series-secondary)]"
                    style={{
                      width: `${(computed.fiduciaryCallCost / maxCostBar) * 100}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <div className="mb-2 flex items-baseline justify-between text-[12px]">
              <span className="font-medium text-[var(--text-primary)]">
                Terminal arbitrage payoff (t = T)
              </span>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                Zero risk
              </span>
            </div>
            <table className="w-full text-right font-mono text-[11px] tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                  <th className="py-1 text-left font-normal">Regime</th>
                  <th className="py-1 font-normal">Stock</th>
                  <th className="py-1 font-normal">Put</th>
                  <th className="py-1 font-normal">Call</th>
                  <th className="py-1 font-normal">Bond</th>
                  <th className="py-1 font-normal">Net</th>
                </tr>
              </thead>
              <tbody>
                {computed.arbitrageTable.map((row) => (
                  <tr
                    key={row.regime}
                    className="border-b border-[var(--border-hairline)] last:border-b-0 text-[var(--text-secondary)]"
                  >
                    <td className="py-1 text-left text-[var(--text-primary)]">
                      {row.label}
                    </td>
                    <td className="py-1">{row.shortStock.toFixed(0)}</td>
                    <td className="py-1">{row.shortPut.toFixed(0)}</td>
                    <td className="py-1">{row.longCall.toFixed(0)}</td>
                    <td className="py-1">{row.longBond.toFixed(0)}</td>
                    <td className="py-1 font-medium text-[var(--semantic-positive)]">
                      {row.netTerminalPayoff.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'synthetic-builder' && (
        <div className="mt-4 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              {computed.syntheticLabel}: {computed.syntheticEquationLabel}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              Parity cost: ${computed.syntheticCostParity.toFixed(2)}
            </span>
          </div>
        </div>
      )}

      {mode === 'forward-parity' && (
        <div className="mt-4 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              p₀ − c₀ = [X − F₀(T)](1 + r)⁻ᵀ
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              F₀(T) = ${computed.forwardPrice.toFixed(2)} | Parity p₀ = $
              {computed.forwardParityPutPrice.toFixed(2)}
            </span>
          </div>
        </div>
      )}

      {mode === 'firm-value' && (
        <div className="mt-4 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">
              V₀ = c₀ + PV(D) − p₀
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              ${computed.firmValueParity.toFixed(2)} = $
              {computed.callPrice.toFixed(2)} + ${computed.pvStrike.toFixed(2)}{' '}
              − ${computed.defaultPutValue.toFixed(2)} (Risky debt: $
              {computed.riskyDebtValue.toFixed(2)})
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
