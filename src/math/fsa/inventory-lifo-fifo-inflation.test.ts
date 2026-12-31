import { describe, expect, it } from 'vitest';
import katex from 'katex';
import {
  computeInventoryLifoFifo,
  computeInventoryLifoFifoGrid,
  DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
  type InventoryLifoFifoParams,
} from './inventory-lifo-fifo-inflation';
import { inventoryLifoFifoInflationDefinition } from '@/visualizers/fsa-inventory-lifo-fifo-inflation/definition';
import { canonicalizeParams } from '@/engine/url-codec';

describe('inventory-lifo-fifo-inflation (2027 CFA L1 V4 LM 6 & LM 10)', () => {
  describe('Curriculum worked examples', () => {
    it('LM 6 Example 3: Company L (LIFO) vs. Company F (FIFO), Year 5', () => {
      const out = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 0,
        q1: 20000,
        baseInvUnits: 2000,
        unitPrice: 15,
        unitCost: 8,
        unitGrowthRate: 0.1,
        inflationRate: 0.04,
        liqUnits: 0,
      });

      const y5 = out.year5;
      expect(out.priceRegime).toBe('inflation');
      expect(y5.year).toBe(5);
      expect(Math.round(y5.sales)).toBe(513837);

      // LIFO
      expect(y5.lifoEndInv).toBeCloseTo(16000, 2);
      expect(Math.round(y5.lifoCogs)).toBe(274046);
      expect(Math.round(y5.lifoGp)).toBe(239791);
      expect(y5.lifoTurnover).toBeCloseTo(17.1, 1);
      expect(y5.lifoGpm * 100).toBeCloseTo(46.7, 1);

      // FIFO
      expect(Math.round(y5.fifoEndInv)).toBe(18718);
      expect(Math.round(y5.fifoCogs)).toBe(273326);
      expect(Math.round(y5.fifoGp)).toBe(240511);
      expect(y5.fifoTurnover).toBeCloseTo(14.6, 1);
      expect(y5.fifoGpm * 100).toBeCloseTo(46.8, 1);

      // LIFO-to-FIFO bridge holds identically
      expect(y5.lifoEndInv + y5.lifoReserve).toBeCloseTo(y5.fifoEndInv, 6);
      expect(y5.lifoCogs - y5.deltaLifoReserve).toBeCloseTo(y5.fifoCogs, 6);
    });

    it('LM 6 Example 1: Hatsumei IFRS NRV vs. US GAAP LCM write-down & reversal cap', () => {
      const out = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 2,
        nrvCost: 5.2,
        nrvValue: 4.9,
        nrvReplCost: 4.7,
        nrvNormalProfit: 0.5,
        nrvRebound: 0.5,
      });

      const c = out.corridor;
      expect(c.ceiling).toBeCloseTo(4.9, 6);
      expect(c.floor).toBeCloseTo(4.4, 6);
      expect(c.market).toBeCloseTo(4.7, 6);
      expect(c.marketBindingSide).toBe('replacement');

      // IFRS: 2017 write-down €0.3M (-> €4.9M), 2018 reversal capped €0.3M (-> €5.2M)
      expect(c.ifrsCarrying2017).toBeCloseTo(4.9, 6);
      expect(c.ifrsWriteDown2017).toBeCloseTo(0.3, 6);
      expect(c.ifrsCarrying2018).toBeCloseTo(5.2, 6);
      expect(c.ifrsReversal2018).toBeCloseTo(0.3, 6);

      // US GAAP LIFO: 2017 write-down €0.5M (-> €4.7M), 2018 €0 reversal
      expect(c.gaapCarrying2017).toBeCloseTo(4.7, 6);
      expect(c.gaapWriteDown2017).toBeCloseTo(0.5, 6);
      expect(c.gaapCarrying2018).toBeCloseTo(4.7, 6);
      expect(c.gaapReversal2018).toBeCloseTo(0, 6);
      expect(c.carryingGap2018).toBeCloseTo(0.5, 6);
    });

    it('LM 6 PP 22: Crux Corp. LIFO-to-FIFO conversion & allowance removal', () => {
      const out = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 1,
        convCogsReported: 3120,
        convWriteDown: 13,
        convBegInv: 465,
        convEndInv: 480,
        convBegReserve: 72,
        convEndReserve: 55,
      });

      const conv = out.conversion;
      expect(conv.deltaReserve).toBeCloseTo(-17, 6);
      expect(conv.begFifoInv).toBeCloseTo(537, 6);
      expect(conv.endFifoInv).toBeCloseTo(535, 6);
      expect(conv.avgFifoInv).toBeCloseTo(536, 6);
      expect(conv.adjustedCogs).toBeCloseTo(3124, 6);
      expect(conv.adjustedTurnover).toBeCloseTo(5.83, 2);
    });

    it('LM 6 PP 29–30: ZP Corp. LIFO-to-FIFO inventory & turnover adjustment', () => {
      const out = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 1,
        convCogsReported: 5822805,
        convWriteDown: 0,
        convBegInv: 608572,
        convEndInv: 486465,
        convBegReserve: 10120,
        convEndReserve: 19660,
      });

      const conv = out.conversion;
      expect(conv.begFifoInv).toBeCloseTo(618692, 4);
      expect(conv.endFifoInv).toBeCloseTo(506125, 4);
      expect(conv.adjustedCogs).toBeCloseTo(5813265, 4);
      expect(conv.reportedTurnover).toBeCloseTo(10.63, 2);
      expect(conv.adjustedTurnover).toBeCloseTo(10.34, 2);
    });

    it('LM 10 Example 6: FIFO vs. Weighted-Average Cost flow comparison', () => {
      const out = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 3,
        wacUnitsSold: 20,
        wacSalePrice: 250,
      });

      const w = out.fifoWac;
      expect(w.cogas).toBeCloseTo(4350, 6);
      expect(w.revenue).toBeCloseTo(5000, 6);
      expect(w.wacPerUnit).toBeCloseTo(174, 6);

      // FIFO
      expect(w.fifo.endingInv).toBeCloseTo(1200, 6);
      expect(w.fifo.cogs).toBeCloseTo(3150, 6);
      expect(w.fifo.grossProfit).toBeCloseTo(1850, 6);
      expect(w.fifo.gpm * 100).toBeCloseTo(37.0, 1);

      // Weighted-Average Cost
      expect(w.wac.endingInv).toBeCloseTo(870, 6);
      expect(w.wac.cogs).toBeCloseTo(3480, 6);
      expect(w.wac.grossProfit).toBeCloseTo(1520, 6);
      expect(w.wac.gpm * 100).toBeCloseTo(30.4, 1);
    });
  });

  describe('Deflation flip, LIFO liquidation shock, and boundary guards', () => {
    it('deflation (pi < 0) cleanly inverts LIFO vs. FIFO rankings and turns LIFO reserve negative', () => {
      const out = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 0,
        inflationRate: -0.05,
        liqUnits: 0,
      });

      const y5 = out.year5;
      expect(out.priceRegime).toBe('deflation');
      expect(y5.fifoEndInv).toBeLessThan(y5.lifoEndInv);
      expect(y5.lifoReserve).toBeLessThan(0);
      expect(y5.lifoCogs).toBeLessThan(y5.fifoCogs);
      expect(y5.lifoGp).toBeGreaterThan(y5.fifoGp);
      expect(y5.lifoGpm).toBeGreaterThan(y5.fifoGpm);
      expect(y5.lifoTurnover).toBeLessThan(y5.fifoTurnover);
      expect(y5.turnoverGap).toBeLessThan(0);

      // At zero inflation, LIFO and FIFO coincide identically
      const flat = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 0,
        inflationRate: 0,
      });
      expect(flat.priceRegime).toBe('stable');
      expect(flat.year5.lifoReserve).toBeCloseTo(0, 8);
      expect(flat.year5.turnoverGap).toBeCloseTo(0, 8);
    });

    it('LIFO liquidation shock spikes Gross Profit and drops LIFO Reserve under inflation', () => {
      const base = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 0,
        inflationRate: 0.06,
        liqUnits: 0,
      });
      const shock = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        mode: 0,
        inflationRate: 0.06,
        liqUnits: 1000,
      });

      expect(shock.year5.lifoReserve).toBeLessThan(base.year5.lifoReserve);
      expect(shock.year5.lifoCogs).toBeLessThan(base.year5.lifoCogs);
      expect(shock.year5.lifoGp).toBeGreaterThan(base.year5.lifoGp);
      expect(shock.year5.liquidationGpBoost).toBeGreaterThan(0);
      expect(shock.year5.lifoGp - base.year5.lifoGp).toBeCloseTo(
        shock.year5.liquidationGpBoost,
        6,
      );
    });

    it('guards liquidation cap, zero ending inventory, and non-finite inputs', () => {
      const fullLiq = computeInventoryLifoFifo({
        ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
        baseInvUnits: 2000,
        liqUnits: 99999, // clamped to baseInvUnits
      });
      expect(fullLiq.sanitizedParams.liqUnits).toBe(2000);
      expect(fullLiq.isZeroLifoEndingInv).toBe(true);
      expect(fullLiq.year5.lifoEndInv).toBe(0);
      expect(Number.isFinite(fullLiq.year5.lifoTurnover)).toBe(true);
      expect(fullLiq.year5.lifoTurnover).toBe(0);

      const nanCase: InventoryLifoFifoParams = {
        mode: Number.NaN,
        q1: Number.NaN,
        baseInvUnits: -100,
        unitPrice: -5,
        unitCost: Number.POSITIVE_INFINITY,
        unitGrowthRate: Number.NaN,
        inflationRate: -5,
        liqUnits: -50,
        convCogsReported: Number.NaN,
        convWriteDown: Number.NaN,
        convBegInv: 0,
        convEndInv: 0,
        convBegReserve: Number.NaN,
        convEndReserve: Number.NaN,
        nrvCost: -2,
        nrvValue: Number.NaN,
        nrvReplCost: -1,
        nrvNormalProfit: -1,
        nrvRebound: Number.NaN,
        wacUnitsSold: 99,
        wacSalePrice: -10,
      };
      const out = computeInventoryLifoFifo(nanCase);
      expect(Number.isFinite(out.year5.lifoCogs)).toBe(true);
      expect(Number.isFinite(out.conversion.adjustedTurnover)).toBe(true);
      expect(Number.isFinite(out.corridor.market)).toBe(true);
      expect(Number.isFinite(out.fifoWac.wac.grossProfit)).toBe(true);
      expect(out.fifoWac.unitsSold).toBe(25);
    });

    it('computeInventoryLifoFifoGrid returns valid (inflationRate × unitGrowthRate) turnover gap grid', () => {
      const grid = computeInventoryLifoFifoGrid(DEFAULT_INVENTORY_LIFO_FIFO_PARAMS, 20);
      expect(grid.xValues).toHaveLength(20);
      expect(grid.yValues).toHaveLength(20);
      expect(grid.values).toHaveLength(20);
      expect(grid.minVal).toBeLessThan(0); // deflation region
      expect(grid.clampedMaxVal).toBeGreaterThan(0); // inflation region

      // Leftmost column (pi = -10%) has negative gaps; rightmost (pi = +20%) has positive gaps
      const topRow = grid.values[19]!;
      expect(topRow[0]!).toBeLessThan(0);
      expect(topRow[19]!).toBeGreaterThan(0);
    });
  });

  describe('Visualizer definition & KaTeX validity', () => {
    it('renders valid KaTeX with zero NaN/Infinity across defaults and all presets', () => {
      const def = inventoryLifoFifoInflationDefinition;
      const defaults: InventoryLifoFifoParams = { ...DEFAULT_INVENTORY_LIFO_FIFO_PARAMS };
      const scenarios: InventoryLifoFifoParams[] = [
        defaults,
        ...def.presets.map((p) => {
          const merged: InventoryLifoFifoParams = { ...defaults };
          for (const [k, v] of Object.entries(p.params)) {
            if (typeof v === 'number') merged[k] = v;
          }
          return canonicalizeParams(merged, def.parameters);
        }),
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
    });

    it('matches linkedVars in formulas with htmlData vars in symbolicLatex', () => {
      const def = inventoryLifoFifoInflationDefinition;
      for (const formula of def.formulas) {
        for (const lv of formula.linkedVars) {
          expect(formula.symbolicLatex).toContain(`\\htmlData{var=${lv.varKey}}`);
        }
      }
    });
  });
});
