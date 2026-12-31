import { describe, expect, it } from 'vitest';
import {
  computeAdrParity,
  computeEquityReturnsExdiv,
  computeExDividendAttribution,
  computeHprBreakdown,
  computePvHorizonDecomposition,
  DEFAULT_EQUITY_RETURNS_PARAMS,
  type EquityReturnsParams,
} from './equity-returns-exdiv';

describe('equity-returns-exdiv math engine (CFA 2027 L1V5 LM 4 & LM 2)', () => {
  it('replicates LM 4 Knowledge Check: HPR with cash, risk-free, and fractional-share reinvestment', () => {
    // 2027 CFA L1V5 LM 4, PDF pp. 100-103 / Curriculum pp. 90-93
    const result = computeHprBreakdown({
      purchasePrice: 20.0,
      endingPrice: 22.5,
      dividend: 1.0,
      paymentDatePrice: 21.0,
      riskFreeRate: 0.01,
      splitRatio: 1.0,
    });

    expect(result.priceOnlyHpr).toBeCloseTo(0.125, 6);
    expect(result.cashDivHpr).toBeCloseTo(0.175, 6);
    // Exact compound D * (1 + r_f)^0.5 = 1.00498756... (~1.005 in textbook)
    expect(result.rfReinvestedDivFv).toBeCloseTo(1.005, 4);
    expect(result.rfReinvestedHpr).toBeCloseTo(0.17525, 4);
    // Simple interest variant matches textbook rounded intermediate verbatim
    expect(result.rfReinvestedSimpleDivFv).toBeCloseTo(1.005, 6);
    expect(result.rfReinvestedSimpleHpr).toBeCloseTo(0.17525, 6);
    // Share-reinvested: 1/21 = 0.04762 additional shares -> 17.857%
    expect(result.fractionalSharesAdded).toBeCloseTo(1 / 21, 6);
    expect(result.shareReinvestedHpr).toBeCloseTo(0.178571, 5);
    expect(result.reinvestmentHelps).toBe(true);
    expect(result.reinvestmentAdvantageBps).toBeCloseTo(35.714, 2);
  });

  it('replicates reinvestment drag when ending price falls below payment-date price', () => {
    const result = computeHprBreakdown({
      purchasePrice: 20.0,
      endingPrice: 19.0,
      dividend: 1.0,
      paymentDatePrice: 21.0,
      riskFreeRate: 0.02,
    });

    expect(result.reinvestmentHelps).toBe(false);
    expect(result.shareReinvestedHpr).toBeLessThan(result.cashDivHpr);
  });

  it('proves split and reverse-split invariance across k = 0.2, 0.5, 2, and 4', () => {
    // Mirrors LM 4 1-for-5 reverse split (k=0.2) and 4-for-1 split (k=4)
    const base = computeHprBreakdown({
      purchasePrice: 20.0,
      endingPrice: 22.5,
      dividend: 1.0,
      paymentDatePrice: 21.0,
      riskFreeRate: 0.01,
    });

    for (const k of [0.2, 0.5, 2, 4]) {
      const scaled = computeHprBreakdown({
        purchasePrice: 20.0 / k,
        endingPrice: 22.5 / k,
        dividend: 1.0 / k,
        paymentDatePrice: 21.0 / k,
        riskFreeRate: 0.01,
        splitRatio: k,
      });

      expect(scaled.priceOnlyHpr).toBeCloseTo(base.priceOnlyHpr, 10);
      expect(scaled.cashDivHpr).toBeCloseTo(base.cashDivHpr, 10);
      expect(scaled.rfReinvestedHpr).toBeCloseTo(base.rfReinvestedHpr, 10);
      expect(scaled.shareReinvestedHpr).toBeCloseTo(base.shareReinvestedHpr, 10);
      expect(scaled.splitInvarianceError).toBeLessThan(1e-12);
    }
  });

  it('replicates LM 4 Knowledge Check: Tech Mahindra ex-dividend price attribution', () => {
    // 2027 CFA L1V5 LM 4, PDF pp. 96-97 / Curriculum pp. 86-87
    const result = computeExDividendAttribution({
      priorClose: 1252.95,
      exClose: 1195.1,
      dividend: 32.0,
      indexPrior: 19979.15,
      indexEx: 19745.0,
    });

    expect(result.observedPct).toBeCloseTo(-0.0462, 3);
    expect(result.dividendDropPct).toBeCloseTo(-0.0255, 3);
    expect(result.marketMovePct).toBeCloseTo(-0.0117, 3);
    expect(result.expectedExMarketPct).toBeCloseTo(-0.0372, 3);
    // Exact signed residual is -0.891% (~ -0.90%; textbook prose omits minus sign)
    expect(result.companySpecificPct).toBeCloseTo(-0.009, 3);
    expect(result.companySpecificPct).toBeLessThan(0);

    // Exact additive identity
    expect(
      result.dividendDropPct + result.marketMovePct + result.companySpecificPct,
    ).toBeCloseTo(result.observedPct, 12);
  });

  it('replicates LM 4 Knowledge Check: Volksbein AG 1-year and 3-year PV decomposition', () => {
    // 2027 CFA L1V5 LM 4, PDF pp. 105-106 / Curriculum pp. 95-96
    const result = computePvHorizonDecomposition({
      dividend: 2.5,
      expectedTerminalPrice: 65.0,
      requiredReturn: 0.12,
      horizonYears: 3,
      oneYearTargetPrice: 55.0,
    });

    expect(result.oneYearNoDivPrice).toBeCloseTo(49.11, 2);
    expect(result.oneYearWithDivPrice).toBeCloseTo(51.34, 2);
    expect(result.oneYearDivPv).toBeCloseTo(2.23, 2);

    expect(result.totalPrice).toBeCloseTo(52.27, 2);
    expect(result.pvDividends).toBeCloseTo(6.0, 2);
    expect(result.pvTerminalPrice).toBeCloseTo(46.27, 2);
    expect(result.dividendShare).toBeCloseTo(0.115, 2);
    expect(result.terminalShare).toBeCloseTo(0.885, 2);

    // Dividend share rises monotonically with horizon n for fixed D, E(P_{t+n}), r_e
    expect(result.series).toHaveLength(20);
    for (let i = 1; i < result.series.length; i++) {
      expect(result.series[i]!.dividendShare).toBeGreaterThan(
        result.series[i - 1]!.dividendShare,
      );
      expect(result.series[i]!.terminalShare).toBeLessThan(
        result.series[i - 1]!.terminalShare,
      );
    }
  });

  it('replicates LM 2 Exhibit 2: Novo Nordisk and AstraZeneca ADR implied FX parity', () => {
    // 2027 CFA L1V5 LM 2 Exhibit 2, PDF p. 40 / Curriculum p. 30
    const novo = computeAdrParity({
      domesticPrice: 720.0,
      adrPriceUsd: 106.4,
      adrPerShare: 1.0,
      spotFxUsdPerDom: 1 / 6.7669,
    });
    expect(novo.impliedFxDomPerUsd).toBeCloseTo(6.7669, 4);
    expect(Math.abs(novo.mispricingBps)).toBeLessThan(1);
    expect(novo.parityStatus).toBe('parity');

    const astra = computeAdrParity({
      domesticPrice: 107.72,
      adrPriceUsd: 69.21,
      adrPerShare: 2.0,
      spotFxUsdPerDom: 1.285,
    });
    expect(astra.equivalentAdrBasketUsd).toBeCloseTo(138.42, 2);
    expect(astra.impliedFxUsdPerDom).toBeCloseTo(1.285, 4);
    expect(Math.abs(astra.mispricingBps)).toBeLessThan(1);
    expect(astra.parityStatus).toBe('parity');

    // Mispricing detection when ADR trades rich relative to spot FX
    const rich = computeAdrParity({
      domesticPrice: 107.72,
      adrPriceUsd: 71.0,
      adrPerShare: 2.0,
      spotFxUsdPerDom: 1.285,
    });
    expect(rich.parityStatus).toBe('adr-rich');
    expect(rich.mispricingBps).toBeGreaterThan(200);
  });

  it('sanitizes NaN, Infinity, zero, and negative denominators safely', () => {
    const badParams: EquityReturnsParams = {
      ...DEFAULT_EQUITY_RETURNS_PARAMS,
      viewMode: Number.NaN,
      purchasePrice: 0,
      endingPrice: -10,
      dividend: -5,
      paymentDatePrice: 0,
      riskFreeRate: Number.POSITIVE_INFINITY,
      splitRatio: 0,
      marketMovePct: Number.NaN,
      requiredReturn: 0,
      horizonYears: 999,
      adrPriceUsd: Number.NaN,
      adrPerShare: -2,
      spotFxUsdPerDom: 0,
    };

    const result = computeEquityReturnsExdiv(badParams);
    expect(result.viewMode).toBe(0);
    expect(Number.isFinite(result.hpr.priceOnlyHpr)).toBe(true);
    expect(Number.isFinite(result.hpr.shareReinvestedHpr)).toBe(true);
    expect(Number.isFinite(result.exDiv.observedPct)).toBe(true);
    expect(Number.isFinite(result.exDiv.companySpecificPct)).toBe(true);
    expect(Number.isFinite(result.pvHorizon.totalPrice)).toBe(true);
    expect(result.pvHorizon.horizonYears).toBe(20);
    expect(Number.isFinite(result.adr.impliedFxUsdPerDom)).toBe(true);
    expect(Number.isFinite(result.adr.mispricingBps)).toBe(true);
  });
});
