import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeStartupVcScenarioDcf,
  DEFAULT_STARTUP_VC_PARAMS,
  FOLIUM_BASE_CAPITAL_Y4,
  FOLIUM_BASE_FCFF,
  FOLIUM_BASE_NOPAT_Y5,
  FOLIUM_BASE_WACC,
  MERLION_FCFE_SCHEDULE,
  PREMVOL_BENCHMARK,
  STARTUP_VC_MIN_SPREAD,
  type StartupVcParams,
  type StartupVcResult,
} from '@/math/equities/startup-vc-scenario-dcf';

const FOLIUM_BASE_SGR =
  (1 - (FOLIUM_BASE_FCFF[4] ?? 16.92) / FOLIUM_BASE_NOPAT_Y5) *
  (FOLIUM_BASE_NOPAT_Y5 / FOLIUM_BASE_CAPITAL_Y4);

function computeMerlionExplicitPv(costOfEquity: number, horizon: number): number {
  const n = Math.max(1, Math.min(MERLION_FCFE_SCHEDULE.length - 1, Math.round(horizon)));
  const re = Math.max(0.01, costOfEquity);
  let pv = 0;
  for (let i = 1; i <= n; i++) {
    pv += (MERLION_FCFE_SCHEDULE[i - 1] ?? 0) / Math.pow(1 + re, i);
  }
  return pv;
}

export const startupVcScenarioDcfDefinition: VisualizerDefinition<
  StartupVcParams,
  StartupVcResult
> = {
  id: 'eq-startup-vc-scenario-dcf',
  slug: 'startup-vc-scenario-dcf',
  schemaVersion: 1,
  title: 'Start-up VC, Folium scenarios, and implied gₗ',
  subtitle:
    'Value early-stage start-ups with target ROI and distress weighting, test Folium AG’s four-scenario FCFF SGR model, and reverse-engineer market-implied long-run growth gₗ.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 5,
    topicSlug: 'equities',
    topicTitle: 'Equities',
    learningModules: [
      { number: 8, title: 'Financial Statement Forecasting in Equity Valuation' },
      { number: 11, title: 'Equity Analyst Research Reports' },
    ],
    losKeywords: [
      'start-up venture capital valuation',
      'pre-money and post-money valuation',
      'distress-adjusted intrinsic value',
      'FCFF sustainable growth rate',
      'scenario valuation',
      'implied long-run FCFE growth rate',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'studioMode',
      label: 'Analysis framework',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2,
      step: 1,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.studioMode,
      options: [
        { value: 0, label: 'VC & Distress' },
        { value: 1, label: 'Folium Scenarios' },
        { value: 2, label: 'Implied gₗ (LM 11)' },
      ],
      group: 'Studio mode',
    },
    {
      id: 'exitRevenue',
      label: 'Expected exit revenue (Sₙ)',
      symbolLatex: 'S_n',
      varKey: 'exitRev',
      colorRole: 'accent',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 100,
      max: 20000,
      step: 100,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.exitRevenue,
      group: 'VC & distress (LM 8)',
    },
    {
      id: 'exitPsMultiple',
      label: 'Exit P/S multiple',
      symbolLatex: 'P/S',
      varKey: 'exitPs',
      colorRole: 'series-a',
      unit: 'x',
      format: 'ratio',
      precision: 2,
      min: 0.5,
      max: 15.0,
      step: 0.25,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.exitPsMultiple,
      group: 'VC & distress (LM 8)',
    },
    {
      id: 'targetRoi',
      label: 'Target ROI multiple',
      symbolLatex: '\\text{ROI}',
      varKey: 'roi',
      colorRole: 'series-b',
      unit: 'x',
      format: 'ratio',
      precision: 1,
      min: 1.5,
      max: 30.0,
      step: 0.5,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.targetRoi,
      group: 'VC & distress (LM 8)',
    },
    {
      id: 'horizonYears',
      label: 'Exit horizon (n)',
      symbolLatex: 'n',
      varKey: 'nVc',
      colorRole: 'neutral',
      unit: 'yrs',
      format: 'decimal',
      precision: 0,
      min: 2,
      max: 10,
      step: 1,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.horizonYears,
      group: 'VC & distress (LM 8)',
    },
    {
      id: 'newEquity',
      label: 'New equity check (Iₙₑw)',
      symbolLatex: 'I_{\\text{new}}',
      varKey: 'newEq',
      colorRole: 'accent',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 10,
      max: 5000,
      step: 25,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.newEquity,
      dynamicBounds: (curr) => {
        const postMoney =
          (curr.exitRevenue * curr.exitPsMultiple) / Math.max(1.01, curr.targetRoi);
        const maxAllowed = Math.max(10, Number((postMoney * 0.95).toFixed(2)));
        return {
          max: maxAllowed,
          reason:
            curr.newEquity >= maxAllowed - 1
              ? 'Kept below post-money valuation so pre-money equity stays positive.'
              : undefined,
        };
      },
      group: 'VC & distress (LM 8)',
    },
    {
      id: 'pDistress',
      label: 'Distress probability (p_d)',
      symbolLatex: 'p_d',
      varKey: 'pDist',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 0,
      min: 0.0,
      max: 0.8,
      step: 0.05,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.pDistress,
      group: 'VC & distress (LM 8)',
    },
    {
      id: 'liquidationValue',
      label: 'Future liquidation value (L)',
      symbolLatex: 'L',
      varKey: 'liqVal',
      colorRole: 'neutral',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 2000,
      step: 10,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.liquidationValue,
      group: 'VC & distress (LM 8)',
    },
    {
      id: 'foliumWacc',
      label: 'Folium WACC',
      symbolLatex: '\\text{WACC}',
      varKey: 'foliumWacc',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.05,
      max: 0.14,
      step: 0.0025,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.foliumWacc,
      group: 'Folium AG DCF (LM 8)',
    },
    {
      id: 'foliumFcffScale',
      label: 'Folium FCFF / margin scale',
      symbolLatex: 's_{\\text{FCFF}}',
      varKey: 'foliumScale',
      colorRole: 'accent',
      unit: 'x',
      format: 'ratio',
      precision: 2,
      min: 0.4,
      max: 1.6,
      step: 0.05,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.foliumFcffScale,
      dynamicBounds: (curr) => {
        const maxScale = Math.max(
          0.4,
          Number(((curr.foliumWacc - STARTUP_VC_MIN_SPREAD) / FOLIUM_BASE_SGR).toFixed(2)),
        );
        return {
          max: Math.min(1.6, maxScale),
          reason:
            maxScale < 1.6 && curr.foliumFcffScale >= maxScale - 0.02
              ? 'Capped so FCFF SGR remains at least 25 bps below WACC.'
              : undefined,
        };
      },
      group: 'Folium AG DCF (LM 8)',
    },
    {
      id: 'merlionMarketCap',
      label: 'Merlion market cap (Pₜ)',
      symbolLatex: 'P_t',
      varKey: 'merlionPt',
      colorRole: 'accent',
      unit: 'M',
      format: 'decimal',
      precision: 0,
      min: 5000,
      max: 60000,
      step: 500,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.merlionMarketCap,
      dynamicBounds: (curr) => {
        const minValidCap = Math.ceil(
          computeMerlionExplicitPv(curr.merlionCostOfEquity, curr.merlionHorizon) + 250,
        );
        const effMin = Math.max(5000, minValidCap);
        return {
          min: effMin,
          reason:
            effMin > 5000 && curr.merlionMarketCap <= effMin + 100
              ? 'Kept above explicit FCFE present value so implied terminal value stays positive.'
              : undefined,
        };
      },
      group: 'Implied gₗ (LM 11)',
    },
    {
      id: 'merlionCostOfEquity',
      label: 'Merlion cost of equity (rₑ)',
      symbolLatex: 'r_e',
      varKey: 'merlionRe',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0.06,
      max: 0.2,
      step: 0.0025,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.merlionCostOfEquity,
      group: 'Implied gₗ (LM 11)',
    },
    {
      id: 'merlionHorizon',
      label: 'Explicit FCFE horizon (n)',
      symbolLatex: 'n',
      varKey: 'merlionN',
      colorRole: 'series-b',
      unit: 'yrs',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 5,
      step: 1,
      defaultValue: DEFAULT_STARTUP_VC_PARAMS.merlionHorizon,
      group: 'Implied gₗ (LM 11)',
    },
  ],
  formulas: [
    {
      id: 'vc-distress-valuation',
      title: 'VC post-money, pre-money & distress value (LM 8)',
      symbolicLatex:
        'IV_{\\text{post}} = \\frac{\\htmlData{var=exitRev}{S_n}\\times\\htmlData{var=exitPs}{(P/S)}}{\\htmlData{var=roi}{\\text{ROI}}},\\; V_{\\text{pre}} = IV_{\\text{post}} - \\htmlData{var=newEq}{I_{\\text{new}}},\\; \\text{IRR} = \\htmlData{var=roi}{\\text{ROI}}^{1/\\htmlData{var=nVc}{n}} - 1,\\; IV_{\\text{adj}} = (1-\\htmlData{var=pDist}{p_d})IV_{\\text{post}} + \\htmlData{var=pDist}{p_d}\\frac{\\htmlData{var=liqVal}{L}}{\\htmlData{var=roi}{\\text{ROI}}}',
      substitutedLatex: (_p, r) => {
        const { vc } = r;
        const basePart = `IV_{\\text{post}} = \\frac{${vc.exitRevenue.toFixed(1)} \\times ${vc.exitPsMultiple.toFixed(2)}}{${vc.targetRoi.toFixed(1)}} = ${vc.postMoney.toFixed(2)}\\text{M}, \\quad V_{\\text{pre}} = ${vc.preMoney.toFixed(2)}\\text{M}, \\quad \\text{IRR} = ${(vc.impliedIrr * 100).toFixed(2)}\\%`;
        if (vc.pDistress > 0) {
          return `${basePart}, \\quad IV_{\\text{adj}} = ${vc.distressWeightedValue.toFixed(2)}\\text{M}`;
        }
        return basePart;
      },
      linkedVars: [
        { varKey: 'exitRev', label: 'Sₙ', meaning: 'Exit revenue', colorRole: 'accent' },
        { varKey: 'exitPs', label: 'P/S', meaning: 'Exit sales multiple', colorRole: 'series-a' },
        { varKey: 'roi', label: 'ROI', meaning: 'Target return multiple', colorRole: 'series-b' },
        { varKey: 'nVc', label: 'n', meaning: 'Exit horizon', colorRole: 'neutral' },
        { varKey: 'newEq', label: 'Iₙₑw', meaning: 'New equity check', colorRole: 'accent' },
        { varKey: 'pDist', label: 'p_d', meaning: 'Distress probability', colorRole: 'series-b' },
        { varKey: 'liqVal', label: 'L', meaning: 'Liquidation proceeds', colorRole: 'neutral' },
      ],
    },
    {
      id: 'folium-and-implied-gl',
      title: 'Folium FCFF SGR (LM 8) & implied long-run gₗ (LM 11)',
      symbolicLatex:
        '\\text{SGR}_{\\text{FCFF}} = \\left(1 - \\frac{\\text{FCFF}_5}{\\text{NOPAT}_5}\\right)\\frac{\\htmlData{var=foliumScale}{s_{\\text{FCFF}}}\\,\\text{NOPAT}_5}{\\text{Cap}_4}, \\quad \\text{TV}_5 = \\frac{\\text{FCFF}_5(1+\\text{SGR})}{\\htmlData{var=foliumWacc}{\\text{WACC}} - \\text{SGR}}, \\quad g_l = \\htmlData{var=merlionRe}{r_e} - \\frac{\\text{FCFE}_{n+1}}{(1+\\htmlData{var=merlionRe}{r_e})^{\\htmlData{var=merlionN}{n}}\\left[\\htmlData{var=merlionPt}{P_t} - \\sum_{i=1}^{\\htmlData{var=merlionN}{n}} \\text{PV}(\\text{FCFE}_i)\\right]}',
      substitutedLatex: (_p, r) => {
        if (r.mode === 1) {
          const { folium } = r;
          return `\\text{SGR} = ${(folium.effectiveSgr * 100).toFixed(2)}\\%, \\quad \\text{TV}_5 = ${folium.terminalValue.toFixed(2)}\\text{M}, \\quad \\text{Firm} = ${folium.firmValue.toFixed(2)}\\text{M}, \\quad \\text{Equity} = ${folium.equityValue.toFixed(2)}\\text{M}`;
        }
        const { impliedGl } = r;
        if (!impliedGl.impliedGlValid) {
          return `g_l \\text{ undefined: } P_t (${impliedGl.marketCap.toFixed(0)}\\text{M}) \\le \\text{PV}(\\text{FCFE}) (${impliedGl.pvExplicit.toFixed(1)}\\text{M})`;
        }
        return `g_l = ${(impliedGl.costOfEquity * 100).toFixed(2)}\\% - \\frac{${impliedGl.fcfeNext.toFixed(0)}}{${impliedGl.fvFactor.toFixed(4)} \\times ${impliedGl.pvTerminalImplied.toFixed(2)}} = ${(impliedGl.impliedGl * 100).toFixed(2)}\\%`;
      },
      linkedVars: [
        { varKey: 'foliumWacc', label: 'WACC', meaning: 'Folium discount rate', colorRole: 'series-a' },
        { varKey: 'foliumScale', label: 's_FCFF', meaning: 'Folium cash-flow scale', colorRole: 'accent' },
        { varKey: 'merlionPt', label: 'Pₜ', meaning: 'Market cap', colorRole: 'accent' },
        { varKey: 'merlionRe', label: 'rₑ', meaning: 'Cost of equity', colorRole: 'series-a' },
        { varKey: 'merlionN', label: 'n', meaning: 'Explicit horizon', colorRole: 'series-b' },
      ],
    },
  ],
  kpis: [
    {
      id: 'active-valuation',
      label: 'Active valuation (M)',
      format: 'decimal',
      precision: 2,
      getValue: (r) => {
        if (r.mode === 0) {
          return r.vc.pDistress > 0 ? r.vc.distressWeightedValue : r.vc.preMoney;
        }
        if (r.mode === 1) {
          return r.folium.equityValue;
        }
        return Math.max(0, r.impliedGl.pvTerminalImplied);
      },
      getDeltaLabel: (r) => {
        if (r.mode === 0) {
          return r.vc.pDistress > 0
            ? {
                text: `Going concern ${r.vc.postMoney.toFixed(2)}M`,
                tone: 'neutral',
              }
            : {
                text: `Post-money ${r.vc.postMoney.toFixed(1)}M`,
                tone: r.vc.ownershipClamped ? 'negative' : 'positive',
              };
        }
        if (r.mode === 1) {
          const pct = r.folium.valuationGapPct * 100;
          return {
            text: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% vs EUR 200M cap`,
            tone: pct >= 0 ? 'positive' : 'negative',
          };
        }
        return {
          text: `Implied PV(TV) of ${r.impliedGl.marketCap.toFixed(0)}M cap`,
          tone: r.impliedGl.impliedGlValid ? 'neutral' : 'negative',
        };
      },
    },
    {
      id: 'implied-rate',
      label: 'IRR / SGR / Implied gₗ',
      format: 'percent',
      precision: 2,
      getValue: (r) => {
        if (r.mode === 0) return r.vc.impliedIrr;
        if (r.mode === 1) return r.folium.effectiveSgr;
        return r.impliedGl.impliedGl;
      },
      getDeltaLabel: (r) => {
        if (r.mode === 0) {
          return {
            text: `${r.vc.targetRoi.toFixed(1)}x ROI over ${r.vc.horizonYears} yrs`,
            tone: 'neutral',
          };
        }
        if (r.mode === 1) {
          return {
            text: `RR ${(r.folium.reinvestmentRate * 100).toFixed(2)}% · ROC ${(r.folium.returnOnCapital * 100).toFixed(2)}%`,
            tone: r.folium.sgrClamped ? 'negative' : 'neutral',
          };
        }
        if (!r.impliedGl.impliedGlValid) {
          return { text: 'Pₜ ≤ explicit FCFE PV', tone: 'negative' };
        }
        return {
          text: `A (n=3) ${(r.impliedGl.analystA.impliedGl * 100).toFixed(2)}% · B (n=5) ${(r.impliedGl.analystB.impliedGl * 100).toFixed(2)}%`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'ownership-or-tv-share',
      label: 'Ownership / TV share',
      format: 'percent',
      precision: 2,
      getValue: (r) => {
        if (r.mode === 0) return r.vc.ownershipPct;
        if (r.mode === 1) return r.folium.terminalValueShare;
        return r.impliedGl.terminalValueShare;
      },
      getDeltaLabel: (r) => {
        if (r.mode === 0) {
          return {
            text: r.vc.ownershipClamped
              ? 'Check meets or exceeds post-money'
              : `Founders retain ${(r.vc.founderOwnershipPct * 100).toFixed(2)}%`,
            tone: r.vc.ownershipClamped ? 'negative' : 'neutral',
          };
        }
        if (r.mode === 1) {
          return {
            text: `Firm ${r.folium.firmValue.toFixed(2)}M − 90M debt`,
            tone: 'neutral',
          };
        }
        return {
          text: `Explicit PV ${r.impliedGl.pvExplicit.toFixed(1)}M (n=${r.impliedGl.horizonYears})`,
          tone: 'neutral',
        };
      },
    },
    {
      id: 'terminal-or-distress-metric',
      label: 'Exit / TV / Prob-wt (M)',
      format: 'decimal',
      precision: 2,
      getValue: (r) => {
        if (r.mode === 0) {
          return r.vc.pDistress > 0 ? r.vc.pvDistress : r.vc.exitValue;
        }
        if (r.mode === 1) {
          return r.folium.terminalValue;
        }
        return r.impliedGl.impliedTerminalValueAtN;
      },
      getDeltaLabel: (r) => {
        if (r.mode === 0) {
          return r.vc.pDistress > 0
            ? {
                text: `PV(liquidation) at ${(r.vc.pDistress * 100).toFixed(0)}% distress`,
                tone: 'negative',
              }
            : {
                text: `Exit value at ${r.vc.exitPsMultiple.toFixed(2)}x P/S`,
                tone: 'neutral',
              };
        }
        if (r.mode === 1) {
          return {
            text: `4-scenario prob-wt ${r.folium.probabilityWeightedEquity.toFixed(2)}M`,
            tone: 'positive',
          };
        }
        return {
          text: `Fwd FCFE yield ${(r.impliedGl.forwardFcfeYield * 100).toFixed(2)}%`,
          tone: 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'rajahcart-vc',
      label: 'RajahCart Start-Up VC',
      tag: '15x ROI · 6 yrs',
      params: {
        studioMode: 0,
        exitRevenue: 8000,
        exitPsMultiple: 3.0,
        targetRoi: 15.0,
        horizonYears: 6,
        newEquity: 500,
        pDistress: 0.0,
        liquidationValue: 50,
      },
      intuitionNote:
        'Discounting INR 24,000M exit value by a 15x target ROI yields INR 1,600M post-money, a 57.04% annualized IRR, 31.25% new investor ownership, and INR 1,100M pre-money.',
    },
    {
      id: 'premvol-distress',
      label: 'PremVol Distress Weighting',
      tag: '20% distress · 5x',
      params: {
        studioMode: 0,
        exitRevenue: PREMVOL_BENCHMARK.year10SalesM,
        exitPsMultiple: Number(PREMVOL_BENCHMARK.impliedExitPs.toFixed(6)),
        targetRoi: 5.0,
        horizonYears: 5,
        newEquity: 20,
        pDistress: 0.2,
        liquidationValue: 50,
      },
      intuitionNote:
        'Weighting EUR 89.06M going-concern value (80%) against EUR 10.00M discounted liquidation proceeds (20%) lowers PremVol intrinsic value to EUR 73.25M.',
    },
    {
      id: 'folium-scenarios',
      label: 'Folium AG 4-Scenario DCF',
      tag: 'WACC 7.33% · SGR 3.20%',
      params: {
        studioMode: 1,
        foliumWacc: FOLIUM_BASE_WACC,
        foliumFcffScale: 1.0,
      },
      intuitionNote:
        'Folium Base equity value reaches EUR 246.6M, yet weighting Optimistic, Base, Stable, and bankruptcy-floored Downside produces EUR 200.1M, matching its EUR 200M market cap.',
    },
    {
      id: 'merlion-analyst-ab',
      label: 'Merlion Analyst A vs B',
      tag: 'n=3 vs n=5 · 12%',
      params: {
        studioMode: 2,
        merlionMarketCap: 30000,
        merlionCostOfEquity: 0.12,
        merlionHorizon: 3,
      },
      intuitionNote:
        'Extending Merlion Microtech’s explicit high-growth FCFE horizon from 3 years (Analyst A, gₗ = 6.90%) to 5 years (Analyst B, gₗ = 5.24%) reduces the implied terminal growth hurdle.',
    },
  ],
  storySteps: [
    {
      id: 'step-vc-pre-post',
      stepIndex: 1,
      title: 'Discount exit sales by target ROI to find post-money value',
      body: 'Early-stage ventures lack positive cash flows, so analysts multiply projected exit revenue by a peer P/S multiple and divide by target ROI. Subtracting the new equity check isolates pre-money value and fractional ownership.',
      params: {
        studioMode: 0,
        exitRevenue: 8000,
        exitPsMultiple: 3.0,
        targetRoi: 15.0,
        horizonYears: 6,
        newEquity: 500,
        pDistress: 0.0,
      },
      highlightVarKey: 'roi',
    },
    {
      id: 'step-vc-distress',
      stepIndex: 2,
      title: 'Weight going-concern value against discounted liquidation proceeds',
      body: 'When regulatory or solvency risk is material, blending going-concern value with discounted liquidation proceeds avoids arbitrary negative growth rates. Raising distress probability shifts intrinsic value linearly toward recovery value.',
      params: {
        studioMode: 0,
        exitRevenue: PREMVOL_BENCHMARK.year10SalesM,
        exitPsMultiple: Number(PREMVOL_BENCHMARK.impliedExitPs.toFixed(6)),
        targetRoi: 5.0,
        horizonYears: 5,
        newEquity: 20,
        pDistress: 0.2,
        liquidationValue: 50,
      },
      highlightVarKey: 'pDist',
    },
    {
      id: 'step-folium-sgr',
      stepIndex: 3,
      title: 'Anchor Folium terminal value with reinvestment rate times ROC',
      body: 'In Folium AG’s five-year FCFF model, multiplying the 25.92% reinvestment rate by 12.35% return on capital yields a 3.20% FCFF sustainable growth rate. Discounting explicit flows plus terminal value at 7.33% WACC and deducting EUR 90M debt gives Base equity value near EUR 246.6M.',
      params: {
        studioMode: 1,
        foliumWacc: FOLIUM_BASE_WACC,
        foliumFcffScale: 1.0,
      },
      highlightVarKey: 'foliumWacc',
    },
    {
      id: 'step-folium-scenarios',
      stepIndex: 4,
      title: 'Test margin sensitivity across the four Folium scenarios',
      body: 'Comparing Folium’s Optimistic, Base, Stable, and Downside bars against the EUR 200M market cap shows that EBIT margin expansion explains most of the valuation spread. Lowering the FCFF scale moves the active model toward the Stable and Downside regimes.',
      params: {
        studioMode: 1,
        foliumWacc: FOLIUM_BASE_WACC,
        foliumFcffScale: 0.65,
      },
      highlightVarKey: 'foliumScale',
    },
    {
      id: 'step-merlion-gl',
      stepIndex: 5,
      title: 'Extend explicit FCFE forecasts to compress implied long-run growth',
      body: 'Reversing a two-stage FCFE model reveals the perpetual growth rate gₗ embedded in a stock’s current market cap. Moving Merlion Microtech from Analyst A’s 3-year window to Analyst B’s 5-year window lowers implied gₗ from 6.90% to 5.24%.',
      params: {
        studioMode: 2,
        merlionMarketCap: 30000,
        merlionCostOfEquity: 0.12,
        merlionHorizon: 5,
      },
      highlightVarKey: 'merlionN',
    },
  ],
  compute: (params) => computeStartupVcScenarioDcf(params),
};
