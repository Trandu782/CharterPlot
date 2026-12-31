import { describe, expect, it } from 'vitest';
import {
  APT_FOUR_FACTOR_VIEW_MODES,
  computeAptFourFactor,
  DEFAULT_APT_FOUR_FACTOR_PARAMS,
  EXHIBIT_9_STOCKS,
  type AptFourFactorParams,
} from './apt-four-factor';

describe('APT and four-factor cost-of-equity attribution (2027 CFA L1 V5 LM 12)', () => {
  it('reproduces Exhibit 10 annualized factor premiums from monthly averages', () => {
    const res = computeAptFourFactor(DEFAULT_APT_FOUR_FACTOR_PARAMS);

    expect(res.annualPremMkt).toBeCloseTo(0.0828, 6);
    expect(res.annualPremSmb).toBeCloseTo(0.0216, 6);
    expect(res.annualPremHml).toBeCloseTo(0.0408, 6);
    expect(res.annualPremUmd).toBeCloseTo(0.0756, 6);
  });

  it('reproduces LM 12 Exhibit 9 & 10 worked example for NVDA', () => {
    const res = computeAptFourFactor(DEFAULT_APT_FOUR_FACTOR_PARAMS);

    expect(res.rf).toBeCloseTo(0.056, 6);
    expect(res.marketContrib).toBeCloseTo(0.130824, 6);
    expect(res.sizeContrib).toBeCloseTo(-0.007344, 6);
    expect(res.valueContrib).toBeCloseTo(-0.047736, 6);
    expect(res.momentumContrib).toBeCloseTo(-0.020412, 6);

    expect(res.capmExpectedReturn).toBeCloseTo(0.186824, 6);
    expect(res.fourFactorExpectedReturn).toBeCloseTo(0.111332, 6);
    expect(res.fourFactorExpectedReturn * 100).toBeCloseTo(11.13, 2);
    expect(res.styleOffsetTotal).toBeCloseTo(-0.075492, 6);
    expect(res.matchedPeerTicker).toBe('NVDA');
  });

  it('reproduces LM 12 Exhibit 9 worked examples for AAPL, MSFT, and MSTR', () => {
    const aapl = computeAptFourFactor({
      ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
      betaMkt: 1.36,
      betaSmb: -0.4,
      betaHml: -0.46,
      betaUmd: 0.08,
    });
    expect(aapl.marketContrib).toBeCloseTo(0.112608, 6);
    expect(aapl.sizeContrib).toBeCloseTo(-0.00864, 6);
    expect(aapl.valueContrib).toBeCloseTo(-0.018768, 6);
    expect(aapl.momentumContrib).toBeCloseTo(0.006048, 6);
    expect(aapl.capmExpectedReturn).toBeCloseTo(0.168608, 6);
    expect(aapl.fourFactorExpectedReturn).toBeCloseTo(0.147248, 6);
    expect(aapl.fourFactorExpectedReturn * 100).toBeCloseTo(14.72, 2);
    expect(aapl.matchedPeerTicker).toBe('AAPL');

    const msft = computeAptFourFactor({
      ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
      betaMkt: 0.96,
      betaSmb: -0.58,
      betaHml: -0.48,
      betaUmd: 0.03,
    });
    expect(msft.marketContrib).toBeCloseTo(0.079488, 6);
    expect(msft.sizeContrib).toBeCloseTo(-0.012528, 6);
    expect(msft.valueContrib).toBeCloseTo(-0.019584, 6);
    expect(msft.momentumContrib).toBeCloseTo(0.002268, 6);
    expect(msft.capmExpectedReturn).toBeCloseTo(0.135488, 6);
    expect(msft.fourFactorExpectedReturn).toBeCloseTo(0.105644, 6);
    expect(msft.fourFactorExpectedReturn * 100).toBeCloseTo(10.56, 2);
    expect(msft.matchedPeerTicker).toBe('MSFT');

    const mstr = computeAptFourFactor({
      ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
      betaMkt: 1.86,
      betaSmb: 3.21,
      betaHml: -1.01,
      betaUmd: -0.59,
    });
    expect(mstr.marketContrib).toBeCloseTo(0.154008, 6);
    expect(mstr.sizeContrib).toBeCloseTo(0.069336, 6);
    expect(mstr.valueContrib).toBeCloseTo(-0.041208, 6);
    expect(mstr.momentumContrib).toBeCloseTo(-0.044604, 6);
    expect(mstr.capmExpectedReturn).toBeCloseTo(0.210008, 6);
    // Exact arithmetic: 0.056 + 0.154008 + 0.069336 - 0.041208 - 0.044604 = 0.193532 (19.35%)
    expect(mstr.fourFactorExpectedReturn).toBeCloseTo(0.193532, 6);
    expect(mstr.fourFactorExpectedReturn * 100).toBeCloseTo(19.35, 2);
    expect(mstr.matchedPeerTicker).toBe('MSTR');
  });

  it('evaluates all four Exhibit 9 peers dynamically with current r_f and premiums', () => {
    const base = computeAptFourFactor(DEFAULT_APT_FOUR_FACTOR_PARAMS);
    expect(base.peers).toHaveLength(EXHIBIT_9_STOCKS.length);

    const byTicker = new Map(base.peers.map((p) => [p.ticker, p]));
    expect(byTicker.get('NVDA')?.fourFactorExpectedReturn).toBeCloseTo(0.111332, 6);
    expect(byTicker.get('AAPL')?.fourFactorExpectedReturn).toBeCloseTo(0.147248, 6);
    expect(byTicker.get('MSFT')?.fourFactorExpectedReturn).toBeCloseTo(0.105644, 6);
    expect(byTicker.get('MSTR')?.fourFactorExpectedReturn).toBeCloseTo(0.193532, 6);

    const shiftedRf = computeAptFourFactor({
      ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
      rf: 0.046,
    });
    for (let i = 0; i < base.peers.length; i++) {
      const b = base.peers[i];
      const s = shiftedRf.peers[i];
      if (!b || !s) continue;
      expect(s.fourFactorExpectedReturn - b.fourFactorExpectedReturn).toBeCloseTo(-0.01, 6);
      expect(s.styleOffsetTotal).toBeCloseTo(b.styleOffsetTotal, 6);
    }
  });

  it('collapses strictly to single-factor CAPM when style betas are zero', () => {
    const res = computeAptFourFactor({
      ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
      betaMkt: 1.25,
      betaSmb: 0,
      betaHml: 0,
      betaUmd: 0,
    });

    expect(res.sizeContrib).toBe(0);
    expect(res.valueContrib).toBe(0);
    expect(res.momentumContrib).toBe(0);
    expect(res.styleOffsetTotal).toBe(0);
    expect(res.fourFactorExpectedReturn).toBeCloseTo(res.capmExpectedReturn, 10);
    expect(res.matchedPeerTicker).toBeNull();
  });

  it('collapses strictly to the risk-free rate when all betas are zero', () => {
    const res = computeAptFourFactor({
      ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
      betaMkt: 0,
      betaSmb: 0,
      betaHml: 0,
      betaUmd: 0,
    });

    expect(res.capmExpectedReturn).toBe(res.rf);
    expect(res.fourFactorExpectedReturn).toBe(res.rf);
    expect(res.styleOffsetTotal).toBe(0);
  });

  it('maintains exact waterfall conservation across positive and negative regimes', () => {
    const scenarios: AptFourFactorParams[] = [
      DEFAULT_APT_FOUR_FACTOR_PARAMS,
      {
        ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
        betaMkt: 1.86,
        betaSmb: 3.21,
        betaHml: -1.01,
        betaUmd: -0.59,
      },
      {
        ...DEFAULT_APT_FOUR_FACTOR_PARAMS,
        monthlyPremHml: -0.004,
        monthlyPremUmd: -0.0025,
      },
    ];

    for (const s of scenarios) {
      const res = computeAptFourFactor(s);
      const componentSum = res.waterfallSteps
        .filter((step) => step.id !== 'total')
        .reduce((acc, step) => acc + step.delta, 0);
      const totalStep = res.waterfallSteps.find((step) => step.id === 'total');
      expect(totalStep).toBeDefined();
      expect(componentSum).toBeCloseTo(res.fourFactorExpectedReturn, 10);
      expect(totalStep?.end).toBeCloseTo(res.fourFactorExpectedReturn, 10);
      expect(totalStep?.delta).toBeCloseTo(res.fourFactorExpectedReturn, 10);
    }
  });

  it('sanitizes NaN and Infinity inputs cleanly back to safe defaults', () => {
    const res = computeAptFourFactor({
      viewMode: Number.NaN,
      rf: Number.POSITIVE_INFINITY,
      betaMkt: Number.NaN,
      betaSmb: Number.NEGATIVE_INFINITY,
      betaHml: Number.NaN,
      betaUmd: Number.POSITIVE_INFINITY,
      monthlyPremMkt: Number.NaN,
      monthlyPremSmb: Number.POSITIVE_INFINITY,
      monthlyPremHml: Number.NEGATIVE_INFINITY,
      monthlyPremUmd: Number.NaN,
    });

    expect(res.viewMode).toBe(APT_FOUR_FACTOR_VIEW_MODES.WATERFALL);
    expect(Number.isFinite(res.fourFactorExpectedReturn)).toBe(true);
    expect(Number.isFinite(res.capmExpectedReturn)).toBe(true);
    expect(Number.isFinite(res.styleOffsetTotal)).toBe(true);
    expect(res.fourFactorExpectedReturn).toBeCloseTo(0.111332, 6);
    for (const step of res.waterfallSteps) {
      expect(Number.isFinite(step.delta)).toBe(true);
      expect(Number.isFinite(step.start)).toBe(true);
      expect(Number.isFinite(step.end)).toBe(true);
    }
    for (const peer of res.peers) {
      expect(Number.isFinite(peer.fourFactorExpectedReturn)).toBe(true);
      expect(Number.isFinite(peer.capmExpectedReturn)).toBe(true);
    }
  });
});
