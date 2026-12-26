import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TRADE_WELFARE_PARAMS,
  TRADE_AUTARKY_PRICE,
  TRADE_AUTARKY_QUANTITY_K,
  computeTradeDwlHeatmap,
  computeTradeWelfare,
} from './trade-welfare';

describe('computeTradeWelfare — 2027 CFA L1 V2 LM 6', () => {
  it('reproduces Worked Example 1: South Africa paper tariff (V2 LM 6 PDF p. 208)', () => {
    const tariff = computeTradeWelfare({
      worldPrice: 5.0,
      tariffRate: 0.2,
      supplyResponsiveness: 20,
      demandResponsiveness: 30,
      policyInstrument: 0,
    });

    expect(tariff.pEff).toBeCloseTo(6.0, 6);
    expect(tariff.effectiveTax).toBeCloseTo(1.0, 6);
    expect(tariff.isProhibitive).toBe(false);

    expect(tariff.q1).toBeCloseTo(110, 6);
    expect(tariff.q2).toBeCloseTo(130, 6);
    expect(tariff.q3).toBeCloseTo(170, 6);
    expect(tariff.q4).toBeCloseTo(200, 6);
    expect(tariff.importsFree).toBeCloseTo(90, 6);
    expect(tariff.importsRestricted).toBeCloseTo(40, 6);

    expect(tariff.deltaCS).toBeCloseTo(-185000, 4);
    expect(tariff.areaA).toBeCloseTo(120000, 4);
    expect(tariff.areaB).toBeCloseTo(10000, 4);
    expect(tariff.areaC).toBeCloseTo(40000, 4);
    expect(tariff.areaD).toBeCloseTo(15000, 4);
    expect(tariff.totalDwl).toBeCloseTo(25000, 4);
    expect(tariff.domesticRevenue).toBeCloseTo(40000, 4);
    expect(tariff.foreignRent).toBeCloseTo(0, 4);
    expect(tariff.netWelfare).toBeCloseTo(-25000, 4);

    // Auctioned quota yields identical national welfare to a tariff
    const auctionedQuota = computeTradeWelfare({
      ...DEFAULT_TRADE_WELFARE_PARAMS,
      policyInstrument: 1,
    });
    expect(auctionedQuota.netWelfare).toBeCloseTo(-25000, 4);
    expect(auctionedQuota.domesticRevenue).toBeCloseTo(40000, 4);

    // Foreign-captured quota and VER leak Area C abroad
    for (const policyInstrument of [2, 3]) {
      const leaked = computeTradeWelfare({
        ...DEFAULT_TRADE_WELFARE_PARAMS,
        policyInstrument,
      });
      expect(leaked.isRentLeaked).toBe(true);
      expect(leaked.domesticRevenue).toBeCloseTo(0, 4);
      expect(leaked.foreignRent).toBeCloseTo(40000, 4);
      expect(leaked.netWelfare).toBeCloseTo(-65000, 4);
    }
  });

  it('satisfies exact welfare accounting identity ΔCS + A + B + C + D = 0 across policies', () => {
    const cases = [
      { worldPrice: 5.0, tariffRate: 0.0, supplyResponsiveness: 20, demandResponsiveness: 30, policyInstrument: 0 },
      { worldPrice: 4.5, tariffRate: 0.25, supplyResponsiveness: 15, demandResponsiveness: 45, policyInstrument: 1 },
      { worldPrice: 5.5, tariffRate: 0.15, supplyResponsiveness: 25, demandResponsiveness: 35, policyInstrument: 2 },
      { worldPrice: 3.0, tariffRate: 0.6, supplyResponsiveness: 12, demandResponsiveness: 18, policyInstrument: 3 },
    ];

    for (const params of cases) {
      const out = computeTradeWelfare(params);
      expect(out.deltaCS + out.areaA + out.areaB + out.areaC + out.areaD).toBeCloseTo(0, 6);
    }
  });

  it('clamps prohibitive tariffs at autarky with zero imports and zero revenue', () => {
    const prohibitive = computeTradeWelfare({
      worldPrice: 5.0,
      tariffRate: 0.5, // P_raw = 7.50 > 6.80 autarky
      supplyResponsiveness: 20,
      demandResponsiveness: 30,
      policyInstrument: 0,
    });

    expect(prohibitive.isProhibitive).toBe(true);
    expect(prohibitive.pEff).toBeCloseTo(TRADE_AUTARKY_PRICE, 6);
    expect(prohibitive.effectiveTax).toBeCloseTo(1.8, 6);
    expect(prohibitive.q2).toBeCloseTo(TRADE_AUTARKY_QUANTITY_K, 6);
    expect(prohibitive.q3).toBeCloseTo(TRADE_AUTARKY_QUANTITY_K, 6);
    expect(prohibitive.importsRestricted).toBeCloseTo(0, 6);
    expect(prohibitive.areaC).toBeCloseTo(0, 6);
    expect(prohibitive.totalDwl).toBeCloseTo(0.5 * 1.8 * 90 * 1000, 4);
    expect(prohibitive.netWelfare).toBeCloseTo(-81000, 4);
  });

  it('peaks tariff revenue (Area C) at half the prohibitive tariff (Laffer property)', () => {
    const peak = computeTradeWelfare({
      worldPrice: 5.0,
      tariffRate: 0.18, // t = 0.90 = (6.80 - 5.00)/2
      supplyResponsiveness: 20,
      demandResponsiveness: 30,
      policyInstrument: 0,
    });
    const below = computeTradeWelfare({
      ...DEFAULT_TRADE_WELFARE_PARAMS,
      tariffRate: 0.16,
    });
    const above = computeTradeWelfare({
      ...DEFAULT_TRADE_WELFARE_PARAMS,
      tariffRate: 0.2,
    });

    expect(peak.revenueMaxTax).toBeCloseTo(0.9, 6);
    expect(peak.revenueMaxTariffRate).toBeCloseTo(0.18, 6);
    expect(peak.areaC).toBeCloseTo(40500, 4);
    expect(peak.areaC).toBeGreaterThan(below.areaC);
    expect(peak.areaC).toBeGreaterThan(above.areaC);
  });

  it('scales deadweight loss quadratically with tariff tax below the prohibitive rate', () => {
    const t1 = computeTradeWelfare({
      worldPrice: 5.0,
      tariffRate: 0.1, // t = 0.50
      supplyResponsiveness: 20,
      demandResponsiveness: 30,
      policyInstrument: 0,
    });
    const t2 = computeTradeWelfare({
      worldPrice: 5.0,
      tariffRate: 0.2, // t = 1.00 (2x)
      supplyResponsiveness: 20,
      demandResponsiveness: 30,
      policyInstrument: 0,
    });
    const t3 = computeTradeWelfare({
      worldPrice: 5.0,
      tariffRate: 0.3, // t = 1.50 (3x)
      supplyResponsiveness: 20,
      demandResponsiveness: 30,
      policyInstrument: 0,
    });

    expect(t2.totalDwl / t1.totalDwl).toBeCloseTo(4, 6);
    expect(t3.totalDwl / t1.totalDwl).toBeCloseTo(9, 6);
  });

  it('sanitizes NaN, Infinity, and out-of-range inputs', () => {
    const sanitized = computeTradeWelfare({
      worldPrice: Number.NaN,
      tariffRate: Number.POSITIVE_INFINITY,
      supplyResponsiveness: -10,
      demandResponsiveness: 999,
      policyInstrument: 9,
    });

    expect(Number.isFinite(sanitized.netWelfare)).toBe(true);
    expect(Number.isFinite(sanitized.deltaCS)).toBe(true);
    expect(sanitized.worldPrice).toBeCloseTo(DEFAULT_TRADE_WELFARE_PARAMS.worldPrice, 6);
    expect(sanitized.supplyResponsiveness).toBeCloseTo(5, 6);
    expect(sanitized.demandResponsiveness).toBeCloseTo(60, 6);
    expect(sanitized.policyInstrument).toBe(3);
  });

  it('builds a 25x25 sensitivity heatmap of welfare loss with monotonic demand slope', () => {
    const grid = computeTradeDwlHeatmap(DEFAULT_TRADE_WELFARE_PARAMS, 25);

    expect(grid.xValues).toHaveLength(25);
    expect(grid.yValues).toHaveLength(25);
    expect(grid.values).toHaveLength(25);
    expect(grid.values[0]).toHaveLength(25);
    expect(grid.minVal).toBeCloseTo(0, 6);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

    // At positive tariff (last column), higher demand responsiveness yields greater welfare loss
    const lowElasticityLoss = grid.values[0]?.[24] ?? 0;
    const highElasticityLoss = grid.values[24]?.[24] ?? 0;
    expect(highElasticityLoss).toBeGreaterThan(lowElasticityLoss);
  });
});
