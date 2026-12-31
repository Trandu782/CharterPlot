import { describe, expect, it } from 'vitest';
import katex from 'katex';
import {
  computeArchwayTech,
  computeCarrefourAnalysts,
  computeEuroAlcoScenario,
  computeInflationElasticity,
  computeInflationElasticityGrid,
  computeOmikroonMetalHit,
  computeSingleInputMarginHit,
  computeSweetVsChoco,
  DEFAULT_INFLATION_ELASTICITY_PARAMS,
  EUROALCO_BASE,
  type InflationElasticityParams,
} from './inflation-elasticity-margins';
import { inflationElasticityMarginsDefinition } from '@/visualizers/fsa-inflation-elasticity-margins/definition';
import { canonicalizeParams } from '@/engine/url-codec';

describe('inflation-elasticity-margins (2027 CFA L1 V4 LM 12)', () => {
  describe('Curriculum worked examples', () => {
    it('LM 12 Example 7 (Base): EuroAlco 20X2 operating profit, margin, and pre-tax ROIC', () => {
      const base = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0,
        elasticity: 0.8,
        netPriceMode: 0,
      });

      expect(Math.round(base.sales)).toBe(6235);
      expect(Math.round(base.cogs)).toBe(3190);
      expect(Math.round(base.grossProfit)).toBe(3045);
      expect(base.grossMargin * 100).toBeCloseTo(48.8, 1);
      expect(Math.round(base.operatingProfit)).toBe(812);
      expect(base.operatingMargin * 100).toBeCloseTo(13.0, 1);
      expect(base.preTaxRoic * 100).toBeCloseTo(27.1, 1);
    });

    it('LM 12 Example 7 (Q1 & Q2): EuroAlco +10% retail price hike at ε=0.8 and ε=0.5', () => {
      const q1 = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.1,
        elasticity: 0.8,
        netPriceMode: 0,
      });
      expect(q1.volumeHl).toBeCloseTo(26.68, 2);
      expect(Math.round(q1.sales)).toBe(5736);
      expect(Math.round(q1.cogs)).toBe(3062);
      expect(Math.round(q1.operatingProfit)).toBe(608);
      expect(Math.round(q1.opChangePct * 100)).toBe(-25);
      expect(q1.operatingMargin * 100).toBeCloseTo(10.6, 1);

      const q2 = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.1,
        elasticity: 0.5,
        netPriceMode: 0,
      });
      expect(q2.volumeHl).toBeCloseTo(27.55, 2);
      expect(Math.round(q2.operatingProfit)).toBe(684);
      expect(Math.round(q2.opChangePct * 100)).toBe(-16);
      expect(q2.operatingMargin * 100).toBeCloseTo(11.6, 1);
    });

    it('LM 12 Example 7 (Q3 & Q5): EuroAlco barley -20% input hit and ROIC at 8% OPM', () => {
      const barley = computeSingleInputMarginHit(EUROALCO_BASE.sales, EUROALCO_BASE.cogs, 0.25, -0.2);
      expect(Math.round(barley.newCogs)).toBe(3031);
      expect(barley.newGrossMargin * 100).toBeCloseTo(51.4, 1);
      expect(barley.deltaGrossMarginBps).toBeCloseTo(255.8, 0);

      const capitalTurnover = EUROALCO_BASE.sales / EUROALCO_BASE.avgInvestedCapital;
      const roicAt8Pct = 0.08 * capitalTurnover;
      expect(roicAt8Pct * 100).toBeCloseTo(16.6, 1);
    });

    it('LM 12 Example 8: Carrefour +4% COGS inflation 4-analyst Dollar-GP vs %-GM paradox', () => {
      const analysts = computeCarrefourAnalysts(0.04);
      const byId = Object.fromEntries(analysts.map((r) => [r.id, r]));

      expect(Math.round(byId.A!.grossProfit)).toBe(13836);
      expect(byId.A!.grossMargin * 100).toBeCloseTo(18.3, 1);

      expect(Math.round(byId.B!.grossProfit)).toBe(14912);
      expect(byId.B!.grossMargin * 100).toBeCloseTo(19.9, 1);

      expect(Math.round(byId.C!.grossProfit)).toBe(15495);
      expect(byId.C!.grossMargin * 100).toBeCloseTo(20.6, 1);
      expect(byId.C!.isMaxGrossProfit).toBe(true);

      expect(Math.round(byId.D!.grossProfit)).toBe(15420);
      expect(byId.D!.grossMargin * 100).toBeCloseTo(21.4, 1);
      expect(byId.D!.isMaxGrossMargin).toBe(true);
    });

    it('LM 12 Example 9: Sweet B vs Choco A +10% unpassed inflation (all ex-depr & raw materials)', () => {
      const allExDepr = computeSweetVsChoco(0.1, false);
      expect(Math.round(allExDepr.sweetB.newGrossMargin * 100)).toBe(45);
      expect(Math.round(allExDepr.sweetB.gmDeltaRelPct * 100)).toBe(-10);
      expect(Math.round(allExDepr.sweetB.newEbitMargin * 100)).toBe(8);
      expect(Math.round(allExDepr.sweetB.ebitDeltaRelPct * 100)).toBe(-50);

      expect(Math.round(allExDepr.chocoA.newGrossMargin * 100)).toBe(60);
      expect(Math.round(allExDepr.chocoA.gmDeltaRelPct * 100)).toBe(-6);
      expect(Math.round(allExDepr.chocoA.newEbitMargin * 100)).toBe(5);
      expect(Math.round(allExDepr.chocoA.ebitDeltaRelPct * 100)).toBe(-62);

      const rawOnly = computeSweetVsChoco(0.1, true);
      expect(Math.round(rawOnly.sweetB.gmDeltaBps)).toBe(-220);
      expect(Math.round(rawOnly.chocoA.gmDeltaBps)).toBe(-220);
      expect(rawOnly.sweetB.ebitDeltaRelPct * 100).toBeCloseTo(-13.8, 1);
      expect(rawOnly.chocoA.ebitDeltaRelPct * 100).toBeCloseTo(-16.9, 1);
    });

    it('LM 12 PP 4 (Archway Tech) and PP 12 (Omikroon)', () => {
      const archway = computeArchwayTech();
      expect(archway.newSales).toBeCloseTo(101.85, 2);
      expect(archway.newCogs).toBeCloseTo(31.43, 2);
      expect(archway.newGrossMargin * 100).toBeCloseTo(69.14, 2);

      const omikroon = computeOmikroonMetalHit();
      expect(omikroon.deltaGrossMargin * 100).toBeCloseTo(-0.55, 2);
    });
  });

  describe('Invariants, monotonicity, and edge-case guards', () => {
    it('higher fixed-cost share amplifies operating profit decline under volume loss', () => {
      const lowFixed = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.1,
        elasticity: 0.8,
        fixedCogsShare: 0,
        netPriceMode: 0,
      });
      const highFixed = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.1,
        elasticity: 0.8,
        fixedCogsShare: 0.8,
        netPriceMode: 0,
      });
      expect(highFixed.operatingProfit).toBeLessThan(lowFixed.operatingProfit);
      expect(highFixed.opChangePct).toBeLessThan(lowFixed.opChangePct);
    });

    it('higher elasticity strictly lowers operating profit for a positive price hike', () => {
      const eLow = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.1,
        elasticity: 0.2,
        netPriceMode: 0,
      });
      const eHigh = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.1,
        elasticity: 1.5,
        netPriceMode: 0,
      });
      expect(eHigh.operatingProfit).toBeLessThan(eLow.operatingProfit);
    });

    it('firm price hike outperforms excise-only shock at identical positive price change', () => {
      const excise = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.08,
        elasticity: 0.8,
        netPriceMode: 0,
      });
      const firm = computeEuroAlcoScenario(DEFAULT_INFLATION_ELASTICITY_PARAMS, {
        priceChange: 0.08,
        elasticity: 0.8,
        netPriceMode: 1,
      });
      expect(firm.operatingProfit).toBeGreaterThan(excise.operatingProfit);
    });

    it('sanitizes NaN / Infinity / extreme inputs without producing NaN outputs', () => {
      const bad: InflationElasticityParams = {
        mode: Number.NaN,
        priceChange: Number.POSITIVE_INFINITY,
        elasticity: -10,
        fixedCogsShare: 9,
        inputInflation: Number.NaN,
        inputWeight: -5,
        sellingExpPct: Number.NaN,
        netPriceMode: Number.NaN,
      };
      const out = computeInflationElasticity(bad);
      expect(Number.isFinite(out.euroAlco.operatingProfit)).toBe(true);
      expect(Number.isFinite(out.grossMargin)).toBe(true);
      expect(Number.isFinite(out.operatingMargin)).toBe(true);
      expect(Number.isFinite(out.singleInputDeltaGmBps)).toBe(true);
      expect(out.volumeChangePct).toBeGreaterThanOrEqual(-0.99);
    });
  });

  describe('2D/3D sensitivity surface grids', () => {
    it.each([0, 1, 2])('produces valid finite 26x26 grid for mode %i', (mode) => {
      const grid = computeInflationElasticityGrid(
        { ...DEFAULT_INFLATION_ELASTICITY_PARAMS, mode },
        26,
      );
      expect(grid.xValues).toHaveLength(26);
      expect(grid.yValues).toHaveLength(26);
      expect(grid.values).toHaveLength(26);
      expect(Number.isFinite(grid.minVal)).toBe(true);
      expect(Number.isFinite(grid.clampedMaxVal)).toBe(true);
      expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

      for (const row of grid.values) {
        expect(row).toHaveLength(26);
        for (const cell of row) {
          expect(cell).not.toBeNull();
          expect(Number.isFinite(cell)).toBe(true);
        }
      }
    });
  });

  describe('Definition, KaTeX, linkedVars, and URL codec contract', () => {
    it('renders valid KaTeX for all formulas across defaults and presets', () => {
      const def = inflationElasticityMarginsDefinition;
      const paramSets: Array<InflationElasticityParams> = [
        DEFAULT_INFLATION_ELASTICITY_PARAMS,
        ...def.presets.map(
          (preset) =>
            ({
              ...DEFAULT_INFLATION_ELASTICITY_PARAMS,
              ...preset.params,
            }) as InflationElasticityParams,
        ),
      ];

      for (const formula of def.formulas) {
        // Verify symbolic LaTeX parses cleanly
        expect(() =>
          katex.renderToString(formula.symbolicLatex, {
            throwOnError: true,
            trust: true,
            strict: 'ignore',
          }),
        ).not.toThrow();

        // Every linkedVar appears in symbolicLatex \htmlData{var=...}
        for (const lv of formula.linkedVars) {
          expect(formula.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}`);
        }

        // Verify substituted LaTeX for defaults and every preset
        for (const ps of paramSets) {
          const computed = def.compute(ps);
          const sub = formula.substitutedLatex(ps, computed);
          expect(sub).not.toMatch(/NaN|Infinity|undefined/);
          expect(() =>
            katex.renderToString(sub, {
              throwOnError: true,
              trust: true,
              strict: 'ignore',
            }),
          ).not.toThrow();
        }
      }
    });

    it('preserves all default params under canonicalizeParams', () => {
      const canonical = canonicalizeParams(
        DEFAULT_INFLATION_ELASTICITY_PARAMS,
        inflationElasticityMarginsDefinition.parameters,
      );
      expect(canonical.mode).toBe(DEFAULT_INFLATION_ELASTICITY_PARAMS.mode);
      expect(canonical.netPriceMode).toBe(DEFAULT_INFLATION_ELASTICITY_PARAMS.netPriceMode);
      expect(canonical.priceChange).toBeCloseTo(DEFAULT_INFLATION_ELASTICITY_PARAMS.priceChange, 4);
      expect(canonical.elasticity).toBeCloseTo(DEFAULT_INFLATION_ELASTICITY_PARAMS.elasticity, 4);
      expect(canonical.fixedCogsShare).toBeCloseTo(DEFAULT_INFLATION_ELASTICITY_PARAMS.fixedCogsShare, 4);
      expect(canonical.sellingExpPct).toBeCloseTo(DEFAULT_INFLATION_ELASTICITY_PARAMS.sellingExpPct, 4);
      expect(canonical.inputInflation).toBeCloseTo(DEFAULT_INFLATION_ELASTICITY_PARAMS.inputInflation, 4);
      expect(canonical.inputWeight).toBeCloseTo(DEFAULT_INFLATION_ELASTICITY_PARAMS.inputWeight, 4);
    });
  });
});
