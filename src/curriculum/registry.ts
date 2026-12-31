import type { ComponentType } from 'react';
import type { VisualizerDefinition } from '@/engine/schema';
import type { VisualizerChartProps } from '@/components/studio/VisualizerWorkspace';
import { bondConvexityDefinition } from '@/visualizers/fi-bond-convexity/definition';
import { BondConvexityChart } from '@/visualizers/fi-bond-convexity/BondConvexityChart';
import { twoAssetCalDefinition } from '@/visualizers/pm-two-asset-cal/definition';
import { TwoAssetCalChart } from '@/visualizers/pm-two-asset-cal/TwoAssetCalChart';
import { twoStageDcfDefinition } from '@/visualizers/eq-two-stage-dcf/definition';
import { TwoStageDcfChart } from '@/visualizers/eq-two-stage-dcf/TwoStageDcfChart';
import { orderBookLiquidityDefinition } from '@/visualizers/eq-order-book-liquidity-impact/definition';
import { OrderBookLiquidityChart } from '@/visualizers/eq-order-book-liquidity-impact/OrderBookLiquidityChart';
import { equityReturnsExdivDefinition } from '@/visualizers/eq-equity-returns-exdiv-reinvest/definition';
import { EquityReturnsExdivChart } from '@/visualizers/eq-equity-returns-exdiv-reinvest/EquityReturnsExdivChart';
import { evBookMarketBridgeDefinition } from '@/visualizers/eq-ev-book-market-bridge/definition';
import { EvBookMarketBridgeChart } from '@/visualizers/eq-ev-book-market-bridge/EvBookMarketBridgeChart';
import { fcffFcfeRiSgrDefinition } from '@/visualizers/eq-fcff-fcfe-ri-sgr-bridge/definition';
import { FcffFcfeRiSgrChart } from '@/visualizers/eq-fcff-fcfe-ri-sgr-bridge/FcffFcfeRiSgrChart';
import { waccEvPreferredDefinition } from '@/visualizers/eq-wacc-ev-preferred-valuation/definition';
import { WaccEvPreferredChart } from '@/visualizers/eq-wacc-ev-preferred-valuation/WaccEvPreferredChart';
import { justifiedPriceMultiplesDefinition } from '@/visualizers/eq-justified-price-multiples/definition';
import { JustifiedPriceMultiplesChart } from '@/visualizers/eq-justified-price-multiples/JustifiedPriceMultiplesChart';
import { evMultiplesFundamentalsDefinition } from '@/visualizers/eq-ev-multiples-fundamentals/definition';
import { EvMultiplesFundamentalsChart } from '@/visualizers/eq-ev-multiples-fundamentals/EvMultiplesFundamentalsChart';
import { startupVcScenarioDcfDefinition } from '@/visualizers/eq-startup-vc-scenario-dcf/definition';
import { StartupVcScenarioDcfChart } from '@/visualizers/eq-startup-vc-scenario-dcf/StartupVcScenarioDcfChart';
import { betaBlumeHamadaCrpDefinition } from '@/visualizers/eq-beta-blume-hamada-crp/definition';
import { BetaBlumeHamadaCrpChart } from '@/visualizers/eq-beta-blume-hamada-crp/BetaBlumeHamadaCrpChart';
import { aptFourFactorDefinition } from '@/visualizers/eq-apt-four-factor-model/definition';
import { AptFourFactorChart } from '@/visualizers/eq-apt-four-factor-model/AptFourFactorChart';
import { returnCompoundingDefinition } from '@/visualizers/qm-return-compounding-erosion/definition';
import { ReturnCompoundingChart } from '@/visualizers/qm-return-compounding-erosion/ReturnCompoundingChart';
import { twrMwrDefinition } from '@/visualizers/qm-twr-vs-mwr/definition';
import { TwrMwrChart } from '@/visualizers/qm-twr-vs-mwr/TwrMwrChart';
import { indexWeightingDefinition } from '@/visualizers/qm-index-weighting/definition';
import { IndexWeightingChart } from '@/visualizers/qm-index-weighting/IndexWeightingChart';
import { tvmAmortizationPeDefinition } from '@/visualizers/qm-tvm-amortization-pe/definition';
import { TvmAmortizationPeChart } from '@/visualizers/qm-tvm-amortization-pe/TvmAmortizationPeChart';
import { cashflowAdditivityDefinition } from '@/visualizers/qm-cashflow-additivity-arb/definition';
import { CashflowAdditivityChart } from '@/visualizers/qm-cashflow-additivity-arb/CashflowAdditivityChart';
import { returnMomentsDefinition } from '@/visualizers/qm-return-moments-dispersion/definition';
import { ReturnMomentsChart } from '@/visualizers/qm-return-moments-dispersion/ReturnMomentsChart';
import { financeDistributionsDefinition } from '@/visualizers/qm-finance-distributions/definition';
import { FinanceDistributionsChart } from '@/visualizers/qm-finance-distributions/FinanceDistributionsChart';
import { conditionalBayesDefinition } from '@/visualizers/qm-conditional-bayes-tree/definition';
import { ConditionalBayesChart } from '@/visualizers/qm-conditional-bayes-tree/ConditionalBayesChart';
import { cltCiVarDefinition } from '@/visualizers/qm-clt-ci-var/definition';
import { CltCiVarChart } from '@/visualizers/qm-clt-ci-var/CltCiVarChart';
import { hypothesisTestingDefinition } from '@/visualizers/qm-hypothesis-testing-power/definition';
import { HypothesisTestingChart } from '@/visualizers/qm-hypothesis-testing-power/HypothesisTestingChart';
import { diversificationCapmDefinition } from '@/visualizers/qm-diversification-capm-sml/definition';
import { DiversificationCapmChart } from '@/visualizers/qm-diversification-capm-sml/DiversificationCapmChart';
import { simulationLabDefinition } from '@/visualizers/qm-simulation-lab/definition';
import { SimulationLabChart } from '@/visualizers/qm-simulation-lab/SimulationLabChart';
import { simpleLinearRegressionDefinition } from '@/visualizers/qm-simple-linear-regression/definition';
import { SimpleLinearRegressionChart } from '@/visualizers/qm-simple-linear-regression/SimpleLinearRegressionChart';
import { firmCostBreakevenDefinition } from '@/visualizers/ec-firm-cost-breakeven-shutdown/definition';
import { FirmCostBreakevenChart } from '@/visualizers/ec-firm-cost-breakeven-shutdown/FirmCostBreakevenChart';
import { cournotOligopolyDefinition } from '@/visualizers/ec-cournot-oligopoly-equilibrium/definition';
import { CournotOligopolyChart } from '@/visualizers/ec-cournot-oligopoly-equilibrium/CournotOligopolyChart';
import { marketConcentrationDefinition } from '@/visualizers/ec-market-concentration-hhi/definition';
import { MarketConcentrationChart } from '@/visualizers/ec-market-concentration-hhi/MarketConcentrationChart';
import { fiscalMultiplierDefinition } from '@/visualizers/ec-fiscal-multiplier-dynamics/definition';
import { FiscalMultiplierChart } from '@/visualizers/ec-fiscal-multiplier-dynamics/FiscalMultiplierChart';
import { tradeWelfareDefinition } from '@/visualizers/ec-trade-tariff-quota-welfare/definition';
import { TradeWelfareChart } from '@/visualizers/ec-trade-tariff-quota-welfare/TradeWelfareChart';
import { realFxAsymmetryDefinition } from '@/visualizers/ec-real-fx-quote-asymmetry/definition';
import { RealFxAsymmetryChart } from '@/visualizers/ec-real-fx-quote-asymmetry/RealFxAsymmetryChart';
import { fxCrossRateDefinition } from '@/visualizers/ec-fx-cross-rate-triangular-arb/definition';
import { FxCrossRateChart } from '@/visualizers/ec-fx-cross-rate-triangular-arb/FxCrossRateChart';
import { coveredInterestParityDefinition } from '@/visualizers/ec-covered-interest-parity-forwards/definition';
import { CoveredInterestParityChart } from '@/visualizers/ec-covered-interest-parity-forwards/CoveredInterestParityChart';
import { debtEquityPayoffDefinition } from '@/visualizers/cf-debt-equity-payoff-leverage/definition';
import { DebtEquityPayoffChart } from '@/visualizers/cf-debt-equity-payoff-leverage/DebtEquityPayoffChart';
import { cashConversionTradeCreditDefinition } from '@/visualizers/cf-cash-conversion-trade-credit/definition';
import { CashConversionTradeCreditChart } from '@/visualizers/cf-cash-conversion-trade-credit/CashConversionTradeCreditChart';
import { liquidityWorkingCapitalDefinition } from '@/visualizers/cf-liquidity-ratios-working-capital/definition';
import { LiquidityWorkingCapitalChart } from '@/visualizers/cf-liquidity-ratios-working-capital/LiquidityWorkingCapitalChart';
import { npvIrrCapitalAllocationDefinition } from '@/visualizers/cf-npv-irr-capital-allocation/definition';
import { NpvIrrCapitalAllocationChart } from '@/visualizers/cf-npv-irr-capital-allocation/NpvIrrCapitalAllocationChart';
import { roicMarginTurnoverDefinition } from '@/visualizers/cf-roic-margin-turnover-tree/definition';
import { RoicMarginTurnoverChart } from '@/visualizers/cf-roic-margin-turnover-tree/RoicMarginTurnoverChart';
import { realOptionsDecisionTreeDefinition } from '@/visualizers/cf-real-options-decision-tree/definition';
import { RealOptionsDecisionTreeChart } from '@/visualizers/cf-real-options-decision-tree/RealOptionsDecisionTreeChart';
import { waccLeverageDefinition } from '@/visualizers/cf-wacc-operating-financial-leverage/definition';
import { WaccLeverageChart } from '@/visualizers/cf-wacc-operating-financial-leverage/WaccLeverageChart';
import { mmStaticTradeoffDefinition } from '@/visualizers/cf-mm-static-tradeoff-structure/definition';
import { MmStaticTradeoffChart } from '@/visualizers/cf-mm-static-tradeoff-structure/MmStaticTradeoffChart';
import { capVsExpenseRevRecDefinition } from '@/visualizers/fsa-cap-vs-expense-rev-rec/definition';
import { CapVsExpenseRevRecChart } from '@/visualizers/fsa-cap-vs-expense-rev-rec/CapVsExpenseRevRecChart';
import { basicDilutedEpsLabDefinition } from '@/visualizers/fsa-basic-diluted-eps-lab/definition';
import { BasicDilutedEpsChart } from '@/visualizers/fsa-basic-diluted-eps-lab/BasicDilutedEpsChart';
import { depreciationAssetLifeDefinition } from '@/visualizers/fsa-depreciation-asset-life/definition';
import { DepreciationAssetLifeChart } from '@/visualizers/fsa-depreciation-asset-life/DepreciationAssetLifeChart';
import { cashFlowBridgeFcfDefinition } from '@/visualizers/fsa-cash-flow-bridge-fcf/definition';
import { CashFlowBridgeFcfChart } from '@/visualizers/fsa-cash-flow-bridge-fcf/CashFlowBridgeFcfChart';
import { inventoryLifoFifoInflationDefinition } from '@/visualizers/fsa-inventory-lifo-fifo-inflation/definition';
import { InventoryLifoFifoChart } from '@/visualizers/fsa-inventory-lifo-fifo-inflation/InventoryLifoFifoChart';
import { assetImpairmentComparatorDefinition } from '@/visualizers/fsa-asset-impairment-comparator/definition';
import { AssetImpairmentComparatorChart } from '@/visualizers/fsa-asset-impairment-comparator/AssetImpairmentComparatorChart';
import { leaseAccountingIfrsGaapDefinition } from '@/visualizers/fsa-lease-accounting-ifrs-gaap/definition';
import { LeaseAccountingChart } from '@/visualizers/fsa-lease-accounting-ifrs-gaap/LeaseAccountingChart';
import { deferredTaxRateBridgeDefinition } from '@/visualizers/fsa-deferred-tax-rate-bridge/definition';
import { DeferredTaxRateBridgeChart } from '@/visualizers/fsa-deferred-tax-rate-bridge/DeferredTaxRateBridgeChart';
import { dupontRoeDecompositionDefinition } from '@/visualizers/fsa-dupont-roe-decomposition/definition';
import { DuPontRoeChart } from '@/visualizers/fsa-dupont-roe-decomposition/DuPontRoeChart';
import { ratioProfileCccSolvencyDefinition } from '@/visualizers/fsa-ratio-profile-ccc-solvency/definition';
import { RatioProfileCccSolvencyChart } from '@/visualizers/fsa-ratio-profile-ccc-solvency/RatioProfileCccSolvencyChart';
import { proformaModelFcffDefinition } from '@/visualizers/fsa-proforma-model-fcff/definition';
import { ProformaModelFcffChart } from '@/visualizers/fsa-proforma-model-fcff/ProformaModelFcffChart';
import { inflationElasticityMarginsDefinition } from '@/visualizers/fsa-inflation-elasticity-margins/definition';
import { InflationElasticityMarginsChart } from '@/visualizers/fsa-inflation-elasticity-margins/InflationElasticityMarginsChart';
import { bondCashflowStructuresDefinition } from '@/visualizers/fi-bond-cashflow-structures-convertibles/definition';
import { BondCashflowStructuresChart } from '@/visualizers/fi-bond-cashflow-structures-convertibles/BondCashflowStructuresChart';
import { repoMarginDefinition } from '@/visualizers/fi-repo-margin-mechanics/definition';
import { RepoMarginMechanicsChart } from '@/visualizers/fi-repo-margin-mechanics/RepoMarginMechanicsChart';
import { periodicityYtwDefinition } from '@/visualizers/fi-periodicity-ytc-ytw-lab/definition';
import { PeriodicityYtwChart } from '@/visualizers/fi-periodicity-ytc-ytw-lab/PeriodicityYtwChart';
import { yieldSpreadsDefinition } from '@/visualizers/fi-yield-spreads-g-i-z-oas/definition';
import { YieldSpreadsChart } from '@/visualizers/fi-yield-spreads-g-i-z-oas/YieldSpreadsChart';
import { frnMoneyMarketDefinition } from '@/visualizers/fi-frn-discount-margin-money-market/definition';
import { FrnMoneyMarketChart } from '@/visualizers/fi-frn-discount-margin-money-market/FrnMoneyMarketChart';
import { spotParForwardDefinition } from '@/visualizers/fi-spot-par-forward-curves/definition';
import { SpotParForwardChart } from '@/visualizers/fi-spot-par-forward-curves/SpotParForwardChart';
import { horizonImmunizationDefinition } from '@/visualizers/fi-horizon-yield-macaulay-immunization/definition';
import { HorizonImmunizationChart } from '@/visualizers/fi-horizon-yield-macaulay-immunization/HorizonImmunizationChart';
import { effectiveDurationKrdDefinition } from '@/visualizers/fi-effective-duration-krd-embedded-options/definition';
import { EffectiveDurationKrdChart } from '@/visualizers/fi-effective-duration-krd-embedded-options/EffectiveDurationKrdChart';
import { creditExpectedLossDefinition } from '@/visualizers/fi-credit-expected-loss-spread-impact/definition';
import { CreditExpectedLossChart } from '@/visualizers/fi-credit-expected-loss-spread-impact/CreditExpectedLossChart';
import { absWaterfallDefinition } from '@/visualizers/fi-abs-waterfall-credit-tranching/definition';
import { AbsWaterfallChart } from '@/visualizers/fi-abs-waterfall-credit-tranching/AbsWaterfallChart';
import { mbsPoolDscrDefinition } from '@/visualizers/fi-mbs-pool-wac-wam-cmbs-dscr/definition';
import { MbsPoolDscrChart } from '@/visualizers/fi-mbs-pool-wac-wam-cmbs-dscr/MbsPoolDscrChart';
import { optionForwardPayoffDefinition } from '@/visualizers/dv-option-forward-payoff-lab/definition';
import { OptionForwardPayoffChart } from '@/visualizers/dv-option-forward-payoff-lab/OptionForwardPayoffChart';
import { futuresMarginMtmDefinition } from '@/visualizers/dv-futures-margin-mtm-simulator/definition';
import { FuturesMarginMtmChart } from '@/visualizers/dv-futures-margin-mtm-simulator/FuturesMarginMtmChart';
import { costOfCarryForwardDefinition } from '@/visualizers/dv-cost-of-carry-forward-pricing/definition';
import { CostOfCarryForwardChart } from '@/visualizers/dv-cost-of-carry-forward-pricing/CostOfCarryForwardChart';
import { forwardMtmLifecycleDefinition } from '@/visualizers/dv-forward-mtm-valuation-lifecycle/definition';
import { ForwardMtmLifecycleChart } from '@/visualizers/dv-forward-mtm-valuation-lifecycle/ForwardMtmLifecycleChart';
import { fraStirConvexityDefinition } from '@/visualizers/dv-fra-stir-futures-convexity/definition';
import { FraStirConvexityChart } from '@/visualizers/dv-fra-stir-futures-convexity/FraStirConvexityChart';
import { interestRateSwapDefinition } from '@/visualizers/dv-interest-rate-swap-pricing-mtm/definition';
import { InterestRateSwapChart } from '@/visualizers/dv-interest-rate-swap-pricing-mtm/InterestRateSwapChart';
import { optionBoundsTimeValueDefinition } from '@/visualizers/dv-option-bounds-moneyness-time-value/definition';
import { OptionBoundsTimeValueChart } from '@/visualizers/dv-option-bounds-moneyness-time-value/OptionBoundsTimeValueChart';
import { putCallParityFirmDefinition } from '@/visualizers/dv-put-call-parity-synthetics-firm/definition';
import { PutCallParityFirmChart } from '@/visualizers/dv-put-call-parity-synthetics-firm/PutCallParityFirmChart';
import { onePeriodBinomialDefinition } from '@/visualizers/dv-one-period-binomial-option-pricing/definition';
import { OnePeriodBinomialChart } from '@/visualizers/dv-one-period-binomial-option-pricing/OnePeriodBinomialChart';

export interface RegisteredVisualizer {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  definition: VisualizerDefinition<any, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ChartComponent: ComponentType<VisualizerChartProps<any, any>>;
}

/**
 * Curated 6 flagship Level I studios showcased by default on the home page,
 * spanning all six active volumes and 2D curve, heatmap, and 3D surface paradigms.
 */
export const FLAGSHIP_STUDIO_IDS = [
  'fi-bond-convexity',
  'pm-two-asset-cal',
  'eq-two-stage-dcf',
  'qm-simulation-lab',
  'ec-fiscal-multiplier-dynamics',
  'cf-mm-static-tradeoff-structure',
] as const;

export const VISUALIZER_REGISTRY: RegisteredVisualizer[] = [
  {
    definition: returnCompoundingDefinition,
    ChartComponent: ReturnCompoundingChart,
  },
  {
    definition: twrMwrDefinition,
    ChartComponent: TwrMwrChart,
  },
  {
    definition: indexWeightingDefinition,
    ChartComponent: IndexWeightingChart,
  },
  {
    definition: tvmAmortizationPeDefinition,
    ChartComponent: TvmAmortizationPeChart,
  },
  {
    definition: cashflowAdditivityDefinition,
    ChartComponent: CashflowAdditivityChart,
  },
  {
    definition: returnMomentsDefinition,
    ChartComponent: ReturnMomentsChart,
  },
  {
    definition: financeDistributionsDefinition,
    ChartComponent: FinanceDistributionsChart,
  },
  {
    definition: conditionalBayesDefinition,
    ChartComponent: ConditionalBayesChart,
  },
  {
    definition: cltCiVarDefinition,
    ChartComponent: CltCiVarChart,
  },
  {
    definition: hypothesisTestingDefinition,
    ChartComponent: HypothesisTestingChart,
  },
  {
    definition: diversificationCapmDefinition,
    ChartComponent: DiversificationCapmChart,
  },
  {
    definition: simulationLabDefinition,
    ChartComponent: SimulationLabChart,
  },
  {
    definition: simpleLinearRegressionDefinition,
    ChartComponent: SimpleLinearRegressionChart,
  },
  {
    definition: firmCostBreakevenDefinition,
    ChartComponent: FirmCostBreakevenChart,
  },
  {
    definition: cournotOligopolyDefinition,
    ChartComponent: CournotOligopolyChart,
  },
  {
    definition: marketConcentrationDefinition,
    ChartComponent: MarketConcentrationChart,
  },
  {
    definition: fiscalMultiplierDefinition,
    ChartComponent: FiscalMultiplierChart,
  },
  {
    definition: tradeWelfareDefinition,
    ChartComponent: TradeWelfareChart,
  },
  {
    definition: realFxAsymmetryDefinition,
    ChartComponent: RealFxAsymmetryChart,
  },
  {
    definition: fxCrossRateDefinition,
    ChartComponent: FxCrossRateChart,
  },
  {
    definition: coveredInterestParityDefinition,
    ChartComponent: CoveredInterestParityChart,
  },
  {
    definition: debtEquityPayoffDefinition,
    ChartComponent: DebtEquityPayoffChart,
  },
  {
    definition: cashConversionTradeCreditDefinition,
    ChartComponent: CashConversionTradeCreditChart,
  },
  {
    definition: liquidityWorkingCapitalDefinition,
    ChartComponent: LiquidityWorkingCapitalChart,
  },
  {
    definition: npvIrrCapitalAllocationDefinition,
    ChartComponent: NpvIrrCapitalAllocationChart,
  },
  {
    definition: roicMarginTurnoverDefinition,
    ChartComponent: RoicMarginTurnoverChart,
  },
  {
    definition: realOptionsDecisionTreeDefinition,
    ChartComponent: RealOptionsDecisionTreeChart,
  },
  {
    definition: waccLeverageDefinition,
    ChartComponent: WaccLeverageChart,
  },
  {
    definition: mmStaticTradeoffDefinition,
    ChartComponent: MmStaticTradeoffChart,
  },
  {
    definition: capVsExpenseRevRecDefinition,
    ChartComponent: CapVsExpenseRevRecChart,
  },
  {
    definition: basicDilutedEpsLabDefinition,
    ChartComponent: BasicDilutedEpsChart,
  },
  {
    definition: depreciationAssetLifeDefinition,
    ChartComponent: DepreciationAssetLifeChart,
  },
  {
    definition: cashFlowBridgeFcfDefinition,
    ChartComponent: CashFlowBridgeFcfChart,
  },
  {
    definition: inventoryLifoFifoInflationDefinition,
    ChartComponent: InventoryLifoFifoChart,
  },
  {
    definition: assetImpairmentComparatorDefinition,
    ChartComponent: AssetImpairmentComparatorChart,
  },
  {
    definition: leaseAccountingIfrsGaapDefinition,
    ChartComponent: LeaseAccountingChart,
  },
  {
    definition: deferredTaxRateBridgeDefinition,
    ChartComponent: DeferredTaxRateBridgeChart,
  },
  {
    definition: dupontRoeDecompositionDefinition,
    ChartComponent: DuPontRoeChart,
  },
  {
    definition: ratioProfileCccSolvencyDefinition,
    ChartComponent: RatioProfileCccSolvencyChart,
  },
  {
    definition: proformaModelFcffDefinition,
    ChartComponent: ProformaModelFcffChart,
  },
  {
    definition: inflationElasticityMarginsDefinition,
    ChartComponent: InflationElasticityMarginsChart,
  },
  {
    definition: bondCashflowStructuresDefinition,
    ChartComponent: BondCashflowStructuresChart,
  },
  {
    definition: repoMarginDefinition,
    ChartComponent: RepoMarginMechanicsChart,
  },
  {
    definition: bondConvexityDefinition,
    ChartComponent: BondConvexityChart,
  },
  {
    definition: periodicityYtwDefinition,
    ChartComponent: PeriodicityYtwChart,
  },
  {
    definition: yieldSpreadsDefinition,
    ChartComponent: YieldSpreadsChart,
  },
  {
    definition: frnMoneyMarketDefinition,
    ChartComponent: FrnMoneyMarketChart,
  },
  {
    definition: spotParForwardDefinition,
    ChartComponent: SpotParForwardChart,
  },
  {
    definition: horizonImmunizationDefinition,
    ChartComponent: HorizonImmunizationChart,
  },
  {
    definition: effectiveDurationKrdDefinition,
    ChartComponent: EffectiveDurationKrdChart,
  },
  {
    definition: creditExpectedLossDefinition,
    ChartComponent: CreditExpectedLossChart,
  },
  {
    definition: absWaterfallDefinition,
    ChartComponent: AbsWaterfallChart,
  },
  {
    definition: mbsPoolDscrDefinition,
    ChartComponent: MbsPoolDscrChart,
  },
  {
    definition: optionForwardPayoffDefinition,
    ChartComponent: OptionForwardPayoffChart,
  },
  {
    definition: futuresMarginMtmDefinition,
    ChartComponent: FuturesMarginMtmChart,
  },
  {
    definition: costOfCarryForwardDefinition,
    ChartComponent: CostOfCarryForwardChart,
  },
  {
    definition: forwardMtmLifecycleDefinition,
    ChartComponent: ForwardMtmLifecycleChart,
  },
  {
    definition: fraStirConvexityDefinition,
    ChartComponent: FraStirConvexityChart,
  },
  {
    definition: interestRateSwapDefinition,
    ChartComponent: InterestRateSwapChart,
  },
  {
    definition: optionBoundsTimeValueDefinition,
    ChartComponent: OptionBoundsTimeValueChart,
  },
  {
    definition: putCallParityFirmDefinition,
    ChartComponent: PutCallParityFirmChart,
  },
  {
    definition: onePeriodBinomialDefinition,
    ChartComponent: OnePeriodBinomialChart,
  },
  {
    definition: twoAssetCalDefinition,
    ChartComponent: TwoAssetCalChart,
  },
  {
    definition: orderBookLiquidityDefinition,
    ChartComponent: OrderBookLiquidityChart,
  },
  {
    definition: equityReturnsExdivDefinition,
    ChartComponent: EquityReturnsExdivChart,
  },
  {
    definition: evBookMarketBridgeDefinition,
    ChartComponent: EvBookMarketBridgeChart,
  },
  {
    definition: twoStageDcfDefinition,
    ChartComponent: TwoStageDcfChart,
  },
  {
    definition: fcffFcfeRiSgrDefinition,
    ChartComponent: FcffFcfeRiSgrChart,
  },
  {
    definition: waccEvPreferredDefinition,
    ChartComponent: WaccEvPreferredChart,
  },
  {
    definition: justifiedPriceMultiplesDefinition,
    ChartComponent: JustifiedPriceMultiplesChart,
  },
  {
    definition: evMultiplesFundamentalsDefinition,
    ChartComponent: EvMultiplesFundamentalsChart,
  },
  {
    definition: startupVcScenarioDcfDefinition,
    ChartComponent: StartupVcScenarioDcfChart,
  },
  {
    definition: betaBlumeHamadaCrpDefinition,
    ChartComponent: BetaBlumeHamadaCrpChart,
  },
  {
    definition: aptFourFactorDefinition,
    ChartComponent: AptFourFactorChart,
  },
];

export function getVisualizerBySlug(slug: string): RegisteredVisualizer | undefined {
  return VISUALIZER_REGISTRY.find((entry) => entry.definition.slug === slug);
}

export function getVisualizerById(id: string): RegisteredVisualizer | undefined {
  return VISUALIZER_REGISTRY.find((entry) => entry.definition.id === id);
}

export function getVisualizersForTopic(
  level: string,
  topicSlug: string,
): RegisteredVisualizer[] {
  return VISUALIZER_REGISTRY.filter(
    (entry) =>
      entry.definition.curriculum.level === level &&
      entry.definition.curriculum.topicSlug === topicSlug,
  );
}
