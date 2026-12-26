'use client';

import React from 'react';

/**
 * Shared SVG pill callout renderer and collision-free layout solver for all
 * CharterPlot charts (existing and future).
 *
 * Typical usage in any chart component:
 * ```tsx
 * const callouts = resolveCalloutLayout({
 *   requests: [{ id: 'p', target: { x, y }, lines: [{ text: 'P*' }] }],
 *   avoidPoints: [...],
 *   avoidBoxes: [...],
 *   curveSamples: [...],
 *   innerWidth,
 *   innerHeight,
 * });
 * ...
 * {!isCompact && <ChartCalloutLayer callouts={callouts} />}
 * ```
 */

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

export type CalloutPlacement =
  | CalloutQuadrant
  | 'above'
  | 'below'
  | 'left'
  | 'right';

export interface ChartCalloutLine {
  text: string;
  fill?: string;
}

export interface CalloutRequest {
  id: string;
  target: CalloutPoint;
  lines: ChartCalloutLine[];
  preferredPlacements?: CalloutPlacement[];
  priority?: number;
  fontSize?: number;
  lineHeight?: number;
  padX?: number;
  padY?: number;
  gapX?: number;
  gapY?: number;
  stroke?: string;
  showLeader?: boolean;
}

export interface ResolvedCallout {
  id: string;
  box: CalloutBox;
  placement: CalloutPlacement;
  target: CalloutPoint;
  lines: ChartCalloutLine[];
  fontSize: number;
  lineHeight: number;
  padX: number;
  padY: number;
  stroke?: string;
  showLeader?: boolean;
}

const DEFAULT_PLACEMENTS: CalloutPlacement[] = [
  'top-right',
  'bottom-left',
  'top-left',
  'bottom-right',
  'above',
  'below',
  'right',
  'left',
];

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

export function positionAtPlacement(
  target: CalloutPoint,
  width: number,
  height: number,
  placement: CalloutPlacement,
  gapX = 14,
  gapY = 14,
): CalloutBox {
  switch (placement) {
    case 'top-right':
      return { x: target.x + gapX, y: target.y - gapY - height, width, height };
    case 'bottom-left':
      return { x: target.x - gapX - width, y: target.y + gapY, width, height };
    case 'top-left':
      return { x: target.x - gapX - width, y: target.y - gapY - height, width, height };
    case 'bottom-right':
      return { x: target.x + gapX, y: target.y + gapY, width, height };
    case 'above':
      return { x: target.x - width / 2, y: target.y - gapY - height, width, height };
    case 'below':
      return { x: target.x - width / 2, y: target.y + gapY, width, height };
    case 'left':
      return { x: target.x - gapX - width, y: target.y - height / 2, width, height };
    case 'right':
    default:
      return { x: target.x + gapX, y: target.y - height / 2, width, height };
  }
}

export function positionInQuadrant(
  target: CalloutPoint,
  width: number,
  height: number,
  quadrant: CalloutQuadrant,
  gapX = 14,
  gapY = 14,
): CalloutBox {
  return positionAtPlacement(target, width, height, quadrant, gapX, gapY);
}

export function closestPointOnBox(
  box: CalloutBox,
  target: CalloutPoint,
): CalloutPoint {
  const x = Math.min(box.x + box.width, Math.max(box.x, target.x));
  const y = Math.min(box.y + box.height, Math.max(box.y, target.y));
  return { x, y };
}

/**
 * General-purpose collision-free layout solver for any number of SVG callout pills.
 * Places higher-priority callouts first, avoids previously placed pills, marker dots,
 * obstacle boxes (e.g. bars), and curve samples, and clamps strictly within plot bounds.
 */
export function resolveCalloutLayout(options: {
  requests: CalloutRequest[];
  avoidPoints?: CalloutPoint[];
  avoidBoxes?: CalloutBox[];
  curveSamples?: CalloutPoint[];
  innerWidth: number;
  innerHeight: number;
  edgePad?: number;
  boxMargin?: number;
  pointMargin?: number;
}): ResolvedCallout[] {
  const {
    requests,
    avoidPoints = [],
    avoidBoxes = [],
    curveSamples = [],
    innerWidth,
    innerHeight,
    edgePad = 8,
    boxMargin = 8,
    pointMargin = 9,
  } = options;

  const indexed = requests.map((req, order) => ({ req, order }));
  indexed.sort((a, b) => {
    const pDiff = (b.req.priority ?? 0) - (a.req.priority ?? 0);
    return pDiff !== 0 ? pDiff : a.order - b.order;
  });

  const placedBoxes: CalloutBox[] = [];
  const resultsByOrder = new Map<number, ResolvedCallout>();

  const scoreCandidate = (
    rawBox: CalloutBox,
    clampedBox: CalloutBox,
    target: CalloutPoint,
    priorityIndex: number,
  ): number => {
    let score = priorityIndex * 28;

    // Hard preference: never overlap already placed callout pills
    for (const placed of placedBoxes) {
      if (boxesOverlap(clampedBox, placed, boxMargin)) {
        score += 50000;
      }
    }

    // Avoid covering data marker dots
    for (const pt of avoidPoints) {
      if (pointInsideBox(pt, clampedBox, pointMargin)) {
        score += 2500;
      }
    }

    // Avoid covering solid geometry (e.g. bar rects)
    for (const obstacle of avoidBoxes) {
      if (boxesOverlap(clampedBox, obstacle, 2)) {
        score += 1800;
      }
    }

    // Prefer open space away from curves
    for (const sample of curveSamples) {
      if (pointInsideBox(sample, clampedBox, 4)) {
        score += 45;
      }
    }

    // Prefer minimal shift from ideal anchor offset & short leader line
    const drift =
      Math.abs(clampedBox.x - rawBox.x) + Math.abs(clampedBox.y - rawBox.y);
    const edge = closestPointOnBox(clampedBox, target);
    const dist = Math.hypot(edge.x - target.x, edge.y - target.y);
    score += drift * 1.5 + dist * 0.35;

    return score;
  };

  for (const { req, order } of indexed) {
    const fontSize = req.fontSize ?? 11;
    const lineHeight = req.lineHeight ?? 15;
    const padX = req.padX ?? 10;
    const padY = req.padY ?? 6;
    const gapX = req.gapX ?? 14;
    const gapY = req.gapY ?? 14;

    const width = estimateCalloutWidth(
      req.lines.map((l) => l.text),
      fontSize,
      padX,
    );
    const height = estimateCalloutHeight(req.lines.length, lineHeight, padY);

    const preferred = req.preferredPlacements ?? DEFAULT_PLACEMENTS;
    const placementOrder: CalloutPlacement[] = [
      ...preferred,
      ...DEFAULT_PLACEMENTS.filter((p) => !preferred.includes(p)),
    ];

    let bestBox = clampBox(
      positionAtPlacement(req.target, width, height, placementOrder[0] ?? 'top-right', gapX, gapY),
      innerWidth,
      innerHeight,
      edgePad,
    );
    let bestPlacement: CalloutPlacement = placementOrder[0] ?? 'top-right';
    let bestScore = Number.POSITIVE_INFINITY;

    for (const [i, placement] of placementOrder.entries()) {
      const raw = positionAtPlacement(req.target, width, height, placement, gapX, gapY);
      const clamped = clampBox(raw, innerWidth, innerHeight, edgePad);
      const score = scoreCandidate(raw, clamped, req.target, i);
      if (score < bestScore) {
        bestScore = score;
        bestBox = clamped;
        bestPlacement = placement;
      }
    }

    // If every standard placement still collides with a placed pill, search
    // adjacent vertical/horizontal slots just outside each colliding box.
    if (placedBoxes.some((b) => boxesOverlap(bestBox, b, boxMargin))) {
      const nudgeCandidates: CalloutBox[] = [];
      for (const other of placedBoxes) {
        if (!boxesOverlap(bestBox, other, boxMargin)) continue;
        nudgeCandidates.push(
          { x: bestBox.x, y: other.y - boxMargin - height, width, height },
          { x: bestBox.x, y: other.y + other.height + boxMargin, width, height },
          { x: other.x - boxMargin - width, y: bestBox.y, width, height },
          { x: other.x + other.width + boxMargin, y: bestBox.y, width, height },
        );
      }

      // Add a small fallback grid ring around the target for very crowded plots
      const stepX = width + boxMargin;
      const stepY = height + boxMargin;
      for (const dy of [-stepY * 1.5, -stepY, 0, stepY, stepY * 1.5]) {
        for (const dx of [-stepX, 0, stepX]) {
          if (dx === 0 && dy === 0) continue;
          nudgeCandidates.push({
            x: req.target.x - width / 2 + dx,
            y: req.target.y - height / 2 + dy,
            width,
            height,
          });
        }
      }

      for (const raw of nudgeCandidates) {
        const clamped = clampBox(raw, innerWidth, innerHeight, edgePad);
        const score = scoreCandidate(raw, clamped, req.target, placementOrder.length);
        if (score < bestScore) {
          bestScore = score;
          bestBox = clamped;
        }
      }
    }

    placedBoxes.push(bestBox);
    resultsByOrder.set(order, {
      id: req.id,
      box: bestBox,
      placement: bestPlacement,
      target: req.target,
      lines: req.lines,
      fontSize,
      lineHeight,
      padX,
      padY,
      stroke: req.stroke,
      showLeader: req.showLeader,
    });
  }

  return requests.map((_, order) => resultsByOrder.get(order)!);
}

/**
 * Convenience wrapper for two opposite-side callouts on downward-sloping curves
 * (e.g. bond price–yield convexity anchor + shocked point).
 */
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
    if (otherBox && boxesOverlap(clampedBox, otherBox, boxMargin)) {
      score += 50000;
    }
    for (const pt of avoidPoints) {
      if (pointInsideBox(pt, clampedBox, 9)) {
        score += 2500;
      }
    }
    for (const sample of curveSamples) {
      if (pointInsideBox(sample, clampedBox, 4)) {
        score += 45;
      }
    }
    const drift =
      Math.abs(clampedBox.x - rawBox.x) + Math.abs(clampedBox.y - rawBox.y);
    score += drift * 1.5;
    return score;
  };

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

  if (boxesOverlap(bestAnchorBox, bestShockBox, boxMargin)) {
    const aboveCandidate = clampBox(
      { ...bestShockBox, y: bestAnchorBox.y - boxMargin - bestShockBox.height },
      innerWidth,
      innerHeight,
      edgePad,
    );
    const belowCandidate = clampBox(
      { ...bestShockBox, y: bestAnchorBox.y + bestAnchorBox.height + boxMargin },
      innerWidth,
      innerHeight,
      edgePad,
    );

    if (!boxesOverlap(bestAnchorBox, aboveCandidate, boxMargin)) {
      bestShockBox = aboveCandidate;
    } else if (!boxesOverlap(bestAnchorBox, belowCandidate, boxMargin)) {
      bestShockBox = belowCandidate;
    } else {
      const aboveGap = Math.abs(aboveCandidate.y + aboveCandidate.height - bestAnchorBox.y);
      const belowGap = Math.abs(belowCandidate.y - (bestAnchorBox.y + bestAnchorBox.height));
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
  showLeader?: boolean;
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
  showLeader,
}: ChartCalloutProps) {
  const edge = closestPointOnBox(box, target);
  const leaderDist = Math.hypot(edge.x - target.x, edge.y - target.y);
  const shouldDrawLeader =
    showLeader !== undefined ? showLeader : !pointInsideBox(target, box, 2) && leaderDist > 2;

  return (
    <g pointerEvents="none">
      {shouldDrawLeader && (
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

export function ChartCalloutLayer({ callouts }: { callouts: ResolvedCallout[] }) {
  return (
    <>
      {callouts.map((c) => (
        <ChartCallout
          key={c.id}
          box={c.box}
          target={c.target}
          lines={c.lines}
          fontSize={c.fontSize}
          lineHeight={c.lineHeight}
          padX={c.padX}
          padY={c.padY}
          stroke={c.stroke}
          showLeader={c.showLeader}
        />
      ))}
    </>
  );
}
