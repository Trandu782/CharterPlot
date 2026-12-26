'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface SensitivityGrid2D {
  xValues: number[];
  yValues: number[];
  values: Array<Array<number | null>>; // indexed as values[yIdx][xIdx]
  minVal: number;
  clampedMaxVal: number;
}

export interface Heatmap2DProps {
  grid: SensitivityGrid2D;
  xLabel: string;
  yLabel: string;
  formatX: (x: number) => string;
  formatY: (y: number) => string;
  formatValue: (v: number) => string;
  formatLegendValue?: (v: number) => string;
  xShortLabel?: string;
  yShortLabel?: string;
  valuePrefix?: string;
  currentX?: number;
  currentY?: number;
  undefinedLabel?: string;
  footnote?: string;
  ariaLabel?: string;
  onSelectPoint?: (x: number, y: number) => void;
  height?: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Editorial tonal ramp (no rainbow): warm cream -> muted slate -> deep Prussian ink -> ochre at high multiple.
 */
function sampleEditorialColor(tRaw: number, isDark: boolean): string {
  const t = Math.min(1, Math.max(0, tRaw));
  if (isDark) {
    if (t < 0.55) {
      const k = t / 0.55;
      return `rgb(${Math.round(lerp(36, 48, k))}, ${Math.round(lerp(34, 98, k))}, ${Math.round(lerp(31, 130, k))})`;
    }
    const k = (t - 0.55) / 0.45;
    return `rgb(${Math.round(lerp(48, 212, k))}, ${Math.round(lerp(98, 136, k))}, ${Math.round(lerp(130, 56, k))})`;
  }

  if (t < 0.5) {
    const k = t / 0.5;
    return `rgb(${Math.round(lerp(240, 29, k))}, ${Math.round(lerp(236, 78, k))}, ${Math.round(lerp(228, 104, k))})`;
  }
  const k = (t - 0.5) / 0.5;
  return `rgb(${Math.round(lerp(29, 180, k))}, ${Math.round(lerp(78, 83, k))}, ${Math.round(lerp(104, 9, k))})`;
}

export function Heatmap2D({
  grid,
  xLabel,
  yLabel,
  formatX,
  formatY,
  formatValue,
  formatLegendValue,
  xShortLabel,
  yShortLabel,
  valuePrefix = '',
  currentX,
  currentY,
  undefinedLabel = 'Undefined',
  footnote,
  ariaLabel,
  onSelectPoint,
  height = 380,
}: Heatmap2DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 640, height });
  const [hoverCell, setHoverCell] = useState<{
    xIdx: number;
    yIdx: number;
    x: number;
    y: number;
    value: number | null;
  } | null>(null);

  const margin = { top: 20, right: 20, bottom: 48, left: 60 };
  const plotW = Math.max(120, size.width - margin.left - margin.right);
  const plotH = Math.max(120, size.height - margin.top - margin.bottom);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) {
        setSize({ width: w, height: w < 460 ? Math.round(height * 0.78) : height });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(plotW * dpr);
    canvas.height = Math.round(plotH * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const cols = grid.xValues.length;
    const rows = grid.yValues.length;

    ctx.fillStyle = isDark ? '#1c1a18' : '#fdfbf7';
    ctx.fillRect(0, 0, plotW, plotH);

    if (cols === 0 || rows === 0) return;

    const cellW = plotW / cols;
    const cellH = plotH / rows;
    const span = Math.max(1e-9, grid.clampedMaxVal - grid.minVal);

    for (let yIdx = 0; yIdx < rows; yIdx++) {
      // Higher y value at top
      const y = (rows - 1 - yIdx) * cellH;
      for (let xIdx = 0; xIdx < cols; xIdx++) {
        const x = xIdx * cellW;
        const val = grid.values[yIdx]?.[xIdx] ?? null;
        if (val === null) {
          ctx.fillStyle = isDark ? 'rgba(239,233,222,0.04)' : 'rgba(31,27,22,0.05)';
          ctx.fillRect(x, y, cellW + 0.5, cellH + 0.5);
          // Subtle diagonal hatch line for undefined domain
          ctx.strokeStyle = isDark ? 'rgba(239,233,222,0.09)' : 'rgba(31,27,22,0.12)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y + cellH);
          ctx.lineTo(x + cellW, y);
          ctx.stroke();
        } else {
          const t = (val - grid.minVal) / span;
          ctx.fillStyle = sampleEditorialColor(t, isDark);
          ctx.fillRect(x, y, cellW + 0.5, cellH + 0.5);
        }
      }
    }
  }, [grid, plotW, plotH]);

  const xMin = grid.xValues[0] ?? 0;
  const xMax = grid.xValues[grid.xValues.length - 1] ?? 1;
  const yMin = grid.yValues[0] ?? 0;
  const yMax = grid.yValues[grid.yValues.length - 1] ?? 1;

  const hasCurrentMarker =
    typeof currentX === 'number' &&
    Number.isFinite(currentX) &&
    typeof currentY === 'number' &&
    Number.isFinite(currentY);

  const markerX =
    hasCurrentMarker && xMax > xMin
      ? ((currentX - xMin) / (xMax - xMin)) * plotW
      : hasCurrentMarker
        ? plotW / 2
        : -1;
  const markerY =
    hasCurrentMarker && yMax > yMin
      ? plotH - ((currentY - yMin) / (yMax - yMin)) * plotH
      : hasCurrentMarker
        ? plotH / 2
        : -1;

  const xTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count }, (_, i) => xMin + ((xMax - xMin) * i) / (count - 1));
  }, [xMin, xMax]);

  const yTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count }, (_, i) => yMin + ((yMax - yMin) * i) / (count - 1));
  }, [yMin, yMax]);

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const cols = grid.xValues.length;
    const rows = grid.yValues.length;
    if (cols === 0 || rows === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPos = e.clientX - rect.left;
    const yPos = e.clientY - rect.top;
    const xIdx = Math.min(cols - 1, Math.max(0, Math.floor((xPos / plotW) * cols)));
    const yFromTop = Math.min(rows - 1, Math.max(0, Math.floor((yPos / plotH) * rows)));
    const yIdx = rows - 1 - yFromTop;
    const xVal = grid.xValues[xIdx];
    const yVal = grid.yValues[yIdx];
    if (xVal === undefined || yVal === undefined) return;
    setHoverCell({
      xIdx,
      yIdx,
      x: xVal,
      y: yVal,
      value: grid.values[yIdx]?.[xIdx] ?? null,
    });
  };

  const handleClick = () => {
    if (!hoverCell || hoverCell.value === null || !onSelectPoint) return;
    onSelectPoint(hoverCell.x, hoverCell.y);
  };

  const legendFormat = formatLegendValue ?? formatValue;

  return (
    <div ref={containerRef} className="w-full select-none">
      <div className="relative" style={{ width: size.width, height: size.height }}>
        {/* Plot canvas */}
        <div
          className="relative overflow-hidden rounded-[6px] border border-[var(--border-hairline)] cursor-crosshair"
          style={{
            marginLeft: margin.left,
            marginTop: margin.top,
            width: plotW,
            height: plotH,
          }}
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverCell(null)}
          onClick={handleClick}
        >
          <canvas
            ref={canvasRef}
            data-export-chart="true"
            className="block h-full w-full"
            aria-label={ariaLabel ?? `Sensitivity heatmap across ${xLabel} and ${yLabel}`}
          />

          {/* Current (x, y) crosshair marker */}
          {hasCurrentMarker &&
            markerX >= 0 &&
            markerX <= plotW &&
            markerY >= 0 &&
            markerY <= plotH && (
              <div
                className="pointer-events-none absolute"
                style={{
                  left: markerX,
                  top: markerY,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <div className="h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-surface)] bg-[var(--text-primary)]" />
              </div>
            )}

          {/* Hover tooltip */}
          {hoverCell && (
            <div
              className="pointer-events-none absolute z-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-mono-num"
              style={{
                left: Math.min(
                  plotW - 154,
                  Math.max(8, (hoverCell.xIdx / Math.max(1, grid.xValues.length)) * plotW + 10),
                ),
                top: Math.max(
                  8,
                  ((grid.yValues.length - 1 - hoverCell.yIdx) /
                    Math.max(1, grid.yValues.length)) *
                    plotH -
                    54,
                ),
                boxShadow: 'var(--shadow-popover)',
              }}
            >
              <div className="text-[var(--text-primary)] font-medium">
                {hoverCell.value === null
                  ? undefinedLabel
                  : `${valuePrefix}${formatValue(hoverCell.value)}`}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {xShortLabel ? `${xShortLabel} ` : ''}
                {formatX(hoverCell.x)} · {yShortLabel ? `${yShortLabel} ` : ''}
                {formatY(hoverCell.y)}
              </div>
            </div>
          )}
        </div>

        {/* Y axis ticks */}
        <div
          className="pointer-events-none absolute flex flex-col justify-between text-right text-[11px] font-mono-num text-[var(--text-muted)]"
          style={{ left: 0, top: margin.top, width: margin.left - 8, height: plotH }}
        >
          {[...yTicks].reverse().map((tick, i) => (
            <span key={i} className="leading-none">
              {formatY(tick)}
            </span>
          ))}
        </div>

        {/* Y axis label */}
        <div
          className="pointer-events-none absolute text-[11px] text-[var(--text-secondary)]"
          style={{
            left: 12,
            top: margin.top + plotH / 2,
            transform: 'translate(-50%, -50%) rotate(-90deg)',
            whiteSpace: 'nowrap',
          }}
        >
          {yLabel}
        </div>

        {/* X axis ticks */}
        <div
          className="pointer-events-none absolute flex justify-between text-[11px] font-mono-num text-[var(--text-muted)]"
          style={{ left: margin.left, top: margin.top + plotH + 8, width: plotW }}
        >
          {xTicks.map((tick, i) => (
            <span key={i}>{formatX(tick)}</span>
          ))}
        </div>

        {/* X axis label */}
        <div
          className="pointer-events-none absolute text-center text-[11px] text-[var(--text-secondary)]"
          style={{ left: margin.left, top: margin.top + plotH + 26, width: plotW }}
        >
          {xLabel}
        </div>
      </div>

      {/* Quiet color scale legend */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <span className="font-mono-num">{legendFormat(grid.minVal)}</span>
          <div
            className="h-2 w-32 rounded-[2px] border border-[var(--border-hairline)]"
            style={{
              background:
                'linear-gradient(to right, #f0ece4 0%, #1d4e68 50%, #b45309 100%)',
            }}
          />
          <span className="font-mono-num">{legendFormat(grid.clampedMaxVal)}+</span>
        </div>
        {footnote && <span className="font-mono-num text-[11px]">{footnote}</span>}
      </div>
    </div>
  );
}
