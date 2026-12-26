import { describe, expect, it } from 'vitest';
import {
  AHBALING,
  CFP_CC,
  CLT,
  computeAbsWaterfall,
  computeTrancheInterestPaid,
  DEFAULT_ABS_WATERFALL_PARAMS,
} from './abs-waterfall';

describe('ABS credit enhancement & subordination waterfall (CFA 2027 L1 V6 LM 18)', () => {
  it('reproduces Car Loan Trust (CLT) EUR 1,000M attachment points and EUR 70M loss', () => {
    const res = computeAbsWaterfall({ ...CLT, collateralLoss: 70 });

    expect(res.totalCollateral).toBe(1000);
    expect(res.totalNotes).toBe(1000);
    expect(res.collateralizationRatio).toBeCloseTo(1.0, 10);

    // Attachment points: [D: 0, C: 25, B: 75, A: 175] -> 17.5% subordination for A
    expect(res.tranchesByKey.D.attachment).toBe(0);
    expect(res.tranchesByKey.C.attachment).toBe(25);
    expect(res.tranchesByKey.B.attachment).toBe(75);
    expect(res.tranchesByKey.A.attachment).toBe(175);
    expect(res.tranchesByKey.A.subordinationPctOfNotes).toBeCloseTo(0.175, 10);

    // Surviving principals at L = EUR 70M: [A: 825, B: 100, C: 5, D: 0]
    expect(res.tranchesByKey.A.survivingPrincipal).toBeCloseTo(825, 10);
    expect(res.tranchesByKey.B.survivingPrincipal).toBeCloseTo(100, 10);
    expect(res.tranchesByKey.C.survivingPrincipal).toBeCloseTo(5, 10);
    expect(res.tranchesByKey.D.survivingPrincipal).toBeCloseTo(0, 10);
    expect(res.tranchesByKey.D.status).toBe('wiped');
    expect(res.tranchesByKey.C.status).toBe('impaired');
    expect(res.tranchesByKey.B.status).toBe('intact');
    expect(res.tranchesByKey.A.status).toBe('intact');
  });

  it('reproduces CLT Example 3 (EUR 90M loss) principal impairment and investor interest', () => {
    const loss90 = computeAbsWaterfall({ ...CLT, collateralLoss: 90, mrr: 0.04 });

    expect(loss90.tranchesByKey.A.survivingPrincipal).toBeCloseTo(825, 10);
    expect(loss90.tranchesByKey.B.survivingPrincipal).toBeCloseTo(85, 10);
    expect(loss90.tranchesByKey.B.recoveryPct).toBeCloseTo(0.85, 10);
    expect(loss90.tranchesByKey.C.survivingPrincipal).toBeCloseTo(0, 10);
    expect(loss90.tranchesByKey.D.survivingPrincipal).toBeCloseTo(0, 10);

    // Investor holds EUR 3M of B (MRR+150 bps) and EUR 2M of C (MRR+250 bps)
    expect(loss90.example3Investor.bInterestPaid).toBeCloseTo(140_250, 2);
    expect(loss90.example3Investor.cInterestPaid).toBeCloseTo(0, 2);
    expect(loss90.example3Investor.totalInterestPaid).toBeCloseTo(140_250, 2);

    // Direct helper check
    expect(computeTrancheInterestPaid(3_000_000, 0.85, 0.04, 150)).toBeCloseTo(140_250, 2);
    expect(computeTrancheInterestPaid(2_000_000, 0, 0.04, 250)).toBeCloseTo(0, 2);

    // Unimpaired baseline at L = 0 and L = 20M (only D absorbs 20M)
    const loss0 = computeAbsWaterfall({ ...CLT, collateralLoss: 0, mrr: 0.04 });
    const loss20 = computeAbsWaterfall({ ...CLT, collateralLoss: 20, mrr: 0.04 });
    expect(loss0.example3Investor.totalInterestPaid).toBeCloseTo(295_000, 2);
    expect(loss20.example3Investor.totalInterestPaid).toBeCloseTo(295_000, 2);
    expect(loss90.example3Investor.interestShortfall).toBeCloseTo(154_750, 2);
  });

  it('reproduces Ahbaling Trust SGD 400M 3-tranche default at SGD 140M loss', () => {
    const res = computeAbsWaterfall({ ...AHBALING, collateralLoss: 140 });

    expect(res.totalCollateral).toBe(400);
    expect(res.tranchesByKey.D.faceValue).toBe(0);
    expect(res.tranchesByKey.D.recoveryPct).toBe(1);
    expect(res.tranchesByKey.D.status).toBe('empty');

    expect(res.tranchesByKey.A.survivingPrincipal).toBeCloseTo(260, 10);
    expect(res.tranchesByKey.B.survivingPrincipal).toBeCloseTo(0, 10);
    expect(res.tranchesByKey.C.survivingPrincipal).toBeCloseTo(0, 10);
    expect(res.tranchesByKey.A.status).toBe('impaired');
    expect(res.tranchesByKey.B.status).toBe('wiped');
    expect(res.tranchesByKey.C.status).toBe('wiped');
  });

  it('reproduces CFP Credit Card ABS CHF 925M with CHF 25M overcollateralization', () => {
    const res = computeAbsWaterfall({ ...CFP_CC, collateralLoss: 50 });

    expect(res.totalNotes).toBe(900);
    expect(res.totalCollateral).toBe(925);
    expect(res.collateralizationRatio).toBeCloseTo(925 / 900, 10);

    // Tranche C attachment = OC (25) + D (50) = 75M = 8.333% of 900M notes
    expect(res.tranchesByKey.C.attachment).toBeCloseTo(75, 10);
    expect(res.tranchesByKey.C.subordinationPctOfNotes).toBeCloseTo(75 / 900, 10);
    expect(res.ocUsed).toBeCloseTo(25, 10);
    expect(res.ocRemaining).toBeCloseTo(0, 10);
    expect(res.tranchesByKey.D.loss).toBeCloseTo(25, 10);
    expect(res.tranchesByKey.C.loss).toBeCloseTo(0, 10);
  });

  it('conserves total losses across OC and tranches for every loss level', () => {
    for (const preset of [CLT, AHBALING, CFP_CC]) {
      const totalCollateral =
        preset.overcollateralization +
        preset.trancheA +
        preset.trancheB +
        preset.trancheC +
        preset.trancheD;

      for (let loss = 0; loss <= totalCollateral; loss += totalCollateral / 25) {
        const res = computeAbsWaterfall({ ...preset, collateralLoss: loss });
        const trancheLossSum = res.tranches.reduce((acc, t) => acc + t.loss, 0);
        expect(res.ocUsed + trancheLossSum).toBeCloseTo(res.clampedLoss, 9);
        expect(res.totalLossAllocated).toBeCloseTo(res.clampedLoss, 9);
        expect(res.totalSurvivingCollateral + res.clampedLoss).toBeCloseTo(
          res.totalCollateral,
          9,
        );
      }
    }
  });

  it('produces monotonic non-increasing recovery curves across pool loss', () => {
    const res = computeAbsWaterfall(CFP_CC);
    expect(res.recoveryCurve.length).toBeGreaterThanOrEqual(4);

    for (let i = 1; i < res.recoveryCurve.length; i++) {
      const prev = res.recoveryCurve[i - 1];
      const curr = res.recoveryCurve[i];
      if (!prev || !curr) continue;
      expect(curr.loss).toBeGreaterThanOrEqual(prev.loss);
      expect(curr.A).toBeLessThanOrEqual(prev.A + 1e-12);
      expect(curr.B).toBeLessThanOrEqual(prev.B + 1e-12);
      expect(curr.C).toBeLessThanOrEqual(prev.C + 1e-12);
      expect(curr.D).toBeLessThanOrEqual(prev.D + 1e-12);
    }
  });

  it('guards zero-sized tranches, clamps out-of-range losses, and sanitizes NaN inputs', () => {
    const zeroAll = computeAbsWaterfall({
      dealPreset: 3,
      overcollateralization: 0,
      trancheA: 0,
      trancheB: 0,
      trancheC: 0,
      trancheD: 0,
      collateralLoss: 50,
      mrr: 0.04,
    });
    expect(zeroAll.totalCollateral).toBe(0);
    expect(zeroAll.clampedLoss).toBe(0);
    expect(zeroAll.tranchesByKey.A.recoveryPct).toBe(1);
    expect(zeroAll.tranchesByKey.B.recoveryPct).toBe(1);
    expect(zeroAll.tranchesByKey.C.recoveryPct).toBe(1);
    expect(zeroAll.tranchesByKey.D.recoveryPct).toBe(1);

    const clampedHigh = computeAbsWaterfall({ ...CLT, collateralLoss: 5000 });
    expect(clampedHigh.clampedLoss).toBe(1000);
    expect(clampedHigh.tranchesByKey.A.survivingPrincipal).toBe(0);

    const clampedLow = computeAbsWaterfall({ ...CLT, collateralLoss: -120 });
    expect(clampedLow.clampedLoss).toBe(0);
    expect(clampedLow.tranchesByKey.D.recoveryPct).toBe(1);

    const sanitized = computeAbsWaterfall({
      dealPreset: Number.NaN,
      overcollateralization: Number.NaN,
      trancheA: Number.POSITIVE_INFINITY,
      trancheB: Number.NaN,
      trancheC: -10,
      trancheD: Number.NaN,
      collateralLoss: Number.NaN,
      mrr: Number.NaN,
    });
    expect(sanitized.tranchesByKey.A.faceValue).toBe(
      DEFAULT_ABS_WATERFALL_PARAMS.trancheA,
    );
    expect(sanitized.tranchesByKey.C.faceValue).toBe(0);
    expect(Number.isFinite(sanitized.collateralizationRatio)).toBe(true);
    expect(Number.isFinite(sanitized.example3Investor.totalInterestPaid)).toBe(true);
  });
});
