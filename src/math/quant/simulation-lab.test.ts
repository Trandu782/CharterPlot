import { describe, expect, it } from 'vitest';
import { canonicalizeParams } from '@/engine/url-codec';
import { simulationLabDefinition } from '@/visualizers/qm-simulation-lab/definition';
import {
  computeBsmCall,
  computeCholeskyDraw,
  computePortfolioParametricVar,
  computeSimulationLab,
  DEFAULT_SIMULATION_LAB_PARAMS,
  generateCholeskyCloud,
  interpolateEmpiricalQuantile,
  runBootstrapCall,
  runMonteCarloOptions,
  type SimulationLabParams,
} from './simulation-lab';

describe('qm-simulation-lab math engine (CFA L1 V1 LM 9)', () => {
  it('verifies Historical vs Parametric 95% VaR worked example — HSI & CSI 300 (Vol 1 LM 9, Exhibits 8–9)', () => {
    const varRes = computePortfolioParametricVar({
      d1: 55_000_000,
      d2: 40_000_000,
      sigma1: 0.013948,
      sigma2: 0.009741,
      rho: 0.6609,
      z: 1.96,
    });

    // Portfolio daily volatility ≈ HKD 1,065,559 (curriculum rounds to 1.0656M)
    expect(varRes.portfolioSigma).toBeCloseTo(1_065_559, -2);
    expect(varRes.portfolioSigma / 1e6).toBeCloseTo(1.0656, 3);

    // Parametric VaR at curriculum z = 1.96 ≈ HKD 2,088,496 (curriculum rounds to 2.0885M)
    expect(varRes.parametricVar).toBeCloseTo(2_088_496, -2);
    expect(varRes.parametricVar / 1e6).toBeCloseTo(2.0885, 3);

    // Historical 95% VaR rank interpolation (N = 246 → rank 12.3 between rank 12 and 13)
    const histQuantile = interpolateEmpiricalQuantile(
      -1_624_801,
      12,
      -1_607_739,
      13,
      12.3,
    );
    expect(Math.round(Math.abs(histQuantile))).toBe(1_619_682);
  });

  it('verifies Monte Carlo European Call worked example (Vol 1 LM 9, Exhibits 23–24)', () => {
    const mc = runMonteCarloOptions({
      spotPrice: 85,
      strikePrice: 90,
      riskFreeRate: 0.05,
      volatility: 0.25,
      horizonYears: 1.0,
      steps: 21,
      numSimulations: 5000,
    });

    // Risk-neutral drift: r - 0.5 * σ² = 0.05 - 0.03125 = 0.01875
    expect(mc.riskNeutralDrift).toBeCloseTo(0.01875, 6);

    // Closed-form BSM benchmark: 8.18
    const bsm = computeBsmCall(85, 90, 0.05, 0.25, 1.0);
    expect(bsm).toBeCloseTo(8.18, 2);
    expect(mc.bsmCall).toBeCloseTo(8.18, 2);

    // Expected terminal price: 85 * exp(0.05) ≈ 89.36
    expect(mc.expectedTerminal).toBeCloseTo(89.36, 2);

    // 5,000-run seeded MC converges close to BSM and theoretical E[P_T]
    expect(Math.abs(mc.europeanCall - bsm)).toBeLessThan(0.6);
    expect(Math.abs(mc.meanTerminal - mc.expectedTerminal)).toBeLessThan(1.2);
    // Floating-strike Asian call is strictly positive and well-behaved
    expect(mc.asianCall).toBeGreaterThan(0);
    expect(Number.isFinite(mc.asianCall)).toBe(true);
    expect(mc.samplePaths.length).toBeLessThanOrEqual(40);
    expect(mc.samplePaths[0]?.points.length).toBe(22);
  });

  it('verifies Bivariate Cholesky draw worked example (Vol 1 LM 9, KC 1)', () => {
    const draw = computeCholeskyDraw(0.4, -1.2, 0.015, 0.02, 0.3);
    expect(draw.x1).toBeCloseTo(0.006, 6); // 0.60%
    expect(draw.x2).toBeCloseTo(-0.0204945, 5); // -2.05%
    expect(draw.x2 * 100).toBeCloseTo(-2.05, 2);
  });

  it('tracks target correlation ρ in generated Cholesky bivariate scatter cloud', () => {
    const pos = generateCholeskyCloud(0.015, 0.02, 0.8, 400);
    const neg = generateCholeskyCloud(0.015, 0.02, -0.75, 400);
    const zero = generateCholeskyCloud(0.015, 0.02, 0.0, 400);

    expect(pos.points).toHaveLength(400);
    expect(Math.abs(pos.sampleCorr - 0.8)).toBeLessThan(0.12);
    expect(Math.abs(neg.sampleCorr - -0.75)).toBeLessThan(0.12);
    expect(Math.abs(zero.sampleCorr)).toBeLessThan(0.15);
  });

  it('produces byte-identical deterministic outputs across repeated calls', () => {
    const a = computeSimulationLab(DEFAULT_SIMULATION_LAB_PARAMS);
    const b = computeSimulationLab(DEFAULT_SIMULATION_LAB_PARAMS);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('computes bootstrap call pricing and 3D option surface grid accurately', () => {
    const bs = runBootstrapCall({
      spotPrice: 85,
      strikePrice: 90,
      riskFreeRate: 0.05,
      volatility: 0.25,
      horizonYears: 1.0,
      steps: 21,
      numSimulations: 1500,
    });
    expect(bs.bootstrapCall).toBeGreaterThan(0);
    expect(bs.terminalBins.length).toBeGreaterThan(10);
    expect(bs.samplePaths.length).toBeLessThanOrEqual(40);
    expect(bs.samplePoolSize).toBe(246);

    const res = computeSimulationLab({
      ...DEFAULT_SIMULATION_LAB_PARAMS,
      simMode: 2,
    });
    const grid = res.optionSurfaceGrid;
    expect(grid.xValues).toHaveLength(22);
    expect(grid.yValues).toHaveLength(22);
    expect(grid.values).toHaveLength(22);
    expect(grid.values[0]).toHaveLength(22);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);

    // Call value increases strictly with spot price (row fixed)
    const midRow = grid.values[11]!;
    expect(midRow[21]!).toBeGreaterThan(midRow[0]!);
    // Call value increases with volatility (column fixed near ATM)
    expect(grid.values[21]![11]!).toBeGreaterThan(grid.values[0]![11]!);
  });

  it('handles NaN, Infinity, zero-volatility, and extreme correlation guards cleanly', () => {
    const dirty: SimulationLabParams = {
      simMode: Number.NaN,
      spotPrice: -50,
      strikePrice: Number.POSITIVE_INFINITY,
      riskFreeRate: Number.NaN,
      volatility: 0,
      horizonYears: -1,
      steps: 0,
      numSimulations: -999,
      bivSigma1: Number.NaN,
      bivSigma2: -0.5,
      bivCorr: 2.5,
    };

    const res = computeSimulationLab(dirty);
    expect(Number.isFinite(res.bsmCall)).toBe(true);
    expect(Number.isFinite(res.monteCarlo.europeanCall)).toBe(true);
    expect(Number.isFinite(res.varAnalysis.portfolioSigma)).toBe(true);
    expect(Number.isFinite(res.bootstrap.bootstrapCall)).toBe(true);
    expect(Number.isFinite(res.cholesky.sampleCorr)).toBe(true);

    // Zero-vol BSM call collapses to discounted intrinsic value
    expect(computeBsmCall(100, 90, 0, 0, 1)).toBeCloseTo(10, 6);
    expect(computeBsmCall(80, 90, 0, 0, 1)).toBeCloseTo(0, 6);
    // Degenerate empirical quantile p1 === p2 returns x1 without NaN
    expect(interpolateEmpiricalQuantile(-100, 5, -50, 5, 5)).toBe(-100);
  });

  it('satisfies BSM no-arbitrage bounds, homogeneity, Cholesky ellipse identity, and step-budget dynamicBounds', () => {
    const s0 = 85;
    const k = 90;
    const r = 0.05;
    const sigma = 0.25;
    const T = 1.0;
    const c = computeBsmCall(s0, k, r, sigma, T);

    // No-arbitrage call bounds: max(0, S0 - K*e^{-rT}) <= C <= S0
    expect(c).toBeGreaterThanOrEqual(Math.max(0, s0 - k * Math.exp(-r * T)));
    expect(c).toBeLessThanOrEqual(s0);

    // Degree-1 homogeneity: C(2*S0, 2*K) === 2 * C(S0, K)
    expect(computeBsmCall(2 * s0, 2 * k, r, sigma, T)).toBeCloseTo(2 * c, 8);

    // Monotonicity in S0, K, sigma, T
    expect(computeBsmCall(s0 + 5, k, r, sigma, T)).toBeGreaterThan(c);
    expect(computeBsmCall(s0, k + 5, r, sigma, T)).toBeLessThan(c);
    expect(computeBsmCall(s0, k, r, sigma + 0.05, T)).toBeGreaterThan(c);
    expect(computeBsmCall(s0, k, r, sigma, T + 0.5)).toBeGreaterThan(c);

    // Cholesky 2-sigma ellipse identity: (x1/s1)^2 - 2*rho*(x1/s1)*(x2/s2) + (x2/s2)^2 = 4*(1 - rho^2)
    const ch = generateCholeskyCloud(0.015, 0.02, 0.65, 100);
    const rhs = 4 * (1 - 0.65 * 0.65);
    for (const pt of ch.ellipsePoints) {
      const u = pt.x1 / 0.015;
      const v = pt.x2 / 0.02;
      expect(u * u - 2 * 0.65 * u * v + v * v).toBeCloseTo(rhs, 8);
    }

    // Step-budget dynamicBounds caps steps when numSimulations = 5000
    const bounded = canonicalizeParams(
      { ...DEFAULT_SIMULATION_LAB_PARAMS, numSimulations: 5000, steps: 252 },
      simulationLabDefinition.parameters,
    );
    expect(bounded.steps).toBeLessThanOrEqual(50);
    expect(bounded.steps).toBeGreaterThanOrEqual(21);
  });
});
