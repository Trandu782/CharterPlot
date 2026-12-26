import { describe, expect, it } from 'vitest';
import { scaleLinear } from '@visx/scale';
import {
  boxesOverlap,
  estimateCalloutHeight,
  estimateCalloutWidth,
  resolveCalloutPair,
} from './ChartCallout';
import { bondConvexityDefinition } from '@/visualizers/fi-bond-convexity/definition';
import { computeBondAnalytics, DEFAULT_BOND_PARAMS } from '@/math/fixed-income/bond-pricing';

describe('ChartCallout collision avoidance', () => {
  const viewports = [
    { innerWidth: 680, innerHeight: 312 },
    { innerWidth: 460, innerHeight: 280 },
  ];
  const shocks = [-350, -200, -25, -3, 0, 5, 25, 150, 350];

  it('keeps anchor and shock callouts non-overlapping and strictly inside plot bounds across all presets and shocks', () => {
    for (const vp of viewports) {
      for (const preset of bondConvexityDefinition.presets) {
        for (const shock of shocks) {
          const params = {
            ...DEFAULT_BOND_PARAMS,
            ...preset.params,
            yieldShockBps: shock,
          };
          const computed = computeBondAnalytics(params);
          const points = computed.curvePoints;
          const xMin = points[0]?.ytm ?? 0;
          const xMax = points[points.length - 1]?.ytm ?? 0.1;
          const allY = points.flatMap((p) => [p.exactPrice, p.tangentPrice]);
          const rawMinY = Math.min(...allY);
          const rawMaxY = Math.max(...allY);
          const yPad = Math.max(4, (rawMaxY - rawMinY) * 0.12);
          const yMin = Math.max(0, rawMinY - yPad);
          const yMax = rawMaxY + yPad;

          const xScale = scaleLinear<number>({
            domain: [xMin, xMax],
            range: [0, vp.innerWidth],
          });
          const yScale = scaleLinear<number>({
            domain: [yMin, yMax],
            range: [vp.innerHeight, 0],
            nice: true,
          });

          const anchorText = `y₀ ${(params.ytm * 100).toFixed(2)}%`;
          const shockLines = [
            `Exact $${computed.exactShockedPrice.toFixed(2)}`,
            `+$${computed.convexityDollarGain.toFixed(2)} vs tangent`,
          ];
          const hasShock = Math.abs(shock) > 0;

          const { anchorBox, shockBox } = resolveCalloutPair({
            anchorTarget: { x: xScale(params.ytm), y: yScale(computed.price) },
            anchorSize: {
              width: estimateCalloutWidth([anchorText]),
              height: estimateCalloutHeight(1),
            },
            shockTarget: hasShock
              ? { x: xScale(computed.shockedYtm), y: yScale(computed.exactShockedPrice) }
              : null,
            shockSize: hasShock
              ? {
                  width: estimateCalloutWidth(shockLines),
                  height: estimateCalloutHeight(2),
                }
              : null,
            avoidPoints: hasShock
              ? [
                  { x: xScale(params.ytm), y: yScale(computed.price) },
                  { x: xScale(computed.shockedYtm), y: yScale(computed.exactShockedPrice) },
                  { x: xScale(computed.shockedYtm), y: yScale(computed.durationOnlyPrice) },
                ]
              : [{ x: xScale(params.ytm), y: yScale(computed.price) }],
            curveSamples: points
              .filter((_, idx) => idx % 4 === 0)
              .map((p) => ({ x: xScale(p.ytm), y: yScale(p.exactPrice) })),
            innerWidth: vp.innerWidth,
            innerHeight: vp.innerHeight,
          });

          expect(anchorBox.x).toBeGreaterThanOrEqual(8);
          expect(anchorBox.y).toBeGreaterThanOrEqual(8);
          expect(anchorBox.x + anchorBox.width).toBeLessThanOrEqual(vp.innerWidth - 8);
          expect(anchorBox.y + anchorBox.height).toBeLessThanOrEqual(vp.innerHeight - 8);

          if (!hasShock) {
            expect(shockBox).toBeNull();
          } else {
            expect(shockBox).not.toBeNull();
            if (shockBox) {
              expect(shockBox.x).toBeGreaterThanOrEqual(8);
              expect(shockBox.y).toBeGreaterThanOrEqual(8);
              expect(shockBox.x + shockBox.width).toBeLessThanOrEqual(vp.innerWidth - 8);
              expect(shockBox.y + shockBox.height).toBeLessThanOrEqual(vp.innerHeight - 8);
              expect(boxesOverlap(anchorBox, shockBox, 8)).toBe(false);
            }
          }
        }
      }
    }
  });
});
