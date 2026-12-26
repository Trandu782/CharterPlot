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
    modules: [],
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
    description: 'Bond pricing, yield curves, duration, convexity, and credit risk measurement.',
    modules: [
      {
        number: 6,
        title: 'Fixed-Income Bond Valuation: Prices and Yields',
        visualizerSlug: 'bond-price-yield-convexity',
        status: 'live',
        summary: 'Full bond price–yield relationship across positive and negative yields.',
      },
      {
        number: 8,
        title: 'Term Structure of Interest Rates',
        status: 'queued',
        summary: 'Bootstrapping spot rates, par rates, and implied forward rates.',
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
    ],
  },
  {
    level: 'level-1',
    volumeNumber: 7,
    slug: 'derivatives',
    title: 'Derivatives',
    examWeight: '5–8%',
    description: 'Forwards, futures, swaps, option payoffs, and put–call parity arbitrage bounds.',
    modules: [],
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
