'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AreaClosed, Bar, LinePath } from '@visx/shape';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows, GridColumns } from '@visx/grid';
import { Group } from '@visx/group';
import { curveMonotoneX } from '@visx/curve';
import {
  ChartCalloutLayer,
  resolveCalloutLayout,
  type CalloutPoint,
} from '@/components/charts/ChartCallout';
import { Heatmap2D } from '@/components/charts/Heatmap2D';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  MbsPoolDscrComputed,
  MbsPoolDscrParams,
} from '@/math/fixed-income/mbs-pool-dscr';

function RmbsPoolPrimaryView({
  computed,
  height,
}: {
  computed: MbsPoolDscrComputed;
  height: number;
}) {
  const { rmbs } = computed;
  const maxBalance = Math.max(
    1,
    ...rmbs.loans.flatMap((l) => [l.beginningBalance, l.currentBalance]),
  );

  const feeShare = rmbs.wac > 0 ? Math.min(1, rmbs.effectiveServicingFee / rmbs.wac) : 0;
  const netShare = Math.max(0, 1 - feeShare);

  return (
    <div>
      <PlotFrame
        title={`RMBS pool current vs. beginning balances (${rmbs.label})`}
        height={height}
        margin={{ top: 24, right: 24, bottom: 64, left: 62 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleBand<string>({
            domain: rmbs.loans.map((l) => l.id),
            range: [0, innerWidth],
            padding: 0.28,
          });
          const yScale = scaleLinear<number>({
            domain: [0, maxBalance * 1.18],
            range: [innerHeight, 0],
            nice: true,
          });

          const bandW = xScale.bandwidth();
          const barW = Math.max(10, (bandW - 6) / 2);

          return (
            <Group left={margin.left} top={margin.top}>
              <GridRows
                scale={yScale}
                width={innerWidth}
                stroke="var(--border-hairline)"
                strokeDasharray="2,3"
                numTicks={isCompact ? 4 : 5}
              />

              {rmbs.loans.map((loan) => {
                const groupX = xScale(loan.id) ?? 0;
                const bbY = yScale(loan.beginningBalance);
                const cbY = yScale(loan.currentBalance);
                const bbH = Math.max(0, innerHeight - bbY);
                const cbH = Math.max(0, innerHeight - cbY);

                return (
                  <g key={loan.id}>
                    <Bar
                      x={groupX}
                      y={bbY}
                      width={barW}
                      height={bbH}
                      rx={2}
                      fill="var(--border-strong)"
                      fillOpacity={0.55}
                    />
                    <Bar
                      x={groupX + barW + 6}
                      y={cbY}
                      width={barW}
                      height={cbH}
                      rx={2}
                      fill="var(--accent-primary)"
                    />
                    {!isCompact && (
                      <>
                        <text
                          x={groupX + barW + 6 + barW / 2}
                          y={Math.max(12, cbY - 6)}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-primary)"
                        >
                          {(loan.cbWeight * 100).toFixed(0)}%
                        </text>
                        <text
                          x={groupX + bandW / 2}
                          y={innerHeight + 34}
                          textAnchor="middle"
                          fontSize={10}
                          fontFamily="var(--font-mono)"
                          fill="var(--text-muted)"
                        >
                          {(loan.rate * 100).toFixed(1)}% · {loan.remainingMonths}m
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 5}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `${Number(v).toFixed(0)}${rmbs.balanceUnit}`}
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
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                })}
                label={`Underlying mortgages (${rmbs.currencyCode} ${rmbs.balanceUnit}) — CB share shown above bars`}
                labelOffset={isCompact ? 26 : 38}
                labelProps={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11.5,
                  fontFamily: 'var(--font-sans)',
                  textAnchor: 'middle',
                }}
              />
            </Group>
          );
        }}
      </PlotFrame>

      {/* Weighting trap comparison strip */}
      <div className="mt-3 grid grid-cols-1 gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:grid-cols-3">
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">Current-balance (correct)</div>
          <div className="mt-0.5 font-mono-num text-[13px] font-medium text-[var(--accent-primary)]">
            {(rmbs.wac * 100).toFixed(2)}% · {rmbs.wam.toFixed(1)} mos
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">Beginning-balance trap</div>
          <div className="mt-0.5 font-mono-num text-[13px] text-[var(--text-secondary)]">
            {(rmbs.beginningBalanceWac * 100).toFixed(2)}% · {rmbs.beginningBalanceWam.toFixed(1)} mos
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">Unweighted average trap</div>
          <div className="mt-0.5 font-mono-num text-[13px] text-[var(--text-secondary)]">
            {(rmbs.unweightedWac * 100).toFixed(2)}% · {rmbs.unweightedWam.toFixed(1)} mos
          </div>
        </div>
      </div>

      {/* WAC -> Servicing Fee -> Net Pass-Through wedge bar */}
      <div className="mt-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <span className="text-[var(--text-secondary)]">
            WAC to investor pass-through wedge
          </span>
          <span className="font-mono-num text-[var(--text-primary)]">
            {(rmbs.wac * 100).toFixed(2)}% − {(rmbs.effectiveServicingFee * 100).toFixed(2)}% ={' '}
            <strong>{(rmbs.passThroughRate * 100).toFixed(2)}%</strong>
            {rmbs.servicingFeeCapped && (
              <span className="ml-2 text-[var(--semantic-negative)]">(fee capped at WAC)</span>
            )}
          </span>
        </div>
        <div className="mt-2 flex h-3 w-full overflow-hidden rounded-[3px] border border-[var(--border-hairline)]">
          <div
            className="h-full bg-[var(--accent-primary)] transition-all duration-150"
            style={{ width: `${netShare * 100}%` }}
            title={`Net pass-through: ${(rmbs.passThroughRate * 100).toFixed(2)}%`}
          />
          <div
            className="h-full bg-[var(--series-secondary)] transition-all duration-150"
            style={{ width: `${feeShare * 100}%` }}
            title={`Servicing & guarantee fee: ${(rmbs.effectiveServicingFee * 100).toFixed(2)}%`}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
          Current balance (CB) / Net pass-through
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--border-strong)]/60" />
          Beginning balance (BB)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Servicing &amp; guarantee fee
        </span>
      </div>
    </div>
  );
}

function UnderwritingPrimaryView({
  computed,
  height,
}: {
  computed: MbsPoolDscrComputed;
  height: number;
}) {
  const { underwriting: u } = computed;
  const curve = u.ltvCurve;
  const xMin = curve[0]?.propertyValue ?? 100;
  const xMax = curve[curve.length - 1]?.propertyValue ?? 1200;
  const rawMaxY = Math.max(1.35, ...curve.map((p) => p.ltv), u.ltv * 1.15);
  const yMax = Math.min(2.2, rawMaxY);

  const underwaterPoints = curve.filter((p) => p.ltv >= 1.0);
  const paymentShare = u.monthlyIncome > 0 ? Math.min(1, u.monthlyPayment / u.monthlyIncome) : 0;

  return (
    <div>
      <PlotFrame
        title="Residential LTV versus property value with underwater threshold"
        height={height}
        margin={{ top: 24, right: 24, bottom: 60, left: 60 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const activeX = xScale(Math.min(xMax, Math.max(xMin, u.propertyValue)));
          const activeY = yScale(Math.min(yMax, u.ltv));
          const thresholdY = yScale(1.0);
          const breakEvenX = xScale(Math.min(xMax, Math.max(xMin, u.loanAmount)));

          const curveSamples: CalloutPoint[] = curve
            .filter((_, idx) => idx % 4 === 0)
            .map((p) => ({
              x: xScale(p.propertyValue),
              y: yScale(Math.min(yMax, p.ltv)),
            }));

          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'active-ltv',
                target: { x: activeX, y: activeY },
                lines: [
                  {
                    text: `LTV ${(u.ltv * 100).toFixed(1)}%`,
                    fill: u.isUnderwater ? 'var(--semantic-negative)' : 'var(--text-primary)',
                  },
                  {
                    text: u.isUnderwater ? 'Underwater equity' : `Equity $${u.homeEquity.toFixed(0)}k`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['top-right', 'top-left', 'below'],
                stroke: u.isUnderwater ? 'var(--semantic-negative)' : 'var(--border-hairline)',
              },
            ],
            avoidPoints: [{ x: activeX, y: activeY }],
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

              {/* Shaded underwater zone (LTV > 100%) */}
              <rect
                x={0}
                y={0}
                width={innerWidth}
                height={Math.max(0, thresholdY)}
                fill="var(--semantic-negative)"
                fillOpacity={0.09}
              />

              {/* Extra highlight under curve above 100% */}
              {underwaterPoints.length >= 2 && (
                <AreaClosed
                  data={underwaterPoints}
                  x={(d) => xScale(d.propertyValue)}
                  y0={() => thresholdY}
                  y1={(d) => yScale(Math.min(yMax, d.ltv))}
                  yScale={yScale}
                  curve={curveMonotoneX}
                  fill="var(--semantic-negative)"
                  fillOpacity={0.14}
                />
              )}

              {/* 100% LTV threshold line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={thresholdY}
                y2={thresholdY}
                stroke="var(--semantic-negative)"
                strokeWidth={1.4}
                strokeDasharray="5,4"
              />
              {!isCompact && (
                <text
                  x={innerWidth - 6}
                  y={Math.max(12, thresholdY - 6)}
                  textAnchor="end"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-negative)"
                >
                  LTV = 100% (underwater boundary)
                </text>
              )}

              {/* Vertical guide where property value equals loan balance */}
              {u.loanAmount >= xMin && u.loanAmount <= xMax && (
                <line
                  x1={breakEvenX}
                  x2={breakEvenX}
                  y1={thresholdY}
                  y2={innerHeight}
                  stroke="var(--border-strong)"
                  strokeDasharray="3,3"
                />
              )}

              {/* LTV curve */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.propertyValue)}
                y={(d) => yScale(Math.min(yMax, d.ltv))}
                curve={curveMonotoneX}
                stroke="var(--accent-primary)"
                strokeWidth={2.4}
              />

              {/* Active marker */}
              <circle
                cx={activeX}
                cy={activeY}
                r={5.5}
                fill="var(--bg-surface)"
                stroke={u.isUnderwater ? 'var(--semantic-negative)' : 'var(--accent-primary)'}
                strokeWidth={2.5}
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
              />

              <AxisBottom
                top={innerHeight}
                scale={xScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(0)}k`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Property value (shocked)"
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

      {/* DTI payment-to-income gauge strip */}
      <div className="mt-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="text-[var(--text-secondary)]">Monthly debt-to-income (DTI)</span>
          <span className="font-mono-num text-[var(--text-primary)]">
            ${(u.monthlyPayment * 1000).toFixed(2)} / ${(u.monthlyIncome * 1000).toFixed(2)} ={' '}
            <strong>{(u.dti * 100).toFixed(2)}%</strong>
          </span>
        </div>
        <div className="mt-2 flex h-3 w-full overflow-hidden rounded-[3px] border border-[var(--border-hairline)]">
          <div
            className={`h-full transition-all duration-150 ${
              u.dti > 0.43 ? 'bg-[var(--semantic-negative)]' : 'bg-[var(--series-secondary)]'
            }`}
            style={{ width: `${paymentShare * 100}%` }}
            title={`Mortgage payment: ${(u.dti * 100).toFixed(2)}%`}
          />
          <div
            className="h-full bg-[var(--semantic-positive)]/35 transition-all duration-150"
            style={{ width: `${Math.max(0, 1 - paymentShare) * 100}%` }}
            title="Residual pre-tax income"
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
          <span>Payment ({u.amortizationMonths}m @ {(u.mortgageRate * 100).toFixed(2)}%)</span>
          <span>
            Residual: ${(Math.max(0, u.residualMonthlyIncome) * 1000).toFixed(0)}/mo
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          LTV vs. property value
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]/20 border border-[var(--semantic-negative)]/50" />
          Underwater zone (LTV &gt; 100%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
          Monthly debt service (DTI)
        </span>
      </div>
    </div>
  );
}

function CmbsDscrPrimaryView({
  computed,
  height,
}: {
  computed: MbsPoolDscrComputed;
  height: number;
}) {
  const { cmbs, cmbsPool } = computed;
  const curve = cmbs.dscCurve;
  const xMin = curve[0]?.noi ?? 0;
  const xMax = curve[curve.length - 1]?.noi ?? 10000;
  const yMax = Math.max(2.0, ...curve.map((p) => p.dsc), cmbs.dsc * 1.15);

  return (
    <div>
      <PlotFrame
        title="CMBS debt service coverage (DSC) versus net operating income (NOI)"
        height={height}
        margin={{ top: 24, right: 24, bottom: 60, left: 56 }}
      >
        {({ innerWidth, innerHeight, margin, isCompact }) => {
          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [0, yMax],
            range: [innerHeight, 0],
            nice: true,
          });

          const thresholdY = yScale(1.0);
          const breakEvenX = xScale(Math.min(xMax, Math.max(xMin, cmbs.breakEvenNoi)));
          const activeX = xScale(Math.min(xMax, Math.max(xMin, cmbs.noi)));
          const activeY = yScale(Math.min(yMax, Math.max(0, cmbs.dsc)));

          const curveSamples: CalloutPoint[] = curve
            .filter((_, idx) => idx % 4 === 0)
            .map((p) => ({
              x: xScale(p.noi),
              y: yScale(Math.max(0, p.dsc)),
            }));

          const callouts = resolveCalloutLayout({
            requests: [
              {
                id: 'active-dsc',
                target: { x: activeX, y: activeY },
                lines: [
                  {
                    text: `DSC ${cmbs.dsc.toFixed(2)}x`,
                    fill: cmbs.isShortfall ? 'var(--semantic-negative)' : 'var(--semantic-positive)',
                  },
                  {
                    text: `NOI $${cmbs.noi.toFixed(0)}k`,
                    fill: 'var(--text-secondary)',
                  },
                ],
                preferredPlacements: ['top-left', 'bottom-right', 'above'],
                stroke: cmbs.isShortfall ? 'var(--semantic-negative)' : 'var(--border-hairline)',
              },
            ],
            avoidPoints: [{ x: activeX, y: activeY }],
            curveSamples,
            innerWidth,
            innerHeight,
          });

          return (
            <Group left={margin.left} top={margin.top}>
              {/* Covered zone (DSC >= 1.0x) */}
              <rect
                x={0}
                y={0}
                width={innerWidth}
                height={Math.max(0, thresholdY)}
                fill="var(--semantic-positive)"
                fillOpacity={0.06}
              />
              {/* Shortfall zone (DSC < 1.0x) */}
              <rect
                x={0}
                y={thresholdY}
                width={innerWidth}
                height={Math.max(0, innerHeight - thresholdY)}
                fill="var(--semantic-negative)"
                fillOpacity={0.1}
              />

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

              {/* 1.0x solvency line */}
              <line
                x1={0}
                x2={innerWidth}
                y1={thresholdY}
                y2={thresholdY}
                stroke="var(--semantic-negative)"
                strokeWidth={1.4}
                strokeDasharray="5,4"
              />
              {/* Break-even NOI vertical guide */}
              <line
                x1={breakEvenX}
                x2={breakEvenX}
                y1={thresholdY}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeDasharray="3,3"
              />
              {!isCompact && (
                <text
                  x={10}
                  y={Math.min(innerHeight - 8, thresholdY + 14)}
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--semantic-negative)"
                >
                  Shortfall zone (DSC &lt; 1.0x)
                </text>
              )}

              {/* DSC line */}
              <LinePath
                data={curve}
                x={(d) => xScale(d.noi)}
                y={(d) => yScale(Math.max(0, d.dsc))}
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />

              {/* Active point */}
              <circle
                cx={activeX}
                cy={activeY}
                r={5.5}
                fill="var(--bg-surface)"
                stroke={cmbs.isShortfall ? 'var(--semantic-negative)' : 'var(--accent-primary)'}
                strokeWidth={2.5}
              />

              {!isCompact && <ChartCalloutLayer callouts={callouts} />}

              <AxisLeft
                scale={yScale}
                numTicks={isCompact ? 4 : 6}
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
                top={innerHeight}
                scale={xScale}
                numTicks={isCompact ? 4 : 6}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickFormat={(v) => `$${Number(v).toFixed(0)}k`}
                tickLabelProps={() => ({
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  textAnchor: 'middle',
                })}
                label="Net operating income (NOI = Rent − Cash OpEx − Reserves)"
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

      {/* 3-Property CMBS Pool summary strip (PP 9–11) */}
      <div className="mt-3 grid grid-cols-2 gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:grid-cols-4">
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">CMBS pool LTV</div>
          <div className="mt-0.5 font-mono-num text-[13px] font-medium text-[var(--text-primary)]">
            {(cmbsPool.poolLtv * 100).toFixed(2)}%
          </div>
          <div className="text-[10.5px] font-mono-num text-[var(--text-muted)]">83M / 110M</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">Pool WAMP</div>
          <div className="mt-0.5 font-mono-num text-[13px] font-medium text-[var(--accent-primary)]">
            {(cmbsPool.wamp * 100).toFixed(2)}%
          </div>
          <div className="text-[10.5px] font-mono-num text-[var(--text-muted)]">3 properties</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">Tranche WAC</div>
          <div className="mt-0.5 font-mono-num text-[13px] font-medium text-[var(--series-secondary)]">
            {(cmbsPool.trancheWac * 100).toFixed(2)}%
          </div>
          <div className="text-[10.5px] font-mono-num text-[var(--text-muted)]">4 tranches</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">Excess spread</div>
          <div className="mt-0.5 font-mono-num text-[13px] font-medium text-[var(--semantic-positive)]">
            +{cmbsPool.excessSpreadBps.toFixed(1)} bps
          </div>
          <div className="text-[10.5px] font-mono-num text-[var(--text-muted)]">WAMP − WAC</div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-5 bg-[var(--accent-primary)]" />
          DSC = NOI / debt service
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]/20 border border-[var(--semantic-positive)]/40" />
          Covered zone (DSC &ge; 1.0x)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-negative)]/20 border border-[var(--semantic-negative)]/50" />
          Shortfall zone (DSC &lt; 1.0x)
        </span>
      </div>
    </div>
  );
}

export function MbsPoolDscrChart({
  params,
  computed,
  viewMode,
  onChangeParams,
  height = 400,
}: VisualizerChartProps<MbsPoolDscrParams, MbsPoolDscrComputed>) {
  if (viewMode === 'heatmap-2d') {
    const isLtvGrid = computed.grid.kind === 'ltv';

    if (isLtvGrid) {
      return (
        <Heatmap2D
          grid={computed.grid}
          xLabel="Property value (k)"
          yLabel="Loan amount (k)"
          xShortLabel="Value"
          yShortLabel="Loan"
          formatX={(x) => `$${x.toFixed(0)}k`}
          formatY={(y) => `$${y.toFixed(0)}k`}
          formatValue={(v) => `${(v * 100).toFixed(1)}%`}
          formatLegendValue={(v) => `${(v * 100).toFixed(0)}%`}
          currentX={computed.underwriting.propertyValue}
          currentY={computed.underwriting.loanAmount}
          footnote="Values above 100% indicate negative equity (underwater). Click to apply."
          ariaLabel="Residential LTV sensitivity heatmap across property value and loan amount"
          onSelectPoint={(x, y) =>
            onChangeParams({
              propertyValue: Math.round(x / 25) * 25,
              loanAmount: Math.round(y / 25) * 25,
            })
          }
          height={height}
        />
      );
    }

    return (
      <Heatmap2D
        grid={computed.grid}
        xLabel="Net operating income (k)"
        yLabel="Annual debt service (k)"
        xShortLabel="NOI"
        yShortLabel="DS"
        formatX={(x) => `$${x.toFixed(0)}k`}
        formatY={(y) => `$${y.toFixed(0)}k`}
        formatValue={(v) => `${v.toFixed(2)}x`}
        formatLegendValue={(v) => `${v.toFixed(1)}x`}
        currentX={computed.cmbs.noi}
        currentY={computed.cmbs.annualDebtService}
        footnote="Solvency threshold sits at DSC = 1.0x. Click a cell to apply."
        ariaLabel="CMBS DSC sensitivity heatmap across NOI and annual debt service"
        onSelectPoint={(x, y) =>
          onChangeParams({
            rentalIncome: Math.max(
              50,
              Math.round((x + params.cashOpEx + params.replacementReserves) / 50) * 50,
            ),
            annualDebtService: Math.max(20, Math.round(y / 20) * 20),
          })
        }
        height={height}
      />
    );
  }

  if (computed.mode === 1) {
    return <UnderwritingPrimaryView computed={computed} height={height} />;
  }
  if (computed.mode === 2) {
    return <CmbsDscrPrimaryView computed={computed} height={height} />;
  }
  return <RmbsPoolPrimaryView computed={computed} height={height} />;
}
