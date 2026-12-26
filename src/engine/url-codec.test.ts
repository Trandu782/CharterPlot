import { describe, expect, it } from 'vitest';
import { computeShareHash, decodeParams, encodeParams } from './url-codec';
import type { ParameterSpec } from './schema';
import { bondConvexityDefinition } from '@/visualizers/fi-bond-convexity/definition';
import { DEFAULT_BOND_PARAMS } from '@/math/fixed-income/bond-pricing';

interface SampleParams {
  [key: string]: number;
  rate: number;
  growth: number;
  years: number;
}

const sampleSpecs: Array<ParameterSpec<SampleParams>> = [
  {
    id: 'rate',
    label: 'Required return',
    symbolLatex: 'r_e',
    varKey: 're',
    format: 'percent',
    precision: 2,
    min: 0.04,
    max: 0.18,
    step: 0.0025,
    defaultValue: 0.095,
    group: 'Discounting',
  },
  {
    id: 'growth',
    label: 'Long-term growth',
    symbolLatex: 'g_l',
    varKey: 'gl',
    format: 'percent',
    precision: 2,
    min: 0,
    max: 0.12,
    step: 0.0025,
    defaultValue: 0.035,
    dynamicBounds: (curr) => ({ max: curr.rate - 0.0025 }),
    group: 'Growth',
  },
  {
    id: 'years',
    label: 'Years',
    symbolLatex: 'n',
    varKey: 'n',
    format: 'decimal',
    precision: 0,
    min: 0,
    max: 10,
    step: 1,
    defaultValue: 5,
    group: 'Growth',
  },
];

describe('url-codec', () => {
  it('round-trips valid params cleanly', () => {
    const input: SampleParams = { rate: 0.11, growth: 0.04, years: 7 };
    const encoded = encodeParams(input, 1, sampleSpecs);
    const decoded = decodeParams(encoded, 1, sampleSpecs);
    expect(decoded).toEqual(input);
  });

  it('clamps out-of-range values and enforces dynamic bounds', () => {
    const input: SampleParams = { rate: 0.06, growth: 0.09, years: 99 };
    const encoded = encodeParams(input, 1, sampleSpecs);
    const decoded = decodeParams(encoded, 1, sampleSpecs);
    expect(decoded.years).toBe(10);
    expect(decoded.growth).toBeCloseTo(0.0575, 6);
  });

  it('returns defaults safely on malformed input', () => {
    const decoded = decodeParams('%%%not-valid-base64%%%', 1, sampleSpecs);
    expect(decoded).toEqual({ rate: 0.095, growth: 0.035, years: 5 });
  });

  it('computes deterministic 12-char URL-safe share hash independent of key order', async () => {
    const h1 = await computeShareHash('eq-two-stage-dcf', 1, { a: 1, b: 2 });
    const h2 = await computeShareHash('eq-two-stage-dcf', 1, { b: 2, a: 1 });
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(12);
    expect(h1).toMatch(/^[A-Za-z0-9_-]{12}$/);
  });

  it('round-trips bond frequency values 1, 2, 4, and 12 cleanly', () => {
    for (const frequency of [1, 2, 4, 12]) {
      const input = { ...DEFAULT_BOND_PARAMS, frequency };
      const encoded = encodeParams(
        input,
        bondConvexityDefinition.schemaVersion,
        bondConvexityDefinition.parameters,
      );
      const decoded = decodeParams(
        encoded,
        bondConvexityDefinition.schemaVersion,
        bondConvexityDefinition.parameters,
      );
      expect(decoded.frequency).toBe(frequency);
    }
  });
});
