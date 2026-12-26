'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { DcfSensitivityGrid } from '@/math/equities/dcf-growth';

interface Heatmap2DProps {
  grid: DcfSensitivityGrid;
  currentRe: number;
  currentGl: number;
  marketPrice: number;
  onSelectPoint?: (re: number, gl: number) => void;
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
  currentRe,
  currentGl,
  marketPrice,
  onSelectPoint,
  height = 380,
}: Heatmap2DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 640, height });
  const [hoverCell, setHoverCell] = useState<{
    rIdx: number;
    gIdx: number;
    re: number;
    gl: number;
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
    const cols = grid.reValues.length;
    const rows = grid.glValues.length;
    const cellW = plotW / cols;
    const cellH = plotH / rows;
    const span = Math.max(1, grid.clampedMaxVal - grid.minVal);

    ctx.fillStyle = isDark ? '#1c1a18' : '#fdfbf7';
    ctx.fillRect(0, 0, plotW, plotH);

    for (let g = 0; g < rows; g++) {
      // Higher g_l at top
      const y = (rows - 1 - g) * cellH;
      for (let r = 0; r < cols; r++) {
        const x = r * cellW;
        const val = grid.values[g]?.[r] ?? null;
        if (val === null) {
          ctx.fillStyle = isDark ? 'rgba(239,233,222,0.04)' : 'rgba(31,27,22,0.05)';
          ctx.fillRect(x, y, cellW + 0.5, cellH + 0.5);
          // Subtle diagonal hatch line for undefined domain (g_l >= r_e)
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

  const reMin = grid.reValues[0] ?? 0.04;
  const reMax = grid.reValues[grid.reValues.length - 1] ?? 0.16;
  const glMin = grid.glValues[0] ?? 0;
  const glMax = grid.glValues[grid.glValues.length - 1] ?? 0.1;

  const markerX =
    reMax > reMin ? ((currentRe - reMin) / (reMax - reMin)) * plotW : plotW / 2;
  const markerY =
    glMax > glMin ? plotH - ((currentGl - glMin) / (glMax - glMin)) * plotH : plotH / 2;

  const reTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count }, (_, i) => reMin + ((reMax - reMin) * i) / (count - 1));
  }, [reMin, reMax]);

  const glTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count }, (_, i) => glMin + ((glMax - glMin) * i) / (count - 1));
  }, [glMin, glMax]);

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const cols = grid.reValues.length;
    const rows = grid.glValues.length;
    const rIdx = Math.min(cols - 1, Math.max(0, Math.floor((x / plotW) * cols)));
    const gFromTop = Math.min(rows - 1, Math.max(0, Math.floor((y / plotH) * rows)));
    const gIdx = rows - 1 - gFromTop;
    setHoverCell({
      rIdx,
      gIdx,
      re: grid.reValues[rIdx] ?? currentRe,
      gl: grid.glValues[gIdx] ?? currentGl,
      value: grid.values[gIdx]?.[rIdx] ?? null,
    });
  };

  const handleClick = () => {
    if (!hoverCell || hoverCell.value === null || !onSelectPoint) return;
    onSelectPoint(
      Math.round(hoverCell.re * 400) / 400,
      Math.round(hoverCell.gl * 400) / 400,
    );
  };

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
            aria-label="Sensitivity heatmap of intrinsic value across required return and long-term growth"
          />

          {/* Current (r_e, g_l) crosshair marker */}
          {markerX >= 0 && markerX <= plotW && markerY >= 0 && markerY <= plotH && (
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
                left: Math.min(plotW - 154, Math.max(8, (hoverCell.rIdx / grid.reValues.length) * plotW + 10)),
                top: Math.max(8, ((grid.glValues.length - 1 - hoverCell.gIdx) / grid.glValues.length) * plotH - 54),
                boxShadow: 'var(--shadow-popover)',
              }}
            >
              <div className="text-[var(--text-primary)] font-medium">
                {hoverCell.value === null
                  ? 'Undefined (gₗ ≥ rₑ)'
                  : `IV₀ $${hoverCell.value.toFixed(2)}`}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                rₑ {(hoverCell.re * 100).toFixed(2)}% · gₗ {(hoverCell.gl * 100).toFixed(2)}%
              </div>
            </div>
          )}
        </div>

        {/* Y axis ticks (g_l) */}
        <div
          className="pointer-events-none absolute flex flex-col justify-between text-right text-[11px] font-mono-num text-[var(--text-muted)]"
          style={{ left: 0, top: margin.top, width: margin.left - 8, height: plotH }}
        >
          {[...glTicks].reverse().map((tick, i) => (
            <span key={i} className="leading-none">
              {(tick * 100).toFixed(1)}%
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
          Long-term growth (gₗ)
        </div>

        {/* X axis ticks (r_e) */}
        <div
          className="pointer-events-none absolute flex justify-between text-[11px] font-mono-num text-[var(--text-muted)]"
          style={{ left: margin.left, top: margin.top + plotH + 8, width: plotW }}
        >
          {reTicks.map((tick, i) => (
            <span key={i}>{(tick * 100).toFixed(1)}%</span>
          ))}
        </div>

        {/* X axis label */}
        <div
          className="pointer-events-none absolute text-center text-[11px] text-[var(--text-secondary)]"
          style={{ left: margin.left, top: margin.top + plotH + 26, width: plotW }}
        >
          Required return on equity (rₑ) · Click any valid cell to jump
        </div>
      </div>

      {/* Quiet color scale legend */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <span className="font-mono-num">${grid.minVal.toFixed(0)}</span>
          <div
            className="h-2 w-32 rounded-[2px] border border-[var(--border-hairline)]"
            style={{
              background:
                'linear-gradient(to right, #f0ece4 0%, #1d4e68 50%, #b45309 100%)',
            }}
          />
          <span className="font-mono-num">${grid.clampedMaxVal.toFixed(0)}+</span>
        </div>
        <span className="font-mono-num text-[11px]">
          Hatched region: gₗ ≥ rₑ − 25 bps (divergent) · P₀ = ${marketPrice.toFixed(2)}
        </span>
      </div>
    </div>
  );
}
