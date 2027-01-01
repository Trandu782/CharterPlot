'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface PlotMargin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface PlotFrameProps {
  title: string;
  height?: number;
  minHeight?: number;
  margin?: PlotMargin;
  children: (dims: {
    width: number;
    height: number;
    innerWidth: number;
    innerHeight: number;
    margin: PlotMargin;
    isCompact: boolean;
  }) => React.ReactNode;
  className?: string;
}

const DEFAULT_MARGIN: PlotMargin = { top: 20, right: 24, bottom: 62, left: 60 };

export function PlotFrame({
  title,
  height = 380,
  minHeight = 260,
  margin = DEFAULT_MARGIN,
  children,
  className = '',
}: PlotFrameProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(680);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const update = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next > 0) {
        setMeasuredWidth(next);
      }
    };

    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isCompact = measuredWidth < 460;
  const isCompactHeight = height <= 220;
  const compactBottom =
    margin.bottom >= 40
      ? Math.max(Math.min(margin.bottom, 62), 58)
      : margin.bottom;
  const effectiveMargin: PlotMargin =
    isCompact || isCompactHeight
      ? {
          top: Math.min(margin.top, isCompactHeight ? 10 : 18),
          right: Math.min(margin.right, 14),
          bottom: isCompactHeight ? compactBottom : Math.min(margin.bottom, 60),
          left: Math.min(margin.left, 46),
        }
      : margin;

  const effectiveMinHeight = Math.min(minHeight, height);
  const effectiveHeight = isCompactHeight
    ? height
    : isCompact
      ? height <= 260
        ? height
        : Math.max(effectiveMinHeight, Math.round(height * 0.76))
      : height;
  const innerWidth = Math.max(120, measuredWidth - effectiveMargin.left - effectiveMargin.right);
  const innerHeight = Math.max(80, effectiveHeight - effectiveMargin.top - effectiveMargin.bottom);

  return (
    <div
      ref={wrapperRef}
      className={`viz-plot-frame w-full select-none ${className}`}
      style={{ minHeight: effectiveHeight }}
    >
      <svg
        data-export-chart="true"
        role="img"
        aria-label={title}
        width={measuredWidth}
        height={effectiveHeight}
        viewBox={`0 0 ${measuredWidth} ${effectiveHeight}`}
        className="block w-full overflow-visible"
      >
        <title>{title}</title>
        {children({
          width: measuredWidth,
          height: effectiveHeight,
          innerWidth,
          innerHeight,
          margin: effectiveMargin,
          isCompact,
        })}
      </svg>
    </div>
  );
}
