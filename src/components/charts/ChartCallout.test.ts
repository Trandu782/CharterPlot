import { describe, expect, it } from 'vitest';
import { scaleBand, scaleLinear } from '@visx/scale';
import {
  boxesOverlap,
  estimateCalloutHeight,
  estimateCalloutWidth,
  resolveCalloutLayout,
  resolveCalloutPair,
  type CalloutBox,
  type CalloutRequest,
} from './ChartCallout';
import { bondConvexityDefinition } from '@/visualizers/fi-bond-convexity/definition';
import { computeBondAnalytics, DEFAULT_BOND_PARAMS } from '@/math/fixed-income/bond-pricing';
import { twoAssetCalDefinition } from '@/visualizers/pm-two-asset-cal/definition';
import {
  computeTwoAssetModel,
  DEFAULT_TWO_ASSET_PARAMS,
} from '@/math/portfolio/two-asset-frontier';
import { twoStageDcfDefinition } from '@/visualizers/eq-two-stage-dcf/definition';
import { computeTwoStageDcf, DEFAULT_DCF_PARAMS } from '@/math/equities/dcf-growth';

describe('ChartCallout collision avoidance', () => {
  const viewports = [
    { innerWidth: 680, innerHeight: 312 },
    { innerWidth: 460, innerHeight: 280 },
  ];
  const shocks = [-350, -200, -25, -3, 0, 5, 25, 150, 350];

  it('keeps bond anchor and shock callouts non-overlapping and strictly inside plot bounds across all presets and shocks', () => {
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

  it('keeps all 6 Two-Asset CAL callouts non-overlapping and in-bounds across all presets', () => {
    for (const preset of twoAssetCalDefinition.presets) {
      const params = { ...DEFAULT_TWO_ASSET_PARAMS, ...preset.params } as typeof DEFAULT_TWO_ASSET_PARAMS;
      const computed = computeTwoAssetModel(params);
      const innerWidth = 680;
      const innerHeight = 312;
      const xScale = scaleLinear<number>({
        domain: [0, computed.maxPlotVol],
        range: [0, innerWidth],
        nice: true,
      });
      const yScale = scaleLinear<number>({
        domain: [computed.minPlotReturn, computed.maxPlotReturn],
        range: [innerHeight, 0],
        nice: true,
      });

      const resolved = resolveCalloutLayout({
        requests: [
          {
            id: 'optimal',
            target: { x: xScale(computed.optimalComplete.volatility), y: yScale(computed.optimalComplete.expectedReturn) },
            lines: [{ text: 'C*' }],
            priority: 6,
            padX: 7,
            padY: 3,
            lineHeight: 13,
          },
          {
            id: 'tangency',
            target: { x: xScale(computed.tangency.volatility), y: yScale(computed.tangency.expectedReturn) },
            lines: [{ text: 'P*' }],
            priority: 5,
            padX: 7,
            padY: 3,
            lineHeight: 13,
          },
          {
            id: 'mvp',
            target: { x: xScale(computed.mvp.volatility), y: yScale(computed.mvp.expectedReturn) },
            lines: [{ text: 'MVP' }],
            priority: 4,
            padX: 7,
            padY: 3,
            lineHeight: 13,
          },
          {
            id: 'rf',
            target: { x: xScale(0), y: yScale(params.riskFreeRate) },
            lines: [{ text: 'R_f' }],
            priority: 3,
            padX: 7,
            padY: 3,
            lineHeight: 13,
          },
          {
            id: 'asset-1',
            target: { x: xScale(computed.asset1Point.volatility), y: yScale(computed.asset1Point.expectedReturn) },
            lines: [{ text: 'Asset 1' }],
            priority: 2,
            padX: 7,
            padY: 3,
            lineHeight: 13,
          },
          {
            id: 'asset-2',
            target: { x: xScale(computed.asset2Point.volatility), y: yScale(computed.asset2Point.expectedReturn) },
            lines: [{ text: 'Asset 2' }],
            priority: 1,
            padX: 7,
            padY: 3,
            lineHeight: 13,
          },
        ],
        innerWidth,
        innerHeight,
        boxMargin: 6,
        edgePad: 8,
      });

      expect(resolved).toHaveLength(6);
      for (let i = 0; i < resolved.length; i++) {
        const a = resolved[i]!.box;
        expect(a.x).toBeGreaterThanOrEqual(8);
        expect(a.y).toBeGreaterThanOrEqual(8);
        expect(a.x + a.width).toBeLessThanOrEqual(innerWidth - 8);
        expect(a.y + a.height).toBeLessThanOrEqual(innerHeight - 8);
        for (let j = i + 1; j < resolved.length; j++) {
          expect(boxesOverlap(a, resolved[j]!.box, 6)).toBe(false);
        }
      }
    }
  });

  it('keeps Two-Stage DCF bar value pills non-overlapping and in-bounds across all presets and n=10', () => {
    const cases = [
      ...twoStageDcfDefinition.presets.map(
        (p) => ({ ...DEFAULT_DCF_PARAMS, ...p.params }) as typeof DEFAULT_DCF_PARAMS,
      ),
      { ...DEFAULT_DCF_PARAMS, highGrowthYears: 10 },
    ];

    for (const params of cases) {
      const computed = computeTwoStageDcf(params);
      const bars = computed.cashFlows;
      const innerWidth = 680;
      const innerHeight = 250;
      const maxPv = Math.max(10, ...bars.map((b) => b.presentValue));
      const xScale = scaleBand<string>({
        domain: bars.map((b) => b.label),
        range: [0, innerWidth],
        padding: 0.28,
      });
      const yScale = scaleLinear<number>({
        domain: [0, maxPv * 1.24],
        range: [innerHeight, 0],
        nice: true,
      });

      const avoidBoxes: CalloutBox[] = [];
      const requests: CalloutRequest[] = [];
      for (const bar of bars) {
        const bx = xScale(bar.label) ?? 0;
        const bw = xScale.bandwidth();
        const by = yScale(bar.presentValue);
        const bh = Math.max(0, innerHeight - by);
        avoidBoxes.push({ x: bx, y: by, width: bw, height: bh });
        requests.push({
          id: bar.label,
          target: { x: bx + bw / 2, y: by },
          lines: [{ text: `$${bar.presentValue.toFixed(1)}` }],
          preferredPlacements: ['above', 'below'],
          priority: bar.kind === 'terminal' ? 10 : 1,
          padX: 5,
          padY: 3,
          lineHeight: 13,
          gapX: 0,
          gapY: 6,
        });
      }

      const resolved = resolveCalloutLayout({
        requests,
        avoidBoxes,
        innerWidth,
        innerHeight,
        boxMargin: 4,
        edgePad: 6,
      });

      for (let i = 0; i < resolved.length; i++) {
        const a = resolved[i]!.box;
        expect(a.x).toBeGreaterThanOrEqual(6);
        expect(a.y).toBeGreaterThanOrEqual(6);
        expect(a.x + a.width).toBeLessThanOrEqual(innerWidth - 6);
        expect(a.y + a.height).toBeLessThanOrEqual(innerHeight - 6);
        for (let j = i + 1; j < resolved.length; j++) {
          expect(boxesOverlap(a, resolved[j]!.box, 4)).toBe(false);
        }
      }
    }
  });
});
