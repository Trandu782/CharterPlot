import type { CFALevel } from '@/engine/schema';

export interface TopicModuleStub {
  number: number;
  title: string;
  visualizerSlug?: string;
  status: 'live' | 'queued';
  summary: string;
}

export interface CurriculumTopic {
  level: CFALevel;
  volumeNumber: number;
  slug: string;
  title: string;
  examWeight: string;
  description: string;
  modules: TopicModuleStub[];
}

export const LEVEL_1_TOPICS_2027: CurriculumTopic[] = [
  {
    level: 'level-1',
    volumeNumber: 1,
    slug: 'quantitative-methods',
    title: 'Quantitative Methods',
    examWeight: '6–9%',
    description: 'Time value of money, probability distributions, hypothesis testing, and linear regression foundations.',
    modules: [
      {
        number: 1,
        title: 'Returns of Financial Assets and Instruments',
        visualizerSlug: 'return-compounding-erosion',
        status: 'live',
        summary: 'Price/income decomposition, continuous compounding asymptote, tax/inflation erosion waterfall, leverage fan, and FX return.',
      },
      {
        number: 3,
        title: 'Benchmarking Returns: Time-Weighted vs. Money-Weighted Return',
        visualizerSlug: 'twr-vs-mwr-cashflow-timing',
        status: 'live',
        summary: 'Subperiod-linked TWR vs. IRR-based MWR cash-flow timing sensitivity and NPV(r) root-finding.',
      },
      {
        number: 3,
        title: 'Benchmarking Returns: Index Weighting and Split Divisors',
        visualizerSlug: 'index-weighting-rebalancing',
        status: 'live',
        summary: 'Float-cap, price-weighted, equal-weighted, and fundamental index construction with stock-split divisor mechanics.',
      },
      {
        number: 4,
        title: 'The Time Value of Money: Loan Amortization and Justified P/E',
        visualizerSlug: 'tvm-amortization-justified-pe',
        status: 'live',
        summary: 'Amortization schedules, perpetual and negative-yield zero-coupon bonds, and justified forward P/E sensitivity.',
      },
      {
        number: 4,
        title: 'The Time Value of Money: Cash Flow Additivity and No-Arbitrage',
        visualizerSlug: 'cash-flow-additivity-no-arbitrage',
        status: 'live',
        summary: 'Implied forward interest rates, continuous FX forward parity, and one-period binomial option replication.',
      },
      {
        number: 5,
        title: 'Statistical Characteristics of Asset Returns',
        visualizerSlug: 'return-moments-downside-dispersion',
        status: 'live',
        summary: 'Mean/median sensitivity, Tukey outlier fences, skewness, excess kurtosis, and target downside deviation.',
      },
      {
        number: 6,
        title: 'Statistical Distributions: Finance Probability Explorer',
        visualizerSlug: 'finance-probability-distributions',
        status: 'live',
        summary: 'Linked PMF/PDF and CDF across seven CFA distributions, binomial trees, Poisson default hazards, and GBM log-normal drift.',
      },
      {
        number: 6,
        title: 'Statistical Distributions: Conditional Expectations and Bayes Updating',
        visualizerSlug: 'conditional-expectation-bayes-tree',
        status: 'live',
        summary: 'Prior-to-posterior Bayesian probability updating and interactive multi-period conditional tree variance shrinkage.',
      },
      {
        number: 7,
        title: 'Estimation and Hypothesis Testing: CLT, Confidence Intervals, and VaR',
        visualizerSlug: 'clt-confidence-intervals-var',
        status: 'live',
        summary: 'Sampling distribution narrowing, 1/√n standard error decay, confidence intervals, and parametric left-tail VaR.',
      },
      {
        number: 7,
        title: 'Estimation and Hypothesis Testing: Hypothesis Testing and Power Suite',
        visualizerSlug: 'hypothesis-testing-power-suite',
        status: 'live',
        summary: 'Seven parametric and non-parametric tests (t, χ², F), rejection regions, p-values, Type I/II power trade-offs, and contingency residuals.',
      },
      {
        number: 8,
        title: 'The Return and Risk of a Financial Portfolio',
        visualizerSlug: 'n-asset-diversification-capm-sml',
        status: 'live',
        summary: 'N-asset unsystematic risk decay, multi-period portfolio weight drift, CAPM beta, and SML vs. CML alpha.',
      },
      {
        number: 9,
        title: 'Simulation of Financial Asset Prices and Returns',
        visualizerSlug: 'historical-bootstrap-monte-carlo-lab',
        status: 'live',
        summary: 'Historical vs. parametric VaR, bootstrap resampling, risk-neutral Monte Carlo GBM options, Cholesky draws, and 3D option surface.',
      },
      {
        number: 10,
        title: 'Applications of Simple Linear Regression in Finance',
        visualizerSlug: 'simple-linear-regression-capm',
        status: 'live',
        summary: 'OLS estimation, ANOVA decomposition, hyperbolic prediction intervals, log transformations, CAPM beta, and SSE loss heatmap.',
      },
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 2,
    slug: 'economics',
    title: 'Economics',
    examWeight: '6–9%',
    description: 'Market structures, aggregate output, fiscal and monetary policy, and foreign exchange regimes.',
    modules: [
      {
        number: 1,
        title: 'The Firm and Market Structures: Cost Curves, Breakeven and Shutdown',
        visualizerSlug: 'firm-cost-breakeven-shutdown',
        status: 'live',
        summary: 'Short-run SMC, AVC, and ATC curves, breakeven and shutdown thresholds, imperfect competition pricing, and LRAC plant envelope.',
      },
      {
        number: 1,
        title: 'The Firm and Market Structures: Oligopoly Equilibrium and Nash Games',
        visualizerSlug: 'cournot-oligopoly-equilibrium',
        status: 'live',
        summary: 'Symmetric N-firm Cournot convergence, monopoly and competition benchmarks, Stackelberg first-mover advantage, reaction curves, and 2×2 Nash equilibrium.',
      },
      {
        number: 1,
        title: 'The Firm and Market Structures: Market Concentration and HHI',
        visualizerSlug: 'market-concentration-hhi',
        status: 'live',
        summary: 'N-firm concentration ratio (CR_N), Herfindahl–Hirschman Index (HHI), effective firm count, and horizontal merger 2sᵢsⱼ jump.',
      },
      {
        number: 3,
        title: 'Fiscal Policy: Fiscal Multiplier and Balanced-Budget Dynamics',
        visualizerSlug: 'fiscal-multiplier-dynamics',
        status: 'live',
        summary: 'Geometric spending rounds, proportional tax leakage vs. simple multiplier, balanced-budget impulse, and (c, t) sensitivity heatmap.',
      },
      {
        number: 6,
        title: 'International Trade: Tariffs, Quotas, VERs and Welfare Decomposition',
        visualizerSlug: 'trade-tariff-quota-welfare',
        status: 'live',
        summary: 'Small-country consumer/producer surplus transfers, tariff revenue vs. foreign rent leakage, prohibitive tariff bounds, and quadratic deadweight loss.',
      },
      {
        number: 7,
        title: 'Capital Flows and the FX Market: Real FX and Quote Inversion Asymmetry',
        visualizerSlug: 'real-fx-quote-asymmetry',
        status: 'live',
        summary: 'Exact vs. approximate real exchange rate change, convex reciprocal appreciation/depreciation asymmetry, diagonal bid/offer flip, and twin deficits.',
      },
      {
        number: 8,
        title: 'Exchange Rate Calculations: Cross-Rates and Triangular Arbitrage',
        visualizerSlug: 'fx-cross-rate-triangular-arb',
        status: 'live',
        summary: 'Direct multiplication and inversion cross-rate synthesis, pivot currency cancellation, mispricing spreads, and 3-leg triangular arbitrage loops.',
      },
      {
        number: 8,
        title: 'Exchange Rate Calculations: Covered Interest Parity and Forward Points',
        visualizerSlug: 'covered-interest-parity-forwards',
        status: 'live',
        summary: 'Actual/360 covered interest rate parity, forward/swap points nonlinearity across maturities, and misquoted forward arbitrage direction.',
      },
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 3,
    slug: 'corporate-finance',
    title: 'Corporate Finance',
    examWeight: '6–9%',
    description: 'Capital budgeting, cost of capital, capital structure decisions, and working capital management.',
    modules: [
      {
        number: 2,
        title: 'Investors and Other Stakeholders: Debt vs. Equity Payoffs and Leverage',
        visualizerSlug: 'debt-equity-payoff-leverage',
        status: 'live',
        summary: 'Asymmetric equity and creditor payoff curves, insolvency threshold, pre-tax ROE leverage magnification, and financing-choice comparison.',
      },
      {
        number: 4,
        title: 'Working Capital and Liquidity: Cash Conversion Cycle and Trade Credit',
        visualizerSlug: 'cash-conversion-trade-credit',
        status: 'live',
        summary: 'Operating cycle vs. payables timeline, positive and negative CCC regimes, supplier financing EAR curve, and bank hurdle heatmap.',
      },
      {
        number: 4,
        title: 'Working Capital and Liquidity: Liquidity Ratios and Liquidation Cost',
        visualizerSlug: 'liquidity-ratios-working-capital',
        status: 'live',
        summary: 'Nested cash, quick, and current ratio ladder, total vs. net working capital decomposition, and crisis asset liquidation waterfall.',
      },
      {
        number: 5,
        title: 'Capital Investments and Capital Allocation: NPV, IRR and Multiple IRRs',
        visualizerSlug: 'npv-irr-capital-allocation',
        status: 'live',
        summary: 'Conventional and fractional-period XNPV/XIRR profiles, multi-root sign-reversal IRRs, cash-flow delay shift, and crossover rate conflicts.',
      },
      {
        number: 5,
        title: 'Capital Investments and Capital Allocation: ROIC Margin × Turnover',
        visualizerSlug: 'roic-margin-turnover-tree',
        status: 'live',
        summary: 'After-tax operating margin and capital turnover decomposition, iso-ROIC hyperbola frontier, and value-spread sensitivity heatmap.',
      },
      {
        number: 5,
        title: 'Capital Investments and Capital Allocation: Real Options Decision Tree',
        visualizerSlug: 'real-options-decision-tree',
        status: 'live',
        summary: 'Two-stage probability-weighted decision trees, joint probability propagation, static vs. option-embedded NPV bridge, and breakeven heatmap.',
      },
      {
        number: 6,
        title: 'Capital Structure: WACC, Operating Leverage and Financial Leverage',
        visualizerSlug: 'wacc-operating-financial-leverage',
        status: 'live',
        summary: 'After-tax WACC and debt tax shield, book vs. market weights, operating vs. financial leverage ROE shocks, and interest coverage threshold.',
      },
      {
        number: 6,
        title: 'Capital Structure: Modigliani–Miller and Static Trade-Off Theory',
        visualizerSlug: 'mm-static-tradeoff-structure',
        status: 'live',
        summary: 'MM Propositions I and II with and without taxes, static trade-off optimal debt D*, Boulder discrete schedule, and 3D firm value surface.',
      },
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 4,
    slug: 'financial-statement-analysis',
    title: 'Financial Statement Analysis',
    examWeight: '11–14%',
    description: 'Financial reporting quality, cash flows, inventories, long-lived assets, taxes, and leases.',
    modules: [],
  },
  {
    level: 'level-1',
    volumeNumber: 5,
    slug: 'equities',
    title: 'Equities',
    examWeight: '11–14%',
    description: 'Market organization, equity indexes, industry analysis, and intrinsic valuation models.',
    modules: [
      {
        number: 6,
        title: 'Discounted Cash Flow and Growth Valuation Models',
        visualizerSlug: 'two-stage-dcf-sensitivity',
        status: 'live',
        summary: 'Constant and two-stage DCF cash-flow decomposition plus rₑ–gₗ sensitivity heatmap and 3D surface.',
      },
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 6,
    slug: 'fixed-income',
    title: 'Fixed Income',
    examWeight: '11–14%',
    description: 'Bond cash flows, repo mechanics, yield spreads, term structure, duration, convexity, credit risk, and securitized structures.',
    modules: [
      {
        number: 2,
        title: 'Fixed-Income Cash Flows and Types',
        visualizerSlug: 'bond-cashflow-structures-convertibles',
        status: 'live',
        summary: 'Bullet, partially amortizing balloon, and fully amortizing schedules, TIPS inflation indexing, and convertible parity floors.',
      },
      {
        number: 4,
        title: 'Fixed-Income Markets for Corporate Issuers',
        visualizerSlug: 'repo-margin-mechanics',
        status: 'live',
        summary: 'Repurchase agreement initial margin, haircut, variation margin calls/releases, and reverse-repo short-sale P&L.',
      },
      {
        number: 6,
        title: 'Fixed-Income Bond Valuation: Prices and Yields',
        visualizerSlug: 'bond-price-yield-convexity',
        status: 'live',
        summary: 'Full bond price–yield relationship across positive and negative yields.',
      },
      {
        number: 7,
        title: 'Yield and Yield Spread Measures: Periodicity and Yield-to-Worst',
        visualizerSlug: 'periodicity-ytc-ytw-lab',
        status: 'live',
        summary: 'Periodicity conversions across positive and negative yields, government equivalent yield, and callable bond yield-to-worst.',
      },
      {
        number: 7,
        title: 'Yield and Yield Spread Measures: G-Spread, I-Spread, Z-Spread and OAS',
        visualizerSlug: 'yield-spreads-g-i-z-oas',
        status: 'live',
        summary: 'Interpolated G-spread, swap I-spread, constant zero-volatility Z-spread over spot curves, and option-adjusted spread.',
      },
      {
        number: 8,
        title: 'Yield and Yield Spread Measures for Floating-Rate Instruments',
        visualizerSlug: 'frn-discount-margin-money-market',
        status: 'live',
        summary: 'Floating-rate note valuation and discount margin solver alongside money market DR, AOR, and 365-day BEY conversions.',
      },
      {
        number: 9,
        title: 'The Term Structure of Interest Rates: Spot, Par, and Forward Curves',
        visualizerSlug: 'spot-par-forward-curves',
        status: 'live',
        summary: 'Spot, par, and implied forward curve ordering across normal, inverted, and negative sovereign regimes plus 3D forward surface.',
      },
      {
        number: 10,
        title: 'Interest Rate Risk and Return',
        visualizerSlug: 'horizon-yield-macaulay-immunization',
        status: 'live',
        summary: 'Realized horizon yield, price-risk vs. reinvestment-risk offset, duration gap, and fractional-period Macaulay immunization.',
      },
      {
        number: 11,
        title: 'Yield-Based Bond Duration Measures and Properties',
        visualizerSlug: 'bond-price-yield-convexity',
        status: 'live',
        summary: 'Macaulay duration, modified duration tangent approximation, and rate sensitivity.',
      },
      {
        number: 12,
        title: 'Yield-Based Bond Convexity and Portfolio Properties',
        visualizerSlug: 'bond-price-yield-convexity',
        status: 'live',
        summary: 'Exact vs. linear duration error, annualized convexity, and positive curvature gain.',
      },
      {
        number: 13,
        title: 'Curve-Based and Empirical Fixed-Income Risk Measures',
        visualizerSlug: 'effective-duration-krd-embedded-options',
        status: 'live',
        summary: 'Callable negative convexity, putable price floors, key rate duration non-parallel shaping risk, and empirical duration.',
      },
      {
        number: 14,
        title: 'Credit Risk',
        visualizerSlug: 'credit-expected-loss-spread-impact',
        status: 'live',
        summary: 'Expected loss (POD × LGD), liquidity vs. credit spread decomposition, and spread-duration/convexity downgrade shocks.',
      },
      {
        number: 16,
        title: 'Credit Analysis for Corporate Issuers',
        visualizerSlug: 'credit-expected-loss-spread-impact',
        status: 'live',
        summary: 'Corporate seniority recovery-rate ladder (senior secured, senior unsecured, subordinated) and expected loss impact.',
      },
      {
        number: 18,
        title: 'Asset-Backed Security (ABS) Instrument and Market Features',
        visualizerSlug: 'abs-waterfall-credit-tranching',
        status: 'live',
        summary: 'Overcollateralization, sequential subordination loss-absorption waterfalls, attachment/detachment kinks, and tranche interest.',
      },
      {
        number: 19,
        title: 'Mortgage-Backed Security (MBS) Instrument and Market Features',
        visualizerSlug: 'mbs-pool-wac-wam-cmbs-dscr',
        status: 'live',
        summary: 'Current-balance-weighted RMBS WAC/WAM and pass-through rates, LTV/DTI underwriting, and CMBS NOI/DSCR coverage.',
      },
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 7,
    slug: 'derivatives',
    title: 'Derivatives',
    examWeight: '5–8%',
    description: 'Forwards, futures, swaps, option payoffs, and put–call parity arbitrage bounds.',
    modules: [
      {
        number: 2,
        title: 'Forward Commitment and Contingent Claim Features and Instruments',
        visualizerSlug: 'option-forward-payoff-lab',
        status: 'live',
        summary: 'Long/short forward, call, and put payoff/profit curves, forward-vs-option crossovers, and covered call decomposition.',
      },
      {
        number: 2,
        title: 'Forward Commitment and Contingent Claim Features: Futures Margin & Leverage',
        visualizerSlug: 'futures-margin-mtm-simulator',
        status: 'live',
        summary: 'Daily mark-to-market margin path, variation margin calls, forward-vs-futures MTM reset, and spot-vs-futures implicit leverage.',
      },
      {
        number: 4,
        title: 'Arbitrage, Replication, and the Cost of Carry in Pricing Derivatives',
        visualizerSlug: 'cost-of-carry-forward-pricing',
        status: 'live',
        summary: 'Discrete and continuous cost-of-carry forward pricing, FX interest parity, cash-and-carry arbitrage, and basis heatmap.',
      },
      {
        number: 5,
        title: 'Pricing and Valuation of Forward Contracts and for an Underlying with Varying Maturities',
        visualizerSlug: 'forward-mtm-valuation-lifecycle',
        status: 'live',
        summary: 'Interim mark-to-market forward valuation, breakeven spot curve, FX forward MTM, and 3D (Sₜ, t) lifecycle surface.',
      },
      {
        number: 6,
        title: 'Pricing and Valuation of Futures Contracts',
        visualizerSlug: 'fra-stir-futures-convexity',
        status: 'live',
        summary: 'Implied forward rate bootstrapping, FRA PV cash settlement, linear STIR futures BPV, negative-rate quotes, and convexity bias heatmap.',
      },
      {
        number: 7,
        title: 'Pricing and Valuation of Interest Rate and Other Swaps',
        visualizerSlug: 'interest-rate-swap-pricing-mtm',
        status: 'live',
        summary: 'Par swap rate solver, FRA-strip balance equivalence, synthetic fixed debt, and roll-down plus curve-shift MTM heatmap.',
      },
      {
        number: 8,
        title: 'Pricing and Valuation of Options',
        visualizerSlug: 'option-bounds-moneyness-time-value',
        status: 'live',
        summary: 'Exercise value, time value decomposition, no-arbitrage bounds, deep-ITM put exception, and 3D (Sₜ, T−t) time-value surface.',
      },
      {
        number: 9,
        title: 'Option Replication Using Put–Call Parity',
        visualizerSlug: 'put-call-parity-synthetics-firm',
        status: 'live',
        summary: 'Protective put vs. fiduciary call parity arbitrage, synthetic position replication, forward parity, and firm-value option split.',
      },
      {
        number: 10,
        title: 'Valuing a Derivative Using a One-Period Binomial Model',
        visualizerSlug: 'one-period-binomial-option-pricing',
        status: 'live',
        summary: 'One-period binomial tree, hedge ratio replication vs. risk-neutral valuation, real-world q-invariance, and put–call parity.',
      },
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 8,
    slug: 'alternative-investments',
    title: 'Alternative Investments',
    examWeight: '7–10%',
    description: 'Private capital, real assets, hedge funds, digital assets, and performance appraisal.',
    modules: [],
  },
  {
    level: 'level-1',
    volumeNumber: 9,
    slug: 'portfolio-construction',
    title: 'Portfolio Construction',
    examWeight: '8–12%',
    description: 'Diversification mechanics, efficient frontier, Capital Allocation Line, and utility theory.',
    modules: [
      {
        number: 1,
        title: 'Portfolio Risk and Return: Part I',
        visualizerSlug: 'two-asset-frontier-cal',
        status: 'live',
        summary: 'Two-risky-asset opportunity set, MVP, tangency portfolio, CAL, and indifference curves.',
      },
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 10,
    slug: 'ethical-and-professional-standards',
    title: 'Ethical and Professional Standards',
    examWeight: '15–20%',
    description: 'Code of Ethics, Standards of Professional Conduct, and GIPS fundamentals.',
    modules: [],
  },
];

export const LEVEL_2_ROADMAP_2027 = [
  {
    title: 'Binomial Interest Rate Trees and Callable Bonds',
    topic: 'Fixed Income',
    detail: 'Backward induction valuation and negative convexity when yields drop below the call trigger.',
  },
  {
    title: 'Black–Scholes–Merton and Option Greeks',
    topic: 'Derivatives',
    detail: 'Interactive 3D surfaces for delta, gamma, vega, and theta decay across spot price and time.',
  },
  {
    title: 'Multistage FCFF, FCFE and Residual Income',
    topic: 'Equity Valuation',
    detail: 'Clean-surplus accounting bridges and fade-rate sensitivity across ROE and cost of equity.',
  },
];

export const LEVEL_3_ROADMAP_2027 = [
  {
    title: 'Immunization, Duration Matching and Dispersion',
    topic: 'Fixed Income Portfolio Management',
    detail: 'Cash-flow matching vs. classical immunization under non-parallel curve twists.',
  },
  {
    title: 'Asset Allocation and Reverse Optimization',
    topic: 'Portfolio Management',
    detail: 'Black–Litterman view blending and mean–variance corner portfolios.',
  },
  {
    title: 'Option Strategy Payoffs and Volatility Trading',
    topic: 'Derivatives and Risk Management',
    detail: 'Straddles, collars, calendars, and hedging skew exposure.',
  },
];

export function getTopicBySlug(level: string, slug: string): CurriculumTopic | undefined {
  if (level !== 'level-1') return undefined;
  return LEVEL_1_TOPICS_2027.find((t) => t.slug === slug);
}
