import { describe, expect, it } from 'vitest';
import katex from 'katex';
import type { VisualizerDefinition } from '@/engine/schema';
import { getDefaultParams } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import {
  computeAssetImpairment,
  computeAssetImpairmentGrid,
  computeGoodwillAllocation,
  computeImpairmentReversal,
  DEFAULT_ASSET_IMPAIRMENT_PARAMS,
  MIN_RG_SPREAD,
  type AssetImpairmentParams,
} from './asset-impairment-comparator';
import { assetImpairmentComparatorDefinition } from '@/visualizers/fsa-asset-impairment-comparator/definition';

describe('asset-impairment-comparator (2027 CFA L1 V4 LM 3, 7, 10)', () => {
  describe('Curriculum worked examples', () => {
    it('LM 7 Example 2 — Sussex: IFRS loss 2,000 and US GAAP loss 0', () => {
      const out = computeAssetImpairment({
        ...DEFAULT_ASSET_IMPAIRMENT_PARAMS,
        mode: 0,
        carryingAmount: 18000,
        undiscountedCf: 19000,
        valueInUse: 16000,
        fairValue: 17000,
        costsToSell: 2000,
      });

      expect(out.fairValueLessCosts).toBe(15000);
      expect(out.ifrsRecoverableAmount).toBe(16000);
      expect(out.ifrsLoss).toBe(2000);
      expect(out.ifrsNewCarryingAmount).toBe(16000);

      expect(out.usGaapTriggered).toBe(false);
      expect(out.usGaapLoss).toBe(0);
      expect(out.usGaapNewCarryingAmount).toBe(18000);
      expect(out.regime).toBe('ifrs-only');
    });

    it('LM 7 Example 3 — Essex: IFRS loss 4,000 and US GAAP loss 8,000', () => {
      const out = computeAssetImpairment({
        ...DEFAULT_ASSET_IMPAIRMENT_PARAMS,
        mode: 0,
        carryingAmount: 18000,
        undiscountedCf: 16000,
        valueInUse: 14000,
        fairValue: 10000,
        costsToSell: 2000,
      });

      expect(out.fairValueLessCosts).toBe(8000);
      expect(out.ifrsRecoverableAmount).toBe(14000);
      expect(out.ifrsLoss).toBe(4000);
      expect(out.ifrsNewCarryingAmount).toBe(14000);

      expect(out.usGaapTriggered).toBe(true);
      expect(out.usGaapLoss).toBe(8000);
      expect(out.usGaapNewCarryingAmount).toBe(10000);
      expect(out.cliffJumpSize).toBe(6000);
      expect(out.regime).toBe('both');
    });

    it('LM 7 PP 1 — WLP Corp. (IFRS): impairment loss 3,100,000', () => {
      const out = computeAssetImpairment({
        ...DEFAULT_ASSET_IMPAIRMENT_PARAMS,
        mode: 0,
        carryingAmount: 19100000,
        undiscountedCf: 20000000,
        valueInUse: 14500000,
        fairValue: 16800000,
        costsToSell: 800000,
      });

      expect(out.fairValueLessCosts).toBe(16000000);
      expect(out.ifrsRecoverableAmount).toBe(16000000);
      expect(out.ifrsLoss).toBe(3100000);
      expect(out.ifrsNewCarryingAmount).toBe(16000000);
    });

    it('LM 7 Exhibit 1 — AB InBev / SABMiller full-goodwill allocation equals 74,083', () => {
      const result = computeGoodwillAllocation({
        purchaseConsideration: 103136,
        fvIdentifiableAssets: 63022,
        fvLiabilities: 27769,
        nci: 6200,
      });

      expect(result.netIdentifiableAssets).toBe(35253);
      expect(result.totalAcquisitionPrice).toBe(109336);
      expect(result.goodwill).toBe(74083);
      expect(result.isBargainPurchase).toBe(false);
      expect(result.bargainPurchaseGain).toBe(0);
    });

    it('LM 10 prose check — CA 10M, FV 6M, Undiscounted CFs 10M gives IFRS 4M and US GAAP 0', () => {
      const out = computeAssetImpairment({
        ...DEFAULT_ASSET_IMPAIRMENT_PARAMS,
        mode: 0,
        carryingAmount: 10000000,
        undiscountedCf: 10000000,
        valueInUse: 6000000,
        fairValue: 6000000,
        costsToSell: 0,
      });

      expect(out.ifrsRecoverableAmount).toBe(6000000);
      expect(out.ifrsLoss).toBe(4000000);
      expect(out.usGaapTriggered).toBe(false);
      expect(out.usGaapLoss).toBe(0);
      expect(out.regime).toBe('ifrs-only');
    });
  });

  describe('Step-discontinuity cliff, held-for-sale, and reversal rules', () => {
    it('exhibits a sharp vertical discontinuity at CA = undiscountedCf under US GAAP held-for-use', () => {
      const base = {
        ...DEFAULT_ASSET_IMPAIRMENT_PARAMS,
        mode: 0,
        undiscountedCf: 16000,
        valueInUse: 14000,
        fairValue: 10000,
        costsToSell: 2000,
      };
      const justBelow = computeAssetImpairment({ ...base, carryingAmount: 16000 });
      const justAbove = computeAssetImpairment({ ...base, carryingAmount: 16001 });

      expect(justBelow.usGaapLoss).toBe(0);
      expect(justAbove.usGaapLoss).toBe(6001);
      expect(justAbove.usGaapLoss - justBelow.usGaapLoss).toBe(6001);
      expect(justAbove.cliffJumpSize).toBe(6000);

      // IFRS remains continuous across the US GAAP trigger boundary
      expect(justAbove.ifrsLoss - justBelow.ifrsLoss).toBe(1);
    });

    it('converges IFRS and US GAAP losses under Held-for-Sale mode', () => {
      const out = computeAssetImpairment({
        ...DEFAULT_ASSET_IMPAIRMENT_PARAMS,
        mode: 1,
        carryingAmount: 18000,
        fairValue: 17000,
        costsToSell: 2000,
        valueInUse: 16000,
        undiscountedCf: 25000,
      });

      expect(out.ifrsRecoverableAmount).toBe(15000);
      expect(out.ifrsLoss).toBe(3000);
      expect(out.usGaapLoss).toBe(3000);
      expect(out.lossGapGaapMinusIfrs).toBe(0);
      expect(out.cliffJumpSize).toBe(0);
    });

    it('caps IFRS reversals at pre-impairment depreciated cost and prohibits US GAAP held-for-use reversals', () => {
      const ifrs = computeImpairmentReversal({
        preImpairmentDepreciatedCost: 18000,
        impairedCarryingAmount: 14000,
        subsequentRecoverable: 20000,
        reversalsPermitted: true,
      });
      const gaap = computeImpairmentReversal({
        preImpairmentDepreciatedCost: 18000,
        impairedCarryingAmount: 10000,
        subsequentRecoverable: 20000,
        reversalsPermitted: false,
      });

      expect(ifrs.recognizedReversal).toBe(4000);
      expect(ifrs.unrecognizedExcess).toBe(2000);
      expect(ifrs.newCarryingAmount).toBe(18000);

      expect(gaap.recognizedReversal).toBe(0);
      expect(gaap.unrecognizedExcess).toBe(10000);
      expect(gaap.newCarryingAmount).toBe(10000);
    });
  });

  describe('Guards, asymptotes, and CGU goodwill sensitivity grid', () => {
    it('guards r - g >= 0.01 and VIU <= undiscountedCf, returning finite numbers on extreme inputs', () => {
      const out = computeAssetImpairment({
        mode: Number.NaN,
        carryingAmount: 18000,
        undiscountedCf: 15000,
        valueInUse: 25000, // exceeds undiscounted CF
        fairValue: 10000,
        costsToSell: 12000, // exceeds FV
        reversalRecoverable: Number.POSITIVE_INFINITY,
        cguCashFlow: 1200,
        cguDiscountRate: 0.06,
        cguGrowth: 0.059, // r - g < 0.01
      });

      expect(out.valueInUse).toBe(15000);
      expect(out.costsToSell).toBe(10000);
      expect(out.fairValueLessCosts).toBe(0);
      expect(out.cguSpread).toBeGreaterThanOrEqual(MIN_RG_SPREAD - 1e-9);
      expect(out.cguViu).toBeCloseTo(1200 / MIN_RG_SPREAD, 6);
      expect(Number.isFinite(out.cguHeadroom)).toBe(true);
      expect(Number.isFinite(out.ifrsLoss)).toBe(true);
      expect(Number.isFinite(out.usGaapLoss)).toBe(true);
    });

    it('computeAssetImpairmentGrid marks r - g < 0.01 as null and populates valid headroom elsewhere', () => {
      const grid = computeAssetImpairmentGrid(DEFAULT_ASSET_IMPAIRMENT_PARAMS, 23);
      expect(grid.xValues).toHaveLength(23);
      expect(grid.yValues).toHaveLength(23);
      expect(grid.values).toHaveLength(23);

      let nullCount = 0;
      let validCount = 0;
      for (let yIdx = 0; yIdx < grid.yValues.length; yIdx++) {
        const g = grid.yValues[yIdx]!;
        for (let xIdx = 0; xIdx < grid.xValues.length; xIdx++) {
          const r = grid.xValues[xIdx]!;
          const cell = grid.values[yIdx]![xIdx];
          if (r - g < MIN_RG_SPREAD - 1e-9) {
            expect(cell).toBeNull();
            nullCount++;
          } else {
            expect(cell).not.toBeNull();
            expect(Number.isFinite(cell!)).toBe(true);
            validCount++;
          }
        }
      }

      expect(nullCount).toBeGreaterThan(0);
      expect(validCount).toBeGreaterThan(0);
      expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
    });

    it('handles bargain purchase gain when net identifiable assets exceed consideration + NCI', () => {
      const bargain = computeGoodwillAllocation({
        purchaseConsideration: 30000,
        fvIdentifiableAssets: 45000,
        fvLiabilities: 10000,
        nci: 2000,
      });

      expect(bargain.isBargainPurchase).toBe(true);
      expect(bargain.goodwill).toBe(0);
      expect(bargain.bargainPurchaseGain).toBe(3000);
    });
  });

  describe('Definition KaTeX and schema integrity', () => {
    it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
      const def = assetImpairmentComparatorDefinition;
      const defaults = getDefaultParams(
        def as unknown as VisualizerDefinition<AssetImpairmentParams, unknown>,
      );
      const scenarios: AssetImpairmentParams[] = [
        defaults,
        ...def.presets.map((preset) =>
          canonicalizeParams(
            { ...defaults, ...preset.params } as AssetImpairmentParams,
            def.parameters,
          ),
        ),
      ];

      for (const params of scenarios) {
        const computed = def.compute(params);
        for (const formula of def.formulas) {
          const symHtml = katex.renderToString(formula.symbolicLatex, {
            displayMode: true,
            throwOnError: true,
            strict: 'ignore',
            trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
          });
          expect(symHtml.length).toBeGreaterThan(0);

          const subLatex = formula.substitutedLatex(params, computed);
          expect(subLatex).not.toMatch(/NaN|Infinity|undefined/);
          const subHtml = katex.renderToString(subLatex, {
            displayMode: true,
            throwOnError: true,
            strict: 'ignore',
            trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
          });
          expect(subHtml.length).toBeGreaterThan(0);
        }
      }

      // Verify every linkedVar in formulas[0] is present in symbolicLatex \htmlData{var=...}
      const primaryFormula = def.formulas[0]!;
      for (const lv of primaryFormula.linkedVars) {
        expect(primaryFormula.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}`);
      }
    });
  });
});
