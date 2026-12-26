'use client';

import React from 'react';

export interface CalloutBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CalloutPoint {
  x: number;
  y: number;
}

export type CalloutQuadrant =
  | 'top-right'
  | 'bottom-left'
  | 'top-left'
  | 'bottom-right';

export interface ChartCalloutLine {
  text: string;
  fill?: string;
}

export function estimateCalloutWidth(
  lines: string[],
  fontSize = 11,
  padX = 10,
): number {
  const maxChars = lines.reduce((acc, line) => Math.max(acc, line.length), 0);
  // IBM Plex Mono glyph advance ~0.61 * fontSize at 11px (~6.7px/char)
  return Math.ceil(maxChars * fontSize * 0.61 + padX * 2);
}

export function estimateCalloutHeight(
  lineCount: number,
  lineHeight = 15,
  padY = 6,
): number {
  return lineCount * lineHeight + padY * 2;
}

export function boxesOverlap(
  a: CalloutBox,
  b: CalloutBox,
  margin = 8,
): boolean {
  return (
    a.x - margin < b.x + b.width &&
    a.x + a.width + margin > b.x &&
    a.y - margin < b.y + b.height &&
    a.y + a.height + margin > b.y
  );
}

export function pointInsideBox(
  point: CalloutPoint,
  box: CalloutBox,
  margin = 10,
): boolean {
  return (
    point.x >= box.x - margin &&
    point.x <= box.x + box.width + margin &&
    point.y >= box.y - margin &&
    point.y <= box.y + box.height + margin
  );
}

export function clampBox(
  box: CalloutBox,
  innerWidth: number,
  innerHeight: number,
  edgePad = 8,
): CalloutBox {
  const maxX = Math.max(edgePad, innerWidth - box.width - edgePad);
  const maxY = Math.max(edgePad, innerHeight - box.height - edgePad);
  return {
    ...box,
    x: Math.min(maxX, Math.max(edgePad, box.x)),
    y: Math.min(maxY, Math.max(edgePad, box.y)),
  };
}

export function positionInQuadrant(
  target: CalloutPoint,
  width: number,
  height: number,
  quadrant: CalloutQuadrant,
  gapX = 14,
  gapY = 14,
): CalloutBox {
  switch (quadrant) {
    case 'top-right':
      return { x: target.x + gapX, y: target.y - gapY - height, width, height };
    case 'bottom-left':
      return { x: target.x - gapX - width, y: target.y + gapY, width, height };
    case 'top-left':
      return { x: target.x - gapX - width, y: target.y - gapY - height, width, height };
    case 'bottom-right':
    default:
      return { x: target.x + gapX, y: target.y + gapY, width, height };
  }
}

export function closestPointOnBox(
  box: CalloutBox,
  target: CalloutPoint,
): CalloutPoint {
  const x = Math.min(box.x + box.width, Math.max(box.x, target.x));
  const y = Math.min(box.y + box.height, Math.max(box.y, target.y));
  return { x, y };
}

export function resolveCalloutPair(options: {
  anchorTarget: CalloutPoint;
  anchorSize: { width: number; height: number };
  shockTarget?: CalloutPoint | null;
  shockSize?: { width: number; height: number } | null;
  avoidPoints?: CalloutPoint[];
  curveSamples?: CalloutPoint[];
  innerWidth: number;
  innerHeight: number;
  gapX?: number;
  gapY?: number;
  edgePad?: number;
  boxMargin?: number;
}): {
  anchorBox: CalloutBox;
  anchorQuadrant: CalloutQuadrant;
  shockBox: CalloutBox | null;
  shockQuadrant: CalloutQuadrant | null;
} {
  const {
    anchorTarget,
    anchorSize,
    shockTarget,
    shockSize,
    avoidPoints = [],
    curveSamples = [],
    innerWidth,
    innerHeight,
    gapX = 14,
    gapY = 14,
    edgePad = 8,
    boxMargin = 8,
  } = options;

  const scoreBox = (
    rawBox: CalloutBox,
    clampedBox: CalloutBox,
    priorityIndex: number,
    otherBox?: CalloutBox | null,
  ): number => {
    let score = priorityIndex * 30;

    // Strong penalty for colliding with the other callout pill
    if (otherBox && boxesOverlap(clampedBox, otherBox, boxMargin)) {
      score += 50000;
    }

    // Penalize covering target dots
    for (const pt of avoidPoints) {
      if (pointInsideBox(pt, clampedBox, 9)) {
        score += 2500;
      }
    }

    // Penalize overlapping curve points so labels float in open space
    for (const sample of curveSamples) {
      if (pointInsideBox(sample, clampedBox, 4)) {
        score += 45;
      }
    }

    // Penalize boundary clamping drift (prefers naturally open quadrants)
    const drift =
      Math.abs(clampedBox.x - rawBox.x) + Math.abs(clampedBox.y - rawBox.y);
    score += drift * 1.5;

    return score;
  };

  // Bond price-yield curve slopes downward (top-left -> bottom-right),
  // so bottom-left and top-right are the two open quadrants away from the curve.
  const anchorOrder: CalloutQuadrant[] = [
    'bottom-left',
    'top-right',
    'top-left',
    'bottom-right',
  ];

  let bestAnchorBox = clampBox(
    positionInQuadrant(anchorTarget, anchorSize.width, anchorSize.height, 'bottom-left', gapX, gapY),
    innerWidth,
    innerHeight,
    edgePad,
  );
  let bestAnchorQuad: CalloutQuadrant = 'bottom-left';
  let bestAnchorScore = Number.POSITIVE_INFINITY;

  for (const [i, quad] of anchorOrder.entries()) {
    const raw = positionInQuadrant(
      anchorTarget,
      anchorSize.width,
      anchorSize.height,
      quad,
      gapX,
      gapY,
    );
    const clamped = clampBox(raw, innerWidth, innerHeight, edgePad);
    const score = scoreBox(raw, clamped, i);
    if (score < bestAnchorScore) {
      bestAnchorScore = score;
      bestAnchorBox = clamped;
      bestAnchorQuad = quad;
    }
  }

  if (!shockTarget || !shockSize) {
    return {
      anchorBox: bestAnchorBox,
      anchorQuadrant: bestAnchorQuad,
      shockBox: null,
      shockQuadrant: null,
    };
  }

  // Prefer the quadrant opposite the anchor pill
  const oppositeMap: Record<CalloutQuadrant, CalloutQuadrant> = {
    'bottom-left': 'top-right',
    'top-right': 'bottom-left',
    'top-left': 'bottom-right',
    'bottom-right': 'top-left',
  };
  const preferredShock = oppositeMap[bestAnchorQuad];
  const baseShockOrder: CalloutQuadrant[] = [
    'top-right',
    'bottom-left',
    'bottom-right',
    'top-left',
  ];
  const shockOrder: CalloutQuadrant[] = [
    preferredShock,
    ...baseShockOrder.filter((q) => q !== preferredShock),
  ];

  let bestShockBox = clampBox(
    positionInQuadrant(shockTarget, shockSize.width, shockSize.height, preferredShock, gapX, gapY),
    innerWidth,
    innerHeight,
    edgePad,
  );
  let bestShockQuad: CalloutQuadrant = preferredShock;
  let bestShockScore = Number.POSITIVE_INFINITY;

  for (const [i, quad] of shockOrder.entries()) {
    const raw = positionInQuadrant(
      shockTarget,
      shockSize.width,
      shockSize.height,
      quad,
      gapX,
      gapY,
    );
    const clamped = clampBox(raw, innerWidth, innerHeight, edgePad);
    const score = scoreBox(raw, clamped, i, bestAnchorBox);
    if (score < bestShockScore) {
      bestShockScore = score;
      bestShockBox = clamped;
      bestShockQuad = quad;
    }
  }

  // Final deterministic vertical nudge if all quadrants still collide (e.g. tiny viewport)
  if (boxesOverlap(bestAnchorBox, bestShockBox, boxMargin)) {
    const aboveCandidate = clampBox(
      {
        ...bestShockBox,
        y: bestAnchorBox.y - boxMargin - bestShockBox.height,
      },
      innerWidth,
      innerHeight,
      edgePad,
    );
    const belowCandidate = clampBox(
      {
        ...bestShockBox,
        y: bestAnchorBox.y + bestAnchorBox.height + boxMargin,
      },
      innerWidth,
      innerHeight,
      edgePad,
    );

    if (!boxesOverlap(bestAnchorBox, aboveCandidate, boxMargin)) {
      bestShockBox = aboveCandidate;
    } else if (!boxesOverlap(bestAnchorBox, belowCandidate, boxMargin)) {
      bestShockBox = belowCandidate;
    } else {
      // Pick whichever candidate gives larger vertical separation
      const aboveGap = Math.abs(
        aboveCandidate.y + aboveCandidate.height - bestAnchorBox.y,
      );
      const belowGap = Math.abs(
        belowCandidate.y - (bestAnchorBox.y + bestAnchorBox.height),
      );
      bestShockBox = aboveGap >= belowGap ? aboveCandidate : belowCandidate;
    }
  }

  return {
    anchorBox: bestAnchorBox,
    anchorQuadrant: bestAnchorQuad,
    shockBox: bestShockBox,
    shockQuadrant: bestShockQuad,
  };
}

interface ChartCalloutProps {
  box: CalloutBox;
  target: CalloutPoint;
  lines: ChartCalloutLine[];
  fontSize?: number;
  lineHeight?: number;
  padX?: number;
  padY?: number;
  stroke?: string;
}

export function ChartCallout({
  box,
  target,
  lines,
  fontSize = 11,
  lineHeight = 15,
  padX = 10,
  padY = 6,
  stroke = 'var(--border-hairline)',
}: ChartCalloutProps) {
  const showLeader = !pointInsideBox(target, box, 2);
  const edge = closestPointOnBox(box, target);

  return (
    <g pointerEvents="none">
      {showLeader && (
        <line
          x1={edge.x}
          y1={edge.y}
          x2={target.x}
          y2={target.y}
          stroke="var(--border-strong)"
          strokeWidth={1}
        />
      )}
      <rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        rx={6}
        ry={6}
        fill="var(--bg-surface)"
        fillOpacity={0.94}
        stroke={stroke}
        strokeWidth={1}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(31, 27, 22, 0.08))' }}
      />
      {lines.map((line, idx) => (
        <text
          key={idx}
          x={box.x + padX}
          y={box.y + padY + idx * lineHeight + fontSize * 0.88}
          fontSize={fontSize}
          fontFamily="var(--font-mono)"
          fill={line.fill ?? 'var(--text-primary)'}
        >
          {line.text}
        </text>
      ))}
    </g>
  );
}
