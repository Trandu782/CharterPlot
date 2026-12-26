import { describe, expect, it } from 'vitest';
import {
  computeAdditiveBinomialTree,
  computeBayesianUpdate,
  computeConditionalBayes,
  DEFAULT_CONDITIONAL_BAYES_PARAMS,
} from './conditional-bayes';

describe('conditional-bayes math engine (2027 CFA L1 V1 LM 6)', () => {
  it('matches EcoMed A/S Bayesian Updating case study (V1 LM 6, PDF pp. 306-309)', () => {
    const result = computeBayesianUpdate([0.45, 0.3, 0.25], [0.75, 0.2, 0.05]);

    expect(result.isZeroLikelihood).toBe(false);
    expect(result.priorsAutoNormalized).toBe(false);
    expect(result.totalProbB).toBeCloseTo(0.41, 6);
    expect(result.totalProbNotB).toBeCloseTo(0.59, 6);

    const [exceed, meet, fallShort] = result.states;
    expect(exceed.joint).toBeCloseTo(0.3375, 6);
    expect(meet.joint).toBeCloseTo(0.06, 6);
    expect(fallShort.joint).toBeCloseTo(0.0125, 6);

    expect(exceed.posterior).toBeCloseTo(0.3375 / 0.41, 6);
    expect(exceed.posterior * 100).toBeCloseTo(82.32, 2);

    expect(meet.posterior).toBeCloseTo(0.06 / 0.41, 6);
    expect(meet.posterior * 100).toBeCloseTo(14.63, 2);

    expect(fallShort.posterior).toBeCloseTo(0.0125 / 0.41, 6);
    expect(fallShort.posterior * 100).toBeCloseTo(3.05, 2);

    expect(result.posteriorSum).toBeCloseTo(1, 10);
    expect(exceed.bayesFactor).toBeCloseTo(0.75 / 0.41, 6);
    expect(exceed.shift).toBeGreaterThan(0);
    expect(meet.shift).toBeLessThan(0);
    expect(fallShort.shift).toBeLessThan(0);
  });

  it('auto-normalizes unnormalized raw priors while keeping posteriors summing to 1', () => {
    const result = computeBayesianUpdate([90, 60, 50], [0.75, 0.2, 0.05]);
    expect(result.priorsAutoNormalized).toBe(true);
    expect(result.rawPriorSum).toBeCloseTo(200, 6);
    expect(result.states[0].prior).toBeCloseTo(0.45, 6);
    expect(result.states[1].prior).toBeCloseTo(0.3, 6);
    expect(result.states[2].prior).toBeCloseTo(0.25, 6);
    expect(result.totalProbB).toBeCloseTo(0.41, 6);
    expect(result.posteriorSum).toBeCloseTo(1, 10);
  });

  it('guards against zero likelihood and zero raw priors without NaN', () => {
    const zeroLike = computeBayesianUpdate([0.45, 0.3, 0.25], [0, 0, 0]);
    expect(zeroLike.isZeroLikelihood).toBe(true);
    expect(zeroLike.totalProbB).toBe(0);
    for (const s of zeroLike.states) {
      expect(Number.isFinite(s.posterior)).toBe(true);
      expect(Number.isFinite(s.bayesFactor)).toBe(true);
      expect(s.posterior).toBe(0);
    }

    const zeroPrior = computeBayesianUpdate([0, 0, 0], [0.5, 0.5, 0.5]);
    expect(zeroPrior.isZeroLikelihood).toBe(false);
    expect(zeroPrior.states[0].prior).toBeCloseTo(1 / 3, 6);
    expect(zeroPrior.posteriorSum).toBeCloseTo(1, 10);
  });

  it('matches Three-Period Additive Binomial Tree conditional expectations and variances (V1 LM 6, Exhibits 25-27)', () => {
    const rootTree = computeAdditiveBinomialTree(100, 10, 0.6, 0);
    expect(rootTree.nodes).toHaveLength(10);
    expect(rootTree.edges).toHaveLength(12);

    // Unconditional at t=0 (P0 = 100)
    expect(rootTree.unconditionalExpectation).toBeCloseTo(106, 6);
    expect(rootTree.unconditionalVariance).toBeCloseTo(288, 6);
    expect(rootTree.varianceReductionPct).toBeCloseTo(0, 6);

    // Conditioned on P1 = 110 (node id 1)
    const p1UpTree = computeAdditiveBinomialTree(100, 10, 0.6, 1);
    expect(p1UpTree.selectedNode.price).toBeCloseTo(110, 6);
    expect(p1UpTree.selectedNode.conditionalExpectation).toBeCloseTo(114, 6);
    expect(p1UpTree.selectedNode.conditionalVariance).toBeCloseTo(192, 6);
    expect(p1UpTree.varianceReductionPct).toBeCloseTo(1 / 3, 6);

    // Conditioned on P2 = 100 (node id 4)
    const p2UdTree = computeAdditiveBinomialTree(100, 10, 0.6, 4);
    expect(p2UdTree.selectedNode.price).toBeCloseTo(100, 6);
    expect(p2UdTree.selectedNode.conditionalExpectation).toBeCloseTo(102, 6);
    expect(p2UdTree.selectedNode.conditionalVariance).toBeCloseTo(96, 6);
    expect(p2UdTree.varianceReductionPct).toBeCloseTo(2 / 3, 6);

    // Variance strictly shrinks with deeper conditioning: 288 > 192 > 96 > 0
    const terminalNode = p2UdTree.nodes[7]!;
    expect(terminalNode.t).toBe(3);
    expect(terminalNode.conditionalVariance).toBeCloseTo(0, 10);
    expect(rootTree.unconditionalVariance).toBeGreaterThan(
      p1UpTree.selectedNode.conditionalVariance,
    );
    expect(p1UpTree.selectedNode.conditionalVariance).toBeGreaterThan(
      p2UdTree.selectedNode.conditionalVariance,
    );
    expect(p2UdTree.selectedNode.conditionalVariance).toBeGreaterThan(
      terminalNode.conditionalVariance,
    );
  });

  it('satisfies the Law of Total Expectation across t=1, t=2, and t=3', () => {
    const tree = computeAdditiveBinomialTree(120, 15, 0.35, 0);
    expect(tree.lawOfTotalExpectationT1).toBeCloseTo(tree.unconditionalExpectation, 8);
    expect(tree.lawOfTotalExpectationT2).toBeCloseTo(tree.unconditionalExpectation, 8);
    expect(tree.lawOfTotalExpectationT3).toBeCloseTo(tree.unconditionalExpectation, 8);
  });

  it('computes accurate reachability and conditional probabilities for intermediate nodes', () => {
    // Node 4 is t=2 UD (P2 = 100); only node 4 itself, node 7 (UUD=110), and node 8 (UDD=90) are reachable
    const tree = computeAdditiveBinomialTree(100, 10, 0.6, 4);
    const reachableIds = tree.nodes.filter((n) => n.isReachable).map((n) => n.id);
    expect(reachableIds).toEqual([4, 7, 8]);

    expect(tree.nodes[7]!.condProbFromSelected).toBeCloseTo(0.6, 6);
    expect(tree.nodes[8]!.condProbFromSelected).toBeCloseTo(0.4, 6);
    expect(tree.nodes[6]!.condProbFromSelected).toBe(0);
    expect(tree.nodes[9]!.condProbFromSelected).toBe(0);

    const reachableEdges = tree.edges.filter((e) => e.isReachable);
    expect(reachableEdges).toHaveLength(2);
  });

  it('sanitizes NaN/out-of-range inputs and produces deterministic output', () => {
    const bad = computeConditionalBayes({
      ...DEFAULT_CONDITIONAL_BAYES_PARAMS,
      viewModeTab: Number.NaN,
      prior1: Number.NaN,
      like1: 1.5,
      upProb: -0.2,
      selectedNode: 99,
      priceStep: -5,
    });

    expect(bad.viewModeTab).toBe(0);
    expect(Number.isFinite(bad.bayes.totalProbB)).toBe(true);
    expect(bad.bayes.states[0].likelihood).toBe(1);
    expect(bad.tree.upProb).toBe(0);
    expect(bad.tree.selectedNodeId).toBe(5);
    expect(bad.tree.priceStep).toBe(0);
    expect(bad.tree.unconditionalVariance).toBe(0);

    const a = computeConditionalBayes(DEFAULT_CONDITIONAL_BAYES_PARAMS);
    const b = computeConditionalBayes(DEFAULT_CONDITIONAL_BAYES_PARAMS);
    expect(a).toEqual(b);
  });
});
