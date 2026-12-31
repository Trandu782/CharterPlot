import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeBasicDilutedEps,
  DEFAULT_BASIC_DILUTED_EPS_PARAMS,
  type BasicDilutedEpsOutput,
  type BasicDilutedEpsParams,
} from '@/math/fsa/basic-diluted-eps-lab';

function fmtCompactInt(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('en-US');
}

function fmtSignedEps(value: number): string {
  if (!Number.isFinite(value)) return '\\$0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(value).toFixed(2)}`;
}

export const basicDilutedEpsLabDefinition: VisualizerDefinition<
  BasicDilutedEpsParams,
  BasicDilutedEpsOutput
> = {
  id: 'fsa-basic-diluted-eps-lab',
  slug: 'basic-diluted-eps-lab',
  schemaVersion: 1,
  title: 'Basic and diluted EPS: if-converted, treasury stock, and antidilution',
  subtitle:
    'Compare Basic EPS, Tentative Diluted EPS, and Reported Diluted EPS across options, convertible securities, stock splits, and sequential ranking waterfalls.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      {
        number: 2,
        title: 'Analyzing Income Statements',
      },
    ],
    losKeywords: [
      'basic EPS',
      'diluted EPS',
      'if-converted method',
      'treasury stock method',
      'antidilutive securities',
      'weighted-average shares',
      'retroactive stock split',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'securityMode',
      label: 'Security mode',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.securityMode,
      options: [
        { value: 0, label: 'Options' },
        { value: 1, label: 'Conv. Pref' },
        { value: 2, label: 'Conv. Debt' },
        { value: 3, label: 'Combined' },
      ],
      group: 'Analysis mode',
    },
    {
      id: 'netIncome',
      label: 'Net income',
      symbolLatex: '\\text{NI}',
      varKey: 'ni',
      colorRole: 'accent',
      format: 'currency',
      precision: 0,
      min: -1000000,
      max: 15000000,
      step: 50000,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.netIncome,
      group: 'Core capital structure',
    },
    {
      id: 'preferredDividends',
      label: 'Preferred dividends',
      symbolLatex: 'D_p',
      varKey: 'dp',
      colorRole: 'series-b',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 1000000,
      step: 10000,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.preferredDividends,
      group: 'Core capital structure',
    },
    {
      id: 'weightedAvgShares',
      label: 'Weighted-average common shares',
      symbolLatex: 'N_w',
      varKey: 'nw',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 100000,
      max: 3000000,
      step: 10000,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.weightedAvgShares,
      group: 'Core capital structure',
    },
    {
      id: 'splitFactor',
      label: 'Retroactive stock split',
      symbolLatex: 's',
      varKey: 'split',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.splitFactor,
      options: [
        { value: 1, label: '1:1' },
        { value: 2, label: '2:1' },
        { value: 3, label: '3:1' },
      ],
      group: 'Core capital structure',
    },
    {
      id: 'optionCount',
      label: 'Options and warrants count',
      symbolLatex: 'N_{\\text{opt}}',
      varKey: 'nopt',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 200000,
      step: 5000,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.optionCount,
      group: 'Options (treasury stock)',
    },
    {
      id: 'exercisePrice',
      label: 'Option exercise price (X)',
      symbolLatex: 'X',
      varKey: 'x',
      colorRole: 'series-b',
      format: 'currency',
      precision: 2,
      min: 5,
      max: 150,
      step: 1,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.exercisePrice,
      group: 'Options (treasury stock)',
    },
    {
      id: 'avgMarketPrice',
      label: 'Average market price (P_avg)',
      symbolLatex: 'P_{\\text{avg}}',
      varKey: 'pavg',
      colorRole: 'accent',
      format: 'currency',
      precision: 2,
      min: 5,
      max: 200,
      step: 1,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.avgMarketPrice,
      group: 'Options (treasury stock)',
    },
    {
      id: 'optionYearFraction',
      label: 'Fraction of year outstanding',
      symbolLatex: 'f_y',
      varKey: 'fy',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0.1,
      max: 1.0,
      step: 0.05,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.optionYearFraction,
      group: 'Options (treasury stock)',
    },
    {
      id: 'convPrefShares',
      label: 'Convertible preferred shares',
      symbolLatex: 'N_{cp}',
      varKey: 'ncp',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 100000,
      step: 1000,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.convPrefShares,
      group: 'Convertible preferred',
    },
    {
      id: 'convPrefRatio',
      label: 'Preferred conversion ratio',
      symbolLatex: 'k_p',
      varKey: 'kp',
      colorRole: 'accent',
      format: 'ratio',
      precision: 1,
      min: 0.5,
      max: 10,
      step: 0.5,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.convPrefRatio,
      group: 'Convertible preferred',
    },
    {
      id: 'convDebtPar',
      label: 'Convertible debt par value',
      symbolLatex: 'F_d',
      varKey: 'fd',
      colorRole: 'series-a',
      format: 'currency',
      precision: 0,
      min: 0,
      max: 500000,
      step: 10000,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.convDebtPar,
      group: 'Convertible debt',
    },
    {
      id: 'convDebtCoupon',
      label: 'Convertible debt coupon rate',
      symbolLatex: 'c',
      varKey: 'c',
      colorRole: 'series-b',
      unit: '%',
      format: 'percent',
      precision: 2,
      min: 0,
      max: 0.15,
      step: 0.005,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.convDebtCoupon,
      group: 'Convertible debt',
    },
    {
      id: 'taxRate',
      label: 'Marginal tax rate',
      symbolLatex: 't',
      varKey: 't',
      colorRole: 'neutral',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: 0,
      max: 0.5,
      step: 0.01,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.taxRate,
      group: 'Convertible debt',
    },
    {
      id: 'convDebtNewShares',
      label: 'New shares from debt conversion',
      symbolLatex: '\\Delta N_{\\text{conv}}',
      varKey: 'nnew',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 100000,
      step: 1000,
      defaultValue: DEFAULT_BASIC_DILUTED_EPS_PARAMS.convDebtNewShares,
      group: 'Convertible debt',
    },
  ],
  formulas: [
    {
      id: 'diluted-eps-treasury-stock',
      title: 'Treasury stock method (options and warrants)',
      symbolicLatex:
        '\\text{Diluted EPS} = \\frac{\\htmlData{var=ni}{\\text{NI}} - \\htmlData{var=dp}{D_p}}{\\htmlData{var=nw}{N_w} + \\left(\\htmlData{var=nopt}{N_{\\text{opt}}} - \\frac{\\htmlData{var=nopt}{N_{\\text{opt}}}\\,\\htmlData{var=x}{X}}{\\htmlData{var=pavg}{P_{\\text{avg}}}}\\right)\\htmlData{var=fy}{f_y}}',
      substitutedLatex: (p, r) => {
        const num = fmtSignedEps(r.basicNumerator).replace('.00', '');
        const shares = fmtCompactInt(r.effectiveShares);
        const inc = fmtCompactInt(r.optionIncrementalShares);
        const rep = fmtSignedEps(r.reportedDilutedEps);
        const modeTag = r.isNetLossGuardActive
          ? '\\text{ (loss guard active)}'
          : !r.optionsAreItm && p.securityMode === 0
            ? '\\text{ (OTM: 0 inc. shares)}'
            : '';
        return `\\text{Options EPS} = \\frac{${num}}{${shares} + ${inc}} \\;\\Rightarrow\\; \\text{Reported} = ${rep}${modeTag}`;
      },
      linkedVars: [
        { varKey: 'ni', label: 'NI', meaning: 'Net income for the reporting period', colorRole: 'accent' },
        { varKey: 'dp', label: 'D_p', meaning: 'Preferred dividends subtracted in Basic EPS', colorRole: 'series-b' },
        { varKey: 'nw', label: 'N_w', meaning: 'Split-adjusted weighted-average common shares', colorRole: 'neutral' },
        { varKey: 'nopt', label: 'N_opt', meaning: 'Options and warrants outstanding', colorRole: 'series-a' },
        { varKey: 'x', label: 'X', meaning: 'Exercise price per option share', colorRole: 'series-b' },
        { varKey: 'pavg', label: 'P_avg', meaning: 'Average market share price over the period', colorRole: 'accent' },
        { varKey: 'fy', label: 'f_y', meaning: 'Fraction of the year options were outstanding', colorRole: 'neutral' },
      ],
    },
    {
      id: 'if-converted-antidilution',
      title: 'If-converted method and antidilution ceiling',
      symbolicLatex:
        '\\text{Diluted EPS}_{\\text{rep}} = \\min\\!\\left(\\text{Basic EPS},\\; \\frac{\\htmlData{var=ni}{\\text{NI}} + \\htmlData{var=fd}{F_d}\\htmlData{var=c}{c}(1-\\htmlData{var=t}{t}) - \\htmlData{var=dp}{D_p}}{\\htmlData{var=nw}{N_w} + \\htmlData{var=nnew}{\\Delta N_{\\text{conv}}}}\\right)',
      substitutedLatex: (_p, r) => {
        const basic = fmtSignedEps(r.basicEps);
        const tent = fmtSignedEps(r.tentativeDilutedEps);
        const rep = fmtSignedEps(r.reportedDilutedEps);
        const shield = fmtCompactInt(r.convDebtAfterTaxInterest);
        const status = r.hasAntidilutiveExclusion
          ? '\\text{(antidilutive excluded)}'
          : '\\text{(all active tranches dilutive)}';
        return `\\min\\!\\left(${basic},\\; ${tent}\\right) = ${rep} \\quad \\text{[}I_d(1-t) = \\$${shield}\\text{]} \\; ${status}`;
      },
      linkedVars: [
        { varKey: 'ni', label: 'NI', meaning: 'Net income before preferred dividends', colorRole: 'accent' },
        { varKey: 'fd', label: 'F_d', meaning: 'Convertible debt face value', colorRole: 'series-a' },
        { varKey: 'c', label: 'c', meaning: 'Annual convertible debt coupon rate', colorRole: 'series-b' },
        { varKey: 't', label: 't', meaning: 'Marginal income tax rate for interest shield', colorRole: 'neutral' },
        { varKey: 'dp', label: 'D_p', meaning: 'Preferred dividends (added back when convertible)', colorRole: 'series-b' },
        { varKey: 'nw', label: 'N_w', meaning: 'Split-adjusted weighted-average common shares', colorRole: 'neutral' },
        { varKey: 'nnew', label: 'ΔN_conv', meaning: 'Additional common shares issued upon conversion', colorRole: 'accent' },
      ],
    },
  ],
  kpis: [
    {
      id: 'basic-eps',
      label: 'Basic EPS',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.basicEps,
      getDeltaLabel: (r) => ({
        text: `${fmtCompactInt(r.effectiveShares)} shares (${r.splitFactor}:1)`,
        tone: r.isNetLossGuardActive ? 'negative' : 'neutral',
      }),
    },
    {
      id: 'reported-diluted-eps',
      label: 'Reported diluted EPS',
      format: 'currency',
      precision: 2,
      getValue: (r) => r.reportedDilutedEps,
      getDeltaLabel: (r) => {
        if (r.isNetLossGuardActive) {
          return { text: 'Net-loss antidilution guard', tone: 'negative' };
        }
        if (r.hasAntidilutiveExclusion) {
          return {
            text: `Capped · Tentative $${r.tentativeDilutedEps.toFixed(2)}`,
            tone: 'neutral',
          };
        }
        return {
          text: `${fmtCompactInt(r.reportedDenominator)} diluted shares`,
          tone: r.dilutionDollars > 0 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'dilution-drag',
      label: 'EPS dilution drag',
      format: 'bps',
      precision: 0,
      getValue: (r) => (r.dilutionBps > 0 ? -r.dilutionBps : 0),
      getDeltaLabel: (r) => ({
        text: r.dilutionDollars > 0 ? `-$${r.dilutionDollars.toFixed(2)} per share` : 'No dilution',
        tone: r.dilutionDollars > 0 ? 'negative' : 'positive',
      }),
    },
    {
      id: 'incremental-shares',
      label: 'Incremental diluted shares',
      format: 'decimal',
      precision: 0,
      getValue: (r) => Math.max(0, r.reportedDenominator - r.effectiveShares),
      getDeltaLabel: (r) => {
        if (r.securityMode === 0) {
          return {
            text: r.optionsAreItm
              ? `Buyback ${fmtCompactInt(r.optionSharesRepurchased)} sh.`
              : 'Options out of the money',
            tone: r.optionsAreItm ? 'neutral' : 'positive',
          };
        }
        if (r.breakevenConversionShares !== null) {
          return {
            text: `Breakeven ${fmtCompactInt(r.breakevenConversionShares)} sh.`,
            tone: 'neutral',
          };
        }
        const included = r.rankedSecurities.filter((s) => s.isDilutive).length;
        const excluded = r.rankedSecurities.filter((s) => s.status === 'antidilutive').length;
        return {
          text: `${included} included · ${excluded} excluded`,
          tone: excluded > 0 ? 'neutral' : 'positive',
        };
      },
    },
  ],
  presets: [
    {
      id: 'options-treasury-stock',
      label: 'In-the-money options baseline',
      tag: '$2.88 to $2.84',
      params: {
        securityMode: 0,
        netIncome: 2300000,
        preferredDividends: 0,
        weightedAvgShares: 800000,
        splitFactor: 1,
        optionCount: 30000,
        exercisePrice: 35,
        avgMarketPrice: 55,
        optionYearFraction: 1,
      },
      intuitionNote:
        'Exercise proceeds buy back 19,091 shares at the $55 average market price, leaving 10,909 net incremental shares and trimming EPS by 4 cents.',
    },
    {
      id: 'conv-preferred-dilutive',
      label: 'Dilutive convertible preferred',
      tag: '5:1 · $3.10 to $2.92',
      params: {
        securityMode: 1,
        netIncome: 1750000,
        preferredDividends: 200000,
        weightedAvgShares: 500000,
        splitFactor: 1,
        convPrefShares: 20000,
        convPrefRatio: 5,
      },
      intuitionNote:
        'Converting 20,000 preferred shares into 100,000 common shares saves $200,000 in dividends ($2.00 incremental EPS), which is below the $3.10 Basic EPS threshold.',
    },
    {
      id: 'conv-preferred-antidilutive',
      label: 'Antidilutive conversion ceiling',
      tag: '3:1 · Capped at $3.10',
      params: {
        securityMode: 1,
        netIncome: 1750000,
        preferredDividends: 200000,
        weightedAvgShares: 500000,
        splitFactor: 1,
        convPrefShares: 20000,
        convPrefRatio: 3,
      },
      intuitionNote:
        'At a 3:1 ratio, each new share saves $3.33 in dividends—above Basic EPS of $3.10—so the tentative $3.13 figure is excluded and Reported Diluted EPS stops at $3.10.',
    },
    {
      id: 'combined-sequential-waterfall',
      label: 'Sequential dilution waterfall',
      tag: '3 tranches · Ranked',
      params: {
        securityMode: 3,
        netIncome: 1750000,
        preferredDividends: 200000,
        weightedAvgShares: 500000,
        splitFactor: 1,
        optionCount: 30000,
        exercisePrice: 35,
        avgMarketPrice: 55,
        optionYearFraction: 1,
        convPrefShares: 20000,
        convPrefRatio: 3.5,
        convDebtPar: 500000,
        convDebtCoupon: 0.06,
        taxRate: 0.3,
        convDebtNewShares: 25000,
      },
      intuitionNote:
        'Securities enter in ascending order of incremental EPS: zero-cost options first, tax-shielded debt second, and preferred shares last so borderline antidilutive tranches are caught.',
    },
  ],
  storySteps: [
    {
      id: 'step-treasury-stock-curve',
      stepIndex: 1,
      title: 'Options only dilute once average market price exceeds exercise price',
      body: 'Under the treasury stock method, hypothetical exercise proceeds repurchase common shares at the period average market price. While market price stays at or below the strike, net incremental shares remain zero; above the strike, diluted EPS bends downward toward a finite floor.',
      params: {
        securityMode: 0,
        netIncome: 2300000,
        preferredDividends: 0,
        weightedAvgShares: 800000,
        splitFactor: 1,
        optionCount: 30000,
        exercisePrice: 35,
        avgMarketPrice: 55,
        optionYearFraction: 1,
      },
      highlightVarKey: 'pavg',
    },
    {
      id: 'step-antidilution-kink',
      stepIndex: 2,
      title: 'The antidilution ceiling locks Reported Diluted EPS at Basic EPS',
      body: 'If converting preferred shares produces fewer new shares than the breakeven threshold, saved dividends per share exceed Basic EPS. The dashed tentative curve rises above Basic EPS, so accounting standards require excluding the security and reporting Basic EPS instead.',
      params: {
        securityMode: 1,
        netIncome: 1750000,
        preferredDividends: 200000,
        weightedAvgShares: 500000,
        splitFactor: 1,
        convPrefShares: 20000,
        convPrefRatio: 3,
      },
      highlightVarKey: 'kp',
    },
    {
      id: 'step-conv-debt-tax-shield',
      stepIndex: 3,
      title: 'Convertible debt adds back after-tax interest to the numerator',
      body: 'When debt converts to equity, interest expense disappears—but so does the corporate tax deduction on that interest. The numerator therefore rises by interest multiplied by (1 − tax rate), making higher tax rates slightly more dilutive for identical coupon bonds.',
      params: {
        securityMode: 2,
        netIncome: 750000,
        preferredDividends: 0,
        weightedAvgShares: 690000,
        splitFactor: 1,
        convDebtPar: 50000,
        convDebtCoupon: 0.06,
        taxRate: 0.3,
        convDebtNewShares: 10000,
      },
      highlightVarKey: 't',
    },
    {
      id: 'step-sequential-ranking',
      stepIndex: 4,
      title: 'Rank multiple securities sequentially from lowest incremental EPS',
      body: 'In a complex capital structure, testing each security in isolation can miss cascading effects. Ranking tranches by incremental EPS adds the most dilutive instruments first, updating the running EPS hurdle at every step before deciding whether the next tranche is excluded.',
      params: {
        securityMode: 3,
        netIncome: 1750000,
        preferredDividends: 200000,
        weightedAvgShares: 500000,
        splitFactor: 1,
        optionCount: 30000,
        exercisePrice: 35,
        avgMarketPrice: 55,
        optionYearFraction: 1,
        convPrefShares: 20000,
        convPrefRatio: 3.5,
        convDebtPar: 500000,
        convDebtCoupon: 0.06,
        taxRate: 0.3,
        convDebtNewShares: 25000,
      },
      highlightVarKey: 'nnew',
    },
  ],
  compute: (params) => computeBasicDilutedEps(params),
};
