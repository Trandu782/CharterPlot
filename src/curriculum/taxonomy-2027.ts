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
        number: 7,
        title: 'Hypothesis Testing',
        status: 'queued',
        summary: 'Rejection regions, p-values, and Type I vs. Type II power trade-offs.',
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
        title: 'The Firm and Market Structures',
        status: 'queued',
        summary: 'MC, ATC, AVC cost curves, breakeven, and shutdown points under competition and monopoly.',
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
