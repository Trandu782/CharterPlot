'use client';

import React from 'react';
import { scaleBand, scaleLinear } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import {
  ChartCalloutLayer,
  type CalloutBox,
  type CalloutRequest,
  resolveCalloutLayout,
} from '@/components/charts/ChartCallout';
import { PlotFrame } from '@/components/charts/PlotFrame';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import type {
  CashFlowBridgeParams,
  CashFlowBridgeResult,
} from '@/math/fsa/cash-flow-bridge-fcf';

function fmtCompactDollar(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1000) {
    return `${sign}$${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
  }
  return `${sign}$${Math.round(v)}`;
}

function fmtSignedDollar(v: number): string {
  const rounded = Math.round(v);
  const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
  return `${sign}$${Math.abs(rounded).toLocaleString('en-US')}`;
}

export function CashFlowBridgeFcfChart({
  computed,
  height = 410,
}: VisualizerChartProps<CashFlowBridgeParams, CashFlowBridgeResult>) {
  const { viewMode } = computed;

  const qualityBadgeTone =
    computed.qualityStatus === 'strong'
      ? {
          border: 'var(--semantic-positive)',
          text: 'var(--semantic-positive)',
          bg: 'var(--semantic-positive-soft)',
          label: 'Strong',
        }
      : computed.qualityStatus === 'acceptable'
        ? {
            border: 'var(--accent-primary)',
            text: 'var(--accent-primary)',
            bg: 'var(--accent-soft)',
            label: 'Watch',
          }
        : computed.qualityStatus === 'ap-stretched'
          ? {
              border: 'var(--series-secondary)',
              text: 'var(--series-secondary)',
              bg: 'var(--series-secondary-soft)',
              label: 'AP stretch flag',
            }
          : {
              border: 'var(--semantic-negative)',
              text: 'var(--semantic-negative)',
              bg: 'var(--semantic-negative-soft)',
              label: 'Weak quality',
            };

  return (
    <div>
      {viewMode === 0 && <WaterfallPlot computed={computed} height={height} />}
      {viewMode === 1 && <DirectIndirectParityPlot computed={computed} height={height} />}
      {viewMode === 2 && <CommonSizeAndRatiosPlot computed={computed} height={height} />}

      {/* Quiet CFO / NI earnings quality indicator bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center rounded-[4px] border px-1.5 py-0.5 font-mono-num text-[11px] font-medium"
            style={{
              borderColor: qualityBadgeTone.border,
              color: qualityBadgeTone.text,
              backgroundColor: qualityBadgeTone.bg,
            }}
          >
            {qualityBadgeTone.label}
          </span>
          <span className="font-mono-num text-[var(--text-primary)]">
            CFO / NI = {computed.ratios.cfoToNi.toFixed(2)}x
          </span>
          <span className="text-[var(--text-secondary)]">{computed.qualityMessage}</span>
        </div>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          Parity gap: ${Math.abs(computed.parityGap).toFixed(2)}
        </span>
      </div>

      {/* Quiet inline legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[12px] text-[var(--text-secondary)]">
        {viewMode === 0 && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
              Totals (NI, CFO, FCFF, FCFE)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
              Cash inflow / add-back
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
              Cash outflow / deduction
            </span>
          </>
        )}
        {viewMode === 1 && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
              Cash inflow / add-back
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
              Cash outflow / deduction
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
              Direct &amp; Indirect CFO parity total
            </span>
          </>
        )}
        {viewMode === 2 && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--accent-primary)]" />
              Operating / primary ratio
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--semantic-positive)]" />
              Positive % of revenue / coverage
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3 rounded-[2px] bg-[var(--series-secondary)]" />
              Outflow % of revenue
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function WaterfallPlot({
  computed,
  height,
}: {
  computed: CashFlowBridgeResult;
  height: number;
}) {
  const steps = computed.waterfallSteps;
  const allValues = [0, ...steps.flatMap((s) => [s.start, s.end])];
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(500, rawMax - rawMin);
  const yMin = Math.min(0, rawMin - span * 0.14);
  const yMax = rawMax + span * 0.18;

  return (
    <PlotFrame
      title="Indirect CFO to FCFF and FCFE waterfall bridge"
      height={height}
      margin={{ top: 28, right: 20, bottom: 68, left: 60 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const xScale = scaleBand<string>({
          domain: steps.map((s) => s.id),
          range: [0, innerWidth],
          padding: 0.24,
        });
        const yScale = scaleLinear<number>({
          domain: [yMin, yMax],
          range: [innerHeight, 0],
          nice: true,
        });
        const zeroY = yScale(0);
        const bw = xScale.bandwidth();

        const avoidBoxes: CalloutBox[] = steps.map((s) => {
          const x = xScale(s.id) ?? 0;
          const top = Math.min(yScale(s.start), yScale(s.end));
          const bot = Math.max(yScale(s.start), yScale(s.end));
          return { x, y: top, width: bw, height: Math.max(2, bot - top) };
        });

        const keyIds = ['ni', 'cfo', 'fcff', 'fcfe'];
        const calloutRequests: CalloutRequest[] = steps
          .filter((s) => keyIds.includes(s.id))
          .map((s) => {
            const x = (xScale(s.id) ?? 0) + bw / 2;
            const y = s.end >= 0 ? yScale(s.end) : yScale(s.end);
            return {
              id: s.id,
              target: { x, y },
              lines: [
                {
                  text: `${s.shortLabel} $${Math.round(s.end).toLocaleString('en-US')}`,
                  fill:
                    s.end < 0
                      ? 'var(--semantic-negative)'
                      : 'var(--text-primary)',
                },
              ],
              preferredPlacements: s.end >= 0 ? ['above', 'top-right'] : ['below', 'bottom-right'],
              gapY: 10,
              stroke: 'var(--border-strong)',
              showLeader: true,
            };
          });

        const callouts = isCompact
          ? []
          : resolveCalloutLayout({
              requests: calloutRequests,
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
              numTicks={isCompact ? 4 : 6}
            />

            {/* Zero baseline */}
            <line
              x1={0}
              x2={innerWidth}
              y1={zeroY}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1.2}
            />

            {/* Connector lines between sequential steps */}
            {steps.slice(0, -1).map((s, idx) => {
              const next = steps[idx + 1]!;
              const x1 = (xScale(s.id) ?? 0) + bw;
              const x2 = xScale(next.id) ?? 0;
              const y = yScale(s.end);
              return (
                <line
                  key={`conn-${s.id}`}
                  x1={x1}
                  x2={x2}
                  y1={y}
                  y2={y}
                  stroke="var(--text-muted)"
                  strokeWidth={1}
                  strokeDasharray="2,2"
                />
              );
            })}

            {/* Waterfall bars */}
            {steps.map((s) => {
              const x = xScale(s.id) ?? 0;
              const yStart = yScale(s.start);
              const yEnd = yScale(s.end);
              const barY = Math.min(yStart, yEnd);
              const barH = Math.max(2, Math.abs(yEnd - yStart));
              const isTotal = s.kind === 'total' || s.kind === 'subtotal';
              const fill = isTotal
                ? 'var(--accent-primary)'
                : s.kind === 'positive'
                  ? 'var(--semantic-positive)'
                  : 'var(--series-secondary)';

              return (
                <g key={s.id}>
                  <rect
                    x={x}
                    y={barY}
                    width={bw}
                    height={barH}
                    rx={2}
                    fill={fill}
                    fillOpacity={isTotal ? 0.92 : 0.84}
                  />
                  {!isCompact && !isTotal && (
                    <text
                      x={x + bw / 2}
                      y={s.delta >= 0 ? barY - 6 : barY + barH + 12}
                      textAnchor="middle"
                      fontSize={10}
                      fontFamily="var(--font-mono)"
                      fill={s.delta >= 0 ? 'var(--semantic-positive)' : 'var(--series-secondary)'}
                    >
                      {fmtSignedDollar(s.delta)}
                    </text>
                  )}
                </g>
              );
            })}

            {!isCompact && <ChartCalloutLayer callouts={callouts} />}

            <AxisLeft
              scale={yScale}
              numTicks={isCompact ? 4 : 6}
              stroke="var(--border-strong)"
              tickStroke="var(--border-strong)"
              tickFormat={(v) => fmtCompactDollar(Number(v))}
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
              tickFormat={(id) => {
                const match = steps.find((s) => s.id === String(id));
                return match?.shortLabel ?? String(id);
              }}
              tickLabelProps={() => ({
                fill: 'var(--text-secondary)',
                fontSize: isCompact ? 9 : 10.5,
                fontFamily: 'var(--font-mono)',
                textAnchor: 'middle',
                angle: isCompact ? -35 : -20,
                dy: '0.35em',
              })}
            />
          </Group>
        );
      }}
    </PlotFrame>
  );
}

function DirectIndirectParityPlot({
  computed,
  height,
}: {
  computed: CashFlowBridgeResult;
  height: number;
}) {
  const directTotal = computed.direct.cfoReported;
  const indirectTotal = computed.indirect.cfoReported;
  const directBars = computed.directParityBars;
  const indirectBars = computed.indirectParityBars;

  const maxAbs = Math.max(
    1000,
    ...directBars.map((b) => Math.abs(b.amount)),
    ...indirectBars.map((b) => Math.abs(b.amount)),
  );

  return (
    <PlotFrame
      title="Direct versus indirect CFO equivalence"
      height={height}
      margin={{ top: 32, right: 24, bottom: 48, left: 24 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const colGap = isCompact ? 18 : 40;
        const colWidth = (innerWidth - colGap) / 2;
        const xScale = scaleLinear<number>({
          domain: [-maxAbs * 1.24, maxAbs * 1.38],
          range: [0, colWidth],
        });
        const zeroLocal = xScale(0);

        const renderPanel = (
          title: string,
          totalValue: number,
          bars: typeof directBars,
          offsetX: number,
        ) => {
          const yScale = scaleBand<string>({
            domain: bars.map((b) => b.id),
            range: [22, innerHeight],
            padding: 0.28,
          });
          const bh = Math.min(26, yScale.bandwidth());

          return (
            <Group left={offsetX}>
              <text
                x={0}
                y={8}
                fontSize={12}
                fontFamily="var(--font-sans)"
                fontWeight={600}
                fill="var(--text-primary)"
              >
                {title}
              </text>
              <text
                x={colWidth}
                y={8}
                textAnchor="end"
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="var(--accent-primary)"
              >
                CFO {fmtCompactDollar(totalValue)}
              </text>

              <line
                x1={zeroLocal}
                x2={zeroLocal}
                y1={18}
                y2={innerHeight}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />

              {bars.map((bar) => {
                const y = (yScale(bar.id) ?? 0) + (yScale.bandwidth() - bh) / 2;
                const xEnd = xScale(bar.amount);
                const x0 = Math.min(zeroLocal, xEnd);
                const w = Math.max(2, Math.abs(xEnd - zeroLocal));
                const fill =
                  bar.kind === 'total'
                    ? 'var(--accent-primary)'
                    : bar.amount >= 0
                      ? 'var(--semantic-positive)'
                      : 'var(--series-secondary)';

                return (
                  <g key={bar.id}>
                    <rect
                      x={x0}
                      y={y}
                      width={w}
                      height={bh}
                      rx={2}
                      fill={fill}
                      fillOpacity={bar.kind === 'total' ? 0.94 : 0.82}
                    />
                    <text
                      x={bar.amount >= 0 ? zeroLocal - 6 : zeroLocal + 6}
                      y={y + bh / 2 + 3.5}
                      textAnchor={bar.amount >= 0 ? 'end' : 'start'}
                      fontSize={isCompact ? 9 : 10.5}
                      fontFamily="var(--font-sans)"
                      fill={bar.kind === 'total' ? 'var(--text-primary)' : 'var(--text-secondary)'}
                    >
                      {bar.label}
                    </text>
                    {!isCompact && (
                      <text
                        x={bar.amount >= 0 ? xEnd + 5 : xEnd - 5}
                        y={y + bh / 2 + 3.5}
                        textAnchor={bar.amount >= 0 ? 'start' : 'end'}
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fill="var(--text-muted)"
                      >
                        {fmtCompactDollar(bar.amount)}
                      </text>
                    )}
                  </g>
                );
              })}
            </Group>
          );
        };

        return (
          <Group left={margin.left} top={margin.top}>
            {renderPanel('Direct method', directTotal, directBars, 0)}
            <line
              x1={colWidth + colGap / 2}
              x2={colWidth + colGap / 2}
              y1={0}
              y2={innerHeight}
              stroke="var(--border-hairline)"
              strokeDasharray="3,3"
            />
            {renderPanel('Indirect method', indirectTotal, indirectBars, colWidth + colGap)}
            <text
              x={innerWidth / 2}
              y={innerHeight + 28}
              textAnchor="middle"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fill="var(--text-muted)"
            >
              {computed.isIfrsInterestInCff
                ? 'IFRS: cash interest paid reclassified to CFF in both methods'
                : 'US GAAP: cash interest paid included inside CFO in both methods'}
            </text>
          </Group>
        );
      }}
    </PlotFrame>
  );
}

function CommonSizeAndRatiosPlot({
  computed,
  height,
}: {
  computed: CashFlowBridgeResult;
  height: number;
}) {
  const csRows = [
    { id: 'cfo', label: 'CFO', pct: computed.commonSize.cfoPct * 100 },
    { id: 'cfi', label: 'CFI', pct: computed.commonSize.cfiPct * 100 },
    { id: 'cff', label: 'CFF', pct: computed.commonSize.cffPct * 100 },
    { id: 'net', label: 'Net ΔCash', pct: computed.commonSize.netChangeInCashPct * 100 },
  ];

  const ratioRows = [
    { id: 'cfo-ni', label: 'CFO / NI', value: computed.ratios.cfoToNi, fmt: (v: number) => `${v.toFixed(2)}x` },
    { id: 'cash-inc', label: 'CFO / EBIT', value: computed.ratios.cashToIncome, fmt: (v: number) => `${v.toFixed(2)}x` },
    { id: 'reinv', label: 'CFO / CapEx', value: computed.ratios.reinvestment, fmt: (v: number) => `${v.toFixed(2)}x` },
    { id: 'div', label: 'CFO / Div', value: computed.ratios.dividendPayment, fmt: (v: number) => `${v.toFixed(2)}x` },
    { id: 'debt', label: 'CFO / Debt', value: computed.ratios.debtCoverage, fmt: (v: number) => `${v.toFixed(2)}x` },
  ];

  const csMax = Math.max(15, ...csRows.map((r) => Math.abs(r.pct) * 1.38));
  const rMax = Math.max(2.5, ...ratioRows.map((r) => Math.max(0, r.value) * 1.28));

  return (
    <PlotFrame
      title="Common-size cash flow percentages and coverage ratios"
      height={height}
      margin={{ top: 34, right: 24, bottom: 42, left: 82 }}
    >
      {({ innerWidth, innerHeight, margin, isCompact }) => {
        const splitY = Math.round(innerHeight * 0.45);
        const csScale = scaleLinear<number>({
          domain: [-csMax, csMax],
          range: [0, innerWidth],
        });
        const csBand = scaleBand<string>({
          domain: csRows.map((r) => r.id),
          range: [18, splitY - 12],
          padding: 0.25,
        });
        const csZero = csScale(0);

        const rScale = scaleLinear<number>({
          domain: [0, rMax],
          range: [0, innerWidth],
        });
        const rBand = scaleBand<string>({
          domain: ratioRows.map((r) => r.id),
          range: [splitY + 34, innerHeight],
          padding: 0.26,
        });
        const refOneX = rScale(1);

        return (
          <Group left={margin.left} top={margin.top}>
            {/* Top sub-chart: Common-size % of net revenue */}
            <text
              x={0}
              y={4}
              fontSize={12}
              fontFamily="var(--font-sans)"
              fontWeight={600}
              fill="var(--text-primary)"
            >
              Common-size (% of accrual net revenue)
            </text>
            <line
              x1={csZero}
              x2={csZero}
              y1={14}
              y2={splitY - 10}
              stroke="var(--border-strong)"
              strokeWidth={1.2}
            />
            {csRows.map((row) => {
              const y = csBand(row.id) ?? 0;
              const h = csBand.bandwidth();
              const xVal = csScale(row.pct);
              const x0 = Math.min(csZero, xVal);
              const w = Math.max(2, Math.abs(xVal - csZero));
              const fill =
                row.id === 'cfo'
                  ? 'var(--accent-primary)'
                  : row.pct >= 0
                    ? 'var(--semantic-positive)'
                    : 'var(--series-secondary)';
              return (
                <g key={row.id}>
                  <text
                    x={-10}
                    y={y + h / 2 + 4}
                    textAnchor="end"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-secondary)"
                  >
                    {row.label}
                  </text>
                  <rect x={x0} y={y} width={w} height={h} rx={2} fill={fill} fillOpacity={0.88} />
                  <text
                    x={row.pct >= 0 ? xVal + 6 : xVal - 6}
                    y={y + h / 2 + 4}
                    textAnchor={row.pct >= 0 ? 'start' : 'end'}
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-primary)"
                  >
                    {row.pct >= 0 ? `+${row.pct.toFixed(2)}%` : `${row.pct.toFixed(2)}%`}
                  </text>
                </g>
              );
            })}

            {/* Divider */}
            <line
              x1={-margin.left + 8}
              x2={innerWidth}
              y1={splitY + 6}
              y2={splitY + 6}
              stroke="var(--border-hairline)"
            />

            {/* Bottom sub-chart: Coverage & performance ratios */}
            <text
              x={0}
              y={splitY + 24}
              fontSize={12}
              fontFamily="var(--font-sans)"
              fontWeight={600}
              fill="var(--text-primary)"
            >
              Cash flow coverage &amp; quality ratios
            </text>
            <line
              x1={refOneX}
              x2={refOneX}
              y1={splitY + 32}
              y2={innerHeight}
              stroke="var(--text-muted)"
              strokeDasharray="3,3"
            />
            {!isCompact && (
              <text
                x={refOneX}
                y={innerHeight + 14}
                textAnchor="middle"
                fontSize={10}
                fontFamily="var(--font-mono)"
                fill="var(--text-muted)"
              >
                1.0x threshold
              </text>
            )}
            {ratioRows.map((row) => {
              const y = rBand(row.id) ?? 0;
              const h = rBand.bandwidth();
              const clamped = Math.max(0, row.value);
              const w = Math.max(2, rScale(clamped));
              const fill =
                row.id === 'cfo-ni'
                  ? computed.ratios.cfoToNi < 0.85
                    ? 'var(--semantic-negative)'
                    : 'var(--accent-primary)'
                  : row.value >= 1
                    ? 'var(--semantic-positive)'
                    : 'var(--series-secondary)';
              return (
                <g key={row.id}>
                  <text
                    x={-10}
                    y={y + h / 2 + 4}
                    textAnchor="end"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-secondary)"
                  >
                    {row.label}
                  </text>
                  <rect x={0} y={y} width={w} height={h} rx={2} fill={fill} fillOpacity={0.86} />
                  <text
                    x={w + 6}
                    y={y + h / 2 + 4}
                    textAnchor="start"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-primary)"
                  >
                    {row.fmt(row.value)}
                  </text>
                </g>
              );
            })}
            <text
              x={innerWidth}
              y={splitY + 24}
              textAnchor="end"
              fontSize={10.5}
              fontFamily="var(--font-mono)"
              fill="var(--text-muted)"
            >
              Interest cov. {computed.ratios.interestCoverage.toFixed(1)}x
            </text>
          </Group>
        );
      }}
    </PlotFrame>
  );
}
