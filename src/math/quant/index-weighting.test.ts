import { describe, expect, it } from 'vitest';
import {
  BASE_INDEX_VALUE,
  DEFAULT_INDEX_WEIGHTING_PARAMS,
  DEFAULT_UNIVERSE,
  computeIndexComparisonFromUniverse,
  computeIndexWeighting,
} from './index-weighting';

describe('Index Weighting, Rebalancing & Split Divisor (Vol 1 LM 3, Exhibits 9–21)', () => {
  it('matches CFA float-adjusted market-cap weighted worked example', () => {
    const result = computeIndexComparisonFromUniverse(DEFAULT_UNIVERSE, 1);
    const floatCap = result.schemes.floatCap;

    expect(floatCap.divisorInitial).toBeCloseTo(18775, 4);
    expect(floatCap.divisorEffective).toBeCloseTo(18775, 4);
    expect(floatCap.value0).toBeCloseTo(100, 6);

    // t=0 weights: [39.9%, 19.2%, 25.6%, 5.3%, 10.0%]
    expect(floatCap.initialWeights[0]).toBeCloseTo(0.399467, 4);
    expect(floatCap.initialWeights[1]).toBeCloseTo(0.191744, 4);
    expect(floatCap.initialWeights[2]).toBeCloseTo(0.255659, 4);
    expect(floatCap.initialWeights[3]).toBeCloseTo(0.053262, 4);
    expect(floatCap.initialWeights[4]).toBeCloseTo(0.099867, 4);

    // Price return 20.91% (V1 = 120.91), Total return 25.15% (V1 = 125.15)
    expect(floatCap.value1Price).toBeCloseTo(120.9055, 2);
    expect(floatCap.priceReturn).toBeCloseTo(0.209055, 4);
    expect(floatCap.value1Total).toBeCloseTo(125.1531, 2);
    expect(floatCap.totalReturn).toBeCloseTo(0.251531, 4);
  });

  it('matches CFA price-weighted worked example', () => {
    const result = computeIndexComparisonFromUniverse(DEFAULT_UNIVERSE, 1);
    const price = result.schemes.price;

    expect(price.divisorInitial).toBeCloseTo(1.5, 6);
    expect(price.value0).toBeCloseTo(100, 6);

    // t=0 weights: [33.3%, 26.7%, 20.0%, 16.7%, 3.3%]
    expect(price.initialWeights[0]).toBeCloseTo(50 / 150, 5);
    expect(price.initialWeights[1]).toBeCloseTo(40 / 150, 5);
    expect(price.initialWeights[2]).toBeCloseTo(30 / 150, 5);
    expect(price.initialWeights[3]).toBeCloseTo(25 / 150, 5);
    expect(price.initialWeights[4]).toBeCloseTo(5 / 150, 5);

    // Price return 10.00% (V1 = 110.00), Total return 14.33% (V1 = 114.33)
    expect(price.value1Price).toBeCloseTo(110.0, 4);
    expect(price.priceReturn).toBeCloseTo(0.1, 4);
    expect(price.value1Total).toBeCloseTo(114.3333, 2);
    expect(price.totalReturn).toBeCloseTo(0.143333, 4);
  });

  it('matches CFA equal-weighted worked example', () => {
    const result = computeIndexComparisonFromUniverse(DEFAULT_UNIVERSE, 1);
    const equal = result.schemes.equal;

    expect(equal.divisorInitial).toBeCloseTo(150, 6);
    expect(equal.value0).toBeCloseTo(100, 6);

    for (const w of equal.initialWeights) {
      expect(w).toBeCloseTo(0.2, 6);
    }

    // Price return 22.33% (V1 = 122.33), Total return 27.43% (V1 = 127.43)
    expect(equal.value1Price).toBeCloseTo(122.3333, 2);
    expect(equal.priceReturn).toBeCloseTo(0.223333, 4);
    expect(equal.value1Total).toBeCloseTo(127.4333, 2);
    expect(equal.totalReturn).toBeCloseTo(0.274333, 4);
  });

  it('handles a 2-for-1 split on Security A: adjusts price-weighted divisor while preserving float-cap weights', () => {
    const noSplit = computeIndexComparisonFromUniverse(DEFAULT_UNIVERSE, 1);
    const split2 = computeIndexComparisonFromUniverse(DEFAULT_UNIVERSE, 2);

    const priceSplit = split2.schemes.price;
    expect(priceSplit.divisorInitial).toBeCloseTo(1.5, 6);
    expect(priceSplit.divisorEffective).toBeCloseTo(1.25, 6);
    expect(priceSplit.value0).toBeCloseTo(BASE_INDEX_VALUE, 6);

    // Stock A weight drops 33.3% -> 20.0%, Stock B rises 26.7% -> 32.0%
    expect(priceSplit.initialWeights[0]).toBeCloseTo(1 / 3, 5);
    expect(priceSplit.postSplitWeights[0]).toBeCloseTo(0.2, 5);
    expect(priceSplit.initialWeights[1]).toBeCloseTo(40 / 150, 5);
    expect(priceSplit.postSplitWeights[1]).toBeCloseTo(0.32, 5);

    // Float-adjusted market-cap weights, divisor, and returns remain completely invariant
    const floatNoSplit = noSplit.schemes.floatCap;
    const floatSplit = split2.schemes.floatCap;
    expect(floatSplit.divisorEffective).toBeCloseTo(floatNoSplit.divisorEffective, 6);
    expect(floatSplit.priceReturn).toBeCloseTo(floatNoSplit.priceReturn, 6);
    expect(floatSplit.totalReturn).toBeCloseTo(floatNoSplit.totalReturn, 6);
    floatSplit.postSplitWeights.forEach((w, idx) => {
      expect(w).toBeCloseTo(floatNoSplit.postSplitWeights[idx] ?? -1, 6);
    });

    // Equal-weighted and fundamental-weighted weights and returns also remain invariant
    expect(split2.schemes.equal.priceReturn).toBeCloseTo(noSplit.schemes.equal.priceReturn, 6);
    expect(split2.schemes.fundamental.priceReturn).toBeCloseTo(
      noSplit.schemes.fundamental.priceReturn,
      6,
    );
  });

  it('maintains weighting invariants across schemes and parameter combinations', () => {
    const result = computeIndexWeighting({
      ...DEFAULT_INDEX_WEIGHTING_PARAMS,
      stockASplitRatio: 3,
      stockDFloatFactor: 0.85,
      stockEEndPrice: 15,
      dividendScale: 1.5,
    });

    for (const scheme of result.orderedSchemes) {
      const sumInit = scheme.initialWeights.reduce((a, b) => a + b, 0);
      const sumPost = scheme.postSplitWeights.reduce((a, b) => a + b, 0);
      const sumEnd = scheme.endingWeights.reduce((a, b) => a + b, 0);
      expect(sumInit).toBeCloseTo(1, 6);
      expect(sumPost).toBeCloseTo(1, 6);
      expect(sumEnd).toBeCloseTo(1, 6);
      expect(scheme.value0).toBeCloseTo(100, 6);
      expect(scheme.totalReturn).toBeGreaterThanOrEqual(scheme.priceReturn);
    }
  });

  it('responds monotonically to small-cap rally, float factor, and dividend scale', () => {
    const lowE = computeIndexWeighting({ stockEEndPrice: 5 });
    const highE = computeIndexWeighting({ stockEEndPrice: 20 });
    expect(highE.schemes.equal.priceReturn - highE.schemes.price.priceReturn).toBeGreaterThan(
      lowE.schemes.equal.priceReturn - lowE.schemes.price.priceReturn,
    );

    const lowFloatD = computeIndexWeighting({ stockDFloatFactor: 0.1 });
    const highFloatD = computeIndexWeighting({ stockDFloatFactor: 1.0 });
    // Stock D drops 40% (25 -> 15), so raising D's float weight lowers float-cap return
    expect(highFloatD.schemes.floatCap.postSplitWeights[3] ?? 0).toBeGreaterThan(
      lowFloatD.schemes.floatCap.postSplitWeights[3] ?? 0,
    );
    expect(highFloatD.schemes.floatCap.priceReturn).toBeLessThan(
      lowFloatD.schemes.floatCap.priceReturn,
    );

    const zeroDiv = computeIndexWeighting({ dividendScale: 0 });
    for (const scheme of zeroDiv.orderedSchemes) {
      expect(scheme.totalReturn).toBeCloseTo(scheme.priceReturn, 6);
    }
  });

  it('sanitizes non-finite, zero, and negative inputs without returning NaN', () => {
    const sanitized = computeIndexWeighting({
      stockASplitRatio: Number.NaN,
      stockAEndPrice: -10,
      stockEEndPrice: 0,
      stockDFloatFactor: Number.POSITIVE_INFINITY,
      dividendScale: -2,
    });

    for (const scheme of sanitized.orderedSchemes) {
      expect(Number.isFinite(scheme.divisorEffective)).toBe(true);
      expect(Number.isFinite(scheme.priceReturn)).toBe(true);
      expect(Number.isFinite(scheme.totalReturn)).toBe(true);
      expect(scheme.value0).toBeCloseTo(100, 6);
      expect(scheme.totalReturn).toBeGreaterThanOrEqual(scheme.priceReturn);
    }
  });
});
