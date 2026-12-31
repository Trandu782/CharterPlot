'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  MmTradeoffParams,
  MmValueSurfaceGrid,
} from '@/math/corporate-finance/mm-static-tradeoff';
import type {
  RealOptionsNpvGrid,
  RealOptionsParams,
} from '@/math/corporate-finance/real-options-decision-tree';
import type {
  CournotOligopolyParams,
  CournotProfitGrid,
} from '@/math/economics/cournot-oligopoly';
import type {
  EffDurGrid,
  EffectiveDurationKrdParams,
} from '@/math/fixed-income/effective-duration-krd';
import type {
  FrnMmGrid,
  FrnMoneyMarketParams,
} from '@/math/fixed-income/frn-money-market';
import type {
  ForwardSurfaceGrid,
  SpotParForwardParams,
} from '@/math/fixed-income/spot-par-forward-curves';
import type {
  YieldSpreadsGrid,
  YieldSpreadsParams,
} from '@/math/fixed-income/yield-spreads';
import type {
  CostOfCarryGrid2D,
  CostOfCarryParams,
} from '@/math/derivatives/cost-of-carry-forward';
import type {
  ForwardMtmLifecycleParams,
  ForwardMtmSensitivityGrid,
} from '@/math/derivatives/forward-mtm-lifecycle';
import type {
  FraConvexityGrid,
  FraStirConvexityParams,
} from '@/math/derivatives/fra-stir-convexity';
import type {
  InterestRateSwapParams,
  SwapMtmGrid,
} from '@/math/derivatives/interest-rate-swap';
import type {
  BinomialSensitivityGrid,
  OnePeriodBinomialParams,
} from '@/math/derivatives/one-period-binomial';
import type {
  OptionBoundsParams,
  OptionBoundsSurfaceGrid,
} from '@/math/derivatives/option-bounds-time-value';
import type {
  DupontRoeGrid,
  DupontRoeParams,
} from '@/math/fsa/dupont-roe-decomposition';
import type {
  InflationElasticityGrid,
  InflationElasticityParams,
} from '@/math/fsa/inflation-elasticity-margins';
import type {
  LeaseAccountingParams,
  LeaseSensitivityGrid,
} from '@/math/fsa/lease-accounting-ifrs-gaap';
import type {
  ProformaFcffGrid,
  ProformaModelParams,
} from '@/math/fsa/proforma-model-fcff';
import {
  computeDcfSensitivityGrid,
  type DcfParams,
  type DcfSensitivityGrid,
} from '@/math/equities/dcf-growth';
import type {
  FcffFcfeRiSgrParams,
  SgrIsoGrid,
} from '@/math/equities/fcff-fcfe-ri-sgr';
import type {
  PreferredPriceGrid,
  WaccEvPreferredParams,
} from '@/math/equities/wacc-ev-preferred';
import type {
  JustifiedMultipleGrid,
  JustifiedMultiplesParams,
} from '@/math/equities/justified-price-multiples';
import type {
  EvMultipleGrid,
  EvMultiplesParams,
} from '@/math/equities/ev-multiples-fundamentals';
import type {
  StartupVcGrid,
  StartupVcParams,
} from '@/math/equities/startup-vc-scenario-dcf';
import type {
  BetaBlumeHamadaParams,
  HamadaBetaGrid,
} from '@/math/equities/beta-blume-hamada-crp';
import type {
  HypothesisTestingParams,
  PowerSensitivityGrid,
} from '@/math/quant/hypothesis-testing';
import type {
  SimpleLinearRegressionParams,
  SseGrid2D,
} from '@/math/quant/simple-linear-regression';
import type { SensitivityGrid } from '@/math/quant/simulation-lab';
import type {
  SurfaceWorkerRequest,
  SurfaceWorkerResponse,
} from '@/math/workers/surface-grid.worker';

function useWorkerGrid<TGrid>(
  enabled: boolean,
  fallback: TGrid,
  buildRequest: (requestId: number) => SurfaceWorkerRequest,
  depsKey: string,
): TGrid {
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const [workerGrid, setWorkerGrid] = useState<TGrid | null>(null);

  useEffect(() => {
    if (!enabled || typeof Worker === 'undefined') {
      setWorkerGrid(null);
      return;
    }
    let worker: Worker | null = null;
    try {
      worker = new Worker(
        new URL('../math/workers/surface-grid.worker.ts', import.meta.url),
      );
      worker.onmessage = (event: MessageEvent<SurfaceWorkerResponse>) => {
        if (event.data.requestId === requestIdRef.current) {
          setWorkerGrid(event.data.grid as TGrid);
        }
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
    return () => {
      worker?.terminate();
      workerRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const worker = workerRef.current;
    if (!worker) return;
    requestIdRef.current += 1;
    worker.postMessage(buildRequest(requestIdRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, depsKey]);

  return enabled && workerGrid ? workerGrid : fallback;
}

export function useSurfaceGrid(params: DcfParams, gridSize = 28): DcfSensitivityGrid {
  const {
    d0,
    shortTermGrowth,
    highGrowthYears,
    longTermGrowth,
    requiredReturn,
    marketPrice,
  } = params;

  const fallbackGrid = useMemo(
    () =>
      computeDcfSensitivityGrid(
        {
          d0,
          shortTermGrowth,
          highGrowthYears,
          longTermGrowth,
          requiredReturn,
          marketPrice,
        },
        { gridSize },
      ),
    [
      d0,
      shortTermGrowth,
      highGrowthYears,
      longTermGrowth,
      requiredReturn,
      marketPrice,
      gridSize,
    ],
  );

  const depsKey = `${params.d0}|${params.shortTermGrowth}|${params.highGrowthYears}|${params.longTermGrowth}|${params.requiredReturn}|${params.marketPrice}|${gridSize}`;

  return useWorkerGrid<DcfSensitivityGrid>(
    true,
    fallbackGrid,
    (requestId) => ({
      kind: 'dcf-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useOptionSurfaceGrid(
  strikePrice: number,
  riskFreeRate: number,
  horizonYears: number,
  fallback: SensitivityGrid,
  enabled: boolean,
  gridSize = 30,
): SensitivityGrid {
  const depsKey = `${strikePrice}|${riskFreeRate}|${horizonYears}|${gridSize}`;

  return useWorkerGrid<SensitivityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'option-surface-grid',
      requestId,
      strikePrice,
      riskFreeRate,
      horizonYears,
      gridSize,
    }),
    depsKey,
  );
}

export function useHypothesisPowerGrid(
  params: HypothesisTestingParams,
  fallback: PowerSensitivityGrid,
  enabled: boolean,
  gridSize = 28,
): PowerSensitivityGrid {
  const depsKey = `${params.testFamily}|${params.tailType}|${params.alpha}|${params.sampleMean}|${params.nullMean}|${params.sampleStdDev}|${params.sampleSize}|${params.altMean}|${params.secondaryStat}|${gridSize}`;

  return useWorkerGrid<PowerSensitivityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'hypothesis-power-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useRegressionSseGrid(
  params: SimpleLinearRegressionParams,
  fallback: SseGrid2D,
  enabled: boolean,
  gridSize = 35,
): SseGrid2D {
  const depsKey = `${params.datasetPreset}|${params.functionalForm}|${params.forecastX}|${params.alpha}|${params.nullSlope}|${params.outlierShift}|${gridSize}`;

  return useWorkerGrid<SseGrid2D>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'regression-sse-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useCournotProfitGrid(
  params: CournotOligopolyParams,
  fallback: CournotProfitGrid,
  enabled: boolean,
  gridSize = 35,
): CournotProfitGrid {
  const depsKey = `${params.demandIntercept}|${params.demandSlope}|${params.marginalCost}|${gridSize}`;

  return useWorkerGrid<CournotProfitGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'cournot-profit-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useRealOptionsNpvGrid(
  params: RealOptionsParams,
  fallback: RealOptionsNpvGrid,
  enabled: boolean,
  gridSize = 30,
): RealOptionsNpvGrid {
  const depsKey = `${params.treePreset}|${params.initialOutlay}|${params.discountRate}|${params.probSuccess}|${params.stage1SuccessCashFlow}|${params.probAltGivenFail}|${params.probSaleGivenFail}|${params.stage2AltCashFlow}|${params.stage2SaleCashFlow}|${params.optionCost}|${gridSize}`;

  return useWorkerGrid<RealOptionsNpvGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'real-options-npv-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useMmValueSurfaceGrid(
  params: MmTradeoffParams,
  fallback: MmValueSurfaceGrid,
  enabled: boolean,
  gridSize = 28,
): MmValueSurfaceGrid {
  const depsKey = `${params.viewRegime}|${params.preTaxCashFlow}|${params.unleveredCost}|${params.debtCost}|${params.taxRate}|${params.debtIssued}|${params.distressScale}|${params.distressConvexity}|${gridSize}`;

  return useWorkerGrid<MmValueSurfaceGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'mm-value-surface-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useYieldSpreadsGrid(
  params: YieldSpreadsParams,
  fallback: YieldSpreadsGrid,
  enabled: boolean,
  gridSize = 28,
): YieldSpreadsGrid {
  const depsKey = `${params.mode}|${params.marketPrice}|${params.couponRate}|${params.maturityYears}|${params.frequency}|${params.spotBase1Y}|${params.spotSlope}|${params.swapRate}|${params.optionCostBps}|${params.benchShortTenor}|${params.benchLongTenor}|${params.benchShortYield}|${params.benchLongYield}|${gridSize}`;

  return useWorkerGrid<YieldSpreadsGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fi-yield-spreads-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useFrnMmGrid(
  params: FrnMoneyMarketParams,
  fallback: FrnMmGrid,
  enabled: boolean,
  gridSize = 28,
): FrnMmGrid {
  const depsKey = `${params.mode}|${params.mrr}|${params.quotedMargin}|${params.discountMargin}|${params.frnFrequency}|${params.frnMaturityYears}|${params.mmQuoteType}|${params.mmQuotedRate}|${params.daysToMaturity}|${params.yearBasis}|${gridSize}`;

  return useWorkerGrid<FrnMmGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fi-frn-mm-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useForwardSurfaceGrid(
  params: SpotParForwardParams,
  fallback: ForwardSurfaceGrid,
  enabled: boolean,
  gridSize = 26,
): ForwardSurfaceGrid {
  const depsKey = `${params.curveRegime}|${params.shortRateZ1}|${params.curveSlope}|${params.curveCurvature}|${params.forwardStart}|${params.forwardTenor}|${params.testBondCoupon}|${params.testBondMaturity}|${gridSize}`;

  return useWorkerGrid<ForwardSurfaceGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fi-forward-surface-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useEffDurGrid(
  params: EffectiveDurationKrdParams,
  fallback: EffDurGrid,
  enabled: boolean,
  gridSize = 28,
): EffDurGrid {
  const depsKey = `${params.mode}|${params.optionType}|${params.initialPrice}|${params.effDur}|${params.effCon}|${params.curveShiftBps}|${params.krdScenario}|${params.krdShortTiltBps}|${params.krdLongTiltBps}|${params.benchmarkSpreadCorr}|${params.spreadVolRatio}|${gridSize}`;

  return useWorkerGrid<EffDurGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fi-effdur-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useCostOfCarryGrid(
  params: CostOfCarryParams,
  fallback: CostOfCarryGrid2D,
  enabled: boolean,
  gridSize = 26,
): CostOfCarryGrid2D {
  const depsKey = `${params.mode}|${params.spotPrice}|${params.riskFreeRate}|${params.foreignRate}|${params.pvIncome}|${params.pvStorageCost}|${params.dividendYield}|${params.carryCostRate}|${params.maturity}|${params.marketForwardPrice}|${gridSize}`;

  return useWorkerGrid<CostOfCarryGrid2D>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'dv-cost-of-carry-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useForwardMtmGrid(
  params: ForwardMtmLifecycleParams,
  fallback: ForwardMtmSensitivityGrid,
  enabled: boolean,
  gridSize = 26,
): ForwardMtmSensitivityGrid {
  const depsKey = `${params.mode}|${params.forwardPrice}|${params.spotPrice}|${params.riskFreeRate}|${params.foreignRate}|${params.tenor}|${params.elapsedTime}|${params.pvIncome}|${params.pvCost}|${params.notional}|${gridSize}`;

  return useWorkerGrid<ForwardMtmSensitivityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'dv-forward-mtm-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useFraConvexityGrid(
  params: FraStirConvexityParams,
  fallback: FraConvexityGrid,
  enabled: boolean,
  gridSize = 26,
): FraConvexityGrid {
  const depsKey = `${params.mode}|${params.position}|${params.notional}|${params.contractRate}|${params.realizedMrr}|${params.period}|${params.spotShort}|${params.spotLong}|${gridSize}`;

  return useWorkerGrid<FraConvexityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'dv-fra-convexity-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useSwapMtmGrid(
  params: InterestRateSwapParams,
  fallback: SwapMtmGrid,
  enabled: boolean,
  gridSize = 26,
): SwapMtmGrid {
  const depsKey = `${params.curvePreset}|${params.positionSide}|${params.notional}|${params.tenorYears}|${params.frequency}|${params.shortRate}|${params.curveSlope}|${params.parallelShift}|${params.elapsedPeriods}|${params.loanSpread}|${gridSize}`;

  return useWorkerGrid<SwapMtmGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'dv-swap-mtm-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useOptionBoundsGrid(
  params: OptionBoundsParams,
  fallback: OptionBoundsSurfaceGrid,
  enabled: boolean,
  gridSize = 26,
): OptionBoundsSurfaceGrid {
  const depsKey = `${params.optionType}|${params.spotPrice}|${params.exercisePrice}|${params.timeToExpiry}|${params.riskFreeRate}|${params.observedPrice}|${params.volatility}|${params.netIncomeYield}|${gridSize}`;

  return useWorkerGrid<OptionBoundsSurfaceGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'dv-option-bounds-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useBinomialGrid(
  params: OnePeriodBinomialParams,
  fallback: BinomialSensitivityGrid,
  enabled: boolean,
  gridSize = 26,
): BinomialSensitivityGrid {
  const depsKey = `${params.optionType}|${params.spotPrice}|${params.exercisePrice}|${params.upReturn}|${params.downReturn}|${params.riskFreeRate}|${params.realWorldUpProb}|${gridSize}`;

  return useWorkerGrid<BinomialSensitivityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'dv-binomial-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useFsaLeaseGrid(
  params: LeaseAccountingParams,
  fallback: LeaseSensitivityGrid,
  enabled: boolean,
  gridSize = 26,
): LeaseSensitivityGrid {
  const depsKey = `${params.perspectiveMode}|${params.annualPayment}|${params.discountRate}|${params.leaseTerm}|${params.lessorCarryingValue}|${params.assetFairValue}|${gridSize}`;

  return useWorkerGrid<LeaseSensitivityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fsa-lease-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useFsaDupontGrid(
  params: DupontRoeParams,
  fallback: DupontRoeGrid,
  enabled: boolean,
  gridSize = 26,
): DupontRoeGrid {
  const depsKey = `${params.depth}|${params.taxBurden}|${params.interestBurden}|${params.ebitMargin}|${params.assetTurnover}|${params.financialLeverage}|${params.comparisonPreset}|${gridSize}`;

  return useWorkerGrid<DupontRoeGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fsa-dupont-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useFsaProformaGrid(
  params: ProformaModelParams,
  fallback: ProformaFcffGrid,
  enabled: boolean,
  gridSize = 26,
): ProformaFcffGrid {
  const depsKey = `${params.mode}|${params.scenarioPreset}|${params.volumeGrowth}|${params.priceMixGrowth}|${params.annualGmShiftBps}|${params.dohAnnualChange}|${params.capexPctSales}|${params.daPctPriorFa}|${params.taxRate}|${params.dividends}|${params.debtInterestRate}|${gridSize}`;

  return useWorkerGrid<ProformaFcffGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fsa-proforma-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useFsaInflationGrid(
  params: InflationElasticityParams,
  fallback: InflationElasticityGrid,
  enabled: boolean,
  gridSize = 26,
): InflationElasticityGrid {
  const depsKey = `${params.mode}|${params.priceChange}|${params.elasticity}|${params.fixedCogsShare}|${params.inputInflation}|${params.inputWeight}|${params.sellingExpPct}|${params.netPriceMode}|${gridSize}`;

  return useWorkerGrid<InflationElasticityGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'fsa-inflation-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useEqSgrGrid(
  params: FcffFcfeRiSgrParams,
  fallback: SgrIsoGrid,
  enabled: boolean,
  gridSize = 26,
): SgrIsoGrid {
  const depsKey = `${gridSize}`;

  return useWorkerGrid<SgrIsoGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'eq-sgr-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useEqPreferredGrid(
  params: WaccEvPreferredParams,
  fallback: PreferredPriceGrid,
  enabled: boolean,
  gridSize = 26,
): PreferredPriceGrid {
  const depsKey = `${params.faceValue}|${params.dividendRate}|${gridSize}`;

  return useWorkerGrid<PreferredPriceGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'eq-preferred-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useEqJustifiedMultipleGrid(
  params: JustifiedMultiplesParams,
  fallback: JustifiedMultipleGrid,
  enabled: boolean,
  gridSize = 26,
): JustifiedMultipleGrid {
  const depsKey = `${params.multipleMode}|${params.linkGrowthToSgr}|${params.payoutRatio}|${params.roe}|${params.netProfitMargin}|${gridSize}`;

  return useWorkerGrid<JustifiedMultipleGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'eq-justified-multiple-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useEqEvMultipleGrid(
  params: EvMultiplesParams,
  fallback: EvMultipleGrid,
  enabled: boolean,
  gridSize = 26,
): EvMultipleGrid {
  const depsKey = `${params.mode}|${params.ebitda}|${params.depreciation}|${params.capex}|${params.deltaWc}|${params.taxRate}|${params.roc}|${params.reinvestmentRate}|${gridSize}`;

  return useWorkerGrid<EvMultipleGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'eq-ev-multiple-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useEqStartupVcGrid(
  params: StartupVcParams,
  fallback: StartupVcGrid,
  enabled: boolean,
  gridSize = 26,
): StartupVcGrid {
  const depsKey = `${params.studioMode}|${params.exitRevenue}|${params.exitPsMultiple}|${params.targetRoi}|${params.horizonYears}|${params.newEquity}|${params.pDistress}|${params.liquidationValue}|${params.foliumWacc}|${params.foliumFcffScale}|${params.merlionMarketCap}|${params.merlionCostOfEquity}|${params.merlionHorizon}|${gridSize}`;

  return useWorkerGrid<StartupVcGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'eq-startup-vc-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}

export function useEqHamadaBetaGrid(
  params: BetaBlumeHamadaParams,
  fallback: HamadaBetaGrid,
  enabled: boolean,
  gridSize = 26,
): HamadaBetaGrid {
  const depsKey = `${params.compsBetaLevered}|${params.compsDebtToMve}|${params.compsTaxRate}|${gridSize}`;

  return useWorkerGrid<HamadaBetaGrid>(
    enabled,
    fallback,
    (requestId) => ({
      kind: 'eq-hamada-beta-grid',
      requestId,
      params,
      gridSize,
    }),
    depsKey,
  );
}
