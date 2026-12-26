import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
  computeCournotOligopoly,
  computeCournotProfitGrid,
  evaluateReactionFunction,
  solveNash2x2,
} from './cournot-oligopoly';

describe('Cournot, Stackelberg & Nash 2x2 oligopoly equilibrium (2027 CFA L1 Vol 2 LM 1)', () => {
  it('matches Worked Example 1 (Vol 2 LM 1, PDF pp. 40–41, Exhibit 18: Q_D = 450 - P, MC = 30, N = 2)', () => {
    const out = computeCournotOligopoly({
      ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
      modelMode: 0,
      demandIntercept: 450,
      demandSlope: 1.0,
      marginalCost: 30,
      numFirms: 2,
    });

    // Cournot duopoly (N = 2)
    expect(out.cournot.perFirmQty).toBeCloseTo(140, 6);
    expect(out.cournot.totalQty).toBeCloseTo(280, 6);
    expect(out.cournot.price).toBeCloseTo(170, 6);
    expect(out.cournot.perFirmProfit).toBeCloseTo(19600, 6);
    expect(out.cournot.totalProfit).toBeCloseTo(39200, 6);

    // Perfect competition benchmark (N -> inf)
    expect(out.competition.totalQty).toBeCloseTo(420, 6);
    expect(out.competition.price).toBeCloseTo(30, 6);
    expect(out.competition.totalProfit).toBeCloseTo(0, 6);

    // Monopoly benchmark (N = 1)
    expect(out.monopoly.totalQty).toBeCloseTo(210, 6);
    expect(out.monopoly.price).toBeCloseTo(240, 6);
    expect(out.monopoly.totalProfit).toBeCloseTo(44100, 6);

    // Stackelberg sequential duopoly extension (PDF p. 44)
    expect(out.stackelberg.leaderQty).toBeCloseTo(210, 6);
    expect(out.stackelberg.followerQty).toBeCloseTo(105, 6);
    expect(out.stackelberg.totalQty).toBeCloseTo(315, 6);
    expect(out.stackelberg.price).toBeCloseTo(135, 6);
    expect(out.stackelberg.leaderProfit).toBeCloseTo(22050, 6);
    expect(out.stackelberg.followerProfit).toBeCloseTo(11025, 6);
  });

  it('matches Worked Example 2 (Vol 2 LM 1, Exhibit 19, PDF pp. 42–43: ArcCo vs BatCo Nash 2x2)', () => {
    const nash = solveNash2x2({
      lowLow: { row: 50, col: 70 },
      lowHigh: { row: 80, col: 0 },
      highLow: { row: 300, col: 350 },
      highHigh: { row: 500, col: 300 },
    });

    // Unique pure Nash Equilibrium: (ArcCo: High, BatCo: Low)
    expect(nash.pureNashCells).toHaveLength(1);
    expect(nash.primaryNash?.id).toBe('highLow');
    expect(nash.primaryNash?.rowStrategy).toBe('high');
    expect(nash.primaryNash?.colStrategy).toBe('low');
    expect(nash.primaryNash?.rowPayoff).toBe(300);
    expect(nash.primaryNash?.colPayoff).toBe(350);
    expect(nash.primaryNash?.jointProfit).toBe(650);

    // Strict dominant strategies
    expect(nash.rowDominantStrategy).toBe('high');
    expect(nash.colDominantStrategy).toBe('low');

    // Joint-profit-maximizing outcome: (High, High) with joint profit 800
    expect(nash.jointOptimumCells).toHaveLength(1);
    expect(nash.jointOptimumCells[0]?.id).toBe('highHigh');
    expect(nash.jointOptimumProfit).toBe(800);

    // Minimum integer side-payment from ArcCo to BatCo strictly above 350 - 300 = 50
    expect(nash.batcoCheatGain).toBe(50);
    expect(nash.minSidePayment).toBe(51);
    expect(nash.collusionSelfEnforcing).toBe(false);
    expect(nash.sidePaymentFeasible).toBe(true);
  });

  it('adapts 2x2 Nash equilibria and side-payment feasibility when payoff sliders change', () => {
    // Lower BatCo cheating payoff below 300 -> (High, High) becomes self-enforcing unique Nash
    const selfEnforcing = solveNash2x2({
      lowLow: { row: 50, col: 70 },
      lowHigh: { row: 80, col: 0 },
      highLow: { row: 300, col: 260 },
      highHigh: { row: 500, col: 300 },
    });
    expect(selfEnforcing.pureNashCells).toHaveLength(1);
    expect(selfEnforcing.primaryNash?.id).toBe('highHigh');
    expect(selfEnforcing.minSidePayment).toBe(0);
    expect(selfEnforcing.collusionSelfEnforcing).toBe(true);
    expect(selfEnforcing.sidePaymentFeasible).toBe(true);

    // Lower ArcCo coop payoff to 330 while BatCo cheat is 350 -> transfer of 51 leaves ArcCo < 300
    const infeasible = solveNash2x2({
      lowLow: { row: 50, col: 70 },
      lowHigh: { row: 80, col: 0 },
      highLow: { row: 300, col: 350 },
      highHigh: { row: 330, col: 300 },
    });
    expect(infeasible.minSidePayment).toBe(51);
    expect(infeasible.sidePaymentFeasible).toBe(false);
  });

  it('satisfies N=1 monopoly equivalence and N -> large convergence to competition', () => {
    const monopolyCase = computeCournotOligopoly({
      ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
      numFirms: 1,
    });
    expect(monopolyCase.cournot.totalQty).toBeCloseTo(
      monopolyCase.monopoly.totalQty,
      8,
    );
    expect(monopolyCase.cournot.price).toBeCloseTo(
      monopolyCase.monopoly.price,
      8,
    );
    expect(monopolyCase.cournot.totalProfit).toBeCloseTo(
      monopolyCase.monopoly.totalProfit,
      8,
    );

    const largeN = computeCournotOligopoly({
      ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
      numFirms: 100000,
    });
    expect(largeN.cournot.price).toBeCloseTo(largeN.competition.price, 2);
    expect(largeN.cournot.totalQty).toBeCloseTo(largeN.competition.totalQty, 2);
    expect(largeN.cournot.perFirmProfit).toBeLessThan(1e-4);

    // Monotonic convergence in N
    const n2 = computeCournotOligopoly({
      ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
      numFirms: 2,
    });
    const n5 = computeCournotOligopoly({
      ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
      numFirms: 5,
    });
    const n20 = computeCournotOligopoly({
      ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
      numFirms: 20,
    });
    expect(n2.cournot.price).toBeGreaterThan(n5.cournot.price);
    expect(n5.cournot.price).toBeGreaterThan(n20.cournot.price);
    expect(n20.cournot.price).toBeGreaterThan(n20.competition.price);
    expect(n2.cournot.totalQty).toBeLessThan(n5.cournot.totalQty);
    expect(n5.cournot.totalQty).toBeLessThan(n20.cournot.totalQty);
    expect(n20.cournot.totalQty).toBeLessThan(n20.competition.totalQty);
  });

  it('verifies reaction fixed points, strict market-structure ordering, and Stackelberg profit ranking', () => {
    const cases = [
      { demandIntercept: 450, demandSlope: 1.0, marginalCost: 30 },
      { demandIntercept: 800, demandSlope: 2.5, marginalCost: 120 },
      { demandIntercept: 200, demandSlope: 0.5, marginalCost: 0 },
    ];

    for (const c of cases) {
      const out = computeCournotOligopoly({
        ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
        ...c,
        numFirms: 2,
      });

      // Cournot fixed-point identity: R1(q2*) === q1* and R2(q1*) === q2*
      const qStar = out.duopoly.perFirmQty;
      expect(
        evaluateReactionFunction(
          c.demandIntercept,
          c.demandSlope,
          c.marginalCost,
          qStar,
        ),
      ).toBeCloseTo(qStar, 8);

      // Stackelberg follower sits strictly on Firm 2's reaction curve
      expect(
        evaluateReactionFunction(
          c.demandIntercept,
          c.demandSlope,
          c.marginalCost,
          out.stackelberg.leaderQty,
        ),
      ).toBeCloseTo(out.stackelberg.followerQty, 8);

      // Strict quantity ordering: Q_M < Q_Cournot < Q_S < Q_C
      expect(out.monopoly.totalQty).toBeLessThan(out.cournot.totalQty);
      expect(out.cournot.totalQty).toBeLessThan(out.stackelberg.totalQty);
      expect(out.stackelberg.totalQty).toBeLessThan(out.competition.totalQty);

      // Strict price ordering: P_C < P_S < P_Cournot < P_M
      expect(out.competition.price).toBeLessThan(out.stackelberg.price);
      expect(out.stackelberg.price).toBeLessThan(out.cournot.price);
      expect(out.cournot.price).toBeLessThan(out.monopoly.price);

      // Stackelberg first-mover profit ranking: pi_L > pi_Cournot > pi_F
      expect(out.stackelberg.leaderProfit).toBeGreaterThan(
        out.cournot.perFirmProfit,
      );
      expect(out.cournot.perFirmProfit).toBeGreaterThan(
        out.stackelberg.followerProfit,
      );
    }
  });

  it('guards MC >= a domain boundaries and sanitizes NaN / non-finite inputs', () => {
    const clamped = computeCournotOligopoly({
      ...DEFAULT_COURNOT_OLIGOPOLY_PARAMS,
      demandIntercept: 120,
      marginalCost: 200,
    });
    expect(clamped.mcClamped).toBe(true);
    expect(clamped.demandIntercept - clamped.marginalCost).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(clamped.cournot.price)).toBe(true);
    expect(Number.isFinite(clamped.cournot.totalQty)).toBe(true);
    expect(clamped.cournot.totalQty).toBeGreaterThan(0);

    const sanitized = computeCournotOligopoly({
      modelMode: Number.NaN,
      demandIntercept: Number.NaN,
      demandSlope: Number.POSITIVE_INFINITY,
      marginalCost: Number.NEGATIVE_INFINITY,
      numFirms: Number.NaN,
      nashBatcoCheat: Number.NaN,
      nashArccoCoop: Number.NaN,
    });
    expect(Number.isFinite(sanitized.cournot.price)).toBe(true);
    expect(Number.isFinite(sanitized.stackelberg.leaderProfit)).toBe(true);
    expect(Number.isFinite(sanitized.nash.minSidePayment)).toBe(true);
    expect(sanitized.cournot.perFirmQty).toBeCloseTo(140, 6);
  });

  it('computes Firm 1 profit heatmap grid with P <= 0 masked as null and finite positive Cournot optimum', () => {
    // gridSize = 31 gives step = 420 / 30 = 14, so index 10 hits q1 = 140, q2 = 140 exactly
    const grid = computeCournotProfitGrid(DEFAULT_COURNOT_OLIGOPOLY_PARAMS, 31);

    expect(grid.xValues).toHaveLength(31);
    expect(grid.yValues).toHaveLength(31);
    expect(grid.values).toHaveLength(31);
    expect(grid.values[0]).toHaveLength(31);

    // Exact Cournot point (q1 = 140, q2 = 140) is at xIdx = 10, yIdx = 10
    expect(grid.xValues[10]).toBeCloseTo(140, 6);
    expect(grid.yValues[10]).toBeCloseTo(140, 6);
    const cournotCell = grid.values[10]?.[10] ?? null;
    expect(cournotCell).not.toBeNull();
    expect(cournotCell as number).toBeCloseTo(19600, 6);

    // Upper-right corner (q1 = 420, q2 = 420): P = 450 - 840 = -390 <= 0 -> null
    expect(grid.values[30]?.[30]).toBeNull();

    // Verify every cell strictly satisfies P <= 0 => null, P > 0 => finite number
    let nullCount = 0;
    let finiteCount = 0;
    for (let yIdx = 0; yIdx < grid.yValues.length; yIdx++) {
      for (let xIdx = 0; xIdx < grid.xValues.length; xIdx++) {
        const q1 = grid.xValues[xIdx] ?? 0;
        const q2 = grid.yValues[yIdx] ?? 0;
        const p =
          DEFAULT_COURNOT_OLIGOPOLY_PARAMS.demandIntercept -
          DEFAULT_COURNOT_OLIGOPOLY_PARAMS.demandSlope * (q1 + q2);
        const v = grid.values[yIdx]?.[xIdx];
        if (p <= 0) {
          expect(v).toBeNull();
          nullCount += 1;
        } else {
          expect(typeof v).toBe('number');
          expect(Number.isFinite(v as number)).toBe(true);
          finiteCount += 1;
        }
      }
    }
    expect(nullCount).toBeGreaterThan(0);
    expect(finiteCount).toBeGreaterThan(0);
    expect(grid.clampedMaxVal).toBeGreaterThan(grid.minVal);
  });
});
