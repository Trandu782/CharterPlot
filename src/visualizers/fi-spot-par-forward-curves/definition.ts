import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeSpotParForward,
  DEFAULT_SPOT_PAR_FORWARD_PARAMS,
  type SpotParForwardOutput,
  type SpotParForwardParams,
} from '@/math/fixed-income/spot-par-forward-curves';

function signedRateLatex(rate: number): string {
  const pct = (rate * 100).toFixed(2);
  return rate < 0 ? `${pct}\\%` : `+${pct}\\%`;
}

export const spotParForwardDefinition: VisualizerDefinition<
  SpotParForwardParams,
  SpotParForwardOutput
> = {
  id: 'fi-spot-par-forward-curves',
  slug: 'spot-par-forward-curves',
  schemaVersion: 1,
  title: 'Spot, par, and implied forward curves',
  subtitle:
    'Compare 10-year spot, par, and 1-year implied forward rates across yield curve shapes, verify no-arbitrage bond pricing equivalence, and inspect the (A, τ) forward-rate surface.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 6,
    topicSlug: 'fixed-income',
    topicTitle: 'Fixed Income',
    learningModules: [
      {
        number: 9,
        title: 'The Term Structure of Interest Rates: Spot, Par, and Forward Curves',
      },
    ],
    losKeywords: [
      'spot curve',
      'par curve',
      'forward curve',
      'implied forward rate',
      'no-arbitrage bond pricing',
      'negative sovereign yields',
      'term structure ordering',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d', 'surface-3d'],
  parameters: [
    {
      id: 'curveRegime',
      label: 'Term structure regime',
      symbolLatex: '\\text{Regime}',
      varKey: 'regime',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.curveRegime,
      options: [
        { value: 0, label: 'Custom' },
        { value: 1, label: 'Inverted' },
        { value: 2, label: 'Swiss Neg.' },
        { value: 3, label: 'Canada 5Y' },
      ],
      group: 'Curve shape',
    },
    {
      id: 'shortRateZ1',
      label: '1-year spot rate (Z₁)',
      symbolLatex: 'Z_1',
      varKey: 'z1',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.015,
      max: 0.08,
      step: 0.001,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.shortRateZ1,
      group: 'Curve shape',
    },
    {
      id: 'curveSlope',
      label: '10Y–1Y curve slope (Z₁₀ − Z₁)',
      symbolLatex: '\\Delta Z',
      varKey: 'slope',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.04,
      max: 0.05,
      step: 0.001,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.curveSlope,
      group: 'Curve shape',
    },
    {
      id: 'curveCurvature',
      label: 'Mid-curve curvature (hump)',
      symbolLatex: '\\kappa',
      varKey: 'curv',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: -0.02,
      max: 0.02,
      step: 0.001,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.curveCurvature,
      group: 'Curve shape',
    },
    {
      id: 'forwardStart',
      label: 'Forward start year (A)',
      symbolLatex: 'A',
      varKey: 'fwdA',
      colorRole: 'series-b',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 1,
      max: 9,
      step: 1,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.forwardStart,
      group: 'Forward interval',
    },
    {
      id: 'forwardTenor',
      label: 'Forward tenor (τ = B − A)',
      symbolLatex: '\\tau',
      varKey: 'fwdTau',
      colorRole: 'series-b',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 1,
      max: 9,
      step: 1,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.forwardTenor,
      dynamicBounds: (curr) => {
        const startA = Math.min(9, Math.max(1, Math.round(curr.forwardStart)));
        const maxTau = Math.max(1, 10 - startA);
        return {
          min: 1,
          max: maxTau,
          reason:
            curr.forwardTenor >= maxTau
              ? `Capped at ${maxTau} yr${maxTau === 1 ? '' : 's'} so B = A + τ stays within the 10-year term structure.`
              : undefined,
        };
      },
      group: 'Forward interval',
    },
    {
      id: 'testBondCoupon',
      label: 'Test bond coupon rate (c)',
      symbolLatex: 'c',
      varKey: 'coupon',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.1,
      step: 0.0025,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.testBondCoupon,
      group: 'No-arbitrage bond',
    },
    {
      id: 'testBondMaturity',
      label: 'Test bond maturity (N)',
      symbolLatex: 'N',
      varKey: 'matN',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'years',
      precision: 0,
      min: 2,
      max: 10,
      step: 1,
      defaultValue: DEFAULT_SPOT_PAR_FORWARD_PARAMS.testBondMaturity,
      group: 'No-arbitrage bond',
    },
  ],
  formulas: [
    {
      id: 'implied-forward-and-par',
      title: 'Implied forward rate and bootstrapped par rate',
      symbolicLatex:
        '\\text{IFR}_{\\htmlData{var=fwdA}{A},\\,\\htmlData{var=fwdTau}{\\tau}} = \\left[\\frac{(1 + \\htmlData{var=z1}{Z}_{B})^{\\htmlData{var=fwdA}{A}+\\htmlData{var=fwdTau}{\\tau}}}{(1 + \\htmlData{var=z1}{Z}_{\\htmlData{var=fwdA}{A}})^{\\htmlData{var=fwdA}{A}}}\\right]^{\\frac{1}{\\htmlData{var=fwdTau}{\\tau}}} - 1, \\qquad \\text{Par}_{\\htmlData{var=matN}{N}} = \\frac{1 - (1 + Z_{\\htmlData{var=matN}{N}})^{-\\htmlData{var=matN}{N}}}{\\sum_{t=1}^{\\htmlData{var=matN}{N}} (1 + Z_t)^{-t}}',
      substitutedLatex: (_p, r) => {
        const a = r.selectedForwardStart;
        const tau = r.selectedForwardTenor;
        const b = r.selectedForwardEnd;
        const ifrPct = (r.selectedForwardRate * 100).toFixed(2);
        const parAtN = ((r.tenors[r.testBondMaturity - 1]?.parRate ?? 0) * 100).toFixed(2);
        return `\\text{IFR}_{${a},${tau}} = \\left[\\frac{(1${signedRateLatex(r.selectedSpotB)})^{${b}}}{(1${signedRateLatex(r.selectedSpotA)})^{${a}}}\\right]^{1/${tau}} - 1 = ${ifrPct}\\%, \\qquad \\text{Par}_{${r.testBondMaturity}} = ${parAtN}\\%`;
      },
      linkedVars: [
        { varKey: 'z1', label: 'Z_t', meaning: 'Spot (zero-coupon) curve', colorRole: 'accent' },
        { varKey: 'fwdA', label: 'A', meaning: 'Forward start year', colorRole: 'series-b' },
        { varKey: 'fwdTau', label: 'τ', meaning: 'Forward tenor (B − A)', colorRole: 'series-b' },
        { varKey: 'matN', label: 'N', meaning: 'Maturity horizon (years)', colorRole: 'series-a' },
      ],
    },
    {
      id: 'spot-forward-pricing-equivalence',
      title: 'No-arbitrage bond valuation: spot rates vs. chained 1Y forwards',
      symbolicLatex:
        'PV = \\sum_{t=1}^{\\htmlData{var=matN}{N}} \\frac{CF_t(\\htmlData{var=coupon}{c})}{(1 + \\htmlData{var=z1}{Z}_t)^t} = \\sum_{t=1}^{\\htmlData{var=matN}{N}} \\frac{CF_t(\\htmlData{var=coupon}{c})}{\\prod_{k=0}^{t-1} (1 + \\text{IFR}_{k,1})}',
      substitutedLatex: (_p, r) =>
        `PV_{\\text{spot}} = \\$${r.bondPriceBySpots.toFixed(3)} = PV_{\\text{fwd}} = \\$${r.bondPriceByForwards.toFixed(3)}, \\qquad \\text{YTM}_{${r.testBondMaturity}\\text{Y}} = ${(r.bondYtm * 100).toFixed(3)}\\%`,
      linkedVars: [
        { varKey: 'coupon', label: 'c', meaning: 'Annual coupon rate', colorRole: 'neutral' },
        { varKey: 'matN', label: 'N', meaning: 'Bond maturity (years)', colorRole: 'neutral' },
        { varKey: 'z1', label: 'Z_t', meaning: 'Spot discount rates', colorRole: 'accent' },
      ],
    },
  ],
  kpis: [
    {
      id: 'selected-ifr',
      label: 'Implied forward rate (IFR)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.selectedForwardRate,
      getDeltaLabel: (r) => {
        const diffBps = r.forwardMinusSpotB * 10000;
        const sign = diffBps > 0 ? '+' : '';
        return {
          text: `${r.selectedForwardLabel} · ${sign}${diffBps.toFixed(0)} bps vs Z${r.selectedForwardEnd}`,
          tone: diffBps > 1 ? 'positive' : diffBps < -1 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'ten-year-spot',
      label: '10Y spot rate (Z₁₀)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.tenors[9]?.spotRate ?? 0,
      getDeltaLabel: (r) => {
        const slopeBps = r.spotSpread10v1 * 10000;
        const sign = slopeBps > 0 ? '+' : '';
        return {
          text: `10Y–1Y slope ${sign}${slopeBps.toFixed(0)} bps`,
          tone: slopeBps > 1 ? 'positive' : slopeBps < -1 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'ten-year-par',
      label: '10Y par rate (Par₁₀)',
      format: 'percent',
      precision: 2,
      getValue: (r) => r.tenors[9]?.parRate ?? 0,
      getDeltaLabel: (r) => ({
        text: r.orderingSummary,
        tone:
          r.curveOrdering === 'upward-positive'
            ? 'positive'
            : r.curveOrdering === 'inverted'
              ? 'negative'
              : 'neutral',
      }),
    },
    {
      id: 'test-bond-pv',
      label: 'Test bond PV (spot = fwd)',
      format: 'currency',
      precision: 3,
      getValue: (r) => r.bondPriceBySpots,
      getDeltaLabel: (r) => ({
        text: `YTM ${(r.bondYtm * 100).toFixed(3)}% · Exact match`,
        tone: 'neutral',
      }),
    },
  ],
  presets: [
    {
      id: 'normal-upward-curve',
      label: 'Normal upward curve',
      tag: 'Fwd > Spot > Par',
      params: {
        curveRegime: 0,
        shortRateZ1: 0.015,
        curveSlope: 0.025,
        curveCurvature: 0.004,
        forwardStart: 3,
        forwardTenor: 1,
        testBondCoupon: 0.05,
        testBondMaturity: 5,
      },
      intuitionNote:
        'When positive spot rates rise with maturity, marginal 1-year forwards pull the average spot curve up while coupon-weighted par yields lag below spot rates.',
    },
    {
      id: 'flat-term-structure',
      label: 'Flat term structure',
      tag: 'Fwd = Spot = Par',
      params: {
        curveRegime: 0,
        shortRateZ1: 0.035,
        curveSlope: 0.0,
        curveCurvature: 0.0,
        forwardStart: 3,
        forwardTenor: 2,
        testBondCoupon: 0.035,
        testBondMaturity: 5,
      },
      intuitionNote:
        'With zero slope and zero curvature, every maturity compounds at 3.50%, collapsing the spot, par, and implied forward curves onto one horizontal line.',
    },
    {
      id: 'inverted-sovereign-curve',
      label: 'Inverted yield curve',
      tag: 'Par > Spot > Fwd',
      params: {
        curveRegime: 1,
        shortRateZ1: 0.0525,
        curveSlope: -0.0165,
        curveCurvature: -0.002,
        forwardStart: 3,
        forwardTenor: 1,
        testBondCoupon: 0.045,
        testBondMaturity: 5,
      },
      intuitionNote:
        'When spot rates fall with maturity, marginal 1-year forward rates sit below spot rates and heavy early coupons pull par yields above the spot curve.',
    },
    {
      id: 'humped-mid-curve',
      label: 'Humped mid-curve belly',
      tag: 'Belly peak',
      params: {
        curveRegime: 0,
        shortRateZ1: 0.022,
        curveSlope: 0.004,
        curveCurvature: 0.018,
        forwardStart: 5,
        forwardTenor: 2,
        testBondCoupon: 0.04,
        testBondMaturity: 6,
      },
      intuitionNote:
        'A pronounced mid-maturity hump drives 1-year forward rates sharply above spot rates in years 2–4 before plunging below spot rates past the belly peak.',
    },
    {
      id: 'swiss-negative-sovereign',
      label: 'Swiss negative sovereign curve',
      tag: 'Par > Spot · 9y1y +0.54%',
      params: {
        curveRegime: 2,
        shortRateZ1: -0.008,
        curveSlope: 0.007,
        curveCurvature: 0.0,
        forwardStart: 9,
        forwardTenor: 1,
        testBondCoupon: 0.005,
        testBondMaturity: 5,
      },
      intuitionNote:
        'On an upward-sloping negative spot curve, par yields sit slightly above spot rates and implied forwards cross into positive territory (+0.54% at 9y1y).',
    },
  ],
  storySteps: [
    {
      id: 'step-normal-ordering',
      stepIndex: 1,
      title: 'Upward positive spots stack Forward above Spot above Par',
      body: 'Because each spot rate Z_t is the geometric average of 1-year forwards from year 1 through t, an upward-sloping curve requires marginal forwards to sit above the average. Meanwhile, a par bond pays earlier coupons discounted at lower short-end spots, pulling its required coupon below Z_t.',
      params: {
        curveRegime: 0,
        shortRateZ1: 0.015,
        curveSlope: 0.025,
        curveCurvature: 0.004,
        forwardStart: 3,
        forwardTenor: 1,
      },
      highlightVarKey: 'z1',
    },
    {
      id: 'step-flat-collapse',
      stepIndex: 2,
      title: 'Zero slope collapses all three curves into one line',
      body: 'Set the curve slope and curvature to zero and the spot, par, and forward curves coincide at every maturity. Whenever the term structure is flat, reinvestment rates match zero-coupon rates and coupon timing no longer shifts the par yield.',
      params: {
        curveRegime: 0,
        shortRateZ1: 0.035,
        curveSlope: 0.0,
        curveCurvature: 0.0,
        forwardStart: 3,
        forwardTenor: 2,
      },
      highlightVarKey: 'slope',
    },
    {
      id: 'step-inversion-reversal',
      stepIndex: 3,
      title: 'An inverted curve reverses the hierarchy to Par > Spot > Forward',
      body: 'When longer maturities carry lower spot rates, the marginal forward rate over each additional year must sit below the spot average to drag it down. Earlier coupons are now discounted at higher short rates, lifting par yields above the spot curve.',
      params: {
        curveRegime: 1,
        forwardStart: 3,
        forwardTenor: 1,
      },
      highlightVarKey: 'fwdA',
    },
    {
      id: 'step-negative-sovereign-paradox',
      stepIndex: 4,
      title: 'Upward negative spots place Par above Spot and create positive forwards',
      body: 'Under the Swiss negative spot curve, rising rates are still negative from Year 1 through Year 10, so larger early discount factors push par rates slightly above spot rates. Even though Z_9 and Z_10 are both negative, the steeper rise into Year 10 implies a positive +0.54% 9y1y forward rate.',
      params: {
        curveRegime: 2,
        forwardStart: 9,
        forwardTenor: 1,
      },
      highlightVarKey: 'fwdTau',
    },
    {
      id: 'step-no-arb-and-surface',
      stepIndex: 5,
      title: 'Verify no-arbitrage bond pricing and inspect the forward surface',
      body: 'Switch to the Canada 5Y regime with a 1.00% coupon bond: discounting each cash flow by spot rates or by chained 1-year forwards yields the exact same price ($99.50) and 1.104% YTM. Open the 2D Heatmap or 3D Surface tab to explore IFR(A, τ) across the entire valid triangle A + τ ≤ 10.',
      params: {
        curveRegime: 3,
        testBondCoupon: 0.01,
        testBondMaturity: 5,
        forwardStart: 3,
        forwardTenor: 2,
      },
      highlightVarKey: 'matN',
    },
  ],
  compute: (params) => computeSpotParForward(params),
};
